import { eventTime } from './shotTime.js'

// Match the HUD's straight-line yardage, even if a bounce sends the ball back.
export function distanceTicks(shot) {
  if (shot.putt) return []
  const start = shot.path[0]
  const distance = (p) => Math.hypot(p.x - start.x, p.z - start.z)
  const carry = distance(shot.path[shot.impacts[0]?.index ?? shot.path.length - 1])
  const step = carry >= 120 ? 10 : carry >= 45 ? 5 : 2
  const stop = Math.min(shot.drama?.start ?? Infinity, (shot.duration ?? shot.dur) - 100)
  const ticks = []
  let next = step,
    last = 65
  for (let i = 1; i < shot.path.length; i++) {
    const yards = distance(shot.path[i])
    if (yards < next) continue
    const at = eventTime(shot, i)
    if (at >= stop) break
    const mark = Math.floor(yards / step) * step
    next = mark + step
    if (at - last < 80) continue
    const hz = 450 * 2 ** (Math.min(mark, 350) / 210)
    ticks.push({ at, hz, accent: mark % 50 === 0, rolling: i >= shot.rollAt })
    last = at
  }
  return ticks
}
