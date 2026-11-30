import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArticleClosing } from '../../../components/blog/ArticleClosing'
import { CourseArticleFacts } from '../../../components/blog/CourseArticleFacts'
import { CourseArticleHero } from '../../../components/blog/CourseArticleHero'
import { Markdown } from '../../../components/common/Markdown'
import { FormField } from '../../components/FormField'
import { useAuth } from '../../contexts/useAuth'
import { useConfirm } from '../../hooks/useConfirm'
import { spanishProvinces } from '../../../lib/provinces'
import { slugify } from '../../lib/slugify'
import { listBlogCategories } from '../../services/blog'
import {
  createCourseArticle,
  getCourseArticle,
  updateCourseArticle,
} from '../../services/courseArticles'
import { listCourses } from '../../services/courses'
import type { BlogCategory, Course, RecordStatus } from '../../types'
import {
  buildArticleMarkdown,
  defaultExcerpt,
  defaultFacts,
  defaultSections,
  defaultTitle,
  emptyArticleData,
  PLACEHOLDER_HELP,
  topicFromCourse,
  type ArticleSection,
  type CourseArticleData,
} from '../../../lib/courseArticleTemplate'
import './CourseArticleFormPage.css'

interface MetaState {
  categoryId: string | null
  title: string
  slug: string
  excerpt: string
  imageUrl: string
  status: RecordStatus
  publishedAt: string | null
  // Until touched, title/slug/excerpt follow the course and province automatically.
  titleTouched: boolean
  slugTouched: boolean
  excerptTouched: boolean
}

const emptyMeta: MetaState = {
  categoryId: null,
  title: '',
  slug: '',
  excerpt: '',
  imageUrl: '',
  status: 'published',
  publishedAt: null,
  titleTouched: false,
  slugTouched: false,
  excerptTouched: false,
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <fieldset className="form-section">
      <legend className="form-section-header">
        <span className="form-section-title">{title}</span>
        {description && <span className="form-section-description">{description}</span>}
      </legend>
      <div className="form-section-body">{children}</div>
    </fieldset>
  )
}

export function CourseArticleFormPage() {
  const { id } = useParams<{ id?: string }>()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  const { session } = useAuth()
  const { confirm, dialog } = useConfirm()

  const [courses, setCourses] = useState<Course[]>([])
  const [categories, setCategories] = useState<BlogCategory[]>([])
  const [meta, setMeta] = useState<MetaState>(emptyMeta)
  const [data, setData] = useState<CourseArticleData>(emptyArticleData)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [triedSubmit, setTriedSubmit] = useState(false)

  // Escape closes the preview; the page behind it doesn't scroll while it is open.
  useEffect(() => {
    if (!showPreview) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowPreview(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [showPreview])

  useEffect(() => {
    Promise.all([listCourses(), listBlogCategories(), id ? getCourseArticle(id) : null])
      .then(([courseList, categoryList, article]) => {
        setCourses(courseList.filter((course) => course.status !== 'archived'))
        setCategories(categoryList)
        if (id && !article) {
          setError('Este artículo no existe o no es un artículo de curso.')
          return
        }
        if (article) {
          setData(article.data)
          setMeta({
            categoryId: article.categoryId,
            title: article.title,
            slug: article.slug,
            excerpt: article.excerpt,
            imageUrl: article.imageUrl,
            status: article.status,
            publishedAt: article.publishedAt,
            titleTouched: true,
            slugTouched: true,
            excerptTouched: true,
          })
        }
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Error al cargar.'))
      .finally(() => setLoading(false))
  }, [id])

  const title = meta.titleTouched ? meta.title : defaultTitle(data)
  const slug = meta.slugTouched ? meta.slug : slugify(title)
  const excerpt = meta.excerptTouched ? meta.excerpt : defaultExcerpt(data)
  const markdown = useMemo(() => buildArticleMarkdown(data), [data])

  function selectCourse(courseId: string) {
    const course = courses.find((item) => item.id === courseId)
    const previousCourse = courses.find((item) => item.id === data.courseId)
    setData((prev) => ({
      ...prev,
      // The course's YouTube video fills the field, unless one was typed in by hand (a value
      // still equal to the previous course's video counts as automatic and is replaced).
      videoUrl:
        !prev.videoUrl.trim() || prev.videoUrl === (previousCourse?.videoUrl ?? '')
          ? (course?.videoUrl ?? '')
          : prev.videoUrl,
      courseId,
      courseTitle: course?.title ?? '',
      courseSlug: course?.slug ?? '',
      topic: course ? topicFromCourse(course) : '',
      // A new article takes the course's duration and accreditation as starting facts.
      facts: isEditing ? prev.facts : defaultFacts(course),
    }))
    if (course?.imageUrl)
      setMeta((prev) => (prev.imageUrl ? prev : { ...prev, imageUrl: course.imageUrl ?? '' }))
  }

  function updateData<K extends keyof CourseArticleData>(key: K, value: CourseArticleData[K]) {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  function updateFact(index: number, field: 'label' | 'value', value: string) {
    setData((prev) => ({
      ...prev,
      facts: prev.facts.map((fact, i) => (i === index ? { ...fact, [field]: value } : fact)),
    }))
  }

  function moveFact(index: number, offset: number) {
    setData((prev) => {
      const target = index + offset
      if (target < 0 || target >= prev.facts.length) return prev
      const facts = [...prev.facts]
      ;[facts[index], facts[target]] = [facts[target], facts[index]]
      return { ...prev, facts }
    })
  }

  function updateSection(index: number, field: keyof ArticleSection, value: string) {
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((section, i) =>
        i === index ? { ...section, [field]: value } : section,
      ),
    }))
  }

  function moveSection(index: number, offset: number) {
    setData((prev) => {
      const target = index + offset
      if (target < 0 || target >= prev.sections.length) return prev
      const sections = [...prev.sections]
      ;[sections[index], sections[target]] = [sections[target], sections[index]]
      return { ...prev, sections }
    })
  }

  async function restoreTemplate() {
    if (
      !(await confirm(
        '¿Restaurar los textos de la plantilla? Perderás los cambios en las secciones.',
      ))
    )
      return
    updateData('sections', defaultSections())
  }

  // Required fields in the order they appear on the page, keyed by their input id.
  const missingFields: Record<string, string> = {}
  if (!data.courseId) missingFields['ca-course'] = 'Elige el curso del artículo.'
  if (!data.city.trim()) missingFields['ca-province'] = 'Elige la provincia del artículo.'
  if (!title.trim()) missingFields['ca-title'] = 'Escribe el título del artículo.'
  if (!slug.trim()) missingFields['ca-slug'] = 'Escribe el slug (la dirección del artículo).'
  // Errors only show after a first attempt to save, and clear as each field gets filled in.
  const fieldError = (id: string) => (triedSubmit ? (missingFields[id] ?? null) : null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setTriedSubmit(true)
    const [firstMissing] = Object.keys(missingFields)
    if (firstMissing) {
      const field = document.getElementById(firstMissing)
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      field?.focus({ preventScroll: true })
      return
    }
    const publishedAt =
      meta.status === 'published' && !meta.publishedAt ? new Date().toISOString() : meta.publishedAt
    const input = {
      categoryId: meta.categoryId,
      title,
      slug,
      excerpt,
      imageUrl: meta.imageUrl,
      status: meta.status,
      publishedAt,
      content: buildArticleMarkdown(data, { withFacts: true }),
      data,
    }
    setSaving(true)
    try {
      if (id) {
        await updateCourseArticle(id, input)
        setMeta((prev) => ({
          ...prev,
          publishedAt,
          title,
          slug,
          excerpt,
          titleTouched: true,
          slugTouched: true,
          excerptTouched: true,
        }))
        setNotice('Artículo guardado.')
      } else {
        const newId = await createCourseArticle(input, session?.user.id ?? null)
        navigate(`/panel/articulos-cursos/${newId}`, { replace: true })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el artículo.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p>Cargando…</p>

  return (
    <div className="course-article-editor">
      <div className="page-header">
        <div>
          <Link to="/panel/articulos-cursos" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Artículos de cursos
          </Link>
          <h1>{isEditing ? 'Editar artículo de curso' : 'Nuevo artículo de curso'}</h1>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="course-article-layout">
        <form className="form form-wide form-sectioned" onSubmit={handleSubmit} noValidate>
          <Section
            title="Curso y provincia"
            description="Rellenan el título, los botones y los textos."
          >
            <div className="form-grid">
              <FormField label="Curso" htmlFor="ca-course" error={fieldError('ca-course')}>
                <select
                  id="ca-course"
                  aria-invalid={Boolean(fieldError('ca-course'))}
                  value={data.courseId}
                  onChange={(event) => selectCourse(event.target.value)}
                >
                  <option value="">Elige un curso…</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                label="Provincia ({provincia})"
                htmlFor="ca-province"
                error={fieldError('ca-province')}
                hint="El teléfono de inscripción será el de esta provincia si tiene línea propia."
              >
                <select
                  id="ca-province"
                  aria-invalid={Boolean(fieldError('ca-province'))}
                  value={data.city}
                  onChange={(event) => updateData('city', event.target.value)}
                >
                  <option value="">Elige una provincia…</option>
                  {/* An older article may hold a value that isn't a province: keep it selectable. */}
                  {data.city && !spanishProvinces.includes(data.city) && (
                    <option value={data.city}>{data.city}</option>
                  )}
                  {spanishProvinces.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <div className="form-grid">
              <FormField
                label="Tema ({tema})"
                htmlFor="ca-topic"
                hint="Cómo se nombra el curso dentro de las frases."
              >
                <input
                  id="ca-topic"
                  value={data.topic}
                  placeholder="carretillas elevadoras"
                  onChange={(event) => updateData('topic', event.target.value)}
                />
              </FormField>
              <FormField
                label="Municipios cercanos ({municipios})"
                htmlFor="ca-towns"
                hint="Separados por comas."
              >
                <input
                  id="ca-towns"
                  value={data.towns}
                  placeholder="Utebo, Cuarte de Huerva, Zuera"
                  onChange={(event) => updateData('towns', event.target.value)}
                />
              </FormField>
            </div>
            <FormField
              label="Vídeo de YouTube ({video})"
              htmlFor="ca-video"
              hint="Se rellena con el vídeo de la ficha del curso, si tiene. Sin vídeo, la sección del vídeo no se publica."
            >
              <input
                id="ca-video"
                type="url"
                value={data.videoUrl}
                placeholder="https://www.youtube.com/watch?v=…"
                onChange={(event) => updateData('videoUrl', event.target.value)}
              />
            </FormField>
          </Section>

          <Section
            title="Datos clave"
            description="Las tarjetas bajo el título. Puedes añadir, quitar y ordenar datos; el icono se elige según la etiqueta. Los que no tengan valor no se muestran."
          >
            <div className="course-article-facts">
              {data.facts.map((fact, index) => (
                <div className="form-repeater-item" key={index}>
                  <div className="form-repeater-header">
                    <strong>Dato {index + 1}</strong>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => moveFact(index, -1)}
                        disabled={index === 0}
                        aria-label="Mover dato antes"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => moveFact(index, 1)}
                        disabled={index === data.facts.length - 1}
                        aria-label="Mover dato después"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          updateData(
                            'facts',
                            data.facts.filter((_, i) => i !== index),
                          )
                        }
                        aria-label="Eliminar dato"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <FormField label="Etiqueta" htmlFor={`ca-fact-label-${index}`}>
                    <input
                      id={`ca-fact-label-${index}`}
                      value={fact.label}
                      onChange={(event) => updateFact(index, 'label', event.target.value)}
                    />
                  </FormField>
                  <FormField
                    label="Valor"
                    htmlFor={`ca-fact-value-${index}`}
                    hint="La primera línea se destaca; las siguientes salen debajo, más pequeñas. Admite {provincia}, {tema} y {municipios}."
                  >
                    <textarea
                      id={`ca-fact-value-${index}`}
                      rows={2}
                      value={fact.value}
                      placeholder={
                        fact.label === 'Tipo' ? 'Frontal, transpaleta, retráctil y apilador' : ''
                      }
                      onChange={(event) => updateFact(index, 'value', event.target.value)}
                    />
                  </FormField>
                </div>
              ))}
            </div>
            <div className="form-actions course-article-section-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => updateData('facts', [...data.facts, { label: '', value: '' }])}
              >
                <Plus size={14} /> Añadir dato
              </button>
            </div>
          </Section>

          <Section title="Secciones del artículo" description={PLACEHOLDER_HELP}>
            {data.sections.map((section, index) => (
              <div className="form-repeater-item" key={index}>
                <div className="form-repeater-header">
                  <strong>Sección {index + 1}</strong>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(index, -1)}
                      disabled={index === 0}
                      aria-label="Subir sección"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(index, 1)}
                      disabled={index === data.sections.length - 1}
                      aria-label="Bajar sección"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        updateData(
                          'sections',
                          data.sections.filter((_, i) => i !== index),
                        )
                      }
                      aria-label="Eliminar sección"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <FormField label="Subtítulo (opcional)" htmlFor={`ca-sec-heading-${index}`}>
                  <input
                    id={`ca-sec-heading-${index}`}
                    value={section.heading}
                    onChange={(event) => updateSection(index, 'heading', event.target.value)}
                  />
                </FormField>
                <FormField label="Texto (Markdown)" htmlFor={`ca-sec-body-${index}`}>
                  <textarea
                    id={`ca-sec-body-${index}`}
                    rows={4}
                    value={section.body}
                    onChange={(event) => updateSection(index, 'body', event.target.value)}
                  />
                </FormField>
              </div>
            ))}
            <div className="form-actions course-article-section-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  updateData('sections', [...data.sections, { heading: '', body: '' }])
                }
              >
                <Plus size={14} /> Añadir sección
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={restoreTemplate}>
                <RotateCcw size={14} /> Restaurar plantilla
              </button>
            </div>
          </Section>

          <Section
            title="Publicación"
            description="Título, slug y resumen se generan solos hasta que los edites."
          >
            <FormField label="Título" htmlFor="ca-title" error={fieldError('ca-title')}>
              <input
                id="ca-title"
                aria-invalid={Boolean(fieldError('ca-title'))}
                value={title}
                onChange={(event) =>
                  setMeta((prev) => ({ ...prev, title: event.target.value, titleTouched: true }))
                }
              />
            </FormField>
            <div className="form-grid">
              <FormField
                label="Slug"
                htmlFor="ca-slug"
                hint={`/blog/${slug || '…'}`}
                error={fieldError('ca-slug')}
              >
                <input
                  id="ca-slug"
                  aria-invalid={Boolean(fieldError('ca-slug'))}
                  value={slug}
                  onChange={(event) =>
                    setMeta((prev) => ({ ...prev, slug: event.target.value, slugTouched: true }))
                  }
                />
              </FormField>
              <FormField label="Categoría del blog" htmlFor="ca-category">
                <select
                  id="ca-category"
                  value={meta.categoryId ?? ''}
                  onChange={(event) =>
                    setMeta((prev) => ({ ...prev, categoryId: event.target.value || null }))
                  }
                >
                  <option value="">Sin categoría</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <FormField
              label="Resumen"
              htmlFor="ca-excerpt"
              hint="Se muestra en el listado del blog (no dentro del artículo)."
            >
              <textarea
                id="ca-excerpt"
                rows={2}
                value={excerpt}
                onChange={(event) =>
                  setMeta((prev) => ({
                    ...prev,
                    excerpt: event.target.value,
                    excerptTouched: true,
                  }))
                }
              />
            </FormField>
            <div className="form-grid">
              <FormField
                label="Imagen destacada (URL)"
                htmlFor="ca-image"
                hint="Por defecto, la imagen del curso."
              >
                <input
                  id="ca-image"
                  type="url"
                  value={meta.imageUrl}
                  onChange={(event) =>
                    setMeta((prev) => ({ ...prev, imageUrl: event.target.value }))
                  }
                />
              </FormField>
              <FormField label="Estado" htmlFor="ca-status">
                <select
                  id="ca-status"
                  value={meta.status}
                  onChange={(event) =>
                    setMeta((prev) => ({ ...prev, status: event.target.value as RecordStatus }))
                  }
                >
                  <option value="draft">Borrador</option>
                  <option value="published">Publicado</option>
                  <option value="archived">Archivado</option>
                </select>
              </FormField>
            </div>
          </Section>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />{' '}
              {saving ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear artículo'}
            </button>
            <button type="button" className="btn btn-preview" onClick={() => setShowPreview(true)}>
              <Eye size={16} /> Vista previa
            </button>
            <Link to="/panel/articulos-cursos" className="btn btn-ghost">
              Cancelar
            </Link>
          </div>
        </form>
      </div>

      {showPreview && (
        <div
          className="course-article-preview"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa del artículo"
        >
          <div className="course-article-preview__bar">
            <span>Vista previa · así se verá en el blog</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPreview(false)}
              autoFocus
            >
              <X size={14} /> Cerrar
            </button>
          </div>
          <article className="blog-article blog-article--course course-article-preview__page">
            <CourseArticleHero
              title={title}
              image={meta.imageUrl || null}
              publishedAt={meta.publishedAt ?? new Date().toISOString()}
            />
            <div className="blog-article-main">
              <CourseArticleFacts data={data} />
              <Markdown content={markdown} className="blog-article-content" />
              <ArticleClosing withPhones />
            </div>
          </article>
        </div>
      )}
      {dialog}
    </div>
  )
}
