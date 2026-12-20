import { height, clamp, rad } from './holes.js'

// Golfer-local +X points from the shoes toward the ball, -Z down the target line.
// Sample the actual stance, including the step back during practice swings.
export function stance(h, x, z, aim, step = 0) {
  const c = Math.cos(aim), s = Math.sin(aim)
  const base = height(h, x, z)
  function turf(u, v) {
    return height(h, x + c * (u - step) - s * v, z + s * (u - step) + c * v) - base
  }
  // Step closer on a bank so the distance down the slope stays within reach.
  const half = 0.193
  const atBall = turf(0, 0)
  const grade = (atBall - turf(-1.14, 0)) / 1.14
  const feet = -1.14 / Math.hypot(1, grade)
  const lead = turf(feet, -half), trail = turf(feet, half)
  const level = (lead + trail) / 2
  const along = (lead - trail) / (2 * half)
  const across = (atBall - level) / -feet
  return { along, across, level, turf, shift: 1.14 + feet }
}

// A right-handed player's effective loft follows the incline. A tilted face
// points left with the ball above the feet, more so for a higher-lofted club.
export function lieLaunch({ along, across }, loft) {
  const rise = clamp(Math.atan(along), -18 * rad, 18 * rad)
  const side = clamp(Math.atan(across), -20 * rad, 20 * rad)
  const pitch = loft + 0.56 * rise
  const turn = -Math.atan(Math.tan(pitch) * Math.sin(side)) * 0.46
  // Calibrate carry separately from launch so adding loft to a low iron
  // doesn't grant extra distance. Downhill lies run lower with more release.
  const carry = 1 - 0.54 * Math.max(0, rise) - 0.18 * Math.max(0, -rise) - 0.32 * Math.abs(side)
  return { pitch, turn, carry }
}

export function lieLabel({ along, across }) {
  if (Math.max(Math.abs(along), Math.abs(across)) < 0.045) return ''
  if (Math.abs(along) >= Math.abs(across)) return along > 0 ? 'Uphill' : 'Downhill'
  return across > 0 ? 'Ball above feet' : 'Ball below feet'
}
