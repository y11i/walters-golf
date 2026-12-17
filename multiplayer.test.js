import test from 'node:test'
import assert from 'node:assert/strict'
import { nextPlayer, teeOrder, strokes, winners } from './src/multiplayer.js'

const ball = (x, z, n = 1, done = false) => ({ x, z, n, done, scores: [] })
test('finish tee shots before replaying a penalty or a shot past the tee', () => {
  const group = [ball(0, 155, 2), ball(0, 172), ball(0, 155, 0)]
  assert.equal(nextPlayer(group, 0, 1), 2)
  group[2] = ball(3, 10)
  assert.equal(nextPlayer(group, 0, 2), 1)
  assert.equal(nextPlayer(group, 0, 1), 1)
})
test('use radial distance, rotate ties and skip picked-up balls', () => {
  const group = [ball(3, -4), ball(0, 5), ball(0, 160, 8, true)]
  assert.equal(nextPlayer(group, 0, 0), 1)
  assert.equal(nextPlayer(group, 0, 1), 0)
  group[1].z = 4.99
  assert.equal(nextPlayer(group, 0, 0), 0)
  group[0].done = true
  assert.equal(nextPlayer(group, 0, 0), 1)
  group[1].done = true
  assert.equal(nextPlayer(group, 0, 1), -1)
})
test('honors persist through ties and live strokes count exactly once', () => {
  const group = [
    [4, 3],
    [3, 3],
    [5, 2],
  ].map((scores, i) => ({ ...ball(0, 0, 2, true), name: 'P' + i, scores }))
  assert.deepEqual(teeOrder(group, 2), [2, 1, 0])
  assert.deepEqual(winners(group), ['P1'])
  group[1].scores[1]++
  assert.deepEqual(winners(group), ['P0', 'P1', 'P2'])
  group[0].done = false
  assert.equal(strokes(group[0]), 9)
})
