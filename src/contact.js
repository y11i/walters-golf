import { isPutt } from './clubs.js'

export const contactType = (ci) => (isPutt(ci) ? 'putter' : ci === 0 ? 'driver' : ci < 3 ? 'wood' : 'iron')

const tau = 2 * Math.PI
// Short, independently damped resonances. The low body relaxes in pitch as
// the face unloads, while the brighter frequencies decay at different rates.
function mode(t, hz, decay, bend = 0) {
  const phase = t + bend * 0.004 * (1 - Math.exp(-t / 0.004))
  return Math.sin(tau * hz * phase) * Math.exp(-t / decay)
}

export function contactSample(type, rate, noise) {
  const driver = type === 'driver',
    wood = driver || type === 'wood',
    iron = type === 'iron'
  const sample = new Float32Array(Math.ceil((driver ? 0.88 : wood ? 0.42 : iron ? 0.31 : 0.2) * rate))
  // A narrow band of noisy resonance keeps the face from sounding like a bell.
  const radius = Math.exp(-Math.PI * 360 / rate)
  const feedback = 2 * radius * Math.cos(tau * 4235 / rate)
  let face1 = 0, face2 = 0
  let low = 0,
    high = 0
  for (let i = 0; i < sample.length; i++) {
    const t = i / rate
    // Broadband compression at contact, with a lower brush of turf for irons.
    const center = (wood ? 1400 : iron ? 540 : 750) + 3200 * Math.exp(-t / 0.015)
    low += (noise[i] - low) * (1 - Math.exp((-tau * center * 0.35) / rate))
    high += (noise[i] - high) * (1 - Math.exp((-tau * center * 2.35) / rate))
    const air = high - low
    let value
    if (driver) {
      const ring = feedback * face1 - radius * radius * face2 + (1 - radius) * noise[i]
      face2 = face1
      face1 = ring
      const snap = air * (2.45 * Math.exp(-t / 0.004) + 0.65 * Math.exp(-t / 0.018))
      const body =
        0.49 * mode(t, 158, 0.016, 1.1) +
        0.55 * mode(t, 415, 0.012, 0.58) +
        0.36 * mode(t, 1035, 0.009, 0.29)
      const face =
        4.8 * ring * Math.exp(-t / 0.029) +
        0.21 * mode(t, 3480, 0.013, 0.04) +
        0.26 * mode(t, 4020, 0.021, 0.012) +
        0.25 * mode(t, 4275, 0.044, 0.01) +
        0.29 * mode(t, 4430, 0.024) +
        0.23 * mode(t, 6280, 0.017) +
        0.15 * mode(t, 8585, 0.015)
      value = snap + body + face
    } else if (wood) {
      // A quick crack, then a single subdued metallic ring.
      value =
        1.65 * air * Math.exp(-t / 0.009) +
        0.55 * mode(t, 418, 0.012, 0.42) +
        0.32 * mode(t, 877, 0.01, 0.18) +
        0.24 * mode(t, 2290, 0.033) +
        0.17 * mode(t, 3187, 0.023) +
        0.11 * mode(t, 4025, 0.018) +
        0.085 * mode(t, 2364, 0.043)
    } else if (iron) {
      const brush = (1 - Math.exp(-t / 0.009)) * Math.exp(-t / 0.047)
      value =
        air * (1.36 * Math.exp(-t / 0.006) + 1.52 * brush) +
        0.64 * mode(t, 302, 0.014, 0.54) +
        0.32 * mode(t, 692, 0.011, 0.23) +
        0.19 * mode(t, 1260, 0.009) +
        0.12 * mode(t, 3025, 0.007)
    } else {
      // Soft ball compression against a milled face. Keep just a hint of the bright edge.
      value =
        0.7 * mode(t, 443, 0.014, 0.22) +
        0.34 * mode(t, 819, 0.009, 0.15) +
        0.17 * mode(t, 1702, 0.018) +
        0.12 * mode(t, 2660, 0.008) +
        0.75 * air * Math.exp(-t / 0.006)
    }
    const attack = 1 - Math.exp(-t / 0.00036)
    const fade = Math.min(1, (sample.length - 1 - i) / (0.008 * rate))
    sample[i] = Math.tanh(value) * attack * fade
  }
  return sample
}

// Liner, bottom and two diminishing rebounds, all in the same resonant cavity.
// Times are relative to the first contact inside the cup.
export function cupSample(rate, noise) {
  const out = new Float32Array(Math.ceil(0.49 * rate))
  for (const [start, level, tuning] of [
    [0, 0.68, 1.14],
    [0.093, 1, 0.88],
    [0.168, 0.48, 1.05],
    [0.209, 0.23, 0.96],
  ]) {
    const first = Math.round(start * rate)
    for (let i = first; i < out.length; i++) {
      const t = (i - first) / rate
      const hit =
        0.54 * mode(t, 635 * tuning, 0.014, 0.12) +
        0.31 * mode(t, 1540 * tuning, 0.013) +
        0.22 * mode(t, 2592 * tuning, 0.008) +
        0.66 * noise[i] * Math.exp(-t / 0.003)
      const hollow = 0.46 * mode(t, 354, 0.031) + 0.28 * mode(t, 973, 0.022) + 0.15 * mode(t, 1890, 0.018)
      out[i] +=
        level *
        Math.tanh(hit + hollow) *
        (1 - Math.exp(-t / 0.00038)) *
        Math.min(1, (out.length - i - 1) / (0.01 * rate))
    }
  }
  return out
}
