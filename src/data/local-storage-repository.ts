import type { AppState } from '../domain/types/index.ts'
import { SCHEMA_VERSION, STORAGE_KEY } from '../domain/types/index.ts'
import { migrateState } from './migration/index.ts'
import { createSeedState } from './seed/index.ts'
import { ImportError, RepositoryWriteError, type AppRepository } from './repository.ts'

/*
 * Phase 1 storage adapter (ARCHITECTURE.md §4).
 *
 * This module is the ONLY place in the application permitted to touch browser
 * storage; the ESLint config enforces that everywhere else.
 */

/** Minimal slice of the Storage API, so tests can supply a fake. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface LocalStorageRepositoryOptions {
  storage?: StorageLike
  /** Storage key. Defaults to the retained v3 key — do not change in production. */
  key?: string
  /** Fixed timestamp for export payloads; injected so exports are testable. */
  now?: () => string
}

function defaultStorage(): StorageLike {
  return localStorage
}

export class LocalStorageRepository implements AppRepository {
  readonly #storage: StorageLike
  readonly #key: string
  readonly #now: () => string

  constructor(options: LocalStorageRepositoryOptions = {}) {
    this.#storage = options.storage ?? defaultStorage()
    this.#key = options.key ?? STORAGE_KEY
    this.#now = options.now ?? (() => new Date().toISOString())
  }

  /**
   * Reads, migrating and repairing as needed. Seeds when storage is empty.
   *
   * A stored payload that cannot be migrated is left untouched on disk — the
   * caller gets a fresh seed to work with rather than losing the raw source,
   * so the user can still export it for recovery (ARCHITECTURE.md §10).
   */
  async getState(): Promise<AppState> {
    const raw = this.#storage.getItem(this.#key)

    if (raw === null) {
      let initialState = createSeedState()

      /*
       * The dev server and the public demo (VITE_LOAD_DEMO_DATA=true) start
       * from the bundled legacy dataset so there is something to look at.
       * Tests are excluded: Vitest also sets DEV, and the suites assert
       * against the clean seed.
       */
      const isTestRun = import.meta.env.MODE === 'test'
      const loadDemoData =
        (import.meta.env.DEV && !isTestRun) || import.meta.env.VITE_LOAD_DEMO_DATA === 'true'

      if (loadDemoData) {
        const { default: fixture } = await import('../../fixtures/legacy-state.json')
        const outcome = migrateState(fixture)

        if (!outcome.ok) {
          throw new Error(`Bundled demo fixture is invalid: ${outcome.errors.join('; ')}`)
        }

        initialState = outcome.result.state
      }

      this.#write(initialState)
      return initialState
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw) as unknown
    } catch {
      return Promise.resolve(this.#recoverUnreadable(raw, 'it is not valid JSON'))
    }

    const outcome = migrateState(parsed)
    if (!outcome.ok) {
      return Promise.resolve(this.#recoverUnreadable(raw, 'it could not be migrated'))
    }

    // Persist the migrated shape so the upgrade happens once, not every load.
    if (this.#serialise(outcome.result.state) !== raw) this.#write(outcome.result.state)
    return Promise.resolve(outcome.result.state)
  }

  async saveState(state: AppState): Promise<AppState> {
    const next: AppState = { ...state, schemaVersion: SCHEMA_VERSION }
    this.#write(next)
    return Promise.resolve(next)
  }

  async reset(): Promise<AppState> {
    const seeded = createSeedState()
    this.#write(seeded)
    return Promise.resolve(seeded)
  }

  /** Full backup payload, matching the legacy export envelope. */
  exportJson(state: AppState): string {
    return JSON.stringify(
      {
        exportedAt: this.#now(),
        app: 'AIZEN Risk & Compliance',
        schemaVersion: state.schemaVersion,
        state,
      },
      null,
      2,
    )
  }

  /**
   * Validates, migrates and persists an imported backup.
   *
   * Throws `ImportError` without writing when the payload is unusable, so
   * invalid input provably leaves stored state unchanged.
   */
  async importJson(text: string): Promise<AppState> {
    let parsed: unknown
    try {
      parsed = JSON.parse(text) as unknown
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unparseable input'
      throw new ImportError([`root: invalid JSON (${detail})`])
    }

    const outcome = migrateState(parsed)
    if (!outcome.ok) throw new ImportError(outcome.errors)

    this.#write(outcome.result.state)
    return Promise.resolve(outcome.result.state)
  }

  /**
   * Copies an unreadable stored payload to a backup key, then hands back a
   * fresh seed.
   *
   * The primary key is left as it is, but the very next mutation saves over
   * it — so without this copy the original data would be lost the moment the
   * user (or a sign-in audit) changes anything. The seed carries an audit
   * event naming the backup key so an administrator can find and restore it.
   */
  #recoverUnreadable(raw: string, reason: string): AppState {
    const backupKey = this.#backupUnreadable(raw)
    const seeded = createSeedState()
    const summary = backupKey
      ? `Stored data could not be loaded because ${reason}. The original was copied to browser storage key "${backupKey}" and a fresh dataset was started.`
      : `Stored data could not be loaded because ${reason}, and it could not be backed up. The original stays under "${this.#key}" only until the next change is saved.`

    console.warn(`[Aizzen] ${summary}`)
    seeded.auditEvents = [
      {
        id: `audit_recovery_${this.#now()}`,
        date: this.#now(),
        actorId: '',
        action: 'data.recovered',
        entityType: 'AppState',
        entityId: '',
        summary,
      },
      ...seeded.auditEvents,
    ]
    return seeded
  }

  /** Returns the key the raw payload is held under, or null if it could not be written. */
  #backupUnreadable(raw: string): string | null {
    const primary = `${this.#key}-backup`
    try {
      const existing = this.#storage.getItem(primary)
      // Reloading before any change finds the same payload: keep one copy.
      if (existing === null || existing === raw) {
        if (existing === null) this.#storage.setItem(primary, raw)
        return primary
      }
      // A different, older backup is already there — never overwrite it.
      const stamped = `${primary}-${this.#now()}`
      this.#storage.setItem(stamped, raw)
      return stamped
    } catch {
      return null
    }
  }

  #serialise(state: AppState): string {
    return JSON.stringify(state)
  }

  #write(state: AppState): void {
    try {
      this.#storage.setItem(this.#key, this.#serialise(state))
    } catch (error) {
      // Quota exhaustion is the realistic failure — a large base64 client logo
      // will do it (ARCHITECTURE.md §8.5).
      throw new RepositoryWriteError(
        'Could not write to browser storage. The change was not saved.',
        { cause: error },
      )
    }
  }
}
