import { untypedSupabase } from '../lib/supabase'

export interface SiteStat {
  value: string
  label: string
}

export const SITE_STATS_KEY = 'home_stats'

/** Accepts only a well-formed list of { value, label } strings; anything else counts as absent. */
export function parseSiteStats(raw: unknown): SiteStat[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null
  const stats = raw.filter(
    (item): item is SiteStat =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as SiteStat).value === 'string' &&
      typeof (item as SiteStat).label === 'string' &&
      (item as SiteStat).value.trim() !== '' &&
      (item as SiteStat).label.trim() !== '',
  )
  return stats.length === raw.length ? stats : null
}

// One request per page load, shared by every component that shows the figures.
let pending: Promise<SiteStat[] | null> | null = null

/** The public key figures, or null when the row is missing/invalid (callers keep defaults). */
export function getSiteStats(): Promise<SiteStat[] | null> {
  if (!untypedSupabase) return Promise.resolve(null)
  pending ??= (async () => {
    const { data, error } = await untypedSupabase
      .from('site_settings')
      .select('value')
      .eq('key', SITE_STATS_KEY)
      .eq('is_public', true)
      .maybeSingle()
    if (error) throw new Error(error.message)
    return parseSiteStats(data?.value)
  })().catch((cause) => {
    pending = null
    throw cause
  })
  return pending
}
