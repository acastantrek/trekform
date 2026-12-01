import {
  ArrowUpFromLine,
  Box,
  Forklift,
  HardHat,
  LayoutGrid,
  Monitor,
  Radio,
  ShieldCheck,
  UtensilsCrossed,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

/** Icon of each course category, by slug (home category cards and the navbar's Cursos menu). */
export const categoryIcons: Record<string, LucideIcon> = {
  'maquinaria-industrial': Forklift,
  'trabajos-en-altura': ArrowUpFromLine,
  'espacios-confinados': Box,
  'formacion-telco': Radio,
  'trekform-online': Monitor,
  'construccion-metal': HardHat,
  prevencion: ShieldCheck,
  logistica: Warehouse,
  hosteleria: UtensilsCrossed,
}

export function categoryIcon(slug: string): LucideIcon {
  return categoryIcons[slug] ?? LayoutGrid
}
