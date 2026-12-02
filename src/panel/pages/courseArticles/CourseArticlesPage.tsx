import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { DataTable } from '../../components/DataTable'
import { StatusBadge } from '../../components/StatusBadge'
import { useConfirm } from '../../hooks/useConfirm'
import {
  deleteCourseArticle,
  listCourseArticles,
  type CourseArticle,
} from '../../services/courseArticles'

/** '' shows every article. */
type StatusFilter = '' | 'published' | 'draft'

export function CourseArticlesPage() {
  const [articles, setArticles] = useState<CourseArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('')
  const { confirm, dialog } = useConfirm()

  async function reload() {
    try {
      setArticles(await listCourseArticles())
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error al cargar los artículos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    listCourseArticles()
      .then((data) => {
        setArticles(data)
        setError(null)
      })
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : 'Error al cargar los artículos.'),
      )
      .finally(() => setLoading(false))
  }, [])

  async function handleDelete(article: CourseArticle) {
    if (!(await confirm(`¿Eliminar "${article.title}"? Esta acción no se puede deshacer.`))) return
    try {
      await deleteCourseArticle(article.id)
      await reload()
    } catch (cause) {
      alert(cause instanceof Error ? cause.message : 'No se pudo eliminar el artículo.')
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return articles.filter(
      (article) =>
        (!statusFilter || article.status === statusFilter) &&
        (!term ||
          [article.title, article.data.city, article.data.courseTitle].some((text) =>
            text.toLowerCase().includes(term),
          )),
    )
  }, [articles, search, statusFilter])

  // How many articles each option would show, so the filter tells at a glance.
  const countByStatus = (status: StatusFilter) =>
    status ? articles.filter((article) => article.status === status).length : articles.length

  return (
    <div className="list-page">
      <div className="page-header">
        <div>
          <h1>Artículos de cursos</h1>
        </div>
        <Link to="/panel/articulos-cursos/nuevo" className="btn btn-primary">
          <Plus size={16} /> Nuevo artículo de curso
        </Link>
      </div>

      <div className="filters-bar">
        <select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
        >
          <option value="">Todos ({countByStatus('')})</option>
          <option value="published">Publicados ({countByStatus('published')})</option>
          <option value="draft">Borradores ({countByStatus('draft')})</option>
        </select>
        <input
          type="search"
          className="search-input"
          placeholder="Buscar por título, curso o provincia…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading ? (
        <p>Cargando…</p>
      ) : (
        <DataTable
          rows={filtered}
          rowKey={(row) => row.id}
          emptyMessage={
            search || statusFilter
              ? 'Ningún artículo coincide con los filtros.'
              : 'Todavía no hay artículos.'
          }
          columns={[
            { header: 'Título', render: (row) => row.title },
            { header: 'Curso', render: (row) => row.data.courseTitle || '—' },
            { header: 'Provincia', render: (row) => row.data.city || '—' },
            { header: 'Estado', render: (row) => <StatusBadge status={row.status} /> },
            {
              header: 'Publicado',
              render: (row) =>
                row.publishedAt ? new Date(row.publishedAt).toLocaleDateString('es-ES') : '—',
            },
            {
              header: 'Acciones',
              className: 'col-actions',
              render: (row) => (
                <div className="row-actions row-actions--inline">
                  <Link
                    to={`/panel/articulos-cursos/${row.id}`}
                    className="btn btn-secondary btn-sm row-icon-btn"
                    aria-label={`Editar "${row.title}"`}
                    title="Editar"
                  >
                    <Pencil size={15} />
                  </Link>
                  {/* Always present (disabled for drafts) so the buttons line up on every row. */}
                  {row.status === 'published' ? (
                    <a
                      href={`/blog/${row.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm row-icon-btn"
                      aria-label={`Ver "${row.title}" en el blog`}
                      title="Ver en el blog"
                    >
                      <ExternalLink size={15} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm row-icon-btn"
                      disabled
                      aria-label={`"${row.title}" no está publicado`}
                      title="Sin publicar: no se puede ver en el blog"
                    >
                      <ExternalLink size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger btn-sm row-icon-btn"
                    onClick={() => handleDelete(row)}
                    aria-label={`Eliminar "${row.title}"`}
                    title="Eliminar"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {dialog}
    </div>
  )
}
