import { createServer } from 'node:http'
import { randomInt, randomUUID } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'

const PORT = Number(process.env.PORT || 8787)
const HOST = process.env.HOST || '127.0.0.1'
const MAX_ROOM_AGE = 2 * 60 * 60 * 1000
const ROOM_AGE_EXPIRED_MESSAGE = '房間已結束：已達兩小時上限。請建立新房間，本局不能接續。'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const rooms = new Map()
const clients = new WeakMap()
const preJoinOpenAttempts = new Map()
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
function consumePreJoinOpenRate(clientId, code, now) {
  if (!clientId) return { allowed: true, retryAfterMs: 0 }
  const key = `${clientId}:${code}`
  let bucket = preJoinOpenAttempts.get(key)
  if (!bucket || now < bucket.startedAt || now - bucket.startedAt >= 10 * 60 * 1000) bucket = { startedAt: now, count: 0 }
  if (bucket.count >= 3) return { allowed: false, retryAfterMs: Math.max(1, bucket.startedAt + 10 * 60 * 1000 - now) }
  bucket.count++
  preJoinOpenAttempts.set(key, bucket)
  if (preJoinOpenAttempts.size > 2000) {
    for (const [entry, value] of preJoinOpenAttempts) if (now - value.startedAt >= 10 * 60 * 1000) preJoinOpenAttempts.delete(entry)
  }
  return { allowed: true, retryAfterMs: 0 }
}
function closeRoom(ws) {
  const state = clients.get(ws)
  if (!state) return
  const room = rooms.get(state.code)
  if (!room) { clients.delete(ws); return }
  if (state.role === 'visitor') {
    // v1.813（A-22）：洽談訪客不佔席位，離開只通知房主，不動房間。
    room.visitors.delete(state.visitorId)
    send(room.host, { type: 'pre-join-chat-left', code: state.code, visitorId: state.visitorId })
    clients.delete(ws)
    return
  }
  if (state.role === 'host') {
    const position = room.handoffPosition
    const now = Date.now()
    const ready = [...room.handoffReady.entries()]
      .filter(([peerId, value]) => room.guests.has(peerId) && now - value.receivedAt <= 2500 &&
        position && now - position.receivedAt <= 2500 && value.roundId === position.roundId &&
        peerId === position.successorPeerId && value.leaderEpoch === position.leaderEpoch && value.hash === position.hash && value.tick >= Math.max(0, position.tick - 40) && value.tick <= position.tick + 40)
      .sort(([a, av], [b, bv]) => bv.tick - av.tick || Number(a.slice(1)) - Number(b.slice(1)))
    const successorId = room.started ? ready[0]?.[0] : undefined
    const successor = successorId ? room.guests.get(successorId) : null
    if (successor && successor.readyState === WebSocket.OPEN) {
      room.guests.delete(successorId)
      room.host = successor
      room.handoffEpoch = Math.max(room.handoffEpoch ?? 0, (position?.leaderEpoch ?? 0) + 1)
      const successorState = clients.get(successor)
      if (successorState) successorState.role = 'host'
      const guests = [...room.guests.keys()].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
      const successorReady = room.handoffReady.get(successorId)
      const handoffEvidence = { positionTick: position.tick, readyTick: successorReady.tick, positionHash: position.hash, readyHash: successorReady.hash, positionAgeMs: Math.max(0, now - position.receivedAt), readyAgeMs: Math.max(0, now - successorReady.receivedAt), readyAfterPositionMs: successorReady.receivedAt - position.receivedAt }
      const handoff = { type: 'host-promoted', peerId: successorId, team: Number(successorId.slice(1)), leaderEpoch: room.handoffEpoch, roundId: successorReady.roundId, tick: successorReady.tick, guests, handoffEvidence }
      send(successor, handoff)
      for (const guest of room.guests.values()) send(guest, { type: 'host-changed', leaderEpoch: room.handoffEpoch, peerId: successorId })
      room.handoffReady.clear()
      clients.delete(ws)
      return
    }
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
      send(guest, { type: 'room-ended', message: room.started ? '房主已離開，房間已結束；沒有可用的完整接手快照。' : '房主已離開，房間已結束' })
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
          const rate = consumePreJoinOpenRate(clientId, code, now)
          if (!rate.allowed) {
            send(ws, { type: 'pre-join-chat-rate-limited', message: '你最近已多次開啟這個邀請洽談，請稍候再試。', retryAfterMs: rate.retryAfterMs })
            ws.close(1008, '加入前洽談開啟過於頻繁')
            return
          }
          const visitorId = `v${++room.visitorSeq}`
          room.visitors.set(visitorId, ws)
          clients.set(ws, { code, role: 'visitor', visitorId, nickname: cleanNickname, clientId })
          send(ws, { type: 'pre-join-chat-opened', visitorId, code })
          send(room.host, { type: 'pre-join-chat-started', code, visitorId, nickname: cleanNickname })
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
      } else if (msg.type === 'pre-join-chat-report') {
        const state = clients.get(ws)
        const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
        const category = ['harassment', 'spam', 'other'].includes(msg.category) ? msg.category : 'other'
        if (!state || !visitorId) return
        const room = rooms.get(state.code)
        if (!room) return
        let reporterRole = ''
        if (state.role === 'visitor' && state.visitorId === visitorId && !state.preJoinReportSubmitted) {
          state.preJoinReportSubmitted = true
          reporterRole = 'visitor'
        } else if (state.role === 'host' && room.visitors.has(visitorId)) {
          state.preJoinReportedVisitors ||= new Set()
          if (state.preJoinReportedVisitors.has(visitorId)) return
          state.preJoinReportedVisitors.add(visitorId)
          reporterRole = 'host'
        }
        if (!reporterRole) return
        const reportId = randomUUID()
        console.warn('[prejoin-report]', JSON.stringify({ reportId, code: state.code, visitorId, reporterRole, category, createdAt: now }))
        send(ws, { type: 'pre-join-chat-report-received', visitorId, message: `檢舉已送達訊號服務（編號 ${reportId.slice(0, 8)}）。` })
      } else if (msg.type === 'create') {
        if (clients.has(ws)) return
        const code = roomCode()
        const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
        rooms.set(code, { host: ws, guests: new Map(), capacity, created: now, started: false, joinLocked: false, seats: new Map(), bannedTokens: new Set(), banned: new Set(), visitors: new Map(), visitorSeq: 0, handoffEpoch: 0, handoffPosition: null, handoffReady: new Map() })
        clients.set(ws, { code, role: 'host' })
        send(ws, { type: 'created', code, capacity })
      } else if (msg.type === 'join') {
        if (clients.has(ws)) return
        const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
        const room = rooms.get(code)
        const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
        const requestedSeatToken = typeof msg.seatToken === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(msg.seatToken) ? msg.seatToken : ''
        if (!room || room.host.readyState !== WebSocket.OPEN) { send(ws, { type: 'error', code: 'room-ended', message: '房間不存在或房主已離開' }); return }
        const announceJoin = message => {
          const key = message.type === 'peer-join-failed' ? 'lastJoinFailureNoticeAt' : 'lastJoinAttemptNoticeAt'
          if (now - (room[key] || 0) < 2000) return
          room[key] = now
          send(room.host, message)
        }
        announceJoin({ type: 'peer-joining' })
        if (clientId && room.banned.has(clientId)) { const message = '房主已將你移出此房間，無法重新加入。'; announceJoin({ type: 'peer-join-failed', message }); send(ws, { type: 'error', code: 'room-ended', message }); return }
        // 23 項：同一 clientId 重連必須回到原席位，不可被分到第一個空席；
        // 若原席位的舊連線還在（例如 RTC 斷線但訊號連線尚未關閉），先關掉
        // 舊連線再由新連線接手，避免同一席位出現兩條連線。closeRoom 已
        // 防呆：舊連線的關閉事件不會刪掉新連線的席位。
        if (requestedSeatToken && room.bannedTokens.has(requestedSeatToken)) { const message = '房主已封鎖這張房間席位憑證，無法重新加入。'; announceJoin({ type: 'peer-join-failed', message }); send(ws, { type: 'error', code: 'room-ended', message }); return }
        let peerId = requestedSeatToken ? room.seats.get(requestedSeatToken) || '' : ''
        if (room.joinLocked && !peerId) { const message = '房間已停止接受新席位；重新加入需要有效的房間席位憑證。'; announceJoin({ type: 'peer-join-failed', message }); send(ws, { type: 'error', code: 'room-join-locked', message }); return }
        if (room.started && !peerId) { const message = '戰局已開始，缺少有效的房間席位憑證，無法加入。'; announceJoin({ type: 'peer-join-failed', message }); send(ws, { type: 'error', code: 'room-started', message }); return }
        const occupied = new Set(room.guests.keys())
        // A valid seat token is the authority to resume that seat. Replace a
        // still-open signaling socket (for example after RTC alone failed);
        // closeRoom checks socket identity, so the old close event cannot
        // remove the newly installed connection or announce a false departure.
        const replacedGuest = peerId && occupied.has(peerId) ? room.guests.get(peerId) : null
        if (!peerId) {
          const reserved = new Set(room.seats.values())
          for (let seat = 1; seat < room.capacity; seat++) {
            const candidate = `p${seat}`
            if (!occupied.has(candidate) && !reserved.has(candidate)) { peerId = candidate; break }
          }
          if (!peerId) { const message = '房間已滿或可用席位已保留，無法加入'; announceJoin({ type: 'peer-join-failed', message }); send(ws, { type: 'error', code: 'room-full', message }); return }
        }
        const seatToken = requestedSeatToken && room.seats.has(requestedSeatToken) ? requestedSeatToken : randomUUID()
        if (!room.seats.has(seatToken)) room.seats.set(seatToken, peerId)
        const seat = Number(peerId.slice(1))
        room.guests.set(peerId, ws)
        clients.set(ws, { code, role: 'guest', peerId, clientId, seatToken })
        if (replacedGuest) {
          clients.delete(replacedGuest)
          replacedGuest.close(4002, '席位已由新連線接手')
        }
        send(ws, { type: 'joined', code, peerId, capacity: room.capacity, seatToken, ...(requestedSeatToken ? { reconnected: true } : {}) })
        send(room.host, { type: 'peer-joined', peerId, team: seat })
      } else if (msg.type === 'lock-room') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        if (room) room.started = true
      } else if (msg.type === 'end-room') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        if (!room) return
        rooms.delete(state.code)
        for (const visitor of room.visitors.values()) {
          send(visitor, { type: 'room-ended', message: '房主已結束房間。' })
          clients.delete(visitor)
          visitor.close()
        }
        for (const guest of room.guests.values()) {
          send(guest, { type: 'room-ended', message: '房主已結束房間。' })
          clients.delete(guest)
          guest.close()
        }
        room.visitors.clear()
        room.guests.clear()
        clients.delete(ws)
        return
      } else if (msg.type === 'handoff-position') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        if (!room?.started || !room.guests.has(msg.successorPeerId) || !Number.isSafeInteger(msg.roundId) || msg.roundId < 0 || !Number.isSafeInteger(msg.tick) || msg.tick < 0 || !Number.isSafeInteger(msg.leaderEpoch) || msg.leaderEpoch !== room.handoffEpoch || typeof msg.hash !== 'string' || !/^[a-f0-9]{8,128}$/i.test(msg.hash)) return
        const previous = room.handoffPosition
        if (previous && (msg.roundId < previous.roundId || msg.roundId === previous.roundId && msg.tick < previous.tick)) return
        room.handoffPosition = { roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, successorPeerId: msg.successorPeerId, hash: msg.hash, receivedAt: now }
        send(ws, { type: 'handoff-position-accepted', roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, successorPeerId: msg.successorPeerId, hash: msg.hash })
      } else if (msg.type === 'handoff-ready') {
        const state = clients.get(ws)
        const room = state?.role === 'guest' ? rooms.get(state.code) : null
        if (!room?.started || !Number.isSafeInteger(msg.roundId) || msg.roundId < 0 || !Number.isSafeInteger(msg.tick) || msg.tick < 0 || !Number.isSafeInteger(msg.leaderEpoch) || msg.leaderEpoch !== room.handoffEpoch || typeof msg.hash !== 'string' || !/^[a-f0-9]{8,128}$/i.test(msg.hash)) return
        room.handoffReady.set(state.peerId, { roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, hash: msg.hash, receivedAt: now })
        const accepted = { type: 'handoff-ready-accepted', peerId: state.peerId, roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, hash: msg.hash }
        send(ws, accepted)
        send(room.host, accepted)
      } else if (msg.type === 'reject-peer') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
        const guest = room?.guests.get(peerId)
        if (room && guest) {
          const guestState = clients.get(guest)
          send(guest, { type: 'error', message: typeof msg.data?.message === 'string' ? msg.data.message : '戰局已開始，無法加入此房間。' })
          room.guests.delete(peerId)
          if (!room.started && guestState?.seatToken && room.seats.get(guestState.seatToken) === peerId) room.seats.delete(guestState.seatToken)
          clients.delete(guest)
          send(ws, { type: 'peer-left', peerId, rejected: true })
          guest.close(4001, '房間已開戰')
        }
      } else if (msg.type === 'kick-peer') {
        const state = clients.get(ws)
        const room = state?.role === 'host' ? rooms.get(state.code) : null
        const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
        const guest = room?.guests.get(peerId)
        const guestState = guest && clients.get(guest)
        if (room && !room.started && guest && guestState) {
          room.joinLocked = true
          if (guestState.seatToken) room.bannedTokens.add(guestState.seatToken)
          if (guestState.clientId) room.banned.add(guestState.clientId)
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
  for (const [code, room] of rooms) if (now - room.created > MAX_ROOM_AGE) {
    send(room.host, { type: 'error', code: 'room-ended', message: ROOM_AGE_EXPIRED_MESSAGE })
    for (const guest of room.guests.values()) send(guest, { type: 'error', code: 'room-ended', message: ROOM_AGE_EXPIRED_MESSAGE })
    room.host.close()
    for (const guest of room.guests.values()) guest.close()
    rooms.delete(code)
  }
}, 60_000).unref()

server.listen(PORT, HOST, () => console.log(`南海爭霸訊號服務：http://${HOST}:${PORT}（WebSocket 同埠）`))
