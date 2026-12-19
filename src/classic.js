import { chip, isWedge } from './clubs.js'
import { fullPuttDegrees } from './swing.js'
import { degreesPerMetre, shortWedgeMetres, fullSweep, regularSwingFraction, phonePower, puttPower } from './motion.js'

export function classicPower(motion, ci) {
  if (Number.isFinite(motion.strokePower)) return motion.strokePower
  const { swingArc, peak, puttArc } = motion
  if (ci === chip && Number.isFinite(puttArc)) return puttPower(puttArc, peak)
  const power = phonePower(motion, ci)
  if (!Number.isFinite(swingArc) || (ci !== chip && !isWedge(ci))) return power

  // Preserve putting touch for short wedges and legacy chip packets.
  const metres = swingArc / degreesPerMetre
  const scale = fullPuttDegrees / degreesPerMetre
  if (ci === chip || metres <= shortWedgeMetres) return puttPower(swingArc * scale, peak * scale)

  // Blend out the touch adjustment by the start of the regular swing curve.
  const end = regularSwingFraction * fullSweep
  if (swingArc >= end) return power
  const start = shortWedgeMetres * degreesPerMetre
  const touch = puttPower(start * scale, peak * scale * start / swingArc)
  return touch + (phonePower({ ...motion, swingArc: end }, ci) - touch) * (swingArc - start) / (end - start)
}
