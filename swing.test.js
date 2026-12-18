import test from 'node:test'
import assert from 'node:assert/strict'
import { chargePower, maxPower, meterPower, safePower, percent, resolveSwing, spread } from './src/swing.js'
import { defaults, power } from './src/motion.js'
import { simulate } from './src/physics.js'
import { holes } from './src/holes.js'
import { backswingAngle, swingAngle } from './src/swing.js'
import { contactMs, phoneContactMs } from './src/shotTime.js'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)

test('phone swings finish from the current pose while other swings wind up to impact', () => {
  for (const putt of [false, true]) {
    const pose = backswingAngle(18, putt)
    near(swingAngle(0, 1, putt, pose), pose)
    assert.ok(swingAngle(50, 1, putt, pose) < pose)
    near(swingAngle(phoneContactMs, 1, putt, pose), 0)
    assert.ok(swingAngle(phoneContactMs + 50, 1, putt, pose) < 0)

    near(swingAngle(0, 1, putt, null), 0)
    assert.ok(swingAngle(220, 1, putt, null) > 0)
    near(swingAngle(contactMs, 1, putt, null), 0)
  }
})

test('a standard swing accelerates to 100% in 1.35 seconds and stays accurate through 105%', () => {
  const noDraw = () => assert.fail('unexpected random shot')
  for (const [ms, expected] of [
    [675, 0.4375],
    [1350, 1],
    [1404, 1.05],
  ]) {
    for (const practice of [false, true]) {
      const p = chargePower(ms, 0, practice)
      near(p, expected)
      assert.equal(resolveSwing(p, 0, noDraw).miss, 0)
    }
  }
  near(chargePower(1458, 0, false), 1.1)
  near(chargePower(1512, 0, false), 1.15)
  near(chargePower(1674, 0, false), 1)
  near(chargePower(1674, 0, true), 1.15)
  assert.ok(spread(1.05001) > 0)
})

test('phone power reaches the same safe boundary and overswing cap at different effort settings', () => {
  for (const effort of [0.5, 1, 1.4, 2]) {
    const curve = defaults.map((v) => v * effort)
    for (const [speed, pct] of [
      [850, 100],
      [894, 105],
      [938, 110],
      [982, 115],
      [1700, 115],
    ]) {
      const p = power(speed * effort, curve)
      near(p, pct / 100)
      assert.equal(percent(p), 100)
      if (pct <= 105) assert.equal(resolveSwing(p, 7, () => 0).miss, 0)
    }
  }
})

test('a single draw sends a 110% shot up to 4 degrees either way and a 115% shot up to 8', () => {
  for (const [p, limit] of [
    [1.1, 4],
    [1.15, 8],
    [2, 8],
  ]) {
    for (const sample of [0, 0.25, 0.5, 0.75, 1]) {
      let calls = 0
      const shot = resolveSwing(p, 0, () => {
        calls++
        return sample
      })
      assert.equal(calls, 1)
      near(shot.miss, (sample * 2 - 1) * limit)
      assert.ok(shot.power <= maxPower)
    }
  }
})

test('extra power carries farther with no added drift through 105%, then can miss on either side', () => {
  const h = { ...holes[1], wind: [0, 0], lakes: [] }
  const hit = (p, u) => {
    const shot = resolveSwing(p, 7, () => u)
    const actual = simulate(h, 0, h.length, shot.miss, 7, shot.power)
    assert.ok(actual.impacts.length)
    return actual.path[actual.impacts[0].index]
  }
  const normal = hit(1, 0),
    safe = hit(safePower, 1),
    left = hit(maxPower, 0),
    right = hit(maxPower, 1)
  near(safe.x, 0)
  assert.ok(safe.z < normal.z && left.z < safe.z && right.z < safe.z)
  assert.ok(left.x < 0 && right.x > 0)
})

test('the putter stays on the original 100% clock and cannot overswing', () => {
  const ci = 14
  near(chargePower(1900, ci, false), 1)
  near(chargePower(2090, ci, false), 0.9)
  assert.deepEqual(
    resolveSwing(1.15, ci, () => assert.fail()),
    { power: 1, miss: 0 },
  )
})

test('the meter and practice marker fill the full scale and stop at 100% while the swing keeps charging', () => {
  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    assert.equal(meterPower(p), p)
    assert.equal(percent(p), p * 100)
  }
  for (const ms of [1350, 1404, 1458, 1512, 1566, 1620, 1674]) {
    const power = chargePower(ms, 0, false)
    assert.equal(meterPower(power), 1)
    assert.equal(percent(power), 100)
    assert.equal(spread(power) > 0, ms > 1404 && ms < 1620)
  }
  assert.ok(meterPower(chargePower(1675, 0, false)) < 1)
})

test('practice matches the rising meter and the return retraces it for every non-putter', () => {
  for (let ci = 0; ci < 14; ci++) {
    for (let ms = 0; ms <= 1512; ms += 7) {
      const p = chargePower(ms, ci, false)
      near(p, chargePower(ms, ci, true))
      near(p, chargePower(3024 - ms, ci, false))
    }
    near(chargePower(3024, ci, true), maxPower)
    near(chargePower(3024, ci, false), 0)
  }
})
