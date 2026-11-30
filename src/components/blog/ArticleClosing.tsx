import { Phone } from 'lucide-react'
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
          <p>
            <strong>Llámanos</strong> y te informamos sin compromiso.
          </p>
          <ul>
            {contactPhones.map(({ city, phone }) => (
              <li key={city}>
                <a href={telHref(phone)}>
                  <Phone size={14} aria-hidden="true" />
                  <span>{city}</span> {phone}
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
