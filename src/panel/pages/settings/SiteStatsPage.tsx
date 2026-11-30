import { useEffect, useState, type FormEvent } from 'react'
import { defaultSiteStats } from '../../../components/home/trekformStats'
import type { SiteStat } from '../../../services/siteStats'
import { FormField } from '../../components/FormField'
import { loadSiteStats, saveSiteStats } from '../../services/siteStats'

/** What the home's count-up animation can parse: an optional prefix ("+"), digits with dots as
 *  thousands separators, and an optional short suffix ("%"). */
const FIGURE_PATTERN = /^[^\d\s]{0,3}\d{1,3}(\.\d{3})*[^\d]{0,3}$/

function figureError(value: string) {
  if (!value.trim()) return 'Obligatorio.'
  if (!FIGURE_PATTERN.test(value.trim()))
    return 'Usa un número con puntos de millar, p. ej. +250.000'
  return null
}

export function SiteStatsPage() {
  const [stats, setStats] = useState<SiteStat[]>(defaultSiteStats)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    loadSiteStats()
      .then((remote) => {
        if (remote) setStats(remote)
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Error al cargar.'))
      .finally(() => setLoading(false))
  }, [])

  function update(index: number, field: keyof SiteStat, text: string) {
    setSaved(false)
    setStats((prev) => prev.map((stat, i) => (i === index ? { ...stat, [field]: text } : stat)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    setSaved(false)
    if (stats.some((stat) => figureError(stat.value) || !stat.label.trim())) return
    setSaving(true)
    setError(null)
    try {
      await saveSiteStats(stats)
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron guardar las cifras.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="list-page">
      <div className="page-header">
        <div>
          <h1>Cifras de la web</h1>
          <p>Los datos clave que se muestran en Inicio («Nuestros logros») y en Quiénes somos.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading ? (
        <p>Cargando…</p>
      ) : (
        <form className="form" onSubmit={handleSubmit} noValidate>
          {stats.map((stat, index) => (
            <div className="form-grid" key={index}>
              <FormField
                label={`Cifra ${index + 1}`}
                htmlFor={`stat-value-${index}`}
                error={submitted ? figureError(stat.value) : null}
              >
                <input
                  id={`stat-value-${index}`}
                  value={stat.value}
                  onChange={(event) => update(index, 'value', event.target.value)}
                />
              </FormField>
              <FormField
                label="Texto"
                htmlFor={`stat-label-${index}`}
                error={submitted && !stat.label.trim() ? 'Obligatorio.' : null}
              >
                <input
                  id={`stat-label-${index}`}
                  value={stat.label}
                  onChange={(event) => update(index, 'label', event.target.value)}
                />
              </FormField>
            </div>
          ))}

          {saved && (
            <div className="alert alert-success">Cifras guardadas. Ya se ven en la web.</div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar cifras'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
