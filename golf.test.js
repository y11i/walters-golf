import { putter, puttYards, teeLift } from './src/clubs.js'
import { eventTime } from './src/shotTime.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holes, par, lie, height, holeWind } from './src/holes.js'
import {
  clubs,
  bag,
  range,
  caddie,
  simulate,
  predictShot,
  cupRadius,
  targetPower,
  sample,
  gradient,
  shotGuide,
} from './src/physics.js'

test('The course has three of each par and a dry tee and cup on every hole', () => {
  assert.equal(par, 36)
  for (const p of [3, 4, 5]) assert.equal(holes.filter((h) => h.par === p).length, 3)
  for (const h of holes) {
    assert.equal(lie(h, 0, h.length), 'Tee')
    assert.equal(lie(h, 0, 0), 'Green')
    assert.ok(height(h, 0, h.length) > height(h, 0, 0))
  }
})
for (const h of holes)
  test(h.name + ' can be completed with recommended clubs and measured power', () => {
    let x = 0,
      z = h.length,
      holed = false
    for (let n = 1; n <= h.par + 1; n++) {
      const { ci, angle } = caddie(h, x, z),
        power = Math.min(1, targetPower(h, x, z, angle, ci))
      assert.ok(Number.isInteger(angle))
      assert.ok(bag(lie(h, x, z)).includes(ci))
      assert.ok(power > 0)
      const f = simulate(h, x, z, angle, ci, power)
      assert.equal(f.penalty, '')
      assert.ok(f.path.every((p) => p.toArray().every(Number.isFinite)))
      assert.deepEqual(sample(f, 1), f.sink ? f.path.at(-1) : f.end)
      if (f.sink) {
        holed = true
        break
      }
      x = f.end.x
      z = f.end.z
    }
    assert.ok(holed)
  })
test('short shot splashes, full iron bounces and wind pushes the ball downwind', () => {
  const h = holes[0]
  const wet = simulate(h, 0, h.length, 0, 7, 0.42)
  assert.equal(wet.penalty, 'Water')
  assert.equal(wet.end.y, 0)
  const f = simulate(h, 0, h.length, 0, 7, 0.76)
  assert.ok(f.impacts.length >= 2)
  assert.ok(f.end.x > 2)
  const noWind = simulate({ ...h, wind: [0, 0] }, 0, h.length, 0, 7, 0.76)
  assert.equal(noWind.path[noWind.impacts[0].index].x, 0)
  // Only the green's side slope can move a calm shot off line.
  assert.equal(noWind.path[noWind.rollAt].x, 0)
  assert.ok(gradient(h, 0, noWind.path[noWind.rollAt].z)[0] < 0)
  assert.ok(noWind.end.x > 0.3 && noWind.end.x < 0.45)
  assert.ok(f.end.x - noWind.end.x > 2)
  assert.ok(f.path[f.impacts[0].index + 1].y > f.path[f.impacts[0].index].y)
})
test('putting respects cup entry speed, ground friction, aim and duration', () => {
  const h = holes[0]
  const putt = (power, angle = 0) => simulate(h, 0, 3, angle, putter, power)
  assert.ok(!putt(0.3).sink) // just brushes the outside of the smaller opening
  assert.ok(putt(0.3, -2).sink)
  assert.ok(!putt(1).sink)
  assert.ok(!putt(0.3, 18).sink)
  assert.ok(putt(1).end.z < -7)
  assert.ok(putt(0.3, -2).dur > 1650 && putt(0.3, -2).dur < 1800)
  assert.ok(putt(0.3).impacts.length === 0)
})
test('sand and rough reduce range, wedges retain more power from a bunker', () => {
  for (let i = 0; i < 14; i++) assert.ok(range(i, 'Rough') < clubs[i][1])
  assert.equal(range(1, 'Rough'), 175)
  assert.equal(range(6, 'Rough'), 135)
  assert.equal(range(9, 'Rough'), 119)
  assert.equal(range(6, 'Fairway'), 180)
  assert.ok(range(10, 'Sand') / clubs[10][1] > range(6, 'Sand') / clubs[6][1])
})

test('a drive left into Pine Bend’s forest loses speed through the branches', () => {
  const h = holes[1],
    f = simulate(h, 0, h.length, -21.5, 0, 0.76)
  assert.ok(f.treeHit)
  const i = f.treeHit.index
  assert.ok(f.path[i].distanceTo(f.path[i + 1]) < f.path[i].distanceTo(f.path[i - 1]) * 0.7)
})

test('a putt is unaffected by wind, and a rehearsal is exactly repeatable', () => {
  const h = holes[2]
  const regular = simulate(h, 0, 12, 1, 14, 0.5)
  const gust = simulate({ ...h, wind: [45, 270] }, 0, 12, 1, 14, 0.5)
  assert.deepEqual(regular.path, gust.path)
  assert.deepEqual(simulate(h, 0, h.length, 0, 0, 0.87), simulate(h, 0, h.length, 0, 0, 0.87))
})

test('all clubs produce finite paths and even a great drive can go out of bounds', () => {
  let out = false
  for (const h of holes)
    for (let ci = 0; ci < clubs.length; ci++) {
      const f = simulate(h, 0, ci >= 14 ? 7 : h.length, ci >= 14 ? 2 : 60, ci, 1)
      assert.ok(f.path.length > 1)
      assert.ok(f.end.toArray().every(Number.isFinite))
      assert.ok(f.dur > 0 && f.dur < 12000)
      if (f.penalty === 'Out') out = true
    }
  assert.ok(out)
})

test('the sixth suggests a layup that stops safely short of the pond', () => {
  const h = holes[5],
    { ci, angle } = caddie(h, -60, 271)
  assert.ok(ci > 2 && ci < 10)
  const f = simulate(h, -60, 271, angle, ci, 1)
  assert.equal(f.penalty, '')
  assert.equal(lie(h, f.end.x, f.end.z), 'Fairway')
  assert.ok(f.end.z > 70 && f.end.z < 130)
})

test('putt marker reaches pin depth within a quarter inch from both sides of every green', () => {
  for (const h of holes)
    for (const side of [-1, 1])
      for (const distance of [1, 3, 8, 10]) {
        const ci = putter
        const z = distance * side
        assert.equal(lie(h, 0, z), 'Green')
        const mark = targetPower(h, 0, z, 0, ci)
        assert.ok(mark > 0 && mark <= 1)
        const f = simulate(h, 0, z, 0, ci, mark, false)
        assert.ok(Math.abs(f.end.z) < 0.0069, h.name + ' ' + z + ' yd ended ' + f.end.z)
        if (distance === 3) assert.ok(f.dur > 1650 && f.dur < 2200)
      }
})
test('a full drive runs on the fairway and a mid iron releases on the green', () => {
  for (const [index, ci, power, min, max, surface] of [
    [1, 0, 1, 5, 17, 'Fairway'],
    [0, 7, 0.76, 5.5, 7, 'Green'],
  ]) {
    const h = holes[index],
      { angle } = caddie(h, 0, h.length)
    const f = simulate(h, 0, h.length, angle, ci, power)
    const start = f.path[f.rollAt]
    assert.equal(lie(h, start.x, start.z), surface)
    const run = start.distanceTo(f.end)
    assert.ok(run > min && run < max)
  }
})
test('a Pine Bend drive spends about three seconds in flight and bounce, then one rolling', () => {
  const h = holes[1]
  const { angle } = caddie(h, 0, h.length)
  const f = simulate(h, 0, h.length, angle, 0, 1)
  assert.ok(f.airTime > 2900 && f.airTime < 3150)
  assert.ok(f.dur - f.airTime > 850 && f.dur - f.airTime < 1050)
})

test('impact and playback clocks agree on the bounce, roll, putt and splash', () => {
  const h = holes[0]
  for (const f of [
    simulate(h, 0, h.length, 0, 7, 0.76),
    simulate(h, 0, 3, 0, putter, 0.5),
    simulate(h, 0, h.length, 0, 7, 0.42),
  ]) {
    for (const i of [
      0,
      ...f.impacts.map((b) => b.index),
      f.rollAt,
      Math.floor((f.rollAt + f.path.length - 1) / 2),
      f.path.length - 1,
    ]) {
      assert.ok(sample(f, eventTime(f, i) / f.dur).distanceTo(f.path[i]) < 1e-8)
    }
  }
})

test('one stroke scale gives the same level-green distance from every starting lie', () => {
  assert.deepEqual(bag('Green'), [putter])
  const h = { ...holes[1], contour: [0, 0, 0, 0, 0] }
  for (const z of [3, 8, 10]) {
    assert.equal(caddie(h, 0, z).ci, putter)
    for (const power of [0.1, 0.25, 0.5, 0.65]) {
      const f = simulate(h, 0, z, 0, putter, power, false)
      assert.equal(lie(h, 0, f.end.z), 'Green')
      assert.ok(Math.abs(z - f.end.z - puttYards(power)) < 0.001)
    }
  }
  assert.equal(puttYards(0.5), 9.5)
  assert.equal(puttYards(1), 38)
})

test('short putts keep fine control while longer putts require more power on every green', () => {
  for (const h of holes) {
    const powers = [1, 3, 5, 8, 10].map((z) => targetPower(h, 0, z, 0, caddie(h, 0, z).ci))
    for (let i = 1; i < powers.length; i++) assert.ok(powers[i] > powers[i - 1], h.name)
    assert.ok(powers[1] > 0.2 && powers[1] < 0.35)
  }
  const h = holes[0]
  assert.equal(lie(h, 20, 0), 'Green')
  const long = targetPower(h, 20, 0, 0, putter)
  assert.ok(long > 0.7 && long < 0.85)
})

test('each green changes grade across the cup and keeps the lake bank outside the putting surface', () => {
  for (const h of holes) {
    const left = gradient(h, -6, 0),
      right = gradient(h, 6, 0)
    assert.ok(Math.hypot(left[0] - right[0], left[1] - right[1]) > 0.015, h.name)
    for (let x = -22; x <= 22; x += 0.5)
      for (let z = -20; z <= 20; z += 0.5) {
        if (lie(h, x, z) === 'Green')
          assert.ok(Math.hypot(...gradient(h, x, z)) < 0.05, h.name + ' at ' + x + ',' + z)
      }
  }
})

test('the eight-yard putting line bends both ways across the course, especially near the finish', () => {
  for (const [i, sign] of [
    [0, 1],
    [1, -1],
    [8, 1],
  ]) {
    const h = holes[i],
      power = targetPower(h, 0, 8, 0, putter)
    const f = simulate(h, 0, 8, 0, putter, power)
    const halfway = f.path.find((point) => point.z < 4)
    assert.ok(f.end.x * sign > 0.35)
    assert.ok(Math.abs(halfway.x) < Math.abs(f.end.x) * 0.3)
    const guide = shotGuide(h, 0, 8, 0, putter, power)
    assert.deepEqual(guide.path, f.path.slice(0, guide.path.length))
    assert.equal(guide.landing, undefined)
    const length = guide.path[0].distanceTo(guide.path.at(-1))
    assert.ok(length > 1.2 && length <= 1.25)
  }
})

test('every loft previews the still-air arc through first contact', () => {
  const h = holes[1]
  for (let ci = 0; ci < 14; ci++) {
    const args = [h, 0, h.length, -4, ci, 1]
    const f = simulate({ ...h, wind: [0, 0] }, ...args.slice(1)),
      guide = shotGuide(...args)
    assert.deepEqual(guide.path, f.path.slice(0, f.impacts[0].index + 1))
    assert.deepEqual(guide.landing, f.path[f.impacts[0].index])
    if (ci === 0) assert.ok(Math.max(...guide.path.map((p) => p.y)) - guide.path[0].y > 18)
  }
})

test('a player can compensate for the break on every green using whole-degree aim steps', () => {
  const angles = [-3, 7, -8, 4, -6, 9, -5, 2, -11]
  for (const [i, h] of holes.entries()) {
    const angle = angles[i]
    const args = [h, 0, 8, angle, putter, targetPower(h, 0, 8, angle, putter)]
    const putt = simulate(...args),
      guide = shotGuide(...args)
    assert.ok(putt.sink, h.name)
    assert.deepEqual(guide.path, putt.path.slice(0, guide.path.length))
    assert.ok(guide.path.at(-1).z > 6.7)
  }
})

test('the guide never reveals the full break even on a short tap-in', () => {
  for (const z of [0.6, 1, 2, 3, 8, 10]) {
    const h = holes[0]
    const guide = shotGuide(h, 0, z, 0, putter, targetPower(h, 0, z, 0, putter))
    assert.ok(guide.path.at(-1).z >= z * 0.6)
    assert.equal(guide.landing, undefined)
  }
})

test('a 42-yard lob wedge previews about 60% power and matches the actual carry and apex', () => {
  const args = [holes[1], 0, 42, 0, 11]
  const power = targetPower(...args)
  assert.ok(power > 0.58 && power < 0.62)
  const target = shotGuide(...args, power)
  assert.ok(target.carry > 38 && target.carry < 41)
  assert.ok(Math.abs(predictShot(...args, power).end.z) < 0.1)
  const full = shotGuide(...args, 1)
  const partial = shotGuide(...args, 0.6)
  const hit = predictShot(...args, 0.6)
  assert.deepEqual(partial.path, hit.path.slice(0, hit.impacts[0].index + 1))
  const apex = (guide) => Math.max(...guide.path.map((p) => p.y)) - guide.path[0].y
  assert.ok(Math.abs(apex(partial) / apex(full) - 0.6) < 0.01)
  assert.ok(Math.abs(partial.carry / full.carry - 0.6) < 0.02)
})

test('power recommendation, rehearsal and guide ignore both headwind and crosswind, but the live shot drifts', () => {
  const args = [0, 42, 0, 11]
  const calm = { ...holes[1], wind: [0, 0] }
  const power = targetPower(calm, ...args)
  for (const yaw of [0, 90, 180, 270]) {
    const gust = { ...holes[1], wind: [16, yaw] }
    assert.equal(targetPower(gust, ...args), power)
    const preview = shotGuide(gust, ...args, power)
    assert.ok(preview.landing.distanceTo(shotGuide(calm, ...args, power).landing) < 1e-9)
    assert.ok(predictShot(gust, ...args, power).end.distanceTo(simulate(calm, ...args, power).end) < 1e-9)
    const actual = simulate(gust, ...args, power)
    assert.ok(actual.path[actual.impacts[0].index].distanceTo(preview.landing) > 3)
  }
})

test('a level putt slows steadily with constant rolling resistance, covering 75% in half the time', () => {
  const h = { ...holes[1], contour: [0, 0, 0, 0, 0] }
  const f = simulate(h, 0, 10, 0, putter, 0.5, false)
  const z = [0, 0.25, 0.5, 0.75, 1].map((t) => sample(f, t).z)
  const steps = z.slice(1).map((v, i) => z[i] - v)
  assert.ok(steps.every((run, i) => run > 0 && (!i || run < steps[i - 1])))
  assert.ok(Math.abs((z[0] - z[2]) / 9.5 - 0.75) < 0.003)
  assert.ok(f.dur > 3200 && f.dur < 3400)
})

test('the ball crosses a narrower lip and drops under gravity before the scorecard', () => {
  const h = { ...holes[1], contour: [0, 0, 0, 0, 0] }
  const f = simulate(h, 0, 3, 0, putter, 0.3)
  assert.ok(cupRadius < 0.16 && f.sink && f.cupAt > 0)
  const lip = f.path[f.cupAt],
    time = eventTime(f, f.cupAt)
  assert.ok(lip.z > 0 && lip.z < cupRadius)
  assert.ok(f.dur - time > 615 && f.dur - time < 635)
  assert.ok(sample(f, time / f.dur).distanceTo(lip) < 1e-8)
  const mid = sample(f, (time + 85) / f.dur)
  assert.ok(mid.z < lip.z && lip.y - mid.y > 0.03 && lip.y - mid.y < 0.05)
  const drop = f.path.slice(f.cupAt)
  assert.ok(drop.some((p, i) => i && p.y > drop[i - 1].y))
  assert.deepEqual(sample(f, 1), drop.at(-1))
  assert.ok(drop.every(p => Math.hypot(p.x, p.z) <= cupRadius))
  assert.ok(lip.y - f.end.y > 0.14)
  assert.equal(simulate(h, 0, 3, 3, putter, 0.3).cupAt, null)
})

test('irons and wedges sit just off the turf while woods and driver are raised', () => {
  for (let ci = 3; ci < 14; ci++) assert.ok(teeLift(ci) > 0 && teeLift(ci) < 0.01)
  assert.ok(teeLift(0) > teeLift(1) && teeLift(1) > teeLift(3))
})

test('wind ranges from a light breeze to a strong gust and wraps through north', () => {
  assert.deepEqual(holeWind(holes[0], () => 0), [3, 20])
  assert.deepEqual(holeWind(holes[3], () => 0.999), [18, 290])
  assert.deepEqual(holeWind(holes[8], () => 0.999), [17, 30])
  assert.deepEqual(holeWind(holes[4], () => 0), [6, 345])
})

test('each par three has a playable line in its strongest prevailing wind', () => {
  for (const [index, angle, power] of [[0, 0, 0.76], [3, 6, 0.74], [7, 4, 0.78]]) {
    const h = holes[index]
    const { ci } = caddie(h, 0, h.length)
    const wind = [h.wind[0] + 10, h.wind[1]]
    const f = simulate(h, 0, h.length, angle, ci, power, true, wind)
    assert.equal(lie(h, f.end.x, f.end.z), 'Green', h.name)
    assert.deepEqual(f.path, simulate({ ...h, wind }, 0, h.length, angle, ci, power).path)
  }
})

test('an easterly push stays on world +X from opposite sides of the pin', () => {
  const h = holes[1]
  for (const z of [24, -24]) {
    const calm = simulate(h, 0, z, 0, 12, 0.7, true, [0, 0])
    const windy = simulate(h, 0, z, 0, 12, 0.7, true, [12, 90])
    const drift = windy.path[40].clone().sub(calm.path[40])
    assert.ok(drift.x > 0.04)
    assert.ok(Math.abs(drift.z) < 1e-8)
  }
})

test('gentle strokes get extra rollout without changing half or full power', () => {
  assert.ok(puttYards(0.25) > 2.6 && puttYards(0.25) < 2.8)
  for (let i = 1; i <= 100; i++) assert.ok(puttYards(i / 100) > puttYards((i - 1) / 100))
})

test('Glacier Run drives left to a playable elbow then turns right', () => {
  const h = holes[5]
  const tee = caddie(h, 0, h.length)
  const drive = simulate(h, 0, h.length, tee.angle, tee.ci, 1)
  const {x, z} = drive.end
  assert.ok(x < -50 && tee.angle < -10)
  assert.equal(lie(h, x, z), 'Fairway')
  const next = caddie(h, x, z)
  const layup = simulate(h, x, z, next.angle, next.ci, 1)
  assert.ok(layup.dir - drive.dir > 0.3)
  assert.equal(lie(h, layup.end.x, layup.end.z), 'Fairway')
})

test('Glacier Run has a direct right carry, water down the middle and a dry right approach', () => {
  const h = holes[5]
  const drive = (angle, power) => simulate(h, 0, h.length, angle, 0, power)
  assert.equal(drive(0, 1).penalty, 'Water')
  assert.equal(drive(11, 1).penalty, 'Out')
  const cut = drive(11, 1.05)
  assert.equal(cut.penalty, '')
  const { x, z } = cut.end
  assert.ok(x > 45 && z < 280)
  assert.equal(lie(h, x, z), 'Fairway')
  const next = caddie(h, x, z)
  const layup = simulate(h, x, z, next.angle, next.ci, 1)
  assert.ok(layup.end.x > 30)
  assert.equal(lie(h, layup.end.x, layup.end.z), 'Fairway')
  const approach = caddie(h, layup.end.x, layup.end.z)
  const args = [h, layup.end.x, layup.end.z, approach.angle, approach.ci]
  const finish = simulate(...args, targetPower(...args))
  assert.equal(lie(h, finish.end.x, finish.end.z), 'Green')
})

test('firm center rolls drop with a driver, iron or putter, while glancing and hot shots run past', () => {
  const h = { ...holes[1], wind: [0, 0], lakes: [], sand: [], contour: [0, 0, 0, 0, 0] }
  for (const [ci, z, power] of [[0, 200, 0.976], [6, 120, 0.874], [putter, 3, 0.384]]) {
    const f = simulate(h, 0, z, 0, ci, power)
    assert.ok(f.sink && f.cupAt > f.rollAt)
    const speed = f.path[f.cupAt].distanceTo(f.path[f.cupAt - 1]) * 120
    assert.ok(speed > 1.87 && speed < 2.17)
  }
  for (const angle of [-2.4, 2.4]) assert.equal(simulate(h, 0, 3, angle, putter, 0.384).sink, false)
  assert.equal(simulate(h, 0, 3, 0, putter, 0.45).sink, false)
})
