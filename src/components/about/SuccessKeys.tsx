import { useState, type ComponentType, type CSSProperties, type SVGProps } from 'react'

export interface SuccessKey {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  title: string
  text: string
}

/** How long each key stays on screen (also the length of the ring animation). */
const STEP_MS = 3000

/**
 * "Claves de nuestro éxito": a row with one icon per key and, under it, the text of the active
 * key. A ring around the active icon fills in STEP_MS and then the next key comes in (the text
 * animates in each time). Clicking an icon jumps to it; hovering or focusing pauses; with reduced
 * motion there is no animation, so it only changes on click.
 */
export function SuccessKeys({ items }: { items: SuccessKey[] }) {
  const [active, setActive] = useState(0)
  const current = items[active]
  const next = () => setActive((index) => (index + 1) % items.length)

  return (
    <div
      className="success-keys"
      style={
        {
          '--success-step': `${STEP_MS}ms`,
          '--success-count': items.length,
          '--success-active': active,
        } as CSSProperties
      }
    >
      <ul className="success-keys__icons" aria-label="Claves de nuestro éxito">
        {items.map(({ icon: Icon, title }, index) => {
          const isActive = index === active
          return (
            <li key={title}>
              <button
                type="button"
                className={isActive ? 'is-active' : undefined}
                aria-label={title}
                aria-pressed={isActive}
                title={title}
                onClick={() => setActive(index)}
              >
                <Icon aria-hidden="true" />
                {isActive && (
                  // `key` restarts the ring on every change; when it closes, the next key comes.
                  <svg
                    key={active}
                    className="success-keys__ring"
                    viewBox="0 0 100 100"
                    aria-hidden="true"
                  >
                    <circle cx="50" cy="50" r="47" pathLength={100} onAnimationEnd={next} />
                  </svg>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {/* `key` remounts the text on every change, replaying its entrance animation. */}
      <div key={active} className="success-keys__text" aria-live="polite">
        <span className="success-keys__step">
          {String(active + 1).padStart(2, '0')}
          <small> / {String(items.length).padStart(2, '0')}</small>
        </span>
        <h3>{current.title}</h3>
        <p>{current.text}</p>
      </div>
    </div>
  )
}
