/**
 * Finding a recipe: search words, one tag or favorites, and the order the
 * book is shown in.
 */
import { PRESET_TAGS, sourceInfo, type Recipe } from './recipe'

export interface BookFilter {
  query: string
  /** Only recipes with this tag; null for every tag. */
  tag: string | null
  favorites: boolean
}

export type SortOrder = 'newest' | 'az'

export const ALL: BookFilter = { query: '', tag: null, favorites: false }

/** Lowercase without accents, so "jalapeno" finds "jalapeño". */
export const fold = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const words = (query: string) => fold(query).split(/\s+/).filter(Boolean)

/** Everything a search looks through: not the steps, where "oven" would find every recipe. */
function haystack(recipe: Recipe): string {
  const source = sourceInfo(recipe.source)
  return fold([recipe.title, recipe.tags.join(' '), recipe.ingredients, recipe.notes, recipe.source, source?.name ?? ''].join('\n'))
}

const hasAll = (text: string, terms: string[]) => terms.every((term) => text.includes(term))

const byTitle = (a: Recipe, b: Recipe) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true })
const byNewest = (a: Recipe, b: Recipe) => b.createdAt.localeCompare(a.createdAt) || byTitle(a, b)

/** The recipes to show, in order. A search puts recipes named for it first. */
export function visibleRecipes(recipes: Recipe[], filter: BookFilter, sort: SortOrder): Recipe[] {
  const terms = words(filter.query)
  const tag = filter.tag?.toLowerCase() ?? null
  const shown = recipes.filter(
    (r) =>
      (!filter.favorites || r.favorite) &&
      (!tag || r.tags.some((t) => t.toLowerCase() === tag)) &&
      (!terms.length || hasAll(haystack(r), terms)),
  )
  shown.sort(sort === 'az' ? byTitle : byNewest)
  if (!terms.length) return shown
  const named = shown.filter((r) => hasAll(fold(r.title), terms))
  return [...named, ...shown.filter((r) => !named.includes(r))]
}

/** Tags used in the book: the presets in their usual order, then the book's own A to Z. */
export function tagsInUse(recipes: Pick<Recipe, 'tags'>[]): string[] {
  const used = new Map<string, string>()
  for (const recipe of recipes) for (const tag of recipe.tags) if (!used.has(tag.toLowerCase())) used.set(tag.toLowerCase(), tag)
  const presets = PRESET_TAGS.filter((p) => used.has(p.toLowerCase()))
  const own = [...used.values()].filter((t) => !PRESET_TAGS.some((p) => p.toLowerCase() === t.toLowerCase()))
  return [...presets, ...own.sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))]
}

/** The tags a recipe can pick from: every preset, then the book's own. */
export function tagChoices(recipes: Pick<Recipe, 'tags'>[], picked: string[] = []): string[] {
  const own = tagsInUse([...recipes, { tags: picked }]).filter(
    (t) => !PRESET_TAGS.some((p) => p.toLowerCase() === t.toLowerCase()),
  )
  return [...PRESET_TAGS, ...own]
}
