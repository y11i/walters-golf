// Each seat owns a separate room so reconnecting one phone leaves the others alone.
export function controllerLink(room, phone, onLink, onMessage) {
  let socket,
    lastSignal,
    retry,
    stopped = false
  const link = { room, linked: false, current: false, latency: 0, start, send, close }
  function send(message) {
    if (socket?.readyState === 1) socket.send(JSON.stringify(phone ? { ...message, protocol: 3 } : message))
  }
  function reset(linked) {
    link.linked = linked
    link.current = false
    link.connectedAt = performance.now()
    onLink(link)
  }
  function connect() {
    const url = new URL('/swing', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    url.search = new URLSearchParams({ room, role: phone ? 'phone' : 'tv' })
    socket = new WebSocket(url)
    socket.onopen = () => (lastSignal = performance.now())
    socket.onclose = () => {
      if (stopped) return
      reset(false)
      retry = setTimeout(connect, 1000)
    }
    socket.onmessage = ({ data }) => {
      if (stopped || socket.readyState !== 1) return
      const now = performance.now()
      if (now - lastSignal > 2200) return socket.close()
      lastSignal = now
      const o = JSON.parse(data)
      if (o.pong) link.latency = Math.round(now - o.pong)
      else if (o.linked !== undefined) reset(o.linked)
      else onMessage(link, o, now)
    }
  }
  const heartbeat = setInterval(() => {
    if (socket?.readyState !== 1) return
    if (performance.now() - lastSignal > 2200) socket.close()
    else send({ ping: performance.now() })
  }, 500)
  function close() {
    stopped = true
    clearInterval(heartbeat)
    clearTimeout(retry)
    socket?.close()
  }
  function start() { if (!socket && !stopped) connect() }
  if (phone) start()
  return link
}
