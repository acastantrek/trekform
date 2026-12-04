import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getBlogPosts, type BlogPost } from '../../services/blog'

const MAX_RELATED = 6

/**
 * How close another post is to the one being read: the same course (another province's article)
 * first, then the same category, then the same province; ties go to the most recent.
 */
function relatedness(post: BlogPost, other: BlogPost) {
  let score = 0
  const course = post.courseArticle
  const otherCourse = other.courseArticle
  if (course?.courseId && course.courseId === otherCourse?.courseId) score += 4
  if (post.category === other.category) score += 2
  if (course?.city && course.city === otherCourse?.city) score += 1
  return score
}

/** "Otras noticias relacionadas": a row of post cards with arrows, at the end of an article. */
export function RelatedPosts({ post }: { post: BlogPost }) {
  const [related, setRelated] = useState<BlogPost[]>([])
  const trackRef = useRef<HTMLDivElement>(null)
  const [canScroll, setCanScroll] = useState({ back: false, forward: false })

  useEffect(() => {
    let active = true
    getBlogPosts()
      .then((posts) => {
        if (!active) return
        const others = posts
          .filter((other) => other.id !== post.id && other.slug !== post.slug)
          .map((other, index) => ({ other, index, score: relatedness(post, other) }))
          // Posts come newest first, so the original index breaks ties by date.
          .sort((a, b) => b.score - a.score || a.index - b.index)
          .slice(0, MAX_RELATED)
          .map(({ other }) => other)
        setRelated(others)
      })
      .catch(() => active && setRelated([]))
    return () => {
      active = false
    }
  }, [post])

  // Arrows only when there is more to see that way.
  const updateArrows = () => {
    const track = trackRef.current
    if (!track) return
    setCanScroll({
      back: track.scrollLeft > 4,
      forward: track.scrollLeft + track.clientWidth < track.scrollWidth - 4,
    })
  }
  useEffect(() => {
    updateArrows()
    window.addEventListener('resize', updateArrows)
    return () => window.removeEventListener('resize', updateArrows)
  }, [related])

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    const card = track.querySelector<HTMLElement>('.related-posts__card')
    const step = card ? card.offsetWidth + 20 : track.clientWidth
    track.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  if (!related.length) return null

  return (
    <section className="related-posts" aria-labelledby="related-posts-title">
      <div className="related-posts__head">
        <h2 id="related-posts-title">Otras noticias relacionadas</h2>
      </div>
      <div className="related-posts__track" ref={trackRef} onScroll={updateArrows}>
        {related.map((other) => (
          <Link key={other.id} to={`/blog/${other.slug}`} className="related-posts__card">
            <span className="related-posts__image">
              <img src={other.image} alt="" loading="lazy" />
            </span>
            <span className="related-posts__body">
              <span className="related-posts__category">{other.category}</span>
              <strong>{other.title}</strong>
              <span className="related-posts__more">
                Leer artículo <ArrowRight size={15} />
              </span>
            </span>
          </Link>
        ))}
      </div>
      {/* Arrows under the cards, centred. */}
      {(canScroll.back || canScroll.forward) && (
        <div className="related-posts__arrows">
          <button
            type="button"
            aria-label="Anteriores"
            disabled={!canScroll.back}
            onClick={() => scrollBy(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Siguientes"
            disabled={!canScroll.forward}
            onClick={() => scrollBy(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </section>
  )
}
