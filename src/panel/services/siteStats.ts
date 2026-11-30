import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { parseSiteStats, SITE_STATS_KEY, type SiteStat } from '../../services/siteStats'

function requireClient() {
  if (!supabase) throw new Error('Falta configurar la conexión con Supabase.')
  return supabase as unknown as SupabaseClient
}

/** The saved figures, or null when none have been saved yet (the site then shows its defaults). */
export async function loadSiteStats(): Promise<SiteStat[] | null> {
  const { data, error } = await requireClient()
    .from('site_settings')
    .select('value')
    .eq('key', SITE_STATS_KEY)
    .maybeSingle()
  if (error) throw new Error(`No se pudieron cargar las cifras: ${error.message}`)
  return parseSiteStats(data?.value)
}

export async function saveSiteStats(stats: SiteStat[]): Promise<void> {
  const value = stats.map(({ value, label }) => ({ value: value.trim(), label: label.trim() }))
  const { error } = await requireClient()
    .from('site_settings')
    .upsert({ key: SITE_STATS_KEY, value, is_public: true }, { onConflict: 'key' })
  if (error) throw new Error(`No se pudieron guardar las cifras: ${error.message}`)
}
