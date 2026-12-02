/**
 * The book, kept on the device in IndexedDB: unlike localStorage it has room
 * for photos. One record per recipe.
 *
 * Nothing here should strand the app. Without IndexedDB (some private
 * windows) the book lives in memory and says so. iOS can also drop the
 * database connection while the app sits in the background, so every
 * operation that fails is tried once more on a fresh connection.
 */
import { normalizeRecipe, type Recipe } from './recipe'

const DB_NAME = 'recipe-book'
const STORE = 'recipes'

export interface RecipeStore {
  /** False when nothing will outlast the page. */
  readonly saving: boolean
  all(): Promise<Recipe[]>
  put(recipes: Recipe[]): Promise<void>
  remove(id: string): Promise<void>
}

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('The save was interrupted.'))
  })

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function indexedStore(first: IDBDatabase): RecipeStore {
  let db: Promise<IDBDatabase> = Promise.resolve(first)
  const watch = (conn: IDBDatabase) => {
    conn.onversionchange = () => conn.close()
    conn.onclose = () => {
      db = openDatabase().then((next) => (watch(next), next))
    }
  }
  watch(first)

  async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => Promise<T>): Promise<T> {
    const attempt = async () => {
      const tx = (await db).transaction(STORE, mode)
      const [value] = await Promise.all([work(tx.objectStore(STORE)), finished(tx)])
      return value
    }
    try {
      return await attempt()
    } catch {
      db = openDatabase().then((next) => (watch(next), next))
      return attempt()
    }
  }

  return {
    saving: true,
    all: () =>
      run('readonly', async (store) =>
        (await result(store.getAll())).map((row) => normalizeRecipe(row)).filter((r): r is Recipe => r !== null),
      ),
    put: (recipes) =>
      run('readwrite', async (store) => {
        for (const recipe of recipes) store.put(recipe)
      }),
    remove: (id) =>
      run('readwrite', async (store) => {
        store.delete(id)
      }),
  }
}

/** A book that lasts as long as the page, for when the device won't keep one. */
export function memoryStore(initial: Recipe[] = []): RecipeStore {
  const recipes = new Map(initial.map((r) => [r.id, r]))
  return {
    saving: false,
    all: async () => [...recipes.values()],
    put: async (list) => list.forEach((r) => recipes.set(r.id, r)),
    remove: async (id) => void recipes.delete(id),
  }
}

export async function openRecipeStore(): Promise<RecipeStore> {
  try {
    if (typeof indexedDB === 'undefined') return memoryStore()
    return indexedStore(await openDatabase())
  } catch {
    return memoryStore()
  }
}

/** Asks the browser not to clear the book to make room. Best effort; most say yes to an installed app. */
export function askToKeep(): void {
  try {
    void navigator.storage?.persist?.().catch(() => {})
  } catch {
    // Not offered here; nothing to do.
  }
}
