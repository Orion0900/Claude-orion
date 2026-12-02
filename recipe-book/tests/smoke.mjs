// Drives the built app on an iPad-sized, touch-enabled screen the way it'll
// be used: an empty book, a TikTok recipe pasted in with a photo and tags,
// cooking from it with ticks, a recipe with no link and one that's only a
// link, search, tags, favorites and order, a reload, editing and cancelling,
// sharing, a backup, renaming the book, deleting with Undo, restoring the
// backup, and then the same on an iPhone. Fails on any page or console error.
// Run after `npm run build`. SHOTS=<dir> saves screenshots along the way.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { IPAD, IPHONE, fakePhoto, fitsWidth, launch, serve, watchErrors } from './harness.mjs'

const shots = process.env.SHOTS
const scratch = mkdtempSync(join(tmpdir(), 'recipe-book-'))
const server = await serve(4205)
const browser = await launch()

const text = (page, selector) => page.locator(selector).first().innerText()
const texts = (page, selector) => page.locator(selector).allInnerTexts()
const hash = (page) => new URL(page.url()).hash
const cards = (page) => texts(page, '.card-title')
const toast = (page) => page.locator('.toast span').first().innerText()

// iPadOS reports five touch points; Chromium's touch emulation reports one.
const ipad = await browser.newContext({ ...IPAD, acceptDownloads: true })
await ipad.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }))
// A stand-in for the screen wake lock that counts the locks held.
await ipad.addInitScript(() => {
  window.__locks = 0
  const wakeLock = { request: async () => (window.__locks++, { release: async () => void window.__locks-- }) }
  Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => wakeLock })
})
const page = await ipad.newPage()
const errors = watchErrors(page)
const shot = (name, fullPage = false) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage })

// ------------------------------------------------------------ an empty book

await page.goto(server.url)
await page.waitForSelector('.empty')
assert.equal(await text(page, '.book-title h1'), 'Our Recipe Book')
assert.equal(await text(page, '.eyebrow'), 'A NEW BOOK')
assert.match(await text(page, '.banner.hint'), /Add to Home Screen/)
assert.ok(await fitsWidth(page))
await shot('01-empty')

// The install hint goes away for good once dismissed.
await page.tap('.banner.hint .icon-btn')
assert.equal(await page.locator('.banner.hint').count(), 0)

// ------------------------------------------------------------ a TikTok recipe

await page.tap('.empty .btn.primary')
await page.waitForSelector('.form')
assert.equal(hash(page), '#/new')
assert.equal(await text(page, '.topbar-title'), 'New recipe')

// Pasting a whole message into the link keeps just the link.
await page.evaluate(() => {
  const data = new DataTransfer()
  data.setData('text/plain', 'omg make this!! https://www.tiktok.com/@chef/video/7212345678901234567 so good')
  document.querySelector('#f-source').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
})
assert.equal(await page.inputValue('#f-source'), 'https://www.tiktok.com/@chef/video/7212345678901234567')
assert.equal(await text(page, '.detected'), 'TikTok link')

// A name is the one thing it needs.
await page.tap('.topbar .btn.primary')
assert.equal(await text(page, '.field-error'), 'Give the recipe a name.')
assert.equal(hash(page), '#/new')
await page.fill('#f-title', 'Garlic Butter Salmon')
assert.equal(await page.locator('.field-error').count(), 0)

// A photo from the camera roll is shrunk to a JPEG.
await page.setInputFiles('input[aria-label="Add a photo"]', { name: 'salmon.png', mimeType: 'image/png', buffer: await fakePhoto(page, 18) })
await page.waitForSelector('.photo-field img')
const photo = await page.getAttribute('.photo-field img', 'src')
assert.ok(photo.startsWith('data:image/jpeg'))
const { w, h } = await page.evaluate(
  (src) => new Promise((done) => { const i = new Image(); i.onload = () => done({ w: i.naturalWidth, h: i.naturalHeight }); i.src = src }),
  photo,
)
assert.deepEqual([w, h], [1200, 900])

// Tags: a preset and one of our own.
await page.tap('.tag-picker .chip:text-is("Dinner")')
await page.fill('.new-tag input', 'salmon ')
await page.press('.new-tag input', 'Enter')
assert.deepEqual(await texts(page, '.tag-picker .chip[aria-pressed="true"]'), ['Dinner', 'salmon'])
await page.fill('#f-servings', '4')
await page.fill('#f-time', '25')
await page.fill('#f-ingredients', '4 salmon fillets\nFor the sauce:\n- 3 tbsp butter\n- 4 cloves garlic, minced\n1 lemon')
await page.fill('#f-steps', '1. Heat the oven to 400°F.\n2. Melt the butter with the garlic.\n3. Spoon it over the salmon and bake for 12 minutes.')
await page.fill('#f-notes', 'Less lemon next time.\nSam wants it every week.')
// The textareas grow with what's in them instead of scrolling.
assert.ok(await page.$eval('#f-notes', (el) => el.scrollHeight <= el.clientHeight + 1))
await shot('02-form', true)
await page.tap('.form-end .btn.primary')

await page.waitForSelector('.recipe')
assert.match(hash(page), /^#\/recipe\//)
const salmonHash = hash(page)
assert.equal(await text(page, '.recipe-intro h1'), 'Garlic Butter Salmon')
assert.equal(await text(page, '.facts'), 'Serves 4 · 25 min')
assert.deepEqual(await texts(page, '.tag-list li'), ['Dinner', 'salmon'])
assert.equal(await text(page, '.source-btn'), 'Watch on TikTok')
assert.equal(await page.getAttribute('.source-btn', 'href'), 'https://www.tiktok.com/@chef/video/7212345678901234567')
assert.equal(await page.getAttribute('.source-btn', 'target'), '_blank')
assert.deepEqual(await texts(page, '.ingredient-list li'), ['4 salmon fillets', 'FOR THE SAUCE', '3 tbsp butter', '4 cloves garlic, minced', '1 lemon'])
assert.deepEqual(await texts(page, '.step-n'), ['1', '2', '3'])
assert.deepEqual(await texts(page, '.step-text'), [
  'Heat the oven to 400°F.',
  'Melt the butter with the garlic.',
  'Spoon it over the salmon and bake for 12 minutes.',
])
assert.equal(await text(page, '.notes p'), 'Less lemon next time.\nSam wants it every week.')
assert.ok(await fitsWidth(page))
await shot('03-recipe', true)

// Cooking: the screen can stay on while the recipe is open.
assert.equal(await text(page, '.awake-btn'), 'Keep screen on')
await page.tap('.awake-btn')
assert.equal(await text(page, '.awake-btn'), 'Screen stays on')
await page.waitForFunction(() => window.__locks === 1)
await page.tap('.awake-btn')
await page.waitForFunction(() => window.__locks === 0)
await page.tap('.awake-btn')
await page.waitForFunction(() => window.__locks === 1)

// Tick an ingredient and a step. Ticks last through a reload.
await page.tap('.tick >> nth=1')
await page.tap('.step >> nth=0')
assert.equal(await page.locator('.tick.done').count(), 1)
assert.equal(await page.getAttribute('.step >> nth=0', 'aria-pressed'), 'true')
await page.reload()
await page.waitForSelector('.recipe')
assert.equal(await page.locator('.tick.done').count(), 1)
assert.equal(await page.locator('.step.done').count(), 1)
await page.tap('.ingredients .text-btn')
assert.equal(await page.locator('.tick.done').count(), 0)

// Back goes to the book, reload or not.
await page.tap('.back-btn')
await page.waitForSelector('.grid')
assert.equal(await page.evaluate(() => window.__locks), 0)
assert.match(hash(page), /^(#\/)?$/)
assert.deepEqual(await cards(page), ['Garlic Butter Salmon'])
assert.equal(await text(page, '.cover-badge'), 'TikTok')

// ------------------------------------------------------------ two more

async function addRecipe({ source, title, tag, ingredients }) {
  await page.tap('.book-actions .btn.primary')
  await page.waitForSelector('.form')
  await page.fill('#f-source', source)
  await page.fill('#f-title', title)
  await page.tap(`.tag-picker .chip:text-is("${tag}")`)
  if (ingredients) await page.fill('#f-ingredients', ingredients)
  await page.tap('.topbar .btn.primary')
  await page.waitForSelector('.recipe')
}

await addRecipe({ source: "Grandma's recipe box", title: 'Brown Butter Cookies', tag: 'Dessert', ingredients: '1 cup butter\n2 cups flour' })
assert.equal(await text(page, '.source-note'), "From Grandma's recipe box")
assert.equal(await page.locator('.source-btn').count(), 0)
assert.equal(await page.locator('.steps').count(), 0)
await page.tap('.back-btn')
await page.waitForSelector('.grid')

// The link typed without https:// still becomes a link.
await addRecipe({ source: 'pin.it/3xYzAb', title: 'Overnight Oats', tag: 'Breakfast' })
assert.equal(await text(page, '.source-btn'), 'Open on Pinterest')
assert.equal(await page.getAttribute('.source-btn', 'href'), 'https://pin.it/3xYzAb')
assert.match(await text(page, '.recipe-empty'), /^Just the link for now\. Tap Edit/)
assert.equal(await page.locator('.awake-btn').count(), 0)
await page.tap('.back-btn')
await page.waitForSelector('.grid')

await page.tap('.book-actions .btn.primary')
await page.waitForSelector('.form')
await page.fill('#f-source', 'https://www.tiktok.com/@chef/video/7212345678901234567')
assert.equal(await text(page, '.twin'), 'Already in the book as “Garlic Butter Salmon”.')
page.once('dialog', (d) => d.accept())
await page.tap('.topbar .back-btn')
await page.waitForSelector('.grid')

// ------------------------------------------------------------ finding them

assert.deepEqual(await cards(page), ['Overnight Oats', 'Brown Butter Cookies', 'Garlic Butter Salmon'])
assert.equal(await text(page, '.eyebrow'), '3 RECIPES')
assert.deepEqual(await texts(page, '.chips .chip'), ['All', 'Breakfast', 'Dinner', 'Dessert', 'salmon'])

// A favorite from the card's heart brings the Favorites chip.
await page.tap('.card:has-text("Garlic Butter Salmon") .fav-btn')
assert.equal(await page.getAttribute('.card:has-text("Garlic Butter Salmon") .fav-btn', 'aria-pressed'), 'true')
assert.deepEqual(await texts(page, '.chips .chip'), ['All', 'Favorites', 'Breakfast', 'Dinner', 'Dessert', 'salmon'])
await page.tap('.chip:has-text("Favorites")')
assert.deepEqual(await cards(page), ['Garlic Butter Salmon'])
await page.tap('.chip:text-is("Dessert")')
assert.deepEqual(await cards(page), ['Brown Butter Cookies'])
await page.tap('.chip:text-is("Dessert")')
assert.equal(await cards(page).then((c) => c.length), 3)

await page.fill('.search input', 'garlic')
assert.deepEqual(await cards(page), ['Garlic Butter Salmon'])
await page.fill('.search input', 'butter')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Garlic Butter Salmon'])
await page.fill('.search input', 'pinterest')
assert.deepEqual(await cards(page), ['Overnight Oats'])
await page.fill('.search input', 'lasagna')
assert.equal(await text(page, '.no-matches p'), 'No recipes match “lasagna”.')
await page.tap('.no-matches .btn')
assert.equal(await page.inputValue('.search input'), '')
assert.equal(await cards(page).then((c) => c.length), 3)

await page.tap('.sort-btn')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Garlic Butter Salmon', 'Overnight Oats'])
assert.ok(await fitsWidth(page))
await shot('04-book')

// Everything is still there after a reload, in the same order.
await page.reload()
await page.waitForSelector('.grid')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Garlic Butter Salmon', 'Overnight Oats'])
assert.equal(await page.getAttribute('.card:has-text("Garlic Butter Salmon") .fav-btn', 'aria-pressed'), 'true')
assert.ok((await page.getAttribute('.card:has-text("Garlic Butter Salmon") .cover img', 'src')).startsWith('data:image/jpeg'))

// ------------------------------------------------------------ editing

await page.tap('.card:has-text("Garlic Butter Salmon") .card-link')
await page.waitForSelector('.recipe')
assert.equal(hash(page), salmonHash)
await page.tap('.topbar .btn:text-is("Edit")')
await page.waitForSelector('.form')
assert.equal(await text(page, '.topbar-title'), 'Edit recipe')
assert.equal(await page.inputValue('#f-title'), 'Garlic Butter Salmon')

// Cancel asks before throwing changes away.
await page.fill('#f-notes', 'Changed my mind')
page.once('dialog', (d) => d.dismiss())
await page.tap('.topbar .back-btn')
assert.equal(await text(page, '.topbar-title'), 'Edit recipe')
page.once('dialog', (d) => d.accept())
await page.tap('.topbar .back-btn')
await page.waitForSelector('.recipe')
assert.equal(await text(page, '.notes p'), 'Less lemon next time.\nSam wants it every week.')

await page.tap('.topbar .btn:text-is("Edit")')
await page.waitForSelector('.form')
await page.fill('#f-title', 'Sheet Pan Garlic Butter Salmon')
await page.tap('.form-end .btn.primary')
await page.waitForSelector('.recipe')
assert.equal(hash(page), salmonHash)
assert.equal(await text(page, '.recipe-intro h1'), 'Sheet Pan Garlic Butter Salmon')
// Saving went back to the recipe, so one more back is the book.
await page.tap('.back-btn')
await page.waitForSelector('.grid')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Overnight Oats', 'Sheet Pan Garlic Butter Salmon'])

// ------------------------------------------------------------ sharing

await page.tap('.card:has-text("Sheet Pan") .card-link')
await page.waitForSelector('.recipe')
await page.evaluate(() => {
  window.__shared = null
  navigator.share = async (data) => {
    window.__shared = data
  }
})
await page.tap('[aria-label="Share recipe"]')
const shared = await page.evaluate(() => window.__shared)
assert.equal(shared.title, 'Sheet Pan Garlic Butter Salmon')
assert.match(shared.text, /^Sheet Pan Garlic Butter Salmon\nhttps:\/\/www\.tiktok\.com\/@chef\/video\/7212345678901234567\n\nServes 4 · 25 min\n\nIngredients\n• 4 salmon fillets\nFor the sauce:\n• 3 tbsp butter/)
assert.match(shared.text, /Steps\n1\. Heat the oven to 400°F\.\n2\. Melt the butter/)
await page.tap('.back-btn')
await page.waitForSelector('.grid')

// ------------------------------------------------------------ the book's page

await page.tap('[aria-label="Book name and backups"]')
await page.waitForSelector('.sheet')
assert.match(await text(page, '.sheet-status'), /^3 recipes saved on this iPad\. No backup yet\.$/)
const [download] = await Promise.all([page.waitForEvent('download'), page.tap('.sheet .btn:text-is("Back up recipes")')])
assert.match(download.suggestedFilename(), /^recipe-book-\d{4}-\d{2}-\d{2}\.json$/)
const backupPath = join(scratch, download.suggestedFilename())
await download.saveAs(backupPath)
const backup = JSON.parse(readFileSync(backupPath, 'utf8'))
assert.equal(backup.app, 'recipe-book')
assert.equal(backup.recipes.length, 3)
assert.ok(backup.recipes.find((r) => r.title === 'Sheet Pan Garlic Butter Salmon').photo.startsWith('data:image/jpeg'))
assert.equal(await toast(page), 'Backed up 3 recipes.')
assert.match(await text(page, '.sheet-status'), /Last backup [A-Z][a-z]{2} \d{1,2}, \d{4}\.$/)

await page.fill('#book-name', 'The Kitchen Journal')
await page.press('#book-name', 'Enter')
await shot('05-menu')
await page.tap('.sheet [aria-label="Close"]')
assert.equal(await page.locator('.sheet').count(), 0)
assert.equal(await text(page, '.book-title h1'), 'The Kitchen Journal')

// ------------------------------------------------------------ deleting and restoring

async function deleteCookies() {
  await page.tap('.card:has-text("Brown Butter Cookies") .card-link')
  await page.waitForSelector('.recipe')
  await page.tap('.topbar .btn:text-is("Edit")')
  await page.waitForSelector('.form')
  page.once('dialog', (d) => d.accept())
  await page.tap('.text-btn.danger')
  await page.waitForSelector('.grid')
  assert.match(hash(page), /^(#\/)?$/)
}

await deleteCookies()
assert.equal(await toast(page), 'Deleted “Brown Butter Cookies”.')
assert.deepEqual(await cards(page), ['Overnight Oats', 'Sheet Pan Garlic Butter Salmon'])
await page.tap('.toast-action')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Overnight Oats', 'Sheet Pan Garlic Butter Salmon'])

await deleteCookies()
// Delete went back to the book; swiping forward again doesn't bring back the deleted recipe's page.
await page.goForward()
await page.waitForFunction(() => document.querySelector('.grid') && !document.querySelector('.recipe, .form'))
assert.deepEqual(await cards(page), ['Overnight Oats', 'Sheet Pan Garlic Butter Salmon'])

await page.tap('[aria-label="Book name and backups"]')
await page.setInputFiles('input[aria-label="Restore a backup"]', backupPath)
await page.waitForSelector('.sheet', { state: 'detached' })
assert.equal(await toast(page), 'Added 1 recipe.')
assert.deepEqual(await cards(page), ['Brown Butter Cookies', 'Overnight Oats', 'Sheet Pan Garlic Butter Salmon'])

const notBackup = join(scratch, 'notes.json')
writeFileSync(notBackup, '{"hello": "world"}')
await page.tap('[aria-label="Book name and backups"]')
await page.setInputFiles('input[aria-label="Restore a backup"]', notBackup)
await page.waitForFunction(() => document.querySelector('.toast span')?.textContent?.includes("isn't a Recipe Book backup"))
await page.tap('.sheet [aria-label="Close"]')

await page.reload()
await page.waitForSelector('.grid')
assert.equal(await text(page, '.book-title h1'), 'The Kitchen Journal')
assert.equal(await cards(page).then((c) => c.length), 3)

// A recipe that isn't there says so.
await page.goto(`${server.url}#/recipe/nope`)
await page.waitForSelector('.empty h2')
assert.equal(await text(page, '.empty h2'), "That recipe isn't in the book")

// Offline support registers.
assert.ok(await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => Boolean(r))))

// Landscape: ingredients and steps side by side.
await page.setViewportSize({ width: 1180, height: 820 })
await page.goto(`${server.url}${salmonHash}`)
await page.waitForSelector('.recipe')
const [ing, steps] = await Promise.all(['.ingredients', '.steps'].map((s) => page.locator(s).boundingBox()))
assert.ok(steps.x > ing.x + ing.width, 'steps sit beside the ingredients')
assert.ok(await fitsWidth(page))
await shot('06-landscape')

// ------------------------------------------------------------ a backup reminder

const desk = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true, acceptDownloads: true })
const big = await desk.newPage()
const deskErrors = watchErrors(big)
await big.goto(server.url)
await big.waitForSelector('.empty')
assert.equal(await big.locator('.banner').count(), 0)
const six = join(scratch, 'six.json')
const dishes = ['Shakshuka', 'Pho', 'Banana Bread', 'Caesar Salad', 'Chili', 'Tiramisu']
writeFileSync(six, JSON.stringify({ app: 'recipe-book', version: 1, recipes: dishes.map((title, i) => ({ id: `s${i}`, title })) }))
await big.tap('[aria-label="Book name and backups"]')
await big.setInputFiles('input[aria-label="Restore a backup"]', six)
await big.waitForSelector('.grid')
assert.equal(await toast(big), 'Added 6 recipes.')
assert.match(await text(big, '.banner.hint'), /^Time for a backup\. Your recipes live on this device only\./)
await big.tap('.banner .text-btn:text-is("Not now")')
assert.equal(await big.locator('.banner').count(), 0)
await big.reload()
await big.waitForSelector('.banner.hint')
await Promise.all([big.waitForEvent('download'), big.tap('.banner .btn:text-is("Back up")')])
await big.waitForSelector('.banner', { state: 'detached' })
await big.reload()
await big.waitForSelector('.grid')
assert.equal(await big.locator('.banner').count(), 0)
await desk.close()

// ------------------------------------------------------------ iPhone

const phone = await browser.newContext(IPHONE)
const small = await phone.newPage()
const phoneErrors = watchErrors(small)
await small.goto(server.url)
await small.waitForSelector('.empty')
assert.match(await text(small, '.banner.hint'), /Add to Home Screen/)
assert.ok(await fitsWidth(small))
await small.tap('.book-actions .btn.primary')
await small.waitForSelector('.form')
assert.ok(await fitsWidth(small))
await small.fill('#f-title', 'Iced Matcha')
await small.tap('.form-end .btn.primary')
await small.waitForSelector('.recipe')
assert.match(await text(small, '.recipe-empty'), /^Nothing written down yet/)
assert.ok(await fitsWidth(small))
await small.tap('.back-btn')
await small.waitForSelector('.grid')
assert.ok(await fitsWidth(small))
if (shots) await small.screenshot({ path: `${shots}/07-iphone.png` })

assert.deepEqual([...errors, ...deskErrors, ...phoneErrors], [])
await browser.close()
server.close()
console.log('smoke: ok')
