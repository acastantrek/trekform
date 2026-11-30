import { useLayoutEffect, useRef } from 'react'

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

/** "26 NOV, 2026", like the date badge on the old trekform.com blog. */
function badgeDate(value: string) {
  const parts = dateFormatter.formatToParts(new Date(value))
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('day')} ${part('month').replace('.', '').toUpperCase()}, ${part('year')}`
}

/** The catalogue images (public/cursos, 1200×630) carry ~68px white bands top and bottom. */
function isLetterboxed(image: string) {
  return image.startsWith('/cursos/')
}

const TITLE_MAX_PX = 40
const TITLE_MIN_PX = 15

/**
 * Keeps the title on a single line: it starts at TITLE_MAX_PX and shrinks just enough to fit
 * the width (recomputed when the width changes). Below TITLE_MIN_PX it is cut with "…".
 */
function useSingleLineTitle(title: string) {
  const ref = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const fit = () => {
      element.style.fontSize = `${TITLE_MAX_PX}px`
      const available = element.clientWidth
      const needed = element.scrollWidth
      if (needed > available && available > 0) {
        const size = Math.max(TITLE_MIN_PX, Math.floor((TITLE_MAX_PX * available) / needed))
        element.style.fontSize = `${size}px`
      }
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    document.fonts?.ready.then(fit).catch(() => {})
    return () => observer.disconnect()
  }, [title])

  return ref
}

/**
 * Top of a course article, laid out like the old trekform.com blog: the featured image first,
 * with the date in a yellow badge on its top-left corner, and the title underneath it on one
 * line. Shared by the public article page and the panel's preview.
 */
export function CourseArticleHero({
  title,
  image,
  publishedAt,
}: {
  title: string
  image: string | null
  publishedAt: string | null
}) {
  const titleRef = useSingleLineTitle(title)

  return (
    <header className="blog-course-hero">
      {image && (
        <figure
          className={`blog-course-hero__media${isLetterboxed(image) ? ' blog-course-hero__media--letterboxed' : ''}`}
        >
          <img src={image} alt={title} />
          {publishedAt && (
            <time className="blog-course-hero__date" dateTime={publishedAt}>
              {badgeDate(publishedAt)}
            </time>
          )}
        </figure>
      )}
      <h1 ref={titleRef} title={title}>
        {title}
      </h1>
    </header>
  )
}
