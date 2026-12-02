/**
 * Keeping the screen on while cooking, so the iPad on the counter doesn't
 * lock between steps. The system lets go when the app goes to the
 * background, so it's asked again whenever the app comes back.
 */
import { useEffect } from 'react'

export const canKeepAwake = typeof navigator !== 'undefined' && 'wakeLock' in navigator

export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || !canKeepAwake) return
    let live = true
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (live) lock = next
        else void next.release().catch(() => {})
      } catch {
        // Not allowed right now (low battery, say); the next return to the app asks again.
      }
    }
    const onVisible = () => void request()
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [on])
}
