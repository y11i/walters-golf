import { pinDistance } from './holes.js'

export function recordShot(records, h, i, f, n, surface) {
  if (f.penalty) return
  const start = f.path[0]
  const distance = Math.hypot(start.x - f.end.x, start.z - f.end.z)
  if (n === 1 && h.par > 3 && surface === 'Fairway') records.drive = Math.max(records.drive ?? 0, distance)
  if (f.putt && f.sink) records.putt = Math.max(records.putt ?? 0, distance)
  if (!f.putt && surface === 'Green')
    records.approach = Math.min(records.approach ?? Infinity, pinDistance(h, f.end.x, f.end.z))
  if (f.sink) {
    records.holes ??= {}
    records.holes[i] = Math.min(records.holes[i] ?? Infinity, n)
  }
}
