import { socialLinks } from '../../lib/socialLinks'

/**
 * The fixed end of every blog article: the social icons. Rendered by the page itself, never
 * stored in the article text, so it always comes last and can't be edited away.
 */
export function ArticleClosing() {
  return (
    <section className="blog-article-social" aria-label="Redes sociales de Trekform">
      <p>
        <strong>¿Te ha resultado útil?</strong> Síguenos para no perderte novedades, convocatorias y
        consejos de seguridad.
      </p>
      <div>
        {socialLinks.map(({ label, href, Icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Trekform en ${label}`}
            title={label}
          >
            <Icon size={18} />
          </a>
        ))}
      </div>
    </section>
  )
}
