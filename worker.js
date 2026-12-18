import { Lobby, validCode } from './lobby.js'
import { DurableObject } from 'cloudflare:workers'

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/pair-config') return Response.json({ origin: '' })
    if (url.pathname === '/lobby') {
      const code = url.searchParams.get('code')
      if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
      if (!validCode(code) || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
        return new Response(null, { status: 400 })
      return env.LOBBIES.getByName(code).fetch(request)
    }
    if (url.pathname !== '/swing') return new Response(null, { status: 404 })
    const room = url.searchParams.get('room')
    const role = url.searchParams.get('role')
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(room) ||
        !['tv', 'phone'].includes(role)) return new Response(null, { status: 400 })
    return env.ROOMS.getByName(room).fetch(request)
  },
}

export class SwingRoom extends DurableObject {
  fetch(request) {
    const role = new URL(request.url).searchParams.get('role')
    const [client, server] = Object.values(new WebSocketPair())
    for (const old of this.ctx.getWebSockets(role)) old.close(1000, 'Replaced')
    this.ctx.acceptWebSocket(server, [role])
    this.notify()
    return new Response(null, { status: 101, webSocket: client })
  }

  active(role) {
    return this.ctx.getWebSockets(role).find(socket => socket.readyState === WebSocket.OPEN)
  }

  notify() {
    const tv = this.active('tv'), phone = this.active('phone')
    const state = JSON.stringify({ linked: !!(tv && phone) })
    tv?.send(state)
    phone?.send(state)
  }

  webSocketMessage(socket, data) {
    if (typeof data !== 'string' || data.length > 4096) return socket.close(1009, 'Invalid frame')
    const [role] = this.ctx.getTags(socket)
    if (this.active(role) !== socket) return
    let msg
    try { msg = JSON.parse(data) } catch { return }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || 'linked' in msg || 'pong' in msg) return
    if (msg.ping) socket.send(JSON.stringify({ pong: msg.ping }))
    else this.active(role === 'tv' ? 'phone' : 'tv')?.send(data)
  }

  webSocketClose() { this.notify() }
  webSocketError(socket) {
    socket.close(1011, 'Connection error')
    this.notify()
  }
}

export class GolfLobby extends DurableObject {
  lobby = new Lobby()

  fetch(request) {
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    this.lobby.connect(server, new URL(request.url).searchParams.has('create'))
    return new Response(null, { status: 101, webSocket: client })
  }
}
