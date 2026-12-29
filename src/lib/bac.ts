import type { DrinkLog, Profile, Sex, StomachState } from '../types'
import { describeDrink } from './drinks'

/** Ethanol density used for volume → grams conversion. */
export const ETHANOL_DENSITY_G_PER_ML = 0.789

/** Typical Widmark elimination rate in ‰ per hour. */
export const DEFAULT_ELIMINATION_PER_HOUR = 0.15

const SIM_STEP_MS = 30_000
const ON_TARGET_BAND = 0.08
const OVERSHOOT_MARGIN = 0.05
const MAX_SIP_GRAMS = 16

export interface CurvePoint {
  t: number
  bac: number
}

export interface SuggestedDrink {
  name: string
  volumeMl: number
  abvPercent: number
  grams: number
}

export interface PacingAdvice {
  currentBac: number
  projectedPeak: number
  targetBac: number
  status: 'below' | 'on_target' | 'above'
  nextDrinkAt: number
  waitMs: number
  suggested: SuggestedDrink | null
  waterBreak: boolean
  gramsToTarget: number
  headline: string
  detail: string
}

export function alcoholGrams(volumeMl: number, abvPercent: number): number {
  return Math.max(0, volumeMl) * (Math.max(0, abvPercent) / 100) * ETHANOL_DENSITY_G_PER_ML
}

export function distributionFactor(sex: Sex): number {
  if (sex === 'male') return 0.68
  if (sex === 'female') return 0.55
  return 0.615
}

export function absorptionMinutes(stomach: StomachState): number {
  return stomach === 'recent_meal' ? 60 : 30
}

export function eliminationRate(stomach: StomachState): number {
  // Meal mainly slows absorption; a small elimination tweak keeps the toggle visible.
  return stomach === 'recent_meal' ? 0.14 : DEFAULT_ELIMINATION_PER_HOUR
}

type ProfileInput = Pick<Profile, 'weightKg' | 'sex' | 'stomach'>

/**
 * Rough Widmark estimate:
 * BAC(‰) ≈ absorbed alcohol grams / (weight kg × r), minus ~0.15‰ per hour.
 * Absorption is linear over 30 min (empty) or 60 min (recent meal).
 */
export function estimateBac(
  drinks: DrinkLog[],
  profile: ProfileInput,
  atMs: number,
): number {
  if (drinks.length === 0 || profile.weightKg <= 0) return 0

  const relevant = drinks.filter((drink) => drink.timestamp <= atMs && drink.grams > 0)
  if (relevant.length === 0) return 0

  const start = Math.min(...relevant.map((drink) => drink.timestamp))
  const r = distributionFactor(profile.sex)
  const absMs = absorptionMinutes(profile.stomach) * 60_000
  const elimPerMs = eliminationRate(profile.stomach) / 3_600_000
  const denom = profile.weightKg * r

  let bac = 0
  for (let t = start; t < atMs; t += SIM_STEP_MS) {
    const dt = Math.min(SIM_STEP_MS, atMs - t)
    let absorbedGrams = 0

    for (const drink of relevant) {
      const absorbStart = drink.timestamp
      const absorbEnd = drink.timestamp + absMs
      const overlapStart = Math.max(t, absorbStart)
      const overlapEnd = Math.min(t + dt, absorbEnd)
      if (overlapEnd > overlapStart) {
        absorbedGrams += drink.grams * ((overlapEnd - overlapStart) / absMs)
      }
    }

    bac += absorbedGrams / denom
    if (bac > 0) {
      bac = Math.max(0, bac - elimPerMs * dt)
    }
  }

  return bac
}

export function sampleCurve(
  drinks: DrinkLog[],
  profile: ProfileInput,
  fromMs: number,
  toMs: number,
  stepMs = 2 * 60_000,
): CurvePoint[] {
  const points: CurvePoint[] = []
  for (let t = fromMs; t <= toMs; t += stepMs) {
    points.push({ t, bac: estimateBac(drinks, profile, t) })
  }
  if (points.length === 0 || points[points.length - 1]?.t !== toMs) {
    points.push({ t: toMs, bac: estimateBac(drinks, profile, toMs) })
  }
  return points
}

export function projectedPeakBac(
  drinks: DrinkLog[],
  profile: ProfileInput,
  fromMs: number,
  horizonMs = 90 * 60_000,
): number {
  const end = fromMs + horizonMs
  let peak = estimateBac(drinks, profile, fromMs)
  for (let t = fromMs; t <= end; t += 60_000) {
    peak = Math.max(peak, estimateBac(drinks, profile, t))
  }
  return peak
}

export function timeWhenBacAtOrBelow(
  drinks: DrinkLog[],
  profile: ProfileInput,
  fromMs: number,
  level: number,
  horizonMs = 12 * 3_600_000,
): number {
  const current = estimateBac(drinks, profile, fromMs)
  if (current <= level) return fromMs

  const end = fromMs + horizonMs
  for (let t = fromMs + 60_000; t <= end; t += 60_000) {
    if (estimateBac(drinks, profile, t) <= level) return t
  }
  return end
}

function gramsToRaise(deltaPromille: number, profile: ProfileInput): number {
  return Math.max(0, deltaPromille) * profile.weightKg * distributionFactor(profile.sex)
}

function suggestDrinkForGrams(grams: number): SuggestedDrink {
  const beerAbv = 4.7
  const standardVolume = grams >= 10 ? 330 : grams >= 6 ? 200 : 100
  const actualGrams = alcoholGrams(standardVolume, beerAbv)
  return {
    name: describeDrink(standardVolume, beerAbv),
    volumeMl: standardVolume,
    abvPercent: beerAbv,
    grams: actualGrams,
  }
}

export function recommendPacing(
  drinks: DrinkLog[],
  profile: ProfileInput & Pick<Profile, 'targetPromille'>,
  nowMs: number,
  targetPromille = profile.targetPromille,
): PacingAdvice {
  const currentBac = estimateBac(drinks, profile, nowMs)
  const projectedPeak = projectedPeakBac(drinks, profile, nowMs)
  const gramsToTarget = gramsToRaise(targetPromille - currentBac, profile)

  let status: PacingAdvice['status'] = 'below'
  if (currentBac > targetPromille + OVERSHOOT_MARGIN) status = 'above'
  else if (currentBac >= targetPromille - ON_TARGET_BAND) status = 'on_target'

  if (projectedPeak > targetPromille + OVERSHOOT_MARGIN || currentBac > targetPromille + OVERSHOOT_MARGIN) {
    const nextDrinkAt = timeWhenBacAtOrBelow(drinks, profile, nowMs, targetPromille)
    const waitMs = Math.max(0, nextDrinkAt - nowMs)
    const maintenanceGrams = gramsToRaise(eliminationRate(profile.stomach) * 0.6, profile)
    return {
      currentBac,
      projectedPeak,
      targetBac: targetPromille,
      status: 'above',
      nextDrinkAt,
      waitMs,
      suggested: suggestDrinkForGrams(Math.min(MAX_SIP_GRAMS, Math.max(4, maintenanceGrams))),
      waterBreak: true,
      gramsToTarget: 0,
      headline: 'Above target — wait and sip water',
      detail: `Estimated level is heading over ${targetPromille.toFixed(2)}‰. Hold drinks until it eases back toward target.`,
    }
  }

  if (projectedPeak >= targetPromille - 0.04 && currentBac < targetPromille + OVERSHOOT_MARGIN) {
    const settleAt = timeWhenBacAtOrBelow(
      drinks,
      profile,
      nowMs,
      Math.max(0, targetPromille - 0.08),
    )
    const nextDrinkAt = Math.max(nowMs + 60_000, settleAt)
    const maintenanceGrams = gramsToRaise(0.1, profile)
    return {
      currentBac,
      projectedPeak,
      targetBac: targetPromille,
      status: currentBac >= targetPromille - ON_TARGET_BAND ? 'on_target' : 'below',
      nextDrinkAt,
      waitMs: Math.max(0, nextDrinkAt - nowMs),
      suggested: suggestDrinkForGrams(Math.min(MAX_SIP_GRAMS, Math.max(4, maintenanceGrams))),
      waterBreak: currentBac > targetPromille,
      gramsToTarget,
      headline: currentBac >= targetPromille - ON_TARGET_BAND ? 'Near target — hold for now' : 'Drink is still absorbing',
      detail: 'Give the last drink time to land before adding more, so the estimate does not overshoot.',
    }
  }

  const lastDrink = drinks.reduce<DrinkLog | null>(
    (latest, drink) => (!latest || drink.timestamp > latest.timestamp ? drink : latest),
    null,
  )
  const absorptionMs = absorptionMinutes(profile.stomach) * 60_000
  const stillAbsorbing = Boolean(lastDrink && nowMs < lastDrink.timestamp + absorptionMs)

  if (stillAbsorbing && lastDrink) {
    const nextDrinkAt = lastDrink.timestamp + absorptionMs
    return {
      currentBac,
      projectedPeak,
      targetBac: targetPromille,
      status,
      nextDrinkAt,
      waitMs: Math.max(0, nextDrinkAt - nowMs),
      suggested: suggestDrinkForGrams(Math.min(MAX_SIP_GRAMS, Math.max(4, gramsToTarget))),
      waterBreak: false,
      gramsToTarget,
      headline: 'Drink is still absorbing',
      detail: 'Wait for this one to land, then the next sip is sized from whatever is still below target.',
    }
  }

  const suggested = suggestDrinkForGrams(Math.min(MAX_SIP_GRAMS, Math.max(4, gramsToTarget || 12)))

  return {
    currentBac,
    projectedPeak,
    targetBac: targetPromille,
    status,
    nextDrinkAt: nowMs,
    waitMs: 0,
    suggested,
    waterBreak: false,
    gramsToTarget,
    headline: drinks.length === 0 ? 'Start with one drink' : 'Time for the next drink',
    detail: `${suggested.name} is about ${suggested.grams.toFixed(1)} g, paced so one serving does not jump past ${targetPromille.toFixed(2)}‰.`,
  }
}
