import type { ReactNode } from 'react'
import { ArrowRight, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  fillPromoMarkdown,
  fillPromoText,
  promoHref,
  type CourseArticleData,
  type CtaBlock,
  type PromoBlock,
  type PromoButton,
} from '../../lib/courseArticleTemplate'
import { Markdown } from '../common/Markdown'

/**
 * Promotional elements of a course article (CTA buttons, banners), as set up in the panel's
 * section editor. A row of consecutive promos: half-width banners share it two by two.
 */
export function ArticlePromos({ blocks, data }: { blocks: PromoBlock[]; data: CourseArticleData }) {
  return (
    <div className="article-promos">
      {blocks.map((block) =>
        block.type === 'cta' ? (
          <PromoButtons
            key={block.id}
            buttons={block.buttons}
            data={data}
            className={`article-promo-cta article-promo-cta--${block.align}`}
            size={block.size}
          />
        ) : (
          <PromoBanner key={block.id} block={block} data={data} />
        ),
      )}
    </div>
  )
}

/**
 * The two CTAs at the top of a course article ("Ver ficha del curso", "¡Inscríbete ahora!") in a
 * light section of their own, with a short line beside them.
 */
export function ArticleCtaBar({ block, data }: { block: CtaBlock; data: CourseArticleData }) {
  return (
    <section className="article-cta-bar" aria-label="Inscripción al curso">
      <p className="article-cta-bar__text">
        <strong>¿Te interesa este curso?</strong>
        <span>Consulta el programa o reserva tu plaza en un par de minutos.</span>
      </p>
      <PromoButtons
        buttons={block.buttons}
        data={data}
        className="article-promo-cta article-cta-bar__buttons"
        size={block.size}
      />
    </section>
  )
}

function PromoBanner({
  block,
  data,
}: {
  block: Extract<PromoBlock, { type: 'banner' }>
  data: CourseArticleData
}) {
  const image = block.imageUrl.trim()
  return (
    <aside
      className={[
        'article-promo-banner',
        `article-promo-banner--${block.theme}`,
        `article-promo-banner--${block.width}`,
        image ? `article-promo-banner--image-${block.imagePosition}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {image && (
        <div className="article-promo-banner__media">
          <img src={image} alt="" loading="lazy" />
        </div>
      )}
      <div className="article-promo-banner__body">
        {block.badge.trim() && (
          <span className="article-promo-banner__badge">{fillPromoText(block.badge, data)}</span>
        )}
        {block.title.trim() && (
          <p className="article-promo-banner__title">{fillPromoText(block.title, data)}</p>
        )}
        {block.text.trim() && (
          <Markdown
            content={fillPromoMarkdown(block.text.trim(), data)}
            className="article-promo-banner__text"
          />
        )}
        <PromoButtons
          buttons={block.buttons}
          data={data}
          className="article-promo-cta article-promo-cta--left"
          size="md"
        />
      </div>
    </aside>
  )
}

function PromoButtons({
  buttons,
  data,
  className,
  size,
}: {
  buttons: PromoButton[]
  data: CourseArticleData
  className: string
  size: 'sm' | 'md' | 'lg'
}) {
  const shown = buttons.filter((button) => button.label.trim())
  if (!shown.length) return null
  return (
    <div className={className}>
      {shown.map((button, index) => (
        <PromoLink
          key={index}
          href={promoHref(button, data)}
          className={`article-promo-btn article-promo-btn--${button.style} article-promo-btn--${size}`}
        >
          {button.link === 'telefono' && <Phone size={16} aria-hidden="true" />}
          {fillPromoText(button.label, data)}
          {button.link !== 'telefono' && <ArrowRight size={16} aria-hidden="true" />}
        </PromoLink>
      ))}
    </div>
  )
}

function PromoLink({
  href,
  className,
  children,
}: {
  href: string
  className: string
  children: ReactNode
}) {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return (
      <Link to={href} className={className}>
        {children}
      </Link>
    )
  }
  const external = /^https?:\/\//i.test(href)
  return (
    <a
      href={href}
      className={className}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  )
}
