import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Clock, Mail, Phone, ShieldCheck } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { mainPhone, telHref } from '../../lib/contactPhones'
import { socialLinks } from '../../lib/socialLinks'
import { TrekformLogo } from '../common/TrekformLogo'
import { NavCoursesMenu } from './NavCoursesMenu'

const EMAIL = 'comercial@trekform.com'

const links = [
  { label: 'Inicio', to: '/' },
  { label: 'Cursos', to: '/cursos-trekform' },
  { label: 'Calendario', to: '/inscripciones' },
  { label: 'Quiénes somos', to: '/quienes-somos' },
  { label: 'Blog', to: '/blog' },
  { label: 'Contacto', to: '/contacto' },
  // TEMPORAL: acceso rápido al panel de administración. Eliminar más adelante.
  { label: 'Panel', to: '/panel' },
] as const

export function StaticHeader() {
  const [isOpen, setIsOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const close = () => setIsOpen(false)

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    // The mobile menu covers the page: stop the page behind it from scrolling.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Lets other fixed widgets (the cookie button) hide while the menu is open.
    document.body.classList.add('nav-menu-open')

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.body.classList.remove('nav-menu-open')
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // The mobile menu is only for narrow screens: close it if the window grows past them.
  useEffect(() => {
    if (!isOpen) return
    const query = window.matchMedia('(min-width: 901px)')
    const handleChange = () => query.matches && setIsOpen(false)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [isOpen])

  return (
    <>
      <div className="topline">
        <span>
          <ShieldCheck size={16} /> ¡Por tu seguridad, escoge Trekform!
        </span>
        <div>
          <span>
            <Mail size={15} /> {EMAIL}
          </span>
          <span className="top-sep">
            Lunes a Jueves de 9:00h - 18:00h | Viernes de 9:00h - 15:00h
          </span>
        </div>
      </div>
      <header className={`nav-wrap${isOpen ? ' menu-open' : ''}`} ref={headerRef}>
        <TrekformLogo light />
        <nav className={`nav${isOpen ? ' open' : ''}`} aria-label="Navegación principal">
          {links.map(({ label, to }, index) => {
            const style = { '--nav-index': index } as CSSProperties
            return to === '/cursos-trekform' ? (
              <div key={label} className="nav-row" style={style}>
                <NavCoursesMenu onNavigate={close} />
              </div>
            ) : (
              <div key={label} className="nav-row" style={style}>
                <NavLink className="enabled-link" to={to} end={to === '/'} onClick={close}>
                  {label}
                </NavLink>
              </div>
            )
          })}

          {/* Only in the mobile menu: quick contact and social links. */}
          <div
            className="nav-mobile-extra"
            style={{ '--nav-index': links.length } as CSSProperties}
          >
            <div className="nav-mobile-contact">
              <a href={telHref(mainPhone)}>
                <Phone size={16} aria-hidden="true" />
                {mainPhone}
              </a>
              <a href={`mailto:${EMAIL}`}>
                <Mail size={16} aria-hidden="true" />
                Escríbenos
              </a>
            </div>
            <p className="nav-mobile-hours">
              <Clock size={14} aria-hidden="true" />
              L-J 9:00h - 18:00h · V 9:00h - 15:00h
            </p>
            <div className="nav-mobile-social" aria-label="Redes sociales de Trekform">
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
          </div>
        </nav>
        <NavLink className="nav-cta" to="/inscripciones">
          ¡Inscríbete ahora! <ArrowRight size={17} />
        </NavLink>
        <button
          className={`menu${isOpen ? ' is-open' : ''}`}
          type="button"
          onClick={() => setIsOpen((value) => !value)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          {/* Three bars that morph into an X. */}
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </header>
      <div
        className={`nav-backdrop${isOpen ? ' is-visible' : ''}`}
        aria-hidden="true"
        onClick={close}
      />
    </>
  )
}
