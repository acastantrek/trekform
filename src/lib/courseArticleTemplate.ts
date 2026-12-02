import type { Course } from '../panel/types'
import { phoneForPlace, telHref } from './contactPhones'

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
 * The phone lines of every city and the social icons are NOT part of the text: the public page
 * always appends them at the end.
 */

export interface ArticleFact {
  label: string
  /** One value per line. */
  value: string
}

export interface ArticleSection {
  heading: string
  body: string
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
}

export const PLACEHOLDER_HELP =
  '{tema}, {provincia}, {telefono}, {municipios} y {video} se sustituyen al generar el artículo.'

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
    { label: 'Tipo', value: '' },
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
      body: 'Descubre en este vídeo cómo es la formación de Trekform. ¡Dale al play!\n\n{video}',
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
    {
      heading: 'Inscríbete al curso de {tema} en {provincia} de forma muy fácil',
      body: '- Llamando al {telefono}.\n- Rellenando nuestro [formulario de contacto](/contacto).\n- Directamente en nuestra [plataforma de inscripciones](/inscripciones).',
    },
    {
      heading: '',
      body: 'Todos nuestros cursos los imparten técnicos en prevención de riesgos laborales con amplia experiencia en el sector.',
    },
  ]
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
    sections: Array.isArray(data.sections) ? data.sections : base.sections,
    keywords: Array.isArray(data.keywords) ? data.keywords : base.keywords,
    hiddenKeywords: Array.isArray(data.hiddenKeywords) ? data.hiddenKeywords : base.hiddenKeywords,
    seoKeywords: Array.isArray(data.seoKeywords) ? data.seoKeywords : base.seoKeywords,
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

function fill(text: string, data: CourseArticleData) {
  const phone = phoneForPlace(data.city)
  return (
    text
      .replaceAll('{tema}', data.topic)
      .replaceAll('{provincia}', data.city)
      .replaceAll('{ciudad}', data.city)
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

/** The sections' visible text (placeholders filled), to check where the keywords appear. */
export function articleBodyText(data: CourseArticleData) {
  return data.sections
    .map((section) => `${fill(section.heading, data)} ${fill(section.body, data)}`)
    .join(' ')
}

export function buildArticleMarkdown(data: CourseArticleData, { withFacts = false } = {}) {
  const parts: string[] = []

  if (withFacts) {
    const facts = articleFacts(data)
    if (facts.length) {
      parts.push(facts.map((fact) => `- **${fact.label}:** ${fact.lines.join(' · ')}`).join('\n'))
    }
  }

  // Both CTAs on one line: Markdown renders them side by side.
  const ctas = [`[[cta: ¡Inscríbete ahora! | ${registrationsUrl(data)}]]`]
  if (data.courseSlug) {
    ctas.unshift(
      `[[cta: Curso de ${data.topic} en ${data.city} | /cursos-trekform/${data.courseSlug}]]`,
    )
  }
  parts.push(ctas.join(' '))

  for (const section of data.sections) {
    if (!section.body.trim() && !section.heading.trim()) continue
    if (section.body.includes('{video}') && !data.videoUrl.trim()) continue
    if (section.heading.trim()) parts.push(`## ${fill(section.heading.trim(), data)}`)
    if (section.body.trim()) parts.push(fill(section.body.trim(), data))
  }

  return parts.join('\n\n')
}

export type ArticleBlock =
  | { kind: 'markdown'; content: string }
  /** A section holding {video}: the player and the section's text, rendered side by side. */
  | { kind: 'video'; url: string; heading: string; text: string }

/**
 * The article body for the public page: the same content as buildArticleMarkdown (without the
 * key facts), split so that the video section can be laid out as video + text in two columns.
 */
export function buildArticleBlocks(data: CourseArticleData): ArticleBlock[] {
  const videoUrl = data.videoUrl.trim()
  const videoIndex = videoUrl
    ? data.sections.findIndex((section) => section.body.includes('{video}'))
    : -1
  if (videoIndex === -1) return [{ kind: 'markdown', content: buildArticleMarkdown(data) }]

  const section = data.sections[videoIndex]
  const before = { ...data, sections: data.sections.slice(0, videoIndex) }
  // Only the sections after the video: no facts or CTAs again.
  const after = data.sections
    .slice(videoIndex + 1)
    .filter((item) => item.body.trim() || item.heading.trim())
    .flatMap((item) => [
      item.heading.trim() ? `## ${fill(item.heading.trim(), data)}` : '',
      item.body.trim() ? fill(item.body.trim(), data) : '',
    ])
    .filter(Boolean)
    .join('\n\n')

  return [
    { kind: 'markdown', content: buildArticleMarkdown(before) },
    {
      kind: 'video',
      url: videoUrl,
      heading: fill(section.heading.trim(), data),
      text: fill(section.body.replaceAll('{video}', '').trim(), data),
    },
    ...(after ? [{ kind: 'markdown' as const, content: after }] : []),
  ]
}
