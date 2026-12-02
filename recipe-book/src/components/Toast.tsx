/** One short message at the bottom of the screen, sometimes with an Undo. */
import { useEffect } from 'react'

export interface ToastMessage {
  /** Changes for every new message, so the same words twice still show twice. */
  key: number
  text: string
  action?: { label: string; run: () => void }
}

export function Toast({ toast, onDone }: { toast: ToastMessage | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onDone, toast.action ? 6000 : 3500)
    return () => clearTimeout(timer)
  }, [toast, onDone])

  return (
    <div className="toast-slot" aria-live="polite">
      {toast && (
        <div className="toast" key={toast.key} role="status">
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.action?.run()
                onDone()
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
