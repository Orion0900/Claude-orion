/**
 * The book on screen and on the device. Changes show at once and are
 * written right after; a write that fails is reported, and the change stays
 * on screen so nothing typed is lost.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { mergeRecipes, type Merge } from './lib/backup'
import { askToKeep, memoryStore, openRecipeStore, type RecipeStore } from './lib/db'
import type { Recipe } from './lib/recipe'

export type BookState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; recipes: Recipe[]; saving: boolean }

export interface Book {
  state: BookState
  save(recipe: Recipe): void
  remove(id: string): void
  /** Folds a backup in and says what changed. */
  restore(incoming: Recipe[]): Merge
  retry(): void
}

export function useBook(onWriteError: (message: string) => void): Book {
  const [state, setState] = useState<BookState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const store = useRef<RecipeStore>(memoryStore())
  const asked = useRef(false)

  useEffect(() => {
    let live = true
    void (async () => {
      const opened = await openRecipeStore()
      try {
        const recipes = await opened.all()
        if (!live) return
        store.current = opened
        setState({ status: 'ready', recipes, saving: opened.saving })
      } catch {
        if (live) setState({ status: 'error' })
      }
    })()
    return () => {
      live = false
    }
  }, [attempt])

  const write = useCallback(
    async (job: (s: RecipeStore) => Promise<void>) => {
      try {
        await job(store.current)
        if (!asked.current && store.current.saving) {
          asked.current = true
          askToKeep()
        }
      } catch {
        onWriteError("Couldn't save that on this device. Try again in a moment.")
      }
    },
    [onWriteError],
  )

  const setRecipes = (change: (recipes: Recipe[]) => Recipe[]) =>
    setState((s) => (s.status === 'ready' ? { ...s, recipes: change(s.recipes) } : s))

  const recipes = state.status === 'ready' ? state.recipes : []

  return {
    state,
    save(recipe) {
      setRecipes((list) => (list.some((r) => r.id === recipe.id) ? list.map((r) => (r.id === recipe.id ? recipe : r)) : [...list, recipe]))
      void write((s) => s.put([recipe]))
    },
    remove(id) {
      setRecipes((list) => list.filter((r) => r.id !== id))
      void write((s) => s.remove(id))
    },
    restore(incoming) {
      const merge = mergeRecipes(recipes, incoming)
      if (merge.changed.length) {
        setRecipes(() => merge.recipes)
        void write((s) => s.put(merge.changed))
      }
      return merge
    },
    retry() {
      setState({ status: 'loading' })
      setAttempt((n) => n + 1)
    },
  }
}
