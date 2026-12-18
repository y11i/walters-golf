// Critically damped display spring. It only affects the rendered club.
export function visualSwing() {
  let value = 0, velocity = 0, target = 0
  function reset(from = 0) {
    value = from
    velocity = target = 0
  }
  function update(input, seconds) {
    const dt = Math.min(0.05, Math.max(0, seconds))
    // Ignore tiny pose changes while preserving a clean return to address.
    if (!input || !target || Math.abs(input - target) > 0.018) target = input
    const frequency = 19
    const offset = value - target
    const impulse = velocity + frequency * offset
    const decay = Math.exp(-frequency * dt)
    value = target + (offset + impulse * dt) * decay
    velocity = (velocity - frequency * impulse * dt) * decay
    if (!target && Math.abs(value) < 0.001) {
      value = 0
      velocity = 0
    }
    return value
  }
  return { update, reset }
}
