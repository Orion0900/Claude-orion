// Draws the PWA icons: an open recipe book on the app's terracotta, a heart
// on the right-hand page for the ones you love. Renders with Playwright's
// Chromium. Run: npm run icons
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
mkdirSync(out, { recursive: true })

const book = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fffaf1" />
      <stop offset="1" stop-color="#f3e6d1" />
    </linearGradient>
  </defs>
  <!-- the cover peeking out under the pages -->
  <path d="M50 80 C41 75 29 74 15 76 L15 31 C29 29 41 30 50 35 C59 30 71 29 85 31 L85 76 C71 74 59 75 50 80 Z" fill="#7e2c18" opacity="0.55" />
  <path d="M50 76 C42 71 31 70 19 72 L19 27 C31 25 42 26 50 31 Z" fill="url(#page)" />
  <path d="M50 76 C58 71 69 70 81 72 L81 27 C69 25 58 26 50 31 Z" fill="url(#page)" />
  <path d="M50 31 L50 76" stroke="#d9c4a6" stroke-width="1.4" />
  <g stroke="#dcc8aa" stroke-width="2.2" stroke-linecap="round">
    <path d="M26 38 C33 37 39 37.5 44 40" />
    <path d="M26 46 C33 45 39 45.5 44 48" />
    <path d="M26 54 C33 53 39 53.5 44 56" />
    <path d="M26 62 C31 61.3 35 61.5 38 62.6" />
  </g>
  <path d="M65.5 61 C65.5 61 56 55.2 56 48.4 A5.4 5.4 0 0 1 65.5 45.2 A5.4 5.4 0 0 1 75 48.4 C75 55.2 65.5 61 65.5 61 Z" fill="#c4513a" />
</svg>`

/** `scale` shrinks the book into the middle (maskable icons keep to the safe zone); `corner` rounds the tile. */
const page = (size, { scale, corner }) => `<!doctype html>
<style>
  html, body { margin: 0; background: transparent; }
  .tile {
    width: ${size}px; height: ${size}px; border-radius: ${corner * size}px;
    background: radial-gradient(circle at 50% 28%, #cf6447, #a93f26 74%);
    display: grid; place-items: center;
  }
  svg { width: ${size * 0.86 * scale}px; height: ${size * 0.86 * scale}px; display: block; }
</style>
<div class="tile">${book}</div>`

const browser = await chromium.launch()
async function render(file, size, options) {
  const tab = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await tab.setContent(page(size, options))
  writeFileSync(join(out, file), await tab.screenshot({ omitBackground: options.corner > 0 }))
  await tab.close()
}

// iOS masks the Home Screen icon itself and wants it square and opaque.
await render('apple-touch-icon.png', 180, { scale: 1, corner: 0 })
await render('icon-192.png', 192, { scale: 1, corner: 0.22 })
await render('icon-512.png', 512, { scale: 1, corner: 0.22 })
await render('icon-maskable-512.png', 512, { scale: 0.8, corner: 0 })
await browser.close()
console.log('icons written to', out)
