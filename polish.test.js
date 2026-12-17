import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holes, placePin, random, lie, greenEdge, bunker } from './src/holes.js'
import { simulate, targetPower, sample } from './src/physics.js'
import { directShot, eventTime, playbackTime } from './src/shotTime.js'
import { nextPlayer } from './src/multiplayer.js'
import { recordShot } from './src/records.js'
import { shotFeedback } from './src/rewards.js'

test('Every green provides varied, safe and restorable pins', () => {
  const rnd = random(391)
  for (const base of holes) {
    const seen = new Set()
    for (let i = 0; i < 150; i++) {
      const h = placePin(base, null, rnd)
      const { pinX: x, pinZ: z } = h
      assert.equal(lie(h, x, z), 'Green')
      assert.ok(greenEdge(h, x, z) <= -3 && bunker(h, x, z) >= 3)
      assert.deepEqual(placePin(base, [x, z]), h)
      seen.add([x, z].join())
    }
    assert.ok(seen.size > 100)
    assert.deepEqual(placePin(base, [Infinity, 91]), placePin(base, [0, 0]))
  }
})
const h = placePin(holes[0], [3, 1])
const putt = (angle) => simulate(h, 3, 4, angle, 14, targetPower(h, 3, 4, angle, 14))
test('Off-center cup guides, captures, scores and orders the next turn', () => {
  const f = putt(0)
  assert.equal(f.sink, true)
  assert.deepEqual([f.end.x, f.end.z], [3, 1])
  const feedback = shotFeedback({ flight: f, pinX: 3, pinZ: 1 })
  assert.equal(feedback.detail, '9 ft')
  assert.equal(
    nextPlayer(
      [
        { x: -1, z: 0, n: 1 },
        { x: 3, z: 2, n: 1 },
      ],
      0,
      1,
      h,
    ),
    0,
  )
})
test('Close calls extend playback while audio and simulated positions stay aligned', () => {
  for (const angle of [0, 2]) {
    const f = putt(angle)
    assert.equal(f.sink, angle === 0)
    directShot(f, h, false)
    assert.ok(f.duration > f.dur)
    for (const i of [0, 100, f.drama.index, f.path.length - 1]) {
      const t = playbackTime(f, eventTime(f, i))
      assert.ok(sample(f, t / f.dur).distanceTo(f.path[i]) < 1e-7)
    }
  }
  const miss = putt(6)
  directShot(miss, h, false)
  assert.equal(miss.duration, miss.dur)
  const reduced = putt(0)
  directShot(reduced, h, true)
  assert.equal(reduced.duration, reduced.dur)
})
test('Records ignore penalties, missed putts and worse scores and use the current pin', () => {
  const records = {}
  recordShot(records, h, 0, putt(2), 1, 'Green')
  assert.deepEqual(records, {})
  recordShot(records, h, 0, putt(0), 2, 'Green')
  recordShot(records, h, 0, putt(0), 3, 'Green')
  assert.deepEqual(records, { putt: 3, holes: { 0: 2 } })
  const shot = { path: [{ x: 3, z: 301 }], end: { x: 3, z: 1.5 } }
  recordShot(records, h, 0, shot, 1, 'Green')
  assert.equal(records.approach, 0.5)
  recordShot(records, holes[1], 1, shot, 1, 'Fairway')
  recordShot(records, holes[1], 1, { ...shot, end: { x: 3, z: -10 }, penalty: 'Out' }, 1, 'Fairway')
  assert.equal(records.drive, 299.5)
})
