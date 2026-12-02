import { useState, type KeyboardEvent } from 'react'
import { AlertCircle, Check, RotateCcw, X } from 'lucide-react'
import {
  cleanKeyword,
  keywordCoverage,
  normalizeKeyword,
  resolveKeywords,
} from '../../../lib/articleKeywords'

interface ArticleKeywordsProps {
  id: string
  /** Derived from the form (course, province…), recomputed live. */
  auto: string[]
  manual: string[]
  hidden: string[]
  onChange: (next: { manual: string[]; hidden: string[] }) => void
  /** Where to look for each keyword. */
  texts: { title: string; excerpt: string; body: string }
}

/**
 * Keyword chips: automatic ones (grey) follow the form, the editor's own (orange) are typed in
 * with Enter or a comma. Each chip says whether the keyword appears in the title, the summary or
 * the text, which is what actually helps the article rank.
 */
export function ArticleKeywords({
  id,
  auto,
  manual,
  hidden,
  onChange,
  texts,
}: ArticleKeywordsProps) {
  const [draft, setDraft] = useState('')
  const autoSet = new Set(auto.map(normalizeKeyword))
  const keywords = resolveKeywords(auto, manual, hidden)

  function add(raw: string) {
    const keyword = cleanKeyword(raw)
    const key = normalizeKeyword(keyword)
    setDraft('')
    if (!key) return
    // Typing a hidden automatic keyword just brings it back.
    if (hidden.some((item) => normalizeKeyword(item) === key)) {
      onChange({ manual, hidden: hidden.filter((item) => normalizeKeyword(item) !== key) })
      return
    }
    if (keywords.some((item) => normalizeKeyword(item) === key)) return
    onChange({ manual: [...manual, keyword], hidden })
  }

  function remove(keyword: string) {
    const key = normalizeKeyword(keyword)
    if (autoSet.has(key)) onChange({ manual, hidden: [...hidden, keyword] })
    else onChange({ manual: manual.filter((item) => normalizeKeyword(item) !== key), hidden })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      // Enter must not submit (save) the whole form.
      event.preventDefault()
      add(draft)
    } else if (event.key === 'Backspace' && !draft && manual.length > 0) {
      remove(manual[manual.length - 1])
    }
  }

  const hiddenCount = hidden.filter((item) => autoSet.has(normalizeKeyword(item))).length

  return (
    <div className="ca-keywords">
      <div className="ca-keywords__box">
        {keywords.map((keyword) => {
          const isAuto = autoSet.has(normalizeKeyword(keyword))
          const where = keywordCoverage(keyword, texts)
          const places = [
            where.title && 'el título',
            where.excerpt && 'el resumen',
            where.body && 'el texto',
          ].filter(Boolean)
          // Green: in the title. Amber: only in the summary or text. Red: nowhere yet.
          const level = where.title ? 'good' : places.length ? 'partial' : 'missing'
          const hint = places.length
            ? `Aparece en ${places.join(', ').replace(/, ([^,]*)$/, ' y $1')}`
            : 'No aparece en el título, el resumen ni el texto'
          return (
            <span
              key={normalizeKeyword(keyword)}
              className={`ca-keyword ca-keyword--${isAuto ? 'auto' : 'manual'}`}
              title={`${hint}${isAuto ? ' · automática' : ''}`}
            >
              <span className={`ca-keyword__status ca-keyword__status--${level}`}>
                {level === 'missing' ? (
                  <AlertCircle size={13} strokeWidth={2.6} />
                ) : (
                  <Check size={13} strokeWidth={3} />
                )}
              </span>
              {keyword}
              <button
                type="button"
                className="ca-keyword__remove"
                aria-label={`Quitar «${keyword}»`}
                onClick={() => remove(keyword)}
              >
                <X size={13} />
              </button>
            </span>
          )
        })}
        <input
          id={id}
          className="ca-keywords__input"
          value={draft}
          placeholder={
            keywords.length ? 'Añadir…' : 'Elige curso y provincia, o escribe y pulsa Enter'
          }
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => draft.trim() && add(draft)}
        />
      </div>
      <div className="ca-keywords__foot">
        <span className="ca-keywords__legend">
          <span className="ca-keyword__status ca-keyword__status--good">
            <Check size={11} strokeWidth={3} />
          </span>
          en el título
          <span className="ca-keyword__status ca-keyword__status--partial">
            <Check size={11} strokeWidth={3} />
          </span>
          solo en resumen o texto
          <span className="ca-keyword__status ca-keyword__status--missing">
            <AlertCircle size={11} strokeWidth={2.6} />
          </span>
          no aparece · Gris: automáticas · Naranja: tuyas
        </span>
        {hiddenCount > 0 && (
          <button
            type="button"
            className="ca-keywords__restore"
            onClick={() =>
              onChange({
                manual,
                hidden: hidden.filter((item) => !autoSet.has(normalizeKeyword(item))),
              })
            }
          >
            <RotateCcw size={13} /> Restaurar automáticas ({hiddenCount})
          </button>
        )}
      </div>
    </div>
  )
}
