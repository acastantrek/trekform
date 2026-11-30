import {
  Award,
  CalendarDays,
  CircleCheck,
  Clock,
  Euro,
  Forklift,
  MapPin,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { articleFacts, type CourseArticleData } from '../../lib/courseArticleTemplate'

/** Icon picked from the fact's label, so any label the editor types still gets a fitting one. */
const iconRules: [RegExp, LucideIcon][] = [
  [/horar|hora|duraci/, Clock],
  [/format|modalid|metodolog/, Users],
  [/tipo|maquin|equipo|carretill/, Forklift],
  [/titul|diploma|certif|acredit|carnet/, Award],
  [/fecha|convocator|calendar/, CalendarDays],
  [/lugar|sede|ubicaci|direcci/, MapPin],
  [/precio|coste|bonific|fundae/, Euro],
]

function iconFor(label: string): LucideIcon {
  const key = label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return iconRules.find(([pattern]) => pattern.test(key))?.[1] ?? CircleCheck
}

/** The key facts under a course article's title, as icon cards. */
export function CourseArticleFacts({ data }: { data: CourseArticleData }) {
  const facts = articleFacts(data)
  if (!facts.length) return null

  return (
    <ul className="course-facts" aria-label="Datos clave del curso">
      {facts.map(({ label, lines }, factIndex) => {
        const Icon = iconFor(label)
        return (
          <li key={factIndex} className="course-facts__item">
            <span className="course-facts__icon" aria-hidden="true">
              <Icon size={24} strokeWidth={2} />
            </span>
            <div className="course-facts__text">
              <span className="course-facts__label">{label}</span>
              {lines.map((line, index) => (
                <strong key={index} className={index === 0 ? undefined : 'is-secondary'}>
                  {line}
                </strong>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
