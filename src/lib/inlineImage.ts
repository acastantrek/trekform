/**
 * Images placed inside a text (the panel's visual editor, like in Word) are stored as plain
 * Markdown images whose title carries the layout: `![alt](url "img:60|wrap-left|Pie de foto")`.
 * Width is a percentage of the text column; `wrap-*` floats the image so the text runs beside
 * it. The editor (RichTextEditor) writes it and the public Markdown renderer reads it.
 */

export type ImagePosition = 'center' | 'left' | 'right' | 'wrap-left' | 'wrap-right'

export const IMAGE_POSITIONS: { value: ImagePosition; label: string }[] = [
  { value: 'center', label: 'Centrada' },
  { value: 'left', label: 'A la izquierda' },
  { value: 'right', label: 'A la derecha' },
  { value: 'wrap-left', label: 'Izquierda, con el texto al lado' },
  { value: 'wrap-right', label: 'Derecha, con el texto al lado' },
]

export const IMAGE_MIN_WIDTH = 20
export const IMAGE_MAX_WIDTH = 100

export interface InlineImageLayout {
  width: number
  position: ImagePosition
  caption: string
}

const PREFIX = 'img:'

export function clampImageWidth(width: unknown, fallback = 60) {
  const value = Math.round(Number(width))
  if (!Number.isFinite(value) || value <= 0) return fallback
  return Math.min(IMAGE_MAX_WIDTH, Math.max(IMAGE_MIN_WIDTH, value))
}

function isPosition(value: string): value is ImagePosition {
  return IMAGE_POSITIONS.some((option) => option.value === value)
}

/** The layout read from a Markdown image title, or null for a plain image. */
export function parseImageTitle(title: string | null | undefined): InlineImageLayout | null {
  if (!title?.startsWith(PREFIX)) return null
  const [width, position = 'center', ...caption] = title.slice(PREFIX.length).split('|')
  return {
    width: clampImageWidth(width),
    position: isPosition(position) ? position : 'center',
    caption: caption.join('|').trim(),
  }
}

/** The image as Markdown, its layout in the title. */
export function inlineImageMarkdown(src: string, alt: string, layout: InlineImageLayout) {
  // Quotes would end the title and brackets the alt text: swap them for safe look-alikes.
  const caption = layout.caption.replace(/"/g, '”').replace(/\n+/g, ' ').trim()
  const title = `${PREFIX}${clampImageWidth(layout.width)}|${layout.position}|${caption}`
  const safeAlt = alt.replace(/[[\]\n]/g, ' ').trim()
  const url = src.trim().replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
  return `![${safeAlt}](${url} "${title}")`
}
