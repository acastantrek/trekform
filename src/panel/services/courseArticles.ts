import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import {
  parseArticleData,
  type CourseArticleData,
} from '../pages/courseArticles/courseArticleTemplate'
import type { RecordStatus } from '../types'

function requireClient() {
  if (!supabase) throw new Error('Falta configurar la conexión con Supabase.')
  return supabase as unknown as SupabaseClient
}

/** Course articles are blog_posts rows whose course_article column is set. */
export interface CourseArticle {
  id: string
  categoryId: string | null
  categoryName: string | null
  title: string
  slug: string
  excerpt: string
  imageUrl: string
  status: RecordStatus
  publishedAt: string | null
  data: CourseArticleData
}

interface CourseArticleRow {
  id: string
  category_id: string | null
  title: string
  slug: string
  excerpt: string | null
  image_url: string | null
  status: RecordStatus
  published_at: string | null
  course_article: unknown
  blog_categories: { name: string } | null
}

const columns =
  'id, category_id, title, slug, excerpt, image_url, status, published_at, course_article, blog_categories(name)'

function friendly(message: string) {
  return /course_article/.test(message)
    ? 'Falta aplicar en Supabase la migración 20261130130000_blog_course_articles.sql.'
    : message
}

function mapRow(row: CourseArticleRow): CourseArticle {
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.blog_categories?.name ?? null,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? '',
    imageUrl: row.image_url ?? '',
    status: row.status,
    publishedAt: row.published_at,
    data: parseArticleData(row.course_article),
  }
}

export async function listCourseArticles(): Promise<CourseArticle[]> {
  const { data, error } = await requireClient()
    .from('blog_posts')
    .select(columns)
    .not('course_article', 'is', null)
    .order('published_at', { ascending: false, nullsFirst: true })
  if (error) throw new Error(`No se pudieron cargar los artículos: ${friendly(error.message)}`)
  return (data as unknown as CourseArticleRow[]).map(mapRow)
}

export async function getCourseArticle(id: string): Promise<CourseArticle | null> {
  const { data, error } = await requireClient()
    .from('blog_posts')
    .select(columns)
    .eq('id', id)
    .not('course_article', 'is', null)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el artículo: ${friendly(error.message)}`)
  return data ? mapRow(data as unknown as CourseArticleRow) : null
}

export interface CourseArticleInput {
  categoryId: string | null
  title: string
  slug: string
  excerpt: string
  imageUrl: string
  status: RecordStatus
  publishedAt: string | null
  /** The generated Markdown body. */
  content: string
  data: CourseArticleData
}

function toRecord(input: CourseArticleInput) {
  return {
    category_id: input.categoryId,
    title: input.title.trim(),
    slug: input.slug.trim(),
    excerpt: input.excerpt.trim() || null,
    image_url: input.imageUrl.trim() || null,
    status: input.status,
    published_at: input.publishedAt,
    content: input.content,
    course_article: input.data,
  }
}

function saveError(message: string) {
  if (/duplicate key|blog_posts_slug/i.test(message))
    return 'Ya existe un artículo con ese slug. Cambia la ciudad o el slug.'
  return friendly(message)
}

export async function createCourseArticle(
  input: CourseArticleInput,
  authorId: string | null,
): Promise<string> {
  const { data, error } = await requireClient()
    .from('blog_posts')
    .insert({ ...toRecord(input), author_id: authorId })
    .select('id')
    .single()
  if (error) throw new Error(`No se pudo crear el artículo: ${saveError(error.message)}`)
  return (data as { id: string }).id
}

export async function updateCourseArticle(id: string, input: CourseArticleInput): Promise<void> {
  const { error } = await requireClient().from('blog_posts').update(toRecord(input)).eq('id', id)
  if (error) throw new Error(`No se pudo guardar el artículo: ${saveError(error.message)}`)
}

export async function deleteCourseArticle(id: string): Promise<void> {
  const { error } = await requireClient().from('blog_posts').delete().eq('id', id)
  if (error) throw new Error(`No se pudo eliminar el artículo: ${error.message}`)
}
