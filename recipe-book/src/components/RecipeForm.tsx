/**
 * Adding or editing a recipe. The link comes first, since most recipes
 * start as a TikTok or Pinterest link; everything but the name is optional.
 */
import { useRef, useState, type ReactNode } from 'react'
import { blankRecipe, canonicalTag, cleanSource, cleanTags, sourceInfo, type Recipe } from '../lib/recipe'
import { photoFromFile } from '../lib/photo'
import { tagChoices } from '../lib/search'
import { BackIcon, CameraIcon, CheckIcon, PlusIcon } from './Icons'

interface Props {
  /** The recipe to edit; null for a new one. */
  initial: Recipe | null
  /** The book, for its tags. */
  recipes: Recipe[]
  onSave: (recipe: Recipe) => void
  onCancel: () => void
  onDelete?: () => void
}

type Draft = Pick<Recipe, 'title' | 'source' | 'photo' | 'tags' | 'servings' | 'time' | 'ingredients' | 'steps' | 'notes'>

const draftOf = (r: Recipe): Draft => ({
  title: r.title,
  source: r.source,
  photo: r.photo,
  tags: r.tags,
  servings: r.servings,
  time: r.time,
  ingredients: r.ingredients,
  steps: r.steps,
  notes: r.notes,
})

const canPaste = typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function'

export function RecipeForm({ initial, recipes, onSave, onCancel, onDelete }: Props) {
  const [base] = useState(() => initial ?? blankRecipe())
  const [draft, setDraft] = useState<Draft>(() => draftOf(base))
  const [missingTitle, setMissingTitle] = useState(false)
  const [photoState, setPhotoState] = useState<'idle' | 'working' | string>('idle')
  const [newTag, setNewTag] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)
  const sourceRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const source = sourceInfo(draft.source)
  // The same video saved twice is easy to do from TikTok; say so, but don't stop it.
  const twin = source?.url ? recipes.find((r) => r.id !== base.id && sourceInfo(r.source)?.url === source.url) : undefined
  const choices = tagChoices(recipes, draft.tags)
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(base))

  function save() {
    const title = draft.title.trim()
    if (!title) {
      setMissingTitle(true)
      titleRef.current?.focus()
      titleRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    const pendingTag = canonicalTag(newTag)
    onSave({
      ...base,
      ...draft,
      title,
      source: cleanSource(draft.source),
      tags: cleanTags(pendingTag ? [...draft.tags, pendingTag] : draft.tags),
      servings: draft.servings.trim(),
      time: draft.time.trim(),
      ingredients: draft.ingredients.trim(),
      steps: draft.steps.trim(),
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    })
  }

  function cancel() {
    if (dirty && !window.confirm(initial ? 'Discard your changes?' : 'Discard this recipe?')) return
    onCancel()
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) set('source', cleanSource(text))
    } catch {
      // Not allowed or nothing there: the field is right here to paste into by hand.
      sourceRef.current?.focus()
    }
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setPhotoState('working')
    try {
      set('photo', await photoFromFile(file))
      setPhotoState('idle')
    } catch (error) {
      setPhotoState(error instanceof Error ? error.message : "That photo couldn't be opened.")
    }
  }

  function toggleTag(tag: string) {
    set('tags', draft.tags.some((t) => t.toLowerCase() === tag.toLowerCase()) ? draft.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...draft.tags, tag])
  }

  function addTag() {
    const tag = canonicalTag(newTag)
    if (tag && !draft.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) set('tags', [...draft.tags, tag])
    setNewTag('')
  }

  return (
    <div className="page form-page">
      <nav className="topbar">
        <button type="button" className="back-btn" onClick={cancel}>
          <BackIcon />
          <span>Cancel</span>
        </button>
        <h1 className="topbar-title">{initial ? 'Edit recipe' : 'New recipe'}</h1>
        <button type="button" className="btn primary" onClick={save}>
          Save
        </button>
      </nav>

      <div className="form">
        <Field label="Link" htmlFor="f-source" hint="Paste the TikTok, Pinterest or website link, or write where it's from.">
          <div className="input-row">
            <input
              id="f-source"
              ref={sourceRef}
              value={draft.source}
              onChange={(e) => set('source', e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text')
                if (!text) return
                e.preventDefault()
                set('source', cleanSource(text))
              }}
              onBlur={() => set('source', cleanSource(draft.source))}
              placeholder="https://www.tiktok.com/…"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
            />
            {canPaste && (
              <button type="button" className="btn" onClick={paste}>
                Paste
              </button>
            )}
          </div>
          {source && (
            <p className="detected">
              <CheckIcon />
              {source.url ? `${source.name} link` : `From ${source.name}`}
            </p>
          )}
          {twin && <p className="twin">Already in the book as “{twin.title}”.</p>}
        </Field>

        <Field label="Name" htmlFor="f-title" error={missingTitle && !draft.title.trim() ? 'Give the recipe a name.' : undefined}>
          <input
            id="f-title"
            ref={titleRef}
            className="title-input"
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="Garlic butter salmon"
            autoCapitalize="words"
            aria-invalid={missingTitle && !draft.title.trim()}
          />
        </Field>

        <Field label="Photo">
          {draft.photo ? (
            <div className="photo-field">
              <img src={draft.photo} alt="" />
              <div className="photo-actions">
                <label className="btn">
                  Change
                  <input type="file" accept="image/*" className="hidden-input" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
                </label>
                <button type="button" className="btn" onClick={() => set('photo', '')}>
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <label className={`photo-drop${photoState === 'working' ? ' working' : ''}`}>
              <CameraIcon />
              <span className="photo-drop-title">{photoState === 'working' ? 'Adding photo…' : 'Add a photo'}</span>
              <span className="photo-drop-hint">Your dish, or a screenshot from the video</span>
              <input
                type="file"
                accept="image/*"
                className="hidden-input"
                aria-label="Add a photo"
                onChange={(e) => void pickPhoto(e.target.files?.[0])}
              />
            </label>
          )}
          {photoState !== 'idle' && photoState !== 'working' && <p className="field-error">{photoState}</p>}
        </Field>

        <Field label="Tags">
          <div className="tag-picker">
            {choices.map((tag) => {
              const on = draft.tags.some((t) => t.toLowerCase() === tag.toLowerCase())
              return (
                <button key={tag} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleTag(tag)}>
                  {tag}
                </button>
              )
            })}
            <span className="new-tag">
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addTag()
                  }
                }}
                placeholder="New tag"
                aria-label="New tag"
                enterKeyHint="done"
              />
              <button type="button" className="icon-btn small" aria-label="Add tag" onClick={addTag} disabled={!newTag.trim()}>
                <PlusIcon />
              </button>
            </span>
          </div>
        </Field>

        <div className="two-up">
          <Field label="Serves" htmlFor="f-servings">
            <input id="f-servings" value={draft.servings} onChange={(e) => set('servings', e.target.value)} placeholder="4" />
          </Field>
          <Field label="Time" htmlFor="f-time">
            <input id="f-time" value={draft.time} onChange={(e) => set('time', e.target.value)} placeholder="30 min" />
          </Field>
        </div>

        <Field label="Ingredients" htmlFor="f-ingredients" hint="One per line. A line ending in a colon, like “For the sauce:”, starts a group.">
          <AutoText
            id="f-ingredients"
            value={draft.ingredients}
            onChange={(v) => set('ingredients', v)}
            placeholder={'2 salmon fillets\n3 tbsp butter\n4 cloves garlic, minced'}
            rows={6}
          />
        </Field>

        <Field label="Steps" htmlFor="f-steps" hint="One step per line. They're numbered for you.">
          <AutoText
            id="f-steps"
            value={draft.steps}
            onChange={(v) => set('steps', v)}
            placeholder={'Heat the oven to 400°F.\nMelt the butter with the garlic.\nBake the salmon for 12 minutes.'}
            rows={6}
          />
        </Field>

        <Field label="Notes" htmlFor="f-notes">
          <AutoText
            id="f-notes"
            value={draft.notes}
            onChange={(v) => set('notes', v)}
            placeholder="What you changed, what you'd do next time, who loved it."
            rows={3}
          />
        </Field>

        <div className="form-end">
          <button type="button" className="btn primary big" onClick={save}>
            {initial ? 'Save changes' : 'Save recipe'}
          </button>
          {onDelete && (
            <button type="button" className="text-btn danger" onClick={onDelete}>
              Delete this recipe
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      {htmlFor ? (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className="field-label">{label}</span>
      )}
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}

/** A textarea that grows with what's in it, so a long recipe never scrolls inside a box. */
function AutoText({ id, value, onChange, placeholder, rows }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; rows: number }) {
  return (
    <div className="autotext" data-value={`${value || placeholder}\n`}>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows} />
    </div>
  )
}
