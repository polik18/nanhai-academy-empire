import { classifyRoomError, RECONNECT_STATE_COPY, type ReconnectState } from './reconnect'
export type V2NetworkRole = 'host' | 'guest'
export type V2SignalType = 'created' | 'joined' | 'peer-joined' | 'peer-left' | 'offer' | 'answer' | 'candidate' | 'restart-request' | 'lock-room' | 'reject-peer' | 'ping' | 'pong' | 'error' | 'invite-status' | 'match-recorded' | 'room-ended' | 'pre-join-chat' | 'pre-join-chat-started' | 'pre-join-chat-left' | 'pre-join-chat-ended' | 'pre-join-chat-opened'
// 23 項：斷線狀態回呼。transient 為短暫中斷（仍可重連）、timed-out 為重連逾時
//（空席已由 AI 接手）、room-ended 為房間已結束（不可重連）、duplicate 為重複加入。
export type V2ConnectionState = { kind: ReconnectState; peerId?: string; message: string; retryable: boolean }
export type V2SignalMessage = { type: V2SignalType; code?: string; data?: RTCSessionDescriptionInit | RTCIceCandidateInit; message?: string; peerId?: string; team?: number; capacity?: number; nonce?: number; text?: string; nickname?: string; visitorId?: string; messageId?: string }
export type V2LobbyPlayer = { team: number; connected: boolean; ready: boolean; faction: string; nickname?: string; latency?: number | null; /** v1.813（A-22）：入房後仍在洽談、尚未接受應戰。 */ inConversation?: boolean }
export type V2LobbyMode = 'ffa' | '2v2' | '3v3' | '4v4'
// v1.813（A-22）：加入前洽談的客戶端事件。opened／message（fromHost）是訪客端
// 收到的；visitor-started／visitor-left 是房主端收到的；ended 是任一端被對方
// 或房間狀態結束洽談時收到的。
export type PreJoinChatEvent =
  | { kind: 'opened'; visitorId: string; code: string }
  | { kind: 'message'; visitorId: string; nickname: string; text: string; messageId: string; fromHost: boolean }
  | { kind: 'visitor-started'; visitorId: string; nickname: string }
  | { kind: 'visitor-left'; visitorId: string }
  | { kind: 'ended'; visitorId?: string; message: string; reason: 'ended-by-host' | 'room-ended' | 'error' }
export type V2PublicInvite = { code: string; nickname: string; capacity: number; players: number; available: number; createdAt: number; expiresAt: number }
export type V2PublicMatch = { playedAt: number; map: string; players: { name: string; city: { country: string; city: string } | null }[]; winner: string | null; defeated: string[]; draw: boolean; durationSeconds: number | null }
const PEER_DISCONNECT_GRACE_MS = 20_000

type Peer = { connection: RTCPeerConnection; channel: RTCDataChannel | null; candidates: RTCIceCandidateInit[]; closing: boolean; restartAttempts: number; restartTimer: ReturnType<typeof setTimeout> | null }

export function resolveRtcConfiguration(rawServers: string, policy = 'all'): RTCConfiguration {
  let configured: unknown
  try { configured = JSON.parse(rawServers) } catch {
    throw new Error('ICE 伺服器設定格式錯誤；VITE_ICE_SERVERS 必須是 JSON 陣列')
  }
  if (!Array.isArray(configured)) throw new Error('ICE 伺服器設定格式錯誤；VITE_ICE_SERVERS 必須是 JSON 陣列')
  const servers = configured as RTCIceServer[]
  for (const [index, server] of servers.entries()) {
    const urls = typeof server?.urls === 'string' ? [server.urls] : server?.urls
    if (!Array.isArray(urls) || urls.length === 0 || urls.some(url => typeof url !== 'string' || !/^(stun|stuns|turn|turns):/i.test(url))) {
      throw new Error(`ICE 伺服器設定無效：第 ${index + 1} 項缺少有效的 STUN/TURN URL`)
    }
    if (urls.some(url => /^turns?:/i.test(url)) && (typeof server.username !== 'string' || !server.username || typeof server.credential !== 'string' || !server.credential)) {
      throw new Error(`ICE 伺服器設定無效：第 ${index + 1} 項 TURN 需要 username 與 credential`)
    }
  }
  const hasTurn = servers.some(server => (typeof server.urls === 'string' ? [server.urls] : server.urls).some(url => /^turns?:/i.test(url)))
  if (policy !== 'all' && policy !== 'relay') throw new Error('ICE 傳輸模式無效；VITE_ICE_TRANSPORT_POLICY 僅接受 all 或 relay')
  if (policy === 'relay' && !hasTurn) throw new Error('目前設定為 TURN 中繼測試，但沒有設定 TURN 伺服器；請設定 VITE_ICE_SERVERS')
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
    iceTransportPolicy: policy
  }
}

function rtcConfiguration(): RTCConfiguration {
  return resolveRtcConfiguration(import.meta.env.VITE_ICE_SERVERS || '[]', import.meta.env.VITE_ICE_TRANSPORT_POLICY || 'all')
}

function signalUrl() {
  const configured = import.meta.env.VITE_SIGNAL_URL
  if (configured) return configured
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return proto + '//' + location.hostname + ':8787'
}

function workerApiUrl(path: 'invites' | 'matches' | 'turn-credentials') { return signalUrl().replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/$/, '') + '/' + path }

export class V2Multiplayer {
  role: V2NetworkRole | null = null
  code = ''
  team = 0
  capacity = 2
  onStatus: (message: string) => void = () => {}
  onPeerJoined: (peerId: string, team: number) => void = () => {}
  onPeerLeft: (peerId: string) => void = () => {}
  onReady: (peerId: string) => void = () => {}
  onLobby: (players: V2LobbyPlayer[], mode?: V2LobbyMode, nuclearEraEnabled?: boolean) => void = () => {}
  onPacket: (packet: unknown, peerId: string) => void = () => {}
  onDisconnect: (peerId?: string) => void = () => {}
  onConnectionState: (state: V2ConnectionState) => void = () => {}
  onLatency: (peerId: string, milliseconds: number) => void = () => {}
  onInviteStatus: (result: { ok: boolean; published?: boolean; expiresAt?: number; message: string }) => void = () => {}
  onMatchStatus: (result: { ok: boolean; message: string }) => void = () => {}
  onPreJoinChat: (event: PreJoinChatEvent) => void = () => {}
  private socket: WebSocket | null = null
  private preJoinSocket: WebSocket | null = null
  private preJoinVisitorId: string | null = null
  private preJoinIntentionalClose = false
  private roomLocked = false
  private admittedPeerIds = new Set<string>()
  private lastSignalError = ''
  private signalHeartbeat: ReturnType<typeof setInterval> | null = null
  private authorityChannel: RTCDataChannel | null = null
  private authoritySocketTransport = false
  private authorityPeerConnection: RTCPeerConnection | null = null
  private peers = new Map<string, Peer>()
  private peerDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private peerLeaveProbes = new Map<string, { nonce: string; timer: ReturnType<typeof setTimeout> }>()
  private intentionalClose = false
  authoritative = false
  private authorityConnected = 0
  private authorityHeartbeat: ReturnType<typeof setInterval> | null = null
  private latencyInterval: ReturnType<typeof setInterval> | null = null
  private p2pIceServers: RTCIceServer[] | null = null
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

  private sendAuthorityData(packet: unknown) {
    const encoded = JSON.stringify(packet)
    if (this.authoritySocketTransport) {
      if (this.socket?.readyState !== WebSocket.OPEN || this.socket.bufferedAmount > 512_000) return false
      this.socket.send(encoded)
      return true
    }
    if (this.authorityChannel?.readyState !== 'open' || this.authorityChannel.bufferedAmount > 512_000) return false
    this.authorityChannel.send(encoded)
    return true
  }

  async createAuthoritative(capacity: 2 | 4 | 6 | 8, map: string, mode: 'ffa' | '2v2' | '3v3' | '4v4', faction: string, nuclearEraEnabled = true) {
    return this.runSignalExclusive(() => this.openAuthority('host', { type: 'create', capacity, map, mode, faction, nuclearEraEnabled, clientId: this.clientId }))
  }

  async joinAuthoritative(code: string, faction: string) {
    const roomCode = code.toUpperCase().trim()
    const reconnectToken = localStorage.getItem(`nanhai-v2-seat-${roomCode}`) || undefined
    return this.runSignalExclusive(() => this.openAuthority('guest', { type: 'join', code: roomCode, faction, clientId: this.clientId, reconnectToken }))
  }

  private openAuthority(role: V2NetworkRole, request: Record<string, unknown>): Promise<void> {
    if (import.meta.env.VITE_AUTH_TRANSPORT === 'websocket') return this.openAuthorityWebSocket(role, request)
    this.close()
    this.intentionalClose = false
    this.authoritative = true
    this.role = role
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
        socket.close()
      }, 20000)
      const complete = () => {
        if (settled || !channelReady || !seatAccepted) return
        settled = true
        clearTimeout(timeout)
        this.onStatus('權威 WebRTC DataChannel 已就緒')
        resolve()
      }
      const fail = (error: Error) => {
        this.onStatus(error.message)
        const kind = classifyRoomError(error.message)
        if (kind === 'room-ended' || kind === 'duplicate') this.emitConnectionState(kind, error.message)
        if (!settled) { settled = true; clearTimeout(timeout); reject(error) }
      }
      const handleData = (data: unknown) => {
        if (typeof data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(data) } catch { return }
        if (message.type === 'invite-status') {
          this.onInviteStatus(message as typeof message & { ok: boolean; published?: boolean; expiresAt?: number; message: string })
          return
        }
        // v1.813（A-22）：權威房的房主端收到洽談訪客的訊號。
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
          this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true })
          return
        }
        if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') {
          this.onPreJoinChat({ kind: 'visitor-started', visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) })
          return
        }
        if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') {
          this.onPreJoinChat({ kind: 'visitor-left', visitorId: message.visitorId })
          return
        }
        if (message.type === 'error') {
          if (settled && message.requestId) this.onPacket(message, 'authority')
          else fail(new Error(String(message.message || '連線錯誤')))
          return
        }
        if (message.type === 'created' || message.type === 'joined') {
          this.code = String(message.code || '')
          this.capacity = Number(message.capacity) || 2
          this.team = Number(message.team) || 0
          if (typeof message.reconnectToken === 'string') localStorage.setItem(`nanhai-v2-seat-${this.code}`, message.reconnectToken)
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
          this.onPeerLeft(message.peerId)
        } else if ((message.type === 'start' || message.type === 'snapshot' || message.type === 'snapshot-delta') && (message.state || message.delta)) {
          this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        } else if (message.type === 'battle-audio' && Array.isArray(message.events)) {
          this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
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
          const peer = new RTCPeerConnection(rtcConfiguration())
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
      socket.onclose = () => {
        if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
        this.authorityHeartbeat = null
        if (!this.intentionalClose) {
          this.onStatus('權威伺服器連線中斷')
          this.onDisconnect()
        }
      }
      socket.onmessage = event => {
        if (typeof event.data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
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
        socket.close()
      }, 20000)
      const fail = (error: Error) => {
        this.onStatus(error.message)
        const kind = classifyRoomError(error.message)
        if (kind === 'room-ended' || kind === 'duplicate') this.emitConnectionState(kind, error.message)
        if (!settled) { settled = true; clearTimeout(timeout); reject(error) }
      }
      socket.onopen = () => {
        socket.send(JSON.stringify({ ...request, clientId: this.clientId }))
        const ping = () => this.sendAuthorityData({ type: 'ping', nonce: Date.now() })
        ping()
        this.authorityHeartbeat = setInterval(ping, 2000)
      }
      socket.onerror = () => fail(new Error('無法連接權威伺服器；請確認遊戲伺服器已啟動'))
      socket.onclose = () => {
        if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
        this.authorityHeartbeat = null
        if (!this.intentionalClose) {
          this.onStatus('權威伺服器連線中斷')
          this.onDisconnect()
        }
      }
      socket.onmessage = event => {
        if (typeof event.data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'invite-status') { this.onInviteStatus(message as typeof message & { ok: boolean; published?: boolean; expiresAt?: number; message: string }); return }
        // v1.813（A-22）：權威房的房主端收到洽談訪客的訊號（WebSocket 傳輸）。
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') { this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true }); return }
        if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') { this.onPreJoinChat({ kind: 'visitor-started', visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) }); return }
        if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') { this.onPreJoinChat({ kind: 'visitor-left', visitorId: message.visitorId }); return }
        if (message.type === 'error') { if(settled&&message.requestId)this.onPacket(message,'authority');else fail(new Error(String(message.message||'連線錯誤')));return }
        if (message.type === 'created' || message.type === 'joined') {
          this.code = String(message.code || '')
          this.capacity = Number(message.capacity) || 2
          this.team = Number(message.team) || 0
          if (typeof message.reconnectToken === 'string') localStorage.setItem(`nanhai-v2-seat-${this.code}`, message.reconnectToken)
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
        else if (message.type === 'peer-left' && typeof message.peerId === 'string') this.onPeerLeft(message.peerId)
        else if ((message.type === 'start' || message.type === 'snapshot' || message.type === 'snapshot-delta') && (message.state || message.delta)) this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        else if (message.type === 'battle-audio' && Array.isArray(message.events)) this.onPacket(message, typeof message.peerId === 'string' ? message.peerId : 'authority')
        // 26 項：權威伺服器的停戰提議／進度／取消／生效通知須放行，客戶端才收得到。
        else if ((message.type === 'ceasefire-proposal' || message.type === 'ceasefire-progress' || message.type === 'ceasefire-cancel' || message.type === 'ceasefire-started') && typeof message.proposalId === 'string') this.onPacket(message, 'authority')
        else if (message.type === 'action-accepted') this.onPacket(message, 'authority')
        else if (message.type === 'hello-accepted') this.onReady('authority')
      }
    })
  }

  async create(capacity: 2 | 4 | 6 | 8 = 2, shareCity = false) {
    return this.runSignalExclusive(async () => {
      await this.preparePeerIceServers()
      await this.openSignal('host', '', capacity, shareCity)
    })
  }

  async join(code: string, shareCity = false) {
    return this.runSignalExclusive(async () => {
      await this.preparePeerIceServers()
      await this.openSignal('guest', code, 2, shareCity)
    })
  }

  private async preparePeerIceServers() {
    const base = rtcConfiguration()
    const configured = import.meta.env.VITE_ICE_SERVERS || '[]'
    if (JSON.parse(configured).length > 0 || import.meta.env.VITE_ICE_TRANSPORT_POLICY === 'relay') {
      this.p2pIceServers = base.iceServers || []
      return
    }

    // TURN remains optional: an unconfigured or unavailable relay never blocks direct STUN connectivity.
    this.p2pIceServers = base.iceServers || []
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 3500)
    try {
      const response = await fetch(workerApiUrl('turn-credentials'), { headers: { accept: 'application/json' }, cache: 'no-store', signal: controller.signal })
      if (!response.ok) return
      const data = await response.json() as { iceServers?: unknown }
      if (!Array.isArray(data.iceServers)) return
      const iceServers = resolveRtcConfiguration(JSON.stringify(data.iceServers)).iceServers || []
      const hasTurnRelay = iceServers.some(server => (typeof server.urls === 'string' ? [server.urls] : server.urls || []).some(url => /^turns?:/i.test(url)))
      if (hasTurnRelay) this.p2pIceServers = [...iceServers, ...(base.iceServers || [])]
    } catch {
      // Direct ICE is still attempted when the optional credential endpoint is offline.
    } finally {
      clearTimeout(timeout)
    }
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
        reject(new Error('洽談連線逾時'))
        socket.close()
      }, 8000)
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        reject(error)
      }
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
        if (typeof event.data !== 'string') return
        let message: Record<string, unknown>
        try { message = JSON.parse(event.data) } catch { return }
        if (message.type === 'pre-join-chat-opened' && typeof message.visitorId === 'string') {
          this.preJoinVisitorId = message.visitorId
          this.onPreJoinChat({ kind: 'opened', visitorId: message.visitorId, code: String(message.code || roomCode) })
          if (!settled) { settled = true; clearTimeout(timeout); resolve() }
          return
        }
        if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
          this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : this.preJoinVisitorId ?? '', nickname: String(message.nickname || '玩家').slice(0, 16), text: String(message.text).slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: message.fromHost === true })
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

  closePreJoinChat() {
    this.preJoinIntentionalClose = true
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

  private sendSignalControl(packet: unknown) {
    if (this.authoritative) return this.sendAuthorityData(packet)
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(packet))
    return true
  }
  publishInvite(nickname: string) { return this.sendSignalControl({ type: 'publish-invite', nickname: nickname.slice(0, 24) }) }
  unpublishInvite() { return this.sendSignalControl({ type: 'unpublish-invite' }) }
  recordPublicMatch(result: { map: string; players: string[]; winnerTeam: number | null; draw: boolean; durationSeconds: number; alliances: number[] }, roundId = 0) { return this.sendSignalControl({ type: 'record-match', result: { ...result, roundId } }) }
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

  lockRoom() {
    if (this.role !== 'host' || this.authoritative) return
    this.roomLocked = true
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type: 'lock-room' }))
  }

  private openSignal(role: V2NetworkRole, code = '', capacity = 2, shareCity = false): Promise<void> {
    this.close()
    this.intentionalClose = false
    this.clientId = localStorage.getItem('nanhai-v2-client-id') || this.clientId || crypto.randomUUID()
    localStorage.setItem('nanhai-v2-client-id', this.clientId)
    this.role = role
    this.roomLocked = false
    this.admittedPeerIds.clear()
    this.lastSignalError = ''
    this.code = code.toUpperCase().trim()
    this.capacity = capacity
    return new Promise((resolve, reject) => {
      let settled = false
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
        const request = role === 'host' ? { type: 'create', capacity: this.capacity, clientId: this.clientId } : { type: 'join', code: this.code, clientId: this.clientId, shareCity }
        socket.send(JSON.stringify(request))
        this.signalHeartbeat = setInterval(() => {
          if (this.socket === socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'ping', nonce: Date.now() }))
        }, 20_000)
      }
      socket.onerror = () => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        reject(new Error('無法連接訊號服務，請先啟動 npm run signal'))
      }
      socket.onclose = () => {
        if (!this.intentionalClose) {
          if (this.socket === socket) {
            if (this.signalHeartbeat) clearInterval(this.signalHeartbeat)
            this.signalHeartbeat = null
          }
          const directPeerActive = [...this.peers.values()].some(peer => peer.connection.connectionState === 'connected' && peer.channel?.readyState === 'open')
          if (this.lastSignalError) this.onStatus(this.lastSignalError)
          else if (directPeerActive) this.onStatus('訊號服務中斷；玩家直連仍可繼續')
          else {
            this.onStatus('訊號服務中斷')
            this.onDisconnect()
          }
        }
      }
      socket.onmessage = event => {
        void this.handleSignal(event.data, role, () => {
          if (settled) return
          settled = true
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
    role: V2NetworkRole,
    connected: () => void,
    failed: (error: Error) => void
  ) {
    try {
      if (typeof raw !== 'string') return
      const message = JSON.parse(raw) as V2SignalMessage
      if ((message as V2SignalMessage & { type: string }).type === 'invite-status') { this.onInviteStatus(message as V2SignalMessage & { ok: boolean; published?: boolean; expiresAt?: number; message: string }); return }
      if ((message as V2SignalMessage & { type: string }).type === 'match-recorded') { this.onMatchStatus(message as V2SignalMessage & { ok: boolean; message: string }); return }
      // v1.813（A-22）：房主端收到洽談訪客的訊號（訪客訊息、訪客進來／離開）。
      if (message.type === 'pre-join-chat' && typeof message.text === 'string') {
        this.onPreJoinChat({ kind: 'message', visitorId: typeof message.visitorId === 'string' ? message.visitorId : '', nickname: String(message.nickname || '玩家').slice(0, 16), text: message.text.slice(0, 240), messageId: typeof message.messageId === 'string' ? message.messageId : '', fromHost: false })
        return
      }
      if (message.type === 'pre-join-chat-started' && typeof message.visitorId === 'string') {
        this.onPreJoinChat({ kind: 'visitor-started', visitorId: message.visitorId, nickname: String(message.nickname || '玩家').slice(0, 16) })
        return
      }
      if (message.type === 'pre-join-chat-left' && typeof message.visitorId === 'string') {
        this.onPreJoinChat({ kind: 'visitor-left', visitorId: message.visitorId })
        return
      }
      if (message.type === 'created' || message.type === 'joined') {
        this.code = message.code || this.code
        this.capacity = message.capacity || this.capacity
        if (role === 'guest') {
          const match = /^p([1-7])$/.exec(message.peerId || '')
          if (!match) throw new Error('訊號服務回傳了無效席位')
          this.team = Number(match[1])
        }
        this.onStatus(role === 'host' ? '房間已建立，等待玩家加入' : '已加入房間，正在建立直連')
        connected()
      } else if (message.type === 'peer-joined' && role === 'host' && message.peerId) {
        if (this.roomLocked && !this.admittedPeerIds.has(message.peerId)) {
          this.signal('reject-peer', message.peerId, { message: '戰局已開始，無法加入此房間。' })
          return
        }
        this.admittedPeerIds.add(message.peerId)
        const team = Number.isInteger(message.team) ? message.team! : Number(message.peerId.slice(1))
        this.onPeerJoined(message.peerId, team)
        void this.createOffer(message.peerId).catch(error => this.onStatus('建立 peer 連線失敗：' + String(error)))
      } else if (message.type === 'offer' && role === 'guest' && message.data && message.peerId) {
        await this.receiveOffer(message.peerId, message.data as RTCSessionDescriptionInit)
      } else if (message.type === 'answer' && role === 'host' && message.data && message.peerId) {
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
      } else if (message.type === 'restart-request' && role === 'host' && message.peerId) {
        const peer=this.peers.get(message.peerId)
        if(peer)void this.restartPeer(message.peerId,peer)
      } else if (message.type === 'peer-left' && message.peerId) {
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
              this.onPeerLeft(message.peerId!)
            }
          }, 3_000)
          this.peerLeaveProbes.set(message.peerId, { nonce, timer })
          peer.channel.send(JSON.stringify({ type: 'peer-presence-probe', nonce }))
          return
        }
        this.closePeer(message.peerId)
        this.onPeerLeft(message.peerId)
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
    const connection = new RTCPeerConnection({ ...baseConfiguration, iceServers: this.p2pIceServers || baseConfiguration.iceServers })
    const peer: Peer = { connection, channel: null, candidates: [], closing: false, restartAttempts: 0, restartTimer: null }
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
        this.markPeerRecovered(peer)
        return
      }
      if (!peer.closing && state === 'disconnected') {
        if (!pending) {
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
          this.onPeerLeft(peerId)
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
      if (peer.channel===channel&&!peer.closing && !this.intentionalClose && !peer.restartTimer) {
        this.closePeer(peerId)
        this.onPeerLeft(peerId)
        this.onDisconnect(peerId)
      }
    }
    channel.onmessage = event => {
      if (typeof event.data !== 'string' || event.data.length > 256_000) return
      try {
        const packet = JSON.parse(event.data)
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
    if(peer.closing||peer.restartTimer||this.peers.get(peerId)!==peer)return
    if(peer.restartAttempts>=2){
      this.closePeer(peerId)
      if(!this.intentionalClose){this.onPeerLeft(peerId);this.onDisconnect(peerId);this.onStatus(`玩家 ${peerId} 無法建立 WebRTC 直連：重試後仍失敗，網路可能限制 UDP/NAT 穿透；此版本未設定 TURN 中繼。空席交由 AI 接手。`);this.emitConnectionState('timed-out', `玩家 ${peerId} 重連逾時，空席已由 AI 接手。`, peerId)}
      return
    }
    peer.restartAttempts++
    peer.restartTimer=setTimeout(()=>{peer.restartTimer=null;if(this.peers.get(peerId)===peer&&peer.connection.connectionState!=='connected')void this.restartPeer(peerId,peer)},15_000)
    try{
      if(this.role==='guest'){
        this.signal('restart-request',peerId,{})
        this.onStatus(`玩家 ${peerId} 網路短暫中斷；已通知房主嘗試恢復直連（${peer.restartAttempts}/2）`)
        return
      }
      const oldChannel=peer.channel
      const replacementChannel=peer.connection.createDataChannel('game-'+peerId,{ordered:true})
      this.attachChannel(peerId,replacementChannel)
      if(oldChannel&&oldChannel!==replacementChannel&&oldChannel.readyState!=='closed')oldChannel.close()
      const offer=await peer.connection.createOffer({iceRestart:true})
      await peer.connection.setLocalDescription(offer)
      this.signal('offer',peerId,offer)
      this.onStatus(`玩家 ${peerId} 正在嘗試恢復 WebRTC 直連（${peer.restartAttempts}/2）`)
    }catch(error){
      if(peer.restartTimer)clearTimeout(peer.restartTimer)
      peer.restartTimer=null
      this.onStatus(`WebRTC 直連恢復協商失敗：${String(error)}`)
      setTimeout(()=>void this.restartPeer(peerId,peer),2_000)
    }
  }

  private async receiveOffer(peerId: string, offer: RTCSessionDescriptionInit) {
    const peer = this.ensurePeer(peerId)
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
    const encoded = JSON.stringify(packet)
    if (encoded.length > 256_000) return false
    if (this.authoritative) {
      return this.sendAuthorityData(packet)
    }
    const recipients = peerId ? [[peerId, this.peers.get(peerId)] as const] : [...this.peers.entries()]
    let sent = false
    for (const [, peer] of recipients) {
      const channel = peer?.channel
      if (!channel || channel.readyState !== 'open' || channel.bufferedAmount > 512_000) continue
      channel.send(encoded)
      sent = true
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
    if(peer.restartTimer)clearTimeout(peer.restartTimer)
    peer.restartTimer=null
    this.peers.delete(peerId)
    peer.closing = true
    peer.channel?.close()
    peer.connection.close()
  }

  close() {
    this.intentionalClose = true
    this.closePreJoinChat()
    for (const timer of this.peerDisconnectTimers.values()) clearTimeout(timer)
    this.peerDisconnectTimers.clear()
    for (const probe of this.peerLeaveProbes.values()) clearTimeout(probe.timer)
    this.peerLeaveProbes.clear()
    if (this.signalHeartbeat) clearInterval(this.signalHeartbeat)
    this.signalHeartbeat = null
    if (this.authorityHeartbeat) clearInterval(this.authorityHeartbeat)
    this.authorityHeartbeat = null
    if (this.latencyInterval) clearInterval(this.latencyInterval)
    this.latencyInterval = null
    for (const peerId of this.peers.keys()) this.closePeer(peerId)
    this.authorityChannel?.close()
    this.authorityChannel = null
    this.authorityPeerConnection?.close()
    this.authorityPeerConnection = null
    const socket = this.socket
    this.socket = null
    if (socket) { socket.onclose = null; socket.close() }
    this.role = null
    this.code = ''
    this.team = 0
    this.capacity = 2
    this.authoritative = false
    this.authoritySocketTransport = false
    this.authorityConnected = 0
  }
}
