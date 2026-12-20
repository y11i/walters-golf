import test from 'node:test'
import assert from 'node:assert/strict'
import { contactSample, contactType, cupSample } from './src/contact.js'
import { clubs } from './src/clubs.js'
import { random } from './src/holes.js'

test('every club uses the intended contact sound', () => {
  for (const [i, [name]] of clubs.entries()) {
    const family = name === 'Putter' ? 'putter' : name === 'Driver' ? 'driver' : /Wood/.test(name) ? 'wood' : 'iron'
    assert.equal(contactType(i), family, name)
  }
})

for (const rate of [44100, 48000]) {
  test('contact samples start and end cleanly with a single decaying strike at ' + rate + ' Hz', () => {
    const rng = random(51)
    const noise = Float32Array.from({ length: rate }, () => 2 * rng() - 1)
    const energy = (data, a, b) =>
      Math.sqrt(
        data.slice(Math.round(a * rate), Math.round(b * rate)).reduce((sum, v) => sum + v * v, 0) /
          ((b - a) * rate),
      )
    const driver = contactSample('driver', rate, noise)
    // Check the dominant metallic pitch after the initial broadband crack.
    function magnitude(hz) {
      let x = 0, y = 0
      for (let i = Math.round(rate * 0.02); i < rate * 0.09; i++) {
        const phase = 2 * Math.PI * hz * i / rate
        x += driver[i] * Math.cos(phase)
        y += driver[i] * Math.sin(phase)
      }
      return Math.hypot(x, y)
    }
    assert.ok(magnitude(4275) > 5 * magnitude(3595))
    assert.ok(energy(driver, 0.18, 0.22) < 0.005)
    for (const type of ['driver', 'wood', 'iron', 'putter']) {
      const data = contactSample(type, rate, noise)
      assert.equal(Math.abs(data[0]), 0)
      assert.equal(Math.abs(data.at(-1)), 0)
      assert.ok(data.every((v) => Math.abs(v) < 1))
      const attack = energy(data, 0, 0.025),
        tail = energy(data, 0.05, 0.075)
      assert.ok(attack > 0.1 && attack > tail * 1.5, type)
      assert.ok(energy(data, 0.15, 0.19) < tail * 0.32, type)
    }
  })
}

test('cup audio has a hollow drop and diminishing rebounds without clipping', () => {
  for (const rate of [44100, 48000]) {
    const rng = random(621)
    const data = cupSample(
      rate,
      Float32Array.from({ length: rate }, () => rng() * 2 - 1),
    )
    const peak = (a, b) => Math.max(...data.slice(a * rate, b * rate).map(Math.abs))
    assert.ok(data.every((v) => Math.abs(v) < 1 && Number.isFinite(v)))
    assert.ok(peak(0, 0.04) > 0.4)
    assert.ok(peak(0.093, 0.12) > peak(0.168, 0.2))
    assert.ok(peak(0.168, 0.2) > peak(0.209, 0.23))
    assert.ok(peak(0.4, 0.49) < 0.002)
    assert.equal(Math.abs(data.at(-1)), 0)
  }
})
