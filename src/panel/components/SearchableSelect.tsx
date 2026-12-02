import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { ChevronDown, Plus, Search, X } from 'lucide-react'

export interface SearchableOption {
  value: string
  label: string
  /** Extra text shown under the label and also matched by the search (e.g. a category). */
  hint?: string | null
}

interface SearchableSelectProps {
  id: string
  value: string
  options: SearchableOption[]
  onChange: (value: string) => void
  placeholder?: string
  emptyText?: string
  invalid?: boolean
  /** Also accept whatever the user types, not just one of the options. */
  allowCustom?: boolean
  /**
   * Open the list as big as the window allows, floating over the rest of the page: it opens
   * downwards or upwards (wherever there is more room) and is at least 480px wide.
   */
  fillViewport?: boolean
}

type ListOption = SearchableOption & { custom?: boolean }

/** Lowercase without accents, so "formacion" finds "Formación". */
function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * A select with a search box: type to filter the options (accent- and case-insensitive, every
 * word must match), arrows + Enter to choose, Escape to close. With `allowCustom`, the typed text
 * is offered as an extra option, so any value can be entered.
 */
export function SearchableSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Elige una opción…',
  emptyText = 'Sin resultados',
  invalid = false,
  allowCustom = false,
  fillViewport = false,
}: SearchableSelectProps) {
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [listStyle, setListStyle] = useState<CSSProperties | undefined>()

  const matchedOption = options.find((option) => option.value === value) ?? null
  // A free-text value (allowCustom) shows as itself.
  const isCustomValue = allowCustom && Boolean(value) && !matchedOption
  const selected: SearchableOption | null =
    matchedOption ?? (isCustomValue ? { value, label: value } : null)

  const filtered = useMemo<ListOption[]>(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean)
    const matches =
      words.length === 0
        ? options
        : options.filter((option) => {
            const haystack = normalize(`${option.label} ${option.hint ?? ''}`)
            return words.every((word) => haystack.includes(word))
          })
    const typed = query.trim()
    const typedIsOption = options.some((option) => normalize(option.label) === normalize(typed))
    if (!allowCustom || !typed || typedIsOption) return matches
    return [...matches, { value: typed, label: typed, custom: true }]
  }, [allowCustom, options, query])

  // Close when clicking anywhere outside.
  useEffect(() => {
    if (!open) return
    function handlePointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    return () => document.removeEventListener('pointerdown', handlePointer)
  }, [open])

  // fillViewport: pin the list to the window (position: fixed) and give it all the room on the
  // roomier side of the field; re-measure on scroll/resize so it stays attached.
  useLayoutEffect(() => {
    if (!open || !fillViewport) return
    function fit() {
      const root = rootRef.current
      if (!root) return
      const margin = 12
      const rect = root.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom - margin
      const above = rect.top - margin
      const width = Math.min(Math.max(rect.width, 480), window.innerWidth - rect.left - margin)
      const placement: CSSProperties =
        below >= above
          ? { top: rect.bottom + 4, maxHeight: below - 4 }
          : { top: 'auto', bottom: window.innerHeight - rect.top + 4, maxHeight: above - 4 }
      setListStyle({
        position: 'fixed',
        zIndex: 1100,
        left: rect.left,
        right: 'auto',
        width,
        ...placement,
      })
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('scroll', fit, true)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('scroll', fit, true)
    }
  }, [open, fillViewport])

  // Keep the highlighted option in view while moving with the arrows.
  useEffect(() => {
    if (!open) return
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function openList() {
    if (open) return
    // A free-text value starts in the box, ready to be edited.
    setQuery(isCustomValue ? value : '')
    const selectedIndex = options.findIndex((option) => option.value === value)
    setActive(Math.max(selectedIndex, 0))
    setOpen(true)
  }

  function choose(option: SearchableOption) {
    onChange(option.value)
    setOpen(false)
    setQuery('')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openList()
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => Math.min(Math.max(current + step, 0), filtered.length - 1))
    } else if (event.key === 'Enter') {
      if (open) {
        event.preventDefault()
        const option = filtered[active]
        if (option) choose(option)
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        setOpen(false)
      }
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div
      ref={rootRef}
      className={`searchable-select${open ? ' is-open' : ''}${invalid ? ' is-invalid' : ''}`}
    >
      <Search className="searchable-select__search" size={16} aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        placeholder={
          open ? (allowCustom ? 'Busca o escribe…' : 'Escribe para buscar…') : placeholder
        }
        value={open ? query : (selected?.label ?? '')}
        onFocus={openList}
        onClick={openList}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={handleKeyDown}
      />
      {selected && !open ? (
        <button
          type="button"
          className="searchable-select__clear"
          aria-label="Quitar selección"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
        >
          <X size={15} />
        </button>
      ) : (
        <ChevronDown className="searchable-select__chevron" size={16} aria-hidden="true" />
      )}
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="searchable-select__list"
          style={fillViewport ? listStyle : undefined}
        >
          {filtered.length === 0 ? (
            <li className="searchable-select__empty">{emptyText}</li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option.custom ? `custom:${option.value}` : option.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={option.value === value}
                className={`searchable-select__option${option.custom ? ' is-custom' : ''}${index === active ? ' is-active' : ''}`}
                onPointerEnter={() => setActive(index)}
                // Keep focus in the input so the list doesn't close before the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                {option.custom ? (
                  <span>
                    <Plus size={14} aria-hidden="true" /> Usar «{option.label}»
                  </span>
                ) : (
                  <span>{option.label}</span>
                )}
                {option.custom ? (
                  <small>Texto libre, no está en la lista</small>
                ) : (
                  option.hint && <small>{option.hint}</small>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
