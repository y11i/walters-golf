export const contactMs = 345
export const phoneContactMs = 100

// Convert a physics step to elapsed playback time for effects and sound.
export function eventTime(f, index) {
  if (index <= f.rollAt) return (f.airTime * index) / Math.max(1, f.rollAt)
  return f.airTime + ((f.dur - f.airTime) * (index - f.rollAt)) / (f.path.length - 1 - f.rollAt)
}
