import { phoneForCity, telHref } from '../../../lib/contactPhones'
import type { Course } from '../../types'

/**
 * Template of the course articles from the old trekform.com blog ("Curso oficial de carretillas
 * elevadoras en Zaragoza"): key facts, two CTAs, then fixed sections. Section texts may use
 * placeholders that are filled in when the article is generated, so changing the course or the
 * city later updates every section:
 *   {tema}       course topic, e.g. "carretillas elevadoras"
 *   {ciudad}     city of the article
 *   {telefono}   the city's phone (or the main line), as a tel: link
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
  city: string
  towns: string
  videoUrl: string
  facts: ArticleFact[]
  sections: ArticleSection[]
}

export const PLACEHOLDER_HELP =
  '{tema}, {ciudad}, {telefono}, {municipios} y {video} se sustituyen al generar el artículo.'

/** "Curso de carretillas elevadoras" → "carretillas elevadoras". */
export function topicFromCourse(course: Pick<Course, 'title' | 'shortTitle'>) {
  const base = (course.shortTitle || course.title).trim()
  const topic = base.replace(
    /^curso\s+(oficial\s+)?(de\s+la\s+|de\s+los\s+|de\s+las\s+|del\s+|de\s+)?/i,
    '',
  )
  return topic.charAt(0).toLowerCase() + topic.slice(1)
}

export function defaultFacts(course?: Course | null): ArticleFact[] {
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
  ]
}

export function defaultSections(): ArticleSection[] {
  return [
    {
      heading: '',
      body: 'En Trekform impartimos el **curso de {tema} en {ciudad}**, una formación intensiva con la que obtendrás tu certificación profesional. Trabajamos con una metodología práctica, formadores cualificados y una acreditación reconocida, tanto para empresas como para particulares.',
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
      body: 'Impartimos el curso en {ciudad} y en municipios cercanos como {municipios}.',
    },
    {
      heading: 'Inscríbete al curso de {tema} en {ciudad} de forma muy fácil',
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
    sections: defaultSections(),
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
  const phone = phoneForCity(data.city)
  return text
    .replaceAll('{tema}', data.topic)
    .replaceAll('{ciudad}', data.city)
    .replaceAll('{telefono}', `[${phone}](${telHref(phone)})`)
    .replaceAll('{municipios}', formatTowns(data.towns) || 'su área metropolitana')
    .replaceAll('{video}', data.videoUrl.trim())
}

function escapeCell(value: string) {
  return value.replace(/\|/g, '\\|').trim()
}

/** The article body as Markdown (shortcodes included), stored in blog_posts.content. */
export function buildArticleMarkdown(data: CourseArticleData) {
  const parts: string[] = []

  const facts = data.facts.filter((fact) => fact.label.trim() && fact.value.trim())
  if (facts.length) {
    parts.push(
      [
        `| ${facts.map((fact) => `**${escapeCell(fact.label)}**`).join(' | ')} |`,
        `| ${facts.map(() => ':---:').join(' | ')} |`,
        `| ${facts
          .map((fact) => fact.value.split('\n').map(escapeCell).filter(Boolean).join(' · '))
          .join(' | ')} |`,
      ].join('\n'),
    )
  }

  if (data.courseSlug) {
    parts.push(
      `[[cta: Curso de ${data.topic} en ${data.city} | /cursos-trekform/${data.courseSlug}]]`,
    )
  }
  parts.push('[[cta: ¡Inscríbete ahora! | /inscripciones]]')

  for (const section of data.sections) {
    if (!section.body.trim() && !section.heading.trim()) continue
    if (section.body.includes('{video}') && !data.videoUrl.trim()) continue
    if (section.heading.trim()) parts.push(`## ${fill(section.heading.trim(), data)}`)
    if (section.body.trim()) parts.push(fill(section.body.trim(), data))
  }

  return parts.join('\n\n')
}
