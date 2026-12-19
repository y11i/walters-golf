// Signed travel in metres along the shot axis. Positive is past the ball.
// Keep this integration separate from the next takeaway and its power.
export function followThrough(position, velocity, scale) {
  let distance = position
  let speed = velocity
  let top = Math.max(0, distance)
  let returning = false
  let still = 0
  let movingTime = 0
  let age = 0
  let braking = 0
  const zone = scale * 0.12
  return function advance(acceleration, resting, dt) {
    age += dt
    still = resting ? still + dt : 0
    // At the finish, damp the impact velocity left by an imperfect axis.
    // A second acceleration pulse toward the ball can now reverse it.
    if (!returning && speed > 0 && distance > 0 && Math.abs(acceleration) < 4) speed *= Math.exp(-3 * dt)
    speed += acceleration * dt
    if (top > 0.015 && acceleration > 0.8 && speed < 0.35) braking += dt
    // Stop residual velocity from lifting the club while holding the finish.
    if (still >= 0.06) speed = 0
    distance += speed * dt
    top = Math.max(top, distance)
    if (speed < -0.06 && top - distance > 0.008) returning = true

    const remaining = Math.max(0, distance)
    const near = remaining <= Math.min(zone, top * 0.12)
    const stopped = still >= 0.04
    // Suppress the end of the return even when the integral crosses zero
    // early. Only a braking or settled hand can start the next takeaway.
    const braked = braking >= 0.02 && Math.abs(speed) < 0.035
    const home = (returning && near && distance >= -zone && (braked || (resting && speed >= -0.08))) ||
      (stopped && ((returning && top - distance >= top * 0.55) || braking >= 0.04))
    const shortFinish = stopped && top < 0.015 && Math.abs(speed) < 0.08
    // A stationary, confidently tracked finish may be held. Budget the
    // fallback for motion where no usable return could be established.
    const holding = still > 0.1 && !returning && distance > zone
    if (!holding) movingTime += dt
    const lost = (movingTime >= 1.65 && stopped) || movingTime >= 2.6 || age >= 5
    return {
      pose: returning && near ? 0 : Math.min(1, remaining / scale),
      done: home || shortFinish || lost,
    }
  }
}

// Contact commits a complete forward arc. The phone can hold the finish
// longer, but a short physical stroke cannot cancel the visible swing.
export function finishPose(impactAt, putt, power, practice = false) {
  const peakAt = impactAt + (putt ? 155 : 220)
  const amplitude = -2.2 * (putt ? 0.19 : 1) * (0.43 + 0.57 * Math.min(1, power))
  const duration = putt ? 185 : 285
  // A drifting phone can miss address between rehearsals. Finish the
  // visible arc independently so the next takeaway starts from neutral.
  let releaseAt = practice ? peakAt + 90 : Infinity
  function release(now) {
    releaseAt = Math.min(releaseAt, Math.max(peakAt, now))
  }
  function sample(now) {
    if (now < impactAt) return null
    if (now < peakAt) return amplitude * Math.sin(Math.PI / 2 * (now - impactAt) / (peakAt - impactAt))
    const u = Math.max(0, Math.min(1, (now - releaseAt) / duration))
    return amplitude * (1 - u * u * (3 - 2 * u))
  }
  return { release, sample }
}
