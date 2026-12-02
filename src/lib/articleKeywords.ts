import type { Course } from '../panel/types'
import { topicFromCourse } from './courseArticleTemplate'

/**
 * Keywords of a course article.
 *
 * The automatic ones are derived live from the form (course, province, course flags) and follow it
 * when the course or province change. The editor can add their own (`keywords`) and hide any
 * automatic one (`hiddenKeywords`). `seoKeywords` is the final list, written on save and used by
 * the public page for <meta name="keywords">.
 */

/** Lowercase, no accents, punctuation as spaces: "Formación, FUNDAE" → "formacion fundae". */
export function normalizeKeyword(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
}

/** Tidy a typed keyword: single spaces, no leading/trailing commas. */
export function cleanKeyword(text: string) {
  return text.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '')
}

export function autoKeywords(
  course: Pick<
    Course,
    'title' | 'shortTitle' | 'categoryName' | 'isOfficialCertification' | 'isFundaeEligible'
  > | null,
  province: string,
): string[] {
  if (!course) return []
  const topic = topicFromCourse(course)
  const place = province.trim()
  const list = [`curso ${topic}`]
  if (place)
    list.push(`curso ${topic} ${place}`, `${topic} ${place}`, `formación ${topic} ${place}`)
  if (course.isOfficialCertification) list.push(`curso oficial ${topic}`)
  if (course.isFundaeEligible) list.push('formación bonificada FUNDAE')
  if (course.categoryName) list.push(course.categoryName.toLowerCase())
  return dedupe(list)
}

/** Automatic (minus the hidden ones) followed by the editor's own, without repeats. */
export function resolveKeywords(auto: string[], manual: string[], hidden: string[]) {
  const hiddenSet = new Set(hidden.map(normalizeKeyword))
  return dedupe([...auto.filter((keyword) => !hiddenSet.has(normalizeKeyword(keyword))), ...manual])
}

function dedupe(list: string[]) {
  const seen = new Set<string>()
  return list.filter((keyword) => {
    const key = normalizeKeyword(keyword)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Small words that don't need to appear for a keyword to count as covered.
const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'a', 'para', 'con'])

/**
 * Whether a keyword appears in a text: every significant word of it must be there, in any order,
 * so "curso carretillas elevadoras Zaragoza" is found in "Curso oficial de carretillas
 * elevadoras en Zaragoza".
 */
export function keywordIn(keyword: string, text: string) {
  const words = normalizeKeyword(keyword)
    .split(' ')
    .filter((word) => word && !STOPWORDS.has(word))
  if (words.length === 0) return false
  const haystack = new Set(normalizeKeyword(text).split(' '))
  return words.every((word) => haystack.has(word))
}

export interface KeywordCoverage {
  title: boolean
  excerpt: boolean
  body: boolean
}

export function keywordCoverage(
  keyword: string,
  texts: { title: string; excerpt: string; body: string },
): KeywordCoverage {
  return {
    title: keywordIn(keyword, texts.title),
    excerpt: keywordIn(keyword, texts.excerpt),
    body: keywordIn(keyword, texts.body),
  }
}
