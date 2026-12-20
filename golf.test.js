import { putter, puttYards, teeLift } from './src/clubs.js'
import { eventTime } from './src/shotTime.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holes, par, lie, height, holeWind, crestHidesPin, placePin, random } from './src/holes.js'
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

test('The course has nine holes with dry tees and cups', () => {
  assert.equal(par, 35)
  assert.deepEqual(holes.map((h) => h.par), [3, 4, 4, 3, 4, 5, 4, 3, 5])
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
test('Mirror Lake allows a short iron to bounce up the open apron', () => {
  const h = holes[0]
  const f = predictShot(h, 0, h.length, 0, 7, 0.72)
  const landing = f.path[f.impacts[0].index]
  assert.equal(lie(h, landing.x, landing.z), 'Fairway')
  assert.equal(lie(h, f.end.x, f.end.z), 'Green')
  assert.equal(lie(h, 0, 70), 'Fairway')
  assert.equal(lie(h, -26, 70), 'Water')
})

test('Phillips Park hides the flag on the tee and short drives, then reveals it beyond the hill', () => {
  const h = holes[2]
  const tee = height(h, 0, h.length)
  const rnd = random(16)
  for (let i = 0; i < 50; i++) {
    const hole = placePin(h, null, rnd)
    for (const lift of [2.68, 2.68 * 1.4]) {
      assert.ok(crestHidesPin(hole, { x: 0, y: tee + lift, z: h.length + 7 }))
    }
  }
  const drive = (power, angle = 3) => predictShot(h, 0, h.length, angle, 0, power).end
  const short = drive(0.75)
  const long = drive(1)
  assert.ok(tee - long.y > 20)
  assert.ok(short.z > h.crest && long.z < h.crest)
  const hidden = ({ x, y, z }) => crestHidesPin(h, { x, y: y + 2.13, z: z + 8.4 })
  assert.ok(hidden(short))
  assert.ok(!hidden(long))
  for (const angle of [0, 6]) {
    const miss = drive(1, angle)
    assert.equal(lie(h, miss.x, miss.z), 'Rough')
  }
})

test('Phillips Park drops sharply to the right into the approach bunker but leaves a wedge out', () => {
  const h = holes[2]
  const bank = height(h, 8, 28)
  assert.equal(lie(h, 8, 28), 'Fairway')
  assert.ok(bank - height(h, 18, 28) > 5)
  assert.ok(height(h, 17, 4) - height(h, 18, 28) > 3)
  const { ci, angle } = caddie(h, 18, 28)
  const power = targetPower(h, 18, 28, angle, ci)
  assert.ok(power <= 1)
  const { end } = predictShot(h, 18, 28, angle, ci, power)
  assert.equal(lie(h, end.x, end.z), 'Green')
})

test('Phillips Park rewards a drive right of center and an uphill approach left of the sand', () => {
  const h = holes[2]
  assert.equal(h.length, 448)
  assert.equal(h.lakes.length, 0)
  assert.equal(lie(h, 17, 4), 'Sand')
  assert.equal(lie(h, 18, 27), 'Sand')
  assert.equal(lie(h, 18, 17), 'Fairway')
  const drive = caddie(h, 0, h.length)
  const { x, z } = predictShot(h, 0, h.length, drive.angle, drive.ci, 1).end
  assert.ok(x > 10 && z < 190)
  assert.equal(lie(h, x, z), 'Fairway')
  assert.ok(height(h, 0, h.length) > height(h, x, z))
  assert.ok(height(h, 0, 0) - height(h, x, z) > 12)
  const { angle, ci } = caddie(h, x, z)
  const power = Math.min(1, targetPower(h, x, z, angle, ci))
  const { end } = predictShot(h, x, z, angle, ci, power)
  assert.equal(lie(h, end.x, end.z), 'Green')
})

test('left miss splashes, full iron bounces and wind pushes the ball downwind', () => {
  const h = holes[0]
  const wet = simulate(h, 0, h.length, -22, 7, 0.42)
  assert.equal(wet.penalty, 'Water')
  assert.equal(wet.end.y, 0)
  const f = simulate(h, 0, h.length, 0, 7, 0.76)
  assert.ok(f.impacts.length >= 2)
  assert.ok(f.end.x > 2)
  const noWind = simulate({ ...h, wind: [0, 0] }, 0, h.length, 0, 7, 0.76)
  assert.equal(noWind.path[noWind.impacts[0].index].x, 0)
  // Side slope acts at the first bounce as well as during rollout.
  assert.ok(noWind.path[noWind.rollAt].x > 0 && noWind.path[noWind.rollAt].x < 0.1)
  assert.ok(gradient(h, 0, noWind.path[noWind.rollAt].z)[0] < 0)
  assert.ok(noWind.end.x > 0.4 && noWind.end.x < 0.6)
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
    { ci, angle } = caddie(h, -78, 271)
  assert.ok(ci > 2 && ci < 10)
  const f = simulate(h, -78, 271, angle, ci, 1)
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
test('a Pine Bend drive spends about three seconds in flight and bounce, then under a second rolling', () => {
  const h = holes[1]
  const { angle } = caddie(h, 0, h.length)
  const f = simulate(h, 0, h.length, angle, 0, 1)
  assert.ok(f.airTime > 2900 && f.airTime < 3150)
  assert.ok(f.dur - f.airTime > 730 && f.dur - f.airTime < 950)
})

test('impact and playback clocks agree on the bounce, roll, putt and splash', () => {
  const h = holes[0]
  for (const f of [
    simulate(h, 0, h.length, 0, 7, 0.76),
    simulate(h, 0, 3, 0, putter, 0.5),
    simulate(h, 0, h.length, -22, 7, 0.42),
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
  const angles = [-3, 7, -6, 4, -6, 9, -5, 2, -11]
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

test('a 42-yard uphill lob wedge needs more than level-ground power and matches the actual carry and apex', () => {
  const args = [holes[1], 0, 42, 0, 11]
  const power = targetPower(...args)
  assert.ok(power > 0.64 && power < 0.7)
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
  assert.ok(x < -70 && tee.angle < -15)
  const longShot = simulate(h, x, z, 0, 1, 1.05)
  assert.ok(longShot.end.z > h.green[1])
  assert.equal(lie(h, x, z), 'Fairway')
  const next = caddie(h, x, z)
  const layup = simulate(h, x, z, next.angle, next.ci, 1)
  assert.ok(layup.dir - drive.dir > 0.3)
  assert.equal(lie(h, layup.end.x, layup.end.z), 'Fairway')
})

test('Glacier Run favors the right route across wind rolls', () => {
  const h = holes[5]
  let safe = 0
  // Sample each speed and nine evenly spaced bearings from the actual wind roll.
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 9; j++) {
      const rolls = [(i + 0.5) / 12, (j + 0.5) / 9]
      const wind = holeWind(h, () => rolls.shift())
      const { penalty, end } = simulate(h, 0, h.length, 11, 0, 1, true, wind)
      if (!penalty && end.x > 40 && lie(h, end.x, end.z) === 'Fairway') safe++
    }
  }
  assert.ok(safe > 54, String(safe))
})

test('Glacier Run rewards clearing the right ridge with a green in two', () => {
  const h = { ...holes[5], wind: holeWind(holes[5], () => 0.5) }
  const drive = (angle, power) => simulate(h, 0, h.length, angle, 0, power)
  assert.equal(drive(0, 1).penalty, 'Water')
  const short = drive(11, 0.9)
  assert.equal(short.penalty, 'Out')
  assert.equal(lie(h, short.end.x, short.end.z), 'Out')
  const skip = drive(11, 0.97)
  const first = skip.path[skip.impacts[0].index]
  assert.equal(lie(h, first.x, first.z), 'Out')
  assert.equal(skip.penalty, '')
  assert.equal(lie(h, skip.end.x, skip.end.z), 'Fairway')
  for (const angle of [9, 10, 11, 12]) {
    const cut = drive(angle, 1)
    assert.equal(cut.penalty, '')
    const { x, z } = cut.end
    assert.ok(x > 45)
    assert.equal(lie(h, x, z), 'Fairway')
    const next = caddie(h, x, z)
    // The still-air guide may fall short. The prevailing tailwind carries a
    // nearly full 3-wood onto the green from the right shelf.
    assert.equal(next.ci, 1)
    const finish = simulate(h, x, z, next.angle, next.ci, 0.99)
    assert.equal(lie(h, finish.end.x, finish.end.z), 'Green')
  }
})

test('firm center rolls drop with a driver, iron or putter, while glancing and hot shots run past', () => {
  const h = { ...holes[0], rise: 0, wind: [0, 0], lakes: [], sand: [], contour: [0, 0, 0, 0, 0] }
  // Use a level tee for the full shots so the test isolates the speed at the lip.
  for (const [ci, z, power] of [[0, 250, 0.92045], [6, 120, 0.65417], [putter, 3, 0.384]]) {
    const f = simulate(ci === putter ? h : { ...h, length: z }, 0, z, 0, ci, power)
    assert.ok(f.sink && f.cupAt > f.rollAt)
    const speed = f.path[f.cupAt].distanceTo(f.path[f.cupAt - 1]) * 120
    assert.ok(speed > 1.87 && speed < 2.17)
  }
  for (const angle of [-2.4, 2.4]) assert.equal(simulate(h, 0, 3, angle, putter, 0.384).sink, false)
  assert.equal(simulate(h, 0, 3, 0, putter, 0.45).sink, false)
})
