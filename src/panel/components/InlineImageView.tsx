import { NodeSelection } from '@tiptap/pm/state'
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { Trash2 } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import {
  clampImageWidth,
  IMAGE_MAX_WIDTH,
  IMAGE_MIN_WIDTH,
  type ImagePosition,
} from '../../lib/inlineImage'

/** How an image inside the text looks in the editor; see InlineImage. */
export function InlineImageView({
  node,
  selected,
  editor,
  getPos,
  deleteNode,
}: ReactNodeViewProps) {
  // Changing an atom node replaces it, which drops its selection: select it again so its bar
  // stays open while the author keeps adjusting it.
  const updateAttributes = (attrs: Record<string, unknown>) => {
    const pos = getPos()
    if (typeof pos !== 'number') return
    editor
      .chain()
      .command(({ tr }) => {
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs })
        tr.setSelection(NodeSelection.create(tr.doc, pos))
        return true
      })
      .run()
  }
  const { src, alt, caption } = node.attrs as { src: string; alt: string; caption: string }
  const position = node.attrs.position as ImagePosition
  const width = clampImageWidth(node.attrs.width)
  const figureRef = useRef<HTMLSpanElement>(null)
  // While dragging the corner, the width is shown live and only saved on release.
  const [liveWidth, setLiveWidth] = useState<number | null>(null)
  const shownWidth = liveWidth ?? width

  const startResize = (event: PointerEvent<HTMLSpanElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const figure = figureRef.current
    const column = figure?.closest('.ca-rich__content') as HTMLElement | null
    if (!figure || !column) return
    const columnWidth = column.clientWidth
    const startX = event.clientX
    const startWidth = figure.getBoundingClientRect().width
    // Dragging away from the side the image is anchored to makes it bigger.
    const direction = position === 'right' || position === 'wrap-right' ? -1 : 1
    const factor = position === 'center' ? 2 : 1
    const widthAt = (clientX: number) =>
      clampImageWidth(
        Math.round(
          (((startWidth + (clientX - startX) * direction * factor) / columnWidth) * 100) / 5,
        ) * 5,
      )
    const onMove = (move: globalThis.PointerEvent) => setLiveWidth(widthAt(move.clientX))
    const onUp = (up: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setLiveWidth(null)
      updateAttributes({ width: widthAt(up.clientX) })
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <NodeViewWrapper
      as="span"
      ref={figureRef}
      className={`md-figure md-figure--${position}${selected ? ' is-selected' : ''}`}
      style={{ width: `${shownWidth}%` }}
      data-drag-handle=""
    >
      <img src={src} alt={alt} draggable={false} />
      {caption && <span className="md-figure__caption">{caption}</span>}
      {selected && (
        <>
          <span
            className="ca-inline-image__resize"
            title="Arrastra para cambiar el tamaño"
            onPointerDown={startResize}
          />
          <span className="ca-inline-image__badge">{shownWidth}%</span>
          <span className="ca-inline-image__bar" contentEditable={false}>
            <input
              type="number"
              aria-label="Tamaño (%)"
              title="Tamaño, en % del ancho del texto"
              min={IMAGE_MIN_WIDTH}
              max={IMAGE_MAX_WIDTH}
              step={5}
              value={width}
              onChange={(event) => updateAttributes({ width: clampImageWidth(event.target.value) })}
            />
            <input
              type="text"
              aria-label="Pie de foto"
              placeholder="Pie de foto (opcional)"
              value={caption}
              onChange={(event) => updateAttributes({ caption: event.target.value })}
            />
            <input
              type="text"
              aria-label="Texto alternativo"
              placeholder="Texto alternativo (qué se ve)"
              value={alt}
              onChange={(event) => updateAttributes({ alt: event.target.value })}
            />
            <button
              type="button"
              className="ca-inline-image__delete"
              aria-label="Quitar imagen"
              title="Quitar imagen"
              onClick={() => deleteNode()}
            >
              <Trash2 size={14} />
            </button>
          </span>
        </>
      )}
    </NodeViewWrapper>
  )
}
