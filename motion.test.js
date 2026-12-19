import test from 'node:test'
import assert from 'node:assert/strict'
import {
  phoneSensor,
  sensor,
  defaults,
  power,
  phonePower,
  controllerCurve,
  faceOffset,
  screenUp,
  practiceSwingLockMs,
} from './src/motion.js'
function setup(ms = 16) {
  let t = 100,
    out = []
  const s = sensor((o) => out.push(o), defaults)
  function move(v, duration) {
    for (let i = 0; i < Math.round(duration / ms); i++) s.sample([0, v, 0], (t += ms))
  }
  function swing(v) {
    move(0, 650)
    move(65, 190)
    move(-v, 220)
    move(0, 260)
  }
  const events = () => out.filter((o) => o.practice !== undefined || o.hit !== undefined)
  return { out, s, move, swing, events }
}
test('quiet, pickup, one-way movement and regrips never move the meter', () => {
  const { out, move, events } = setup()
  move(0, 300)
  move(500, 16)
  move(0, 300)
  move(115, 230)
  move(0, 1900)
  move(44, 48)
  move(-42, 48)
  move(0, 500)
  assert(!out.some((o) => 'meter' in o))
  assert.equal(events().length, 0)
})
test('an armed phone previews the rising, held and returning arc before reporting impact', () => {
  const { out, s, move, events } = setup()
  const poses = () => out.flatMap((o) => o.backswing === undefined ? [] : [o.backswing])
  move(0, 300)
  s.press()
  move(150, 330)
  assert(poses().length >= 3)
  assert(poses()[0] < poses().at(-1))
  move(0, 280)
  assert.equal(poses().at(-1), poses().at(-2))
  assert.equal(events().length, 0)

  const top = poses().at(-1)
  move(-350, 100)
  assert(poses().at(-1) < top)
  assert.equal(events().length, 0)
  move(-350, 120)
  move(0, 200)
  assert.equal(events().length, 1)
  assert.ok(events()[0].hit > 0)
  assert.ok(poses().every((pose) => pose > 0 && pose <= 85))
})
test('a rehearsal pose clears when the player waits too long at the top', () => {
  const { out, move, events } = setup()
  move(0, 300)
  move(150, 300)
  assert(out.some((o) => o.backswing > 0))
  move(0, 1000)
  assert.equal(out.filter((o) => 'backswing' in o).at(-1).backswing, 0)
  assert.equal(events().length, 0)
})
for (const ms of [8, 16, 20, 33])
  test('one result at each effort and one hit per press at ' + ms + 'ms', () => {
    const { s, events, swing } = setup(ms)
    for (let v of [...defaults, 340]) swing(v)
    assert.deepEqual(
      events().map((o) => Math.round(o.practice * 100)),
      [20, 50, 100, 42],
    )
    s.press()
    swing(410)
    swing(850)
    assert.deepEqual(
      events()
        .filter((o) => o.hit)
        .map((o) => Math.round(o.hit * 100)),
      [50],
    )
  })
test('fast backswing, spike and follow-through cannot overwrite forward result', () => {
  const { move, events } = setup()
  move(0, 300)
  move(750, 160)
  move(-310, 96)
  move(-2200, 16)
  move(-310, 128)
  move(0, 200)
  move(600, 125)
  move(0, 800)
  assert.equal(events().length, 1)
  assert(Math.abs(events()[0].practice - power(310, defaults)) < 0.01)
})
test('early release cancels a live swing', () => {
  const { s, events, move } = setup()
  s.press()
  move(0, 350)
  move(85, 190)
  s.cancel()
  move(-350, 190)
  move(0, 500)
  assert.equal(events().length, 0)
})
test('one result after deceleration without waiting for a still finish', () => {
  const { move, events } = setup()
  move(0, 500)
  move(110, 200)
  move(-410, 200)
  move(-65, 170)
  assert.equal(events().length, 1)
  move(0, 150)
  move(180, 300)
  move(-250, 210)
  move(0, 125)
  assert.equal(events().length, 1)
  move(0, 500)
  assert.equal(events().length, 1)
  assert.equal(Math.round(events()[0].practice * 100), 50)
})

test('practice swings can be repeated after the short recovery window', () => {
  const { move, events } = setup()
  const rehearsal = () => {
    move(140, 220)
    move(-410, 210)
    move(0, 80)
  }
  move(0, 400)
  rehearsal()
  assert.equal(events().length, 1)
  move(0, practiceSwingLockMs + 420)
  rehearsal()
  assert.equal(events().length, 2)
})
test('immediate compact swing after thumb down, without a second pause', () => {
  const { s, move, events } = setup()
  move(0, 300)
  s.press()
  move(65, 96)
  move(-230, 128)
  move(55, 320)
  assert.equal(events().length, 1)
  assert(events()[0].hit > 0)
})
test('a slight off-axis start does not fix the entire swing direction', () => {
  let t = 0,
    out = []
  const s = sensor((o) => out.push(o), defaults)
  for (const [v, n] of [
    [[0, 0, 0], 20],
    [[55, 0, 0], 4],
    [[0, 80, 0], 9],
    [[0, -340, 40], 10],
    [[0, -45, 0], 18],
  ]) {
    for (let i = 0; i < n; i++) s.sample(v, (t += 16))
  }
  assert.equal(out.filter((o) => o.practice).length, 1)
})
test('effort changes distance but never the timing or count of detections', () => {
  const readings = [0.5, 1, 2].map((k) => {
    let t = 0,
      out = []
    const s = sensor(
      (o) => {
        if (o.practice) out.push([t, o.practice])
      },
      defaults.map((v) => v * k),
    )
    for (const [v, n] of [
      [0, 20],
      [65, 6],
      [-300, 9],
      [-55, 20],
    ])
      for (let i = 0; i < n; i++) s.sample([0, v, 0], (t += 16))
    assert.equal(out.length, 1)
    return out[0]
  })
  assert.equal(new Set(readings.map((r) => r[0])).size, 1)
  assert(readings[0][1] > readings[1][1] && readings[1][1] > readings[2][1])
})

for (const ms of [8, 16, 20, 33])
  test('wrist preload, backswing and pause never fire early at ' + ms + 'ms', () => {
    const { s, move, events } = setup(ms)
    move(0, 360)
    s.press()
    move(-57, 68)
    move(180, 350)
    move(0, 430)
    assert.equal(events().length, 0)
    move(-410, 245)
    move(0, 250)
    assert.deepEqual(
      events().map((o) => Math.round(o.hit * 100)),
      [50],
    )
  })
test('a short reversal at the top is ignored, even after deceleration', () => {
  const { s, move, events } = setup()
  move(0, 400)
  s.press()
  move(195, 395)
  move(-95, 100)
  move(0, 280)
  assert.equal(events().length, 0)
  move(100, 90)
  move(-410, 210)
  move(0, 200)
  assert.equal(events().length, 1)
  assert.equal(Math.round(events()[0].hit * 100), 50)
})
test('a rehearsal identifies a longer forward waggle before the actual backswing', () => {
  const { s, swing, move, events } = setup()
  swing(330)
  move(0, 700)
  s.press()
  move(-92, 135)
  move(150, 360)
  move(0, 220)
  assert.equal(events().length, 1)
  move(-410, 210)
  move(0, 170)
  assert.equal(events().length, 2)
  assert.equal(Math.round(events()[1].hit * 100), 50)
})
test('sideways wrist roll during backswing cannot score as forward motion', () => {
  const out = [],
    s = sensor((o) => out.push(o), defaults)
  let t = 0
  for (const [v, n] of [
    [[0, 0, 0], 20],
    [[0, 145, 0], 18],
    [[120, -39, 0], 16],
    [[0, 0, 0], 20],
  ])
    for (let i = 0; i < n; i++) s.sample(v, (t += 16))
  assert.ok(!out.some((o) => 'practice' in o))
})

test('the phone and host share a fixed 140% effort scale', () => {
  assert.ok(Object.isFrozen(controllerCurve))
  assert.equal(power(217, controllerCurve), 0.2)
  assert.equal(power(574, controllerCurve), 0.5)
  assert.equal(power(1190, controllerCurve), 1)
})

function replay(back, forward, { gyro = true, armed = false, ms = 16, finish = forward } = {}) {
  let t = 0
  const out = []
  const s = sensor(o => out.push(o), controllerCurve)
  function move(v, duration) {
    for (let i = 0; i < Math.round(duration / ms); i++) s.sample(v, t += ms, gyro)
  }
  if (armed) s.press()
  move([0, 0, 0], 300)
  move(back, 400)
  move(forward, 160)
  move(finish, 100)
  move([0, 0, 0], 200)
  return out.filter(o => o.retry || o.hit || o.practice)
}

for (const ms of [8, 16, 20, 33]) {
  test('twist at address steers practice and live shots without boosting power at ' + ms + 'ms', () => {
    const [right] = replay([0, 150, 0], [0, -500, 125], { ms, finish: [0, -500, -300] })
    const [left] = replay([0, 150, 0], [0, -500, -125], { ms, armed: true })
    assert.equal(right.practice, left.hit)
    assert.equal(right.practice, power(500, controllerCurve))
    assert.ok(Math.abs(faceOffset(right.twist) - 2) < 0.1)
    assert.ok(Math.abs(faceOffset(left.twist) + 2) < 0.1)
  })
}
test('retracing a tilted grip is square and steering is bounded', () => {
  const [shot] = replay([0, 150, 60], [0, -500, -200])
  assert.ok(Math.abs(shot.twist) < 0.01)
  assert.equal(faceOffset(4), 0)
  assert.equal(faceOffset(85), 4)
  assert.equal(faceOffset(-85), -4)
  assert.equal(faceOffset(undefined), 0)
})
test('sideways swipes and pure rolls retry, accelerometer fallback stays power-only', () => {
  assert.deepEqual(replay([0, 150, 0], [480, -300, 0], {armed: true}), [{retry: true}])
  assert.deepEqual(replay([0, 0, 150], [0, 0, -500]), [{retry: true}])
  const [shot] = replay([0, 0, 150], [0, 0, -500], {gyro: false})
  assert.equal(shot.practice, power(500, controllerCurve))
  assert.equal(shot.twist, undefined)
})

test('address accepts screen up and a natural tilt, rejects vertical and face down', () => {
  assert.equal(screenUp(0, 0), true)
  assert.equal(screenUp(-40, 15), true)
  assert.equal(screenUp(0, 85), false)
  assert.equal(screenUp(90, 0), false)
  assert.equal(screenUp(180, 0), false)
  assert.equal(screenUp(null, 0), null)
})

for (const armed of [false, true]) {
  test('screen-up start required only before takeaway for ' + (armed ? 'shots' : 'practice'), () => {
    const out = []
    const s = sensor(o => out.push(o), controllerCurve)
    let t = 0
    function move(v, n, up = false) {
      for (let i = 0; i < n; i++) s.sample([v, 0, 0], t += 16, true, up)
    }
    if (armed) s.press()
    move(0, 30)
    assert.equal(s.stance(), 'tilt')
    move(160, 20)
    move(-500, 16)
    move(0, 20)
    assert.ok(!out.some(o => o.hit || o.practice || o.backswing))
    move(0, 5, true)
    assert.equal(s.stance(), 'settle')
    move(0, 12, true)
    assert.equal(s.stance(), 'ready')
    move(160, 5, true)
    assert.equal(s.stance(), 'swing')
    move(160, 15)
    move(-500, 16)
    move(0, 20)
    assert.equal(out.filter(o => armed ? o.hit : o.practice).length, 1)
  })
}

for (const ms of [8, 16, 20, 33]) {
  test('registers through address before deceleration at ' + ms + 'ms', () => {
    const { s, move, events } = setup(ms)
    s.press()
    move(0, 320)
    move(200, 400)
    move(-800, 160)
    assert.equal(events().length, 1)
    assert.equal(events()[0].peak.toFixed(1), '800.0')
    move(-900, 120)
    s.lift()
    assert.equal(events().length, 1)
  })
}

test('lift commits a fast crossing but preserves early cancellation', () => {
  for (const [duration, count] of [[48, 0], [96, 1]]) {
    const { s, move, events } = setup()
    s.press()
    move(0, 320)
    move(180, 400)
    move(-1000, duration)
    assert.equal(events().length, 0)
    s.lift()
    assert.equal(events().length, count)
    if (count) assert.ok(events()[0].hit)
  }
})

test('screen-up swings tolerate a rolling grip and a curved return', () => {
  for (const [back, forward] of [
    [[40, 0, 200], [-160, 0, -800]],
    [[200, 0, 0], [-400, 0, 650]],
  ]) {
    let t = 0
    const out = []
    const s = sensor(o => out.push(o), controllerCurve)
    s.press()
    for (const [v, n, up] of [[[0, 0, 0], 20, true], [back, 25, false], [forward, 16, false]]) {
      for (let i = 0; i < n; i++) s.sample(v, t += 16, true, up)
    }
    assert.ok(out.some(o => o.backswing))
    assert.equal(out.filter(o => o.hit).length, 1)
  }
})

function pendulum(ms, arc, duration, armed, returnFraction = 1) {
  const out = []
  const s = sensor(o => out.push(o), controllerCurve)
  s.setPutting(true)
  let t = 0
  const sample = v => s.sample([0, 0, v], t += ms, true, true)
  const pause = length => {
    for (let i = 0; i < length / ms; i++) sample(0)
  }
  function sweep(degrees) {
    const count = Math.round(duration / ms)
    for (let i = 0; i < count; i++) {
      const delta = Math.cos(Math.PI * i / count) - Math.cos(Math.PI * (i + 1) / count)
      sample(degrees * delta * 500 / ms)
    }
  }
  pause(400)
  if (armed) s.press()
  sweep(arc)
  pause(260)
  assert.ok(!out.some(o => o.hit || o.practice))
  sweep(-arc * returnFraction)
  pause(180)
  s.lift()
  return out.filter(o => o.hit || o.practice)
}

for (const ms of [8, 16, 20, 33]) {
  test('smooth phone putts use length at different tempos, including a pause at ' + ms + 'ms', () => {
    const slow = pendulum(ms, 7, 900, true)
    const fast = pendulum(ms, 7, 380, false)
    assert.equal(slow.length, 1)
    assert.equal(fast.length, 1)
    assert.ok(Math.abs(slow[0].hit - 7 / 84) < 0.025)
    assert.ok(Math.abs(fast[0].practice - slow[0].hit) < 0.025)
    assert.ok(slow[0].peak < 15)
    assert.ok(Math.abs(pendulum(ms, 42, 700, true)[0].hit - 0.5) < 0.01)
    assert.ok(Math.abs(pendulum(ms, 56, 700, true)[0].hit - 2 / 3) < 0.01)
    assert.equal(pendulum(ms, 90, 700, true)[0].hit, 1)
  })
}

test('tap-ins register, waggles and partial returns do not', () => {
  assert.equal(pendulum(16, 3, 500, true).length, 1)
  assert.equal(pendulum(16, 1.5, 300, true).length, 0)
  assert.equal(pendulum(16, 8, 600, true, 0.45).length, 0)
})

test('club changes clear an unfinished putt and restore full swing thresholds', () => {
  const { s, move, swing, events } = setup()
  s.setPutting(true)
  move(0, 400)
  move(15, 500)
  assert.equal(s.stance(), 'swing')
  s.setPutting(false)
  move(-15, 500)
  move(0, 400)
  move(15, 500)
  move(-15, 500)
  assert.equal(events().length, 0)
  swing(410)
  assert.equal(events().length, 1)
  assert.equal(events()[0].practice, 0.5)
  assert.equal(events()[0].puttArc, undefined)
})

test('a curved takeaway and return register once without a fixed reversal axis', () => {
  for (const armed of [true, false]) {
    const out = []
    const s = sensor(o => out.push(o), controllerCurve)
    let t = 0
    function move(v, n, up = false) {
      for (let i = 0; i < n; i++) s.sample(v, t += 16, true, up)
    }
    if (armed) s.press()
    move([0, 0, 0], 30, true)
    const path = Array.from({ length: 20 }, (_, i) => {
      const theta = 195 * i / 19 * Math.PI / 180
      return [170 * Math.cos(theta), 170 * Math.sin(theta), 0]
    })
    for (const v of path) move(v, 2)
    move([0, 0, 0], 8)
    assert.ok(out.some(o => o.backswing))
    assert.ok(!out.some(o => o.hit || o.practice || o.retry))
    for (const v of path.reverse()) move(v.map(x => -2 * x), 1)
    move([0, 0, 0], 20, true)
    const shots = out.filter(o => o.hit || o.practice)
    assert.equal(shots.length, 1)
    assert.ok(shots[0].curved)
    assert.ok(shots[0].peak > 280)
    assert.equal(!!shots[0].hit, armed)
  }
})

test('a verified screen-up start allows a long-axis swing and reports a missed return', () => {
  for (const through of [true, false]) {
    const out = []
    const s = sensor(o => out.push(o), controllerCurve)
    let t = 0
    const move = (v, n, up) => {
      for (let i = 0; i < n; i++) s.sample([0, 0, v], t += 16, true, up)
    }
    move(0, 25, true)
    s.press()
    move(300, 16, false)
    move(0, 10, false)
    if (through) move(-600, 10, true)
    s.lift()
    assert.equal(out.filter(o => o.hit).length, Number(through))
    assert.equal(out.some(o => o.missed), !through)
  }
})

test('a gentle takeaway works for putters and regular clubs after a brief setup', () => {
  for (const putt of [true, false]) {
    const out = []
    const s = sensor(o => out.push(o), controllerCurve)
    s.setPutting(putt)
    s.press()
    let t = 0
    const move = (speed, count) => {
      for (let i = 0; i < count; i++) s.sample([0, speed, 0], t += 16, true, true)
    }
    move(0, 11)
    move(putt ? 3 : 25, 55)
    assert.ok(out.some(o => o.backswing > 0))
    if (putt) move(0, 60)
    move(putt ? -3 : -180, 55)
    assert.equal(out.filter(o => o.hit).length, 1)
  }
})

test('legacy non-putt speed readings reach full power at 851 degrees per second', () => {
  for (const ci of Array.from({length: 14}, (_, i) => i)) {
    assert.equal(phonePower({ peak: 574 }, ci), 0.69)
    // 815 degrees per second registered 80% with the original 1.15 multiplier.
    assert.equal(Math.round(phonePower({ peak: 815 }, ci) * 100), 96)
    assert.ok(phonePower({ peak: 850 }, ci) < 1)
    assert.ok(phonePower({ peak: 851 }, ci) >= 1)
    assert.equal(phonePower({ peak: 1190 }, ci), 1.15)
    assert.equal(phonePower({ peak: 1800 }, ci), 1.15)
  }
  assert.equal(phonePower({ peak: 574 }, 14), 0.5)
  assert.equal(phonePower({ peak: 30, puttArc: 42 }, 14), 0.5)
})

for (const ms of [8, 16, 20, 33]) {
  test('level putt previews on translation and waits through braking at ' + ms + 'ms', () => {
    for (const live of [true, false]) {
      const out = []
      const s = sensor(o => out.push(o), controllerCurve)
      s.setPutting(true)
      let t = 0
      const move = (a, duration) => {
        for (let i = 0; i < Math.round(duration / ms); i++)
          s.sample([0, 0, 0], t += ms, true, true, [a * 0.6, -a * 0.8])
      }
      move(0, 400)
      if (live) s.press()
      move(2, 250)
      move(-2, 250)
      move(0, 350)
      assert.ok(s.pose >= 9 && s.pose <= 13)
      assert.ok(!out.some(o => o.hit || o.practice))
      move(-2, 250)
      move(2, 250)
      move(0, 400)
      const shots = out.filter(o => o.hit || o.practice)
      assert.equal(shots.length, 1)
      assert.ok(Math.abs((live ? shots[0].hit : shots[0].practice) - 0.125) < 0.02)
      assert.equal(s.pose, 0)
    }
  })
}

test('a thumb tap, low acceleration noise and a cancelled level takeaway cannot putt', () => {
  const out = []
  const s = sensor(o => out.push(o), controllerCurve)
  s.setPutting(true)
  let t = 0
  function move(a, count) {
    for (let i = 0; i < count; i++) s.sample([0, 0, 0], t += 16, true, true, [a, 0])
  }
  move(0, 20)
  s.press()
  move(8, 1)
  move(0.1, 30)
  assert.equal(s.pose, 0)
  move(2, 16)
  move(-2, 16)
  assert.ok(s.pose)
  s.lift()
  move(-2, 16)
  move(2, 16)
  assert.ok(!out.some(o => o.hit || o.practice))
})

test('all full-swing clubs share the wedge strength calculation', () => {
  const short = {peak: 851, swingArc: 34}
  const long = {peak: 851, swingArc: 136}
  for (const swing of [short, long, {...short, peak: 400}, {...long, peak: 400}]) {
    for (const levelSwing of [false, true]) {
      const input = {...swing, levelSwing}
      for (let ci = 1; ci < 14; ci++) assert.equal(phonePower(input, ci), phonePower(input, 0))
    }
  }
  assert.ok(phonePower(long, 0) > phonePower(short, 0))
  assert.ok(phonePower(short, 0) > phonePower({...short, peak: 400}, 0))
  const briskShort = {levelSwing: true, swingArc: 0.28 * 85 / 0.6, peak: 3 * 85 / 0.6}
  assert.ok(phonePower(briskShort, 0) < 0.25)
})

for (const ms of [8, 16, 20, 33]) {
  test('level half-metre swing with no rotation at ' + ms + 'ms', () => {
    for (const live of [false, true]) {
      const shots = []
      const s = sensor(o => { if (o.hit || o.practice) shots.push(o) }, controllerCurve)
      let t = 0
      function move(a, duration) {
        for (let i = 0; i < Math.round(duration / ms); i++)
          s.sample([0,0,0], t += ms, true, true, [live ? a : -a, 0])
      }
      move(0, 400)
      if (live) s.press()
      move(8, 250)
      move(-8, 250)
      move(0, 250)
      assert.equal(shots.length, 0)
      move(-12, 200)
      move(12, 200)
      move(0, 400)
      assert.equal(shots.length, 1)
      assert.ok(shots[0].levelSwing)
      assert.ok(phonePower(shots[0], 0) > 0.62 && phonePower(shots[0], 0) < 0.8)
    }
  })
}

test('putt tempo only nudges the extremes and respects the power cap', () => {
  for (const puttArc of [4, 21, 42, 70]) {
    const at = rate => phonePower({puttArc, peak: rate * puttArc}, 14)
    const base = puttArc / 84
    for (const rate of [1, 2, 3, 5]) assert.equal(at(rate), base)
    assert.equal(at(0.5), base * 0.98)
    assert.ok(at(0.6) > at(0.5) && at(0.6) < base)
    assert.ok(at(6) > base && at(6) < at(9))
    assert.equal(at(9), base * 1.02)
  }
  assert.equal(phonePower({puttArc: 84, peak: 900}, 14), 1)
})

test('short phone chips stay controllable through a brisk return', () => {
  for (const ci of [9, 10, 11, 12, 13]) {
    for (const speed of [0.5, 1.5, 3]) {
      const chip = metres => phonePower({
        levelSwing: true, swingArc: metres * 85 / 0.6, peak: speed * 85 / 0.6,
      }, ci)
      assert.ok(chip(0.28) < 0.25)
      for (let cm = 9; cm <= 85; cm++)
        assert.ok(chip(cm / 100) > chip((cm - 1) / 100))
    }
  }
})

test('controlled travel reaches full power while a fast flick stays short', () => {
  const level = metres => ({levelSwing: true, peak: 2.2 * 85 / 0.6, swingArc: metres * 85 / 0.6})
  for (const ci of [0, 1, 5, 10, 13]) {
    assert.ok(phonePower(level(0.15), ci) < 0.5)
    assert.ok(Math.abs(phonePower(level(0.85), ci) - 1) < 0.01)
    assert.ok(phonePower({peak: 851, swingArc: 85}, ci) < 0.82)
    assert.ok(Math.abs(phonePower({peak: 851, swingArc: 170}, ci) - 1) < 0.01)
  }
})

test('phone practice and hits use travel alone, including on phones without rotation data', () => {
  for (const putting of [false, true]) for (const armed of [false, true]) {
    function replay(rotationRate, scale, liftEarly = false) {
      const out = []
      const s = phoneSensor(o => out.push(o))
      s.setPutting(putting)
      let t = 0
      function move(x, count) {
        for (let i = 0; i < count; i++)
          s.sample({ acceleration: { x: x * scale, y: 0 }, rotationRate }, t += 10)
      }
      move(0, 40)
      if (armed) s.press()
      const a = putting ? 2 : 8
      move(a, 25)
      move(-a, 25)
      move(0, 25)
      move(-a, 25)
      if (liftEarly) s.lift()
      move(a, 25)
      move(0, 40)
      return out.filter(o => o.practice !== undefined || o.hit !== undefined)
    }
    const twist = {alpha: 420, beta: -250, gamma: 680}
    assert.equal(replay(twist, 0).length, 0)
    const [plain] = replay(null, 1)
    if (armed) assert.deepEqual(replay(null, 1, true).map(o => o.hit), [plain.hit])
    const shots = replay(twist, 1)
    assert.equal(shots.length, 1)
    assert.ok(armed ? shots[0].hit > 0 : shots[0].practice > 0)
    assert.equal(shots[0].twist, undefined)
    assert.equal(phonePower(shots[0], putting ? 14 : 0), phonePower(plain, putting ? 14 : 0))
  }
})

test('phone tracks a coasting sweep after a small jolt but ignores a straight vertical lift', () => {
  for (const live of [false, true]) for (const axis of ['x', 'y', 'z']) {
    const events = []
    const s = phoneSensor(o => events.push(o))
    let t = 0
    function move(a, count, wobble = 0) {
      for (let i = 0; i < count; i++)
        s.sample({ acceleration: { x: 0, y: 0, z: 0, [axis]: a, [axis === 'x' ? 'y' : 'x']: wobble } }, t += 10)
    }
    move(0, 35)
    if (live) s.press()
    move(0, 5, 0.45)
    move(4, 15)
    move(0, 15)
    const early = s.pose
    move(0, 25)
    if (axis === 'z') assert.equal(early + s.pose, 0)
    else assert.ok(early > 0 && s.pose > early + 5, axis + ' ' + early + ' -> ' + s.pose)
    move(-4, 15)
    move(0, 22)
    move(-8, 22)
    move(8, 22)
    move(0, 35)
    assert.equal(events.filter(o => live ? o.hit : o.practice).length, axis === 'z' ? 0 : 1)
  }
})

test('curved screen-up swings measure displacement and return speed in three dimensions', () => {
  for (const live of [false, true]) for (const hz of [30, 60, 100]) {
    function swing(duration, yaw, pitch = 0) {
      const events = []
      const s = phoneSensor(o => events.push(o))
      let t = 0, previous = [0, 0, 0], velocity = [0, 0, 0]
      const step = point => {
        const next = point.map((x, i) => (x - previous[i]) * hz)
        const [x, y, z] = next.map((v, i) => (v - velocity[i]) * hz)
        previous = point
        velocity = next
        const progress = point[2] / 0.65
        const a = yaw * progress, b = pitch * progress
        const lateral = y * Math.cos(a) - x * Math.sin(a)
        s.orient({ alpha: a * 180 / Math.PI, beta: b * 180 / Math.PI, gamma: 0 })
        s.sample({ acceleration: {
          x: x * Math.cos(a) + y * Math.sin(a),
          y: lateral * Math.cos(b) + z * Math.sin(b),
          z: z * Math.cos(b) - lateral * Math.sin(b),
        } }, t += 1000 / hz)
      }
      const path = u => [0.45 * Math.sin(u * 1.6), 0.2 * u, 0.65 * u * u]
      const move = (seconds, fn) => {
        const count = Math.round(seconds * hz)
        for (let i = 1; i <= count; i++) step(path(fn(i / count)))
      }
      move(0.4, () => 0)
      if (live) s.press()
      move(0.75, t => (1 - Math.cos(Math.PI*t)) / 2)
      move(0.22, () => 1)
      assert.ok(s.pose > 60)
      assert.ok(!events.some(o => o.hit || o.practice))
      move(duration, t => (1 + Math.cos(Math.PI*t)) / 2)
      move(0.35, () => 0)
      const shots = events.filter(o => live ? o.hit : o.practice)
      assert.equal(shots.length, 1)
      assert.ok(Math.abs(shots[0].swingArc * 0.6 / 85 - Math.hypot(...path(1))) < 0.1)
      return phonePower(shots[0], 0)
    }
    const slow = swing(0.74, 0)
    assert.ok(swing(0.36, 0) > slow)
    // The port starts toward the player, then points forward or down.
    for (const [yaw, pitch] of [[Math.PI, 0], [0, Math.PI / 2], [1.2, 1.1]]) {
      assert.ok(Math.abs(swing(0.74, yaw, pitch) - slow) < 0.01)
      assert.ok(swing(0.36, yaw, pitch) > slow)
    }
  }
})

test('tilting the charging port downward and back in place does not raise or strike', () => {
  const events = []
  const s = phoneSensor(o => events.push(o))
  s.press()
  for (let i = 0; i <= 180; i++) {
    s.orient({ alpha: i, beta: 90 - Math.abs(i - 90), gamma: 0 })
    s.sample({ acceleration: { x: 0, y: 0, z: 0 } }, i * 10)
  }
  assert.ok(!events.some(o => o.hit || o.practice || o.backswing))
})

test('a practice takeaway distinguishes a forward start and recoil from a real shot', () => {
  for (const side of [-1, 1]) {
    const events = []
    const s = phoneSensor(o => events.push(o))
    let t = 0
    function move(x, n) {
      for (let i = 0; i < n; i++)
        s.sample({ acceleration: { x: side * x, y: 0, z: 0 } }, t += 10)
    }
    function sweep(sign) {
      move(8 * sign, 25)
      move(-8 * sign, 25)
      move(0, 10)
      move(-12 * sign, 21)
      move(12 * sign, 21)
      move(0, 80)
    }
    move(0, 40)
    sweep(1)
    assert.equal(events.filter(o => o.practice).length, 1)
    events.length = 0
    s.press()
    sweep(-1)
    assert.ok(!events.some(o => o.hit || o.backswing))
    sweep(1)
    assert.equal(events.filter(o => o.hit).length, 1)
  }
})

test('a return passing beside address continues forward through the follow-through', () => {
  const events = []
  const s = phoneSensor(o => events.push(o))
  let t = 0
  function move(x, y, n) {
    for (let i = 0; i < n; i++)
      s.sample({ acceleration: { x, y, z: 0 } }, t += 10)
  }
  move(0, 0, 40)
  s.press()
  move(6, 0, 15)
  move(-6, 0, 15)
  move(0, 0, 20)
  move(-20, 20, 16)
  move(20, -20, 16)
  assert.equal(events.filter(o => o.hit).length, 1)
})

test('first gentle sweep can start on touch and turn directly into an angled return', () => {
  for (const side of [-1, 1]) for (const hz of [30, 60, 100]) {
    const shots = []
    const s = phoneSensor(o => { if (o.hit) shots.push(o) })
    let t = 0
    function move(a, lateral, seconds) {
      for (let i = 0; i < Math.round(seconds * hz); i++)
        s.sample({ acceleration: { x: side * a, y: lateral, z: 0 } }, t += 1000 / hz)
    }
    move(0, 0, 0.3)
    s.press()
    move(2, 0, 0.3)
    move(-2, 0, 0.3)
    assert.ok(s.pose > 0)
    assert.equal(shots.length, 0)
    move(-2, 1, 0.3)
    move(2, -1, 0.3)
    move(0, 0, 0.3)
    assert.equal(shots.length, 1)
    assert.ok(phonePower(shots[0], 0) < 0.35)
  }
})

test('phone ignores hand adjustments, low sensor drift and motion already underway', () => {
  for (const live of [false, true]) for (const kind of ['adjust', 'drift', 'moving', 'recoil']) {
    const events = []
    const s = phoneSensor(o => events.push(o))
    let t = 0
    function move(x, count) {
      for (let i = 0; i < count; i++)
        s.sample({ acceleration: { x, y: 0, z: 0 } }, t += 10)
    }
    move(0, kind === 'moving' ? 1 : 35)
    if (live) s.press()
    const [a, n] = {adjust: [4, 11], drift: [0.35, 65], moving: [5, 30], recoil: [8, 32]}[kind]
    move(a, n)
    move(-a, n)
    const m = kind === 'recoil' ? 19 : n
    move(-a, m)
    move(a, m)
    move(0, 60)
    if (kind === 'moving' && !live) {
      // Free practice may recognize a sweep already underway.
      assert.ok(!events.some(o => 'hit' in o))
      events.length = 0
    } else assert.ok(!events.some(o => 'hit' in o || 'practice' in o), kind)
    if (kind !== 'recoil' && kind !== 'moving') assert.ok(!events.some(o => o.backswing), kind)
    move(4, 20)
    move(-4, 40)
    move(4, 20)
    move(0, 35)
    assert.equal(events.filter(o => (live ? 'hit' : 'practice') in o).length, 1, kind)
  }
})

test('lifting during the return allows brief follow-through on the same shot', () => {
  for (const mode of ['finish', 'cancel', 'timeout']) {
    const { s, move, events, out } = setup()
    s.press()
    move(0, 320)
    move(180, 400)
    move(-1000, 48)
    s.lift()
    if (mode === 'cancel') s.cancel()
    if (mode === 'timeout') move(0, 192)
    move(-1000, 144)
    assert.deepEqual(events().filter(o => o.hit).map(o => o.token),
      mode === 'finish' ? [out.find(o => o.arm).arm] : [])
  }
})
