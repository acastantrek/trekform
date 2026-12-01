import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArticleClosing } from '../../../components/blog/ArticleClosing'
import { CourseArticleBody } from '../../../components/blog/CourseArticleBody'
import { CourseArticleHero } from '../../../components/blog/CourseArticleHero'
import { FormField } from '../../components/FormField'
import { ImageDropzone } from '../../components/ImageDropzone'
import { SearchableSelect } from '../../components/SearchableSelect'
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

type TabId = 'curso' | 'datos' | 'secciones' | 'publicacion'

/** Tabs of the form, in order. Each shows one Section. */
const TABS: { id: TabId; label: string }[] = [
  { id: 'curso', label: 'Curso y provincia' },
  { id: 'datos', label: 'Datos clave' },
  { id: 'secciones', label: 'Secciones' },
  { id: 'publicacion', label: 'Publicación' },
]

/** The tab that holds each required field, to open it when saving finds the field empty. */
const FIELD_TAB: Record<string, TabId> = {
  'ca-course': 'curso',
  'ca-province': 'curso',
  'ca-title': 'publicacion',
  'ca-slug': 'publicacion',
}

/** One part of the form, shown when its tab is active. The tab itself is the title. */
function Section({
  tab,
  activeTab,
  children,
}: {
  tab: TabId
  activeTab: TabId
  children: ReactNode
}) {
  return (
    <fieldset
      className="form-section"
      id={`ca-panel-${tab}`}
      role="tabpanel"
      aria-labelledby={`ca-tab-${tab}`}
      hidden={tab !== activeTab}
    >
      <div className="form-section-body">{children}</div>
    </fieldset>
  )
}

export function CourseArticleFormPage() {
  const { id } = useParams<{ id?: string }>()
  const isEditing = Boolean(id)
  const [activeTab, setActiveTab] = useState<TabId>('curso')
  const [activeSection, setActiveSection] = useState(0)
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
    // The moved section stays the one being edited.
    setActiveSection((current) =>
      current === index ? Math.min(Math.max(index + offset, 0), data.sections.length - 1) : current,
    )
  }

  function addSection() {
    updateData('sections', [...data.sections, { heading: '', body: '' }])
    setActiveSection(data.sections.length)
  }

  function removeSection(index: number) {
    updateData(
      'sections',
      data.sections.filter((_, i) => i !== index),
    )
    setActiveSection((current) => Math.max(0, current >= index ? current - 1 : current))
  }

  async function restoreTemplate() {
    if (
      !(await confirm(
        '¿Restaurar los textos de la plantilla? Perderás los cambios en las secciones.',
      ))
    )
      return
    updateData('sections', defaultSections())
    setActiveSection(0)
  }

  // Required fields in the order they appear on the page, keyed by their input id.
  const missingFields: Record<string, string> = {}
  if (!data.courseId) missingFields['ca-course'] = 'Elige el curso del artículo.'
  if (!data.city.trim()) missingFields['ca-province'] = 'Elige o escribe la provincia del artículo.'
  if (!title.trim()) missingFields['ca-title'] = 'Escribe el título del artículo.'
  if (!slug.trim()) missingFields['ca-slug'] = 'Escribe el slug (la dirección del artículo).'
  // Errors only show after a first attempt to save, and clear as each field gets filled in.
  const fieldError = (id: string) => (triedSubmit ? (missingFields[id] ?? null) : null)

  // Section being edited in the Secciones tab (kept in range when sections are removed).
  const shownSection = Math.min(activeSection, Math.max(data.sections.length - 1, 0))
  const currentSection = data.sections[shownSection]

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setTriedSubmit(true)
    const [firstMissing] = Object.keys(missingFields)
    if (firstMissing) {
      setActiveTab(FIELD_TAB[firstMissing] ?? 'curso')
      // Wait for the tab to show before scrolling to the field.
      window.setTimeout(() => {
        const field = document.getElementById(firstMissing)
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        field?.focus({ preventScroll: true })
      }, 0)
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
        <div className="ca-title-bar">
          <Link
            to="/panel/articulos-cursos"
            className="ca-back"
            aria-label="Volver a la lista de artículos de cursos"
            title="Volver a artículos de cursos"
          >
            <ArrowLeft size={20} strokeWidth={2.4} />
          </Link>
          <div>
            <Link to="/panel/articulos-cursos" className="ca-breadcrumb">
              Artículos de cursos
            </Link>
            <h1>{isEditing ? 'Editar artículo de curso' : 'Nuevo artículo de curso'}</h1>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="course-article-layout">
        <form className="form form-wide form-sectioned" onSubmit={handleSubmit} noValidate>
          <div className="course-article-tabs" role="tablist" aria-label="Partes del artículo">
            {TABS.map(({ id: tabId, label }, index) => {
              const hasError =
                triedSubmit &&
                Object.keys(missingFields).some((field) => FIELD_TAB[field] === tabId)
              return (
                <button
                  key={tabId}
                  id={`ca-tab-${tabId}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabId}
                  aria-controls={`ca-panel-${tabId}`}
                  className={`course-article-tab${activeTab === tabId ? ' is-active' : ''}${hasError ? ' has-error' : ''}`}
                  onClick={() => setActiveTab(tabId)}
                >
                  <span className="course-article-tab__number">{index + 1}</span>
                  {label}
                  {hasError && (
                    <span className="course-article-tab__dot" aria-label="Faltan datos" />
                  )}
                </button>
              )
            })}
          </div>

          <Section tab="curso" activeTab={activeTab}>
            <div className="form-grid">
              <FormField label="Curso" htmlFor="ca-course" error={fieldError('ca-course')}>
                <SearchableSelect
                  id="ca-course"
                  invalid={Boolean(fieldError('ca-course'))}
                  value={data.courseId}
                  onChange={selectCourse}
                  placeholder="Elige un curso…"
                  emptyText="Ningún curso coincide con la búsqueda"
                  options={courses.map((course) => ({
                    value: course.id,
                    label: course.title,
                    hint: course.categoryName,
                  }))}
                />
              </FormField>
              <FormField
                label="Provincia ({provincia})"
                htmlFor="ca-province"
                error={fieldError('ca-province')}
              >
                <SearchableSelect
                  id="ca-province"
                  invalid={Boolean(fieldError('ca-province'))}
                  value={data.city}
                  onChange={(value) => updateData('city', value)}
                  placeholder="Elige o escribe una provincia…"
                  allowCustom
                  options={spanishProvinces.map((province) => ({
                    value: province,
                    label: province,
                  }))}
                />
              </FormField>
            </div>
            <div className="form-grid">
              <FormField label="Tema ({tema})" htmlFor="ca-topic">
                <input
                  id="ca-topic"
                  value={data.topic}
                  placeholder="carretillas elevadoras"
                  onChange={(event) => updateData('topic', event.target.value)}
                />
              </FormField>
              <FormField label="Municipios cercanos ({municipios})" htmlFor="ca-towns">
                <input
                  id="ca-towns"
                  value={data.towns}
                  placeholder="Utebo, Cuarte de Huerva, Zuera"
                  onChange={(event) => updateData('towns', event.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Vídeo de YouTube ({video})" htmlFor="ca-video">
              <input
                id="ca-video"
                type="url"
                value={data.videoUrl}
                placeholder="https://www.youtube.com/watch?v=…"
                onChange={(event) => updateData('videoUrl', event.target.value)}
              />
            </FormField>
          </Section>

          <Section tab="datos" activeTab={activeTab}>
            {/* One compact row per fact: label, value and the order/delete buttons. */}
            <div className="ca-facts" role="list">
              <div className="ca-facts__head" aria-hidden="true">
                <span />
                <span>Etiqueta</span>
                <span>Valor</span>
                <span />
              </div>
              {data.facts.map((fact, index) => (
                <div className="ca-facts__row" role="listitem" key={index}>
                  <span className="ca-facts__index">{index + 1}</span>
                  <input
                    id={`ca-fact-label-${index}`}
                    aria-label={`Etiqueta del dato ${index + 1}`}
                    value={fact.label}
                    placeholder="Etiqueta"
                    onChange={(event) => updateFact(index, 'label', event.target.value)}
                  />
                  <textarea
                    id={`ca-fact-value-${index}`}
                    aria-label={`Valor del dato ${index + 1}`}
                    rows={2}
                    value={fact.value}
                    placeholder={
                      fact.label === 'Tipo' ? 'Frontal, transpaleta, retráctil y apilador' : 'Valor'
                    }
                    onChange={(event) => updateFact(index, 'value', event.target.value)}
                  />
                  <div className="ca-facts__actions">
                    <button
                      type="button"
                      className="ca-facts__btn"
                      onClick={() => moveFact(index, -1)}
                      disabled={index === 0}
                      aria-label="Mover dato antes"
                      title="Subir"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="ca-facts__btn"
                      onClick={() => moveFact(index, 1)}
                      disabled={index === data.facts.length - 1}
                      aria-label="Mover dato después"
                      title="Bajar"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="ca-facts__btn ca-facts__btn--danger"
                      onClick={() =>
                        updateData(
                          'facts',
                          data.facts.filter((_, i) => i !== index),
                        )
                      }
                      aria-label="Eliminar dato"
                      title="Eliminar"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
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

          <Section tab="secciones" activeTab={activeTab}>
            {/* Section navbar: one tab per section, plus "Añadir sección". Only the selected
                section's editor shows below. */}
            <div className="ca-sections-nav" role="tablist" aria-label="Secciones del artículo">
              {data.sections.map((section, index) => (
                <button
                  key={index}
                  type="button"
                  role="tab"
                  aria-selected={index === shownSection}
                  className={`ca-sections-nav__tab${index === shownSection ? ' is-active' : ''}`}
                  title={section.heading || `Sección ${index + 1}`}
                  onClick={() => setActiveSection(index)}
                >
                  <span className="ca-sections-nav__number">{index + 1}</span>
                  <span className="ca-sections-nav__label">
                    {section.heading.trim() || `Sección ${index + 1}`}
                  </span>
                </button>
              ))}
              <button type="button" className="ca-sections-nav__add" onClick={addSection}>
                <Plus size={14} /> Añadir sección
              </button>
            </div>

            {currentSection ? (
              <div className="ca-section-editor" role="tabpanel">
                <div className="form-repeater-header">
                  <strong>Sección {shownSection + 1}</strong>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(shownSection, -1)}
                      disabled={shownSection === 0}
                      aria-label="Mover sección antes"
                      title="Mover antes"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(shownSection, 1)}
                      disabled={shownSection === data.sections.length - 1}
                      aria-label="Mover sección después"
                      title="Mover después"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => removeSection(shownSection)}
                      aria-label="Eliminar sección"
                      title="Eliminar sección"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <FormField label="Subtítulo (opcional)" htmlFor={`ca-sec-heading-${shownSection}`}>
                  <input
                    id={`ca-sec-heading-${shownSection}`}
                    value={currentSection.heading}
                    onChange={(event) => updateSection(shownSection, 'heading', event.target.value)}
                  />
                </FormField>
                <FormField label="Texto (Markdown)" htmlFor={`ca-sec-body-${shownSection}`}>
                  <textarea
                    id={`ca-sec-body-${shownSection}`}
                    rows={10}
                    value={currentSection.body}
                    onChange={(event) => updateSection(shownSection, 'body', event.target.value)}
                  />
                </FormField>
              </div>
            ) : (
              <p className="ca-sections-empty">
                No hay secciones. Pulsa <strong>Añadir sección</strong> o restaura la plantilla.
              </p>
            )}

            <div className="form-actions course-article-section-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={restoreTemplate}>
                <RotateCcw size={14} /> Restaurar plantilla
              </button>
            </div>
          </Section>

          <Section tab="publicacion" activeTab={activeTab}>
            {/* Compact 4-column grid: Título + Estado / Slug + Categoría / Resumen + Imagen. */}
            <div className="ca-publish">
              <div className="ca-publish__wide">
                <FormField label="Título" htmlFor="ca-title" error={fieldError('ca-title')}>
                  <input
                    id="ca-title"
                    aria-invalid={Boolean(fieldError('ca-title'))}
                    value={title}
                    onChange={(event) =>
                      setMeta((prev) => ({
                        ...prev,
                        title: event.target.value,
                        titleTouched: true,
                      }))
                    }
                  />
                </FormField>
              </div>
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
              <div className="ca-publish__half">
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
              </div>
              <div className="ca-publish__half">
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
              <div className="ca-publish__half">
                <FormField label="Resumen" htmlFor="ca-excerpt">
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
              </div>
              <div className="ca-publish__half">
                <FormField label="Imagen destacada" htmlFor="ca-image">
                  <ImageDropzone
                    id="ca-image"
                    folder="blog"
                    value={meta.imageUrl}
                    onChange={(url) => setMeta((prev) => ({ ...prev, imageUrl: url }))}
                  />
                </FormField>
              </div>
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
              <CourseArticleBody data={data} />
              <ArticleClosing withPhones />
            </div>
          </article>
        </div>
      )}
      {dialog}
    </div>
  )
}
