// Integrate body-frame gyro increments relative to address. Unlike adding
// rates component by component, quaternion multiplication preserves the
// order of rotations when the phone changes axes during the swing.
export function returnArc() {
  let w = 1, x = 0, y = 0, z = 0
  let angle = 0, top = 0, moving = 0, peak = 0, best = 0, lastProgress = 0
  let samples = []
  function step([alpha, beta, gamma], speed, dt, t) {
    if (!speed) return
    const half = speed * dt * Math.PI / 360
    const c = Math.cos(half), scale = Math.sin(half) / speed
    const i = beta * scale, j = gamma * scale, k = alpha * scale
    ;[w, x, y, z] = [
      w * c - x * i - y * j - z * k,
      x * c + w * i + y * k - z * j,
      y * c + w * j + z * i - x * k,
      z * c + w * k + x * j - y * i,
    ]
    const previous = angle
    angle = Math.atan2(Math.hypot(x, y, z), w) * 360 / Math.PI
    if (angle >= top || t - lastProgress > 180) {
      moving = peak = best = 0
      samples = []
      top = Math.max(previous, angle)
    }
    const inward = (previous - angle) / dt
    if (angle >= top || inward > 20) lastProgress = t
    if (top < 30 || inward <= 20) return
    moving += dt
    best = Math.max(best, top - angle)
    samples.push({ t, dt, inward })
    while (samples[0].t <= t - 100) samples.shift()
    const degrees = samples.reduce((sum, s) =>
      sum + s.inward * Math.min(s.dt, (s.t - t + 100) / 1000), 0)
    peak = Math.max(peak, degrees * 10)
  }
  function ready(t) {
    return top >= 30 && best >= top * 0.55 && moving >= 0.05 && peak >= 80 && t - lastProgress <= 100
  }
  return { step, ready, get top() { return top }, get peak() { return peak }, get angle() { return angle } }
}
