import { chip, isPutt, isWedge } from './clubs.js'
import { fullPuttDegrees, maxPower, powerLimit } from './swing.js'
import { degreesPerMetre, shortWedgeMetres, fullSweep, phonePower, puttPower } from './motion.js'

export function classicPower(motion, ci) {
  const { swingArc, peak, puttArc } = motion
  if (isPutt(ci)) return phonePower(motion, ci)
  if (ci === chip && Number.isFinite(puttArc)) return puttPower(puttArc, peak)
  if (!Number.isFinite(swingArc)) return phonePower(motion, ci)

  const length = Math.max(0, Math.min(maxPower, swingArc / fullSweep))
  const speed = Math.max(0, Math.min(maxPower, peak / (5 * fullSweep)))
  const full = travel => Math.min(powerLimit(ci), travel * 1.4, 0.35 * travel + 0.65 * speed)
  if (ci !== chip && !isWedge(ci)) return full(length)

  // Match the putter's distance scale and bounded tempo adjustment on
  // short strokes. Older controllers also send chips in swingArc units.
  const metres = swingArc / degreesPerMetre
  const touch = puttPower(metres * fullPuttDegrees, peak * fullPuttDegrees / degreesPerMetre)
  if (ci === chip || metres <= shortWedgeMetres) return touch
  if (length >= 1) return full(length)
  // Interpolate to a full wedge without a jump when the detector switches.
  const start = shortWedgeMetres * touch / metres
  const transition = shortWedgeMetres * degreesPerMetre / fullSweep
  const fraction = (length - transition) / (1 - transition)
  return start + (full(1) - start) * fraction
}
