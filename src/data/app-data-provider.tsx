import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { appConfig } from '../config/index.ts'
import { STORAGE_KEY } from '../domain/types/index.ts'
import { AppDataContext } from './app-data-context.ts'
import { AppDataStore } from './app-data-store.ts'
import { createRepository } from './create-repository.ts'

/*
 * React binding for the application data store (ARCHITECTURE.md §2.1).
 *
 * The store owns the authoritative AppState and the single mutation
 * transaction; this component only wires it into the tree. UI state — active
 * language, signed-in user, modal visibility — belongs to the session store,
 * not here.
 */

export interface AppDataProviderProps {
  children: ReactNode
  /** Injectable for tests and Storybook; defaults to the configured adapter. */
  store?: AppDataStore
}

export function AppDataProvider({ children, store }: AppDataProviderProps) {
  const resolved = useMemo(
    () => store ?? new AppDataStore({ repository: createRepository() }),
    [store],
  )

  useEffect(() => {
    void resolved.load()
  }, [resolved])

  /*
   * Another tab saved: pick its state up. Without this, the next save here
   * would write this tab's older copy over the other tab's changes. The
   * browser fires `storage` only in the tabs that did NOT write.
   */
  useEffect(() => {
    if (appConfig.storageAdapter !== 'local') return

    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) void resolved.refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
    }
  }, [resolved])

  return <AppDataContext.Provider value={resolved}>{children}</AppDataContext.Provider>
}
