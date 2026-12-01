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

export function CourseArticlesPage() {
  const [articles, setArticles] = useState<CourseArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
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
    if (!term) return articles
    return articles.filter((article) =>
      [article.title, article.data.city, article.data.courseTitle].some((text) =>
        text.toLowerCase().includes(term),
      ),
    )
  }, [articles, search])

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
            search ? 'Ningún artículo coincide con la búsqueda.' : 'Todavía no hay artículos.'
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
                  {row.status === 'published' && (
                    <a
                      href={`/blog/${row.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm row-icon-btn"
                      aria-label={`Ver "${row.title}" en el blog`}
                      title="Ver en el blog"
                    >
                      <ExternalLink size={15} />
                    </a>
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
