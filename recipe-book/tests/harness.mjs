// Shared pieces for the browser checks: a static server for the build and iPad- and iPhone-shaped browsers.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2',
}

export async function serve(port = 4205, root = DIST) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
    if (path.endsWith('/')) path += 'index.html'
    try {
      const body = await readFile(join(root, path))
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end('not found')
    }
  })
  await new Promise((r) => server.listen(port, r))
  return { url: `http://localhost:${port}/`, close: () => server.close() }
}

/** An 11-inch iPad in portrait. iPadOS Safari introduces itself as a Mac with a touch screen. */
export const IPAD = {
  viewport: { width: 820, height: 1180 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'en-US',
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
}

export const IPHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: 'en-US',
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
}

export const launch = () => chromium.launch()

/** Collects page errors and console errors so a check can fail on them. */
export function watchErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

/** True when nothing on the page is wider than the screen. */
export const fitsWidth = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

/** A made-up food photo, drawn in the page: a plate on a table. Returns PNG bytes. */
export async function fakePhoto(page, hue) {
  const base64 = await page.evaluate((h) => {
    const c = document.createElement('canvas')
    c.width = 1600
    c.height = 1200
    const g = c.getContext('2d')
    const table = g.createLinearGradient(0, 0, 1600, 1200)
    table.addColorStop(0, `hsl(${h + 20} 30% 72%)`)
    table.addColorStop(1, `hsl(${h + 10} 28% 52%)`)
    g.fillStyle = table
    g.fillRect(0, 0, 1600, 1200)
    g.fillStyle = 'rgba(0,0,0,0.12)'
    g.beginPath(); g.ellipse(820, 640, 500, 430, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fbf8f2'
    g.beginPath(); g.ellipse(800, 600, 480, 420, 0, 0, Math.PI * 2); g.fill()
    const food = g.createRadialGradient(760, 560, 40, 800, 600, 300)
    food.addColorStop(0, `hsl(${h} 75% 62%)`)
    food.addColorStop(1, `hsl(${h - 15} 65% 38%)`)
    g.fillStyle = food
    g.beginPath(); g.ellipse(800, 600, 300, 250, -0.3, 0, Math.PI * 2); g.fill()
    g.fillStyle = 'hsl(100 45% 38%)'
    for (const [x, y] of [[700, 470], [890, 520], [760, 700], [930, 660]]) { g.beginPath(); g.ellipse(x, y, 34, 16, x / 100, 0, Math.PI * 2); g.fill() }
    return c.toDataURL('image/png').split(',')[1]
  }, hue)
  return Buffer.from(base64, 'base64')
}
