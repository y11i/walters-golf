import { holes, placePin, holeWind, lie } from './src/holes.js'
import { bag, caddie, simulate } from './src/physics.js'
import { teeOrder, nextPlayer, recordInput } from './src/multiplayer.js'
import { resolveSwing } from './src/swing.js'
import { hats, assignHats, chooseHat } from './src/hatSelection.js'

export const validCode = (code) => /^[A-HJ-NP-Z2-9]{6}$/.test(code || '')

// One instance per code. Connection secrets never appear in the public roster.
export class Lobby {
  clients = new Map()
  seats = []
  revision = 0
  game = null

  connect(socket, create) {
    const reject = (error) => {
      socket.send(JSON.stringify({ error, fatal: true }))
      socket.close(1000, 'Unavailable')
    }
    let key
    let last = Date.now()
    // A laptop going to sleep can leave a half-open connection behind.
    const heartbeat = setInterval(() => {
      if (Date.now() - last > 90000) {
        disconnect()
        socket.close(4000, 'Timed out')
      }
    }, 30000)
    heartbeat.unref?.()
    socket.addEventListener('message', ({ data }) => {
      if (typeof data !== 'string' || data.length > 1024) return socket.close(1009, 'Invalid message')
      let m
      try {
        m = JSON.parse(data)
      } catch {
        return
      }
      last = Date.now()
      if (!m || typeof m !== 'object') return
      if (!key) {
        if (typeof m.key !== 'string' || !/^[a-f0-9-]{36}$/.test(m.key)) return reject('Invalid connection.')
        if (create && this.seats.length) return reject('Code taken. Create another lobby.')
        if (!create && !this.seats.length) return reject('Lobby not found. Check the code.')
        const returning = this.seats.some((s) => s.key === m.key)
        if (!returning) {
          if (this.game) return reject('This round has already started.')
          if (this.seats.length >= 4) return reject('Lobby full. Four golfers maximum.')
          this.add(m.key)
        }
        key = m.key
        const old = this.clients.get(key)
        this.clients.set(key, socket)
        if (old) {
          old.send(JSON.stringify({ error: 'Lobby opened in another tab.', fatal: true }))
          old.close(1000, 'Replaced')
        }
        return this.broadcast()
      }
      if (socket !== this.clients.get(key)) return
      if (m.type === 'ping') return socket.send('{"pong":true}')
      if (m.type === 'leave') {
        if (!this.game) this.seats = this.seats.filter((s) => s.key !== key)
        socket.close(1000, 'Left')
        return
      }
      this.command(key, m)
    })
    const disconnect = () => {
      clearInterval(heartbeat)
      if (!key || this.clients.get(key) !== socket) return
      this.clients.delete(key)
      this.broadcast()
    }
    socket.addEventListener('close', disconnect)
    socket.addEventListener('error', disconnect)
  }

  add(key) {
    this.seats.push({ key, id: crypto.randomUUID(), name: '' })
  }

  removable(seat) {
    return !this.clients.has(seat.key) || this.seats.some((s) => s !== seat && s.key === seat.key)
  }

  broadcast(shot) {
    for (const [key, socket] of this.clients) {
      if (socket.readyState !== 1) continue
      const seats = this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        removable: this.removable(s),
        mine: s.key === key,
        online: this.clients.has(s.key),
      }))
      socket.send(JSON.stringify({ seats, game: this.game, shot, revision: this.revision }))
    }
  }

  command(key, m) {
    const seat = this.seats.find((s) => s.id === m.id)
    const g = this.game
    const fail = (error) => this.clients.get(key).send(JSON.stringify({ error }))
    if (!g) {
      if (m.type === 'add' && this.seats.length < 4) this.add(key)
      else if (m.type === 'name' && seat && typeof m.name === 'string') seat.name = m.name.slice(0, 14)
      else if (m.type === 'remove' && seat && this.removable(seat)) {
        this.seats.splice(this.seats.indexOf(seat), 1)
      } else if (
        m.type === 'start' &&
        this.seats.length >= 2 &&
        this.seats.every((s) => this.clients.has(s.key))
      ) {
        this.start(0)
      } else return fail('Roster changed. Check the golfers and try again.')
    } else {
      if (m.revision !== this.revision) return fail('The turn changed.')
      const owner = this.seats[g.active]
      const p = g.players[g.active]
      if (m.type === 'claim' && !this.clients.has(owner.key)) owner.key = key
      else if (m.type === 'next' && p.done) this.start((g.hi + 1) % holes.length)
      else if (m.type === 'restart') this.start(0)
      else if (m.type === 'reset') this.start(g.hi, true)
      else if (owner.key !== key || p.done) return fail('Wait for your turn.')
      else if (m.type === 'hat' && Number.isInteger(m.hat) && hats[m.hat])
        chooseHat(g.players, g.active, m.hat)
      else if (
        ['aim', 'swing'].includes(m.type) &&
        bag(lie(this.h, p.x, p.z)).includes(m.ci) &&
        Number.isInteger(m.angle) &&
        Math.abs(m.angle) <= 70
      ) {
        p.angle = m.angle
        p.ci = m.ci
        p.manualPower = m.type === 'aim' && Number.isFinite(m.manualPower) && m.manualPower >= 0.005 && m.manualPower <= 1
          ? m.manualPower : null
        if (m.type === 'swing' && Number.isFinite(m.power) && m.power >= 0.002) {
          const shot = { phone: m.phone === true, ...resolveSwing(m.power, p.ci), angle: p.angle, ci: p.ci }
          const f = simulate(this.h, p.x, p.z, p.angle + shot.miss, p.ci, shot.power, true, g.wind)
          recordInput(p, g.hi, shot.phone)
          p.n += f.penalty ? 2 : 1
          if (!f.penalty) Object.assign(p, { x: f.end.x, z: f.end.z })
          if (f.sink || p.n >= this.h.par + 5) {
            p.done = true
            p.scores.push(p.n)
          } else Object.assign(p, caddie(this.h, p.x, p.z))
          const next = nextPlayer(g.players, g.hi, g.active, this.h)
          if (next >= 0) g.active = next
          this.revision++
          return this.broadcast(shot)
        }
        return this.broadcast()
      } else return fail('Invalid action.')
    }
    if (this.game) this.revision++
    this.broadcast()
  }

  start(hi, replay = false) {
    const h = (this.h = replay ? this.h : placePin(holes[hi]))
    const players = this.seats.map((s, i) => ({
      name: s.name.trim() || 'Player ' + (i + 1),
      inputs: this.game?.players[i]?.inputs?.slice(0, hi) ?? [],
      scores: this.game?.players[i].scores.slice(0, hi) || [],
      hat: hi || replay ? this.game.players[i].hat : undefined,
      x: 0,
      z: h.length,
      n: 0,
      done: false,
      ...caddie(h, 0, h.length),
    }))
    assignHats(players)
    this.game = {
      hi,
      players,
      active: teeOrder(players, hi)[0],
      pin: [h.pinX, h.pinZ],
      wind: replay ? this.game.wind : holeWind(h),
    }
  }
}
