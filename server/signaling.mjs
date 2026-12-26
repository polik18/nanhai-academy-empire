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
  if (state.role === 'visitor') {
    // v1.813（A-22）：洽談訪客不佔席位，離開只通知房主，不動房間。
    room.visitors.delete(state.visitorId)
    send(room.host, { type: 'pre-join-chat-left', visitorId: state.visitorId })
    clients.delete(ws)
    return
  }
  if (state.role === 'host') {
    rooms.delete(state.code)
    for (const [visitorId, visitor] of room.visitors) {
      // v1.813（A-22）：房主離開即房間結束，洽談中的訪客也收到明確通知。
      send(visitor, { type: 'room-ended', message: '房主已離開，房間已結束' })
      clients.delete(visitor)
      visitor.close()
    }
    room.visitors.clear()
    for (const [peerId, guest] of room.guests) {
      // 23 項：房主離開即房間結束，訪客應收到明確的 room-ended，
      // 而不是容易誤解為自己離線的 peer-left。
      send(guest, { type: 'room-ended', message: '房主已離開，房間已結束' })
      clients.delete(guest)
      room.guests.delete(peerId)
      guest.close()
    }
  } else {
    // 23 項：重連接手舊席位時，舊連線的關閉事件不得刪掉新連線的席位。
    if (room.guests.get(state.peerId) === ws) {
      room.guests.delete(state.peerId)
      send(room.host, { type: 'peer-left', peerId: state.peerId })
    }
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
      } else if (msg.type === 'pre-join-chat') {
        // v1.813（A-22）：加入前洽談。訪客經訊號服務與房主對話，不佔席位、
        // 不計入房間人數；一間房同時只接受一位洽談訪客。
        const state = clients.get(ws)
        const cleanNickname = typeof msg.nickname === 'string' ? msg.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
        if (!state) {
          // 尚未註冊的連線：第一則 pre-join-chat 是開洽談（須帶房號），不是訊息。
          const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
          const room = rooms.get(code)
          const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
          if (!room || room.host.readyState !== WebSocket.OPEN) { send(ws, { type: 'error', message: '房間不存在或房主已離開' }); return }
          if (clientId && room.banned.has(clientId)) { send(ws, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' }); return }
          if (room.started) { send(ws, { type: 'error', message: '戰局已開始，無法洽談' }); return }
          if (room.visitors.size >= 1) { send(ws, { type: 'error', message: '房主正在與另一位玩家洽談，請稍後再試' }); return }
          const visitorId = `v${++room.visitorSeq}`
          room.visitors.set(visitorId, ws)
          clients.set(ws, { code, role: 'visitor', visitorId, nickname: cleanNickname, clientId })
          send(ws, { type: 'pre-join-chat-opened', visitorId, code })
          send(room.host, { type: 'pre-join-chat-started', visitorId, nickname: cleanNickname })
          return
        }
        if (state.role === 'visitor') {
          const room = rooms.get(state.code)
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : ''
          const messageId = typeof msg.messageId === 'string' && msg.messageId.length >= 1 && msg.messageId.length <= 128 ? msg.messageId : ''
          if (!room || !text || !messageId) return
          send(room.host, { type: 'pre-join-chat', visitorId: state.visitorId, nickname: state.nickname, text, messageId })
          return
        }
        if (state.role === 'host') {
          const room = rooms.get(state.code)
          const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
          const visitor = room?.visitors.get(visitorId)
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : ''
          const messageId = typeof msg.messageId === 'string' && msg.messageId.length >= 1 && msg.messageId.length <= 128 ? msg.messageId : ''
          if (!visitor || !text || !messageId) return
          send(visitor, { type: 'pre-join-chat', visitorId, nickname: cleanNickname, text, messageId, fromHost: true })
          return
        }
      } else if (msg.type === 'pre-join-chat-end') {
        // v1.813（A-22）：只有房主能主動結束洽談；訪客離開只要關閉連線即可。
        const state = clients.get(ws)
        if (!state || state.role !== 'host') return
        const room = rooms.get(state.code)
        const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
        const visitor = room?.visitors.get(visitorId)
        if (!visitor) return
        send(visitor, { type: 'pre-join-chat-ended', message: typeof msg.message === 'string' && msg.message.trim() ? msg.message.trim().slice(0, 120) : '房主已結束洽談。' })
        room.visitors.delete(visitorId)
        clients.delete(visitor)
        visitor.close(1000, '房主已結束洽談')
      } else if (msg.type === 'create') {
        if (clients.has(ws)) return
        const code = roomCode()
        const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
        rooms.set(code, { host: ws, guests: new Map(), capacity, created: now, started: false, members: new Map(), banned: new Set(), visitors: new Map(), visitorSeq: 0 })
        clients.set(ws, { code, role: 'host' })
        send(ws, { type: 'created', code, capacity })
      } else if (msg.type === 'join') {
        if (clients.has(ws)) return
        const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
        const room = rooms.get(code)
        const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
        if (!room || room.host.readyState !== WebSocket.OPEN) { send(ws, { type: 'error', code: 'room-ended', message: '房間不存在或房主已離開' }); return }
        if (clientId && room.banned.has(clientId)) { send(ws, { type: 'error', code: 'room-ended', message: '房主已將你移出此房間，無法重新加入。' }); return }
        // 23 項：同一 clientId 重連必須回到原席位，不可被分到第一個空席；
        // 若原席位的舊連線還在（例如 RTC 斷線但訊號連線尚未關閉），先關掉
        // 舊連線再由新連線接手，避免同一席位出現兩條連線。closeRoom 已
        // 防呆：舊連線的關閉事件不會刪掉新連線的席位。
        let peerId = ''
        let reconnected = false
        if (clientId && room.members.has(clientId)) {
          peerId = room.members.get(clientId)
          const previous = room.guests.get(peerId)
          if (previous && previous !== ws) { room.guests.delete(peerId); clients.delete(previous); previous.close() }
          reconnected = true
        } else {
          if (room.started) { send(ws, { type: 'error', code: 'room-started', message: '戰局已開始，無法加入此房間。請請房主建立新房間。' }); return }
          if (room.guests.size >= room.capacity - 1) { send(ws, { type: 'error', code: 'room-full', message: '房間已滿，無法加入' }); return }
          let seat = 1
          while (room.guests.has(`p${seat}`)) seat++
          peerId = `p${seat}`
        }
        const seat = Number(peerId.slice(1))
        room.guests.set(peerId, ws)
        if (clientId) room.members.set(clientId, peerId)
        clients.set(ws, { code, role: 'guest', peerId, clientId })
        send(ws, { type: 'joined', code, peerId, capacity: room.capacity, ...(reconnected ? { reconnected: true } : {}) })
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
    send(room.host, { type: 'error', code: 'room-ended', message: '房間逾時' })
    for (const guest of room.guests.values()) send(guest, { type: 'error', code: 'room-ended', message: '房間逾時' })
    room.host.close()
    for (const guest of room.guests.values()) guest.close()
    rooms.delete(code)
  }
}, 60_000).unref()

server.listen(PORT, HOST, () => console.log(`南海爭霸訊號服務：http://${HOST}:${PORT}（WebSocket 同埠）`))
