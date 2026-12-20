import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holes, lie, rad, height } from './src/holes.js'
import { stance, lieLaunch, lieLabel } from './src/stance.js'
import { simulate, predictShot, shotGuide, gradient } from './src/physics.js'
import { putter } from './src/clubs.js'

const flat = {
  ...holes[0], length: 250, width: 5, rise: 0, wind: [0, 0],
  lakes: [], sand: [], contour: [0, 0, 0, 0, 0],
}

test('equal-speed rolls lose momentum in rough, run on fairways and travel farthest on greens', () => {
  for (const [surface, x, z, low, high] of [
    ['Green', 0, 8, 11, 12], ['Fairway', 0, 110, 3, 4], ['Rough', 12, 110, 0.5, 0.8],
  ]) {
    assert.equal(lie(flat, x, z), surface)
    assert.deepEqual(gradient(flat, x, z), [0, 0])
    const { path, end } = simulate(flat, x, z, 0, putter, 0.55, false)
    const run = path[0].distanceTo(end)
    assert.ok(run > low && run < high)
    for (let i = 2; i < path.length; i++) {
      assert.ok(path[i].distanceTo(path[i - 1]) <= path[i - 1].distanceTo(path[i - 2]) + 1e-9)
    }
  }
})

test('rough absorbs a landing that skips forward on fairway', () => {
  const land = width => predictShot({ ...flat, width }, 0, flat.length, 5, 8, 0.8)
  const rough = land(3), fairway = land(15)
  const impact = rough.path[rough.impacts[0].index]
  assert.deepEqual(impact, fairway.path[fairway.impacts[0].index])
  assert.equal(rough.impacts[0].surface, 'Rough')
  assert.equal(fairway.impacts[0].surface, 'Fairway')
  assert.ok(rough.end.distanceTo(impact) < 0.5)
  assert.ok(fairway.end.distanceTo(impact) > 4)
})

test('the same bank changes from uphill to sidehill or downhill as the player turns', () => {
  const h = holes[2]
  const slope = a => stance(h, 11, 242, a * rad)
  const launch = a => lieLaunch(slope(a), 31 * rad)
  assert.equal(lieLabel(slope(0)), 'Uphill')
  assert.equal(lieLabel(slope(180)), 'Downhill')
  assert.equal(lieLabel(slope(-90)), 'Ball above feet')
  assert.equal(lieLabel(slope(90)), 'Ball below feet')
  assert.ok(launch(0).pitch > 31 * rad && launch(180).pitch < 31 * rad)
  assert.ok(launch(0).carry < launch(180).carry && launch(180).carry < 1)
  assert.ok(launch(-90).turn < 0 && launch(90).turn > 0)
  const args = [h, 11, 242, 65, 9, 0.8]
  const f = predictShot(...args), guide = shotGuide(...args)
  assert.deepEqual(guide.path, f.path.slice(0, f.impacts[0].index + 1))
  assert.equal(guide.lieLabel, 'Ball below feet')
})

test('a drive can roll back off a steep face and settle before the simulation limit', () => {
  const h = holes[2]
  const f = predictShot(h, 0, h.length, 3, 0, 0.7)
  const start = f.path[f.rollAt]
  assert.ok(f.end.z > start.z + 5)
  assert.ok(f.end.y < start.y)
  assert.ok(f.path.length < 4801)
  assert.ok(f.path.at(-1).distanceTo(f.path.at(-2)) < 0.001)
})

test('foot samples follow the local shot frame and practice step on a side slope', () => {
  const h = holes[2]
  for (const step of [0, 0.46]) {
    const setup = stance(h, 12, 30, 0, step)
    const u = 12 - step - 1.14 + setup.shift
    const y = (height(h, u, 30 - 0.193) + height(h, u, 30 + 0.193)) / 2
    assert.ok(Math.abs(setup.level + height(h, 12, 30) - y) < 1e-8)
  }
})
