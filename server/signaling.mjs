import { createServer } from 'node:http'
import { randomInt } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'

const PORT = Number(process.env.PORT || 8787)
const HOST = process.env.HOST || '127.0.0.1'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const rooms = new Map()
const clients = new WeakMap()
const server = createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, rooms: rooms.size })); return }
  res.writeHead(404); res.end()
})
const wss = new WebSocketServer({ server, maxPayload: 32 * 1024 })

function send(ws, message) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message)) }
function roomCode() {
  for (let tries = 0; tries < 30; tries++) {
    let code = ''
    for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)]
    if (!rooms.has(code)) return code
  }
  throw new Error('房間代碼暫時無法建立')
}
function closeRoom(ws) {
  const state = clients.get(ws)
  if (!state) return
  const room = rooms.get(state.code)
  if (!room) { clients.delete(ws); return }
  if (state.role === 'host') {
    rooms.delete(state.code)
    for (const [peerId, guest] of room.guests) {
      send(guest, { type: 'peer-left', peerId })
      clients.delete(guest)
      room.guests.delete(peerId)
      guest.close()
    }
  } else {
    room.guests.delete(state.peerId)
    send(room.host, { type: 'peer-left', peerId: state.peerId })
  }
  clients.delete(ws)
}
wss.on('connection', ws => {
  let count = 0, windowStart = Date.now()
  ws.on('message', raw => {
    try {
      const now = Date.now()
      if (now - windowStart > 1000) { windowStart = now; count = 0 }
      if (++count > 40) { send(ws, { type: 'error', message: '訊息過於頻繁' }); return }
      const msg = JSON.parse(raw.toString())
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return
      if (msg.type === 'ping') {
        if (Number.isFinite(msg.nonce)) send(ws, { type: 'pong', nonce: msg.nonce })
      } else if (msg.type === 'create') {
        if (clients.has(ws)) return
        const code = roomCode()
        const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
        rooms.set(code, { host: ws, guests: new Map(), capacity, created: now, started: false, members: new Set(), banned: new Set() })
        clients.set(ws, { code, role: 'host' })
        send(ws, { type: 'created', code, capacity })
      } else if (msg.type === 'join') {
        if (clients.has(ws)) return
        const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
        const room = rooms.get(code)
        const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
        if (!room || room.host.readyState !== WebSocket.OPEN) { send(ws, { type: 'error', message: '房間不存在或房主已離開' }); return }
        if (clientId && room.banned.has(clientId)) { send(ws, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' }); return }
        if (room.started && (!clientId || !room.members.has(clientId))) { send(ws, { type: 'error', message: '戰局已開始，無法加入此房間。請請房主建立新房間。' }); return }
        if (room.guests.size >= room.capacity - 1) { send(ws, { type: 'error', message: '房間已滿，無法加入' }); return }
        let seat = 1
        while (room.guests.has(`p${seat}`)) seat++
        const peerId = `p${seat}`
        room.guests.set(peerId, ws)
        if (clientId) room.members.add(clientId)
        clients.set(ws, { code, role: 'guest', peerId, clientId })
        send(ws, { type: 'joined', code, peerId, capacity: room.capacity })
        send(room.host, { type: 'peer-joined', peerId, team: seat })
      } else if (msg.type === 'lock-room') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        if (room) room.started = true
      } else if (msg.type === 'reject-peer') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
        const guest = room?.guests.get(peerId)
        if (room && guest) {
          send(guest, { type: 'error', message: typeof msg.data?.message === 'string' ? msg.data.message : '戰局已開始，無法加入此房間。' })
          room.guests.delete(peerId)
          clients.delete(guest)
          guest.close(4001, '房間已開戰')
        }
      } else if (msg.type === 'kick-peer') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
        const guest = room?.guests.get(peerId)
        const guestState = guest && clients.get(guest)
        if (room && !room.started && guest && guestState) {
          if (guestState.clientId) { room.banned.add(guestState.clientId); room.members.delete(guestState.clientId) }
          send(guest, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' })
          room.guests.delete(peerId)
          clients.delete(guest)
          send(ws, { type: 'peer-left', peerId, kicked: true })
          guest.close(4002, '房主已移出房間')
        }
      } else if (['offer', 'answer', 'candidate', 'restart-request'].includes(msg.type)) {
        const state = clients.get(ws)
        if (!state || !msg.data || JSON.stringify(msg.data).length > 24 * 1024) return
        const room = rooms.get(state.code)
        if (!room) return
        let peerId = typeof msg.peerId === 'string' ? msg.peerId : state.peerId
        if (!peerId && state.role === 'host' && room.guests.size === 1) peerId = room.guests.keys().next().value
        if (!peerId) return
        const peer = state.role === 'host' ? room.guests.get(peerId) : room.host
        if (msg.type === 'offer' && state.role !== 'host') return
        if (msg.type === 'answer' && state.role !== 'guest') return
        if (msg.type === 'restart-request' && state.role !== 'guest') return
        if (state.role === 'guest' && peerId !== state.peerId) return
        send(peer, { type: msg.type, data: msg.data, peerId })
      }
    } catch { send(ws, { type: 'error', message: '訊息格式錯誤' }) }
  })
  ws.on('close', () => closeRoom(ws))
  ws.on('error', () => closeRoom(ws))
})

setInterval(() => {
  const now = Date.now()
  for (const [code, room] of rooms) if (now - room.created > 2 * 60 * 60 * 1000) {
    send(room.host, { type: 'error', message: '房間逾時' })
    for (const guest of room.guests.values()) send(guest, { type: 'error', message: '房間逾時' })
    room.host.close()
    for (const guest of room.guests.values()) guest.close()
    rooms.delete(code)
  }
}, 60_000).unref()

server.listen(PORT, HOST, () => console.log(`南海爭霸訊號服務：http://${HOST}:${PORT}（WebSocket 同埠）`))
