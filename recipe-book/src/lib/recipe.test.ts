import {
  blankRecipe,
  cleanSource,
  cleanTags,
  coverShade,
  factsLine,
  ingredientLines,
  initialOf,
  normalizeRecipe,
  recipeAsText,
  sourceInfo,
  stepLines,
  UNTITLED,
  type Recipe,
} from './recipe'

const recipe = (over: Partial<Recipe> = {}): Recipe => ({ ...blankRecipe(new Date('2026-12-01T12:00:00Z')), title: 'Salmon', ...over })

describe('ingredient lines', () => {
  it('drops bullets and blank lines but keeps quantities', () => {
    expect(ingredientLines('- 2 cups flour\n\n• 1 tsp salt\n▢ 3 eggs\n* ½ cup milk\n4 cloves garlic')).toEqual([
      { kind: 'item', text: '2 cups flour' },
      { kind: 'item', text: '1 tsp salt' },
      { kind: 'item', text: '3 eggs' },
      { kind: 'item', text: '½ cup milk' },
      { kind: 'item', text: '4 cloves garlic' },
    ])
  })

  it('reads a short line ending in a colon as a group heading', () => {
    expect(ingredientLines('For the sauce:\n3 tbsp butter\nSalt: to taste')).toEqual([
      { kind: 'heading', text: 'For the sauce' },
      { kind: 'item', text: '3 tbsp butter' },
      { kind: 'item', text: 'Salt: to taste' },
    ])
  })

  it('handles Windows line endings', () => {
    expect(ingredientLines('1 egg\r\n2 eggs').map((l) => l.text)).toEqual(['1 egg', '2 eggs'])
  })
})

describe('step lines', () => {
  it('drops the numbering people type, since the page numbers steps', () => {
    expect(stepLines('1. Heat oven\n2) Mix\nStep 3: Bake\nStep 4 - Cool\n5 - Serve\n1️⃣ Garnish').map((l) => l.text)).toEqual([
      'Heat oven',
      'Mix',
      'Bake',
      'Cool',
      'Serve',
      'Garnish',
    ])
  })

  it('keeps numbers that are part of the step', () => {
    expect(stepLines('2 eggs go in first\n10-12 minutes in the oven\n1.5 hours to rest\n350 degrees').map((l) => l.text)).toEqual([
      '2 eggs go in first',
      '10-12 minutes in the oven',
      '1.5 hours to rest',
      '350 degrees',
    ])
  })

  it('drops a line that was only a step number', () => {
    expect(stepLines('Step 1\nChop the onion').map((l) => l.text)).toEqual(['Chop the onion'])
  })
})

describe('sources', () => {
  it('names the big recipe sites and says what the button does', () => {
    expect(sourceInfo('https://www.tiktok.com/@chef/video/7212345678901234567')).toMatchObject({ name: 'TikTok', action: 'Watch on TikTok' })
    expect(sourceInfo('https://vm.tiktok.com/ZMabc123/')).toMatchObject({ name: 'TikTok' })
    expect(sourceInfo('https://pin.it/3xYz')).toMatchObject({ name: 'Pinterest', action: 'Open on Pinterest' })
    expect(sourceInfo('https://www.pinterest.co.uk/pin/123/')).toMatchObject({ name: 'Pinterest' })
    expect(sourceInfo('https://youtu.be/abc')).toMatchObject({ name: 'YouTube', action: 'Watch on YouTube' })
    expect(sourceInfo('https://m.youtube.com/watch?v=abc')).toMatchObject({ name: 'YouTube' })
    expect(sourceInfo('https://www.instagram.com/reel/abc/')).toMatchObject({ name: 'Instagram', action: 'Open on Instagram' })
    expect(sourceInfo('https://fb.watch/abc')).toMatchObject({ name: 'Facebook' })
  })

  it('names any other site by its address', () => {
    expect(sourceInfo('https://www.allrecipes.com/recipe/1/')).toEqual({
      url: 'https://www.allrecipes.com/recipe/1/',
      name: 'allrecipes.com',
      action: 'Open on allrecipes.com',
    })
  })

  it('keeps words that are not a link as words', () => {
    expect(sourceInfo("Grandma's recipe box")).toEqual({ url: null, name: "Grandma's recipe box", action: "Grandma's recipe box" })
    expect(sourceInfo('  ')).toBeNull()
  })

  it('pulls the link out of a pasted message', () => {
    expect(cleanSource('omg make this!! https://vm.tiktok.com/ZM123/ so good')).toBe('https://vm.tiktok.com/ZM123/')
    expect(cleanSource('(https://pin.it/abc).')).toBe('https://pin.it/abc')
    expect(cleanSource('  https://www.tiktok.com/@a/video/1?is_from_webapp=1  ')).toBe('https://www.tiktok.com/@a/video/1?is_from_webapp=1')
  })

  it('makes a bare address into a link and leaves words alone', () => {
    expect(cleanSource('allrecipes.com/recipe/1')).toBe('https://allrecipes.com/recipe/1')
    expect(cleanSource("Mom's card")).toBe("Mom's card")
    expect(cleanSource('Mom')).toBe('Mom')
  })
})

describe('normalizing', () => {
  const now = new Date('2026-12-02T08:00:00Z')

  it('fills in what a stored recipe is missing', () => {
    const r = normalizeRecipe({ id: 'a', title: '  Tacos ', tags: ['dinner', 'Dinner', ' quick  meals ', ''], favorite: 'yes' }, now)
    expect(r).toMatchObject({ id: 'a', title: 'Tacos', tags: ['Dinner', 'quick meals'], favorite: false, photo: '', ingredients: '' })
    expect(r?.createdAt).toBe(now.toISOString())
    expect(r?.updatedAt).toBe(now.toISOString())
  })

  it('gives a recipe without a name a stand-in, and drops one with nothing in it', () => {
    expect(normalizeRecipe({ id: 'b', source: 'https://pin.it/x' }, now)?.title).toBe(UNTITLED)
    expect(normalizeRecipe({ id: 'c', title: '   ' }, now)).toBeNull()
    expect(normalizeRecipe(null, now)).toBeNull()
    expect(normalizeRecipe('tacos', now)).toBeNull()
  })

  it('keeps only image data as a photo', () => {
    expect(normalizeRecipe({ title: 'a', photo: 'data:image/jpeg;base64,AAA' })?.photo).toBe('data:image/jpeg;base64,AAA')
    expect(normalizeRecipe({ title: 'a', photo: 'https://example.com/a.jpg' })?.photo).toBe('')
  })

  it('gives a recipe without an id a new one', () => {
    const a = normalizeRecipe({ title: 'a' })
    const b = normalizeRecipe({ title: 'b' })
    expect(a?.id).toBeTruthy()
    expect(a?.id).not.toBe(b?.id)
  })

  it('tidies tags', () => {
    expect(cleanTags(['DESSERT', 'dessert', 'Chicken', 'chicken ', 7])).toEqual(['Dessert', 'Chicken', '7'])
    expect(cleanTags('Dinner')).toEqual([])
  })
})

describe('showing a recipe', () => {
  it('says how many it serves and how long it takes', () => {
    expect(factsLine({ servings: '4', time: '25' })).toBe('Serves 4 · 25 min')
    expect(factsLine({ servings: 'Makes 12 cookies', time: '1 hr' })).toBe('Makes 12 cookies · 1 hr')
    expect(factsLine({ servings: '', time: '' })).toBe('')
  })

  it('picks a cover letter and a steady color', () => {
    expect(initialOf('  garlic salmon')).toBe('G')
    expect(initialOf('🍝 Pasta')).toBe('🍝')
    expect(initialOf('')).toBe('·')
    expect(coverShade('abc')).toBe(coverShade('abc'))
    expect(coverShade('abc')).toBeGreaterThanOrEqual(0)
    expect(coverShade('abc')).toBeLessThan(6)
  })

  it('writes the recipe out as text to send', () => {
    const text = recipeAsText(
      recipe({
        title: 'Garlic Butter Salmon',
        source: 'https://www.tiktok.com/@chef/video/1',
        servings: '4',
        time: '25 min',
        ingredients: '4 salmon fillets\nFor the sauce:\n- 3 tbsp butter',
        steps: '1. Heat the oven\nFor the sauce:\n2. Melt the butter',
        notes: 'Less lemon next time.',
      }),
    )
    expect(text).toBe(
      [
        'Garlic Butter Salmon\nhttps://www.tiktok.com/@chef/video/1',
        'Serves 4 · 25 min',
        'Ingredients\n• 4 salmon fillets\nFor the sauce:\n• 3 tbsp butter',
        'Steps\n1. Heat the oven\nFor the sauce:\n2. Melt the butter',
        'Notes\nLess lemon next time.',
      ].join('\n\n'),
    )
    expect(recipeAsText(recipe({ title: 'Pie', source: "Grandma's card" }))).toBe("Pie\nFrom Grandma's card")
  })
})
