import { blankRecipe, type Recipe } from './recipe'
import { ALL, fold, tagChoices, tagsInUse, visibleRecipes } from './search'

let n = 0
const recipe = (over: Partial<Recipe>): Recipe => ({
  ...blankRecipe(),
  id: `r${++n}`,
  createdAt: `2026-11-${String(10 + n).padStart(2, '0')}T12:00:00.000Z`,
  ...over,
})

const salmon = recipe({ title: 'Garlic Butter Salmon', tags: ['Dinner'], ingredients: '4 salmon fillets\n3 tbsp butter', favorite: true, source: 'https://www.tiktok.com/@a/video/1' })
const salsa = recipe({ title: 'Jalapeño Salsa', tags: ['Snacks', 'Spicy'], ingredients: '2 jalapeños\n4 tomatoes' })
const cake = recipe({ title: 'Butter Cake', tags: ['Dessert', 'Baking'], ingredients: '1 cup butter\n2 cups flour', notes: 'Grandma liked it with salmon? No.' })
const book = [salmon, salsa, cake]
const titles = (list: Recipe[]) => list.map((r) => r.title)

describe('finding recipes', () => {
  it('shows the newest first, or A to Z', () => {
    expect(titles(visibleRecipes(book, ALL, 'newest'))).toEqual(['Butter Cake', 'Jalapeño Salsa', 'Garlic Butter Salmon'])
    expect(titles(visibleRecipes(book, ALL, 'az'))).toEqual(['Butter Cake', 'Garlic Butter Salmon', 'Jalapeño Salsa'])
  })

  it('searches names, ingredients, tags and notes, ignoring case and accents', () => {
    expect(titles(visibleRecipes(book, { ...ALL, query: 'JALAPENO' }, 'newest'))).toEqual(['Jalapeño Salsa'])
    expect(titles(visibleRecipes(book, { ...ALL, query: 'tomatoes' }, 'newest'))).toEqual(['Jalapeño Salsa'])
    expect(titles(visibleRecipes(book, { ...ALL, query: 'spicy' }, 'newest'))).toEqual(['Jalapeño Salsa'])
    expect(titles(visibleRecipes(book, { ...ALL, query: 'tiktok' }, 'newest'))).toEqual(['Garlic Butter Salmon'])
  })

  it('needs every word to match, and puts recipes named for the search first', () => {
    expect(titles(visibleRecipes(book, { ...ALL, query: 'butter flour' }, 'newest'))).toEqual(['Butter Cake'])
    // The cake's notes mention salmon, but the salmon is named for it.
    expect(titles(visibleRecipes(book, { ...ALL, query: 'salmon' }, 'newest'))).toEqual(['Garlic Butter Salmon', 'Butter Cake'])
  })

  it('narrows to one tag or to favorites', () => {
    expect(titles(visibleRecipes(book, { ...ALL, tag: 'dessert' }, 'newest'))).toEqual(['Butter Cake'])
    expect(titles(visibleRecipes(book, { ...ALL, favorites: true }, 'newest'))).toEqual(['Garlic Butter Salmon'])
    expect(visibleRecipes(book, { ...ALL, tag: 'Dessert', query: 'salsa' }, 'newest')).toEqual([])
  })

  it('folds accents', () => {
    expect(fold('Crème Brûlée')).toBe('creme brulee')
  })
})

describe('tags', () => {
  it('lists the tags in use, presets in their usual order and then the book’s own', () => {
    expect(tagsInUse(book)).toEqual(['Dinner', 'Snacks', 'Dessert', 'Baking', 'Spicy'])
  })

  it('offers every preset plus the book’s own tags and any just added', () => {
    expect(tagChoices(book, ['Air fryer'])).toEqual([
      'Breakfast',
      'Lunch',
      'Dinner',
      'Sides',
      'Snacks',
      'Dessert',
      'Drinks',
      'Air fryer',
      'Baking',
      'Spicy',
    ])
  })
})
