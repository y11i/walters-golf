import test from 'node:test'
import assert from 'node:assert/strict'
import { visualSwing } from './src/visualSwing.js'

test('club preview eases toward a swing and returns to address', () => {
  const preview = visualSwing()
  const first = preview.update(1.5, 1 / 60)
  assert.ok(first > 0 && first < 1.5)
  let pose = first
  for (let i = 0; i < 60; i++) pose = preview.update(1.5, 1 / 60)
  assert.ok(Math.abs(pose - 1.5) < 0.001)
  for (let i = 0; i < 60; i++) pose = preview.update(0, 1 / 60)
  assert.equal(pose, 0)
})

test('tiny sensor changes do not move a held club', () => {
  const preview = visualSwing()
  for (let i = 0; i < 60; i++) preview.update(0.8, 1 / 60)
  const pose = preview.update(0.81, 1 / 60)
  for (let i = 0; i < 60; i++)
    assert.ok(Math.abs(preview.update(i % 2 ? 0.79 : 0.81, 1 / 60) - pose) < 0.001)
  preview.reset()
  assert.equal(preview.update(0, 1 / 60), 0)
})

test('Pressing during the finish eases across address into a new swing', () => {
  const club = visualSwing()
  club.reset(-1.4)
  let last = -1.4
  for (let i = 0; i < 45; i++) {
    const angle = club.update(0.5, 1 / 60)
    assert.ok(angle >= last && angle - last < 0.24)
    last = angle
  }
  assert.ok(last > 0.49)
})
