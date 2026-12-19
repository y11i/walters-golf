// A moving start has no zero-velocity reference. Look for two opposing
// impulses over short windows instead of integrating from the last address.
export function movingSweep() {
  const frames = []
  const velocity = [0, 0, 0]
  const peaks = []
  return (accel, dt, t, previous) => {
    const step = accel.map(x => x * dt)
    frames.push({ t, step })
    for (let i = 0; i < 3; i++) velocity[i] += step[i]
    while (t - frames[0].t > 260) {
      const oldest = frames.shift()
      for (let i = 0; i < 3; i++) velocity[i] -= oldest.step[i]
    }
    const [x, y, z] = velocity
    const horizontal = Math.hypot(x, y)
    const speed = Math.hypot(x, y, z)
    while (peaks.length && t - peaks[0].at > 1050) peaks.shift()
    const direction = previous ? x * previous.axis[0] + y * previous.axis[1] : horizontal
    // The finish comes back along a different slope. Reuse the last
    // takeaway direction until the player presses or changes clubs.
    const aligned = direction > horizontal * 0.65 && (!previous || previous.vertical * z >= 0)
    if (aligned && horizontal > 0.62 && Math.abs(z) > 0.42 && speed > 1.05) {
      peaks.push({ horizontal, at: t, axis: velocity.map(v => v / speed), speed })
    }
    let top
    const fast = speed > 2.5 && Math.hypot(...accel) > 22
    for (const peak of peaks) {
      // Require a sustained reversal. A single jolt, vertical lift or
      // follow-through cannot supply both halves of the stroke.
      // Old impulses remain eligible for contact, but should not pin
      // the preview at the previous peak through a second takeaway.
      if (!fast && t - peak.at > 750) continue
      if (fast) {
        const forward = -velocity.reduce((sum, v, i) => sum + v * peak.axis[i], 0)
        if (t - peak.at < 240 || forward < Math.max(1.6, speed * 0.55)) continue
      }
      if (!top || peak.horizontal > top.horizontal) top = peak
    }
    if (!top) return
    // Convert the takeaway impulse (m/s) to estimated travel in metres.
    const length = Math.min(1.12, top.speed * 0.38)
    return { axis: top.axis, length, speed, contact: fast }
  }
}
