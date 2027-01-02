import { classifyAuthoritySocketClose, classifyRoomError, RECONNECT_STATE_COPY, type ReconnectState } from './reconnect.ts'
import { decodeAssembledTransportPacket, encodeSerializedTransportPacket, encodeTransportPacket, TransportPacketAssembler, type TransportPacketFailure } from './transport.ts'
export type V2NetworkRole = 'host' | 'guest'
export type V2SignalType = 'created' | 'joined' | 'peer-joining' | 'peer-join-failed' | 'peer-joined' | 'peer-left' | 'offer' | 'answer' | 'candidate' | 'restart-request' | 'lock-room' | 'end-room' | 'reject-peer' | 'ping' | 'pong' | 'handoff-position-accepted' | 'handoff-ready-accepted' | 'host-promotion-ack' | 'error' | 'invite-status' | 'match-recorded' | 'room-ended' | 'host-promoted' | 'host-changed' | 'pre-join-chat' | 'pre-join-chat-started' | 'pre-join-chat-left' | 'pre-join-chat-ended' | 'pre-join-chat-opened' | 'pre-join-chat-rate-limited' | 'pre-join-chat-report' | 'pre-join-chat-report-received' | 'create-seat-takeover' | 'seat-takeover-ticket' | 'mark-seat-disconnected' | 'seat-disconnected-accepted'
// 23 項：斷線狀態回呼。transient 為短暫中斷（仍可重連）、timed-out 為本機重連等待／協商逾時
//（不等同房主已完成 AI 接手）、room-ended 為房間已結束（不可重連）、duplicate 為重複加入。
export type V2ConnectionState = { kind: ReconnectState; peerId?: string; message: string; retryable: boolean }
export type V2SignalMessage = { type: V2SignalType; code?: string; data?: RTCSessionDescriptionInit | RTCIceCandidateInit; message?: string; retryAfterMs?: number; peerId?: string; sessionId?: string; leaderPeerId?: string; successorPeerId?: string; team?: number; capacity?: number; nonce?: number; text?: string; nickname?: string; visitorId?: string; messageId?: string; seatToken?: string; takeoverToken?: string; ticket?: string; expiresAt?: number; ok?: boolean; takeover?: boolean; publicMatch?: boolean; publicMatchEnded?: boolean; hash?: string; leaderEpoch?: number; roundId?: number; tick?: number; guests?: string[]; handoffEvidence?: { positionTick: number; readyTick: number; positionHash: string; readyHash: string; positionAgeMs: number; readyAgeMs: number; readyAfterPositionMs: number } }
export type V2HandoffAck = { type: 'handoff-position-accepted' | 'handoff-ready-accepted'; roundId: number; tick: number; leaderEpoch: number; hash: string; successorPeerId?: string; peerId?: string }
export type V2LobbyPlayer = { team: number; connected: boolean; ready: boolean; faction: string; nickname?: string; latency?: number | null; /** v1.813（A-22）：入房後仍在洽談、尚未接受應戰。 */ inConversation?: boolean }
export type V2LobbyMode = 'ffa' | '2v2' | '3v3' | '4v4'
// v1.813（A-22）：加入前洽談的客戶端事件。opened／message（fromHost）是訪客端
// 收到的；visitor-started／visitor-left 是房主端收到的；ended 是任一端被對方
// 或房間狀態結束洽談時收到的。
export type PreJoinChatEvent =
  | { kind: 'opened'; visitorId: string; code: string }
  | { kind: 'message'; visitorId: string; nickname: string; text: string; messageId: string; fromHost: boolean }
  | { kind: 'visitor-started'; code: string; visitorId: string; nickname: string }
  | { kind: 'visitor-left'; code: string; visitorId: string }
  | { kind: 'rate-limited'; message: string; retryAfterMs: number }
  | { kind: 'report-received'; visitorId: string; message: string }
  | { kind: 'ended'; visitorId?: string; message: string; reason: 'ended-by-host' | 'room-ended' | 'error' }
export type V2PublicInvite = { code: string; nickname: string; capacity: number; players: number; available: number; createdAt: number; expiresAt: number }
export type V2PublicMatch = { playedAt: number; map: string; players: { name: string; city: { country: string; city: string } | null }[]; winner: string | null; defeated: string[]; draw: boolean; durationSeconds: number | null }
const PEER_DISCONNECT_GRACE_MS = 20_000
const PEER_RESTART_MAX_ATTEMPTS = 5
const PEER_RESTART_BACKOFF_MS = [2_000, 4_000, 8_000, 15_000, 15_000] as const
const FREE_DIRECT_P2P_LIMITATION = '此版本只提供免費 STUN 直連，沒有 TURN 中繼，也不會切換到付費服務。受限 NAT 或封鎖 UDP 的網路可能無法連線；可改用另一個網路重試。'

type Peer = { connection: RTCPeerConnection; channel: RTCDataChannel | null; candidates: RTCIceCandidateInit[]; closing: boolean; restartAttempts: number; restartTimer: ReturnType<typeof setTimeout> | null; restartPreparing: boolean; sessionId?: string }

export function resolveRtcConfiguration(rawServers: string, policy = 'all'): RTCConfiguration {
  if (policy !== 'all') throw new Error(FREE_DIRECT_P2P_LIMITATION)
  let configured: unknown
  try { configured = JSON.parse(rawServers) } catch {
    throw new Error('ICE 伺服器設定格式錯誤；預期為 JSON 陣列')
  }
  if (!Array.isArray(configured)) throw new Error('ICE 伺服器設定格式錯誤；預期為 JSON 陣列')
  const servers = configured as RTCIceServer[]
  for (const [index, server] of servers.entries()) {
    const urls = typeof server?.urls === 'string' ? [server.urls] : server?.urls
    if (!Array.isArray(urls) || urls.length === 0 || urls.some(url => typeof url !== 'string' || !/^stuns?:/i.test(url))) {
      throw new Error(`ICE 伺服器設定無效：第 ${index + 1} 項只允許 STUN URL；TURN 中繼已停用。`)
    }
  }
  return {
    // Keep the public build serverless while avoiding a single STUN endpoint
    // becoming a single point of failure. These only discover direct routes;
    // they do not relay game traffic.
    iceServers: servers.length ? servers : [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' }
    ],
    iceTransportPolicy: 'all'
  }
}

function rtcConfiguration(): RTCConfiguration {
  const policy = import.meta.env.VITE_ICE_TRANSPORT_POLICY || 'all'
  if (policy !== 'all') throw new Error(FREE_DIRECT_P2P_LIMITATION)
  // VITE_ICE_SERVERS is intentionally not read here: public bundles must never
  // carry static relay credentials. The zero-paid public path uses STUN only.
  return { ...resolveRtcConfiguration('[]'), iceTransportPolicy: policy }
}

function signalUrl() {
  const configured = import.meta.env.VITE_SIGNAL_URL
  if (configured) return configured
  if (import.meta.env.PROD) throw new Error('多人訊號服務尚未設定；請設定 VITE_SIGNAL_URL 後重新發布。')
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return proto + '//' + location.hostname + ':8787'
}

function roomSeatTokenKey(code: string) { return `nanhai-v2-seat-token-${code.toUpperCase().trim()}` }
function legacyRoomSeatTokenKey(code: string) { return `nanhai-v2-seat-${code.toUpperCase().trim()}` }
export function getStoredRoomSeatToken(code: string) {
  const currentKey=roomSeatTokenKey(code),current=localStorage.getItem(currentKey)
  if(current)return current
  const legacyKey=legacyRoomSeatTokenKey(code),legacy=localStorage.getItem(legacyKey)
  if(legacy){localStorage.setItem(currentKey,legacy);localStorage.removeItem(legacyKey)}
  return legacy
}
export function storeRoomSeatToken(code: string,token: string) {
  const normalized=code.toUpperCase().trim()
  if(!normalized)return
  localStorage.setItem(roomSeatTokenKey(normalized),token)
  localStorage.removeItem(legacyRoomSeatTokenKey(normalized))
}
export function clearStoredRoomSeatToken(code: string) {
  const normalized=code.toUpperCase().trim()
  if(!normalized)return
  localStorage.removeItem(roomSeatTokenKey(normalized))
  localStorage.removeItem(legacyRoomSeatTokenKey(normalized))
}

function workerApiUrl(path: 'invites' | 'matches') { return signalUrl().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/$/, '') + '/' + path }

export class V2Multiplayer {
  role: V2NetworkRole | null = null
  code = ''
  team = 0
  capacity = 2
  leaderEpoch = 0
  leaderPeerId = 'p0'
  onStatus: (message: string) => void = () => {}
  onPeerJoined: (peerId: string, team: number, takeover?: boolean, nickname?: string) => void = () => {}
  onSeatTakeoverTicket: (result: { ok: boolean; team?: number; ticket?: string; expiresAt?: number; retryAfterMs?: number; message: string }) => void = () => {}
  onSeatDisconnectStatus: (result: { ok: boolean; team?: number; peerId?: string; sessionId?: string; message: string }) => void = () => {}
  onPeerJoinNotice: (message: string) => void = () => {}
  onPeerLeft: (peerId: string, sessionId?: string) => void = () => {}
  onReady: (peerId: string) => void = () => {}
  onLobby: (players: V2LobbyPlayer[], mode?: V2LobbyMode, nuclearEraEnabled?: boolean) => void = () => {}
  onPacket: (packet: unknown, peerId: string) => void = () => {}
  onTransportPacketFailure: (peerId: string, failures: TransportPacketFailure[]) => void = () => {}
  onDisconnect: (peerId?: string) => void = () => {}
  onSignalingDisconnect: () => void = () => {}
  onConnectionState: (state: V2ConnectionState) => void = () => {}
  onLatency: (peerId: string, milliseconds: number) => void = () => {}
  onInviteStatus: (result: { ok: boolean; published?: boolean; expiresAt?: number; message: string }) => void = () => {}
  onMatchStatus: (result: { ok: boolean; message: string; code?: string; roundId?: number }) => void = () => {}
  onHandoffAck: (ack: V2HandoffAck) => void = () => {}
  onPreJoinChat: (event: PreJoinChatEvent) => void = () => {}
  onHostPromoted: (handoff: { peerId: string; team: number; leaderEpoch: number; roundId: number; tick: number; guests: string[]; publicMatchEnded: boolean; evidence?: { positionTick: number; readyTick: number; positionHash: string; readyHash: string; positionAgeMs: number; readyAgeMs: number; readyAfterPositionMs: number } }) => boolean | Promise<boolean> = () => false
  private socket: WebSocket | null = null
  private preJoinSocket: WebSocket | null = null
  private preJoinCancel: (() => void) | null = null
  private preJoinVisitorId: string | null = null
  private preJoinIntentionalClose = false
  private roomLocked = false

  private acceptTransportFragment(assembler: TransportPacketAssembler, peerId: string, packet: unknown) {
    if (!this.transportAssemblySweep) this.transportAssemblySweep = setInterval(() => {
      const authorityFailures = this.authorityPacketAssembler.sweep()
      if (authorityFailures.length) this.onTransportPacketFailure('authority', authorityFailures)
      for (const [id, pendingAssembler] of this.peerPacketAssemblers) {
        const failures = pendingAssembler.sweep()
        if (failures.length) this.onTransportPacketFailure(id, failures)
      }
    }, 1000)
    const encoded = assembler.accept(packet)
    const failures = assembler.drainFailures()
    if (failures.length) this.onTransportPacketFailure(peerId, failures)
    return encoded
  }
  publicMatch = false
  seatNickname = ''
  private admittedPeerIds = new Set<string>()
  private peerSessionIds = new Map<string, string>()
  private disconnectedPeerSessions = new Map<string, string>()
  private lastSignalError = ''
  private turnRelayNotice = ''
  get turnConnectionNotice() { return this.turnRelayNotice }
  private signalHeartbeat: ReturnType<typeof setInterval> | null = null
  private authorityChannel: RTCDataChannel | null = null
  private authoritySocketTransport = false
  private authorityPeerConnection: RTCPeerConnection | null = null
  private authorityPacketAssembler = new TransportPacketAssembler()
  private peers = new Map<string, Peer>()
  private peerPacketAssemblers = new Map<string, TransportPacketAssembler>()
  private transportAssemblySweep: ReturnType<typeof setInterval> | null = null
  private peerDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private peerLeaveProbes = new Map<string, { nonce: string; timer: ReturnType<typeof setTimeout> }>()
  private intentionalClose = false
  authoritative = false
  private authorityConnected = 0
  private authorityHeartbeat: ReturnType<typeof setInterval> | null = null
  private latencyInterval: ReturnType<typeof setInterval> | null = null
  private oversizedPacketNoticeAt = 0
  private clientId = localStorage.getItem('nanhai-v2-client-id') || crypto.randomUUID()
  private signalTask: Promise<void> | null = null

  private emitConnectionState(kind: ReconnectState, message?: string, peerId?: string) {
    this.onConnectionState({ kind, peerId, message: message || RECONNECT_STATE_COPY[kind], retryable: kind !== 'room-ended' })
  }

  // 23 項：建立／加入房間的連線進行中時，拒絕第二次並行嘗試，避免重複加入。
  private runSignalExclusive(task: () => Promise<void>): Promise<void> {
    if (this.signalTask) return Promise.reject(new Error('已有加入／建立房間的連線進行中，請稍候再試'))
    const run = task()
    this.signalTask = run
    return run.finally(() => { if (this.signalTask === run) this.signalTask = null })
  }

  get connectedCount() {
    if (this.authoritative) return Math.max(0, this.authorityConnected - 1)
    return [...this.peers.values()].filter(peer => peer.channel?.readyState === 'open').length
  }

  private authorityUrl() {
    const configured = import.meta.env.VITE_AUTH_SERVER_URL
    if (configured) return configured
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
    return proto + '//' + location.hostname + ':8788'
  }

  private clearAuthoritySeatToken(code: unknown) {
    if (typeof code !== 'string') return
    clearStoredRoomSeatToken(code)
  }

  private sendAuthorityData(packet: unknown, serialized?: string) {
    const messages = serialized === undefined ? encodeTransportPacket(packet) : encodeSerializedTransportPacket(serialized)
    if (!messages) return false
    const encoder = new TextEncoder()
    const encodedBytes = messages.reduce((total, message) => total + encoder.encode(message).byteLength, 0)
    if (this.authoritySocketTransport) {
      if (this.socket?.readyState !== WebSocket.OPEN || this.socket.bufferedAmount + encodedBytes > 5_000_000) return false
      try {
        for (const message of messages) {
          if (this.socket?.readyState !== WebSocket.OPEN) return false
          this.socket.send(message)
        }
        return true
      } catch { return false }
    }
    if (this.authorityChannel?.readyState !== 'open' || this.authorityChannel.bufferedAmount + encodedBytes > 5_000_000) return false
    try {
      for (const message of messages) {
        if (this.authorityChannel?.readyState !== 'open') return false
        this.authorityChannel.send(message)
      }
      return true
    } catch { return false }
  }

  async createAuthoritative(capacity: 2 | 4 | 6 | 8, map: string, mode: 'ffa' | '2v2' | '3v3' | '4v4', faction: string, nuclearEraEnabled = true, nickname = '') {
    return this.runSignalExclusive(async () => {
      this.resetPeerIceServers()
      if (import.meta.env.VITE_AUTH_TRANSPORT !== 'websocket') rtcConfiguration()
      await this.openAuthority('host', { type: 'create', capacity, map, mode, faction, nuclearEraEnabled, nickname, clientId: this.clientId })
    })
  }

  async joinAuthoritative(code: string, faction: string, nickname = '') {
    const roomCode = code.toUpperCase().trim()
    const reconnectToken = getStoredRoomSeatToken(roomCode) || undefined
    return this.runSignalExclusive(async () => {
      this.resetPeerIceServers()
      if (import.meta.env.VITE_AUTH_TRANSPORT !== 'websocket') rtcConfiguration()
      await this.openAuthority('guest', { type: 'join', code: roomCode, faction, nickname, clientId: this.clientId, reconnectToken })
    })
  }

  private openAuthority(role: V2NetworkRole, request: Record<string, unknown>): Promise<void> {
    if (import.meta.env.VITE_AUTH_TRANSPORT === 'websocket') return this.openAuthorityWebSocket(role, request)
    this.close()
    this.intentionalClose = false
    this.authoritative = true
    this.role = role
    this.leaderEpoch = 0
    this.leaderPeerId = 'p0'
    this.clientId = localStorage.getItem('nanhai-v2-client-id') || crypto.randomUUID()
    localStorage.setItem('nanhai-v2-client-id', this.clientId)
    return new Promise((resolve, reject) => {
      let settled = false
      let channelReady = false
      let seatAccepted = false
      let remoteDescriptionReady = false
      let offerSent = false
      const pendingLocalCandidates: RTCIceCandidateInit[] = []
      const pendingRemoteCandidates: RTCIceCandidateInit[] = []
      const socket = new WebSocket(this.authorityUrl())
      this.socket = socket
      const timeout = setTimeout(() => {
        if (settled) return
        settled = true
        reject(new Error('權威伺服器連線逾時'))
        this.close()
      }, 20000)
      const complete = () => {
        if (settled || !channelReady || !seatAccepted) return
        settled = true
        clearTimeout(timeout)
        this.onStatus('權威 WebRTC DataChannel 已就緒')
        resolve()
      }
      const fail = (error: Error, code?: unknown) => {
        this.onStatus(error.message)
        const kind = classifyRoomError(error.message, code)
        if (kind === 'room-ended' || kind === 'duplicate') {
          if (kind === 'room-ended') this.clearAuthoritySeatToken(request.code || this.code)
          this.emitConnectionState(kind, error.message)
          this.close()
        }
        if (!settled) {
          settled = true
          clearTimeout(timeout)
          reject(error)
          this.close()
        }
      }
      const handleData = (data: unknown) => {
        if (typeof data !== 'string' || data.length > 256_000) return
        let message: Record<string, unknown>
        try { message = JSON.parse(data) } catch { return }
        if (message.type === 'transport-fragment') {
          const encoded = this.acceptTransportFragment(this.authorityPacketAssembler, 'authority', message)
          if (encoded === null) return
          const decoded=decodeAssembledTransportPacket(encoded,String(message.id))
          if(!decoded.ok){this.onTransportPacketFailure('authority',[decoded.failure]);return}
          message=decoded.packet as Record<string,unknown>
        }
        if (message.type === 'invite-status') {
          this.onInviteStatus(message as typeof message & { ok: boolean; published?: boolean; expiresAt?: number; message: string })
          return
        }
        if (message.type === 'pre-join-chat-report-received') { this.onPreJoinChat({ kind: 'report-received', visitorId: String(message.visitorId || ''), message: String(message.message || '檢舉已送達訊號服務。') }); return }
        // v1.813（A-22）：權威房的房主端收到洽談訪客的訊號。
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
          this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true })
          return
        }
        if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') {
          this.onPreJoinChat({ kind: 'visitor-started', code: String(message.code || ''), visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) })
          return
        }
        if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') {
          this.onPreJoinChat({ kind: 'visitor-left', code: String(message.code || ''), visitorId: message.visitorId })
          return
        }
        if (message.type === 'error') {
          if (settled && message.requestId) this.onPacket(message, 'authority')
          else fail(new Error(String(message.message || '連線錯誤')), message.code)
          return
        }
        if (message.type === 'created' || message.type === 'joined') {
          this.code = String(message.code || '')
          this.capacity = Number(message.capacity) || 2
          this.team = Number(message.team) || 0
          if (typeof message.reconnectToken === 'string') storeRoomSeatToken(this.code,message.reconnectToken)
          this.onStatus(role === 'host' ? '權威房間已建立' : '已加入權威房間')
          seatAccepted = true
          complete()
        } else if (message.type === 'room-status') {
          this.authorityConnected = Number(message.connected) || 0
          this.onStatus(`房間代碼：${this.code} · 真人已連線 ${this.authorityConnected}/${this.capacity} 人${message.started ? ' · 戰局進行中' : ''}`)
          if (Array.isArray(message.players)) this.onLobby(message.players.filter((player): player is V2LobbyPlayer => player && Number.isInteger(player.team) && typeof player.connected === 'boolean' && typeof player.ready === 'boolean' && typeof player.faction === 'string'), message.mode === '2v2' || message.mode === '3v3' || message.mode === '4v4' ? message.mode : 'ffa', typeof message.nuclearEraEnabled === 'boolean' ? message.nuclearEraEnabled : undefined)
        } else if (message.type === 'pong' && Number.isFinite(message.nonce)) {
          const milliseconds = Math.max(0, Date.now() - Number(message.nonce))
          this.onLatency('權威伺服器', milliseconds)
          this.sendAuthorityData({ type: 'latency-report', milliseconds })
        } else if (message.type === 'peer-joined' && typeof message.peerId === 'string') {
          this.onPeerJoined(message.peerId, Number(message.team) || 0)
        } else if (message.type === 'peer-left' && typeof message.peerId === 'string') {
          this.onPeerLeft(message.peerId, typeof message.sessionId === 'string' ? message.sessionId : undefined)
        } else if ((message.type === 'start' || message.type === 'snapshot' || message.type === 'snapshot-delta') && (message.state || message.delta)) {
          this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        } else if (message.type === 'battle-audio' && Array.isArray(message.events)) {
          this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        } else if (message.type === 'match-recorded') {
          this.onMatchStatus(message as typeof message & { ok: boolean; message: string; code?: string; roundId?: number })
        } else if (message.type === 'action-accepted') {
          this.onPacket(message, 'authority')
        } else if (message.type === 'replay-data') {
          this.onPacket(message, 'authority')
        } else if (message.type === 'hello-accepted') {
          this.onReady('authority')
        }
      }
      socket.onopen = () => {
        void (async () => {
          const baseConfiguration = rtcConfiguration()
          const peer = new RTCPeerConnection(baseConfiguration)
          const channel = peer.createDataChannel('nanhai-authority', { ordered: true })
          this.authorityPeerConnection = peer
          this.authorityChannel = channel
          peer.onicecandidate = event => {
            if (!event.candidate || socket.readyState !== WebSocket.OPEN) return
            const candidate = event.candidate.toJSON()
            if (!offerSent) { pendingLocalCandidates.push(candidate); return }
            socket.send(JSON.stringify({ type: 'rtc-candidate', candidate }))
          }
          channel.onmessage = event => handleData(event.data)
          channel.onopen = () => {
            channelReady = true
            channel.send(JSON.stringify({ ...request, clientId: this.clientId }))
            const ping = () => {
              if (channel.readyState === 'open') channel.send(JSON.stringify({ type: 'ping', nonce: Date.now() }))
            }
            ping()
            this.authorityHeartbeat = setInterval(ping, 2000)
            complete()
          }
          channel.onerror = () => fail(new Error('權威 DataChannel 發生錯誤'))
          peer.onconnectionstatechange = () => {
            if (peer.connectionState === 'failed' || peer.connectionState === 'disconnected') {
              this.onStatus('權威 DataChannel 連線中斷')
              this.onDisconnect()
            }
          }
          await peer.setLocalDescription(await peer.createOffer())
          if (socket.readyState !== WebSocket.OPEN || !peer.localDescription) throw new Error('WebRTC 訊號連線已中斷')
          socket.send(JSON.stringify({ type: 'rtc-offer', description: peer.localDescription }))
          offerSent = true
          for (const candidate of pendingLocalCandidates.splice(0)) socket.send(JSON.stringify({ type: 'rtc-candidate', candidate }))
        })().catch(error => fail(error instanceof Error ? error : new Error('WebRTC 協商失敗')))
      }
      socket.onerror = () => {
        fail(new Error('無法連接權威伺服器；請確認遊戲伺服器已啟動'))
      }
      socket.onclose = event => {
        if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
        this.authorityHeartbeat = null
        if (!this.intentionalClose) {
          if (classifyAuthoritySocketClose(event.code, event.reason) === 'room-ended') {
            const reason = '免費權威服務無法保存戰局，本局已停止，沒有切換到付費服務。請另開新房間。'
            this.lastSignalError = reason
            this.clearAuthoritySeatToken(this.code || request.code)
            if (!settled) { settled = true; clearTimeout(timeout); reject(new Error(reason)) }
            this.onStatus(reason)
            this.emitConnectionState('room-ended', reason)
            this.close()
            return
          }
          if (!settled) {
            const detail = event.reason.trim() || `關閉代碼 ${event.code}`
            fail(new Error(`免費權威服務在房間建立／加入完成前中斷（${detail}）；沒有切換到付費服務，請稍後重試。`))
            return
          }
          this.onStatus('免費權威服務連線中斷，沒有切換到付費服務；請檢查網路後重連。')
          this.onDisconnect()
        }
      }
      socket.onmessage = event => {
        if (typeof event.data !== 'string' || event.data.length > 256_000) return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'transport-fragment') {
          const encoded = this.acceptTransportFragment(this.authorityPacketAssembler, 'authority', message)
          if (encoded === null) return
          const decoded=decodeAssembledTransportPacket(encoded,String(message.id))
          if(!decoded.ok){this.onTransportPacketFailure('authority',[decoded.failure]);return}
          message=decoded.packet as Record<string,unknown>
        }
        if (message.type === 'rtc-answer' && message.description) {
          void (async () => {
            const peer = this.authorityPeerConnection
            if (!peer) return
            await peer.setRemoteDescription(message.description as RTCSessionDescriptionInit)
            remoteDescriptionReady = true
            for (const candidate of pendingRemoteCandidates.splice(0)) await peer.addIceCandidate(candidate)
          })().catch(error => fail(error instanceof Error ? error : new Error('WebRTC 回應無效')))
          return
        }
        if (message.type === 'rtc-candidate' && message.candidate) {
          const peer = this.authorityPeerConnection
          if (!peer) return
          const candidate = message.candidate as RTCIceCandidateInit
          if (remoteDescriptionReady) void peer.addIceCandidate(candidate).catch(() => {})
          else pendingRemoteCandidates.push(candidate)
          return
        }
        handleData(event.data)
      }
    })
  }

  private openAuthorityWebSocket(role: V2NetworkRole, request: Record<string, unknown>): Promise<void> {
    this.close()
    this.intentionalClose = false
    this.authoritative = true
    this.authoritySocketTransport = true
    this.role = role
    this.clientId = localStorage.getItem('nanhai-v2-client-id') || crypto.randomUUID()
    localStorage.setItem('nanhai-v2-client-id', this.clientId)
    return new Promise((resolve, reject) => {
      let settled = false
      const socket = new WebSocket(this.authorityUrl())
      this.socket = socket
      const timeout = setTimeout(() => {
        if (settled) return
        settled = true
        reject(new Error('權威伺服器連線逾時'))
        this.close()
      }, 20000)
      const fail = (error: Error, code?: unknown) => {
        this.onStatus(error.message)
        const kind = classifyRoomError(error.message, code)
        if (kind === 'room-ended' || kind === 'duplicate') {
          if (kind === 'room-ended') this.clearAuthoritySeatToken(request.code || this.code)
          this.emitConnectionState(kind, error.message)
          this.close()
        }
        if (!settled) {
          settled = true
          clearTimeout(timeout)
          reject(error)
          this.close()
        }
      }
      socket.onopen = () => {
        socket.send(JSON.stringify({ ...request, clientId: this.clientId }))
        const ping = () => this.sendAuthorityData({ type: 'ping', nonce: Date.now() })
        ping()
        this.authorityHeartbeat = setInterval(ping, 2000)
      }
      socket.onerror = () => fail(new Error('無法連接權威伺服器；請確認遊戲伺服器已啟動'))
      socket.onclose = event => {
        if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
        this.authorityHeartbeat = null
        if (!this.intentionalClose) {
          if (classifyAuthoritySocketClose(event.code, event.reason) === 'room-ended') {
            const reason = '免費權威服務無法保存戰局，本局已停止，沒有切換到付費服務。請另開新房間。'
            this.lastSignalError = reason
            this.clearAuthoritySeatToken(this.code || request.code)
            if (!settled) { settled = true; clearTimeout(timeout); reject(new Error(reason)) }
            this.onStatus(reason)
            this.emitConnectionState('room-ended', reason)
            this.close()
            return
          }
          if (!settled) {
            const detail = event.reason.trim() || `關閉代碼 ${event.code}`
            fail(new Error(`免費權威服務在房間建立／加入完成前中斷（${detail}）；沒有切換到付費服務，請稍後重試。`))
            return
          }
          this.onStatus('免費權威服務連線中斷，沒有切換到付費服務；請檢查網路後重連。')
          this.onDisconnect()
        }
      }
      socket.onmessage = event => {
        if (typeof event.data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'transport-fragment') {
          const encoded = this.acceptTransportFragment(this.authorityPacketAssembler, 'authority', message)
          if (encoded === null) return
          const decoded=decodeAssembledTransportPacket(encoded,String(message.id))
          if(!decoded.ok){this.onTransportPacketFailure('authority',[decoded.failure]);return}
          message=decoded.packet as Record<string,unknown>
        }
        if (message.type === 'invite-status') { this.onInviteStatus(message as typeof message & { ok: boolean; published?: boolean; expiresAt?: number; message: string }); return }
        // v1.813（A-22）：權威房的房主端收到洽談訪客的訊號（WebSocket 傳輸）。
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') { this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true }); return }
        if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') { this.onPreJoinChat({ kind: 'visitor-started', code: String(message.code || ''), visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) }); return }
        if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') { this.onPreJoinChat({ kind: 'visitor-left', code: String(message.code || ''), visitorId: message.visitorId }); return }
        if (message.type === 'room-ended') {
          const reason = String(message.message || '權威房間已結束。')
          this.lastSignalError = reason
          this.clearAuthoritySeatToken(message.code || this.code || request.code)
          this.onStatus(reason)
          this.emitConnectionState('room-ended', reason)
          this.close()
          return
        }
        if (message.type === 'error') { if(settled&&message.requestId)this.onPacket(message,'authority');else fail(new Error(String(message.message||'連線錯誤')),message.code);return }
        if (message.type === 'created' || message.type === 'joined') {
          this.code = String(message.code || '')
          this.capacity = Number(message.capacity) || 2
          this.team = Number(message.team) || 0
          if (typeof message.reconnectToken === 'string') storeRoomSeatToken(this.code,message.reconnectToken)
          this.onStatus(role === 'host' ? '權威房間已建立' : '已加入權威房間')
          if (!settled) { settled = true; clearTimeout(timeout); resolve() }
        } else if (message.type === 'room-status') {
          this.authorityConnected = Number(message.connected) || 0
          this.onStatus(`房間代碼：${this.code} · 真人已連線 ${this.authorityConnected}/${this.capacity} 人${message.started ? ' · 戰局進行中' : ''}`)
          if (Array.isArray(message.players)) this.onLobby(message.players.filter((player): player is V2LobbyPlayer => player && Number.isInteger(player.team) && typeof player.connected === 'boolean' && typeof player.ready === 'boolean' && typeof player.faction === 'string'), message.mode === '2v2' || message.mode === '3v3' || message.mode === '4v4' ? message.mode : 'ffa', typeof message.nuclearEraEnabled === 'boolean' ? message.nuclearEraEnabled : undefined)
        } else if (message.type === 'pong' && Number.isFinite(message.nonce)) {
          const milliseconds = Math.max(0, Date.now() - Number(message.nonce))
          this.onLatency('權威伺服器', milliseconds)
          this.sendAuthorityData({ type: 'latency-report', milliseconds })
        } else if (message.type === 'peer-joined' && typeof message.peerId === 'string') this.onPeerJoined(message.peerId, Number(message.team) || 0)
        else if (message.type === 'peer-left' && typeof message.peerId === 'string') this.onPeerLeft(message.peerId, typeof message.sessionId === 'string' ? message.sessionId : undefined)
        else if ((message.type === 'start' || message.type === 'snapshot' || message.type === 'snapshot-delta') && (message.state || message.delta)) this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        else if (message.type === 'battle-audio' && Array.isArray(message.events)) this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        // 26 項：權威伺服器的停戰提議／進度／取消／生效通知須放行，客戶端才收得到。
        else if ((message.type === 'ceasefire-proposal' || message.type === 'ceasefire-progress' || message.type === 'ceasefire-cancel' || message.type === 'ceasefire-started') && typeof message.proposalId === 'string') this.onPacket(message, 'authority')
        else if (message.type === 'match-recorded') this.onMatchStatus(message as typeof message & { ok: boolean; message: string; code?: string; roundId?: number })
        else if (message.type === 'action-accepted') this.onPacket(message, 'authority')
        else if (message.type === 'hello-accepted') this.onReady('authority')
      }
    })
  }

  async create(capacity: 2 | 4 | 6 | 8 = 2, shareCity = false, mode: V2LobbyMode = 'ffa') {
    return this.runSignalExclusive(async () => {
      this.resetPeerIceServers()
      rtcConfiguration()
      await this.openSignal('host', '', capacity, shareCity, '', mode)
    })
  }

  async join(code: string, shareCity = false, nickname = '', takeoverToken = '') {
    return this.runSignalExclusive(async () => {
      this.resetPeerIceServers()
      rtcConfiguration()
      await this.openSignal('guest', code, 2, shareCity, nickname, 'ffa', takeoverToken)
    })
  }

  private resetPeerIceServers() {
    this.turnRelayNotice = ''
  }

  async publicInvites(): Promise<V2PublicInvite[]> {
    const response = await fetch(workerApiUrl('invites'), { headers: { accept: 'application/json' }, cache: 'no-store' })
    if (!response.ok) throw new Error(`邀請清單讀取失敗（HTTP ${response.status}）`)
    const data = await response.json() as { invites?: V2PublicInvite[] }
    return Array.isArray(data.invites) ? data.invites.filter(invite => invite && /^[A-HJ-NP-Z2-9]{6}$/.test(invite.code) && Number.isFinite(invite.expiresAt) && invite.expiresAt > Date.now()) : []
  }

  // v1.813（A-22）：加入前洽談。訪客用一條獨立的訊號連線與房主對話，
  // 不佔席位、不建立 RTC 直連；接受邀請後才走既有的加入流程真正入房。
  async openPreJoinChat(code: string, nickname: string, authoritative = false): Promise<void> {
    this.closePreJoinChat()
    const roomCode = code.toUpperCase().trim()
    return new Promise((resolve, reject) => {
      let settled = false
      const url = authoritative ? this.authorityUrl() : signalUrl()
      const socket = new WebSocket(url)
      this.preJoinSocket = socket
      this.preJoinIntentionalClose = false
      const timeout = setTimeout(() => {
        if (settled) return
        settled = true
        this.preJoinCancel = null
        reject(new Error('洽談連線逾時'))
        socket.close()
      }, 8000)
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        this.preJoinCancel = null
        reject(error)
      }
      this.preJoinCancel = () => fail(new Error('洽談連線已取消'))
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'pre-join-chat', code: roomCode, nickname: nickname.slice(0, 16), clientId: this.clientId }))
      }
      socket.onerror = () => fail(new Error('無法連接訊號服務，請稍後再試'))
      socket.onclose = () => {
        if (this.preJoinIntentionalClose) return
        if (!settled) fail(new Error('洽談連線已中斷'))
        else this.onPreJoinChat({ kind: 'ended', message: '洽談連線已中斷。', reason: 'error' })
      }
      socket.onmessage = event => {
        if (this.preJoinSocket !== socket) return
        if (typeof event.data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'pre-join-chat-opened' && typeof message.visitorId === 'string') {
          this.preJoinVisitorId = message.visitorId
          this.onPreJoinChat({ kind: 'opened', visitorId: message.visitorId, code: String(message.code || roomCode) })
          if (!settled) { settled = true; clearTimeout(timeout); this.preJoinCancel = null; resolve() }
          return
        }
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
          this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : this.preJoinVisitorId ?? '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true })
          return
        }
        if (message.type === 'pre-join-chat-rate-limited') {
          const detail = { kind: 'rate-limited' as const, message: String(message.message || '訊息送得太快，請稍候再傳。'), retryAfterMs: Math.max(0, Number(message.retryAfterMs) || 0) }
          this.onPreJoinChat(detail)
          if (!settled) fail(new Error(`${detail.message}（約 ${Math.max(1, Math.ceil(detail.retryAfterMs / 1000))} 秒後可再試）`))
          return
        }
        if (message.type === 'pre-join-chat-ended') {
          this.onPreJoinChat({ kind: 'ended', message: String(message.message || '房主已結束洽談。'), reason: 'ended-by-host' })
          this.closePreJoinChat()
          return
        }
        if (message.type === 'room-ended') {
          this.onPreJoinChat({ kind: 'ended', message: String(message.message || '房間已結束，洽談已結束。'), reason: 'room-ended' })
          this.closePreJoinChat()
          return
        }
        if (message.type === 'error') {
          const error = new Error(String(message.message || '洽談連線錯誤'))
          if (!settled) fail(error)
          else { this.onPreJoinChat({ kind: 'ended', message: error.message, reason: 'error' }); this.closePreJoinChat() }
        }
      }
    })
  }

  sendPreJoinChat(text: string): boolean {
    const clean = text.trim().slice(0, 240)
    if (!clean || !this.preJoinSocket || this.preJoinSocket.readyState !== WebSocket.OPEN) return false
    const messageId = `${Date.now().toString(36)}-${crypto.randomUUID()}`
    this.preJoinSocket.send(JSON.stringify({ type: 'pre-join-chat', text: clean, messageId }))
    return true
  }

  reportPreJoinChat(visitorId: string, category: string): boolean {
    if (!/^v[1-9][0-9]*$/.test(visitorId)) return false
    const safeCategory = ['harassment', 'spam', 'other'].includes(category) ? category : 'other'
    const packet = { type: 'pre-join-chat-report', visitorId, category: safeCategory }
    if (this.role === 'host') return this.sendSignalControl(packet)
    if (!this.preJoinSocket || this.preJoinSocket.readyState !== WebSocket.OPEN) return false
    this.preJoinSocket.send(JSON.stringify(packet))
    return true
  }

  closePreJoinChat() {
    this.preJoinIntentionalClose = true
    this.preJoinCancel?.()
    this.preJoinCancel = null
    const socket = this.preJoinSocket
    this.preJoinSocket = null
    this.preJoinVisitorId = null
    if (socket) { socket.onclose = null; socket.close() }
  }

  /** 房主回覆洽談訪客：經既有的房間訊號連線轉送，不經過 RTC 直連。 */
  replyPreJoinChat(visitorId: string, nickname: string, text: string): boolean {
    const clean = text.trim().slice(0, 240)
    if (!clean || !/^v[1-9][0-9]*$/.test(visitorId)) return false
    const messageId = `${Date.now().toString(36)}-${crypto.randomUUID()}`
    return this.sendSignalControl({ type: 'pre-join-chat', visitorId, nickname: nickname.slice(0, 16), text: clean, messageId })
  }

  /** 房主主動結束洽談：訪客收到 ended 通知，連線由訊號端關閉。 */
  endPreJoinChat(visitorId: string, message = '房主已結束洽談。'): boolean {
    if (!/^v[1-9][0-9]*$/.test(visitorId)) return false
    return this.sendSignalControl({ type: 'pre-join-chat-end', visitorId, message: message.slice(0, 120) })
  }

  /** 房主請 Worker 為已離線席位簽發限時、單次使用的接手票券。 */
  createSeatTakeoverTicket(team: number): boolean {
    if (!Number.isInteger(team) || team < 1 || team >= this.capacity || this.authoritative || this.role !== 'host' || !this.roomLocked) return false
    return this.sendSignalControl({ type: 'create-seat-takeover', team })
  }

  /** Host confirms a P2P seat went offline so the Worker can close a stale signaling socket and start the original reconnect grace. */
  markSeatDisconnected(peerId: string, team: number, sessionId?: string): boolean {
    if (!/^p[1-7]$/.test(peerId) || Number(peerId.slice(1)) !== team || this.authoritative || this.role !== 'host' || !this.roomLocked) return false
    const expectedSessionId = sessionId || this.peerSessionIds.get(peerId)
    return this.sendSignalControl({ type: 'mark-seat-disconnected', peerId, team, ...(expectedSessionId ? { sessionId: expectedSessionId } : {}) })
  }

  private sendSignalControl(packet: unknown) {
    if (this.authoritative) return this.sendAuthorityData(packet)
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(packet))
    return true
  }
  publishInvite(nickname: string) { return this.sendSignalControl({ type: 'publish-invite', nickname: nickname.slice(0, 24) }) }
  unpublishInvite() { return this.sendSignalControl({ type: 'unpublish-invite' }) }
  recordPublicMatch(result: { map: string; players: string[]; winnerTeam: number | null; draw: boolean; durationSeconds: number; alliances: number[] }, roundId = 0) { return this.sendSignalControl({ type: 'record-match', result: { ...result, roundId } }) }
  announceHandoffPosition(roundId: number, tick: number, leaderEpoch: number, successorPeerId: string, hash: string) {
    if (this.role !== 'host' || this.authoritative || this.socket?.readyState !== WebSocket.OPEN) return false
    if (!Number.isSafeInteger(roundId) || roundId < 0 || !Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(leaderEpoch) || leaderEpoch < 0 || !/^p[1-7]$/.test(successorPeerId) || !/^[a-f0-9]{8,128}$/i.test(hash)) return false
    this.socket.send(JSON.stringify({ type: 'handoff-position', roundId, tick, leaderEpoch, successorPeerId, hash }))
    return true
  }
  confirmHandoffReady(roundId: number, tick: number, leaderEpoch: number, hash: string) {
    if (this.role !== 'guest' || this.socket?.readyState !== WebSocket.OPEN) return false
    if (!Number.isSafeInteger(roundId) || roundId < 0 || !Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(leaderEpoch) || leaderEpoch < 0 || !/^[a-f0-9]{8,128}$/i.test(hash)) return false
    this.socket.send(JSON.stringify({ type: 'handoff-ready', roundId, tick, leaderEpoch, hash }))
    return true
  }
  confirmHostPromotion(roundId: number, tick: number, leaderEpoch: number, hash: string) {
    if (this.authoritative || this.role !== 'host' || this.socket?.readyState !== WebSocket.OPEN) return false
    if (!Number.isSafeInteger(roundId) || roundId < 0 || !Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(leaderEpoch) || leaderEpoch <= 0 || !/^[a-f0-9]{8,128}$/i.test(hash)) return false
    this.socket.send(JSON.stringify({ type: 'host-promotion-ack', roundId, tick, leaderEpoch, hash }))
    return true
  }
  async publicMatches(): Promise<V2PublicMatch[]> {
    const response = await fetch(workerApiUrl('matches'), { headers: { accept: 'application/json' }, cache: 'no-store' })
    if (!response.ok) throw new Error(`南海風雲錄讀取失敗（HTTP ${response.status}）`)
    const data = await response.json() as { matches?: V2PublicMatch[] }
    return Array.isArray(data.matches) ? data.matches.filter(match => match && Number.isFinite(match.playedAt) && Array.isArray(match.players)).slice(0, 10) : []
  }

  kickPeer(peerId: string) {
    if (this.role !== 'host' || this.authoritative || this.roomLocked || this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify({ type: 'kick-peer', peerId }))
    return true
  }

  rejectPeer(peerId:string,message:string){
    if(this.role!=='host'||this.authoritative||!/^p[1-7]$/.test(peerId))return false
    const copy=message.slice(0,180),notified=this.send({type:'protocol-rejected',message:copy},peerId),signalled=this.socket?.readyState===WebSocket.OPEN
    if(signalled)this.socket!.send(JSON.stringify({type:'reject-peer',peerId,data:{message:copy}}))
    return notified||signalled
  }

  lockRoom() {
    if (this.role !== 'host' || this.authoritative) return
    this.roomLocked = true
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type: 'lock-room' }))
  }

  private openSignal(role: V2NetworkRole, code = '', capacity = 2, shareCity = false, nickname = '', mode: V2LobbyMode = 'ffa', takeoverToken = ''): Promise<void> {
    this.close()
    this.intentionalClose = false
    this.clientId = localStorage.getItem('nanhai-v2-client-id') || this.clientId || crypto.randomUUID()
    localStorage.setItem('nanhai-v2-client-id', this.clientId)
    this.role = role
    this.roomLocked = false
    this.publicMatch = false
    this.seatNickname = ''
    this.admittedPeerIds.clear()
    this.peerSessionIds.clear()
    this.disconnectedPeerSessions.clear()
    this.lastSignalError = ''
    this.code = code.toUpperCase().trim()
    this.capacity = capacity
    return new Promise((resolve, reject) => {
      let settled = false,roomEstablished=false
      const socketUrl = new URL(signalUrl())
      if (shareCity) socketUrl.searchParams.set('shareCity', '1')
      const socket = new WebSocket(socketUrl)
      this.socket = socket
      const timeout = setTimeout(() => {
        if (settled) return
        settled = true
        reject(new Error('訊號服務連線逾時'))
        socket.close()
      }, 8000)
      socket.onopen = () => {
        // Rejoin requests must use the same legacy-key migration as the
        // Authority transport. Older published clients stored this token
        // under nanhai-v2-seat-${code}; skipping the helper silently turns a
        // reconnect into a fresh join and can lose the original seat.
        const seatToken = role === 'guest' ? getStoredRoomSeatToken(this.code) || undefined : undefined
        const request = role === 'host' ? { type: 'create', capacity: this.capacity, mode, clientId: this.clientId } : { type: 'join', code: this.code, clientId: this.clientId, seatToken, ...(takeoverToken ? { takeoverToken } : {}), shareCity, nickname: nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) }
        socket.send(JSON.stringify(request))
        this.signalHeartbeat = setInterval(() => {
          if (this.socket === socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping', nonce: Date.now() }))
        }, 20_000)
      }
      socket.onerror = () => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        reject(new Error(import.meta.env.PROD
          ? `無法連接公開訊號服務；請檢查網路後重試。${FREE_DIRECT_P2P_LIMITATION}`
          : '無法連接本機訊號服務，請先啟動 npm run signal。'))
        socket.close()
      }
      socket.onclose = () => {
        if (this.intentionalClose) return
        if (!roomEstablished) {
          if (this.socket === socket) {
            if (this.signalHeartbeat) clearInterval(this.signalHeartbeat)
            this.signalHeartbeat = null
            this.socket = null
          }
          if (!settled) {
            settled = true
            clearTimeout(timeout)
            reject(new Error(this.lastSignalError || '訊號服務在建立房間前中斷，請檢查網路後重試。'))
          }
          return
        }
        if (this.socket === socket) {
          if (this.signalHeartbeat) clearInterval(this.signalHeartbeat)
          this.signalHeartbeat = null
        }
        const directPeerActive = [...this.peers.values()].some(peer => peer.connection.connectionState === 'connected' && peer.channel?.readyState === 'open')
        if (this.socket === socket) this.onSignalingDisconnect()
        if (this.lastSignalError) this.onStatus(this.lastSignalError)
        else if (directPeerActive) this.onStatus('訊號服務中斷；玩家直連仍可繼續')
        else {
          this.onStatus('訊號服務中斷')
          this.onDisconnect()
        }
      }
      socket.onmessage = event => {
        void this.handleSignal(event.data, () => {
          if (settled) return
          settled = true
          roomEstablished = true
          clearTimeout(timeout)
          resolve()
        }, error => {
          if (settled) return
          settled = true
          clearTimeout(timeout)
          this.lastSignalError = error.message
          reject(error)
          if (socket.readyState === WebSocket.OPEN) socket.close(4000, 'room join rejected')
        })
      }
    })
  }

  private async handleSignal(
    raw: unknown,
    connected: () => void,
    failed: (error: Error) => void
  ) {
    try {
      if (typeof raw !== 'string') return
      const message = JSON.parse(raw) as V2SignalMessage
      if (message.type === 'handoff-position-accepted' || message.type === 'handoff-ready-accepted') {
        const valid = Number.isSafeInteger(message.roundId) && Number(message.roundId) >= 0 && Number.isSafeInteger(message.tick) && Number(message.tick) >= 0 && Number.isSafeInteger(message.leaderEpoch) && Number(message.leaderEpoch) >= 0 && typeof message.hash === 'string' && /^[a-f0-9]{8,128}$/i.test(message.hash) && (message.type !== 'handoff-position-accepted' || typeof message.successorPeerId === 'string' && /^p[1-7]$/.test(message.successorPeerId)) && (message.type !== 'handoff-ready-accepted' || typeof message.peerId === 'string' && /^p[1-7]$/.test(message.peerId))
        if (!valid) return
        this.onHandoffAck({ type: message.type, roundId: Number(message.roundId), tick: Number(message.tick), leaderEpoch: Number(message.leaderEpoch), hash: message.hash!, ...(message.type === 'handoff-position-accepted' ? { successorPeerId: message.successorPeerId } : { peerId: message.peerId }) })
        return
      }
      if ((message as V2SignalMessage & { type: string }).type === 'invite-status') { this.onInviteStatus(message as V2SignalMessage & { ok: boolean; published?: boolean; expiresAt?: number; message: string }); return }
      if ((message as V2SignalMessage & { type: string }).type === 'match-recorded') { this.onMatchStatus(message as V2SignalMessage & { ok: boolean; message: string }); return }
      if (message.type === 'seat-takeover-ticket') { this.onSeatTakeoverTicket({ ok: message.ok === true, ...(Number.isInteger(message.team) ? { team: Number(message.team) } : {}), ...(typeof message.ticket === 'string' ? { ticket: message.ticket } : {}), ...(Number.isFinite(message.expiresAt) ? { expiresAt: Number(message.expiresAt) } : {}), ...(Number.isFinite(message.retryAfterMs) ? { retryAfterMs: Math.max(0, Number(message.retryAfterMs)) } : {}), message: String(message.message || (message.ok ? '已簽發一次性接手機會。' : '無法建立接手連結。')) }); return }
      if (message.type === 'seat-disconnected-accepted') { this.onSeatDisconnectStatus({ ok: message.ok === true, ...(Number.isInteger(message.team) ? { team: Number(message.team) } : {}), ...(typeof message.peerId === 'string' ? { peerId: message.peerId } : {}), ...(typeof message.sessionId === 'string' ? { sessionId: message.sessionId } : {}), message: String(message.message || (message.ok ? '已記錄玩家離線。' : '離線回報已拒絕。')) }); return }
      if (message.type === 'pre-join-chat-report-received') { this.onPreJoinChat({ kind: 'report-received', visitorId: String(message.visitorId || ''), message: String(message.message || '檢舉已送達訊號服務。') }); return }
      if (message.type === 'pre-join-chat-rate-limited') { this.onPreJoinChat({ kind: 'rate-limited', message: String(message.message || '訊息送得太快，請稍候再傳。'), retryAfterMs: Math.max(0, Number(message.retryAfterMs) || 0) }); return }
      // v1.813（A-22）：房主端收到洽談訪客的訊號（訪客訊息、訪客進來／離開）。
      if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
        this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: message.text.slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: false })
        return
      }
      if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') {
        this.onPreJoinChat({ kind: 'visitor-started', code: String(message.code || ''), visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) })
        return
      }
      if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') {
        this.onPreJoinChat({ kind: 'visitor-left', code: String(message.code || ''), visitorId: message.visitorId })
        return
      }
      if (message.type === 'created' || message.type === 'joined') {
        this.code = message.code || this.code
        this.capacity = message.capacity || this.capacity
        if (this.role === 'guest') {
          this.publicMatch = message.publicMatch === true
          this.seatNickname = String(message.nickname || '').slice(0, 16)
          const match = /^p([1-7])$/.exec(message.peerId || '')
          if (!match) throw new Error('訊號服務回傳了無效席位')
          if (typeof message.seatToken !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(message.seatToken)) throw new Error('訊號服務沒有提供有效的房間席位憑證')
          storeRoomSeatToken(this.code, message.seatToken)
          this.team = Number(match[1])
          this.leaderEpoch = Number.isSafeInteger(message.leaderEpoch) && Number(message.leaderEpoch) >= 0 ? Number(message.leaderEpoch) : 0
          this.leaderPeerId = typeof message.leaderPeerId === 'string' && /^p[0-7]$/.test(message.leaderPeerId) ? message.leaderPeerId : 'p0'
        }
        this.onStatus(this.role === 'host' ? '房間已建立，等待玩家加入' : '已加入房間，正在建立直連')
        connected()
      } else if (message.type === 'host-promoted' && this.role === 'host') {
        // The Worker keeps the promotion pending until this ACK arrives. A
        // repeated promotion packet means the prior ACK or packet was lost;
        // acknowledge it without restoring the checkpoint or rebuilding peers
        // a second time.
        if (typeof message.peerId === 'string' && message.peerId === this.leaderPeerId && Number(message.team) === this.team && Number.isSafeInteger(message.leaderEpoch) && Number(message.leaderEpoch) === this.leaderEpoch && Number.isSafeInteger(message.roundId) && Number(message.roundId) >= 0 && Number.isSafeInteger(message.tick) && Number(message.tick) >= 0 && typeof message.handoffEvidence?.readyHash === 'string') this.confirmHostPromotion(Number(message.roundId), Number(message.tick), Number(message.leaderEpoch), message.handoffEvidence.readyHash)
      } else if (message.type === 'host-promoted' && this.role === 'guest') {
        if (typeof message.peerId !== 'string' || !/^p[1-7]$/.test(message.peerId) || !Number.isInteger(message.team) || Number(message.team) !== this.team || Number(message.team) !== Number(message.peerId.slice(1)) || !Number.isSafeInteger(message.leaderEpoch) || Number(message.leaderEpoch) !== this.leaderEpoch + 1 || !Number.isSafeInteger(message.roundId) || Number(message.roundId) < 0 || !Number.isSafeInteger(message.tick) || Number(message.tick) < 0 || !Array.isArray(message.guests)) {
          const reason = '房主接手訊息格式錯誤；房間已安全中止，請重新建立連線。'
          this.onStatus(reason)
          this.emitConnectionState('room-ended', reason)
          this.close()
          return
        }
        if (message.guests.length > 7 || message.guests.some((peerId: unknown) => typeof peerId !== 'string' || !/^p[1-7]$/.test(peerId) || peerId === message.peerId) || new Set(message.guests).size !== message.guests.length) {
          const reason = '房主接手名單格式錯誤；房間已安全中止，請重新建立連線。'
          this.onStatus(reason)
          this.emitConnectionState('room-ended', reason)
          // Signaling has already promoted this socket. Closing it makes the
          // server end the room instead of leaving client and server in roles
          // that disagree about who owns the simulation.
          this.close()
          return
        }
        const publicMatchEnded = message.publicMatchEnded === true
        if (publicMatchEnded) this.publicMatch = false
        const guestIds = message.guests as string[]
        const rawEvidence = message.handoffEvidence && typeof message.handoffEvidence === 'object' ? message.handoffEvidence as Record<string, unknown> : null
        const evidence = rawEvidence && Number.isSafeInteger(rawEvidence.positionTick) && Number.isSafeInteger(rawEvidence.readyTick) && typeof rawEvidence.positionHash === 'string' && /^[a-f0-9]{8,128}$/i.test(rawEvidence.positionHash) && typeof rawEvidence.readyHash === 'string' && /^[a-f0-9]{8,128}$/i.test(rawEvidence.readyHash) && Number.isFinite(rawEvidence.positionAgeMs) && Number.isFinite(rawEvidence.readyAgeMs) && Number.isFinite(rawEvidence.readyAfterPositionMs)
          ? { positionTick: Number(rawEvidence.positionTick), readyTick: Number(rawEvidence.readyTick), positionHash: rawEvidence.positionHash, readyHash: rawEvidence.readyHash, positionAgeMs: Number(rawEvidence.positionAgeMs), readyAgeMs: Number(rawEvidence.readyAgeMs), readyAfterPositionMs: Number(rawEvidence.readyAfterPositionMs) }
          : undefined
        if (!evidence || evidence.readyTick !== Number(message.tick) || evidence.positionHash !== evidence.readyHash) {
          const reason = '房主接手缺少一致的 checkpoint 確認資料；房間已安全中止，請重新建立連線。'
          this.onStatus(reason)
          this.emitConnectionState('room-ended', reason)
          this.close()
          return
        }
        this.role = 'host'
        this.team = Number(message.team)
        this.leaderEpoch = Number(message.leaderEpoch)
        this.leaderPeerId = message.peerId
        this.roomLocked = true
        // Guests keep only the old host connection, keyed as p0. The signal
        // packet's peerId names the promoted guest, so it cannot identify that
        // old connection. Clear all former topology peers before offering the
        // admitted guests from the new host role.
        for (const peerId of [...this.peers.keys()]) this.closePeer(peerId)
        let restored = false
        try { restored = await this.onHostPromoted({ peerId: message.peerId, team: Number(message.team), leaderEpoch: Number(message.leaderEpoch), roundId: Number(message.roundId), tick: Number(message.tick), guests: guestIds, publicMatchEnded, evidence }) } catch (error) {
          this.onStatus('接手 checkpoint 還原時發生錯誤：' + String(error))
        }
        if (!restored) {
          this.onStatus('接手 checkpoint 無法安全還原；房間已結束，請重新建立連線。')
          this.close()
          return
        }
        this.confirmHostPromotion(Number(message.roundId), Number(message.tick), Number(message.leaderEpoch), evidence.readyHash)
        for (const peerId of guestIds) {
          this.admittedPeerIds.add(peerId)
          void this.createOffer(peerId).catch(error => this.onStatus('接手後重新連線失敗：' + String(error)))
        }
        this.onStatus(publicMatchEnded ? '房主已離線；已接手房間並重建玩家連線。本局公開戰績確認已取消。' : '房主已離線；已接手房間並重建玩家連線。')
      } else if (message.type === 'host-changed' && this.role === 'guest' && Number.isSafeInteger(message.leaderEpoch) && Number(message.leaderEpoch) > this.leaderEpoch && typeof message.peerId === 'string' && /^p[1-7]$/.test(message.peerId) && Number(message.peerId.slice(1)) !== this.team) {
        const publicMatchEnded = message.publicMatchEnded === true
        if (publicMatchEnded) this.publicMatch = false
        this.leaderEpoch = Number(message.leaderEpoch)
        this.leaderPeerId = message.peerId
        // WebSocket messages from the signaling service and the promoted
        // host's offer arrive on different connections. A delayed host-changed
        // event must preserve the peer named by the new leader and clear any
        // former host peer, including after earlier handoffs where it is not p0.
        for (const peerId of [...this.peers.keys()]) if (peerId !== message.peerId) this.closePeer(peerId)
        const nextHost = this.peers.get(message.peerId)
        this.onStatus(publicMatchEnded ? '原房主離線，公開戰績確認已取消；' + (nextHost?.channel?.readyState === 'open' ? '已連上接手的新房主。' : '新房主正在接手並重建連線。') : (nextHost?.channel?.readyState === 'open' ? '已連上接手的新房主。' : '原房主已離線；新房主正在接手並重建連線。'))
      } else if (message.type === 'peer-joined' && this.role === 'host' && message.peerId) {
        if (this.roomLocked && !this.admittedPeerIds.has(message.peerId)) {
          this.signal('reject-peer', message.peerId, { message: '戰局已開始，無法加入此房間。' })
          return
        }
        this.admittedPeerIds.add(message.peerId)
        if (typeof message.sessionId === 'string') {
          const previousSessionId = this.peerSessionIds.get(message.peerId)
          if (previousSessionId && previousSessionId !== message.sessionId) this.closePeer(message.peerId)
          this.peerSessionIds.set(message.peerId, message.sessionId)
          this.disconnectedPeerSessions.delete(message.peerId)
        }
        const team = Number.isInteger(message.team) ? message.team! : Number(message.peerId.slice(1))
        this.onPeerJoined(message.peerId, team, message.takeover === true, typeof message.nickname === 'string' ? message.nickname.slice(0, 16) : undefined)
        void this.createOffer(message.peerId).catch(error => this.onStatus('建立 peer 連線失敗：' + String(error)))
      } else if (message.type === 'peer-joining' && this.role === 'host') {
        this.onPeerJoinNotice('有人正在嘗試加入房間。')
      } else if (message.type === 'peer-join-failed' && this.role === 'host' && typeof message.message === 'string') {
        this.onPeerJoinNotice(`有人加入未成功：${message.message}`)
      } else if (message.type === 'offer' && this.role === 'guest' && message.data && message.peerId) {
        await this.receiveOffer(message.peerId, message.data as RTCSessionDescriptionInit)
      } else if (message.type === 'answer' && this.role === 'host' && message.data && message.peerId) {
        const peer = this.peers.get(message.peerId)
        if (!peer) return
        await peer.connection.setRemoteDescription(message.data as RTCSessionDescriptionInit)
        await this.flushCandidates(message.peerId)
      } else if (message.type === 'candidate' && message.data && message.peerId) {
        const peer = this.peers.get(message.peerId)
        if (!peer) return
        const candidate = message.data as RTCIceCandidateInit
        if (peer.connection.remoteDescription) await peer.connection.addIceCandidate(candidate)
        else peer.candidates.push(candidate)
      } else if (message.type === 'restart-request' && this.role === 'host' && message.peerId) {
        const peer=this.peers.get(message.peerId)
        if(peer)void this.restartPeer(message.peerId,peer)
      } else if (message.type === 'peer-left' && message.peerId) {
        const eventSessionId = typeof message.sessionId === 'string' ? message.sessionId : undefined
        const currentSessionId = this.peerSessionIds.get(message.peerId)
        // A previous guest socket can finish closing after the same seat has
        // already rejoined. Do not let its delayed signal probe or evict the
        // new WebRTC connection.
        if (eventSessionId && currentSessionId && eventSessionId !== currentSessionId) return
        const peer = this.peers.get(message.peerId)
        if (peer?.connection.connectionState === 'connected' && peer.channel?.readyState === 'open') {
          const pending = this.peerLeaveProbes.get(message.peerId)
          if (pending) clearTimeout(pending.timer)
          const nonce = `${Date.now()}-${Math.random()}`
          const timer = setTimeout(() => {
            this.peerLeaveProbes.delete(message.peerId!)
            const current = this.peers.get(message.peerId!)
            if (current !== peer || current.channel?.readyState !== 'open') return
            this.closePeer(message.peerId!)
            if (!this.intentionalClose) {
              const disconnectedSessionId = eventSessionId || peer.sessionId || currentSessionId
              this.notifyPeerLeft(message.peerId!, disconnectedSessionId)
            }
          }, 3_000)
          this.peerLeaveProbes.set(message.peerId, { nonce, timer })
          peer.channel.send(JSON.stringify({ type: 'peer-presence-probe', nonce }))
          return
        }
        this.closePeer(message.peerId)
        const disconnectedSessionId = eventSessionId || peer?.sessionId || currentSessionId
        this.notifyPeerLeft(message.peerId, disconnectedSessionId)
      } else if (message.type === 'room-ended') {
        // 23 項：房主離開／房間逾時，訪客收到明確的「房間已結束」，
        // 不可再重連；與短暫中斷、重連逾時區分顯示。
        this.lastSignalError = message.message || '房主已離開，房間已結束'
        this.onStatus(this.lastSignalError)
        this.emitConnectionState('room-ended', this.lastSignalError)
      } else if (message.type === 'error') {
        const error = new Error(message.message || '連線錯誤')
        this.lastSignalError = error.message
        this.onStatus(error.message)
        const kind = classifyRoomError(error.message, message.code)
        if (kind === 'room-ended' || kind === 'duplicate') this.emitConnectionState(kind, error.message)
        failed(error)
      }
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error))
      this.onStatus('連線處理失敗：' + failure.message)
      failed(failure)
    }
  }

  private signal(type: 'offer' | 'answer' | 'candidate' | 'restart-request' | 'reject-peer', peerId: string, data: RTCSessionDescriptionInit | RTCIceCandidateInit | Record<string, unknown>) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type, peerId, data }))
  }

  private ensurePeer(peerId: string): Peer {
    const existing = this.peers.get(peerId)
    if (existing) return existing
    const baseConfiguration = rtcConfiguration()
    const connection = new RTCPeerConnection(baseConfiguration)
    const peer: Peer = { connection, channel: null, candidates: [], closing: false, restartAttempts: 0, restartTimer: null, restartPreparing: false, sessionId: this.peerSessionIds.get(peerId) }
    this.peers.set(peerId, peer)
    connection.onicecandidate = event => {
      if (event.candidate) this.signal('candidate', peerId, event.candidate.toJSON())
    }
    connection.onconnectionstatechange = () => {
      const state = connection.connectionState
      const pending = this.peerDisconnectTimers.get(peerId)
      if (state === 'connected') {
        if (pending) clearTimeout(pending)
        this.peerDisconnectTimers.delete(peerId)
        const recoveredAfterInterruption=Boolean(pending)||peer.restartAttempts>0||Boolean(peer.restartTimer)
        this.markPeerRecovered(peer)
        if(recoveredAfterInterruption)this.onStatus(`玩家 ${peerId} 已恢復 RTC 直連；原席位維持不變。`)
        return
      }
      if (!peer.closing && state === 'disconnected') {
        if (!pending) {
          this.onStatus(`玩家 ${peerId} 連線暫時中斷；正在保留原席位並觀察恢復狀況，確認離線後才會進入真人重連與 AI 接手流程。`)
          const timer = setTimeout(() => {
            this.peerDisconnectTimers.delete(peerId)
            if (this.peers.get(peerId) !== peer || connection.connectionState !== 'disconnected') return
            void this.restartPeer(peerId,peer)
          }, PEER_DISCONNECT_GRACE_MS)
          this.peerDisconnectTimers.set(peerId, timer)
        }
        return
      }
      if (!peer.closing && (state === 'failed' || state === 'closed')) {
        if(state==='failed'){
          void this.restartPeer(peerId,peer)
          return
        }
        if (pending) clearTimeout(pending)
        this.peerDisconnectTimers.delete(peerId)
        this.closePeer(peerId)
        if (!this.intentionalClose) {
          this.notifyPeerLeft(peerId, peer.sessionId)
          this.onDisconnect(peerId)
        }
        this.onStatus(`玩家 ${peerId} 已關閉 RTC 連線`)
      }
    }
    connection.oniceconnectionstatechange=()=>{
      if(connection.iceConnectionState==='connected'||connection.iceConnectionState==='completed'){
        this.markPeerRecovered(peer)
      }
    }
    connection.ondatachannel = event => this.attachChannel(peerId, event.channel)
    return peer
  }

  private attachChannel(peerId: string, channel: RTCDataChannel) {
    const peer = this.peers.get(peerId)
    if (!peer) { channel.close(); return }
    peer.channel = channel
    channel.binaryType = 'arraybuffer'
    channel.onopen = () => {
      this.markPeerRecovered(peer)
      this.onStatus('玩家 ' + peerId + ' 已透過 RTCDataChannel 連線')
      if (!this.latencyInterval) this.latencyInterval = setInterval(() => this.send({ type: 'latency-ping', sentAt: performance.now() }), 2000)
      this.onReady(peerId)
    }
    channel.onclose = () => {
      if (peer.channel!==channel||peer.closing||this.intentionalClose) return
      // A DataChannel may close while its RTCPeerConnection is still
      // recoverable. Treat that as a transport failure and negotiate a fresh
      // channel; notifying the host immediately would start the AI takeover
      // grace even though the signaling/ICE restart path can still recover.
      if (peer.connection.connectionState !== 'closed') {
        void this.restartPeer(peerId, peer)
        return
      }
      this.closePeer(peerId)
      this.notifyPeerLeft(peerId, peer.sessionId)
      this.onDisconnect(peerId)
    }
    channel.onmessage = event => {
      if (typeof event.data !== 'string' || event.data.length > 256_000) return
      try {
        let packet = JSON.parse(event.data)
        if (packet?.type === 'transport-fragment') {
          let assembler = this.peerPacketAssemblers.get(peerId)
          if (!assembler) { assembler = new TransportPacketAssembler(); this.peerPacketAssemblers.set(peerId, assembler) }
          const encoded = this.acceptTransportFragment(assembler, peerId, packet)
          if (encoded === null) return
          const decoded=decodeAssembledTransportPacket(encoded,String(packet.id))
          if(!decoded.ok){this.onTransportPacketFailure(peerId,[decoded.failure]);return}
          packet=decoded.packet
        }
        if (packet?.type === 'peer-presence-probe' && typeof packet.nonce === 'string') {
          this.send({ type: 'peer-presence-pong', nonce: packet.nonce }, peerId)
          return
        }
        if (packet?.type === 'peer-presence-pong' && typeof packet.nonce === 'string') {
          const pending = this.peerLeaveProbes.get(peerId)
          if (pending && pending.nonce === packet.nonce) {
            clearTimeout(pending.timer)
            this.peerLeaveProbes.delete(peerId)
            this.onStatus(`訊號服務回報 ${peerId} 離線；RTC 玩家直連仍在運作`)
          }
          return
        }
        if (packet?.type === 'latency-ping' && Number.isFinite(packet.sentAt)) { this.send({ type: 'latency-pong', sentAt: packet.sentAt }, peerId); return }
        if (packet?.type === 'latency-pong' && Number.isFinite(packet.sentAt)) { this.onLatency(peerId, Math.max(0, performance.now() - packet.sentAt)); return }
        this.onPacket(packet, peerId)
      } catch { /* discard malformed packets */ }
    }
  }

  private async createOffer(peerId: string) {
    const peer = this.ensurePeer(peerId)
    this.attachChannel(peerId, peer.connection.createDataChannel('game-' + peerId, { ordered: true }))
    const offer = await peer.connection.createOffer()
    await peer.connection.setLocalDescription(offer)
    this.signal('offer', peerId, offer)
  }

  private async restartPeer(peerId:string,peer:Peer){
    if(peer.closing||peer.restartTimer||peer.restartPreparing||this.peers.get(peerId)!==peer)return
    if(peer.restartAttempts>=PEER_RESTART_MAX_ATTEMPTS){
      this.closePeer(peerId)
      if(!this.intentionalClose){
        this.notifyPeerLeft(peerId,peer.sessionId);this.onDisconnect(peerId)
        this.turnRelayNotice=FREE_DIRECT_P2P_LIMITATION
        const relayHint=this.turnRelayNotice||FREE_DIRECT_P2P_LIMITATION
        const timeoutMessage=`與玩家 ${peerId} 的免費 WebRTC 直連重試已用完。${relayHint}目前無法確認原房間的席位接手狀態；仍可重新連線重試。`
        this.onStatus(timeoutMessage)
        // The main-menu status node is hidden during a live match. Carry the
        // same relay diagnosis through the visible connection gate as well.
        this.emitConnectionState('timed-out', timeoutMessage, peerId)
      }
      return
    }
    const wasDisconnected=peer.connection.connectionState!=='connected'
    peer.restartPreparing = true
    try {
      if (peer.closing || this.peers.get(peerId) !== peer || (wasDisconnected && peer.connection.connectionState === 'connected')) return
      peer.connection.setConfiguration(rtcConfiguration())
    } catch (error) {
      this.onStatus(`STUN 直連設定失敗：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      peer.restartPreparing = false
    }
    if (peer.closing || this.peers.get(peerId) !== peer) return
    peer.restartAttempts++
    const retryDelay=PEER_RESTART_BACKOFF_MS[Math.min(peer.restartAttempts-1,PEER_RESTART_BACKOFF_MS.length-1)]
    peer.restartTimer=setTimeout(()=>{peer.restartTimer=null;if(this.peers.get(peerId)===peer&&peer.connection.connectionState!=='connected')void this.restartPeer(peerId,peer)},retryDelay)
    try{
      if(this.role==='guest'){
        this.signal('restart-request',peerId,{})
        this.onStatus(`玩家 ${peerId} 網路短暫中斷；已通知房主嘗試恢復直連（第 ${peer.restartAttempts}/${PEER_RESTART_MAX_ATTEMPTS} 次）`)
        return
      }
      const oldChannel=peer.channel
      const replacementChannel=peer.connection.createDataChannel('game-'+peerId,{ordered:true})
      this.attachChannel(peerId,replacementChannel)
      if(oldChannel&&oldChannel!==replacementChannel&&oldChannel.readyState!=='closed')oldChannel.close()
      const offer=await peer.connection.createOffer({iceRestart:true})
      await peer.connection.setLocalDescription(offer)
      this.signal('offer',peerId,offer)
      this.onStatus(`玩家 ${peerId} 正在嘗試恢復 WebRTC 直連（第 ${peer.restartAttempts}/${PEER_RESTART_MAX_ATTEMPTS} 次）`)
    }catch(error){
      if(peer.restartTimer)clearTimeout(peer.restartTimer)
      peer.restartTimer=null
      this.onStatus(`WebRTC 直連恢復協商失敗：${String(error)}`)
      peer.restartTimer=setTimeout(()=>{peer.restartTimer=null;void this.restartPeer(peerId,peer)},retryDelay)
    }
  }

  private async receiveOffer(peerId: string, offer: RTCSessionDescriptionInit) {
    const peer = this.ensurePeer(peerId)
    const currentIceUfrag=peer.connection.remoteDescription?.sdp?.match(/^a=ice-ufrag:([^\r\n]+)/m)?.[1]
    const nextIceUfrag=offer.sdp?.match(/^a=ice-ufrag:([^\r\n]+)/m)?.[1]
    if(currentIceUfrag&&nextIceUfrag&&currentIceUfrag!==nextIceUfrag){
      try{
        peer.connection.setConfiguration(rtcConfiguration())
      }catch(error){this.onStatus(`STUN 直連設定失敗：${error instanceof Error?error.message:String(error)}`)}
    }
    await peer.connection.setRemoteDescription(offer)
    await this.flushCandidates(peerId)
    const answer = await peer.connection.createAnswer()
    await peer.connection.setLocalDescription(answer)
    this.signal('answer', peerId, answer)
  }

  private markPeerRecovered(peer:Peer){
    peer.restartAttempts=0
    if(peer.restartTimer)clearTimeout(peer.restartTimer)
    peer.restartTimer=null
  }

  private async flushCandidates(peerId: string) {
    const peer = this.peers.get(peerId)
    if (!peer?.connection.remoteDescription) return
    for (const candidate of peer.candidates.splice(0)) await peer.connection.addIceCandidate(candidate)
  }

  send(packet: unknown, peerId?: string) {
    let encoded: string | undefined
    try { encoded = JSON.stringify(packet) } catch { return false }
    if (typeof encoded !== 'string') return false
    if (encoded.length > 1_300_000) {
      const now = Date.now()
      if (now - this.oversizedPacketNoticeAt > 5000) {
        this.oversizedPacketNoticeAt = now
        this.onStatus('多人同步資料超過傳輸上限，尚未送達；此戰局可能無法同步，請改用較小規模戰場。')
      }
      return false
    }
    if (this.authoritative) {
      return this.sendAuthorityData(packet, encoded)
    }
    const messages = encodeSerializedTransportPacket(encoded)
    if (!messages) return false
    const recipients = peerId ? [[peerId, this.peers.get(peerId)] as const] : [...this.peers.entries()]
    let sent = false
    for (const [, peer] of recipients) {
      const channel = peer?.channel
      if (!channel || channel.readyState !== 'open' || channel.bufferedAmount > 5_000_000) continue
      try {
        const encoder = new TextEncoder()
        const encodedBytes = messages.reduce((total, message) => total + encoder.encode(message).byteLength, 0)
        if (channel.bufferedAmount + encodedBytes > 5_000_000) continue
        for (const message of messages) {
          if (channel.readyState !== 'open') break
          channel.send(message)
        }
        if (channel.readyState === 'open') sent = true
      } catch { /* A partial transport packet expires at the receiver; keep other recipients' results. */ }
    }
    return sent
  }

  private closePeer(peerId: string) {
    const timer = this.peerDisconnectTimers.get(peerId)
    if (timer) clearTimeout(timer)
    this.peerDisconnectTimers.delete(peerId)
    const probe = this.peerLeaveProbes.get(peerId)
    if (probe) clearTimeout(probe.timer)
    this.peerLeaveProbes.delete(peerId)
    const peer = this.peers.get(peerId)
    if (!peer) return
    this.peerPacketAssemblers.get(peerId)?.clear()
    this.peerPacketAssemblers.delete(peerId)
    if(peer.restartTimer)clearTimeout(peer.restartTimer)
    peer.restartTimer=null
    this.peers.delete(peerId)
    peer.closing = true
    peer.channel?.close()
    peer.connection.close()
  }

  private notifyPeerLeft(peerId: string, sessionId?: string) {
    if (sessionId) {
      const currentSessionId = this.peerSessionIds.get(peerId)
      if (currentSessionId && currentSessionId !== sessionId) return
      if (this.disconnectedPeerSessions.get(peerId) === sessionId) return
      this.disconnectedPeerSessions.set(peerId, sessionId)
    }
    this.onPeerLeft(peerId, sessionId)
  }

  close() {
    this.intentionalClose = true
    if (this.transportAssemblySweep) clearInterval(this.transportAssemblySweep)
    this.transportAssemblySweep = null
    this.closePreJoinChat()
    for (const timer of this.peerDisconnectTimers.values()) clearTimeout(timer)
    this.peerDisconnectTimers.clear()
    for (const probe of this.peerLeaveProbes.values()) clearTimeout(probe.timer)
    this.peerLeaveProbes.clear()
    this.peerSessionIds.clear()
    this.disconnectedPeerSessions.clear()
    if (this.signalHeartbeat) clearInterval(this.signalHeartbeat)
    this.signalHeartbeat = null
    if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
    this.authorityHeartbeat = null
    if (this.latencyInterval) clearInterval(this.latencyInterval)
    this.latencyInterval = null
    for (const peerId of this.peers.keys()) this.closePeer(peerId)
    this.authorityChannel?.close()
    this.authorityChannel = null
    this.authorityPacketAssembler.clear()
    this.authorityPeerConnection?.close()
    this.authorityPeerConnection = null
    const socket = this.socket
    if (this.role === 'host' && !this.authoritative && socket?.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ type: 'end-room' })) } catch {}
    }
    this.socket = null
    if (socket) { socket.onclose = null; socket.close() }
    this.role = null
    this.code = ''
    this.team = 0
    this.capacity = 2
    this.leaderEpoch = 0
    this.leaderPeerId = 'p0'
    this.authoritative = false
    this.authoritySocketTransport = false
    this.authorityConnected = 0
  }
}
