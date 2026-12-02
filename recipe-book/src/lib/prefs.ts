/**
 * Small preferences kept in localStorage: the book's name, its order, and
 * a few reminders. None of it matters if it can't be saved.
 */
import type { SortOrder } from './search'

const KEY = {
  name: 'recipe-book.name',
  sort: 'recipe-book.sort',
  lastBackup: 'recipe-book.last-backup',
  hint: 'recipe-book.install-hint-dismissed',
}

export const DEFAULT_BOOK_NAME = 'Our Recipe Book'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private browsing or a full disk: it just won't be remembered.
  }
}

export const prefs = {
  bookName: () => read(KEY.name)?.trim() || DEFAULT_BOOK_NAME,
  setBookName: (name: string) => write(KEY.name, name.trim().slice(0, 60)),
  sort: (): SortOrder => (read(KEY.sort) === 'az' ? 'az' : 'newest'),
  setSort: (sort: SortOrder) => write(KEY.sort, sort),
  lastBackup: () => read(KEY.lastBackup),
  setLastBackup: (iso: string) => write(KEY.lastBackup, iso),
  hintDismissed: () => read(KEY.hint) === '1',
  dismissHint: () => write(KEY.hint, '1'),
}
