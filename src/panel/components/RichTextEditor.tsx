import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Mark } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import {
  AArrowDown,
  AArrowUp,
  Bold,
  ChevronDown,
  Link2,
  Italic,
  List,
  ListOrdered,
  Underline as UnderlineIcon,
  Unlink,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { TEXT_BASE_SIZE } from '../../lib/remarkInlineMarks'

/**
 * Underline stored as `++texto++` (the site's own Markdown syntax, see lib/remarkInlineMarks),
 * instead of the <u> tags the stock extension writes.
 */
const MarkdownUnderline = Underline.extend({
  renderMarkdown(node, helpers) {
    return `++${helpers.renderChildren(node)}++`
  },
  markdownTokenizer: {
    name: 'underline',
    level: 'inline',
    start(src) {
      return src.indexOf('++')
    },
    tokenize(src, _tokens, lexer) {
      const match = /^\+\+(?=\S)([\s\S]*?\S)\+\+/.exec(src)
      if (!match) return undefined
      return {
        type: 'underline',
        raw: match[0],
        text: match[1],
        tokens: lexer.inlineTokens(match[1]),
      }
    },
  },
})

/** Sizes offered in the font size list, as in Word. */
const FONT_SIZES = [10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72]
const MIN_SIZE = 8
const MAX_SIZE = 96

const sizeStyle = (size: number) =>
  `font-size: ${Math.round((size / TEXT_BASE_SIZE) * 1000) / 1000}em`

/**
 * Font size in px for the selected text, stored as `{size:24}texto{/size}` (see
 * lib/remarkInlineMarks). It is drawn relative to the body text, as on the web.
 */
const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: TEXT_BASE_SIZE,
        parseHTML: (element) => Number(element.dataset.size) || TEXT_BASE_SIZE,
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-size]' }]
  },
  renderHTML({ mark }) {
    const size = Number(mark.attrs.size)
    return ['span', { 'data-size': size, style: sizeStyle(size) }, 0]
  },
  renderMarkdown(node, helpers) {
    return `{size:${Number(node.attrs?.size) || TEXT_BASE_SIZE}}${helpers.renderChildren(node)}{/size}`
  },
  markdownTokenizer: {
    name: 'fontSize',
    level: 'inline',
    start(src) {
      return src.indexOf('{size:')
    },
    tokenize(src, _tokens, lexer) {
      const match = /^\{size:(\d{1,3})\}([\s\S]*?)\{\/size\}/.exec(src)
      if (!match || !match[2]) return undefined
      return {
        type: 'fontSize',
        raw: match[0],
        text: match[2],
        size: Number(match[1]),
        tokens: lexer.inlineTokens(match[2]),
      }
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.applyMark('fontSize', helpers.parseInline(token.tokens ?? []), {
      size: Number(token.size) || TEXT_BASE_SIZE,
    })
  },
})

/**
 * Word-like font size control: shrink / grow buttons around a number box with a list of the
 * usual sizes. The number applies on Enter, on leaving the box or on picking from the list.
 */
function FontSizeControl({
  size,
  onApply,
}: {
  size: number
  onApply: (size: number, focusEditor: boolean) => void
}) {
  const [draft, setDraft] = useState(String(size))
  const [editing, setEditing] = useState(false)
  const shown = editing ? draft : String(size)

  const apply = (raw: string, focusEditor: boolean) => {
    const value = Math.round(Number(raw.replace(',', '.')))
    if (!Number.isFinite(value) || value <= 0) return
    onApply(Math.min(MAX_SIZE, Math.max(MIN_SIZE, value)), focusEditor)
  }
  const step = (direction: 1 | -1) => {
    const next =
      direction === 1
        ? (FONT_SIZES.find((option) => option > size) ?? MAX_SIZE)
        : ([...FONT_SIZES].reverse().find((option) => option < size) ?? MIN_SIZE)
    onApply(next, true)
  }

  return (
    <div className="ca-size" role="group" aria-label="Tamaño de la letra">
      <button
        type="button"
        title="Reducir tamaño"
        aria-label="Reducir tamaño"
        disabled={size <= MIN_SIZE}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => step(-1)}
      >
        <AArrowDown size={16} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        list="ca-font-sizes"
        aria-label="Tamaño de la letra (px)"
        title="Tamaño de la letra"
        value={shown}
        onFocus={(event) => {
          setDraft(String(size))
          setEditing(true)
          event.currentTarget.select()
        }}
        onChange={(event) => {
          const value = event.target.value
          setDraft(value)
          // Picking a size from the list applies it at once (typing "1" then "16" too).
          if (FONT_SIZES.includes(Number(value))) apply(value, false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            apply(draft, true)
            setEditing(false)
          } else if (event.key === 'Escape') {
            setEditing(false)
          }
        }}
        onBlur={() => {
          if (editing) apply(draft, false)
          setEditing(false)
        }}
      />
      <datalist id="ca-font-sizes">
        {FONT_SIZES.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      <button
        type="button"
        title="Aumentar tamaño"
        aria-label="Aumentar tamaño"
        disabled={size >= MAX_SIZE}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => step(1)}
      >
        <AArrowUp size={16} />
      </button>
    </div>
  )
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** Text colour, stored as `{color:#d32f2f}texto{/color}` (see lib/remarkInlineMarks). */
const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.dataset.color ?? null,
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-color]' }]
  },
  renderHTML({ mark }) {
    const color = HEX_COLOR.test(String(mark.attrs.color)) ? String(mark.attrs.color) : ''
    return ['span', { 'data-color': color, style: color ? `color: ${color}` : '' }, 0]
  },
  renderMarkdown(node, helpers) {
    const color = String(node.attrs?.color ?? '')
    const children = helpers.renderChildren(node)
    return HEX_COLOR.test(color) ? `{color:${color}}${children}{/color}` : children
  },
  markdownTokenizer: {
    name: 'textColor',
    level: 'inline',
    start(src) {
      return src.indexOf('{color:')
    },
    tokenize(src, _tokens, lexer) {
      const match = /^\{color:(#[0-9a-fA-F]{6})\}([\s\S]*?)\{\/color\}/.exec(src)
      if (!match || !match[2]) return undefined
      return {
        type: 'textColor',
        raw: match[0],
        text: match[2],
        color: match[1].toLowerCase(),
        tokens: lexer.inlineTokens(match[2]),
      }
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.applyMark('textColor', helpers.parseInline(token.tokens ?? []), {
      color: token.color,
    })
  },
})

/** Brand colours first, then a few clear ones that read well on white. */
const TEXT_COLORS = [
  { color: '#2e2e2e', label: 'Negro Trekform' },
  { color: '#ffb606', label: 'Amarillo Trekform' },
  { color: '#e65100', label: 'Naranja' },
  { color: '#d32f2f', label: 'Rojo' },
  { color: '#2e7d32', label: 'Verde' },
  { color: '#1565c0', label: 'Azul' },
  { color: '#6a1b9a', label: 'Morado' },
  { color: '#757575', label: 'Gris' },
]

/** Text colour button: the "A" is underlined with the current colour; opens the swatches. */
function TextColorControl({
  color,
  onApply,
}: {
  color: string | null
  onApply: (color: string | null, focusEditor: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  const pick = (next: string | null) => {
    onApply(next, true)
    setOpen(false)
  }

  return (
    <div className="ca-color" ref={rootRef}>
      <button
        type="button"
        className="ca-color__toggle"
        title="Color del texto"
        aria-label="Color del texto"
        aria-haspopup="true"
        aria-expanded={open}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="ca-color__letter">A</span>
        <span className="ca-color__bar" style={{ background: color ?? '#444' }} />
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="ca-color__menu" role="dialog" aria-label="Elegir color del texto">
          <button
            type="button"
            className="ca-color__auto"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(null)}
          >
            <span className="ca-color__swatch" style={{ background: '#444' }} />
            Automático
          </button>
          <div className="ca-color__swatches">
            {TEXT_COLORS.map((option) => (
              <button
                key={option.color}
                type="button"
                title={option.label}
                aria-label={option.label}
                aria-pressed={color === option.color}
                className={`ca-color__swatch${color === option.color ? ' is-active' : ''}`}
                style={{ background: option.color }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(option.color)}
              />
            ))}
          </div>
          <label className="ca-color__custom">
            <input
              type="color"
              value={color ?? '#444444'}
              onChange={(event) => onApply(event.target.value.toLowerCase(), false)}
            />
            Personalizado…
          </label>
        </div>
      )}
    </div>
  )
}

/**
 * Closes a popover on a click outside `rootRef` or on Escape, while it is open.
 */
function useDismiss(open: boolean, close: () => void, rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const onMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close, rootRef])
}

/** Quick targets for a link; the article fills `{telefono}` and `{curso}` for its province. */
const LINK_SHORTCUTS = [
  { label: 'Inscripciones', href: '/inscripciones', text: 'plataforma de inscripciones' },
  { label: 'Página del curso', href: '/cursos-trekform/{curso}', text: 'página del curso' },
  { label: 'Contacto', href: '/contacto', text: 'formulario de contacto' },
  { label: 'Teléfono', href: 'tel:{telefono}', text: '{telefono}' },
]

/** Friendly name of a shortcut target, shown instead of its raw URL. */
const shortcutLabel = (href: string) =>
  LINK_SHORTCUTS.find((shortcut) => shortcut.href === href)?.label ?? null

/** Adds https:// to a bare domain; leaves site paths, tel:, mailto: and full URLs alone. */
function normalizeHref(raw: string) {
  const href = raw.trim()
  if (!href) return ''
  if (/^(\/|#|https?:\/\/|tel:|mailto:)/i.test(href)) return href
  return `https://${href}`
}

/**
 * Link button: on selected text it asks for the address (or one of the shortcuts); on an
 * existing link it shows where it goes and lets you change it or remove it.
 */
function LinkControl({
  href,
  hasSelection,
  onApply,
  onRemove,
}: {
  href: string | null
  hasSelection: boolean
  onApply: (href: string, text: string) => void
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  const apply = (target: string, text: string) => {
    const next = normalizeHref(target)
    if (!next) return
    onApply(next, text)
    setOpen(false)
  }

  return (
    <div className="ca-link" ref={rootRef}>
      <button
        type="button"
        title="Enlace"
        aria-label="Enlace"
        aria-haspopup="true"
        aria-expanded={open}
        className={`ca-link__toggle${href ? ' is-active' : ''}`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          setDraft(href && !shortcutLabel(href) ? href : '')
          setOpen((value) => !value)
        }}
      >
        <Link2 size={15} strokeWidth={2.4} />
      </button>
      {open && (
        <div className="ca-link__menu" role="dialog" aria-label="Enlace">
          {href && (
            <p className="ca-link__current">
              Enlaza a <strong>{shortcutLabel(href) ?? href}</strong>
            </p>
          )}
          {!href && !hasSelection && (
            <p className="ca-link__hint">
              Sin texto seleccionado se añade un enlace nuevo donde está el cursor.
            </p>
          )}
          <div className="ca-link__shortcuts">
            {LINK_SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.href}
                type="button"
                className={href === shortcut.href ? 'is-active' : ''}
                onClick={() => apply(shortcut.href, shortcut.text)}
              >
                {shortcut.label}
              </button>
            ))}
          </div>
          {/* Not a <form>: the editor sits inside the article's form. */}
          <div className="ca-link__form">
            <input
              type="text"
              aria-label="Dirección del enlace"
              placeholder="https://… o /pagina"
              value={draft}
              autoFocus
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                apply(draft, normalizeHref(draft))
              }}
            />
            <button
              type="button"
              disabled={!draft.trim()}
              onClick={() => apply(draft, normalizeHref(draft))}
            >
              {href ? 'Cambiar' : 'Enlazar'}
            </button>
          </div>
          {href && (
            <button
              type="button"
              className="ca-link__remove"
              onClick={() => {
                onRemove()
                setOpen(false)
              }}
            >
              <Unlink size={14} /> Quitar enlace
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * The toolbar gives the focus back to the text without scrolling to the cursor, so applying a
 * format never moves the page.
 */
const NO_SCROLL = { scrollIntoView: false }

/**
 * Visual editor for a Markdown text: the author sees the text formatted as on the web (bold,
 * italics, underline, font size, colour, links, lists) and the value stays Markdown, so nothing changes in what is
 * stored or how the public page renders it. Ctrl+B / Ctrl+I / Ctrl+U work as in any editor.
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  label,
  align = 'left',
  height = 220,
  tools,
  toolbarStart,
  toolbarEnd,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  label: string
  align?: 'left' | 'center' | 'right'
  /** Fixed height (px): the text scrolls inside, so formatting never moves the page. */
  height?: number
  /** Extra controls shown after the format buttons (e.g. the alignment picker). */
  tools?: ReactNode
  /** Shown at the start / the far end of the toolbar row (e.g. the block's name and actions). */
  toolbarStart?: ReactNode
  toolbarEnd?: ReactNode
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        underline: false,
        // Only what the article texts use: no code blocks, quotes or rules.
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
        link: { openOnClick: false, autolink: true },
      }),
      MarkdownUnderline,
      FontSize,
      TextColor,
      Markdown,
    ],
    content: value,
    contentType: 'markdown',
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'blog-article-content ca-rich__content',
        style: `height:${height}px`,
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getMarkdown()),
  })

  // A value changed from outside (e.g. "Cargar plantilla") replaces the editor's content; the
  // editor's own edits come back equal, so typing never resets the cursor.
  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.getMarkdown() === value) return
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false })
  }, [editor, value])

  // Which formats are on at the cursor, to light up their buttons.
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive('bold') ?? false,
      italic: current?.isActive('italic') ?? false,
      underline: current?.isActive('underline') ?? false,
      bulletList: current?.isActive('bulletList') ?? false,
      orderedList: current?.isActive('orderedList') ?? false,
      size: Number(current?.getAttributes('fontSize').size) || TEXT_BASE_SIZE,
      color: (current?.getAttributes('textColor').color as string | undefined) ?? null,
      link: (current?.getAttributes('link').href as string | undefined) ?? null,
      hasSelection: current ? !current.state.selection.empty : false,
    }),
  })

  const buttons = [
    {
      key: 'bold',
      label: 'Negrita (Ctrl+B)',
      Icon: Bold,
      run: () => editor?.chain().focus(null, NO_SCROLL).toggleBold().run(),
    },
    {
      key: 'italic',
      label: 'Cursiva (Ctrl+I)',
      Icon: Italic,
      run: () => editor?.chain().focus(null, NO_SCROLL).toggleItalic().run(),
    },
    {
      key: 'underline',
      label: 'Subrayado (Ctrl+U)',
      Icon: UnderlineIcon,
      run: () => editor?.chain().focus(null, NO_SCROLL).toggleUnderline().run(),
    },
    {
      key: 'bulletList',
      label: 'Lista',
      Icon: List,
      run: () => editor?.chain().focus(null, NO_SCROLL).toggleBulletList().run(),
    },
    {
      key: 'orderedList',
      label: 'Lista numerada',
      Icon: ListOrdered,
      run: () => editor?.chain().focus(null, NO_SCROLL).toggleOrderedList().run(),
    },
  ] as const

  // The body size is "no size mark", so going back to it leaves nothing in the text.
  const setSize = (size: number, focusEditor: boolean) => {
    if (!editor) return
    const chain = focusEditor ? editor.chain().focus(null, NO_SCROLL) : editor.chain()
    if (size === TEXT_BASE_SIZE) chain.unsetMark('fontSize').run()
    else chain.setMark('fontSize', { size }).run()
  }

  const setColor = (color: string | null, focusEditor: boolean) => {
    if (!editor) return
    const chain = focusEditor ? editor.chain().focus(null, NO_SCROLL) : editor.chain()
    if (color && HEX_COLOR.test(color)) chain.setMark('textColor', { color }).run()
    else chain.unsetMark('textColor').run()
  }

  // On selected text (or inside a link) the link is set on it; with nothing selected a new
  // linked text is inserted at the cursor.
  const setLink = (href: string, text: string) => {
    if (!editor) return
    const inLink = editor.isActive('link')
    if (editor.state.selection.empty && !inLink) {
      editor
        .chain()
        .focus(null, NO_SCROLL)
        .insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] })
        .unsetMark('link')
        .run()
    } else {
      editor.chain().focus(null, NO_SCROLL).extendMarkRange('link').setLink({ href }).run()
    }
  }
  const removeLink = () =>
    editor?.chain().focus(null, NO_SCROLL).extendMarkRange('link').unsetLink().run()

  return (
    <div className="ca-rich">
      <div className="ca-text-tools">
        {toolbarStart && (
          <>
            {toolbarStart}
            <span className="ca-text-tools__divider" aria-hidden="true" />
          </>
        )}
        <div className="ca-format" role="toolbar" aria-label="Formato del texto">
          {buttons.slice(0, 3).map(({ key, label: buttonLabel, Icon, run }) => (
            <button
              key={key}
              type="button"
              aria-label={buttonLabel}
              aria-pressed={active?.[key] ?? false}
              title={buttonLabel}
              className={active?.[key] ? 'is-active' : ''}
              onMouseDown={(event) => event.preventDefault()}
              onClick={run}
            >
              <Icon size={14} strokeWidth={2.4} />
            </button>
          ))}
        </div>
        <FontSizeControl size={active?.size ?? TEXT_BASE_SIZE} onApply={setSize} />
        <TextColorControl color={active?.color ?? null} onApply={setColor} />
        <LinkControl
          href={active?.link ?? null}
          hasSelection={active?.hasSelection ?? false}
          onApply={setLink}
          onRemove={removeLink}
        />
        <div className="ca-format" role="toolbar" aria-label="Listas">
          {buttons.slice(3).map(({ key, label: buttonLabel, Icon, run }) => (
            <button
              key={key}
              type="button"
              aria-label={buttonLabel}
              aria-pressed={active?.[key] ?? false}
              title={buttonLabel}
              className={active?.[key] ? 'is-active' : ''}
              onMouseDown={(event) => event.preventDefault()}
              onClick={run}
            >
              <Icon size={14} strokeWidth={2.4} />
            </button>
          ))}
        </div>
        {tools}
        {toolbarEnd && <div className="ca-text-tools__end">{toolbarEnd}</div>}
      </div>
      <EditorContent editor={editor} className="ca-rich__frame" style={{ textAlign: align }} />
    </div>
  )
}
