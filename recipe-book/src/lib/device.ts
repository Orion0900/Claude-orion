/** What kind of device this is, for words like "saved on this iPad", and whether the app is installed. */

export function deviceName(): 'iPad' | 'iPhone' | 'device' {
  if (typeof navigator === 'undefined') return 'device'
  const ua = navigator.userAgent
  // iPadOS Safari introduces itself as a Mac; a Mac has no touch screen.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/iPhone|iPod/.test(ua)) return 'iPhone'
  return 'device'
}

/** Opened from the Home Screen rather than in a browser tab. */
export function isInstalled(): boolean {
  try {
    return (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}
