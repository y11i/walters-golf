import test from 'node:test'
import assert from 'node:assert/strict'
import { phoneSensor } from './src/motion.js'
import { classicPower } from './src/classic.js'

function handset(ci = 7, interval = 10) {
  let t = 0
  const events = []
  const phone = phoneSensor(event => events.push(event))
  phone.setClub(ci)
  function move(gamma, force, ms) {
    for (let elapsed = 0; elapsed < ms; elapsed += interval) {
      phone.sample({
        acceleration: { x: force, y: 0, z: 0 },
        rotationRate: { alpha: 0, beta: 0, gamma },
      }, t += interval)
    }
  }
  move(0, 0, 100)
  move(1, 0, 100)
  function swing(sign = 1, force = 20, rate = 220) {
    move(-sign * rate, 5, 400)
    move(0, 0, 80)
    move(sign * 380, force, 250)
    move(0, 0, 550)
  }
  return { move, swing, phone, events, shots: () => events.filter(e => e.practice != null || e.hit != null) }
}

test('Both swing directions produce identical practice and live results at common sensor rates', () => {
  for (const interval of [8, 16, 33]) for (const sign of [-1, 1]) for (const ci of [0, 7, 13, 14]) {
    const { swing, phone, shots, events } = handset(ci, interval)
    swing(sign)
    phone.press()
    swing(sign)
    swing(sign)
    const [practice, live] = shots()
    assert.equal(shots().length, 2)
    assert.ok(practice.practice && live.hit && live.arcDegrees > 0)
    assert.equal(live.token, events.find(e => e.arm).arm)
    assert.equal(classicPower(practice, ci), classicPower(live, ci))
    phone.lift()
    swing(sign)
    assert.equal(shots().length, 3)
  }
})

test('A held practice club clears and the next chip can register without a pad press', () => {
  const { move, swing, phone, shots, events } = handset(13)
  move(-300, 6, 700)
  assert.equal(phone.pose, 85)
  move(0, 0.2, 1600)
  assert.equal(phone.pose, 0)
  assert.equal(events.filter(e => e.backswing != null).at(-1).backswing, 0)
  assert.equal(shots().length, 0)
  swing()
  swing()
  assert.equal(shots().length, 2)
})

test('Return acceleration and rotation can peak on different frames', () => {
  const { move, shots } = handset()
  for (let i = 0; i < 4; i++) {
    move(-220, 7, 500)
    move(260, 1, 100)
    move(110, 22, 120)
    move(0, 0, 650)
  }
  assert.equal(shots().length, 4)
})

test('Rehearsals reject pickup, wrist rotation alone, spikes and a cancelled live swing', () => {
  const { move, phone, shots } = handset()
  move(0, 12, 500)
  move(-240, 0, 400)
  move(300, 0, 400)
  move(-500, 50, 10)
  move(500, 50, 10)
  move(0, 0, 500)
  phone.press()
  move(-220, 6, 300)
  phone.lift()
  move(400, 30, 300)
  move(0, 0, 2000)
  assert.equal(shots().length, 0)
  assert.equal(phone.pose, 0)
})

test('Return effort controls the result and a short takeaway limits a forceful stroke', () => {
  const { swing, shots } = handset()
  swing(1, 10)
  swing(1, 28)
  swing(1, 28, 80)
  const [soft, fast, short] = shots().map(o => classicPower(o, 7))
  assert.ok(fast > soft && soft > short && short < 0.4)
})
