import test from 'node:test'
import assert from 'node:assert/strict'
import { classicPower } from './src/classic.js'
import { phoneSensor, fullSweep, phonePower } from './src/motion.js'

test('Full swings use the previous length-weighted power curve', () => {
  for (const length of [0.25, 0.5, 0.75, 1]) {
    const motion = { swingArc: fullSweep * length, peak: fullSweep * 5, levelSwing: true }
    assert.equal(classicPower(motion, 0), phonePower(motion, 0))
    if (length >= 0.65) {
      assert.equal(classicPower(motion, 12), phonePower(motion, 0))
      assert.equal(classicPower(motion, 0), 0.75 * length + 0.25 * 1.15)
    }
  }
})

for (const live of [false, true]) {
  test('A stale travel estimate expires before the next ' + (live ? 'contact' : 'practice'), () => {
    const events = []
    const s = phoneSensor(o => events.push(o))
    s.setClub(0)
    let t = 0
    function move(x, ms) {
      for (let i = 0; i < ms; i += 10) {
        s.sample({ acceleration: {x, y: 0, z: 0}, rotationRate: {alpha: 0, beta: 0, gamma: 0} }, t += 10)
      }
    }
    move(0, 500)
    if (live) s.press()
    move(16, 250)
    move(-16, 250)
    assert.equal(s.pose, 85)
    move(0, 10000)
    assert.equal(s.pose, 0)
    assert.equal(s.stance(), 'ready')
    move(16, 250)
    move(-16, 250)
    assert.equal(s.pose, 85)
    assert.ok(!events.some(o => o.missed || o.hit || o.practice))
    move(-16, 250)
    move(16, 250)
    move(0, 500)
    const shots = events.filter(o => o.hit || o.practice)
    assert.equal(shots.length, 1)
    assert.ok(live ? shots[0].hit : shots[0].practice)
    assert.ok(classicPower(shots[0], 0) > 0.9)
  })
}

for (const live of [false, true]) {
  test('Classic ignores the return to rest after ' + (live ? 'a shot' : 'practice') + ' and rearms', () => {
    const events = []
    const s = phoneSensor(o => events.push(o))
    s.setClub(0)
    let t = 0
    function move(x, ms) {
      for (let i = 0; i < ms; i += 10)
        s.sample({ acceleration: { x, y: 0, z: 0 } }, t += 10)
    }
    function sweep() {
      move(8, 250)
      move(-8, 250)
      move(-12, 210)
      move(12, 210)
    }
    move(0, 400)
    if (live) s.press()
    sweep()
    assert.equal(events.filter(o => live ? o.hit : o.practice).length, 1)
    if (live) s.lift()
    events.length = 0
    // Pause at the finish, then bring the phone back in the takeaway
    // direction. The return extends beyond the initial lockout.
    move(0, 420)
    move(6, 250)
    move(-6, 250)
    assert.equal(s.stance(), 'return')
    assert.ok(!events.some(o => o.backswing || o.hit || o.practice))
    move(0, 300)
    assert.equal(s.stance(), 'ready')
    if (live) s.press()
    sweep()
    assert.equal(events.filter(o => live ? o.hit : o.practice).length, 1)
  })
}

test('Classic repeats rehearsals immediately after returning, then takes a live shot', () => {
  const events = []
  let t = 0
  const s = phoneSensor(o => events.push({ ...o, t }))
  s.setClub(0)
  function move(x, ms) {
    for (let i = 0; i < ms; i += 10)
      s.sample({ acceleration: { x, y: 0, z: 0 } }, t += 10)
  }
  function sweep() {
    move(8, 200)
    move(-8, 200)
    move(-12, 180)
    move(12, 180)
  }
  move(0, 300)
  for (let i = 1; i <= 3; i++) {
    sweep()
    const practices = events.filter(o => o.practice)
    assert.equal(practices.length, i)
    const contact = practices.at(-1).t
    if (i < 3) {
      move(6, 150)
      move(-6, 150)
      move(0, 80)
      assert.ok(!events.some(o => o.t > contact && o.backswing))
      assert.ok(t - contact < 600)
    } else {
      move(0, 150)
      assert.ok(t - contact < 400)
      s.press()
    }
    assert.equal(s.stance(), 'ready')
  }
  sweep()
  assert.equal(events.filter(o => o.hit).length, 1)
  assert.equal(events.filter(o => o.practice).length, 3)
})

function classicPhone(ci) {
  const events = []
  const phone = phoneSensor(event => events.push(event))
  phone.setClub(ci, true)
  let t = 0
  function move(x, ms) {
    for (let i = 0; i < ms; i += 10) {
      phone.sample({ acceleration: {x, y: 0, z: 0}, rotationRate: {alpha: 0, beta: 0, gamma: 0} }, t += 10)
    }
  }
  function sweep(cm, half = 250) {
    const a = cm / 100 / (half / 1000) ** 2
    move(a, half)
    move(-a, half)
  }
  move(0, 400)
  return { phone, events, move, sweep }
}

for (const ci of [9, 10, 11, 12, 13, 14]) {
  test('Short strokes use putting touch for practice and live shots with ' + ci, () => {
    for (const cm of [5, 8, 10, 28]) for (const live of [false, true]) {
      const { phone, events, move, sweep } = classicPhone(ci)
      if (live) phone.press()
      sweep(cm)
      move(0, 100)
      sweep(-cm, live ? 130 : 250)
      move(0, 300)
      const shots = events.filter(o => o.hit || o.practice)
      assert.equal(shots.length, 1, JSON.stringify({ci, cm, live}))
      assert.ok(live ? shots[0].hit : shots[0].practice)
      const power = classicPower(shots[0], ci)
      assert.ok(Math.abs(power - cm / 100) < 0.015, JSON.stringify({ci, cm, live, power}))
    }
  })
}

for (const ci of [0, 13, 14]) for (const completed of [true, false]) {
  test('Press resets ' + (completed ? 'practice recovery' : 'mid-backswing') + ' for ' + ci, () => {
    const { phone, events, move, sweep } = classicPhone(ci)
    sweep(25)
    if (completed) {
      sweep(-25)
      assert.equal(events.filter(o => o.practice).length, 1)
    } else assert.ok(phone.pose > 0)
    phone.press()
    assert.equal(phone.pose, 0)
    assert.equal(phone.stance(), 'ready')
    sweep(15)
    sweep(-15)
    move(0, 300)
    const hits = events.filter(o => o.hit)
    assert.equal(hits.length, 1)
    assert.equal(hits[0].token, events.find(o => o.arm).arm)
    const expected = ci === 0 ? 0.65 * 0.15 / 0.85 : 0.15
    assert.ok(Math.abs(classicPower(hits[0], ci) - expected) < 0.025)
  })
}

for (const ci of [0, 13, 14]) {
  test('Classic tracks the finish through a long pause, then snaps home for ' + ci, () => {
    const { phone, events, move, sweep } = classicPhone(ci)
    sweep(32, 200)
    sweep(-64, 200)
    move(0, 3000)
    assert.equal(phone.stance(), 'return')
    assert.equal(events.filter(o => o.practice).length, 1)
    const poses = events.filter(o => o.followThrough != null)
    assert.ok(poses.length > 5)
    assert.ok(poses.at(-1).followThrough > 0.25)
    events.length = 0
    sweep(30, 200)
    move(0, 50)
    assert.equal(events.filter(o => o.address).length, 1)
    assert.ok(!events.some(o => o.backswing || o.practice || o.hit))
    assert.equal(phone.stance(), 'ready')
    sweep(20, 200)
    sweep(-20, 200)
    assert.equal(events.filter(o => o.practice).length, 1)
  })
}

test('A new Classic swing can start immediately after braking without a pause', () => {
  const { phone, events, sweep } = classicPhone(0)
  sweep(32, 200)
  sweep(-64, 200)
  sweep(32, 200)
  sweep(32, 200)
  sweep(-64, 200)
  assert.equal(events.filter(o => o.address).length, 1)
  assert.equal(events.filter(o => o.practice).length, 2)
  assert.equal(phone.stance(), 'return')
})

test('Rejected practice motion cannot restart on the same moving hand', () => {
  const { phone, events, move, sweep } = classicPhone(12)
  sweep(20)
  sweep(-20)
  move(0, 250)
  assert.equal(phone.stance(), 'ready')
  events.length = 0
  // Starting forward rejects this gesture. Continuing it must remain quiet.
  move(-6, 280)
  move(6, 280)
  assert.ok(!events.some(o => o.backswing || o.missed || o.practice))
  move(0, 100)
  sweep(10)
  sweep(-10)
  assert.equal(events.filter(o => o.practice).length, 1)
})

test('Small grip adjustments do not raise a Classic wedge', () => {
  const { events, move } = classicPhone(12)
  move(0.5, 400)
  move(-0.5, 400)
  move(0, 400)
  assert.ok(!events.some(o => o.backswing || o.practice))
})

for (const live of [false, true]) {
  test('A slow takeaway and held top keep the same stroke, live=' + live, () => {
    const { phone, events, move, sweep } = classicPhone(0)
    if (live) phone.press()
    sweep(80, 1000)
    move(0, 1000)
    assert.ok(phone.pose > 70)
    assert.ok(!events.some(o => o.hit || o.practice || o.missed))
    sweep(-80, 250)
    const shots = events.filter(o => o.hit || o.practice)
    assert.equal(shots.length, 1)
    assert.ok(live ? shots[0].hit : shots[0].practice)
  })
  test('Stopping a full swing far short of address is not contact, live=' + live, () => {
    const { phone, events, move, sweep } = classicPhone(0)
    if (live) phone.press()
    sweep(50)
    sweep(-32)
    move(0, 600)
    assert.ok(!events.some(o => o.hit || o.practice))
  })
}

test('A thumb impulse cannot turn the following takeaway into a wedge hit', () => {
  const { phone, events, move, sweep } = classicPhone(12)
  phone.press()
  move(-2, 130)
  move(0, 180)
  sweep(20)
  assert.ok(!events.some(o => o.hit || o.practice))
  sweep(-20)
  assert.equal(events.filter(o => o.hit).length, 1)
  assert.ok(Math.abs(classicPower(events.find(o => o.hit), 12) - 0.2) < 0.02)
})

test('Tiny grip movement and vertical lifts cannot count as strokes', () => {
  for (const ci of [0, 12, 13, 14]) {
    const { phone, events, sweep, move } = classicPhone(ci)
    phone.press()
    sweep(2, 140)
    sweep(-2, 140)
    move(0, 200)
    assert.ok(!events.some(o => o.hit || o.practice))
    const vertical = phoneSensor(o => events.push(o))
    vertical.setClub(ci, true)
    vertical.press()
    let t = 0
    for (const z of [0, 6, -6, -6, 6, 0]) for (let i = 0; i < 25; i++)
      vertical.sample({acceleration: { x: 0, y: 0, z }}, t += 10)
    assert.ok(!events.some(o => o.hit || o.practice))
  }
})

for (const ci of [0, 13]) {
  test('Moving rehearsals show the club, repeat without settling and match live power for ' + ci, () => {
    const events = []
    const phone = phoneSensor(o => events.push(o))
    phone.setClub(ci, true)
    let time = 0
    function move(x, z, ms) {
      for (let i = 0; i < ms; i += 10) {
        phone.sample({ acceleration: { x, y: 0, z } }, time += 10)
      }
    }
    function swing(live) {
      const start = events.length
      move(-6, -4, 250)
      move(2, 1, 240)
      assert.ok(events.slice(start).some(o => o.backswing > 20))
      move(25, 18, 170)
      const shots = events.slice(start).filter(o => o.practice || o.hit)
      assert.equal(shots.length, 1)
      assert.ok(live ? shots[0].hit : shots[0].practice)
      return classicPower(shots[0], ci)
    }
    // Already moving when the controller connects, with no gyro data.
    move(1.5, 0, 300)
    const first = swing(false)
    move(1.5, 0, 750)
    assert.equal(events.filter(o => o.practice).length, 1)
    const repeat = swing(false)
    phone.press()
    const live = swing(true)
    assert.ok(Math.abs(first - repeat) < 0.05)
    assert.ok(Math.abs(live - repeat) < 0.05)
  })
}

test('Press discards the moving rehearsal before a hard forward motion', () => {
  const { phone, events } = classicPhone(0)
  let time = 400
  function move(x, z, ms) {
    for (let i = 0; i < ms; i += 10)
      phone.sample({ acceleration: { x, y: 0, z } }, time += 10)
  }
  move(-6, -4, 250)
  move(2, 1, 240)
  assert.ok(phone.pose > 20)
  phone.press()
  move(25, 18, 170)
  assert.ok(!events.some(o => o.hit || o.practice))
})

test('A moving practice swing can be followed by a gentle level rehearsal and matching shot', () => {
  const events = []
  const phone = phoneSensor(o => events.push(o))
  phone.setClub(0)
  let t = 0
  function move(x, z, ms) {
    for (let i = 0; i < ms; i += 10)
      phone.sample({ acceleration: { x, y: 0, z } }, t += 10)
  }
  move(1.5, 0, 300)
  move(-6, -4, 250)
  move(2, 1, 240)
  move(25, 18, 170)
  move(0, 0, 550)
  assert.equal(phone.stance(), 'ready')
  assert.equal(events.filter(o => o.practice).length, 1)
  function gentle() {
    move(-4, 0, 250)
    move(4, 0, 500)
    move(-4, 0, 250)
    move(0, 0, 200)
  }
  gentle()
  phone.press()
  gentle()
  const shots = events.filter(o => o.practice || o.hit)
  assert.equal(shots.length, 3)
  assert.ok(shots[1].practice && shots[2].hit)
  assert.ok(Math.abs(classicPower(shots[1], 0) - classicPower(shots[2], 0)) < 0.01)
})

test('A moving return on the finish side does not raise the club for a new rehearsal', () => {
  const events = []
  const phone = phoneSensor(o => events.push(o))
  phone.setClub(9)
  let t = 0
  function move(x, z, ms, beta = 40) {
    // Same world acceleration at either grip angle.
    const b = beta * Math.PI / 180
    phone.orient({alpha: 0, beta, gamma: 0})
    for (let i = 0; i < ms; i += 10)
      phone.sample({acceleration: {x, y: z * Math.sin(b), z: z * Math.cos(b)}}, t += 10)
  }
  move(1.5, 0, 300)
  move(-6, -4, 250)
  move(2, 1, 240)
  move(25, 18, 170)
  assert.equal(events.filter(o => o.practice).length, 1)
  events.length = 0
  move(1.5, 0, 750, -40)
  move(-6, -4, 250, -40)
  assert.ok(!events.some(o => o.backswing || o.practice))
  move(2, 1, 240)
  assert.ok(events.some(o => o.backswing > 20))
  move(25, 18, 170)
  assert.equal(events.filter(o => o.practice).length, 1)
})
