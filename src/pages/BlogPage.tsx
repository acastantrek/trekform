import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarDays, Search } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Markdown } from '../components/common/Markdown'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { ArticleClosing } from '../components/blog/ArticleClosing'
import { RelatedPosts } from '../components/blog/RelatedPosts'
import { CourseArticleBody } from '../components/blog/CourseArticleBody'
import { CourseArticleHero } from '../components/blog/CourseArticleHero'
import { articleH1 } from '../lib/courseArticleTemplate'
import { getBlogPost, getBlogPosts, type BlogPost } from '../services/blog'
import { TrekformLoader } from '../components/common/TrekformLoader'

const pageSize = 8
const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

function formatDate(value: string) {
  return dateFormatter.format(new Date(value)).replace('.', '')
}

function accentedTitle(text: string) {
  const words = text.split(' ')
  const splitAt = Math.max(1, Math.ceil(words.length / 2))
  return (
    <>
      {words.slice(0, splitAt).join(' ')} <span>{words.slice(splitAt).join(' ')}</span>
    </>
  )
}

export function BlogPage() {
  useScrollReveal()

  const [posts, setPosts] = useState<BlogPost[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getBlogPosts()
      .then(setPosts)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Error inesperado.'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es')
    return posts.filter(
      (post) => !term || `${post.title} ${post.excerpt}`.toLocaleLowerCase('es').includes(term),
    )
  }, [posts, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visiblePosts = filtered.slice((page - 1) * pageSize, page * pageSize)

  const pageWindowSize = Math.min(5, totalPages)
  const pageWindowStart = Math.min(
    Math.max(1, page - Math.floor(pageWindowSize / 2)),
    totalPages - pageWindowSize + 1,
  )
  const pageWindow = Array.from({ length: pageWindowSize }, (_, index) => pageWindowStart + index)

  const goToPage = (value: number) => {
    setPage(value)
    requestAnimationFrame(() => {
      document
        .getElementById('blog-results')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <div className="blog-page">
      <section className="blog-hero">
        <div
          className="blog-hero-bg"
          aria-hidden="true"
          style={{
            backgroundImage: "url('/imagenes/headerblog2.jpg')",
          }}
        />
        <div className="blog-hero-inner" data-reveal>
          <a href="/blog" className="blog-hero-title-link">
            <h1 data-reveal data-reveal-delay="0.06">
              El Blog de <span>trekform</span>
            </h1>
          </a>
          <p data-reveal data-reveal-delay="0.1">
            Consejos prácticos, actualidad del sector y buenas prácticas de prevención y maquinaria
            industrial.
          </p>
        </div>
      </section>

      <section className="blog-content" id="blog-results" aria-labelledby="blog-title">
        <label className="blog-search" data-reveal>
          <span className="sr-only">Buscar artículos</span>
          <input
            type="search"
            placeholder="introduce la busqueda aqui..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
          <Search size={20} />
        </label>

        {loading ? (
          <div className="blog-loading" aria-label="Cargando artículos">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : error ? (
          <div className="blog-empty">
            <h3>No hemos podido cargar el blog.</h3>
            <p>{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="blog-empty">
            <Search size={34} />
            <h3>No hay artículos con estos filtros.</h3>
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setPage(1)
              }}
            >
              Mostrar todos
            </button>
          </div>
        ) : (
          <>
            <div className="blog-grid">
              {visiblePosts.map((post, index) => (
                <BlogCard post={post} index={index} key={post.id} />
              ))}
            </div>
            <div className="blog-pagination">
              <span>
                {(page - 1) * pageSize + 1} a {Math.min(page * pageSize, filtered.length)} de{' '}
                {filtered.length}
              </span>
              <div>
                {pageWindow.map((item) => (
                  <button
                    type="button"
                    className={page === item ? 'active' : ''}
                    onClick={() => goToPage(item)}
                    key={item}
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  Siguiente <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function BlogCard({ post, index }: { post: BlogPost; index: number }) {
  return (
    <article
      className="blog-card"
      data-reveal
      style={{ '--reveal-delay': `${0.04 + index * 0.04}s` } as CSSProperties}
    >
      <Link className="blog-card-image" to={`/blog/${post.slug}`}>
        <img src={post.image} alt="" />
        <span className="blog-card-read" aria-hidden="true">
          Leer artículo <ArrowRight size={15} />
        </span>
      </Link>
      <div className="blog-meta">
        <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
      </div>
      <h3>
        <Link to={`/blog/${post.slug}`}>{post.title}</Link>
      </h3>
    </article>
  )
}

export function BlogPostPage() {
  const { slug = '' } = useParams()
  const [post, setPost] = useState<BlogPost | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getBlogPost(slug)
      .then(setPost)
      .catch(() => setPost(null))
      .finally(() => setLoading(false))
  }, [slug])

  // Course articles carry the keywords chosen in the panel: expose them as <meta name="keywords">
  // while the article is open.
  const keywords = post?.courseArticle?.seoKeywords.join(', ') ?? ''
  useEffect(() => {
    if (!keywords) return
    const meta = document.createElement('meta')
    meta.name = 'keywords'
    meta.content = keywords
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [keywords])

  if (loading) {
    return (
      <div className="blog-article-loading">
        <TrekformLoader label="Cargando artículo…" />
      </div>
    )
  }
  if (!post) {
    return (
      <section className="blog-article-missing">
        <span>404</span>
        <h1>
          Este artículo <span>no está disponible.</span>
        </h1>
        <Link to="/blog">Volver al blog</Link>
      </section>
    )
  }

  return (
    <article className={`blog-article${post.isCourseArticle ? ' blog-article--course' : ''}`}>
      {post.isCourseArticle ? (
        <CourseArticleHero
          title={articleH1(post.courseArticle, post.title)}
          image={post.image}
          publishedAt={post.publishedAt}
        />
      ) : (
        <>
          <header>
            <Link to="/blog" className="blog-back">
              <ArrowLeft size={17} /> Volver al blog
            </Link>
            <div className="blog-meta">
              <span>{post.category}</span>
              <time dateTime={post.publishedAt}>
                <CalendarDays size={15} /> {formatDate(post.publishedAt)}
              </time>
            </div>
            <h1>{accentedTitle(post.title)}</h1>
            <p>{post.excerpt}</p>
          </header>
          <img className="blog-article-cover" src={post.image} alt="" />
        </>
      )}
      <div className="blog-article-body">
        <div className="blog-article-main">
          {post.courseArticle ? (
            <CourseArticleBody data={post.courseArticle} />
          ) : (
            <Markdown content={post.content} className="blog-article-content" />
          )}
          {/* Course articles already end with their own enrolment buttons. */}
          {!post.isCourseArticle && (
            <aside className="blog-article-cta">
              <span className="blog-article-cta__icon" aria-hidden="true">
                <CalendarCheck size={30} strokeWidth={1.8} />
              </span>
              <div className="blog-article-cta__text">
                <span>¿Quieres formarte?</span>
                <h2>
                  Consulta las próximas <em>convocatorias.</em>
                </h2>
                <p>Elige ciudad y fecha, y reserva tu plaza online en unos minutos.</p>
              </div>
              <Link to="/inscripciones" className="blog-article-cta__button">
                Ver inscripciones <ArrowRight size={18} />
              </Link>
            </aside>
          )}
          <ArticleClosing />
          <RelatedPosts post={post} />
        </div>
      </div>
    </article>
  )
}
