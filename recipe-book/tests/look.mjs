// Saves screenshots of a filled-in book, as the installed app: the book and a
// recipe on an iPad in both themes and both orientations, the form, and the
// book and a recipe on an iPhone.
// Run after `npm run build`: node tests/look.mjs <dir>
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPAD, IPHONE, fakePhoto, launch, serve } from './harness.mjs'

const dir = process.argv[2] ?? 'shots'
mkdirSync(dir, { recursive: true })
const server = await serve(4206)
const browser = await launch()

const BOOK = [
  {
    title: 'Marry Me Chicken',
    source: 'https://www.tiktok.com/@cook/video/7301234567890123456',
    tags: ['Dinner', 'Chicken'],
    servings: '4',
    time: '35',
    favorite: true,
    hue: 24,
    ingredients:
      '4 chicken thighs\nSalt and pepper\n2 tbsp olive oil\nFor the sauce:\n3 cloves garlic, minced\n1 cup heavy cream\n½ cup sun-dried tomatoes\n½ cup parmesan\n1 tsp chili flakes\nFresh basil',
    steps:
      '1. Season the chicken and sear it in the oil until golden, about 5 minutes a side.\n2. Take the chicken out and soften the garlic in the same pan.\n3. Stir in the cream, sun-dried tomatoes, parmesan and chili flakes.\n4. Put the chicken back and simmer for 10 minutes.\n5. Finish with basil and serve over pasta or rice.',
    notes: 'Half the chili flakes for the kids.\nEven better with a squeeze of lemon at the end.',
  },
  { title: 'Crispy Smashed Potatoes', source: 'https://vm.tiktok.com/ZMh4xY7/', tags: ['Sides'], time: '50', hue: 42 },
  { title: 'Baked Feta Pasta', source: 'https://www.tiktok.com/@feta/video/6912345678901234567', tags: ['Dinner'], servings: '4', time: '40', hue: 6, favorite: true, ingredients: '1 block feta\n2 pints cherry tomatoes\n12 oz pasta\nOlive oil, garlic, basil' },
  { title: 'Overnight Oats', source: 'https://pin.it/3xYzAb', tags: ['Breakfast'], time: '5' },
  { title: "Grandma's Banana Bread", source: "Grandma's recipe box", tags: ['Dessert'], servings: '1 loaf', time: '1 hr 10 min', hue: 32, ingredients: '3 ripe bananas\n⅓ cup melted butter\n¾ cup sugar\n1 egg\n1 tsp vanilla\n1 tsp baking soda\n1½ cups flour' },
  { title: 'Spicy Vodka Rigatoni', source: 'https://www.instagram.com/reel/C1a2b3c4d5/', tags: ['Dinner'], time: '30' },
  { title: 'Iced Brown Sugar Latte', source: 'https://www.tiktok.com/@coffee/video/7311111111111111111', tags: ['Drinks'], time: '5' },
  { title: 'Greek Chicken Bowls', source: 'https://www.budgetbytes.com/greek-chicken-bowls/', tags: ['Lunch', 'Chicken', 'Meal prep'], servings: '4', time: '45', hue: 88 },
]

/** The book as a backup file, photos drawn in the page, newest last. */
async function backupFile(page) {
  const recipes = []
  for (const [i, { hue, ...r }] of BOOK.entries()) {
    const photo = hue === undefined ? '' : `data:image/png;base64,${(await fakePhoto(page, hue)).toString('base64')}`
    const day = new Date(Date.UTC(2026, 11, 1) - i * 9 * 86_400_000).toISOString()
    recipes.push({ id: `look-${i}`, photo, createdAt: day, updatedAt: day, ...r })
  }
  const file = join(dir, 'look-backup.json')
  writeFileSync(file, JSON.stringify({ app: 'recipe-book', version: 1, recipes }))
  return file
}

async function open(device, colorScheme) {
  const context = await browser.newContext({ ...device, colorScheme })
  // As the installed app: from the Home Screen, so no hint to install it.
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 })
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true })
    Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => ({ request: async () => ({ release: async () => {} }) }) })
    try {
      localStorage.setItem('recipe-book.last-backup', new Date().toISOString())
    } catch {}
  })
  const page = await context.newPage()
  await page.goto(server.url)
  await page.waitForSelector('.empty')
  await page.tap('[aria-label="Book name and backups"]')
  await page.setInputFiles('input[aria-label="Restore a backup"]', await backupFile(page))
  await page.waitForSelector('.grid')
  await page.waitForSelector('.toast', { state: 'detached', timeout: 8000 })
  await page.evaluate(() => document.fonts.ready)
  return { context, page }
}

const recipe = async (page, title) => {
  await page.tap(`.card:has-text("${title}") .card-link`)
  await page.waitForSelector('.recipe')
  await page.evaluate(() => document.fonts.ready)
}

for (const scheme of ['light', 'dark']) {
  const { context, page } = await open(IPAD, scheme)
  await page.screenshot({ path: join(dir, `ipad-book-${scheme}.png`) })
  await recipe(page, 'Marry Me Chicken')
  await page.tap('.ingredient-list .tick >> nth=0')
  await page.tap('.ingredient-list .tick >> nth=1')
  await page.tap('.step >> nth=0')
  await page.tap('.awake-btn')
  await page.screenshot({ path: join(dir, `ipad-recipe-${scheme}.png`), fullPage: true })
  await page.setViewportSize({ width: 1180, height: 820 })
  await page.screenshot({ path: join(dir, `ipad-landscape-${scheme}.png`) })
  await page.tap('.back-btn')
  await page.waitForSelector('.grid')
  await page.screenshot({ path: join(dir, `ipad-landscape-book-${scheme}.png`) })
  if (scheme === 'light') {
    await page.setViewportSize({ width: 820, height: 1180 })
    await recipe(page, 'Marry Me Chicken')
    await page.tap('.topbar .btn:text-is("Edit")')
    await page.waitForSelector('.form')
    await page.screenshot({ path: join(dir, 'ipad-form-light.png') })
  }
  await context.close()
}

for (const scheme of ['light', 'dark']) {
  const { context, page } = await open(IPHONE, scheme)
  await page.screenshot({ path: join(dir, `iphone-book-${scheme}.png`) })
  await recipe(page, 'Marry Me Chicken')
  await page.screenshot({ path: join(dir, `iphone-recipe-${scheme}.png`), fullPage: true })
  await context.close()
}

await browser.close()
server.close()
console.log('screenshots in', dir)
