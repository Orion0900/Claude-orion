/** The book: every recipe as a card, with search, tags and favorites to narrow it down. */
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { timeLabel, type Recipe } from '../lib/recipe'
import { hrefFor } from '../lib/router'
import { tagsInUse, visibleRecipes, type BookFilter, type SortOrder } from '../lib/search'
import { Cover } from './Cover'
import { BookIcon, CloseIcon, HeartIcon, MoreIcon, PlusIcon, SearchIcon, ShareIcon, SortIcon } from './Icons'

interface Props {
  name: string
  recipes: Recipe[]
  saving: boolean
  filter: BookFilter
  onFilter: (filter: BookFilter) => void
  sort: SortOrder
  onSort: (sort: SortOrder) => void
  onOpen: (id: string) => void
  onNew: () => void
  onFavorite: (recipe: Recipe) => void
  onMenu: () => void
  /** "iPad", "iPhone" or "device". */
  device: string
  installHint: boolean
  onDismissHint: () => void
  backupHint: boolean
  onBackup: () => void
  onBackupLater: () => void
}

/** A plain tap, not one meant to open the link somewhere else. */
const plainClick = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)

export function BookView(props: Props) {
  const { name, recipes, saving, filter, onFilter, sort, onSort, onOpen, onNew, onFavorite, onMenu } = props
  const tags = useMemo(() => tagsInUse(recipes), [recipes])
  const hasFavorites = recipes.some((r) => r.favorite)
  // A tag or favorites filter that no longer matches anything falls back to everything.
  const tag = tags.find((t) => t.toLowerCase() === filter.tag?.toLowerCase()) ?? null
  const favorites = filter.favorites && hasFavorites
  const shown = useMemo(
    () => visibleRecipes(recipes, { query: filter.query, tag, favorites }, sort),
    [recipes, filter.query, tag, favorites, sort],
  )
  const count = recipes.length
  const showAll = () => onFilter({ query: '', tag: null, favorites: false })

  return (
    <main className="book">
      <header className="book-head">
        <div className="book-title">
          <p className="eyebrow">{count ? `${count} recipe${count === 1 ? '' : 's'}` : 'A new book'}</p>
          <h1>{name}</h1>
        </div>
        <div className="book-actions">
          <button type="button" className="icon-btn" aria-label="Book name and backups" onClick={onMenu}>
            <MoreIcon />
          </button>
          <button type="button" className="btn primary" onClick={onNew}>
            <PlusIcon />
            <span>New recipe</span>
          </button>
        </div>
      </header>

      {props.installHint && (
        <aside className="banner hint">
          <ShareIcon className="banner-icon" />
          <p>
            <strong>Put it on your Home Screen.</strong> Tap Share, then <b>Add to Home Screen</b>. It opens like an app,
            works offline, and keeps its own copy of the book, so add your recipes there.
          </p>
          <button type="button" className="icon-btn small" aria-label="Dismiss" onClick={props.onDismissHint}>
            <CloseIcon />
          </button>
        </aside>
      )}
      {props.backupHint && (
        <aside className="banner hint">
          <BookIcon className="banner-icon" />
          <p>
            <strong>Time for a backup.</strong> Your recipes live on this {props.device} only. Save a copy to Files or
            iCloud Drive so they're safe.
          </p>
          <div className="banner-buttons">
            <button type="button" className="btn small primary" onClick={props.onBackup}>
              Back up
            </button>
            <button type="button" className="text-btn small" onClick={props.onBackupLater}>
              Not now
            </button>
          </div>
        </aside>
      )}
      {!saving && (
        <p className="banner warn" role="alert">
          This browser isn't keeping recipes, so anything added here will be gone when it closes. Open the app from the
          Home Screen, or leave private browsing.
        </p>
      )}

      {count === 0 ? (
        <section className="empty">
          <div className="empty-art" aria-hidden="true">
            <BookIcon />
          </div>
          <h2>Every recipe you love, in one place</h2>
          <p>
            Save the ones you find on TikTok, Pinterest or anywhere else, with the link to the video, the ingredients and
            your own notes.
          </p>
          <button type="button" className="btn primary big" onClick={onNew}>
            <PlusIcon />
            <span>Add your first recipe</span>
          </button>
        </section>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">
              <SearchIcon />
              <input
                type="search"
                value={filter.query}
                onChange={(e) => onFilter({ ...filter, query: e.target.value })}
                placeholder="Search recipes and ingredients"
                aria-label="Search recipes"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
              {filter.query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => onFilter({ ...filter, query: '' })}
                >
                  <CloseIcon />
                </button>
              )}
            </label>
            <button
              type="button"
              className="sort-btn"
              onClick={() => onSort(sort === 'newest' ? 'az' : 'newest')}
              aria-label={sort === 'newest' ? 'Newest first. Sort A to Z instead' : 'A to Z. Sort newest first instead'}
            >
              <SortIcon />
              <span>{sort === 'newest' ? 'Newest' : 'A–Z'}</span>
            </button>
          </div>

          {(tags.length > 0 || hasFavorites) && (
            <div className="chips" role="group" aria-label="Show">
              <Chip on={!tag && !favorites} onClick={() => onFilter({ ...filter, tag: null, favorites: false })}>
                All
              </Chip>
              {hasFavorites && (
                <Chip on={favorites} onClick={() => onFilter({ ...filter, tag: null, favorites: !favorites })}>
                  <HeartIcon filled className="chip-heart" />
                  Favorites
                </Chip>
              )}
              {tags.map((t) => (
                <Chip key={t} on={t === tag} onClick={() => onFilter({ ...filter, tag: t === tag ? null : t, favorites: false })}>
                  {t}
                </Chip>
              ))}
            </div>
          )}

          {shown.length ? (
            <ul className="grid">
              {shown.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} onOpen={onOpen} onFavorite={onFavorite} />
              ))}
            </ul>
          ) : (
            <section className="no-matches">
              <p>
                No recipes match{filter.query.trim() ? ` “${filter.query.trim()}”` : ''}
                {tag ? ` in ${tag}` : favorites ? ' in favorites' : ''}.
              </p>
              <button type="button" className="btn" onClick={showAll}>
                Show every recipe
              </button>
            </section>
          )}
        </>
      )}
    </main>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  )
}

function RecipeCard({ recipe, onOpen, onFavorite }: { recipe: Recipe; onOpen: (id: string) => void; onFavorite: (r: Recipe) => void }) {
  const meta = [timeLabel(recipe.time), recipe.tags.slice(0, 2).join(', ')].filter(Boolean).join(' · ')
  return (
    <li className="card">
      <a
        className="card-link"
        href={hrefFor({ name: 'recipe', id: recipe.id })}
        onClick={(e) => {
          if (!plainClick(e)) return
          e.preventDefault()
          onOpen(recipe.id)
        }}
      >
        <Cover recipe={recipe} />
        <span className="card-body">
          <h2 className="card-title">{recipe.title}</h2>
          {meta && <span className="card-meta">{meta}</span>}
        </span>
      </a>
      <button
        type="button"
        className={`fav-btn${recipe.favorite ? ' on' : ''}`}
        aria-pressed={recipe.favorite}
        aria-label={`Favorite ${recipe.title}`}
        onClick={() => onFavorite(recipe)}
      >
        <HeartIcon filled={recipe.favorite} />
      </button>
    </li>
  )
}
