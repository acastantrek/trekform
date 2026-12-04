import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Extension, Mark } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import {
  Bold,
  ChevronDown,
  Heading3,
  ImagePlus,
  Link2,
  Italic,
  List,
  ListOrdered,
  Underline as UnderlineIcon,
  Unlink,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { TEXT_BASE_SIZE } from '../../lib/remarkInlineMarks'
import '../../components/common/Markdown.css'
import { ImageDropzone } from './ImageDropzone'
import { InlineImage } from './InlineImage'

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

/**
 * Enter goes to the next line (a line break in the same paragraph), so text never jumps by a
 * paragraph gap; a second Enter right after it starts a new paragraph instead. Lists keep their
 * usual Enter (a new item).
 */
const EnterAsLineBreak = Extension.create({
  name: 'enterAsLineBreak',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { selection } = editor.state
        const { $from } = selection
        if (!selection.empty || $from.parent.type.name !== 'paragraph') return false
        if ($from.depth > 1 && $from.node(-1).type.name === 'listItem') return false
        // An empty paragraph: the usual Enter.
        if ($from.parent.content.size === 0) return false
        const before = $from.nodeBefore
        if (before?.type.name === 'hardBreak') {
          return editor
            .chain()
            .command(({ tr }) => {
              tr.delete($from.pos - before.nodeSize, $from.pos)
              return true
            })
            .splitBlock()
            .run()
        }
        return editor.commands.setHardBreak()
      },
    }
  },
})

/** Sizes offered in the font size list, as in Word. */
const FONT_SIZES = [10, 12, 14, 16, 17, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72]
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
 * Word-like font size box: type a number (applies on Enter or on leaving the box) or open the
 * list of the usual sizes with the arrow and pick one.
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
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)
  const shown = editing ? draft : String(size)

  // The current size scrolled into view when the list opens.
  useEffect(() => {
    if (!open) return
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'center' })
  }, [open])

  const apply = (raw: string, focusEditor: boolean) => {
    const value = Math.round(Number(raw.replace(',', '.')))
    if (!Number.isFinite(value) || value <= 0) return
    onApply(Math.min(MAX_SIZE, Math.max(MIN_SIZE, value)), focusEditor)
  }
  const pick = (option: number) => {
    setEditing(false)
    setOpen(false)
    onApply(option, true)
  }

  return (
    <div className="ca-size" ref={rootRef}>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Tamaño de la letra (px)"
        title="Tamaño de la letra"
        role="combobox"
        aria-expanded={open}
        aria-controls="ca-font-size-list"
        value={shown}
        onFocus={(event) => {
          setDraft(String(size))
          setEditing(true)
          event.currentTarget.select()
        }}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            apply(draft, true)
            setEditing(false)
            setOpen(false)
          } else if (event.key === 'Escape') {
            setEditing(false)
            setOpen(false)
          } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
        onBlur={() => {
          if (editing && draft !== String(size)) apply(draft, false)
          setEditing(false)
        }}
      />
      <button
        type="button"
        className="ca-size__toggle"
        aria-label="Elegir tamaño de la letra"
        title="Elegir tamaño de la letra"
        aria-expanded={open}
        tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronDown size={14} />
      </button>
      {open && (
        <ul
          className="ca-size__list"
          id="ca-font-size-list"
          role="listbox"
          aria-label="Tamaños de letra"
          ref={listRef}
        >
          {FONT_SIZES.map((option) => (
            <li
              key={option}
              role="option"
              aria-selected={option === size}
              className={option === size ? 'is-active' : ''}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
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
 * Toolbar button that inserts an image at the cursor: upload one (drag it or pick it) or paste
 * its URL, then "Insertar". It goes in at half width with the text beside it; the bar shown on
 * the selected image changes that afterwards.
 */
function InsertImageControl({ onInsert }: { onInsert: (src: string) => void }) {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  const insert = () => {
    if (!url.trim()) return
    onInsert(url.trim())
    setUrl('')
    setOpen(false)
  }

  return (
    <div className="ca-link ca-insert-image" ref={rootRef}>
      <button
        type="button"
        title="Insertar imagen"
        aria-label="Insertar imagen"
        aria-haspopup="true"
        aria-expanded={open}
        className="ca-link__toggle"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
      >
        <ImagePlus size={15} strokeWidth={2.2} />
      </button>
      {open && (
        <div
          className="ca-link__menu ca-insert-image__menu"
          role="dialog"
          aria-label="Insertar imagen"
        >
          <p className="ca-link__hint">
            Se inserta donde está el cursor. Luego arrástrala: queda a la izquierda, centrada o a la
            derecha según dónde la sueltes.
          </p>
          <ImageDropzone id="ca-insert-image-url" folder="blog" value={url} onChange={setUrl} />
          <div className="ca-link__form">
            <button type="button" disabled={!url.trim()} onClick={insert}>
              Insertar
            </button>
          </div>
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

/** Tallest a text box with images grows before it scrolls inside. */
const IMAGES_MAX_HEIGHT = 720

/**
 * Visual editor for a Markdown text: the author sees the text formatted as on the web (bold,
 * italics, underline, font size, colour, links, lists, images) and the value stays Markdown, so nothing changes in what is
 * stored or how the public page renders it. Ctrl+B / Ctrl+I / Ctrl+U work as in any editor.
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  label,
  align = 'left',
  height = 220,
  images = false,
  headings = false,
  tools,
  toolbarStart,
  toolbarEnd,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  label: string
  align?: 'left' | 'center' | 'right'
  /**
   * Fixed height (px): the text scrolls inside, so formatting never moves the page. With
   * `images` it is the minimum height instead.
   */
  height?: number
  /** Offer the "insert image" button (images inside the text, as in Word). */
  images?: boolean
  /** Offer the "Subtítulo" button: turns the line into an H3 heading inside the text. */
  headings?: boolean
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
      EnterAsLineBreak,
      MarkdownUnderline,
      FontSize,
      TextColor,
      InlineImage,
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
        // With images the box grows with its content (up to a cap), so a picture and its bar
        // are seen whole; otherwise it keeps its fixed height.
        style: images
          ? `min-height:${height}px;max-height:${IMAGES_MAX_HEIGHT}px`
          : `height:${height}px`,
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
      heading: current?.isActive('heading', { level: 3 }) ?? false,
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

  // Enter makes a line break, so several lines share one paragraph: the subtitle takes only the
  // line at the cursor, split off from the lines around it into a heading of its own.
  const toggleSubtitle = () => {
    if (!editor) return
    if (editor.isActive('heading', { level: 3 })) {
      editor.chain().focus(null, NO_SCROLL).setParagraph().run()
      return
    }
    const { state } = editor
    const { $from } = state.selection
    if ($from.parent.type.name !== 'paragraph') {
      editor.chain().focus(null, NO_SCROLL).toggleHeading({ level: 3 }).run()
      return
    }
    let before: number | null = null
    let after: number | null = null
    $from.parent.forEach((child, offset) => {
      if (child.type.name !== 'hardBreak') return
      if (offset < $from.parentOffset) before = offset
      else if (after === null) after = offset
    })
    const start = $from.start()
    const tr = state.tr
    // Later break first, so the earlier positions stay valid.
    for (const offset of [after, before]) {
      if (offset === null) continue
      tr.delete(start + offset, start + offset + 1).split(start + offset)
    }
    const at = tr.mapping.map($from.pos)
    tr.setBlockType(at, at, state.schema.nodes.heading, { level: 3 })
    editor.view.dispatch(tr)
    editor.commands.focus(null, NO_SCROLL)
  }

  const insertImage = (src: string) =>
    editor
      ?.chain()
      .focus(null, NO_SCROLL)
      .insertContent({ type: 'inlineImage', attrs: { src } })
      .run()

  return (
    <div className="ca-rich">
      <div className="ca-text-tools">
        {toolbarStart && (
          <>
            {toolbarStart}
            <span className="ca-text-tools__divider" aria-hidden="true" />
          </>
        )}
        {headings && (
          <div className="ca-format" role="toolbar" aria-label="Estructura del texto">
            <button
              type="button"
              aria-label="Subtítulo (H3)"
              aria-pressed={active?.heading ?? false}
              title="Subtítulo (H3): convierte la línea en un subtítulo dentro de la sección"
              className={active?.heading ? 'is-active' : ''}
              onMouseDown={(event) => event.preventDefault()}
              onClick={toggleSubtitle}
            >
              <Heading3 size={15} strokeWidth={2.4} />
            </button>
          </div>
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
        {images && <InsertImageControl onInsert={insertImage} />}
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
