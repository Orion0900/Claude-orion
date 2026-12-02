/** The book's own page: its name, where it's kept, and backups. */
import { useEffect, useRef, useState } from 'react'
import { addedLabel } from '../lib/recipe'
import { CloseIcon } from './Icons'

interface Props {
  name: string
  onRename: (name: string) => void
  count: number
  saving: boolean
  device: string
  lastBackup: string | null
  onBackup: () => void
  onRestore: (file: File) => void
  onClose: () => void
}

export function BookMenu({ name, onRename, count, saving, device, lastBackup, onBackup, onRestore, onClose }: Props) {
  const [draftName, setDraftName] = useState(name)
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    sheet.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const commitName = () => onRename(draftName)
  const recipes = `${count} recipe${count === 1 ? '' : 's'}`

  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1} ref={sheet}>
        <header className="sheet-head">
          <h2 id="sheet-title">Your book</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>

        <div className="field">
          <label className="field-label" htmlFor="book-name">
            Book name
          </label>
          <input
            id="book-name"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), commitName())}
            placeholder="Our Recipe Book"
            enterKeyHint="done"
          />
        </div>

        <section className="sheet-section">
          <h3>Backups</h3>
          <p className="sheet-status">
            {saving ? `${recipes} saved on this ${device}.` : `${recipes}, not saved: this browser isn't keeping them.`}{' '}
            {lastBackup ? `Last backup ${addedLabel(lastBackup)}.` : 'No backup yet.'}
          </p>
          <div className="sheet-buttons">
            <button type="button" className="btn primary" onClick={onBackup} disabled={count === 0}>
              Back up recipes
            </button>
            <label className="btn">
              Restore a backup
              <input
                type="file"
                accept="application/json,.json"
                className="hidden-input"
                aria-label="Restore a backup"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) onRestore(file)
                }}
              />
            </label>
          </div>
          <p className="field-hint">
            A backup is one file with every recipe and photo. Save it to Files or iCloud Drive now and then. To put the book on
            another iPad or iPhone, AirDrop the file there and restore it in the app. Restoring adds recipes and never deletes
            any.
          </p>
        </section>
      </div>
    </div>
  )
}
