// randomUUID is unavailable on HTTP LAN addresses.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}

export function lobbyLink(code, create, receive, fail) {
  const key = (sessionStorage['golf-' + code] ||= uuid())
  let socket,
    retry,
    heartbeat,
    last,
    stopped = false
  const link = { code, seats: [], connected: false, revision: 0, send, close, error: '' }
  function send(type, args) {
    if (link.connected && socket.readyState === 1)
      socket.send(JSON.stringify({ type, revision: link.revision, ...args }))
  }
  function close() {
    stopped = true
    clearTimeout(retry)
    clearInterval(heartbeat)
    socket.close()
  }
  function connect() {
    const url = new URL('/lobby', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('code', code)
    if (create) url.searchParams.set('create', '1')
    socket = new WebSocket(url)
    last = Date.now()
    socket.onopen = () => socket.send(JSON.stringify({ key }))
    socket.onmessage = ({ data }) => {
      if (stopped) return
      last = Date.now()
      const state = JSON.parse(data)
      if (state.pong) return
      if (state.fatal) {
        close()
        return fail(state.error)
      }
      if (state.error) {
        link.error = state.error
        return receive(null)
      }
      create = false
      link.error = ''
      link.connected = true
      receive(state)
    }
    socket.onclose = () => {
      if (stopped) return
      link.connected = false
      if (!link.seats.length) {
        close()
        return fail('Cannot reach the lobby. Check your connection and try again.')
      }
      receive(null)
      retry = setTimeout(connect, 1500)
    }
  }
  connect()
  heartbeat = setInterval(() => {
    if (Date.now() - last > 30000) socket.close()
    else send('ping')
  }, 10000)
  return link
}
