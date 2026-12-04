import { Node, mergeAttributes } from '@tiptap/core'
import { Fragment, Slice } from '@tiptap/pm/model'
import { NodeSelection, Plugin } from '@tiptap/pm/state'
import { dropPoint } from '@tiptap/pm/transform'
import type { EditorView } from '@tiptap/pm/view'
import { ReactNodeViewRenderer } from '@tiptap/react'
import {
  clampImageWidth,
  inlineImageMarkdown,
  parseImageTitle,
  type ImagePosition,
} from '../../lib/inlineImage'
import { InlineImageView } from './InlineImageView'

const DEFAULT_WIDTH = 50
const DEFAULT_POSITION: ImagePosition = 'wrap-left'

/**
 * Side of the text box the image was dropped on, by thirds: left third → on the left with the
 * text beside it, right third → on the right with the text beside it, middle → centred alone.
 */
function positionAt(view: EditorView, clientX: number): ImagePosition {
  const box = view.dom.getBoundingClientRect()
  const ratio = (clientX - box.left) / box.width
  if (ratio < 1 / 3) return 'wrap-left'
  if (ratio > 2 / 3) return 'wrap-right'
  return 'center'
}

/**
 * An image inside a text, as in Word: shown with its width and position (the text wraps around
 * it like on the web), dragged with the mouse to the point of the text where it should go (the
 * side it is dropped on sets its position), resized from its corner handle, and set up (size,
 * caption, alt text) from the bar shown while it is selected. Stored as a Markdown image
 * carrying its layout in the title (lib/inlineImage).
 */
export const InlineImage = Node.create({
  name: 'inlineImage',
  inline: true,
  group: 'inline',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      width: { default: DEFAULT_WIDTH },
      position: { default: DEFAULT_POSITION },
      caption: { default: '' },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) => {
          const layout = parseImageTitle(element.getAttribute('title'))
          return {
            src: element.getAttribute('src') ?? '',
            alt: element.getAttribute('alt') ?? '',
            width: layout?.width ?? 100,
            position: layout?.position ?? 'center',
            caption: layout?.caption ?? '',
          }
        },
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        src: node.attrs.src,
        alt: node.attrs.alt,
        style: `width:${clampImageWidth(node.attrs.width)}%`,
      }),
    ]
  },

  markdownTokenName: 'image',
  parseMarkdown: (token) => {
    const layout = parseImageTitle(token.title as string | undefined)
    return {
      type: 'inlineImage',
      attrs: {
        src: String(token.href ?? ''),
        alt: String(token.text ?? ''),
        // A plain Markdown image (no layout) keeps the old look: full width.
        width: layout?.width ?? 100,
        position: layout?.position ?? 'center',
        caption: layout?.caption ?? '',
      },
    }
  },
  renderMarkdown: (node) => {
    const attrs = node.attrs ?? {}
    if (!attrs.src) return ''
    return inlineImageMarkdown(String(attrs.src), String(attrs.alt ?? ''), {
      width: clampImageWidth(attrs.width),
      position: attrs.position as ImagePosition,
      caption: String(attrs.caption ?? ''),
    })
  },

  // Dropping a dragged image puts it at the point under the mouse, on the side it was dropped.
  addProseMirrorPlugins() {
    const type = this.type
    return [
      new Plugin({
        props: {
          handleDrop(view, event, slice, moved) {
            // A dragged inline image comes wrapped in its (open) paragraph: look inside.
            let node = slice.content.childCount === 1 ? slice.content.firstChild : null
            while (node && node.type !== type && node.childCount === 1) node = node.firstChild
            if (!node || node.type !== type) return false
            const target = view.posAtCoords({ left: event.clientX, top: event.clientY })
            if (!target) return false
            const image = type.create({ ...node.attrs, position: positionAt(view, event.clientX) })
            const tr = view.state.tr
            if (moved) {
              // The dragged original: ProseMirror keeps it in view.dragging (not public API),
              // else it is the selected image.
              const dragged = (view as EditorView & { dragging?: { node?: NodeSelection } })
                .dragging?.node
              if (dragged) dragged.replace(tr)
              else if (view.state.selection instanceof NodeSelection) tr.deleteSelection()
            }
            const at = tr.mapping.map(target.pos)
            const pos = dropPoint(tr.doc, at, Slice.maxOpen(Fragment.from(image))) ?? at
            tr.insert(pos, image)
            tr.setSelection(NodeSelection.create(tr.doc, pos))
            view.dispatch(tr.scrollIntoView())
            view.focus()
            event.preventDefault()
            return true
          },
        },
      }),
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(InlineImageView, { as: 'span', className: 'ca-inline-image' })
  },
})
