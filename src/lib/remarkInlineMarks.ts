/**
 * Remark plugin for the site's own inline marks (Markdown has none for these and the site's
 * Markdown keeps raw HTML disabled). The panel's visual editor writes the same syntax.
 * - `++texto++` → <u>texto</u> (underline). The opening `++` must be followed by a non-space
 *   and the closing one preceded by a non-space, so "C++" or "a ++ b" stay as they are.
 * - `{size:24}texto{/size}` → text at 24px, as a size relative to the article's 16px body text
 *   (TEXT_BASE_SIZE), so it shrinks with the text on mobile.
 * - `{color:#d32f2f}texto{/color}` → coloured text (hex colours only).
 * The marked text may hold other formatting, e.g. `++**negrita subrayada**++`.
 */

/** Font size (px) of the article's body text: the "normal" size in the editor. */
export const TEXT_BASE_SIZE = 16

interface MdNode {
  type: string
  value?: string
  children?: MdNode[]
  data?: { hName?: string; hProperties?: Record<string, unknown> }
}

interface Found {
  at: number
  length: number
}

interface InlineMark {
  /** First opening mark in a text value, with the node data it produces. */
  open: (value: string) => (Found & { data: MdNode['data'] }) | null
  /** First closing mark in a text value at or after `from`. */
  close: (value: string, from?: number) => Found | null
}

const isSpace = (char: string | undefined) => char !== undefined && /\s/.test(char)

const underline: InlineMark = {
  open(value) {
    for (let i = value.indexOf('++'); i !== -1; i = value.indexOf('++', i + 1)) {
      const next = value[i + 2]
      // At the very end of the text the next character is in a sibling (e.g. the start of a
      // **bold** run), which is not a space.
      if (!isSpace(next) && next !== '+' && value[i - 1] !== '+') {
        return { at: i, length: 2, data: { hName: 'u' } }
      }
    }
    return null
  },
  close(value, from = 0) {
    for (let i = value.indexOf('++', from); i !== -1; i = value.indexOf('++', i + 1)) {
      // At the very start of a later text node the previous character is in a sibling.
      const previous = i > 0 ? value[i - 1] : undefined
      if (!isSpace(previous) && previous !== '+' && value[i + 2] !== '+')
        return { at: i, length: 2 }
    }
    return null
  },
}

/**
 * A `{name:value}texto{/name}` mark drawn as a styled <span>. Only values matching `value` are
 * read, so nothing but a number or a hex colour ever reaches the style attribute.
 */
function styleMark(name: string, value: RegExp, style: (value: string) => string): InlineMark {
  const opening = new RegExp(`\\{${name}:(${value.source})\\}`)
  const closing = `{/${name}}`
  return {
    open(text) {
      const match = opening.exec(text)
      if (!match) return null
      return {
        at: match.index,
        length: match[0].length,
        data: {
          hName: 'span',
          hProperties: { className: [`md-text-${name}`], style: style(match[1]) },
        },
      }
    },
    close(text, from = 0) {
      const at = text.indexOf(closing, from)
      return at === -1 ? null : { at, length: closing.length }
    },
  }
}

const fontSize = styleMark(
  'size',
  /\d{1,3}/,
  (size) => `font-size: ${Math.round((Number(size) / TEXT_BASE_SIZE) * 1000) / 1000}em`,
)

const textColor = styleMark('color', /#[0-9a-fA-F]{6}/, (color) => `color: ${color}`)

const text = (value: string): MdNode => ({ type: 'text', value })

function marker({ open, close }: InlineMark) {
  function transform(children: MdNode[]): MdNode[] {
    const nodes = [...children]
    const out: MdNode[] = []
    let i = 0
    while (i < nodes.length) {
      const node = nodes[i]
      const opening = node.type === 'text' ? open(node.value ?? '') : null
      if (opening) {
        const value = node.value ?? ''
        const before = value.slice(0, opening.at)
        const rest = value.slice(opening.at + opening.length)
        const wrap = (inner: MdNode[]): MdNode => ({
          type: 'inlineMark',
          data: opening.data,
          children: inner,
        })

        // Closed within the same text.
        const sameClose = close(rest, 1)
        if (sameClose) {
          if (before) out.push(text(before))
          out.push(wrap(transform([text(rest.slice(0, sameClose.at))])))
          nodes[i] = text(rest.slice(sameClose.at + sameClose.length))
          continue
        }

        // Closed in a later text sibling: everything in between (bold, links…) goes inside.
        let closeIndex = -1
        let closing: Found | null = null
        for (let j = i + 1; j < nodes.length; j++) {
          if (nodes[j].type !== 'text') continue
          closing = close(nodes[j].value ?? '')
          if (closing) {
            closeIndex = j
            break
          }
        }
        if (closing) {
          const last = nodes[closeIndex].value ?? ''
          const inner = transform([
            ...(rest ? [text(rest)] : []),
            ...nodes.slice(i + 1, closeIndex),
            ...(closing.at > 0 ? [text(last.slice(0, closing.at))] : []),
          ])
          if (before) out.push(text(before))
          out.push(wrap(inner))
          nodes[closeIndex] = text(last.slice(closing.at + closing.length))
          i = closeIndex
          continue
        }
      }
      out.push(visit(node))
      i += 1
    }
    return out.filter((node) => node.type !== 'text' || node.value !== '')
  }

  function visit(node: MdNode): MdNode {
    if (!node.children || node.type === 'code' || node.type === 'inlineCode') return node
    return { ...node, children: transform(node.children) }
  }

  return visit
}

const markers = [textColor, fontSize, underline].map(marker)

export function remarkInlineMarks() {
  return (tree: MdNode) => {
    let result = tree
    for (const visit of markers) result = visit(result)
    tree.children = result.children
  }
}
