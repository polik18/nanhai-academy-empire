import { DurableObject } from 'cloudflare:workers'
import { AuthorityLobby } from './authority.mjs'
import { validatePublicMatchOutcome } from './public-match-validation.mjs'
import { preJoinReportsRequest, storePreJoinReport } from './prejoin-reports.mjs'
import { isIdentifiablePublicInviteName as isIdentifiableName, normalizePublicInviteName } from '../../public-invite.mjs'
import { readDailyRowBudget, reserveDailyRowBudget } from './authority-storage.mjs'
import { turnCredentials } from './turn.mjs'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_MESSAGE_BYTES = 32 * 1024
const MAX_ROOM_AGE = 2 * 60 * 60 * 1000
const SEAT_RECONNECT_GRACE_MS = 20_000
const ROOM_AGE_EXPIRED_MESSAGE = '房間已結束：已達兩小時上限。請建立新房間，本局不能接續。'
const MAX_INVITE_AGE = 30 * 60 * 1000
const INVITE_PREFIX = 'public-invite:'
const MATCH_HISTORY_KEY = 'public-match-history'
const MATCH_RECORD_RECEIPT_PREFIX = 'public-match-receipt:'
const MATCH_RECORD_ATTESTATION_PREFIX = 'public-match-attestation:'
const MATCH_RECORD_RECEIPT_TTL_SECONDS = 7 * 24 * 60 * 60
const SIGNAL_DAILY_WRITE_BUDGET_KEY = 'nanhai-signal-daily-row-budget:v1'
const SIGNAL_DAILY_WRITE_CAP = 30_000
const SIGNAL_DAILY_CLEANUP_RESERVE = 3_000
const SIGNAL_DAILY_BUDGET_OPTIONS = { key: SIGNAL_DAILY_WRITE_BUDGET_KEY, cap: SIGNAL_DAILY_WRITE_CAP, cleanupReserve: SIGNAL_DAILY_CLEANUP_RESERVE }
const SIGNAL_DAILY_BUDGET_ERROR = 'Workers Free 訊號服務已達每日安全寫入界線，已停止邀請／戰績儲存；不會切換到付費服務。請等 UTC 午夜後重試。'
const PRE_JOIN_CHAT_WINDOW_MS = 10_000
const PRE_JOIN_CHAT_MAX_MESSAGES = 8
const PRE_JOIN_CHAT_MIN_INTERVAL_MS = 600
const PRE_JOIN_OPEN_WINDOW_MS = 10 * 60 * 1000
const PRE_JOIN_OPEN_MAX_ATTEMPTS = 3
const SEAT_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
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

function isAiPlaceholderName(name) {
  return typeof name === 'string' && /^AI（席位 [1-9]\d*）$/.test(name.trim())
}

const matchRecordFingerprint = entry => JSON.stringify([entry.map, entry.players, entry.winner, entry.defeated, entry.draw, entry.durationSeconds])
const availableGuestSeats = (state, guests) => {
  if (state.joinLocked) return 0
  const reserved = new Set((Array.isArray(state.seats) ? state.seats : []).map(member => member?.seat).filter(Number.isInteger))
  return Math.max(0, state.capacity - 1 - Math.max(reserved.size, guests.length))
}
function consumePreJoinChatRate(state, now) {
  let startedAt = Number.isFinite(state.preJoinChatWindowStartedAt) ? state.preJoinChatWindowStartedAt : now
  let count = Number.isInteger(state.preJoinChatWindowCount) ? state.preJoinChatWindowCount : 0
  let lastAt = Number.isFinite(state.preJoinChatLastAt) ? state.preJoinChatLastAt : -Infinity
  if (now - startedAt >= PRE_JOIN_CHAT_WINDOW_MS || now < startedAt) {
    startedAt = now
    count = 0
    lastAt = -Infinity
  }
  const retryAfterMs = Math.max(0, Math.ceil(Math.max(lastAt + PRE_JOIN_CHAT_MIN_INTERVAL_MS - now, count >= PRE_JOIN_CHAT_MAX_MESSAGES ? startedAt + PRE_JOIN_CHAT_WINDOW_MS - now : 0)))
  state.preJoinChatWindowStartedAt = startedAt
  state.preJoinChatWindowCount = count
  state.preJoinChatLastAt = lastAt
  if (retryAfterMs > 0) return { allowed: false, retryAfterMs }
  state.preJoinChatWindowCount = count + 1
  state.preJoinChatLastAt = now
  return { allowed: true, retryAfterMs: 0 }
}

async function consumePreJoinOpenRate(storage, key, now, budgetOptions = SIGNAL_DAILY_BUDGET_OPTIONS) {
  let result = { allowed: false, retryAfterMs: PRE_JOIN_OPEN_WINDOW_MS }
  let dailyBudget = null
  await storage.transaction(async transaction => {
    let bucket = await transaction.get(key)
    if (!bucket || now < bucket.startedAt || now - bucket.startedAt >= PRE_JOIN_OPEN_WINDOW_MS) bucket = { startedAt: now, count: 0 }
    if (bucket.count < PRE_JOIN_OPEN_MAX_ATTEMPTS) {
      bucket.count++
      dailyBudget = await reserveDailyRowBudget(transaction, 1, budgetOptions)
      await transaction.put(key, bucket, { expirationTtl: Math.ceil(PRE_JOIN_OPEN_WINDOW_MS / 1000) })
      result = { allowed: true, retryAfterMs: 0 }
    } else {
      result = { allowed: false, retryAfterMs: Math.max(1, bucket.startedAt + PRE_JOIN_OPEN_WINDOW_MS - now) }
    }
  })
  return { ...result, dailyBudget }
}

export class SignalLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
    this.dailyWriteBudget = null
  }

  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/health') return json({ ok: true, sockets: this.ctx.getWebSockets().length, dailyWriteBudget: { ...await readDailyRowBudget(this.ctx.storage, SIGNAL_DAILY_BUDGET_OPTIONS), accountQuotaGuarantee: false, scope: 'Signal Lobby Durable Object app budget; other Cloudflare usage is not observable here' } })
    if (url.pathname === '/invites') return this.invitesRequest(request)
    if (url.pathname === '/matches') return this.matchesRequest(request)
    if (url.pathname === '/turn-credentials') return this.turnRequest(request)
    if (url.pathname === '/prejoin-reports') return preJoinReportsRequest(request, this.env, this.ctx.storage)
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
    const sourceAddress = request.headers.get('CF-Connecting-IP') || ''
    const preJoinClientKey = sourceAddress
      ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sourceAddress)))].map(value => value.toString(16).padStart(2, '0')).join('')
      : ''
    const requestedCity = url.searchParams.get('shareCity') === '1'
    server.serializeAttachment({ code: '', role: '', peerId: '', created: 0, count: 0, windowStart: Date.now(), closing: false, preJoinClientKey, pendingLocation: requestedCity ? publicLocation({ city: cf.city, country: cf.country }) : null })
    return new Response(null, { status: 101, webSocket: client })
  }

  async writeSignalStorage(rowMutations, write, { cleanup = false } = {}) {
    try {
      const budget = await this.ctx.storage.transaction(async transaction => {
        const reserved = await reserveDailyRowBudget(transaction, rowMutations, { ...SIGNAL_DAILY_BUDGET_OPTIONS, cleanup })
        if (write) await write(transaction)
        return reserved
      })
      this.dailyWriteBudget = budget
      return budget
    } catch (error) {
      if (error?.code === 'authority-free-budget-exhausted') {
        error.message = SIGNAL_DAILY_BUDGET_ERROR
        error.code = 'signal-free-budget-exhausted'
      }
      throw error
    }
  }

  deleteSignalInvite(code, options) {
    return this.writeSignalStorage(1, transaction => transaction.delete(INVITE_PREFIX + code), options)
  }

  async updateSignalAlarm(method, value) {
    await this.writeSignalStorage(1, null, { cleanup: method === 'delete' })
    if (method === 'set') return this.ctx.storage.setAlarm(value)
    return this.ctx.storage.deleteAlarm()
  }

  async turnRequest(request) {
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
      const available = host && !host.state.started ? availableGuestSeats(host.state, guests) : 0
      if (!host || available <= 0 || invite.expiresAt <= now) {
        try { await this.deleteSignalInvite(key.slice(INVITE_PREFIX.length), { cleanup: true }) }
        catch (error) {
          const exhausted = error?.code === 'signal-free-budget-exhausted'
          return json({ error: exhausted ? SIGNAL_DAILY_BUDGET_ERROR : '免費訊號服務目前無法清理邀請資料；請稍後重試，不會切換到付費服務。', ...(exhausted ? { code: 'signal-free-budget-exhausted' } : {}) }, 503)
        }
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
    if (times.length) await this.updateSignalAlarm('set', Math.min(...times))
    else await this.updateSignalAlarm('delete')
  }

  closeRoom(code, message = ROOM_AGE_EXPIRED_MESSAGE) {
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
    try {
      await this.handleWebSocketMessage(socket, message)
    } catch (error) {
      const exhausted = error?.code === 'authority-free-budget-exhausted' || error?.code === 'signal-free-budget-exhausted'
      send(socket, { type: 'error', ...(exhausted ? { code: 'signal-free-budget-exhausted' } : {}), message: exhausted ? SIGNAL_DAILY_BUDGET_ERROR : '免費訊號服務未能保存這項操作；請稍後重試，不會切換到付費服務。' })
    }
  }

  async handleWebSocketMessage(socket, message) {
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
      // A host promotion is not complete until the game client has restored
      // the exact checkpoint and acknowledged it. If the first promotion frame
      // or its ACK was lost, the existing heartbeat carries the same bounded
      // handoff packet again; the client treats duplicates idempotently.
      if (state.role === 'host' && state.promotionPending) send(socket, state.promotionPending)
      if (Number.isFinite(msg.nonce)) send(socket, { type: 'pong', nonce: msg.nonce })
      return
    }

    if (msg.type === 'host-promotion-ack') {
      const pending = state.promotionPending
      const evidence = pending?.handoffEvidence
      if (state.role !== 'host' || !pending || !evidence || !Number.isSafeInteger(msg.roundId) || msg.roundId !== pending.roundId || !Number.isSafeInteger(msg.tick) || msg.tick !== pending.tick || !Number.isSafeInteger(msg.leaderEpoch) || msg.leaderEpoch !== pending.leaderEpoch || typeof msg.hash !== 'string' || msg.hash !== evidence.readyHash || msg.hash !== evidence.positionHash) return
      const { guests } = this.room(state.code)
      for (const guest of guests) if (guest.state.peerId !== state.promotedPeerId) send(guest.socket, { type: 'host-changed', leaderEpoch: pending.leaderEpoch, peerId: state.promotedPeerId, publicMatchEnded: pending.publicMatchEnded === true })
      delete state.promotionPending
      socket.serializeAttachment(state)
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
        const rate = consumePreJoinChatRate(state, now)
        socket.serializeAttachment(state)
        if (!rate.allowed) { send(socket, { type: 'pre-join-chat-rate-limited', message: '訊息送得太快，請稍候再傳。', retryAfterMs: rate.retryAfterMs }); return }
        send(host.socket, { type: 'pre-join-chat', visitorId: state.visitorId, nickname: state.nickname, text, messageId })
        return
      }
      if (state.role === 'host') {
        const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
        const visitor = this.sockets().find(member => member.state.role === 'visitor' && member.state.code === state.code && member.state.visitorId === visitorId)
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : ''
        const messageId = typeof msg.messageId === 'string' && msg.messageId.length >= 1 && msg.messageId.length <= 128 ? msg.messageId : ''
        if (!visitor || !text || !messageId) return
        const rate = consumePreJoinChatRate(state, now)
        socket.serializeAttachment(state)
        if (!rate.allowed) { send(socket, { type: 'pre-join-chat-rate-limited', message: '訊息送得太快，請稍候再傳。', retryAfterMs: rate.retryAfterMs }); return }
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
      const openIdentity = state.preJoinClientKey || clientId
      if (openIdentity) {
        const rate = await consumePreJoinOpenRate(this.ctx.storage, `prejoin-open:${openIdentity}:${code}`, now, SIGNAL_DAILY_BUDGET_OPTIONS)
        if (rate.dailyBudget) this.dailyWriteBudget = rate.dailyBudget
        if (!rate.allowed) {
          send(socket, { type: 'pre-join-chat-rate-limited', message: '你最近已多次開啟這個邀請洽談，請稍候再試。', retryAfterMs: rate.retryAfterMs })
          state.closing = true
          socket.serializeAttachment(state)
          try { socket.close(1008, '加入前洽談開啟過於頻繁') } catch {}
          return
        }
      }
      const visitorSeq = (host.state.visitorSeq || 0) + 1
      host.state.visitorSeq = visitorSeq
      host.socket.serializeAttachment(host.state)
      const visitorId = `v${visitorSeq}`
      Object.assign(state, { code, role: 'visitor', visitorId, nickname: cleanNickname, created: now })
      socket.serializeAttachment(state)
      send(socket, { type: 'pre-join-chat-opened', visitorId, code })
      send(host.socket, { type: 'pre-join-chat-started', code, visitorId, nickname: cleanNickname })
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
    if (msg.type === 'pre-join-chat-report') {
      const visitorId = typeof msg.visitorId === 'string' ? msg.visitorId : ''
      const category = ['harassment', 'spam', 'other'].includes(msg.category) ? msg.category : 'other'
      if (!visitorId) return
      let reporterRole = ''
      if (state.role === 'visitor' && state.visitorId === visitorId && !state.preJoinReportSubmitted) {
        state.preJoinReportSubmitted = true
        reporterRole = 'visitor'
      } else if (state.role === 'host' && state.code) {
        const visitor = this.sockets().find(member => member.state.role === 'visitor' && member.state.code === state.code && member.state.visitorId === visitorId)
        if (!visitor) return
        state.preJoinReportedVisitors ||= []
        if (state.preJoinReportedVisitors.includes(visitorId)) return
        state.preJoinReportedVisitors = [...state.preJoinReportedVisitors.slice(-31), visitorId]
        reporterRole = 'host'
      }
      if (!reporterRole) return
      const reportId = crypto.randomUUID()
      const report = { reportId, code: state.code, visitorId, reporterRole, category, createdAt: now }
      const savedReport = await storePreJoinReport(this.ctx.storage, report, SIGNAL_DAILY_BUDGET_OPTIONS)
      this.dailyWriteBudget = savedReport.dailyBudget
      console.warn('[prejoin-report]', JSON.stringify({ ...report, persisted: true }))
      socket.serializeAttachment(state)
      send(socket, { type: 'pre-join-chat-report-received', visitorId, message: `檢舉已送達訊號服務（編號 ${reportId.slice(0, 8)}）。` })
      return
    }

    if (msg.type === 'create') {
      if (state.code) return
      let code = roomCode()
      for (let tries = 0; this.room(code).host && tries < 8; tries++) code = roomCode()
      if (this.room(code).host) { send(socket, { type: 'error', message: '房間代碼暫時無法建立' }); return }
      const capacity = [2, 4, 6, 8].includes(msg.capacity) ? msg.capacity : 2
      const mode = ['2v2', '3v3', '4v4'].includes(msg.mode) ? msg.mode : 'ffa'
      if ((mode === '2v2' && capacity !== 4) || (mode === '3v3' && capacity !== 6) || (mode === '4v4' && capacity !== 8)) {
        send(socket, { type: 'error', message: '隊伍模式與房間席位不符' })
        return
      }
      Object.assign(state, { code, role: 'host', peerId: '', capacity, mode, created: now, started: false, joinLocked: false, publicInvite: false, publicMatch: false, publicLocation: state.pendingLocation, seats: [], bannedTokens: [], banned: [], handoffEpoch: 0, handoffPosition: null, handoffReady: [], seatDisconnectedAt: {}, seatTakeoverTickets: [] })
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
      const requestedSeatToken = typeof msg.seatToken === 'string' && SEAT_TOKEN_PATTERN.test(msg.seatToken) ? msg.seatToken : ''
      const requestedTakeoverToken = typeof msg.takeoverToken === 'string' && SEAT_TOKEN_PATTERN.test(msg.takeoverToken) ? msg.takeoverToken : ''
      const nickname = typeof msg.nickname === 'string' ? msg.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
      if (!host || now - host.state.created >= MAX_ROOM_AGE) {
        send(socket, { type: 'error', message: '房間不存在或房主已離開' })
        return
      }
      const announceJoin = message => {
        const key = message.type === 'peer-join-failed' ? 'lastJoinFailureNoticeAt' : 'lastJoinAttemptNoticeAt'
        if (now - (host.state[key] || 0) < 2000) return
        host.state[key] = now
        host.socket.serializeAttachment(host.state)
        send(host.socket, message)
      }
      announceJoin({ type: 'peer-joining' })
      if (clientId && (host.state.banned || []).includes(clientId)) { const message = '房主已將你移出此房間，無法重新加入。'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      const occupied = new Set(guests.map(({ state: guest }) => Number(guest.peerId.slice(1))))
      const seats = Array.isArray(host.state.seats) ? host.state.seats : []
      // A takeover link must select its named seat even when this browser has
      // an older cached token for the same room; never silently join a different seat.
      let member = requestedTakeoverToken ? null : requestedSeatToken ? seats.find(item => item?.token === requestedSeatToken) : null
      let takeover = false
      if (!member && requestedTakeoverToken && host.state.started) {
        const tickets = Array.isArray(host.state.seatTakeoverTickets) ? host.state.seatTakeoverTickets : []
        const ticket = tickets.find(item => item?.token === requestedTakeoverToken && Number.isInteger(item?.seat) && item.expiresAt > now && item.disconnectedAt === host.state.seatDisconnectedAt?.[item.seat] && now - item.disconnectedAt >= SEAT_RECONNECT_GRACE_MS)
        const originalSeat = ticket ? seats.find(item => item?.seat === ticket.seat) : null
        if (ticket && originalSeat && !occupied.has(ticket.seat)) {
          member = { ...originalSeat, token: crypto.randomUUID(), nickname, clientId: clientId || null, publicLocation: null, joinedWhilePublic: false }
          host.state.seats = seats.map(item => item?.seat === ticket.seat ? member : item)
          host.state.seatTakeoverTickets = tickets.filter(item => item?.token !== requestedTakeoverToken && item?.seat !== ticket.seat && item?.expiresAt > now)
          takeover = true
        }
      }
      if (!takeover && requestedSeatToken && (host.state.bannedTokens || []).includes(requestedSeatToken)) { const message = '房主已封鎖這張房間席位憑證，無法重新加入。'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      if (host.state.joinLocked && !member) { const message = '房間已停止接受新席位；重新加入需要有效的房間席位憑證。'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      if (host.state.started && !member) { const message = '戰局已開始，缺少有效的房間席位憑證，無法加入。'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      let seat = member?.seat ?? 0
      if (seat && occupied.has(seat)) { const message = '此席位仍在連線中，可能由另一個分頁或尚未結束的舊連線使用。請切回原分頁；若已關閉，等候連線釋放後再重試。'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      if (!seat) {
        const reserved = new Set(seats.map(item => item?.seat).filter(Number.isInteger))
        for (let candidate = 1; candidate < host.state.capacity; candidate++) {
          if (!occupied.has(candidate) && !reserved.has(candidate)) { seat = candidate; break }
        }
      }
      if (!seat) { const message = '房間已滿或可用席位已保留，無法加入'; announceJoin({ type: 'peer-join-failed', message }); send(socket, { type: 'error', message }); return }
      const peerId = `p${seat}`
      const seatToken = member?.token ?? crypto.randomUUID()
      const sessionId = crypto.randomUUID()
      const sharedLocation = (host.state.publicInvite || host.state.publicMatch) && msg.shareCity === true ? state.pendingLocation : null
      const joinedWhilePublic = member
        ? member.joinedWhilePublic === true || (member.joinedWhilePublic === undefined && host.state.seatConsent?.[member.seat]?.joinedWhilePublic === true)
        : Boolean(clientId && host.state.publicInvite === true)
      if (!member) host.state.seats = [...seats, { token: seatToken, seat, nickname, publicLocation: sharedLocation, joinedWhilePublic, clientId: clientId || null }]
      Object.assign(state, { code, role: 'guest', peerId, seatToken, sessionId, nickname: member?.nickname || nickname, capacity: host.state.capacity, created: host.state.created, clientId, publicLocation: member ? member.publicLocation ?? null : sharedLocation })
      delete state.pendingLocation
      // 公開戰績同意以首次取得此房間席位時邀請是否已公開為準，直接固定在
      // Worker 簽發的席位資料。重連可更換 clientId，但不能因此改寫同意狀態。
      // 沒有 clientId 時無法確認同意，一律視為未同意。
      if (!host.state.clientConsent) host.state.clientConsent = {}
      if (!member && clientId) host.state.clientConsent[clientId] = joinedWhilePublic
      if (!host.state.seatConsent) host.state.seatConsent = {}
      host.state.seatConsent[seat] = { joinedWhilePublic, clientId: member?.clientId || clientId || null }
      if (member) {
        const disconnectedSeats = { ...(host.state.seatDisconnectedAt || {}) }
        delete disconnectedSeats[seat]
        host.state.seatDisconnectedAt = disconnectedSeats
        host.state.seatTakeoverTickets = (Array.isArray(host.state.seatTakeoverTickets) ? host.state.seatTakeoverTickets : []).filter(item => item?.seat !== seat)
      }
      host.socket.serializeAttachment(host.state)
      socket.serializeAttachment(state)
      send(socket, { type: 'joined', code, peerId, capacity: host.state.capacity, seatToken, sessionId, nickname: state.nickname, publicMatch: host.state.publicInvite === true, leaderEpoch: Number.isSafeInteger(host.state.handoffEpoch) ? host.state.handoffEpoch : 0, leaderPeerId: host.state.promotedPeerId || 'p0' })
      if (takeover) host.socket.serializeAttachment(host.state)
      send(host.socket, { type: 'peer-joined', peerId, team: seat, takeover, nickname: state.nickname, sessionId })
      return
    }

    if (msg.type === 'lock-room') {
      if (state.code && state.role === 'host') {
        state.started = true
        state.publicMatch = state.publicInvite === true
        state.publicMatchStartedAt = Date.now()
        socket.serializeAttachment(state)
        await this.deleteSignalInvite(state.code)
      }
      return
    }
    if (msg.type === 'end-room') {
      if (state.role !== 'host' || !state.code) return
      const { guests } = this.room(state.code)
      await this.deleteSignalInvite(state.code)
      for (const guest of guests) {
        send(guest.socket, { type: 'room-ended', message: '房主已結束房間。' })
        guest.state.closing = true
        guest.socket.serializeAttachment(guest.state)
        try { guest.socket.close(1000, '房主已結束房間') } catch {}
      }
      for (const visitor of this.sockets().filter(({ state: member }) => member.role === 'visitor' && member.code === state.code)) {
        send(visitor.socket, { type: 'room-ended', message: '房主已結束房間。' })
        visitor.state.closing = true
        visitor.socket.serializeAttachment(visitor.state)
        try { visitor.socket.close(1000, '房主已結束房間') } catch {}
      }
      state.closing = true
      socket.serializeAttachment(state)
      try { socket.close(1000, '房主已結束房間') } catch {}
      await this.scheduleExpiry()
      return
    }
    if (msg.type === 'handoff-position') {
      if (state.role !== 'host' || !state.started || !/^p[1-7]$/.test(msg.successorPeerId || '') || !this.room(state.code).guests.some(guest => guest.state.peerId === msg.successorPeerId) || !Number.isSafeInteger(msg.roundId) || msg.roundId < 0 || !Number.isSafeInteger(msg.tick) || msg.tick < 0 || !Number.isSafeInteger(msg.leaderEpoch) || msg.leaderEpoch !== (state.handoffEpoch || 0) || typeof msg.hash !== 'string' || !/^[a-f0-9]{8,128}$/i.test(msg.hash)) return
      const previous = state.handoffPosition
      if (previous && (msg.roundId < previous.roundId || msg.roundId === previous.roundId && msg.tick < previous.tick)) return
      state.handoffPosition = { roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, successorPeerId: msg.successorPeerId, hash: msg.hash, receivedAt: now }
      socket.serializeAttachment(state)
      send(socket, { type: 'handoff-position-accepted', roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, successorPeerId: msg.successorPeerId, hash: msg.hash })
      return
    }
    if (msg.type === 'handoff-ready') {
      if (state.role !== 'guest') return
      const { host } = this.room(state.code)
      if (!host || !host.state.started || !Number.isSafeInteger(msg.roundId) || msg.roundId < 0 || !Number.isSafeInteger(msg.tick) || msg.tick < 0 || !Number.isSafeInteger(msg.leaderEpoch) || msg.leaderEpoch !== (host.state.handoffEpoch || 0) || typeof msg.hash !== 'string' || !/^[a-f0-9]{8,128}$/i.test(msg.hash)) return
      const ready = (host.state.handoffReady || []).filter(item => item?.peerId !== state.peerId)
      ready.push({ peerId: state.peerId, roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, hash: msg.hash, receivedAt: now })
      host.state.handoffReady = ready
      host.socket.serializeAttachment(host.state)
      const accepted = { type: 'handoff-ready-accepted', peerId: state.peerId, roundId: msg.roundId, tick: msg.tick, leaderEpoch: msg.leaderEpoch, hash: msg.hash }
      send(socket, accepted)
      send(host.socket, accepted)
      return
    }
    if (msg.type === 'mark-seat-disconnected') {
      const team = Number(msg.team)
      const peerId = typeof msg.peerId === 'string' ? msg.peerId : ''
      const { host, guests } = state.code ? this.room(state.code) : { host: null, guests: [] }
      const seat = (Array.isArray(state.seats) ? state.seats : []).find(item => item?.seat === team)
      const guest = guests.find(item => item.state.peerId === peerId && item.state.seatToken === seat?.token)
      if (!state.code || state.role !== 'host' || !host || host.socket !== socket || !state.started || !Number.isInteger(team) || team < 1 || team >= state.capacity || peerId !== `p${team}` || !seat) return
      if (guest && (!SEAT_TOKEN_PATTERN.test(msg.sessionId || '') || guest.state.sessionId !== msg.sessionId)) {
        send(socket, { type: 'seat-disconnected-accepted', ok: false, team, peerId, message: '玩家已用新的連線回到席位，保留原玩家控制。' })
        return
      }
      state.seatDisconnectedAt = { ...(state.seatDisconnectedAt || {}), [team]: now }
      state.seatTakeoverTickets = (Array.isArray(state.seatTakeoverTickets) ? state.seatTakeoverTickets : []).filter(item => item?.seat !== team)
      socket.serializeAttachment(state)
      if (guest) {
        guest.state.closing = true
        guest.socket.serializeAttachment(guest.state)
        try { guest.socket.close(4003, '保留原席重連窗口') } catch {}
      }
      send(socket, { type: 'seat-disconnected-accepted', ok: true, team, peerId, sessionId: msg.sessionId, disconnectedAt: now })
      return
    }
    if (msg.type === 'create-seat-takeover') {
      const team = Number(msg.team)
      const { host, guests } = state.code ? this.room(state.code) : { host: null, guests: [] }
      const occupiedSeats = new Set(guests.map(({ state: guest }) => Number(guest.peerId.slice(1))))
      const seats = Array.isArray(state.seats) ? state.seats : []
      const seat = seats.find(item => item?.seat === team)
      const disconnectedAt = Number(state.seatDisconnectedAt?.[team])
      if (!state.code || state.role !== 'host' || !host || host.socket !== socket || !state.started || !Number.isInteger(team) || team < 1 || team >= state.capacity || !seat || (state.bannedTokens || []).includes(seat.token) || occupiedSeats.has(team) || !Number.isSafeInteger(disconnectedAt)) {
        send(socket, { type: 'seat-takeover-ticket', ok: false, team: Number.isInteger(team) ? team : undefined, message: '這個席位目前不能轉交；只可邀請真人接手已離線的 AI 席位。' })
        return
      }
      const retryAfterMs = SEAT_RECONNECT_GRACE_MS - (now - disconnectedAt)
      if (retryAfterMs > 0) {
        send(socket, { type: 'seat-takeover-ticket', ok: false, team, retryAfterMs, message: `原玩家重連保護尚未結束，約 ${Math.max(1, Math.ceil(retryAfterMs / 1000))} 秒後可再建立接手連結。` })
        return
      }
      const ticket = crypto.randomUUID()
      const expiresAt = now + 10 * 60_000
      const tickets = (Array.isArray(state.seatTakeoverTickets) ? state.seatTakeoverTickets : []).filter(item => item?.seat !== team && item?.expiresAt > now)
      tickets.push({ token: ticket, seat: team, expiresAt, disconnectedAt })
      state.seatTakeoverTickets = tickets
      socket.serializeAttachment(state)
      send(socket, { type: 'seat-takeover-ticket', ok: true, team, ticket, expiresAt })
      return
    }
    if (msg.type === 'publish-invite' || msg.type === 'unpublish-invite') {
      if (!state.code || state.role !== 'host') { send(socket, { type: 'invite-status', ok: false, message: '只有房主可以管理公開邀請' }); return }
      const { host, guests } = this.room(state.code)
      if (!host || host.socket !== socket || state.started) {
        await this.deleteSignalInvite(state.code)
        state.publicInvite = false
        socket.serializeAttachment(state)
        send(socket, { type: 'invite-status', ok: false, message: '房間已開戰或已關閉，無法管理公開邀請' })
        return
      }
      if (msg.type === 'unpublish-invite') {
        await this.deleteSignalInvite(state.code)
        state.publicInvite = false
        socket.serializeAttachment(state)
        send(socket, { type: 'invite-status', ok: true, published: false, message: '公開邀請已取消' })
        return
      }
      if (availableGuestSeats(state, guests) <= 0) { send(socket, { type: 'invite-status', ok: false, message: '房間已滿或席位已保留，無法公開邀請' }); return }
      const nickname = normalizePublicInviteName(msg.nickname)
      if (!isIdentifiableName(nickname)) { send(socket, { type: 'invite-status', ok: false, published: state.publicInvite === true, message: '公開邀請需要可辨識的房主稱呼；請改用真實稱呼後再試。' }); return }
      const invite = { code: state.code, nickname, createdAt: Date.now(), expiresAt: Date.now() + MAX_INVITE_AGE }
      await this.writeSignalStorage(1, transaction => transaction.put(INVITE_PREFIX + state.code, invite, { expirationTtl: MAX_INVITE_AGE / 1000 }))
      state.publicInvite = true
      state.publicNickname = nickname
      state.publicLocation = state.pendingLocation || null
      socket.serializeAttachment(state)
      send(socket, { type: 'invite-status', ok: true, published: true, expiresAt: invite.expiresAt, message: '公開邀請已上架，30 分鐘後自動失效' })
      return
    }
    if (msg.type === 'record-match') {
      const requestedRoundId = Number.isSafeInteger(msg.result?.roundId) ? msg.result.roundId : undefined
      const respond = packet => send(socket, { ...packet, code: state.code, roundId: requestedRoundId })
      const { host: matchHost, guests: matchGuests } = state.code ? this.room(state.code) : { host: null, guests: [] }
      const matchState = matchHost?.state
      const actorSeat = state.role === 'host' && matchHost?.socket === socket ? 0 : state.role === 'guest' ? Number(state.peerId?.slice(1)) : -1
      const registeredMember = actorSeat > 0 ? (matchState?.seats || []).find(member => member?.seat === actorSeat) : null
      const actorValid = (actorSeat === 0 && matchHost?.socket === socket) || (actorSeat > 0 && registeredMember?.token === state.seatToken && matchGuests.some(member => member.socket === socket))
      if (!state.code || !actorValid || !matchState?.started || !matchState.publicMatch || !msg.result || typeof msg.result !== 'object') {
        respond({ type: 'match-recorded', ok: false, message: '這場戰局不是公開邀請戰局，未加入公開紀錄' })
        return
      }
      const result = msg.result
      const roundId = result.roundId
      if (!Number.isSafeInteger(roundId) || roundId < 0 || roundId > 1_000_000) {
        respond({ type: 'match-recorded', ok: false, message: '公開戰績回合識別無效，未能保存。' })
        return
      }
      const outcome = validatePublicMatchOutcome(result, matchState.capacity, matchState.mode || 'ffa')
      if (!outcome.ok) {
        respond({ type: 'match-recorded', ok: false, message: outcome.message })
        return
      }
      const map = typeof result.map === 'string' && MAP_NAMES[result.map] ? result.map : ''
      const names = Array.isArray(result.players) ? result.players.slice(0, 8).map(value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24) || '匿名玩家' : '匿名玩家') : []
      if (names.length && typeof matchState.publicNickname === 'string' && matchState.publicNickname) names[0] = matchState.publicNickname
      const verifiedSeats = new Map((Array.isArray(matchState.seats) ? matchState.seats : []).filter(member => Number.isInteger(member?.seat)).map(member => [member.seat, member.nickname || '']))
      if (names.length === matchState.capacity) {
        for (let team = 1; team < names.length; team++) {
          const registeredSeat = verifiedSeats.has(team)
          if (registeredSeat && (isAiPlaceholderName(names[team]) || verifiedSeats.get(team) !== names[team])) {
            respond({ type: 'match-recorded', ok: false, message: '公開戰績暱稱與 Worker 登記的房間席位不符，拒絕冒用玩家名稱。' })
            return
          }
          if (!registeredSeat) names[team] = `AI（席位 ${team + 1}）`
        }
      }
      const { draw, winnerTeam, alliances, durationSeconds } = outcome
      if (!map || names.length !== matchState.capacity) {
        respond({ type: 'match-recorded', ok: false, message: '公開戰績資料不完整，未能保存' })
        return
      }
      const identifiableHumans = names.filter(name => !isAiPlaceholderName(name))
      if (identifiableHumans.length < 2 || names.some(name => !isAiPlaceholderName(name) && !isIdentifiableName(name))) {
        respond({ type: 'match-recorded', ok: false, message: '有參賽者未提供可公開辨識的名稱（匿名參賽），整場不加入公開戰績' })
        return
      }
      const seatConsent = matchState.seatConsent || {}
      const requiredSeats = [0, ...verifiedSeats.keys()]
      if (requiredSeats.some(seat => seat >= names.length) || requiredSeats.some(seat => seat > 0 && seatConsent[seat]?.joinedWhilePublic !== true)) {
        respond({ type: 'match-recorded', ok: false, message: '有真人席位未明確同意公開戰績，整場不加入公開紀錄' })
        return
      }
      if (!requiredSeats.includes(actorSeat) || actorSeat > 0 && names[actorSeat] !== (registeredMember.nickname || '')) {
        respond({ type: 'match-recorded', ok: false, message: '目前席位與 Worker 登記的公開戰績身份不符。' })
        return
      }
      const winningAlliance = winnerTeam === null ? null : alliances[winnerTeam]
      const winners = winningAlliance === null ? [] : names.filter((_, team) => alliances[team] === winningAlliance)
      const defeated = winningAlliance === null ? [] : names.filter((_, team) => alliances[team] !== winningAlliance)
      const locations = new Map([[0, matchState.publicLocation || null], ...(matchState.seats || []).map(member => [member.seat, member.publicLocation || null])])
      const players = names.map((name, team) => ({ name, city: locations.get(team) || null }))
      const endedAt = Date.now()
      const entry = { id: `${state.code}:${roundId}`, playedAt: roundId === 0 ? (matchState.publicMatchStartedAt || Math.max(0, endedAt - durationSeconds * 1000)) : Math.max(0, endedAt - durationSeconds * 1000), endedAt, map: MAP_NAMES[map], players, winner: draw ? null : winners.join('、'), defeated: draw ? [] : defeated, draw, durationSeconds }
      let recordOutcome = 'pending'
      const fingerprint = matchRecordFingerprint(entry)
      let signalBudget = null
      await this.ctx.storage.transaction(async storage => {
        const stored = await storage.get(MATCH_HISTORY_KEY) || []
        const receiptKey = MATCH_RECORD_RECEIPT_PREFIX + entry.id
        const receipt = await storage.get(receiptKey)
        const previous = stored.find(item => item.id === entry.id)
        if (receipt !== undefined || previous) {
          const previousFingerprint = typeof receipt === 'string' ? receipt : matchRecordFingerprint(previous)
          recordOutcome = previousFingerprint === fingerprint ? 'duplicate' : 'conflict'
          if (receipt === undefined && previous) {
            signalBudget = await reserveDailyRowBudget(storage, 1, SIGNAL_DAILY_BUDGET_OPTIONS)
            await storage.put(receiptKey, previousFingerprint, { expirationTtl: MATCH_RECORD_RECEIPT_TTL_SECONDS })
          }
          return
        }
        const attestationKey = MATCH_RECORD_ATTESTATION_PREFIX + entry.id
        const attestations = await storage.get(attestationKey) || {}
        if (!attestations || typeof attestations !== 'object' || Array.isArray(attestations)) { recordOutcome = 'conflict'; return }
        if (Object.values(attestations).some(value => value !== fingerprint)) { recordOutcome = 'conflict'; return }
        const actorKey = String(actorSeat)
        if (attestations[actorKey] && attestations[actorKey] !== fingerprint) { recordOutcome = 'conflict'; return }
        attestations[actorKey] = fingerprint
        if (!requiredSeats.every(seat => attestations[String(seat)] === fingerprint)) {
          signalBudget = await reserveDailyRowBudget(storage, 1, SIGNAL_DAILY_BUDGET_OPTIONS)
          await storage.put(attestationKey, attestations, { expirationTtl: MATCH_RECORD_RECEIPT_TTL_SECONDS })
          recordOutcome = 'pending'
          return
        }
        const history = [entry, ...stored].slice(0, 10)
        signalBudget = await reserveDailyRowBudget(storage, 3, SIGNAL_DAILY_BUDGET_OPTIONS)
        await storage.put(receiptKey, fingerprint, { expirationTtl: MATCH_RECORD_RECEIPT_TTL_SECONDS })
        await storage.put(MATCH_HISTORY_KEY, history)
        await storage.delete(attestationKey)
        recordOutcome = 'created'
      })
      if (signalBudget) this.dailyWriteBudget = signalBudget
      if (recordOutcome === 'conflict') {
        respond({ type: 'match-recorded', ok: false, message: '此回合已有不同的戰績確認，拒絕覆寫或合併。' })
        return
      }
      const acknowledgement = { type: 'match-recorded', code: state.code, roundId, ok: true, message: recordOutcome === 'duplicate' ? '此回合公開戰績已存在，重送未覆寫原紀錄。' : recordOutcome === 'pending' ? '本站已確認結果，正在等候其他真人席位確認。' : '所有真人席位已確認，公開戰績已加入最近十場紀錄' }
      if (recordOutcome === 'created') for (const member of [matchHost, ...matchGuests]) send(member.socket, acknowledgement)
      else send(socket, acknowledgement)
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
      const seatToken = guest.state.seatToken
      state.joinLocked = true
      if (seatToken) state.bannedTokens = [...new Set([...(state.bannedTokens || []), seatToken])]
      if (clientId) {
        state.banned = [...new Set([...(state.banned || []), clientId])]
      }
      socket.serializeAttachment(state)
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
    const now = Date.now()
    if (!state.code || state.closing) { await this.scheduleExpiry(); return }
    // v1.813（A-22）：洽談訪客離開只通知房主，不動房間與邀請。
    if (state.role === 'visitor') {
      const { host } = this.room(state.code)
      if (host) send(host.socket, { type: 'pre-join-chat-left', code: state.code, visitorId: state.visitorId })
      await this.scheduleExpiry()
      return
    }
    if (state.role === 'host') await this.deleteSignalInvite(state.code, { cleanup: true })
    const { host, guests } = this.room(state.code)
    if (state.role === 'host') {
      const position = state.handoffPosition
      const ready = (state.handoffReady || [])
        .filter(item => item && item.peerId === position?.successorPeerId && now - item.receivedAt <= 2500 && position && now - position.receivedAt <= 2500 && item.roundId === position.roundId && item.leaderEpoch === position.leaderEpoch && item.hash === position.hash && item.tick >= Math.max(0, position.tick - 40) && item.tick <= position.tick + 40 && guests.some(guest => guest.state.peerId === item.peerId))
        .sort((a, b) => b.tick - a.tick || Number(a.peerId.slice(1)) - Number(b.peerId.slice(1)))
      const successor = state.started ? ready[0] : null
      const promoted = successor && guests.find(guest => guest.state.peerId === successor.peerId)
      if (promoted) {
        const nextEpoch = Math.max(state.handoffEpoch || 0, (position?.leaderEpoch || 0) + 1)
        const ownState = promoted.state
        const publicMatchEnded = state.publicMatch === true
        const nextState = { ...state, ...ownState, role: 'host', peerId: '', publicMatch: false, promotedPeerId: ownState.peerId, promotedSeatToken: ownState.seatToken, handoffEpoch: nextEpoch, handoffPosition: null, handoffReady: [] }
        const handoffEvidence = { positionTick: position.tick, readyTick: successor.tick, positionHash: position.hash, readyHash: successor.hash, positionAgeMs: Math.max(0, now - position.receivedAt), readyAgeMs: Math.max(0, now - successor.receivedAt), readyAfterPositionMs: successor.receivedAt - position.receivedAt }
        const promotionMessage = { type: 'host-promoted', peerId: ownState.peerId, team: Number(ownState.peerId.slice(1)), leaderEpoch: nextEpoch, roundId: successor.roundId, tick: successor.tick, guests: guests.filter(guest => guest !== promoted).map(guest => guest.state.peerId).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))), handoffEvidence, publicMatchEnded }
        nextState.promotionPending = promotionMessage
        promoted.socket.serializeAttachment(nextState)
        if (!send(promoted.socket, promotionMessage)) {
          state.closing = true
          socket.serializeAttachment(state)
          await this.scheduleExpiry()
          return
        }
        state.closing = true
        socket.serializeAttachment(state)
        await this.deleteSignalInvite(state.code, { cleanup: true })
        await this.scheduleExpiry()
        return
      }
      for (const guest of guests) {
        send(guest.socket, { type: 'room-ended', message: '房主已離開，沒有可用的完整接手快照，房間已結束。' })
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
    } else if (host) {
      const team = Number(state.peerId?.slice(1))
      const stillConnected = guests.some(guest => guest.socket !== socket && guest.state.peerId === state.peerId)
      if (host.state.started && Number.isInteger(team) && team > 0 && !stillConnected) {
        host.state.seatDisconnectedAt = { ...(host.state.seatDisconnectedAt || {}), [team]: now }
        host.socket.serializeAttachment(host.state)
      }
      send(host.socket, { type: 'peer-left', peerId: state.peerId, sessionId: state.sessionId })
    }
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
    // Preserve the legacy endpoint response for old clients, but never issue
    // provider credentials under the zero-paid-services policy.
    if (url.pathname === '/turn-credentials') {
      return turnCredentials(request, env)
    }
    if (url.pathname.startsWith('/authority')) {
      const id = env.AUTHORITY_LOBBY.idFromName('authority-v2')
      return env.AUTHORITY_LOBBY.get(id).fetch(request)
    }
    if (url.pathname === '/invites' || url.pathname === '/health') {
      const id = env.SIGNAL_LOBBY.idFromName('global')
      return env.SIGNAL_LOBBY.get(id).fetch(request)
    }
    if (url.pathname === '/matches') {
      if (request.method !== 'GET' && request.method !== 'OPTIONS') return new Response('Method not allowed', { status: 405, headers: { 'cache-control': 'no-store' } })
      const signal = env.SIGNAL_LOBBY.get(env.SIGNAL_LOBBY.idFromName('global'))
      const authority = env.AUTHORITY_LOBBY.get(env.AUTHORITY_LOBBY.idFromName('authority-v2'))
      const allowedOrigin = env.ALLOWED_ORIGIN || 'https://polik18.github.io'
      const origin = request.headers.get('Origin') || ''
      const allowed = origin === allowedOrigin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      if (!allowed) return new Response(JSON.stringify({ error: 'Origin is not allowed' }), { status: 403, headers: { 'content-type': 'application/json; charset=utf-8', vary: 'Origin' } })
      const headers = { origin: origin || allowedOrigin, accept: 'application/json' }
      if (request.method === 'OPTIONS') return signal.fetch(new Request(new URL('/matches', url), { method: 'OPTIONS', headers }))
      const [signalResponse, authorityResponse] = await Promise.all([
        signal.fetch(new Request(new URL('/matches', url), { method: request.method, headers })),
        authority.fetch(new Request(new URL('/authority/matches', url), { method: request.method, headers }))
      ])
      if (!signalResponse.ok || !authorityResponse.ok) return new Response(JSON.stringify({ error: '南海風雲錄暫時無法完整載入' }), { status: 502, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': headers.origin, vary: 'Origin' } })
      const [signalData, authorityData] = await Promise.all([signalResponse.json(), authorityResponse.json()])
      const matches = [...(signalData.matches || []), ...(authorityData.matches || [])]
        .sort((a, b) => Number(b.playedAt) - Number(a.playedAt))
        .slice(0, 10)
      return new Response(JSON.stringify({ matches }), { status: 200, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': headers.origin, vary: 'Origin' } })
    }
    const id = env.SIGNAL_LOBBY.idFromName('global')
    return env.SIGNAL_LOBBY.get(id).fetch(request)
  }
}

export { AuthorityLobby }
