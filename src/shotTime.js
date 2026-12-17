export const contactMs = 345
export const phoneContactMs = 100

// Effects, audio and the camera use the same reversible playback clock.
function physicalTime(f, index) {
  if (index <= f.rollAt) return (f.airTime * index) / Math.max(1, f.rollAt)
  return f.airTime + ((f.dur - f.airTime) * (index - f.rollAt)) / (f.path.length - 1 - f.rollAt)
}
export function eventTime(f, index) {
  const t = physicalTime(f, index)
  return f.drama ? t + Math.min(f.drama.extra, Math.max(0, t - f.drama.start) * 1.5) : t
}
export function playbackTime(f, elapsed) {
  return f.drama ? elapsed - Math.min(f.drama.extra, Math.max(0, elapsed - f.drama.start) * 0.6) : elapsed
}

export function directShot(f, h, reduced) {
  f.drama = null
  f.duration = f.dur
  if (reduced || f.penalty) return
  const distance = (p) => Math.hypot(p.x - (h.pinX ?? 0), p.z - (h.pinZ ?? 0))
  if (distance(f.path[0]) < 2) return
  let nearest = 0.27,
    index
  for (let i = f.impacts[0]?.index ?? f.rollAt; i <= (f.cupAt ?? f.path.length - 1); i++) {
    const d = distance(f.path[i])
    if (d < nearest) {
      nearest = d
      index = i
    }
  }
  if (index === undefined) return
  const peak = physicalTime(f, index)
  const start = Math.max(0, peak - 330)
  const extra = (Math.min(f.dur, peak + 95) - start) * 1.5
  f.drama = { start, extra, index }
  f.duration += extra
}
