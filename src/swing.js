import { isPutt } from './clubs.js'
import { contactMs, phoneContactMs } from './shotTime.js'

export const safePower = 1.05
export const maxPower = 1.15
export const maxBackswingDegrees = 85
export const fullPuttDegrees = 84
export const powerLimit = (ci) => (isPutt(ci) ? 1 : maxPower)
// Only the display saturates. The shot, preview and risk calculation keep full power.
export const meterPower = (p) => Math.max(0, Math.min(1, p))
export const percent = (p) => Math.round(100 * meterPower(p))

const clubArc = (putt) => (putt ? 0.19 : 1)
export const backswingAngle = (degrees, putt) =>
  1.72 * Math.max(0, Math.min(1, degrees / (putt ? fullPuttDegrees : maxBackswingDegrees))) * clubArc(putt)

export function swingAngle(age, power, putt, releasedFrom) {
  const windup = releasedFrom === null ? contactMs : phoneContactMs
  const scale = (0.43 + 0.57 * power) * clubArc(putt)
  if (age < 0) return 0
  if (age < windup) {
    if (releasedFrom !== null) return releasedFrom * Math.cos((age / windup) * Math.PI * 0.5)
    if (age < 220) return 0.86 * (1 - Math.cos((age / 220) * Math.PI)) * scale
    return 1.72 * Math.cos(((age - 220) / (windup - 220)) * Math.PI * 0.5) * scale
  }
  const after = age - windup
  if (after < 310) return -2.2 * Math.sin((after / 310) * Math.PI * 0.5) * scale
  if (after < 775) return -1.1 * (1 + Math.cos(((after - 310) / 465) * Math.PI)) * scale
  return 0
}

// Charge gently through chips, then accelerate to 100% at 1.35s.
// Continue at the same final rate through overswing and mirror on return.
export function chargePower(ms, ci, practice) {
  const putt = isPutt(ci)
  const fullMs = putt ? 1900 : 1350
  const peakMs = putt ? fullMs : fullMs + Math.round(fullMs * (maxPower - 1) / 1.25)
  const elapsed = Math.max(0, ms)
  const phase = practice ? Math.min(elapsed, peakMs) : elapsed % (2 * peakMs)
  const t = Math.min(phase, 2 * peakMs - phase) / fullMs
  if (putt) return t
  if (t <= 1) return t * (0.75 + 0.25 * t)
  return Math.min(maxPower, 1 + (t - 1) * 1.25)
}

export function spread(p) {
  return 6 * Math.max(0, Math.min(1, (p - safePower) / (maxPower - safePower)))
}

// Roll only once at release. The resulting trajectory is deterministic for
// the entire shot, and power guides never draw a random number.
export function resolveSwing(p, ci, random = Math.random) {
  const power = Math.max(0, Math.min(powerLimit(ci), p))
  const limit = spread(power)
  const miss = limit ? (2 * random() - 1) * limit : 0
  return { power, miss }
}
