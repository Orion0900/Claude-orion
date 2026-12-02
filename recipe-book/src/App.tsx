import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BookMenu } from './components/BookMenu'
import { BookView } from './components/BookView'
import { BackIcon } from './components/Icons'
import { RecipeForm } from './components/RecipeForm'
import { RecipeView } from './components/RecipeView'
import { Toast, type ToastMessage } from './components/Toast'
import { backupDue, backupFileName, fromBackup, mergeSummary, toBackup } from './lib/backup'
import { deviceName, isInstalled } from './lib/device'
import { saveFile, shareText } from './lib/files'
import { DEFAULT_BOOK_NAME, prefs } from './lib/prefs'
import { recipeAsText, type Recipe } from './lib/recipe'
import { back, go, home, useRoute, type Route } from './lib/router'
import { ALL, type BookFilter, type SortOrder } from './lib/search'
import { useBook } from './useBook'

const device = deviceName()

export default function App() {
  const route = useRoute()
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const notify = useCallback(
    (text: string, action?: ToastMessage['action']) => setToast({ key: Date.now() + Math.random(), text, action }),
    [],
  )
  const clearToast = useCallback(() => setToast(null), [])
  const book = useBook(notify)
  const [filter, setFilter] = useState<BookFilter>(ALL)
  const [sort, setSort] = useState<SortOrder>(prefs.sort)
  const [name, setName] = useState(prefs.bookName)
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])
  const [lastBackup, setLastBackup] = useState(prefs.lastBackup)
  const [hint, setHint] = useState(() => device !== 'device' && !isInstalled() && !prefs.hintDismissed())
  /** Keep the screen on while a recipe is open: set on one recipe, it stays set for the next. */
  const [awake, setAwake] = useState(false)
  const [backupLater, setBackupLater] = useState(false)
  const bookScroll = useRef(0)
  const deleted = useRef(new Set<string>())

  // The book comes back to where it was scrolled; every other page opens at the top.
  const page = route.name === 'book' ? 'book' : `${route.name}/${'id' in route ? route.id : ''}`
  const ready = book.state.status === 'ready'
  useLayoutEffect(() => {
    window.scrollTo(0, page === 'book' ? bookScroll.current : 0)
  }, [page, ready])

  // A page for a recipe deleted a moment ago goes to the book instead.
  useEffect(() => {
    if ((route.name === 'recipe' || route.name === 'edit') && deleted.current.has(route.id)) go({ name: 'book' }, { replace: true })
  }, [route])

  if (book.state.status === 'loading') return <div className="loading" aria-busy="true" />
  if (book.state.status === 'error') return <OpenError onRetry={book.retry} />
  const { recipes, saving } = book.state
  const find = (id: string) => recipes.find((r) => r.id === id)

  const open = (to: Route) => {
    if (route.name === 'book') bookScroll.current = window.scrollY
    go(to)
  }

  const favorite = (recipe: Recipe) => book.save({ ...recipe, favorite: !recipe.favorite, updatedAt: new Date().toISOString() })

  const remove = (recipe: Recipe) => {
    if (!window.confirm(`Delete “${recipe.title}”? This can't be undone once you leave the book.`)) return
    book.remove(recipe.id)
    deleted.current.add(recipe.id)
    home()
    notify(`Deleted “${recipe.title}”.`, {
      label: 'Undo',
      run: () => {
        deleted.current.delete(recipe.id)
        book.save(recipe)
      },
    })
  }

  const share = async (recipe: Recipe) => {
    if ((await shareText(recipe.title, recipeAsText(recipe))) === 'copied') notify('Recipe copied. Paste it into a message.')
  }

  const backup = async () => {
    const now = new Date()
    if (!(await saveFile(backupFileName(now), toBackup(recipes, now)))) return
    prefs.setLastBackup(now.toISOString())
    setLastBackup(now.toISOString())
    notify(`Backed up ${recipes.length} recipe${recipes.length === 1 ? '' : 's'}.`)
  }

  const restore = async (file: File) => {
    try {
      const merge = book.restore(fromBackup(await file.text()))
      setMenu(false)
      notify(mergeSummary(merge))
    } catch (error) {
      notify(error instanceof Error ? error.message : "That file couldn't be read.")
    }
  }

  const rename = (value: string) => {
    const clean = value.trim().slice(0, 60) || DEFAULT_BOOK_NAME
    prefs.setBookName(clean)
    setName(clean)
  }

  let content: ReactNode
  switch (route.name) {
    case 'recipe': {
      const recipe = find(route.id)
      content = recipe ? (
        <RecipeView
          key={recipe.id}
          recipe={recipe}
          onBack={() => back()}
          onEdit={() => open({ name: 'edit', id: recipe.id })}
          onFavorite={() => favorite(recipe)}
          onShare={() => void share(recipe)}
          awake={awake}
          onAwake={setAwake}
        />
      ) : (
        <Missing />
      )
      break
    }
    case 'new':
      content = (
        <RecipeForm
          key="new"
          initial={null}
          recipes={recipes}
          onSave={(recipe) => {
            book.save(recipe)
            go({ name: 'recipe', id: recipe.id }, { replace: true })
          }}
          onCancel={() => back()}
        />
      )
      break
    case 'edit': {
      const recipe = find(route.id)
      content = recipe ? (
        <RecipeForm
          key={recipe.id}
          initial={recipe}
          recipes={recipes}
          onSave={(saved) => {
            book.save(saved)
            back({ name: 'recipe', id: saved.id })
          }}
          onCancel={() => back({ name: 'recipe', id: recipe.id })}
          onDelete={() => remove(recipe)}
        />
      ) : (
        <Missing />
      )
      break
    }
    default:
      content = (
        <BookView
          name={name}
          recipes={recipes}
          saving={saving}
          filter={filter}
          onFilter={setFilter}
          sort={sort}
          onSort={(next) => {
            prefs.setSort(next)
            setSort(next)
          }}
          onOpen={(id) => open({ name: 'recipe', id })}
          onNew={() => open({ name: 'new' })}
          onFavorite={favorite}
          onMenu={() => setMenu(true)}
          device={device}
          installHint={hint}
          onDismissHint={() => {
            prefs.dismissHint()
            setHint(false)
          }}
          backupHint={!hint && !backupLater && backupDue(recipes.length, lastBackup, new Date())}
          onBackup={() => void backup()}
          onBackupLater={() => setBackupLater(true)}
        />
      )
  }

  return (
    <>
      {content}
      {menu && (
        <BookMenu
          name={name}
          onRename={rename}
          count={recipes.length}
          saving={saving}
          device={device}
          lastBackup={lastBackup}
          onBackup={() => void backup()}
          onRestore={(file) => void restore(file)}
          onClose={closeMenu}
        />
      )}
      <Toast toast={toast} onDone={clearToast} />
    </>
  )
}

function Missing() {
  return (
    <div className="page">
      <nav className="topbar">
        <button type="button" className="back-btn" onClick={() => go({ name: 'book' }, { replace: true })}>
          <BackIcon />
          <span>Recipes</span>
        </button>
      </nav>
      <section className="empty">
        <h2>That recipe isn't in the book</h2>
        <p>It may have been deleted.</p>
      </section>
    </div>
  )
}

function OpenError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="book">
      <section className="empty">
        <h2>Your recipes didn't open</h2>
        <p>Something on this device got in the way. Try again, or close the app and open it again.</p>
        <button type="button" className="btn primary big" onClick={onRetry}>
          Try again
        </button>
      </section>
    </main>
  )
}
