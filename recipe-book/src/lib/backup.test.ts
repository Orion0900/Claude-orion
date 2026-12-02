import { backupDue, backupFileName, fromBackup, mergeRecipes, mergeSummary, toBackup } from './backup'
import { blankRecipe, type Recipe } from './recipe'

const recipe = (id: string, over: Partial<Recipe> = {}): Recipe => ({
  ...blankRecipe(new Date('2026-11-01T12:00:00Z')),
  id,
  title: `Recipe ${id}`,
  ...over,
})

describe('backups', () => {
  const now = new Date(2026, 11, 2, 9, 30)

  it('names the file for the day', () => {
    expect(backupFileName(now)).toBe('recipe-book-2026-12-02.json')
  })

  it('round-trips every recipe, photos included', () => {
    const book = [recipe('a', { photo: 'data:image/jpeg;base64,AAAA', tags: ['Dinner'], favorite: true }), recipe('b')]
    expect(fromBackup(toBackup(book, now))).toEqual(book)
  })

  it('refuses files that are not backups', () => {
    expect(() => fromBackup('not json')).toThrow("That file isn't a Recipe Book backup.")
    expect(() => fromBackup('{"app":"92hard","recipes":[]}')).toThrow("isn't a Recipe Book backup")
    expect(() => fromBackup('{"app":"recipe-book"}')).toThrow("isn't a Recipe Book backup")
  })

  it('skips recipes in a backup that have nothing in them', () => {
    const text = JSON.stringify({ app: 'recipe-book', version: 1, recipes: [{ id: 'x', title: '' }, { id: 'y', title: 'Soup' }] })
    expect(fromBackup(text).map((r) => r.id)).toEqual(['y'])
  })
})

describe('restoring', () => {
  const older = '2026-11-01T12:00:00.000Z'
  const newer = '2026-11-20T12:00:00.000Z'

  it('adds new recipes, takes newer copies, keeps newer work and deletes nothing', () => {
    const book = [recipe('a', { updatedAt: older }), recipe('b', { title: 'Mine, edited', updatedAt: newer }), recipe('c')]
    const backup = [recipe('a', { title: 'Theirs, edited', updatedAt: newer }), recipe('b', { title: 'Old', updatedAt: older }), recipe('d')]
    const merge = mergeRecipes(book, backup)
    expect(merge.added).toBe(1)
    expect(merge.updated).toBe(1)
    expect(merge.changed.map((r) => r.id)).toEqual(['a', 'd'])
    expect(Object.fromEntries(merge.recipes.map((r) => [r.id, r.title]))).toEqual({
      a: 'Theirs, edited',
      b: 'Mine, edited',
      c: 'Recipe c',
      d: 'Recipe d',
    })
  })

  it('says what happened', () => {
    expect(mergeSummary({ added: 0, updated: 0 })).toBe('Every recipe in that backup is already in the book.')
    expect(mergeSummary({ added: 1, updated: 0 })).toBe('Added 1 recipe.')
    expect(mergeSummary({ added: 0, updated: 2 })).toBe('Updated 2 recipes.')
    expect(mergeSummary({ added: 3, updated: 1 })).toBe('Added 3 recipes and updated 1.')
  })
})

describe('backup reminders', () => {
  const now = new Date('2026-12-02T12:00:00Z')

  it('waits for a book worth keeping', () => {
    expect(backupDue(4, null, now)).toBe(false)
    expect(backupDue(5, null, now)).toBe(true)
  })

  it('asks again a month after the last backup', () => {
    expect(backupDue(12, '2026-11-20T12:00:00Z', now)).toBe(false)
    expect(backupDue(12, '2026-10-20T12:00:00Z', now)).toBe(true)
    expect(backupDue(12, 'garbage', now)).toBe(true)
  })
})
