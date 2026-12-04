import type { Course } from '../panel/types'
import { phoneForPlace, telHref } from './contactPhones'
import type { ImagePosition } from './inlineImage'

export type { ImagePosition } from './inlineImage'

/**
 * Template of the course articles from the old trekform.com blog ("Curso oficial de carretillas
 * elevadoras en Zaragoza"): key facts, two CTAs, then fixed sections. Section texts may use
 * placeholders that are filled in when the article is generated, so changing the course or the
 * city later updates every section:
 *   {tema}       course topic, e.g. "carretillas elevadoras"
 *   {provincia}  province of the article ({ciudad} still works, for older articles)
 *   {telefono}   the province's phone (or the main line), as a tel: link
 *   {municipios} nearby towns, in bold
 *   {video}      the YouTube player (a section using it is skipped when there is no video)
 * The social icons are NOT part of the text: the public page always appends them at the end.
 */

export interface ArticleFact {
  label: string
  /** One value per line. */
  value: string
}

/** Where a promo button points: a preset that follows the article, or any URL. */
export type PromoLinkKind = 'inscripciones' | 'curso' | 'contacto' | 'telefono' | 'url'

export interface PromoButton {
  label: string
  link: PromoLinkKind
  /** Only for link = 'url'. */
  url: string
  style: 'primary' | 'dark' | 'outline'
}

export type TextAlign = 'left' | 'center' | 'right'

/** A section's content, in order: Markdown text and promotional elements mixed freely. */
export type SectionBlock =
  /** `align` is optional: blocks saved before it existed are left-aligned. */
  | { id: string; type: 'text'; body: string; align?: TextAlign }
  | {
      id: string
      type: 'cta'
      buttons: PromoButton[]
      size: 'sm' | 'md' | 'lg'
      align: 'left' | 'center' | 'right'
    }
  | {
      id: string
      type: 'banner'
      badge: string
      title: string
      /** Markdown. */
      text: string
      imageUrl: string
      imagePosition: 'left' | 'right'
      theme: 'accent' | 'dark' | 'light'
      /** Half-width banners next to each other share a row. */
      width: 'full' | 'half'
      buttons: PromoButton[]
    }
  | {
      id: string
      type: 'image'
      imageUrl: string
      /** Alternative text (accessibility and SEO). */
      alt: string
      /** Optional line under the image. */
      caption: string
      /** Width as a percentage of the text column. */
      width: number
      /**
       * Left, centre or right (see imageSide: blocks saved with the old `wrap-*` values count as
       * left / right).
       */
      position: ImagePosition
      /** Markdown shown beside an image on the left or right (ignored when it is centred). */
      text?: string
    }

export type ImageSide = 'left' | 'center' | 'right'

/** Widest an image may be when it shares its row with text, so the text keeps some room. */
export const MAX_WIDTH_WITH_TEXT = 75

/** The side an image block sits on. */
export function imageSide(block: { position: ImagePosition }): ImageSide {
  if (block.position === 'left' || block.position === 'wrap-left') return 'left'
  if (block.position === 'right' || block.position === 'wrap-right') return 'right'
  return 'center'
}

/** The text beside an image block: only on the left or right, never when centred. */
export function imageSideText(block: ImageBlock) {
  return imageSide(block) === 'center' ? '' : (block.text ?? '').trim()
}

/** CTA buttons and banners: the blocks drawn by ArticlePromos. */
export type PromoBlock = Extract<SectionBlock, { type: 'cta' | 'banner' }>
export type ImageBlock = Extract<SectionBlock, { type: 'image' }>
export type CtaBlock = Extract<SectionBlock, { type: 'cta' }>

/** The CTAs at the top of every article: the course page (when there is one) and registrations. */
function topCtaBlock(data: CourseArticleData): CtaBlock {
  const buttons: PromoButton[] = [
    { label: '¡Inscríbete ahora!', link: 'inscripciones', url: '', style: 'primary' },
  ]
  if (data.courseSlug) {
    buttons.unshift({ label: 'Ver ficha del curso', link: 'curso', url: '', style: 'outline' })
  }
  return { id: 'top-ctas', type: 'cta', buttons, size: 'md', align: 'right' }
}

export interface ArticleSection {
  heading: string
  /**
   * The section's text blocks joined. Derived from `blocks` (kept so articles saved before the
   * blocks existed, and anything reading only the text, keep working).
   */
  body: string
  blocks: SectionBlock[]
}

export interface CourseArticleData {
  courseId: string
  courseTitle: string
  courseSlug: string
  topic: string
  /** The article's province (field kept as "city" so saved articles still load). */
  city: string
  towns: string
  videoUrl: string
  facts: ArticleFact[]
  sections: ArticleSection[]
  /** Keywords typed in by the editor (the automatic ones are derived live, see articleKeywords). */
  keywords: string[]
  /** Automatic keywords the editor removed. */
  hiddenKeywords: string[]
  /** Final keyword list, written on save; the public page puts it in <meta name="keywords">. */
  seoKeywords: string[]
  /** The page's H1 (SEO tab). Empty: the article's title is used. */
  h1: string
}

/** The H1 shown at the top of the article: the one set in the SEO tab, or else the title. */
export function articleH1(data: CourseArticleData | null | undefined, title: string) {
  return data?.h1?.trim() || title
}

export const PLACEHOLDER_HELP =
  '{tema}, {provincia}, {telefono}, {municipios} y {video} se sustituyen al generar el artículo.'

export function blockId() {
  return Math.random().toString(36).slice(2, 10)
}

export function textBlock(body = ''): SectionBlock {
  return { id: blockId(), type: 'text', body }
}

/** Starting label of a button for each kind of link. */
export const PROMO_BUTTON_LABELS: Record<PromoLinkKind, string> = {
  inscripciones: '¡Inscríbete ahora!',
  curso: 'Ver el curso',
  contacto: 'Pide información',
  telefono: 'Llama al {telefono}',
  url: 'Más información',
}

export function newPromoButton(link: PromoLinkKind = 'inscripciones'): PromoButton {
  return { label: PROMO_BUTTON_LABELS[link], link, url: '', style: 'primary' }
}

export function newCtaBlock(): SectionBlock {
  return { id: blockId(), type: 'cta', buttons: [newPromoButton()], size: 'md', align: 'center' }
}

export function newBannerBlock(): SectionBlock {
  return {
    id: blockId(),
    type: 'banner',
    badge: 'Plazas limitadas',
    title: 'Fórmate en {tema} en {provincia}',
    text: 'Reserva tu plaza en la próxima convocatoria y obtén tu diploma en un solo día.',
    imageUrl: '',
    imagePosition: 'right',
    theme: 'dark',
    width: 'full',
    buttons: [newPromoButton()],
  }
}

export function newImageBlock(): SectionBlock {
  return {
    id: blockId(),
    type: 'image',
    imageUrl: '',
    alt: '',
    caption: '',
    width: 60,
    position: 'center',
    text: '',
  }
}

/** A section from its heading and blocks, with `body` derived from the text blocks. */
export function makeSection(heading: string, blocks: SectionBlock[]): ArticleSection {
  const body = blocks
    .flatMap((block) => (block.type === 'text' && block.body.trim() ? [block.body.trim()] : []))
    .join('\n\n')
  return { heading, body, blocks }
}

/** Old sections (heading + body only) become one text block; missing fields get defaults. */
function parseSection(raw: unknown): ArticleSection {
  const section = (raw && typeof raw === 'object' ? raw : {}) as Partial<ArticleSection>
  const heading = typeof section.heading === 'string' ? section.heading : ''
  if (Array.isArray(section.blocks)) return makeSection(heading, section.blocks)
  const body = typeof section.body === 'string' ? section.body : ''
  return makeSection(heading, body ? [textBlock(body)] : [])
}

/** "Curso de carretillas elevadoras" → "carretillas elevadoras". */
export function topicFromCourse(course: Pick<Course, 'title' | 'shortTitle'>) {
  const base = (course.shortTitle || course.title).trim()
  const topic = base.replace(
    /^curso\s+(oficial\s+)?(de\s+la\s+|de\s+los\s+|de\s+las\s+|del\s+|de\s+)?/i,
    '',
  )
  return topic.charAt(0).toLowerCase() + topic.slice(1)
}

/** Label of the key fact that holds the province. */
export const LOCATION_FACT = 'Ubicación'

export function defaultFacts(course?: Course | null, province = ''): ArticleFact[] {
  const duration =
    course?.durationLabel || (course?.durationHours ? `${course.durationHours} horas` : '')
  return [
    { label: 'Horario', value: ['De 8:00h - 16:00h', duration || 'Un solo día'].join('\n') },
    { label: 'Formato', value: 'Cursos abiertos y a medida\nTeoría + prácticas reales' },
    {
      label: 'Titulación',
      value: course?.accreditationTitle || 'Diploma acreditativo',
    },
    // The chosen province as plain text; the form keeps it in sync while it is left untouched.
    { label: LOCATION_FACT, value: province },
  ]
}

/** Example sections, loaded on demand with "Cargar plantilla" in the editor. */
export function defaultSections(): ArticleSection[] {
  return templateTexts().map(({ heading, body }) => makeSection(heading, [textBlock(body)]))
}

function templateTexts(): { heading: string; body: string }[] {
  return [
    {
      heading: '',
      body: 'En Trekform impartimos el **curso de {tema} en {provincia}**, una formación intensiva con la que obtendrás tu certificación profesional. Trabajamos con una metodología práctica, formadores cualificados y una acreditación reconocida, tanto para empresas como para particulares.',
    },
    {
      heading: '¿A quién va dirigido?',
      body: 'A particulares que quieren mejorar su perfil profesional y a empresas que necesitan formar a uno o varios trabajadores.',
    },
    {
      heading: 'Vídeo del curso de {tema}',
      // Long enough to fill about 70% of the video's height beside it on desktop.
      body: 'Descubre en este vídeo cómo es el curso de {tema} en Trekform: verás a nuestros alumnos en las prácticas con maquinaria real, guiados en todo momento por formadores expertos.\n\nUna formación práctica y dinámica, pensada para que salgas preparado para trabajar con seguridad desde el primer día. ¡Dale al play!\n\n{video}',
    },
    {
      heading: '',
      body: 'Nuestro compromiso es ofrecer formación de calidad en todo el territorio nacional, con instalaciones y maquinaria adecuadas para cada curso.',
    },
    {
      heading: 'Tipología del curso de {tema}',
      body: '- **Curso abierto:** para particulares y empresas que necesitan formar a uno o varios trabajadores en nuestras convocatorias.\n- **Curso in-company (a medida):** solo para empresas que forman a grupos completos, en sus instalaciones o en las nuestras, con horario y contenidos adaptados.',
    },
    {
      heading: '',
      body: 'Durante el curso aprenderás a manejar los equipos con maquinaria real y bajo la supervisión de formadores expertos.',
    },
    {
      heading: '',
      body: 'Al finalizar recibirás el **diploma acreditativo** del curso, con validez en todo el territorio nacional y conforme a la normativa de prevención de riesgos laborales.',
    },
    {
      heading: '',
      body: 'Además, nos encargamos de toda la gestión para que las empresas puedan **bonificar la formación a través de FUNDAE**.',
    },
    {
      heading: '',
      body: 'Impartimos el curso en {provincia} y en municipios cercanos como {municipios}.',
    },
  ]
}

/**
 * Closing that every course article ends with, whatever its sections: how to enrol and who
 * teaches. It is not editable per article, so it is not among the template's sections.
 */
const FIXED_CLOSING = {
  heading: 'Inscríbete al curso de {tema} en {provincia} de forma muy fácil',
  body: '- Llamando al {telefono}\n- Rellenando nuestro [formulario de contacto](/contacto)\n- Directamente en nuestra [plataforma de inscripciones](/inscripciones)',
  footer:
    'Todos nuestros cursos los imparten técnicos en prevención de riesgos laborales con amplia experiencia en el sector.',
}

/** The fixed closing as Markdown, placeholders filled. */
function fixedClosingMarkdown(data: CourseArticleData) {
  return [
    `## ${fill(FIXED_CLOSING.heading, data)}`,
    fill(FIXED_CLOSING.body, data),
    fill(FIXED_CLOSING.footer, data),
  ].join('\n\n')
}

/**
 * Whether a section repeats the fixed closing (articles written before it was fixed carried it
 * as sections): it is left out so the closing shows only once.
 */
function isFixedClosingSection(section: ArticleSection, data: CourseArticleData) {
  const same = (a: string, b: string) => fill(a.trim(), data) === fill(b, data)
  if (section.heading.trim()) return same(section.heading, FIXED_CLOSING.heading)
  return same(section.body, FIXED_CLOSING.footer)
}

export function emptyArticleData(): CourseArticleData {
  return {
    courseId: '',
    courseTitle: '',
    courseSlug: '',
    topic: '',
    city: '',
    towns: '',
    videoUrl: '',
    facts: defaultFacts(),
    // New articles start with no sections: the editor adds them (or loads the template).
    sections: [],
    keywords: [],
    hiddenKeywords: [],
    seoKeywords: [],
    h1: '',
  }
}

/** Accepts what was stored in blog_posts.course_article, filling any missing piece. */
export function parseArticleData(raw: unknown): CourseArticleData {
  const base = emptyArticleData()
  if (!raw || typeof raw !== 'object') return base
  const data = raw as Partial<CourseArticleData>
  return {
    ...base,
    ...data,
    facts: Array.isArray(data.facts) ? data.facts : base.facts,
    sections: Array.isArray(data.sections) ? data.sections.map(parseSection) : base.sections,
    keywords: Array.isArray(data.keywords) ? data.keywords : base.keywords,
    hiddenKeywords: Array.isArray(data.hiddenKeywords) ? data.hiddenKeywords : base.hiddenKeywords,
    seoKeywords: Array.isArray(data.seoKeywords) ? data.seoKeywords : base.seoKeywords,
    h1: typeof data.h1 === 'string' ? data.h1 : base.h1,
  }
}

export function defaultTitle(data: CourseArticleData) {
  return `Curso oficial de ${data.topic || '…'} en ${data.city || '…'}`
}

export function defaultExcerpt(data: CourseArticleData) {
  return `Curso de ${data.topic || '…'} en ${data.city || '…'}: carnet profesional y formación con prácticas reales. Cursos abiertos y a medida, bonificables por FUNDAE.`
}

/** "Utebo, Zuera, María de Huerva" → "**Utebo**, **Zuera** y **María de Huerva**". */
function formatTowns(towns: string) {
  const list = towns
    .split(',')
    .map((town) => town.trim())
    .filter(Boolean)
    .map((town) => `**${town}**`)
  if (list.length <= 1) return list.join('')
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`
}

function courseHref(data: CourseArticleData) {
  return data.courseSlug ? `/cursos-trekform/${data.courseSlug}` : '/cursos-trekform'
}

function fill(text: string, data: CourseArticleData) {
  const phone = phoneForPlace(data.city)
  return (
    text
      .replaceAll('{tema}', data.topic)
      .replaceAll('{provincia}', data.city)
      .replaceAll('{ciudad}', data.city)
      // Links made in the editor's link menu: to the province's phone and to the course page.
      .replaceAll('[{telefono}](tel:{telefono})', `[${phone}](${telHref(phone)})`)
      .replaceAll('](tel:{telefono})', `](${telHref(phone)})`)
      .replaceAll('](/cursos-trekform/{curso})', `](${courseHref(data)})`)
      .replaceAll('{telefono}', `[${phone}](${telHref(phone)})`)
      .replaceAll('{municipios}', formatTowns(data.towns) || 'su área metropolitana')
      .replaceAll('{video}', data.videoUrl.trim())
      // Any plain link to the registrations page (e.g. "plataforma de inscripciones") opens it
      // filtered by the article's course and province, like the "¡Inscríbete ahora!" button.
      .replaceAll('](/inscripciones)', `](${registrationsUrl(data)})`)
  )
}

/** The key facts that have both a label and a value, each value split into its lines. */
/** Placeholders inside key facts, as plain text (cards don't render Markdown). */
function fillPlain(text: string, data: CourseArticleData) {
  return text
    .replaceAll('{tema}', data.topic)
    .replaceAll('{provincia}', data.city)
    .replaceAll('{ciudad}', data.city)
    .replaceAll('{telefono}', phoneForPlace(data.city))
    .replaceAll('{municipios}', data.towns.trim())
    .replaceAll('{video}', '')
}

export function articleFacts(data: CourseArticleData) {
  return data.facts
    .filter((fact) => fact.label.trim() && fillPlain(fact.value, data).trim())
    .map((fact) => ({
      label: fact.label.trim(),
      lines: fillPlain(fact.value, data)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    }))
}

/**
 * The article body as Markdown (shortcodes included). The public page renders the key facts as
 * cards (CourseArticleFacts) and asks for the body without them; the copy stored in
 * blog_posts.content keeps them as a plain list so it still reads well on its own.
 */
/**
 * Registrations page filtered by the article's course and province, the same `?curso=` /
 * `?provincia=` link the catalog uses. Plain `/inscripciones` when neither is set.
 */
export function registrationsUrl(data: Pick<CourseArticleData, 'courseTitle' | 'city'>) {
  const params = new URLSearchParams()
  if (data.courseTitle.trim()) params.set('curso', data.courseTitle.trim())
  if (data.city.trim()) params.set('provincia', data.city.trim())
  const query = params.toString()
  return query ? `/inscripciones?${query}#registration-results` : '/inscripciones'
}

/** Where a promo button leads, for this article's course and province. */
export function promoHref(button: PromoButton, data: CourseArticleData) {
  switch (button.link) {
    case 'inscripciones':
      return registrationsUrl(data)
    case 'curso':
      return courseHref(data)
    case 'contacto':
      return '/contacto'
    case 'telefono':
      return telHref(phoneForPlace(data.city))
    default:
      return button.url.trim() || '/contacto'
  }
}

/** Placeholders filled in a promo's plain text (badge, title, button labels). */
export function fillPromoText(text: string, data: CourseArticleData) {
  return fillPlain(text, data)
}

/** Placeholders filled in a promo's Markdown text. */
export function fillPromoMarkdown(text: string, data: CourseArticleData) {
  return fill(text, data)
}

function promoText(block: SectionBlock) {
  if (block.type === 'text') return block.body
  if (block.type === 'image') return `${block.alt} ${block.caption} ${imageSideText(block)}`
  const labels = block.buttons.map((button) => button.label).join(' ')
  return block.type === 'banner' ? `${block.badge} ${block.title} ${block.text} ${labels}` : labels
}

/** The sections' visible text (placeholders filled), to check where the keywords appear. */
export function articleBodyText(data: CourseArticleData) {
  const closing = [FIXED_CLOSING.heading, FIXED_CLOSING.body, FIXED_CLOSING.footer]
  return [
    ...data.sections
      .filter((section) => !isFixedClosingSection(section, data))
      .flatMap((section) => [section.heading, ...section.blocks.map(promoText)]),
    ...closing,
  ]
    .map((text) => fill(text, data).replace(/\{\/?(?:size|color)(?::[^}]*)?\}/g, ''))
    .join(' ')
}

/** A promo as plain Markdown, for the copy stored in blog_posts.content. */
function promoMarkdown(block: PromoBlock, data: CourseArticleData) {
  const buttons = block.buttons
    .filter((button) => button.label.trim())
    .map(
      (button) => `[[cta: ${fillPlain(button.label.trim(), data)} | ${promoHref(button, data)}]]`,
    )
    .join(' ')
  if (block.type === 'cta') return buttons
  return [
    block.badge.trim() ? `**${fillPlain(block.badge.trim(), data)}**` : '',
    block.title.trim() ? `### ${fillPlain(block.title.trim(), data)}` : '',
    block.text.trim() ? fill(block.text.trim(), data) : '',
    buttons,
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function buildArticleMarkdown(data: CourseArticleData, { withFacts = false } = {}) {
  const parts: string[] = []

  if (withFacts) {
    const facts = articleFacts(data)
    if (facts.length) {
      parts.push(facts.map((fact) => `- **${fact.label}:** ${fact.lines.join(' · ')}`).join('\n'))
    }
  }

  for (const block of buildArticleBlocks(data)) {
    if (block.kind === 'markdown') parts.push(block.content)
    else if (block.kind === 'video')
      parts.push(...[block.heading && `## ${block.heading}`, block.text, block.url].filter(Boolean))
    else if (block.kind === 'image') parts.push(imageMarkdown(block.image, data))
    else if (block.kind === 'ctaBar') parts.push(promoMarkdown(block.block, data))
    else parts.push(...block.blocks.map((promo) => promoMarkdown(promo, data)).filter(Boolean))
  }

  return parts.join('\n\n')
}

/** An image block as plain Markdown, for the copy stored in blog_posts.content. */
function imageMarkdown(block: ImageBlock, data: CourseArticleData) {
  const url = block.imageUrl.trim()
  if (!url) return ''
  const image = `![${fillPlain(block.alt.trim(), data)}](${url})`
  const caption = block.caption.trim()
  const text = imageSideText(block)
  return [image, caption ? `*${fillPlain(caption, data)}*` : '', text ? fill(text, data) : '']
    .filter(Boolean)
    .join('\n\n')
}

export type ArticleBlock =
  /**
   * `align` only when a text block asks for centre or right alignment; `closing` marks the
   * fixed "Inscríbete…" closing, set apart from the content above it.
   */
  | { kind: 'markdown'; content: string; align?: TextAlign; closing?: boolean }
  /** A section holding {video}: the player and the section's text, rendered side by side. */
  | { kind: 'video'; url: string; heading: string; text: string; align?: TextAlign }
  /** Promotional elements in a row of the page (half-width banners side by side share it). */
  | { kind: 'promos'; blocks: PromoBlock[] }
  /** The two CTAs at the top of every article ("Ver ficha del curso", "¡Inscríbete ahora!"). */
  | { kind: 'ctaBar'; block: CtaBlock }
  /** An image with its size and position (only blocks that have one). */
  | { kind: 'image'; image: ImageBlock }

function sectionHasContent(section: ArticleSection) {
  return (
    section.heading.trim() !== '' ||
    section.blocks.some((block) =>
      block.type === 'text'
        ? block.body.trim()
        : block.type === 'image'
          ? block.imageUrl.trim()
          : true,
    )
  )
}

/**
 * The article body for the public page, in order: the two top CTAs, then each section's heading
 * and blocks. Text runs become Markdown chunks, promotional elements their own blocks, and the
 * first section with {video} the player + text in two columns (its promos follow below).
 */
export function buildArticleBlocks(data: CourseArticleData): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let markdown: string[] = []
  const flush = () => {
    if (markdown.length) blocks.push({ kind: 'markdown', content: markdown.join('\n\n') })
    markdown = []
  }
  const pushPromo = (promo: PromoBlock) => {
    flush()
    const last = blocks[blocks.length - 1]
    if (last?.kind === 'promos') last.blocks.push(promo)
    else blocks.push({ kind: 'promos', blocks: [promo] })
  }
  const pushImage = (image: ImageBlock) => {
    if (!image.imageUrl.trim()) return
    flush()
    blocks.push({ kind: 'image', image })
  }
  const pushNonText = (block: PromoBlock | ImageBlock) =>
    block.type === 'image' ? pushImage(block) : pushPromo(block)

  // The two top CTAs (course page, registrations), in a section of their own.
  blocks.push({ kind: 'ctaBar', block: topCtaBlock(data) })

  const videoUrl = data.videoUrl.trim()
  let videoShown = false
  for (const section of data.sections) {
    if (!sectionHasContent(section) || isFixedClosingSection(section, data)) continue
    const hasVideo = section.body.includes('{video}')
    if (hasVideo && !videoUrl) continue
    const promos = section.blocks.filter(
      (block): block is PromoBlock | ImageBlock => block.type !== 'text',
    )

    if (hasVideo && !videoShown) {
      videoShown = true
      flush()
      // The video's text takes the alignment of the section's first text block.
      const firstText = section.blocks.find((block) => block.type === 'text')
      blocks.push({
        kind: 'video',
        url: videoUrl,
        heading: fill(section.heading.trim(), data),
        text: fill(section.body.replaceAll('{video}', '').trim(), data),
        align: firstText?.type === 'text' ? firstText.align : undefined,
      })
      promos.forEach(pushNonText)
      continue
    }

    if (section.heading.trim()) markdown.push(`## ${fill(section.heading.trim(), data)}`)
    for (const block of section.blocks) {
      if (block.type !== 'text') pushNonText(block)
      else if (!block.body.trim()) continue
      else if (block.align && block.align !== 'left') {
        // Centred or right-aligned text is a chunk of its own.
        flush()
        blocks.push({
          kind: 'markdown',
          content: fill(block.body.trim(), data),
          align: block.align,
        })
      } else markdown.push(fill(block.body.trim(), data))
    }
  }
  flush()
  blocks.push({ kind: 'markdown', content: fixedClosingMarkdown(data), closing: true })
  return blocks
}
