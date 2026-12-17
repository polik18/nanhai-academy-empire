import { DurableObject } from 'cloudflare:workers'
import { AuthorityLobby } from './authority.mjs'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_MESSAGE_BYTES = 32 * 1024
const MAX_ROOM_AGE = 2 * 60 * 60 * 1000

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

function send(socket, message) {
  if (socket.readyState !== WebSocket.OPEN) return false
  try { socket.send(JSON.stringify(message)); return true } catch { return false }
}

function roomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return [...bytes].map(byte => ALPHABET[byte & 31]).join('')
}

function payloadText(message) {
  if (typeof message === 'string') return message
  if (message instanceof ArrayBuffer) return new TextDecoder().decode(message)
  if (ArrayBuffer.isView(message)) return new TextDecoder().decode(message)
  return ''
}

export class SignalLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
  }

  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/health') return json({ ok: true, sockets: this.ctx.getWebSockets().length })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket connection', { status: 426 })
    const origin = request.headers.get('Origin')
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    if (origin && origin !== allowedOrigin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return new Response('Origin is not allowed', { status: 403 })
    }

    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ code: '', role: '', peerId: '', created: 0, count: 0, windowStart: Date.now(), closing: false })
    return new Response(null, { status: 101, webSocket: client })
  }

  sockets() {
    return this.ctx.getWebSockets().map(socket => ({ socket, state: socket.deserializeAttachment() || {} }))
  }

  room(code) {
    const members = this.sockets().filter(member => member.state.code === code && !member.state.closing)
    const host = members.find(member => member.state.role === 'host')
    return { host, guests: members.filter(member => member.state.role === 'guest') }
  }

  async scheduleExpiry() {
    const times = this.sockets().filter(({ state }) => state.role === 'host' && !state.closing).map(({ state }) => state.created + MAX_ROOM_AGE)
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times))
    else await this.ctx.storage.deleteAlarm()
  }

  closeRoom(code, message = '房間逾時') {
    const { host, guests } = this.room(code)
    for (const member of [host, ...guests].filter(Boolean)) {
      send(member.socket, { type: 'error', message })
      member.state.closing = true
      member.socket.serializeAttachment(member.state)
      try { member.socket.close(1000, message) } catch {}
    }
  }

  async alarm() {
    const now = Date.now()
    const rooms = new Set(this.sockets().filter(({ state }) => state.role === 'host').map(({ state }) => state.code))
    for (const code of rooms) {
      const { host } = this.room(code)
      if (host && now - host.state.created >= MAX_ROOM_AGE) this.closeRoom(code)
    }
    await this.scheduleExpiry()
  }

  async webSocketMessage(socket, message) {
    const state = socket.deserializeAttachment() || {}
    const text = payloadText(message)
    if (!text || new TextEncoder().encode(text).byteLength > MAX_MESSAGE_BYTES) {
      send(socket, { type: 'error', message: '訊息過大或格式錯誤' })
      return
    }
    const now = Date.now()
    if (now - state.windowStart > 1000) { state.windowStart = now; state.count = 0 }
    if (++state.count > 40) {
      socket.serializeAttachment(state)
      send(socket, { type: 'error', message: '訊息過於頻繁' })
      return
    }
    socket.serializeAttachment(state)

    let msg
    try { msg = JSON.parse(text) } catch { send(socket, { type: 'error', message: '訊息格式錯誤' }); return }
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return

    if (msg.type === 'ping') {
      if (Number.isFinite(msg.nonce)) send(socket, { type: 'pong', nonce: msg.nonce })
      return
    }

    if (msg.type === 'create') {
      if (state.code) return
      let code = roomCode()
      for (let tries = 0; this.room(code).host && tries < 8; tries++) code = roomCode()
      if (this.room(code).host) { send(socket, { type: 'error', message: '房間代碼暫時無法建立' }); return }
      const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
      Object.assign(state, { code, role: 'host', peerId: '', capacity, created: now, started: false, members: [], banned: [] })
      socket.serializeAttachment(state)
      await this.scheduleExpiry()
      send(socket, { type: 'created', code, capacity })
      return
    }

    if (msg.type === 'join') {
      if (state.code) return
      const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
      const { host, guests } = this.room(code)
      const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
      if (!host || now - host.state.created >= MAX_ROOM_AGE) {
        send(socket, { type: 'error', message: '房間不存在或房主已離開' })
        return
      }
      if (clientId && (host.state.banned || []).includes(clientId)) { send(socket, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' }); return }
      if (host.state.started && (!clientId || !(host.state.members || []).includes(clientId))) { send(socket, { type: 'error', message: '戰局已開始，無法加入此房間。請房主建立新房間。' }); return }
      if (guests.length >= host.state.capacity - 1) { send(socket, { type: 'error', message: '房間已滿，無法加入' }); return }
      let seat = 1
      const occupied = new Set(guests.map(({ state: guest }) => Number(guest.peerId.slice(1))))
      while (occupied.has(seat)) seat++
      const peerId = `p${seat}`
      Object.assign(state, { code, role: 'guest', peerId, capacity: host.state.capacity, created: host.state.created, clientId })
      if (clientId && !(host.state.members || []).includes(clientId)) {
        host.state.members = [...(host.state.members || []), clientId]
        host.socket.serializeAttachment(host.state)
      }
      socket.serializeAttachment(state)
      send(socket, { type: 'joined', code, peerId, capacity: host.state.capacity })
      send(host.socket, { type: 'peer-joined', peerId, team: seat })
      return
    }

    if (msg.type === 'lock-room') {
      if (state.code && state.role === 'host') {
        state.started = true
        socket.serializeAttachment(state)
      }
      return
    }
    if (msg.type === 'reject-peer') {
      if (!state.code || state.role !== 'host') return
      const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
      const { guests } = this.room(state.code)
      const guest = guests.find(member => member.state.peerId === peerId)
      if (!guest) return
      send(guest.socket, { type: 'error', message: typeof msg.data?.message === 'string' ? msg.data.message : '戰局已開始，無法加入此房間。' })
      guest.state.closing = true
      guest.socket.serializeAttachment(guest.state)
      try { guest.socket.close(4001, '房間已開戰') } catch {}
      return
    }
    if (msg.type === 'kick-peer') {
      if (!state.code || state.role !== 'host' || state.started) return
      const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
      const { guests } = this.room(state.code)
      const guest = guests.find(member => member.state.peerId === peerId)
      if (!guest) return
      const clientId = guest.state.clientId
      if (clientId) {
        state.banned = [...new Set([...(state.banned || []), clientId])]
        state.members = (state.members || []).filter(id => id !== clientId)
        socket.serializeAttachment(state)
      }
      send(guest.socket, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' })
      guest.state.closing = true
      guest.socket.serializeAttachment(guest.state)
      try { guest.socket.close(4002, '房主已移出房間') } catch {}
      send(socket, { type: 'peer-left', peerId, kicked: true })
      return
    }
    if (!['offer', 'answer', 'candidate', 'restart-request'].includes(msg.type)) return
    if (!state.code || !msg.data || JSON.stringify(msg.data).length > 24 * 1024) return
    const { host, guests } = this.room(state.code)
    if (!host) return
    let peerId = typeof msg.peerId === 'string' ? msg.peerId : state.peerId
    if (!peerId && state.role === 'host' && guests.length === 1) peerId = guests[0].state.peerId
    if (!peerId || (msg.type === 'offer' && state.role !== 'host') || (msg.type === 'answer' && state.role !== 'guest') || (msg.type === 'restart-request' && state.role !== 'guest')) return
    if (state.role === 'guest' && peerId !== state.peerId) return
    const peer = state.role === 'host' ? guests.find(guest => guest.state.peerId === peerId) : host
    if (peer) send(peer.socket, { type: msg.type, data: msg.data, peerId })
  }

  async webSocketClose(socket) {
    await this.disconnect(socket)
  }

  async webSocketError(socket) {
    await this.disconnect(socket)
  }

  async disconnect(socket) {
    const state = socket.deserializeAttachment() || {}
    if (!state.code || state.closing) { await this.scheduleExpiry(); return }
    const { host, guests } = this.room(state.code)
    if (state.role === 'host') {
      for (const guest of guests) {
        send(guest.socket, { type: 'peer-left', peerId: guest.state.peerId })
        guest.state.closing = true
        guest.socket.serializeAttachment(guest.state)
        try { guest.socket.close(1000, '房主已離開') } catch {}
      }
    } else if (host) send(host.socket, { type: 'peer-left', peerId: state.peerId })
    await this.scheduleExpiry()
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/authority')) {
      const id = env.AUTHORITY_LOBBY.idFromName('authority-v2')
      return env.AUTHORITY_LOBBY.get(id).fetch(request)
    }
    const id = env.SIGNAL_LOBBY.idFromName('global')
    return env.SIGNAL_LOBBY.get(id).fetch(request)
  }
}

export { AuthorityLobby }
