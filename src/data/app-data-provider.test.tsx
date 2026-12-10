import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../domain/types/index.ts'
import { AppDataProvider } from './app-data-provider.tsx'
import { AppDataStore } from './app-data-store.ts'
import { LocalStorageRepository, type StorageLike } from './local-storage-repository.ts'

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

describe('AppDataProvider cross-tab sync', () => {
  it('picks up state another tab saved', async () => {
    const storage = memoryStorage()
    const store = new AppDataStore({ repository: new LocalStorageRepository({ storage }) })
    render(
      <AppDataProvider store={store}>
        <p>child</p>
      </AppDataProvider>,
    )
    await act(async () => {
      await store.load()
    })

    // Simulate the other tab: change the stored payload directly.
    const other = JSON.parse(storage.map.get(STORAGE_KEY) ?? '{}') as { categories: { active: boolean }[] }
    other.categories[0].active = false
    storage.map.set(STORAGE_KEY, JSON.stringify(other))

    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }))
      await Promise.resolve()
    })
    await vi.waitFor(() => {
      expect(store.getSnapshot().state?.categories[0].active).toBe(false)
    })
  })

  it('ignores storage events for other keys', async () => {
    const store = new AppDataStore({ repository: new LocalStorageRepository({ storage: memoryStorage() }) })
    const refresh = vi.spyOn(store, 'refresh')
    render(
      <AppDataProvider store={store}>
        <p>child</p>
      </AppDataProvider>,
    )

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }))
    })
    expect(refresh).not.toHaveBeenCalled()
  })
})
