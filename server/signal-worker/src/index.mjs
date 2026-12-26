import { DurableObject } from 'cloudflare:workers'
import { AuthorityLobby } from './authority.mjs'
import { consumeTurnRateLimit, turnCredentials } from './turn.mjs'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_MESSAGE_BYTES = 32 * 1024
const MAX_ROOM_AGE = 2 * 60 * 60 * 1000
const MAX_INVITE_AGE = 30 * 60 * 1000
const INVITE_PREFIX = 'public-invite:'
const MATCH_HISTORY_KEY = 'public-match-history'
const MAP_NAMES = { strait: '海峽', lowland: '大陸', isles: '群島' }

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

function publicLocation(value) {
  if (!value || typeof value.city !== 'string' || !value.city.trim()) return null
  const countries = { TW: '台灣', US: '美國', CA: '加拿大', GB: '英國', AU: '澳洲', JP: '日本', KR: '韓國', SG: '新加坡', HK: '香港' }
  const cityNames = { Taipei: '台北', Taichung: '台中', Tainan: '台南', Kaohsiung: '高雄', 'New York': '紐約', 'Los Angeles': '洛杉磯', Seattle: '西雅圖', Boston: '波士頓', Chicago: '芝加哥', 'San Francisco': '舊金山' }
  const city = String(value.city).trim().slice(0, 48)
  const country = typeof value.country === 'string' ? value.country.slice(0, 2).toUpperCase() : ''
  return { country: countries[country] || country, city: cityNames[city] || city }
}

// 24 項：公開戰績寫入前的名稱檢查，與 src/v2/public-record.ts 同一規則。
// 「玩家」「玩家 N」是未填暱稱的預設值，「匿名…」是空白名稱的代稱，
// 「AI（席位 N）」是補位席位佔位；三者都不是玩家提供的可公開辨識名稱。
function isIdentifiableName(name) {
  if (typeof name !== 'string') return false
  const clean = name.trim()
  if (!clean) return false
  if (/^玩家( \d+)?$/.test(clean)) return false
  if (/^匿名/.test(clean)) return false
  if (/^AI（席位 [1-9]\d*）$/.test(clean)) return false
  return true
}

function isAiPlaceholderName(name) {
  return typeof name === 'string' && /^AI（席位 [1-9]\d*）$/.test(name.trim())
}

export class SignalLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
  }

  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/health') return json({ ok: true, sockets: this.ctx.getWebSockets().length })
    if (url.pathname === '/invites') return this.invitesRequest(request)
    if (url.pathname === '/matches') return this.matchesRequest(request)
    if (url.pathname === '/turn-credentials') return this.turnRequest(request)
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
    const cf = request.cf || {}
    const requestedCity = url.searchParams.get('shareCity') === '1'
    server.serializeAttachment({ code: '', role: '', peerId: '', created: 0, count: 0, windowStart: Date.now(), closing: false, pendingLocation: requestedCity ? publicLocation({ city: cf.city, country: cf.country }) : null })
    return new Response(null, { status: 101, webSocket: client })
  }

  async turnRequest(request) {
    const origin = request.headers.get('Origin') || ''
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    const originAllowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    if (request.method === 'OPTIONS' || request.method !== 'GET' || !originAllowed || !this.env.TURN_KEY_ID || !this.env.TURN_KEY_API_TOKEN) {
      return turnCredentials(request, this.env)
    }

    // Limit public credential issuance per source IP without persisting the IP itself.
    const address = request.headers.get('CF-Connecting-IP') || `local:${origin}`
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(address))
    const key = `turn-credentials-rate:${[...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('')}`
    const allowed = await consumeTurnRateLimit(this.ctx.storage, key)
    if (!allowed) {
      const headers = {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'cache-control': 'no-store',
        'content-type': 'application/json; charset=utf-8',
        vary: 'Origin',
        'retry-after': '3600'
      }
      return new Response(JSON.stringify({ error: 'TURN credential request rate limit reached' }), { status: 429, headers })
    }
    return turnCredentials(request, this.env)
  }

  async invitesRequest(request) {
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    const origin = request.headers.get('Origin') || ''
    const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const headers = { 'access-control-allow-origin': allowed ? (origin || allowedOrigin) : allowedOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store', vary: 'Origin' }
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
    if (!allowed) return json({ error: 'Origin is not allowed' }, 403)
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
    const now = Date.now()
    const stored = await this.ctx.storage.list({ prefix: INVITE_PREFIX, limit: 100 })
    const invites = []
    for (const [key, invite] of stored) {
      const { host, guests } = this.room(invite.code)
      const available = host && !host.state.started ? host.state.capacity - 1 - guests.length : 0
      if (!host || available <= 0 || invite.expiresAt <= now) {
        await this.ctx.storage.delete(key)
        continue
      }
      invites.push({ code: invite.code, nickname: invite.nickname, capacity: host.state.capacity, players: guests.length + 1, available, createdAt: invite.createdAt, expiresAt: invite.expiresAt })
    }
    invites.sort((a, b) => a.createdAt - b.createdAt)
    return new Response(JSON.stringify({ invites }), { status: 200, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } })
  }

  async matchesRequest(request) {
    const allowedOrigin = this.env.ALLOWED_ORIGIN || 'https://polik18.github.io'
    const origin = request.headers.get('Origin') || ''
    const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const headers = { 'access-control-allow-origin': allowed ? (origin || allowedOrigin) : allowedOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'cache-control': 'no-store', vary: 'Origin' }
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
    if (!allowed) return json({ error: 'Origin is not allowed' }, 403)
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
    const matches = await this.ctx.storage.get(MATCH_HISTORY_KEY) || []
    return new Response(JSON.stringify({ matches: matches.slice(0, 10).map(({ id, ...match }) => match) }), { status: 200, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } })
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
    const visitors = this.sockets().filter(({ state }) => state.role === 'visitor' && state.code === code)
    for (const member of [host, ...guests, ...visitors].filter(Boolean)) {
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

    // v1.813（A-22）：加入前洽談。訪客經訊號服務與房主對話，不佔席位、
    // 不計入房間人數；一間房同時只接受一位洽談訪客。
    if (msg.type === 'pre-join-chat') {
      const cleanNickname = typeof msg.nickname === 'string' ? msg.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
      if (state.role === 'visitor') {
        const { host } = this.room(state.code)
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : ''
        const messageId = typeof msg.messageId === 'string' && msg.messageId.length >= 1 && msg.messageId.length <= 128 ? msg.messageId : ''
        if (!host || !text || !messageId) return
        send(host.socket, { type: 'pre-join-chat', visitorId: state.visitorId, nickname: state.nickname, text, messageId })
        return
      }
      if (state.role === 'host') {
        const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
        const visitor = this.sockets().find(member => member.state.role === 'visitor' && member.state.code === state.code && member.state.visitorId === visitorId)
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : ''
        const messageId = typeof msg.messageId === 'string' && msg.messageId.length >= 1 && msg.messageId.length <= 128 ? msg.messageId : ''
        if (!visitor || !text || !messageId) return
        send(visitor.socket, { type: 'pre-join-chat', visitorId, nickname: cleanNickname, text, messageId, fromHost: true })
        return
      }
      if (state.code) return
      // 尚未註冊的連線：第一則 pre-join-chat 是開洽談（須帶房號），不是訊息。
      const code = typeof msg.code === 'string' ? msg.code.toUpperCase().trim() : ''
      const { host } = this.room(code)
      const clientId = typeof msg.clientId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(msg.clientId) ? msg.clientId : ''
      if (!host || now - host.state.created >= MAX_ROOM_AGE) { send(socket, { type: 'error', message: '房間不存在或房主已離開' }); return }
      if (clientId && (host.state.banned || []).includes(clientId)) { send(socket, { type: 'error', message: '房主已將你移出此房間，無法重新加入。' }); return }
      if (host.state.started) { send(socket, { type: 'error', message: '戰局已開始，無法洽談' }); return }
      if (this.sockets().some(member => member.state.role === 'visitor' && member.state.code === code)) { send(socket, { type: 'error', message: '房主正在與另一位玩家洽談，請稍後再試' }); return }
      const visitorSeq = (host.state.visitorSeq || 0) + 1
      host.state.visitorSeq = visitorSeq
      host.socket.serializeAttachment(host.state)
      const visitorId = `v${visitorSeq}`
      Object.assign(state, { code, role: 'visitor', visitorId, nickname: cleanNickname, created: now })
      socket.serializeAttachment(state)
      send(socket, { type: 'pre-join-chat-opened', visitorId, code })
      send(host.socket, { type: 'pre-join-chat-started', visitorId, nickname: cleanNickname })
      return
    }
    if (msg.type === 'pre-join-chat-end') {
      // v1.813（A-22）：只有房主能主動結束洽談；訪客離開只要關閉連線即可。
      if (state.role !== 'host' || !state.code) return
      const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
      const visitor = this.sockets().find(member => member.state.role === 'visitor' && member.state.code === state.code && member.state.visitorId === visitorId)
      if (!visitor) return
      send(visitor.socket, { type: 'pre-join-chat-ended', message: typeof msg.message === 'string' && msg.message.trim() ? msg.message.trim().slice(0, 120) : '房主已結束洽談。' })
      visitor.state.closing = true
      visitor.socket.serializeAttachment(visitor.state)
      try { visitor.socket.close(1000, '房主已結束洽談') } catch {}
      return
    }

    if (msg.type === 'create') {
      if (state.code) return
      let code = roomCode()
      for (let tries = 0; this.room(code).host && tries < 8; tries++) code = roomCode()
      if (this.room(code).host) { send(socket, { type: 'error', message: '房間代碼暫時無法建立' }); return }
      const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
      Object.assign(state, { code, role: 'host', peerId: '', capacity, created: now, started: false, publicInvite: false, publicMatch: false, publicLocation: state.pendingLocation, members: [], banned: [] })
      delete state.pendingLocation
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
      Object.assign(state, { code, role: 'guest', peerId, capacity: host.state.capacity, created: host.state.created, clientId, publicLocation: (host.state.publicInvite || host.state.publicMatch) && msg.shareCity === true ? state.pendingLocation : null })
      delete state.pendingLocation
      // 24 項：訪客的公開戰績同意以「第一次加入時邀請是否已公開」為準，
      // 按 clientId 記在房主狀態，斷線重連換席位也不重設；加入後才公開
      // 不溯及既往。沒有 clientId 時無法確認同意，一律視為未同意。
      if (!host.state.clientConsent) host.state.clientConsent = {}
      if (clientId && host.state.clientConsent[clientId] === undefined) host.state.clientConsent[clientId] = host.state.publicInvite === true
      if (!host.state.seatConsent) host.state.seatConsent = {}
      host.state.seatConsent[seat] = { joinedWhilePublic: clientId ? host.state.clientConsent[clientId] === true : false, clientId: clientId || null }
      host.socket.serializeAttachment(host.state)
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
        state.publicMatch = state.publicInvite === true
        state.publicMatchStartedAt = Date.now()
        socket.serializeAttachment(state)
        await this.ctx.storage.delete(INVITE_PREFIX + state.code)
      }
      return
    }
    if (msg.type === 'publish-invite' || msg.type === 'unpublish-invite') {
      if (!state.code || state.role !== 'host') { send(socket, { type: 'invite-status', ok: false, message: '只有房主可以管理公開邀請' }); return }
      const { host, guests } = this.room(state.code)
      if (!host || host.socket !== socket || state.started) {
        await this.ctx.storage.delete(INVITE_PREFIX + state.code)
        state.publicInvite = false
        socket.serializeAttachment(state)
        send(socket, { type: 'invite-status', ok: false, message: '房間已開戰或已關閉，無法管理公開邀請' })
        return
      }
      if (msg.type === 'unpublish-invite') {
        await this.ctx.storage.delete(INVITE_PREFIX + state.code)
        state.publicInvite = false
        socket.serializeAttachment(state)
        send(socket, { type: 'invite-status', ok: true, published: false, message: '公開邀請已取消' })
        return
      }
      if (guests.length >= state.capacity - 1) { send(socket, { type: 'invite-status', ok: false, message: '房間已滿，無法公開邀請' }); return }
      const nickname = typeof msg.nickname === 'string' ? msg.nickname.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || '匿名房主' : '匿名房主'
      const invite = { code: state.code, nickname, createdAt: Date.now(), expiresAt: Date.now() + MAX_INVITE_AGE }
      await this.ctx.storage.put(INVITE_PREFIX + state.code, invite, { expirationTtl: MAX_INVITE_AGE / 1000 })
      state.publicInvite = true
      state.publicLocation = state.pendingLocation || null
      socket.serializeAttachment(state)
      send(socket, { type: 'invite-status', ok: true, published: true, expiresAt: invite.expiresAt, message: '公開邀請已上架，30 分鐘後自動失效' })
      return
    }
    if (msg.type === 'record-match') {
      if (!state.code || state.role !== 'host' || !state.started || !state.publicMatch || !msg.result || typeof msg.result !== 'object') {
        send(socket, { type: 'match-recorded', ok: false, message: '這場戰局不是公開邀請戰局，未加入公開紀錄' })
        return
      }
      const result = msg.result
      const roundId = Number.isInteger(result.roundId) && result.roundId >= 0 && result.roundId <= 1_000_000 ? result.roundId : 0
      const map = typeof result.map === 'string' && MAP_NAMES[result.map] ? result.map : ''
      const names = Array.isArray(result.players) ? result.players.slice(0, 8).map(value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || '匿名玩家' : '匿名玩家') : []
      const winnerTeam = Number.isInteger(result.winnerTeam) && result.winnerTeam >= 0 && result.winnerTeam < names.length ? result.winnerTeam : null
      if (!map || names.length < 2 || (result.draw !== true && winnerTeam === null)) {
        send(socket, { type: 'match-recorded', ok: false, message: '公開戰績資料不完整，未能保存' })
        return
      }
      const alliances = Array.isArray(result.alliances) && result.alliances.length === names.length ? result.alliances : names.map((_, team) => team)
      // 24 項：整場可公開性一致判斷。AI 補位佔位名不算參賽者；其餘每名
      // 真人須有可公開辨識的名稱並明確同意公開，任一不符整場不記錄，
      // 不改為只記錄其中同意的玩家，也不以佔位名或城市代替。
      const identifiableHumans = names.filter(name => !isAiPlaceholderName(name))
      if (identifiableHumans.length < 2 || names.some(name => !isAiPlaceholderName(name) && !isIdentifiableName(name))) {
        send(socket, { type: 'match-recorded', ok: false, message: '有參賽者未提供可公開辨識的名稱（匿名參賽），整場不加入公開戰績' })
        return
      }
      const seatConsent = state.seatConsent || {}
      for (let team = 1; team < names.length; team++) {
        if (isAiPlaceholderName(names[team])) continue
        if (seatConsent[team]?.joinedWhilePublic !== true) {
          send(socket, { type: 'match-recorded', ok: false, message: '有參賽者未明確同意公開戰績，整場不加入公開戰績' })
          return
        }
      }
      const winningAlliance = winnerTeam === null ? null : alliances[winnerTeam]
      const winners = winningAlliance === null ? [] : names.filter((_, team) => alliances[team] === winningAlliance)
      const defeated = winningAlliance === null ? [] : names.filter((_, team) => alliances[team] !== winningAlliance)
      const { host: matchHost, guests: matchGuests } = this.room(state.code)
      const locations = new Map([[0, matchHost?.state.publicLocation || null], ...matchGuests.map(member => [Number(member.state.peerId.slice(1)), member.state.publicLocation || null])])
      const players = names.map((name, team) => ({ name, city: locations.get(team) || null }))
      const durationSeconds = Number.isFinite(result.durationSeconds) ? Math.max(0, Math.min(86400, Math.floor(result.durationSeconds))) : null
      const endedAt = Date.now()
      const entry = { id: `${state.code}:${roundId}`, playedAt: roundId === 0 ? (state.publicMatchStartedAt || Math.max(0, endedAt - (durationSeconds || 0) * 1000)) : Math.max(0, endedAt - (durationSeconds || 0) * 1000), endedAt, map: MAP_NAMES[map], players, winner: result.draw === true ? null : winners.join('、'), defeated: result.draw === true ? [] : defeated, draw: result.draw === true, durationSeconds }
      await this.ctx.storage.transaction(async storage => {
        const stored = await storage.get(MATCH_HISTORY_KEY) || []
        const history = [entry, ...stored.filter(item => item.id !== entry.id)].slice(0, 10)
        await storage.put(MATCH_HISTORY_KEY, history)
      })
      send(socket, { type: 'match-recorded', ok: true, message: '公開戰績已加入最近十場紀錄' })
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
    // v1.813（A-22）：洽談訪客離開只通知房主，不動房間與邀請。
    if (state.role === 'visitor') {
      const { host } = this.room(state.code)
      if (host) send(host.socket, { type: 'pre-join-chat-left', visitorId: state.visitorId })
      await this.scheduleExpiry()
      return
    }
    if (state.role === 'host') await this.ctx.storage.delete(INVITE_PREFIX + state.code)
    const { host, guests } = this.room(state.code)
    if (state.role === 'host') {
      for (const guest of guests) {
        send(guest.socket, { type: 'peer-left', peerId: guest.state.peerId })
        guest.state.closing = true
        guest.socket.serializeAttachment(guest.state)
        try { guest.socket.close(1000, '房主已離開') } catch {}
      }
      // v1.813（A-22）：房主離開，洽談中的訪客也收到明確的結束通知。
      for (const visitor of this.sockets().filter(({ state: member }) => member.role === 'visitor' && member.code === state.code)) {
        send(visitor.socket, { type: 'pre-join-chat-ended', message: '房主已離開，洽談已結束。' })
        visitor.state.closing = true
        visitor.socket.serializeAttachment(visitor.state)
        try { visitor.socket.close(1000, '房主已離開') } catch {}
      }
    } else if (host) send(host.socket, { type: 'peer-left', peerId: state.peerId })
    await this.scheduleExpiry()
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/invites') {
      const origin = request.headers.get('Origin') || ''
      const allowedOrigin = env.ALLOWED_ORIGIN || 'https://polik18.github.io'
      const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      const headers = { 'access-control-allow-origin': allowed ? (origin || allowedOrigin) : allowedOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'cache-control': 'no-store', vary: 'Origin', 'content-type': 'application/json; charset=utf-8' }
      if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers })
      if (!allowed) return new Response(JSON.stringify({ error: 'Origin is not allowed' }), { status: 403, headers })
      if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers })
      const signal = env.SIGNAL_LOBBY.get(env.SIGNAL_LOBBY.idFromName('global'))
      const authority = env.AUTHORITY_LOBBY.get(env.AUTHORITY_LOBBY.idFromName('authority-v2'))
      const [signalResponse, authorityResponse] = await Promise.all([
        signal.fetch(new Request(new URL('/invites', url), { headers: { origin: origin || allowedOrigin, accept: 'application/json' } })),
        authority.fetch(new Request(new URL('/authority/invites', url), { headers: { origin: origin || allowedOrigin, accept: 'application/json' } }))
      ])
      if (!signalResponse.ok || !authorityResponse.ok) return new Response(JSON.stringify({ error: '公開邀請清單暫時無法載入' }), { status: 502, headers })
      const [signalData, authorityData] = await Promise.all([signalResponse.json(), authorityResponse.json()])
      const invites = [...(signalData.invites || []), ...(authorityData.invites || [])].sort((a, b) => b.createdAt - a.createdAt)
      return new Response(JSON.stringify({ invites }), { status: 200, headers })
    }
    // The optional TURN relay is normally disabled. Return that state directly
    // at the Worker edge so browser clients can fail over to STUN without
    // waiting for the lobby Durable Object to receive a code update.
    if (url.pathname === '/turn-credentials' && (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN)) {
      return turnCredentials(request, env)
    }
    if (url.pathname.startsWith('/authority')) {
      const id = env.AUTHORITY_LOBBY.idFromName('authority-v2')
      return env.AUTHORITY_LOBBY.get(id).fetch(request)
    }
    if (url.pathname === '/invites' || url.pathname === '/health' || url.pathname === '/turn-credentials') {
      const id = env.SIGNAL_LOBBY.idFromName('global')
      return env.SIGNAL_LOBBY.get(id).fetch(request)
    }
    if (url.pathname === '/matches') {
      const id = env.SIGNAL_LOBBY.idFromName('global')
      return env.SIGNAL_LOBBY.get(id).fetch(request)
    }
    const id = env.SIGNAL_LOBBY.idFromName('global')
    return env.SIGNAL_LOBBY.get(id).fetch(request)
  }
}

export { AuthorityLobby }
