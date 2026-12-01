import { Headset, Phone } from 'lucide-react'
import { contactPhones, telHref } from '../../lib/contactPhones'
import { socialLinks } from '../../lib/socialLinks'

/**
 * The fixed end of a blog article: for course articles the phone line of every city, then the
 * social icons on every article. Rendered by the page itself, never stored in the article text,
 * so it always comes last and can't be edited away.
 */
export function ArticleClosing({ withPhones }: { withPhones: boolean }) {
  return (
    <>
      {withPhones && (
        <section className="blog-article-phones" aria-label="Teléfonos de Trekform">
          <header className="blog-article-phones__head">
            <span className="blog-article-phones__badge" aria-hidden="true">
              <Headset size={24} strokeWidth={1.8} />
            </span>
            <div>
              <h2>Llámanos</h2>
              <p>Te informamos sin compromiso. Elige la sede más cercana.</p>
            </div>
          </header>
          <ul>
            {contactPhones.map(({ city, phone }) => (
              <li key={city}>
                <a href={telHref(phone)}>
                  <span className="blog-article-phones__icon" aria-hidden="true">
                    <Phone size={16} />
                  </span>
                  <span className="blog-article-phones__text">
                    <span className="blog-article-phones__city">{city}</span>
                    <span className="blog-article-phones__number">{phone}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="blog-article-social" aria-label="Redes sociales de Trekform">
        <p>
          <strong>¿Te ha resultado útil?</strong> Síguenos para no perderte novedades, convocatorias
          y consejos de seguridad.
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
    </>
  )
}
