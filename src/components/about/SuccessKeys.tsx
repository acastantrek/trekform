import { useState, type ComponentType, type CSSProperties, type SVGProps } from 'react'

export interface SuccessKey {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  title: string
  text: string
}

/** How long each key stays on screen (also the length of the progress bar animation). */
const STEP_MS = 5000

/**
 * "Claves de nuestro éxito": one key at a time in a featured card that animates in, with a
 * progress bar that moves to the next key when it fills, and the numbered list of every key to
 * jump to any of them. Hovering or focusing the block pauses it; with reduced motion there is
 * no animation, so it doesn't advance on its own.
 */
export function SuccessKeys({ items }: { items: SuccessKey[] }) {
  const [active, setActive] = useState(0)
  const current = items[active]
  const Icon = current.icon
  const next = () => setActive((index) => (index + 1) % items.length)

  return (
    <div className="success-keys" style={{ '--success-step': `${STEP_MS}ms` } as CSSProperties}>
      {/* `key` remounts the card on every change, replaying the entrance animation. */}
      <article key={active} className="success-keys__card" aria-live="polite">
        <span className="success-keys__number" aria-hidden="true">
          {String(active + 1).padStart(2, '0')}
        </span>
        <span className="success-keys__icon" aria-hidden="true">
          <Icon />
        </span>
        <h3>{current.title}</h3>
        <p>{current.text}</p>
        <span className="success-keys__progress" aria-hidden="true">
          <span onAnimationEnd={next} />
        </span>
      </article>

      <ol className="success-keys__list" aria-label="Claves de nuestro éxito">
        {items.map((item, index) => (
          <li key={item.title}>
            <button
              type="button"
              className={index === active ? 'is-active' : undefined}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => setActive(index)}
            >
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              {item.title}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
