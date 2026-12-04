import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  CircleCheck,
  ExternalLink,
  Eye,
  FileText,
  PencilLine,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArticleClosing } from '../../../components/blog/ArticleClosing'
import { CourseArticleBody } from '../../../components/blog/CourseArticleBody'
import { CourseArticleHero } from '../../../components/blog/CourseArticleHero'
import { FormField } from '../../components/FormField'
import { ImageDropzone } from '../../components/ImageDropzone'
import { SearchableSelect } from '../../components/SearchableSelect'
import { autoKeywords, resolveKeywords } from '../../../lib/articleKeywords'
import { ArticleKeywords } from './ArticleKeywords'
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
  articleBodyText,
  articleH1,
  buildArticleMarkdown,
  defaultExcerpt,
  defaultFacts,
  LOCATION_FACT,
  defaultSections,
  defaultTitle,
  emptyArticleData,
  makeSection,
  topicFromCourse,
  type CourseArticleData,
  type SectionBlock,
} from '../../../lib/courseArticleTemplate'
import { AddBlockButtons, SectionBlocksEditor } from './SectionBlocksEditor'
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
  // New articles start as drafts; "Publicar" is the explicit step that puts them live.
  status: 'draft',
  publishedAt: null,
  titleTouched: false,
  slugTouched: false,
  excerptTouched: false,
}

type TabId = 'curso' | 'datos' | 'secciones' | 'publicacion' | 'seo'

type SaveAction = 'save' | 'publish' | 'unpublish'

/** A confirmation toast; `key` restarts it when the same message shows twice in a row. */
interface Notice {
  text: string
  key: number
}

/** Tabs of the form, in order. Each shows one Section. */
const TABS: { id: TabId; label: string }[] = [
  { id: 'curso', label: 'Curso y provincia' },
  { id: 'datos', label: 'Datos clave' },
  { id: 'secciones', label: 'Secciones' },
  { id: 'seo', label: 'SEO' },
  { id: 'publicacion', label: 'Publicación' },
]

/** The tab that holds each required field, to open it when saving finds the field empty. */
const FIELD_TAB: Record<string, TabId> = {
  'ca-course': 'curso',
  'ca-province': 'curso',
  'ca-title': 'publicacion',
  'ca-slug': 'seo',
}

/** One part of the form, shown when its tab is active. The tab itself is the title. */
/** ISO timestamp → "yyyy-mm-dd" in local time, for a date input. */
function toDateInput(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * A picked day → ISO timestamp on that day at the current time of day, so an article re-dated to
 * today goes above everything published earlier today.
 */
function fromDateInput(value: string) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date()
  date.setFullYear(year, month - 1, day)
  return date.toISOString()
}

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
  const location = useLocation()
  const { session } = useAuth()
  const { confirm, dialog } = useConfirm()

  const [courses, setCourses] = useState<Course[]>([])
  const [categories, setCategories] = useState<BlogCategory[]>([])
  const [meta, setMeta] = useState<MetaState>(emptyMeta)
  const [data, setData] = useState<CourseArticleData>(emptyArticleData)
  const [loading, setLoading] = useState(true)
  // Which save is running, to label its button ("Publicando…", "Guardando…").
  const [saving, setSaving] = useState<SaveAction | null>(null)
  const [statusMenuOpen, setStatusMenuOpen] = useState(false)
  const statusMenuRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  // A brand-new article's first save moves to its edit page; the confirmation travels along in
  // the navigation state in case the page remounts.
  const [notice, setNotice] = useState<Notice | null>(() => {
    const text = (location.state as { notice?: string } | null)?.notice
    return text ? { text, key: Date.now() } : null
  })
  const [showPreview, setShowPreview] = useState(false)
  const [triedSubmit, setTriedSubmit] = useState(false)

  // The confirmation toast hides itself after 3 seconds (a new one restarts the count).
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  // The "Publicado" menu closes on a click outside it or on Escape.
  useEffect(() => {
    if (!statusMenuOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!statusMenuRef.current?.contains(event.target as Node)) setStatusMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStatusMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [statusMenuOpen])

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

  // Keywords: automatic ones follow the chosen course and province; see lib/articleKeywords.
  const selectedCourse = courses.find((course) => course.id === data.courseId) ?? null
  const keywordsAuto = autoKeywords(selectedCourse, data.city)
  const seoKeywords = resolveKeywords(keywordsAuto, data.keywords, data.hiddenKeywords)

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
      facts: isEditing ? prev.facts : defaultFacts(course, prev.city),
    }))
    // A new article always takes the image of the course just picked (none if it has none);
    // when editing, the course image only fills an empty field.
    if (!isEditing) setMeta((prev) => ({ ...prev, imageUrl: course?.imageUrl ?? '' }))
    else if (course?.imageUrl)
      setMeta((prev) => (prev.imageUrl ? prev : { ...prev, imageUrl: course.imageUrl ?? '' }))
  }

  // Picking a province also fills the "Ubicación" fact, unless it was edited by hand (a value
  // still equal to the previous province, empty, or the old {provincia} placeholder counts as
  // automatic and is replaced).
  function selectProvince(city: string) {
    setData((prev) => ({
      ...prev,
      city,
      facts: prev.facts.map((fact) =>
        fact.label === LOCATION_FACT &&
        ['', prev.city, '{provincia}', '{ciudad}'].includes(fact.value.trim())
          ? { ...fact, value: city }
          : fact,
      ),
    }))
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

  function updateSection(index: number, change: { heading?: string; blocks?: SectionBlock[] }) {
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((section, i) =>
        i === index
          ? makeSection(change.heading ?? section.heading, change.blocks ?? section.blocks)
          : section,
      ),
    }))
  }

  // Adds a block at the end of a section and brings it into view.
  function appendBlock(index: number, block: SectionBlock) {
    updateSection(index, { blocks: [...data.sections[index].blocks, block] })
    window.setTimeout(() => {
      const blocks = document.querySelectorAll('.ca-section-editor .ca-block')
      blocks[blocks.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 0)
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
    updateData('sections', [...data.sections, makeSection('', [])])
    setActiveSection(data.sections.length)
  }

  async function removeSection(index: number) {
    const ok = await confirm({
      title: 'Eliminar sección',
      message: `¿Seguro que quieres eliminar la sección ${index + 1} con todo su contenido? Se quitará del artículo al guardar.`,
      confirmLabel: 'Eliminar sección',
    })
    if (!ok) return
    updateData(
      'sections',
      data.sections.filter((_, i) => i !== index),
    )
    setActiveSection((current) => Math.max(0, current >= index ? current - 1 : current))
  }

  async function loadTemplate() {
    // Only ask when there is something to lose.
    if (
      data.sections.length > 0 &&
      !(await confirm({
        title: '',
        message: '¿Cargar los textos de la plantilla? Se sustituirán las secciones actuales.',
        confirmLabel: 'Cargar',
      }))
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

  const isPublished = meta.status === 'published'

  // Enter in a field (form submit) saves without changing the status.
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void save('save')
  }

  async function unpublish() {
    setStatusMenuOpen(false)
    const ok = await confirm({
      title: '',
      message: 'El artículo dejará de verse en la web. ¿Pasarlo a borrador?',
      confirmLabel: 'Pasar a borrador',
    })
    if (ok) await save('unpublish')
  }

  /**
   * One save for every button: "save" keeps the current status (Guardar borrador / Guardar
   * cambios), "publish" puts it live, "unpublish" turns it back into a draft. The publication
   * date is set the first time it goes live and kept afterwards.
   */
  async function save(action: SaveAction) {
    setError(null)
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
    const status: RecordStatus =
      action === 'publish' ? 'published' : action === 'unpublish' ? 'draft' : meta.status
    const publishedAt =
      status === 'published' && !meta.publishedAt ? new Date().toISOString() : meta.publishedAt
    const message =
      action === 'publish'
        ? 'Artículo publicado.'
        : action === 'unpublish'
          ? 'Artículo pasado a borrador.'
          : status === 'published'
            ? 'Cambios guardados.'
            : 'Borrador guardado.'
    const input = {
      categoryId: meta.categoryId,
      title,
      slug,
      excerpt,
      imageUrl: meta.imageUrl,
      status,
      publishedAt,
      content: buildArticleMarkdown(data, { withFacts: true }),
      // The final keyword list is stored for the public page's <meta name="keywords">.
      data: { ...data, seoKeywords },
    }
    setSaving(action)
    try {
      if (id) {
        await updateCourseArticle(id, input)
        setMeta((prev) => ({
          ...prev,
          status,
          publishedAt,
          title,
          slug,
          excerpt,
          titleTouched: true,
          slugTouched: true,
          excerptTouched: true,
        }))
        setNotice({ text: message, key: Date.now() })
      } else {
        const newId = await createCourseArticle(input, session?.user.id ?? null)
        setNotice({ text: message, key: Date.now() })
        navigate(`/panel/articulos-cursos/${newId}`, { replace: true, state: { notice: message } })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el artículo.')
    } finally {
      setSaving(null)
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
          <h1>{isEditing ? 'Editar artículo de curso' : 'Nuevo artículo de curso'}</h1>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {/* Floating toast at the top: overlays the page (nothing moves) and leaves after 3 s. */}
      {notice && (
        <div key={notice.key} className="ca-toast" role="status" aria-live="polite">
          <span className="ca-toast__icon" aria-hidden="true">
            <Check size={16} strokeWidth={3} />
          </span>
          {notice.text}
        </div>
      )}

      <div className="course-article-layout">
        {/* Sticky bar: the form tabs and the save/publish buttons, always in view while
            scrolling. The save button submits the form below via its id. */}
        <div className="ca-toolbar">
          <div className="course-article-tabs" role="tablist" aria-label="Partes del artículo">
            {TABS.map(({ id: tabId, label }) => {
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
                  {label}
                  {hasError && (
                    <span className="course-article-tab__dot" aria-label="Faltan datos" />
                  )}
                </button>
              )
            })}
          </div>
          <div className="ca-header-actions">
            <button type="button" className="btn btn-preview" onClick={() => setShowPreview(true)}>
              <Eye size={16} /> Vista previa
            </button>
            <button
              type="submit"
              form="course-article-form"
              className="btn btn-secondary"
              disabled={saving !== null}
            >
              <Save size={16} />
              {saving === 'save'
                ? 'Guardando…'
                : isPublished
                  ? 'Guardar cambios'
                  : 'Guardar borrador'}
            </button>
          </div>
        </div>
        <form
          id="course-article-form"
          className="form form-wide form-sectioned"
          onSubmit={handleSubmit}
          noValidate
        >
          <Section tab="curso" activeTab={activeTab}>
            <div className="form-grid">
              <FormField label="Curso" htmlFor="ca-course" error={fieldError('ca-course')}>
                <SearchableSelect
                  id="ca-course"
                  fillViewport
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
              <FormField label="Provincia" htmlFor="ca-province" error={fieldError('ca-province')}>
                <SearchableSelect
                  id="ca-province"
                  fillViewport
                  invalid={Boolean(fieldError('ca-province'))}
                  value={data.city}
                  onChange={selectProvince}
                  placeholder="Elige o escribe una provincia…"
                  allowCustom
                  options={spanishProvinces.map((province) => ({
                    value: province,
                    label: province,
                  }))}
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
                    placeholder="Valor"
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
            <div className="ca-sections-nav">
              {/* Tabs wrap onto new lines here; "Añadir sección" stays put on the first line. */}
              <div
                className="ca-sections-nav__tabs"
                role="tablist"
                aria-label="Secciones del artículo"
              >
                {data.sections.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    role="tab"
                    aria-selected={index === shownSection}
                    className={`ca-sections-nav__tab${index === shownSection ? ' is-active' : ''}`}
                    onClick={() => setActiveSection(index)}
                  >
                    <span className="ca-sections-nav__number">{index + 1}</span>
                    {/* Always "Sección N", whatever the subtitle. */}
                    <span className="ca-sections-nav__label">Sección {index + 1}</span>
                  </button>
                ))}
              </div>
              <div className="ca-sections-nav__actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadTemplate}>
                  <RotateCcw size={14} /> Cargar plantilla
                </button>
                <button type="button" className="ca-sections-nav__add" onClick={addSection}>
                  <Plus size={14} /> Añadir sección
                </button>
              </div>
            </div>

            {currentSection ? (
              <div className="ca-section-editor" role="tabpanel">
                <div className="form-repeater-header ca-section-editor__head">
                  <AddBlockButtons onAdd={(block) => appendBlock(shownSection, block)} />
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => moveSection(shownSection, -1)}
                      disabled={shownSection === 0}
                      aria-label="Mover sección antes"
                      title="Mover antes"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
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
                <FormField
                  label="Título de la sección (H2)"
                  htmlFor={`ca-sec-heading-${shownSection}`}
                >
                  <input
                    id={`ca-sec-heading-${shownSection}`}
                    value={currentSection.heading}
                    onChange={(event) =>
                      updateSection(shownSection, { heading: event.target.value })
                    }
                  />
                </FormField>
                <SectionBlocksEditor
                  key={shownSection}
                  idPrefix={`ca-sec-${shownSection}`}
                  blocks={currentSection.blocks}
                  onChange={(blocks) => updateSection(shownSection, { blocks })}
                />
              </div>
            ) : (
              <p className="ca-sections-empty">
                Pulsa <strong>Añadir sección</strong> para crear la primera, o{' '}
                <strong>Cargar plantilla</strong> para partir de los textos de ejemplo.
              </p>
            )}
          </Section>

          <Section tab="seo" activeTab={activeTab}>
            {/* How the article shows up in Google and the fields that shape it. */}
            <div className="ca-publish">
              <div className="ca-publish__wide">
                <div className="ca-serp" aria-label="Vista previa en Google">
                  <span className="ca-serp__label">Así se verá en Google</span>
                  <span className="ca-serp__url">trekform.com › blog › {slug || '…'}</span>
                  <span className="ca-serp__title">{title || 'Título del artículo'}</span>
                  <span className="ca-serp__text">{excerpt || 'Resumen del artículo…'}</span>
                </div>
              </div>
              <div className="ca-publish__wide">
                <FormField
                  label="H1 (título principal de la página)"
                  htmlFor="ca-h1"
                  hint="El título grande que se ve arriba del artículo. Si lo dejas vacío, se usa el título del artículo."
                >
                  <input
                    id="ca-h1"
                    value={data.h1}
                    placeholder={title}
                    onChange={(event) => setData((prev) => ({ ...prev, h1: event.target.value }))}
                  />
                </FormField>
              </div>
              <div className="ca-publish__wide">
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
              <div className="ca-publish__wide">
                <FormField
                  label="Resumen (meta descripción)"
                  htmlFor="ca-excerpt"
                  hint={`${excerpt.trim().length} caracteres · ideal entre 120 y 160`}
                >
                  <textarea
                    id="ca-excerpt"
                    rows={3}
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
              <div className="ca-publish__wide">
                <FormField label="Palabras clave" htmlFor="ca-keywords">
                  <ArticleKeywords
                    id="ca-keywords"
                    auto={keywordsAuto}
                    manual={data.keywords}
                    hidden={data.hiddenKeywords}
                    onChange={({ manual, hidden }) =>
                      setData((prev) => ({ ...prev, keywords: manual, hiddenKeywords: hidden }))
                    }
                    texts={{ title, excerpt, body: articleBodyText(data) }}
                  />
                </FormField>
              </div>
            </div>
          </Section>

          <Section tab="publicacion" activeTab={activeTab}>
            {/* Compact 4-column grid: Título / Slug + Categoría / Resumen + Imagen. The status is set
                with the buttons at the top right. */}
            <div className="ca-publish">
              <div className="ca-publish__three">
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
              {/* The blog lists articles newest first by this date: moving it to today puts a
                  reused article back at the top. */}
              <div className="ca-publish__quarter">
                <FormField label="Fecha de publicación" htmlFor="ca-published-at">
                  <input
                    id="ca-published-at"
                    type="date"
                    value={toDateInput(meta.publishedAt)}
                    onChange={(event) => {
                      const { value } = event.target
                      // Same day as now: keep the stored time instead of moving it.
                      if (value === toDateInput(meta.publishedAt)) return
                      setMeta((prev) => ({ ...prev, publishedAt: fromDateInput(value) }))
                    }}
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
                <FormField label="Imagen destacada" htmlFor="ca-image">
                  <ImageDropzone
                    id="ca-image"
                    folder="blog"
                    value={meta.imageUrl}
                    onChange={(url) => setMeta((prev) => ({ ...prev, imageUrl: url }))}
                  />
                </FormField>
              </div>
              {/* Publish (or, once live, its status menu) closes this tab: the last step. */}
              <div className="ca-publish__wide ca-publish__status">
                <p className={`ca-status-note ca-status-note--${isPublished ? 'live' : 'draft'}`}>
                  {isPublished ? (
                    <CircleCheck size={20} aria-hidden="true" />
                  ) : (
                    <PencilLine size={20} aria-hidden="true" />
                  )}
                  {isPublished
                    ? 'El artículo está publicado en el blog.'
                    : 'Cuando esté listo, publícalo para que aparezca en el blog.'}
                </p>
                {isPublished ? (
                  // Live: the button shows the status and opens a small menu.
                  <div className="ca-status-menu" ref={statusMenuRef}>
                    <button
                      type="button"
                      className="btn ca-published-btn"
                      aria-haspopup="menu"
                      aria-expanded={statusMenuOpen}
                      disabled={saving !== null}
                      onClick={() => setStatusMenuOpen((open) => !open)}
                    >
                      <Check size={16} />
                      {saving === 'unpublish' ? 'Pasando a borrador…' : 'Publicado'}
                      <ChevronDown size={14} className="ca-published-btn__chevron" />
                    </button>
                    {statusMenuOpen && (
                      <div className="ca-status-menu__list" role="menu">
                        <a
                          role="menuitem"
                          href={`/blog/${slug}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => setStatusMenuOpen(false)}
                        >
                          <ExternalLink size={15} /> Ver en la web
                        </a>
                        <button role="menuitem" type="button" onClick={unpublish}>
                          <FileText size={15} /> Pasar a borrador
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn ca-publish-btn"
                    disabled={saving !== null}
                    onClick={() => void save('publish')}
                  >
                    <Send size={16} />
                    {saving === 'publish' ? 'Publicando…' : 'Publicar'}
                  </button>
                )}
              </div>
            </div>
          </Section>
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
              title={articleH1(data, title)}
              image={meta.imageUrl || null}
              publishedAt={meta.publishedAt ?? new Date().toISOString()}
            />
            {/* Same wrappers as the public article page (BlogPostPage), so the spacing matches. */}
            <div className="blog-article-body">
              <div className="blog-article-main">
                <CourseArticleBody data={data} />
                <ArticleClosing />
              </div>
            </div>
          </article>
        </div>
      )}
      {dialog}
    </div>
  )
}
