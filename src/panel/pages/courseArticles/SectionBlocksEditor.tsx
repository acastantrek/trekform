import type { ReactNode } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  GalleryHorizontal,
  Image as ImageIcon,
  MousePointerClick,
  Plus,
  Trash2,
  Type,
} from 'lucide-react'
import { FormField } from '../../components/FormField'
import { ImageDropzone } from '../../components/ImageDropzone'
import {
  newBannerBlock,
  newCtaBlock,
  newImageBlock,
  newPromoButton,
  PROMO_BUTTON_LABELS,
  imageSide,
  MAX_WIDTH_WITH_TEXT,
  textBlock,
  type PromoButton,
  type PromoLinkKind,
  type SectionBlock,
  type TextAlign,
} from '../../../lib/courseArticleTemplate'
import { RichTextEditor } from '../../components/RichTextEditor'
import { clampImageWidth, IMAGE_MAX_WIDTH, IMAGE_MIN_WIDTH } from '../../../lib/inlineImage'

const BLOCK_TYPES = [
  { type: 'text', label: 'Texto', Icon: Type, create: () => textBlock() },
  { type: 'cta', label: 'Botones CTA', Icon: MousePointerClick, create: newCtaBlock },
  { type: 'banner', label: 'Banner promocional', Icon: GalleryHorizontal, create: newBannerBlock },
  { type: 'image', label: 'Imagen', Icon: ImageIcon, create: newImageBlock },
] as const

const LINK_OPTIONS: { value: PromoLinkKind; label: string }[] = [
  { value: 'inscripciones', label: 'Inscripciones (este curso y provincia)' },
  { value: 'curso', label: 'Ficha del curso' },
  { value: 'contacto', label: 'Formulario de contacto' },
  { value: 'telefono', label: 'Teléfono de la provincia' },
  { value: 'url', label: 'URL personalizada' },
]

const STYLE_OPTIONS: { value: PromoButton['style']; label: string }[] = [
  { value: 'primary', label: 'Amarillo' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'outline', label: 'Contorno' },
]

type BlockOf<T extends SectionBlock['type']> = Extract<SectionBlock, { type: T }>

/**
 * The content of one article section as an ordered list of blocks: Markdown text, CTA buttons,
 * promotional banners and images. New blocks are added at the end (AddBlockButtons), then reordered.
 */
export function SectionBlocksEditor({
  idPrefix,
  blocks,
  onChange,
}: {
  idPrefix: string
  blocks: SectionBlock[]
  onChange: (blocks: SectionBlock[]) => void
}) {
  function update(index: number, block: SectionBlock) {
    onChange(blocks.map((item, i) => (i === index ? block : item)))
  }
  function move(index: number, offset: number) {
    const target = index + offset
    if (target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  function remove(index: number) {
    onChange(blocks.filter((_, i) => i !== index))
  }

  return (
    <div className="ca-blocks">
      {blocks.map((block, index) => {
        const meta = BLOCK_TYPES.find((item) => item.type === block.type) ?? BLOCK_TYPES[0]
        const id = `${idPrefix}-b${index}`
        const typeLabel = (
          <span className="ca-block__type">
            <meta.Icon size={15} aria-hidden="true" />
            {meta.label}
          </span>
        )
        const actions = (
          <div className="ca-block__actions">
            <button
              type="button"
              className="ca-facts__btn"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label={`Subir ${meta.label}`}
              title="Subir"
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className="ca-facts__btn"
              onClick={() => move(index, 1)}
              disabled={index === blocks.length - 1}
              aria-label={`Bajar ${meta.label}`}
              title="Bajar"
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              className="ca-facts__btn ca-facts__btn--danger"
              onClick={() => remove(index)}
              aria-label={`Eliminar ${meta.label}`}
              title="Eliminar"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )
        return (
          <div key={block.id} className="ca-blocks__item">
            <div className={`ca-block ca-block--${block.type}`}>
              {/* Text, banner and image blocks carry their name and actions in their own top row. */}
              {block.type === 'cta' && (
                <div className="ca-block__head">
                  {typeLabel}
                  {actions}
                </div>
              )}
              {block.type === 'text' && (
                <TextFields
                  id={id}
                  block={block}
                  start={typeLabel}
                  end={actions}
                  onChange={(next) => update(index, next)}
                />
              )}
              {block.type === 'cta' && (
                <CtaFields id={id} block={block} onChange={(next) => update(index, next)} />
              )}
              {block.type === 'image' && (
                <ImageFields
                  id={id}
                  block={block}
                  start={typeLabel}
                  end={actions}
                  onChange={(next) => update(index, next)}
                />
              )}
              {block.type === 'banner' && (
                <BannerFields
                  id={id}
                  block={block}
                  start={typeLabel}
                  end={actions}
                  onChange={(next) => update(index, next)}
                />
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * One button per block type ("+ Texto", "+ Botones CTA", "+ Banner promocional"), shown next to
 * the section title: each adds that block at the end of the section.
 */
export function AddBlockButtons({ onAdd }: { onAdd: (block: SectionBlock) => void }) {
  return (
    <div className="ca-add-blocks" role="group" aria-label="Añadir a la sección">
      {BLOCK_TYPES.map(({ type, label, Icon, create }) => (
        <button
          key={type}
          type="button"
          className={`ca-add-blocks__btn ca-add-blocks__btn--${type}`}
          onClick={() => onAdd(create())}
          title={`Añadir ${label.toLowerCase()} al final de la sección`}
        >
          <Plus size={13} strokeWidth={2.6} aria-hidden="true" />
          <Icon size={15} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}

const ALIGNS = [
  { value: 'left', label: 'Izquierda', Icon: AlignLeft },
  { value: 'center', label: 'Centro', Icon: AlignCenter },
  { value: 'right', label: 'Derecha', Icon: AlignRight },
] as const

/** Left / centre / right, as three joined icon buttons. */
function AlignPicker({
  id,
  label,
  value,
  compact = false,
  onChange,
}: {
  id?: string
  label: string
  value: TextAlign
  compact?: boolean
  onChange: (align: TextAlign) => void
}) {
  return (
    <div
      className={`ca-segmented${compact ? ' ca-segmented--compact' : ''}`}
      id={id}
      role="radiogroup"
      aria-label={label}
    >
      {ALIGNS.map(({ value: option, label: optionLabel, Icon }) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          aria-label={optionLabel}
          title={optionLabel}
          className={value === option ? 'is-active' : ''}
          onClick={() => onChange(option)}
        >
          <Icon size={compact ? 14 : 15} />
        </button>
      ))}
    </div>
  )
}

/** A text block: a visual editor (formatted as on the web) with its alignment picker. */
function TextFields({
  id,
  block,
  start,
  end,
  onChange,
}: {
  id: string
  block: BlockOf<'text'>
  /** The block's name and its move / delete buttons, on the toolbar row to save space. */
  start: ReactNode
  end: ReactNode
  onChange: (block: BlockOf<'text'>) => void
}) {
  return (
    <RichTextEditor
      id={id}
      label="Texto"
      images
      headings
      value={block.body}
      align={block.align ?? 'left'}
      onChange={(body) => onChange({ ...block, body })}
      toolbarStart={start}
      toolbarEnd={end}
      tools={
        <>
          <span className="ca-text-tools__divider" aria-hidden="true" />
          <AlignPicker
            compact
            label="Alineación del texto"
            value={block.align ?? 'left'}
            onChange={(align) => onChange({ ...block, align })}
          />
        </>
      }
    />
  )
}

function CtaFields({
  id,
  block,
  onChange,
}: {
  id: string
  block: BlockOf<'cta'>
  onChange: (block: BlockOf<'cta'>) => void
}) {
  return (
    <div className="ca-block__fields">
      <div className="ca-block__row">
        <FormField label="Tamaño" htmlFor={`${id}-size`}>
          <select
            id={`${id}-size`}
            value={block.size}
            onChange={(event) =>
              onChange({ ...block, size: event.target.value as BlockOf<'cta'>['size'] })
            }
          >
            <option value="sm">Pequeño</option>
            <option value="md">Mediano</option>
            <option value="lg">Grande</option>
          </select>
        </FormField>
        <FormField label="Alineación" htmlFor={`${id}-align`}>
          <AlignPicker
            id={`${id}-align`}
            label="Alineación de los botones"
            value={block.align}
            onChange={(align) => onChange({ ...block, align })}
          />
        </FormField>
      </div>
      <ButtonsFields
        id={id}
        max={3}
        buttons={block.buttons}
        onChange={(buttons) => onChange({ ...block, buttons })}
      />
    </div>
  )
}

/**
 * Banner form, packed tight: one bar with the block's name, the style / width / image-position
 * pickers and its move / delete buttons; then label, title and text beside a compact image
 * field; then the buttons.
 */
function BannerFields({
  id,
  block,
  start,
  end,
  onChange,
}: {
  id: string
  block: BlockOf<'banner'>
  start: ReactNode
  end: ReactNode
  onChange: (block: BlockOf<'banner'>) => void
}) {
  const set = <K extends keyof BlockOf<'banner'>>(key: K, value: BlockOf<'banner'>[K]) =>
    onChange({ ...block, [key]: value })
  return (
    <div className="ca-banner-form">
      <div className="ca-banner-form__bar">
        {start}
        <span className="ca-text-tools__divider" aria-hidden="true" />
        <select
          id={`${id}-theme`}
          aria-label="Estilo del banner"
          title="Estilo del banner"
          value={block.theme}
          onChange={(event) => set('theme', event.target.value as BlockOf<'banner'>['theme'])}
        >
          <option value="dark">Fondo oscuro</option>
          <option value="accent">Fondo amarillo</option>
          <option value="light">Fondo claro</option>
        </select>
        <select
          id={`${id}-width`}
          aria-label="Ancho del banner"
          title="Dos banners de media anchura seguidos van uno al lado del otro."
          value={block.width}
          onChange={(event) => set('width', event.target.value as BlockOf<'banner'>['width'])}
        >
          <option value="full">Ancho completo</option>
          <option value="half">Media anchura</option>
        </select>
        <select
          id={`${id}-imgpos`}
          aria-label="Posición de la imagen"
          title={block.imageUrl ? 'Posición de la imagen' : 'Añade una imagen para elegir su lado'}
          value={block.imagePosition}
          disabled={!block.imageUrl}
          onChange={(event) =>
            set('imagePosition', event.target.value as BlockOf<'banner'>['imagePosition'])
          }
        >
          <option value="right">Imagen a la derecha</option>
          <option value="left">Imagen a la izquierda</option>
        </select>
        <div className="ca-text-tools__end">{end}</div>
      </div>
      <div className="ca-banner-form__body">
        <div className="ca-banner-form__main">
          <div className="ca-banner-form__titles">
            <input
              id={`${id}-badge`}
              aria-label="Etiqueta (opcional)"
              value={block.badge}
              placeholder="Etiqueta (opcional)"
              onChange={(event) => set('badge', event.target.value)}
            />
            <input
              id={`${id}-title`}
              aria-label="Título"
              value={block.title}
              placeholder="Título del banner"
              onChange={(event) => set('title', event.target.value)}
            />
          </div>
          <RichTextEditor
            id={`${id}-text`}
            label="Texto del banner"
            value={block.text}
            height={76}
            onChange={(text) => set('text', text)}
          />
        </div>
        <div className="ca-banner-form__image">
          <ImageDropzone
            id={`${id}-image`}
            folder="blog"
            value={block.imageUrl}
            onChange={(url) => set('imageUrl', url)}
          />
        </div>
      </div>
      <ButtonsFields
        id={id}
        max={4}
        buttons={block.buttons}
        onChange={(buttons) => set('buttons', buttons)}
      />
    </div>
  )
}

/**
 * Image form: one bar with the block's name, the position (left / centre / right) and the width
 * (slider, % of the text column) and its move / delete buttons; then the image beside its
 * alternative text and caption; then, for an image on a side, the text shown beside it.
 */
function ImageFields({
  id,
  block,
  start,
  end,
  onChange,
}: {
  id: string
  block: BlockOf<'image'>
  start: ReactNode
  end: ReactNode
  onChange: (block: BlockOf<'image'>) => void
}) {
  const set = <K extends keyof BlockOf<'image'>>(key: K, value: BlockOf<'image'>[K]) =>
    onChange({ ...block, [key]: value })
  const side = imageSide(block)
  return (
    <div className="ca-banner-form ca-image-form">
      <div className="ca-banner-form__bar">
        {start}
        <span className="ca-text-tools__divider" aria-hidden="true" />
        <AlignPicker
          id={`${id}-position`}
          compact
          label="Posición de la imagen"
          value={side}
          onChange={(next) => set('position', next)}
        />
        <label className="ca-image-form__width" title="Ancho respecto a la columna de texto">
          Tamaño
          <input
            id={`${id}-width`}
            type="range"
            min={IMAGE_MIN_WIDTH}
            max={IMAGE_MAX_WIDTH}
            step={5}
            value={block.width}
            onChange={(event) => set('width', Number(event.target.value))}
          />
          <output htmlFor={`${id}-width`}>{block.width}%</output>
        </label>
        <div className="ca-text-tools__end">{end}</div>
      </div>
      <div className="ca-banner-form__body">
        <div className="ca-banner-form__main">
          <input
            id={`${id}-alt`}
            aria-label="Texto alternativo"
            value={block.alt}
            placeholder="Texto alternativo: qué se ve en la imagen (para Google y lectores de pantalla)"
            onChange={(event) => set('alt', event.target.value)}
          />
          <input
            id={`${id}-caption`}
            aria-label="Pie de foto (opcional)"
            value={block.caption}
            placeholder="Pie de foto (opcional)"
            onChange={(event) => set('caption', event.target.value)}
          />
        </div>
        <div className="ca-banner-form__image">
          <ImageDropzone
            id={`${id}-image`}
            folder="blog"
            value={block.imageUrl}
            onChange={(url) => set('imageUrl', url)}
          />
        </div>
      </div>
      {/* A text beside the image only when it sits on a side; a centred image stands alone. */}
      {side === 'center' ? (
        <p className="ca-image-form__hint">
          Centrada, la imagen va sola. Ponla a la izquierda o a la derecha para escribir un texto a
          su lado.
        </p>
      ) : (
        <div className="ca-image-form__text">
          <span className="ca-buttons__title">
            Texto a la {side === 'left' ? 'derecha' : 'izquierda'} de la imagen (opcional)
          </span>
          {/* Laid out as on the web: the image at its width on its side and the text in the rest
              of the row, so lines wrap before reaching the image. */}
          <div className={`ca-image-form__split ca-image-form__split--${side}`}>
            {block.imageUrl.trim() && (
              <img
                src={block.imageUrl}
                alt=""
                style={{ width: `${Math.min(clampImageWidth(block.width), MAX_WIDTH_WITH_TEXT)}%` }}
              />
            )}
            <RichTextEditor
              id={`${id}-text`}
              label="Texto al lado de la imagen"
              value={block.text ?? ''}
              height={120}
              onChange={(text) => set('text', text)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function ButtonsFields({
  id,
  max,
  buttons,
  onChange,
}: {
  id: string
  max: number
  buttons: PromoButton[]
  onChange: (buttons: PromoButton[]) => void
}) {
  const update = (index: number, patch: Partial<PromoButton>) =>
    onChange(buttons.map((button, i) => (i === index ? { ...button, ...patch } : button)))
  return (
    <div className="ca-buttons">
      <span className="ca-buttons__title">Botones</span>
      {buttons.map((button, index) => (
        <div key={index} className="ca-buttons__row">
          <input
            aria-label={`Texto del botón ${index + 1}`}
            value={button.label}
            placeholder="Texto del botón"
            onChange={(event) => update(index, { label: event.target.value })}
          />
          <select
            aria-label={`Enlace del botón ${index + 1}`}
            value={button.link}
            onChange={(event) => {
              const link = event.target.value as PromoLinkKind
              // A label still equal to the previous link's default follows the new link.
              const label =
                button.label.trim() === PROMO_BUTTON_LABELS[button.link]
                  ? PROMO_BUTTON_LABELS[link]
                  : button.label
              update(index, { link, label })
            }}
          >
            {LINK_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            aria-label={`Estilo del botón ${index + 1}`}
            value={button.style}
            onChange={(event) =>
              update(index, { style: event.target.value as PromoButton['style'] })
            }
          >
            {STYLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ca-facts__btn ca-facts__btn--danger"
            onClick={() => onChange(buttons.filter((_, i) => i !== index))}
            aria-label={`Eliminar botón ${index + 1}`}
            title="Eliminar botón"
          >
            <Trash2 size={14} />
          </button>
          {button.link === 'url' && (
            <input
              id={`${id}-url-${index}`}
              className="ca-buttons__url"
              aria-label={`URL del botón ${index + 1}`}
              value={button.url}
              placeholder="/cursos-trekform o https://…"
              onChange={(event) => update(index, { url: event.target.value })}
            />
          )}
        </div>
      ))}
      {buttons.length < max && (
        <button
          type="button"
          className="btn btn-secondary btn-sm ca-buttons__add"
          onClick={() =>
            onChange([...buttons, { ...newPromoButton('contacto'), style: 'outline' }])
          }
        >
          <Plus size={14} /> Añadir botón
        </button>
      )}
    </div>
  )
}
