import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { categoryIcon } from '../../lib/categoryIcons'
import { getCategoriesOverview, type CategoryOverview } from '../../services/categories'

const CATALOG = '/cursos-trekform'

/**
 * "Cursos" in the navbar with a dropdown of the course categories: it opens on hover (or keyboard
 * focus) on desktop and with the chevron in the mobile menu. Each category opens the catalog
 * filtered by it (`?categoria=`, the same link as the home category cards).
 */
export function NavCoursesMenu({ onNavigate }: { onNavigate: () => void }) {
  const [categories, setCategories] = useState<CategoryOverview[]>([])
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const panelId = useId()

  useEffect(() => {
    getCategoriesOverview()
      .then((list) => setCategories(list.filter((category) => category.courseCount > 0)))
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  const show = () => {
    window.clearTimeout(closeTimer.current)
    setOpen(true)
  }
  // A short delay so moving the mouse from "Cursos" down to the panel doesn't close it.
  const hide = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(false), 140)
  }
  const navigateAway = () => {
    window.clearTimeout(closeTimer.current)
    setOpen(false)
    onNavigate()
  }

  const hasMenu = categories.length > 0

  return (
    <div
      className={`nav-item nav-courses${open ? ' is-open' : ''}`}
      onMouseEnter={hasMenu ? show : undefined}
      onMouseLeave={hasMenu ? hide : undefined}
      onFocus={hasMenu ? show : undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hide()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          ;(event.currentTarget.querySelector('a') as HTMLElement | null)?.focus()
        }
      }}
    >
      <NavLink className="enabled-link" to={CATALOG} onClick={navigateAway}>
        Cursos
      </NavLink>
      {hasMenu && (
        <>
          <button
            type="button"
            className="nav-courses__toggle"
            aria-label={open ? 'Ocultar categorías de cursos' : 'Ver categorías de cursos'}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => (open ? setOpen(false) : show())}
          >
            <ChevronDown size={16} />
          </button>

          <div id={panelId} className="nav-courses__panel">
            <div className="nav-courses__inner">
              <div className="nav-courses__head">
                <span>Categorías</span>
              </div>
              <ul>
                {categories.map((category, index) => {
                  const Icon = categoryIcon(category.slug)
                  return (
                    <li key={category.id} style={{ '--item-index': index } as CSSProperties}>
                      <Link
                        to={`${CATALOG}?categoria=${encodeURIComponent(category.name)}`}
                        onClick={navigateAway}
                      >
                        <span className="nav-courses__icon" aria-hidden="true">
                          <Icon size={20} />
                        </span>
                        <span className="nav-courses__text">
                          <span className="nav-courses__name">{category.name}</span>
                          <small>
                            {category.courseCount} {category.courseCount === 1 ? 'curso' : 'cursos'}
                          </small>
                        </span>
                        <ArrowRight className="nav-courses__arrow" size={16} aria-hidden="true" />
                      </Link>
                    </li>
                  )
                })}
                {/* Sits in the grid right after the last category. */}
                <li
                  className="nav-courses__all-item"
                  style={{ '--item-index': categories.length } as CSSProperties}
                >
                  <Link className="nav-courses__all" to={CATALOG} onClick={navigateAway}>
                    Ver todos los cursos <ArrowRight size={16} />
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
