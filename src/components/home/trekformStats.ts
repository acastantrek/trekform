import { useEffect, useState } from 'react'
import { Award, Building2, HardHat, ShieldCheck, type LucideIcon } from 'lucide-react'
import { getSiteStats, type SiteStat } from '../../services/siteStats'

export interface TrekformStat extends SiteStat {
  icon: LucideIcon
}

/** Icons stay in code, tied to each figure's position; only value and label are editable. */
const statIcons: LucideIcon[] = [Award, HardHat, Building2, ShieldCheck]

/** Shown until the editable figures arrive from `site_settings`, and if they never do. */
export const defaultSiteStats: SiteStat[] = [
  { value: '+20', label: 'Años de experiencia' },
  { value: '+250.000', label: 'Alumnos formados' },
  { value: '+5.500', label: 'Empresas' },
  { value: '+18.000', label: 'Cursos impartidos' },
]

function withIcons(stats: SiteStat[]): TrekformStat[] {
  return stats.map((stat, index) => ({ ...stat, icon: statIcons[index % statIcons.length] }))
}

/** Key figures shared by the home ("Nuestros logros") and the "Quiénes somos" proof strip,
 *  editable from the panel (/panel/cifras). Starts with the defaults so nothing flashes empty. */
export function useTrekformStats(): TrekformStat[] {
  const [stats, setStats] = useState<SiteStat[]>(defaultSiteStats)

  useEffect(() => {
    let cancelled = false
    getSiteStats()
      .then((remote) => {
        if (!cancelled && remote) setStats(remote)
      })
      .catch(() => {
        // Keep the defaults: a missing row or a network error must not break the page.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return withIcons(stats)
}
