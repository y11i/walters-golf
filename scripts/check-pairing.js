import WebSocket from 'ws'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const origin = process.argv[2] || 'http://localhost:8789'
const room = crypto.randomUUID()
const clients = []
function connect(role, id = room) {
  const ws = new WebSocket(origin.replace(/^http/, 'ws') + '/swing?role=' + role + '&room=' + id, { origin })
  clients.push(ws)
  return ws
}
async function expect(ws, value) {
  const [data] = await once(ws, 'message', {signal: AbortSignal.timeout(8000)})
  assert.deepEqual(JSON.parse(data), value)
}
try {
  assert.deepEqual(await (await fetch(origin + '/pair-config')).json(), {origin:''})
  const tv = connect('tv')
  await expect(tv, {linked:false})
  const other = connect('phone', crypto.randomUUID())
  await expect(other, {linked:false})
  const phone = connect('phone')
  await Promise.all([tv, phone].map(ws => expect(ws, {linked:true})))
  for (const [sender, receiver, data] of [
    [phone, phone, {ping:123}], [phone, tv, {protocol:3,action:'view'}], [tv, phone, {state:true,ci:2}]
  ]) {
    sender.send(JSON.stringify(data))
    await expect(receiver, data.ping ? {pong:data.ping} : data)
  }
  phone.close()
  await expect(tv, {linked:false})
  const retry = connect('phone')
  await Promise.all([tv, retry].map(ws => expect(ws, {linked:true})))
  console.log('Pairing, separate rooms, heartbeat, two-way messages and reconnection passed')
} finally {
  for (const ws of clients) ws.terminate()
}
