import type { DrinkPreset } from '../types'
import { alcoholGrams } from './bac'

export const DRINK_PRESETS: DrinkPreset[] = [
  { id: 'beer-330', name: 'Beer 330 ml', volumeMl: 330, abvPercent: 4.7 },
  { id: 'beer-500', name: 'Beer 500 ml', volumeMl: 500, abvPercent: 4.7 },
  { id: 'wine-120', name: 'Wine 12 cl', volumeMl: 120, abvPercent: 12 },
  { id: 'shot-40', name: 'Shot 4 cl', volumeMl: 40, abvPercent: 40 },
  { id: 'cider-330', name: 'Cider 330 ml', volumeMl: 330, abvPercent: 4.7 },
  { id: 'sip-beer', name: 'Beer sip 100 ml', volumeMl: 100, abvPercent: 4.7 },
]

export function presetGrams(preset: DrinkPreset): number {
  return alcoholGrams(preset.volumeMl, preset.abvPercent)
}

export function describeDrink(volumeMl: number, abvPercent: number): string {
  const rounded = Math.round(volumeMl)
  if (abvPercent >= 35) return `${rounded} ml spirits (${abvPercent}%)`
  if (abvPercent >= 10) return `${rounded} ml wine (${abvPercent}%)`
  return `${rounded} ml beer (${abvPercent}%)`
}
