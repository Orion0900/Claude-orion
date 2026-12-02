/**
 * One recipe, laid out like a page of the book and made to cook from: tick
 * off ingredients as they go in and steps as they're done.
 */
import { useEffect, useState } from 'react'
import { addedLabel, factsLine, ingredientLines, sourceInfo, stepLines, type Recipe } from '../lib/recipe'
import { canKeepAwake, useWakeLock } from '../lib/wakeLock'
import { BackIcon, CheckIcon, HeartIcon, LinkIcon, PlayIcon, ShareIcon, SunIcon } from './Icons'

interface Props {
  recipe: Recipe
  onBack: () => void
  onEdit: () => void
  onFavorite: () => void
  onShare: () => void
  /** Keep the screen on while this page is open. */
  awake: boolean
  onAwake: (on: boolean) => void
}

/**
 * Ticks for one list. They last through the app being closed and reopened
 * mid-recipe (say, to rewatch the video), and clear when the list is edited.
 */
function useTicks(id: string, list: 'ingredients' | 'steps', text: string) {
  const key = `recipe-book.ticks.${id}.${list}`
  const [ticks, setTicks] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { text?: string; ticks?: number[] } | null
      return saved?.text === text && Array.isArray(saved.ticks) ? saved.ticks : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ text, ticks }))
    } catch {
      // Ticks are a convenience; without storage they last until the page closes.
    }
  }, [key, text, ticks])
  const toggle = (i: number) => setTicks((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))
  return { ticked: new Set(ticks), toggle, clear: () => setTicks([]) }
}

export function RecipeView({ recipe, onBack, onEdit, onFavorite, onShare, awake, onAwake }: Props) {
  const source = sourceInfo(recipe.source)
  const ingredients = ingredientLines(recipe.ingredients)
  const steps = stepLines(recipe.steps)
  const facts = factsLine(recipe)
  const notes = recipe.notes.trim()
  const had = useTicks(recipe.id, 'ingredients', recipe.ingredients)
  const done = useTicks(recipe.id, 'steps', recipe.steps)
  const cookable = canKeepAwake && ingredients.length + steps.length > 0
  useWakeLock(awake && cookable)
  let stepNumber = 0

  return (
    <div className="page">
      <nav className="topbar">
        <button type="button" className="back-btn" onClick={onBack}>
          <BackIcon />
          <span>Recipes</span>
        </button>
        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-btn fav${recipe.favorite ? ' on' : ''}`}
            aria-pressed={recipe.favorite}
            aria-label="Favorite"
            onClick={onFavorite}
          >
            <HeartIcon filled={recipe.favorite} />
          </button>
          <button type="button" className="icon-btn" aria-label="Share recipe" onClick={onShare}>
            <ShareIcon />
          </button>
          <button type="button" className="btn" onClick={onEdit}>
            Edit
          </button>
        </div>
      </nav>

      <article className="recipe">
        <header className={`recipe-head${recipe.photo ? ' has-photo' : ''}`}>
          {recipe.photo && (
            <figure className="photo">
              <img src={recipe.photo} alt={recipe.title} />
            </figure>
          )}
          <div className="recipe-intro">
            <p className="eyebrow">Added {addedLabel(recipe.createdAt)}</p>
            <h1>{recipe.title}</h1>
            {facts && <p className="facts">{facts}</p>}
            {recipe.tags.length > 0 && (
              <ul className="tag-list" aria-label="Tags">
                {recipe.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            )}
            {source && !source.url && <p className="source-note">From {source.name}</p>}
            {(source?.url || cookable) && (
              <div className="recipe-actions">
                {source?.url && (
                  <a className="source-btn" href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.action.startsWith('Watch') ? <PlayIcon /> : <LinkIcon />}
                    <span>{source.action}</span>
                  </a>
                )}
                {cookable && (
                  <button
                    type="button"
                    className={`awake-btn${awake ? ' on' : ''}`}
                    aria-pressed={awake}
                    onClick={() => onAwake(!awake)}
                  >
                    <SunIcon />
                    <span>{awake ? 'Screen stays on' : 'Keep screen on'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {ingredients.length || steps.length ? (
          <div className={`recipe-body${ingredients.length && steps.length ? ' both' : ''}`}>
            {ingredients.length > 0 && (
              <section className="ingredients" aria-labelledby="ingredients-heading">
                <div className="section-head">
                  <h2 id="ingredients-heading">Ingredients</h2>
                  {had.ticked.size > 0 && (
                    <button type="button" className="text-btn small" onClick={had.clear}>
                      Uncheck all
                    </button>
                  )}
                </div>
                <ul className="ingredient-list">
                  {ingredients.map((line, i) =>
                    line.kind === 'heading' ? (
                      <li key={i} className="sub">
                        {line.text}
                      </li>
                    ) : (
                      <li key={i}>
                        <label className={`tick${had.ticked.has(i) ? ' done' : ''}`}>
                          <input type="checkbox" checked={had.ticked.has(i)} onChange={() => had.toggle(i)} />
                          <span className="box" aria-hidden="true">
                            <CheckIcon />
                          </span>
                          <span className="tick-text">{line.text}</span>
                        </label>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            )}
            {steps.length > 0 && (
              <section className="steps" aria-labelledby="steps-heading">
                <div className="section-head">
                  <h2 id="steps-heading">Steps</h2>
                  {done.ticked.size > 0 && (
                    <button type="button" className="text-btn small" onClick={done.clear}>
                      Start over
                    </button>
                  )}
                </div>
                <ol className="step-list">
                  {steps.map((line, i) =>
                    line.kind === 'heading' ? (
                      <li key={i} className="sub">
                        {line.text}
                      </li>
                    ) : (
                      <li key={i}>
                        <button
                          type="button"
                          className={`step${done.ticked.has(i) ? ' done' : ''}`}
                          aria-pressed={done.ticked.has(i)}
                          onClick={() => done.toggle(i)}
                        >
                          <span className="step-n" aria-hidden="true">
                            {++stepNumber}
                          </span>
                          <span className="step-text">{line.text}</span>
                        </button>
                      </li>
                    ),
                  )}
                </ol>
              </section>
            )}
          </div>
        ) : (
          <p className="recipe-empty">
            {source?.url ? 'Just the link for now.' : 'Nothing written down yet.'} Tap <b>Edit</b> to add the ingredients
            and steps.
          </p>
        )}

        {notes && (
          <section className="notes" aria-labelledby="notes-heading">
            <h2 id="notes-heading">Our notes</h2>
            <p>{notes}</p>
          </section>
        )}
      </article>
    </div>
  )
}
