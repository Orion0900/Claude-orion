/**
 * Backups: the whole book, photos and all, as one JSON file. It's how a
 * book outlives a lost iPad, and how it moves to another device: AirDrop
 * the file over and restore it there.
 */
import { normalizeRecipe, type Recipe } from './recipe'

const APP = 'recipe-book'
const NOT_A_BACKUP = "That file isn't a Recipe Book backup."

const pad = (n: number) => String(n).padStart(2, '0')

export function backupFileName(now: Date): string {
  return `recipe-book-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

export function toBackup(recipes: Recipe[], now: Date): string {
  return JSON.stringify({ app: APP, version: 1, exportedAt: now.toISOString(), recipes }, null, 2)
}

/** The recipes in a backup file; throws a message fit to show when it isn't one. */
export function fromBackup(text: string): Recipe[] {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error(NOT_A_BACKUP)
  }
  const file = raw as { app?: unknown; recipes?: unknown } | null
  if (!file || typeof file !== 'object' || file.app !== APP || !Array.isArray(file.recipes)) throw new Error(NOT_A_BACKUP)
  return file.recipes.map((r) => normalizeRecipe(r)).filter((r): r is Recipe => r !== null)
}

export interface Merge {
  /** Every recipe after the restore. */
  recipes: Recipe[]
  /** The recipes that changed: new ones and newer copies. These are the ones to save. */
  changed: Recipe[]
  added: number
  updated: number
}

/**
 * A backup folded into the book. Recipes the book doesn't have are added;
 * one it has is replaced only by a copy edited more recently, so restoring
 * an old backup never undoes newer work. Nothing is deleted.
 */
export function mergeRecipes(book: Recipe[], incoming: Recipe[]): Merge {
  const byId = new Map(book.map((r) => [r.id, r]))
  const changed: Recipe[] = []
  let added = 0
  let updated = 0
  for (const recipe of incoming) {
    const mine = byId.get(recipe.id)
    if (!mine) added++
    else if (recipe.updatedAt > mine.updatedAt) updated++
    else continue
    byId.set(recipe.id, recipe)
    changed.push(recipe)
  }
  return { recipes: [...byId.values()], changed, added, updated }
}

/** "Added 3 recipes and updated 1." */
export function mergeSummary({ added, updated }: Pick<Merge, 'added' | 'updated'>): string {
  const count = (n: number) => `${n} recipe${n === 1 ? '' : 's'}`
  if (!added && !updated) return 'Every recipe in that backup is already in the book.'
  if (!updated) return `Added ${count(added)}.`
  if (!added) return `Updated ${count(updated)}.`
  return `Added ${count(added)} and updated ${updated}.`
}

const DAY = 24 * 60 * 60 * 1000

/** Time to suggest a backup: a book worth keeping that has never been backed up, or not for a month. */
export function backupDue(count: number, lastBackup: string | null, now: Date): boolean {
  if (count < 5) return false
  const last = lastBackup ? Date.parse(lastBackup) : Number.NaN
  return Number.isNaN(last) || now.getTime() - last > 30 * DAY
}
