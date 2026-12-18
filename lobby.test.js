import test from 'node:test'
import assert from 'node:assert/strict'
import { Lobby, validCode } from './lobby.js'

class Client extends EventTarget {
  readyState = 1
  constructor(lobby, create = false, key = crypto.randomUUID()) {
    super()
    this.key = key
    lobby.connect(this, create)
    this.input({ key })
  }
  input(message) {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
  send(data) {
    this.last = JSON.parse(data)
    if (this.last.seats) this.state = this.last
  }
  close() {
    this.readyState = 3
    this.dispatchEvent(new Event('close'))
  }
  swing(phone = false) {
    const { revision, game } = this.state
    const { ci, angle } = game.players[game.active]
    this.input({ type: 'swing', power: 0.6, ci, angle, revision, phone })
  }
}

test('all laptops can invite, edit the shared roster and start, with four golfers maximum', () => {
  assert.ok(validCode('XY23QR'))
  assert.ok(!validCode('123'))
  const lobby = new Lobby()
  assert.match(new Client(lobby).last.error, /not found/)
  const host = new Client(lobby, true)
  assert.match(new Client(lobby, true).last.error, /taken/)
  const guest = new Client(lobby)
  guest.input({ type: 'add' })
  const third = new Client(lobby)
  assert.match(new Client(lobby).last.error, /full/)
  assert.deepEqual(
    guest.state.seats.map((p) => p.mine),
    [false, true, true, false],
  )
  assert.equal(JSON.stringify(guest.state).includes(host.key), false)
  guest.input({ type: 'name', id: guest.state.seats[2].id, name: 'Sam' })
  assert.equal(host.state.seats[2].name, 'Sam')
  third.input({ type: 'start' })
  assert.equal(host.state.game.players[2].name, 'Sam')
  assert.deepEqual(host.state.game, guest.state.game)
  assert.match(new Client(lobby).last.error, /already started/)
})

test('turns, scores and wind agree across reconnect, replay and next hole', () => {
  const lobby = new Lobby()
  const a = new Client(lobby, true)
  const b = new Client(lobby)
  b.input({ type: 'start' })
  const initial = b.state
  b.swing()
  assert.match(b.last.error, /turn/)
  a.swing()
  assert.deepEqual(a.state.game, b.state.game)
  assert.equal(a.state.game.active, 1)
  b.input({ type: 'reset', revision: initial.revision })
  assert.match(b.last.error, /turn/)
  b.close()
  assert.equal(a.state.seats[1].online, false)
  const c = new Client(lobby, false, b.key)
  assert.deepEqual(c.state.game, a.state.game)
  c.input({ type: 'reset', revision: c.state.revision })
  assert.deepEqual(c.state.game, initial.game)
  a.close()
  c.input({ type: 'claim', revision: c.state.revision })
  assert.ok(c.state.seats.every((s) => s.mine))
  for (let i = 0; i < 24 && !c.state.game.players.every((p) => p.done); i++) c.swing()
  const scores = c.state.game.players.map((p) => p.scores)
  assert.ok(scores.every((s) => s.length === 1))
  c.input({ type: 'next', revision: c.state.revision })
  assert.equal(c.state.game.hi, 1)
  assert.deepEqual(
    c.state.game.players.map((p) => p.scores),
    scores,
  )
})

test('the lobby survives its creator leaving and offline seats can be removed', () => {
  const lobby = new Lobby()
  const a = new Client(lobby, true)
  const b = new Client(lobby)
  a.input({ type: 'leave' })
  assert.equal(b.state.seats.length, 1)
  const c = new Client(lobby)
  c.close()
  b.input({ type: 'remove', id: b.state.seats[1].id })
  b.input({ type: 'add' })
  b.input({ type: 'start' })
  assert.equal(b.state.game.players.length, 2)
})

test('manual distance follows aim across screens and clears after a swing', () => {
  const lobby = new Lobby()
  const host = new Client(lobby, true)
  const guest = new Client(lobby)
  host.input({ type: 'start' })
  const { revision, game } = host.state
  const { ci, angle } = game.players[0]
  const aim = manualPower => host.input({ type: 'aim', revision, ci, angle, manualPower })
  aim(1.5)
  assert.equal(guest.state.game.players[0].manualPower, null)
  aim(0.72)
  assert.equal(guest.state.game.players[0].manualPower, 0.72)
  host.swing()
  assert.equal(guest.state.game.players[0].manualPower, null)
})

test('one computer swing marks only that golfer through later phone shots and holes', () => {
  const host = new Client(new Lobby(), true)
  host.input({ type: 'add' })
  host.input({ type: 'start' })
  const marks = () => host.state.game.players.map((p) => p.inputs.flat().includes('keyboard'))
  host.swing()
  assert.deepEqual(marks(), [true, false])
  for (let i = 0; i < 24 && !host.state.game.players.every((p) => p.done); i++) host.swing(true)
  assert.equal(host.state.game.players[0].inputs[0][0], 'keyboard')
  assert.equal(host.state.game.players[0].inputs[0][1], 'phone')
  host.input({ type: 'next', revision: host.state.revision })
  assert.equal(host.state.game.hi, 1)
  assert.deepEqual(marks(), [true, false])
  host.input({ type: 'restart', revision: host.state.revision })
  assert.deepEqual(marks(), [false, false])
})
