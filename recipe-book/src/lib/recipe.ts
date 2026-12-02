/**
 * A recipe as the book keeps it, and the little reading a pasted recipe
 * needs: where a link goes, and the lines of a list.
 *
 * Ingredients and steps are kept exactly as typed or pasted, one per line,
 * so editing is just text. They're split into lines only to show them.
 */

export interface Recipe {
  id: string
  title: string
  /** A link (TikTok, Pinterest, a website) or a few words, like "Grandma's recipe box". */
  source: string
  /** A JPEG data URL, or '' for none. */
  photo: string
  tags: string[]
  favorite: boolean
  servings: string
  time: string
  /** One ingredient per line. */
  ingredients: string
  /** One step per line. */
  steps: string
  notes: string
  /** ISO timestamps. */
  createdAt: string
  updatedAt: string
}

/** The tags offered on every recipe; any others are the book's own. */
export const PRESET_TAGS = ['Breakfast', 'Lunch', 'Dinner', 'Sides', 'Snacks', 'Dessert', 'Drinks'] as const

export const UNTITLED = 'Untitled recipe'

export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    // Fall through: randomUUID needs a secure context.
  }
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function blankRecipe(now = new Date()): Recipe {
  const stamp = now.toISOString()
  return {
    id: newId(),
    title: '',
    source: '',
    photo: '',
    tags: [],
    favorite: false,
    servings: '',
    time: '',
    ingredients: '',
    steps: '',
    notes: '',
    createdAt: stamp,
    updatedAt: stamp,
  }
}

const text = (value: unknown) => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '')

/** A tag tidied up: single-spaced, not too long, and a preset in the preset's own spelling. */
export function canonicalTag(tag: string): string {
  const clean = tag.replace(/\s+/g, ' ').trim().slice(0, 30)
  return PRESET_TAGS.find((preset) => preset.toLowerCase() === clean.toLowerCase()) ?? clean
}

/** Tags without blanks or repeats (ignoring case), in the order given. */
export function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    const tag = canonicalTag(text(raw))
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
  }
  return out
}

const isDate = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value))

/** A recipe from storage or a backup, or null when there's nothing in it worth keeping. */
export function normalizeRecipe(raw: unknown, now = new Date()): Recipe | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const title = text(r.title).trim()
  const source = text(r.source).trim()
  const ingredients = text(r.ingredients)
  const steps = text(r.steps)
  const notes = text(r.notes)
  if (!title && !(source + ingredients + steps + notes).trim()) return null
  const createdAt = isDate(r.createdAt) ? new Date(r.createdAt).toISOString() : now.toISOString()
  const updatedAt = isDate(r.updatedAt) ? new Date(r.updatedAt).toISOString() : createdAt
  const photo = text(r.photo)
  return {
    id: text(r.id).trim() || newId(),
    title: title || UNTITLED,
    source,
    photo: photo.startsWith('data:image/') ? photo : '',
    tags: cleanTags(r.tags),
    favorite: r.favorite === true,
    servings: text(r.servings).trim(),
    time: text(r.time).trim(),
    ingredients,
    steps,
    notes,
    createdAt,
    updatedAt,
  }
}

// ------------------------------------------------------------------ lines

export interface Line {
  /** A heading names the lines under it, like "For the sauce". */
  kind: 'item' | 'heading'
  text: string
}

/** Bullets people type or paste: - • * ▢ ☐ and friends. */
const BULLET = /^(?:[-–—•*·▪◦○●▢☐□✓✔]|\[\s?\]|\(\s?\))\s*/
/** Keycap emoji numbers from captions: 1️⃣ 2️⃣. */
const KEYCAP = /^\d️?⃣\s*/
/** "1." "2)" "3:" "4 - " "Step 5:" "Step 6". Never "2 eggs", "1.5 hours" or "10-12 minutes". */
const STEP_NUMBER = /^(?:step\s*\d{1,2}\b[\s.):\-–]*|\d{1,2}(?:[.):](?!\d)|\s*[-–]\s)\s*)/i
/** A short line ending in a colon starts a group: "For the sauce:". */
const HEADING = /^(.{1,40}):$/

function toLines(text: string, strip: (line: string) => string): Line[] {
  const lines: Line[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = strip(raw.trim()).trim()
    if (!line) continue
    const heading = HEADING.exec(line)
    lines.push(heading ? { kind: 'heading', text: heading[1].trim() } : { kind: 'item', text: line })
  }
  return lines
}

/** Ingredients, one per line, with bullets dropped. Quantities stay: "2 cups flour". */
export const ingredientLines = (text: string): Line[] => toLines(text, (line) => line.replace(BULLET, ''))

/** Steps, one per line, with any numbering dropped; the page numbers them. */
export const stepLines = (text: string): Line[] =>
  toLines(text, (line) => line.replace(BULLET, '').replace(KEYCAP, '').replace(STEP_NUMBER, ''))

// ------------------------------------------------------------------ source

export interface SourceInfo {
  /** The link to open, or null when the source is just words. */
  url: string | null
  /** "TikTok", "allrecipes.com", or the words as written. */
  name: string
  /** What the button says: "Watch on TikTok". */
  action: string
}

const SITES: { host: RegExp; name: string; verb: string }[] = [
  { host: /(^|\.)tiktok\.com$/, name: 'TikTok', verb: 'Watch' },
  { host: /(^|\.)(youtube\.com|youtu\.be)$/, name: 'YouTube', verb: 'Watch' },
  { host: /(^|\.)instagram\.com$/, name: 'Instagram', verb: 'Open' },
  { host: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, name: 'Pinterest', verb: 'Open' },
  { host: /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/, name: 'Facebook', verb: 'Open' },
]

/** Something that is only a web address, with or without https://. */
const BARE_ADDRESS = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i
const URL_IN_TEXT = /https?:\/\/[^\s<>"'`]+/i
const TRAILING = /[.,!?;:'")\]]+$/

function asUrl(value: string): URL | null {
  const candidate = /^https?:\/\//i.test(value) ? value : BARE_ADDRESS.test(value) ? `https://${value}` : null
  if (!candidate) return null
  try {
    const url = new URL(candidate)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/**
 * What to keep from whatever was pasted: the link inside it ("so good!!
 * https://vm.tiktok.com/ZM123/" keeps just the link), a bare address made
 * into a link, or the words as written.
 */
export function cleanSource(input: string): string {
  const value = input.trim()
  if (!value) return ''
  const found = URL_IN_TEXT.exec(value)
  if (found) return found[0].replace(TRAILING, '')
  if (!/\s/.test(value) && asUrl(value)) return `https://${value}`
  return value
}

export function sourceInfo(source: string): SourceInfo | null {
  const value = source.trim()
  if (!value) return null
  const url = asUrl(value)
  if (!url) return { url: null, name: value, action: value }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '')
  const site = SITES.find((s) => s.host.test(host))
  const name = site?.name ?? host
  return { url: url.href, name, action: `${site?.verb ?? 'Open'} on ${name}` }
}

// ------------------------------------------------------------------ showing

/** "Serves 4", or what was typed when it says more ("Makes 12 cookies"). */
export function servingsLabel(servings: string): string {
  const value = servings.trim()
  if (!value) return ''
  return /^\d/.test(value) ? `Serves ${value}` : value
}

/** "25 min" from a bare 25, otherwise as typed. */
export function timeLabel(time: string): string {
  const value = time.trim()
  return /^\d+$/.test(value) ? `${value} min` : value
}

export const factsLine = (recipe: Pick<Recipe, 'servings' | 'time'>) =>
  [servingsLabel(recipe.servings), timeLabel(recipe.time)].filter(Boolean).join(' · ')

/** The first letter (or emoji) of the title, for a cover without a photo. */
export const initialOf = (title: string) => (Array.from(title.trim())[0] ?? '·').toUpperCase()

/** Which of the cover colors a recipe without a photo gets; steady for a recipe. */
export function coverShade(id: string, shades = 6): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % shades
}

export const addedLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** The recipe as plain text, for sending in a message. */
export function recipeAsText(recipe: Recipe): string {
  const parts: string[] = []
  const head = [recipe.title]
  const source = sourceInfo(recipe.source)
  if (source) head.push(source.url ?? `From ${source.name}`)
  parts.push(head.join('\n'))
  const facts = factsLine(recipe)
  if (facts) parts.push(facts)

  const ingredients = ingredientLines(recipe.ingredients)
  if (ingredients.length) {
    parts.push(['Ingredients', ...ingredients.map((l) => (l.kind === 'heading' ? `${l.text}:` : `• ${l.text}`))].join('\n'))
  }
  const steps = stepLines(recipe.steps)
  if (steps.length) {
    let n = 0
    parts.push(['Steps', ...steps.map((l) => (l.kind === 'heading' ? `${l.text}:` : `${++n}. ${l.text}`))].join('\n'))
  }
  if (recipe.notes.trim()) parts.push(`Notes\n${recipe.notes.trim()}`)
  return parts.join('\n\n')
}
