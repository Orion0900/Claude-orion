/**
 * Pages as #hash routes, so the back swipe and a reload both land where
 * they should. Each entry remembers how deep in the app it is, so "back"
 * never leaves the app: from a page opened directly it goes to the book.
 */
import { useEffect, useState } from 'react'

export type Route = { name: 'book' } | { name: 'recipe'; id: string } | { name: 'new' } | { name: 'edit'; id: string }

export function parseHash(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/')
  const key = id ? decodeURIComponent(id) : ''
  if (page === 'recipe' && key) return { name: 'recipe', id: key }
  if (page === 'edit' && key) return { name: 'edit', id: key }
  if (page === 'new') return { name: 'new' }
  return { name: 'book' }
}

export function hrefFor(route: Route): string {
  switch (route.name) {
    case 'recipe':
    case 'edit':
      return `#/${route.name}/${encodeURIComponent(route.id)}`
    case 'new':
      return '#/new'
    default:
      return '#/'
  }
}

const depth = (): number => {
  const value = (history.state as { depth?: unknown } | null)?.depth
  return typeof value === 'number' ? value : 0
}

const CHANGE = 'recipe-book:route'

export function go(route: Route, { replace = false } = {}): void {
  const href = hrefFor(route)
  if (replace) history.replaceState({ depth: depth() }, '', href)
  else history.pushState({ depth: depth() + 1 }, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

/** One page back, or to `fallback` when this is the first page the app opened on. */
export function back(fallback: Route = { name: 'book' }): void {
  if (depth() > 0) history.back()
  else go(fallback, { replace: true })
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const update = () => setRoute(parseHash(location.hash))
    window.addEventListener('popstate', update)
    window.addEventListener('hashchange', update)
    window.addEventListener(CHANGE, update)
    return () => {
      window.removeEventListener('popstate', update)
      window.removeEventListener('hashchange', update)
      window.removeEventListener(CHANGE, update)
    }
  }, [])
  return route
}

/** Back to the page the app opened on, normally the book. */
export function home(): void {
  const d = depth()
  if (d > 0) history.go(-d)
  else go({ name: 'book' }, { replace: true })
}
