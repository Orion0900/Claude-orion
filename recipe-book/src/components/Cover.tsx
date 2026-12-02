/** A recipe's picture: its photo, or a colored card with its first letter and where it's from. */
import { coverShade, initialOf, sourceInfo, type Recipe } from '../lib/recipe'

export function Cover({ recipe, badge = true }: { recipe: Pick<Recipe, 'id' | 'title' | 'photo' | 'source'>; badge?: boolean }) {
  const source = sourceInfo(recipe.source)
  return (
    <div className={`cover${recipe.photo ? '' : ` cover-blank shade-${coverShade(recipe.id)}`}`}>
      {recipe.photo ? (
        <img src={recipe.photo} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="cover-initial" aria-hidden="true">
          {initialOf(recipe.title)}
        </span>
      )}
      {badge && source?.url && <span className="cover-badge">{source.name}</span>}
    </div>
  )
}
