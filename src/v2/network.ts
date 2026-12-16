export type V2NetworkRole = 'host' | 'guest'
export type V2SignalType = 'created' | 'joined' | 'peer-joined' | 'peer-left' | 'offer' | 'answer' | 'candidate' | 'error'
export type V2SignalMessage = { type: V2SignalType; code?: string; data?: RTCSessionDescriptionInit | RTCIceCandidateInit; message?: string; peerId?: string; team?: number; capacity?: number }

type Peer = { connection: RTCPeerConnection; channel: RTCDataChannel | null; candidates: RTCIceCandidateInit[]; closing: boolean }

function iceServers(): RTCIceServer[] {
  try {
    const configured = JSON.parse(import.meta.env.VITE_ICE_SERVERS || '[]') as RTCIceServer[]
    return configured.length ? configured : [{ urls: 'stun:stun.l.google.com:19302' }]
  } catch { return [{ urls: 'stun:stun.l.google.com:19302' }] }
}

function signalUrl() {
  const configured = import.meta.env.VITE_SIGNAL_URL
  if (configured) return configured
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return proto + '//' + location.hostname + ':8787'
}

export class V2Multiplayer {
  role: V2NetworkRole | null = null
  code = ''
  team = 0
  capacity = 2
  onStatus: (message: string) => void = () => {}
  onPeerJoined: (peerId: string, team: number) => void = () => {}
  onPeerLeft: (peerId: string) => void = () => {}
  onReady: (peerId: string) => void = () => {}
  onPacket: (packet: unknown, peerId: string) => void = () => {}
  onDisconnect: (peerId?: string) => void = () => {}
  private socket: WebSocket | null = null
  private peers = new Map<string, Peer>()
  private intentionalClose = false

  get connectedCount() {
    return [...this.peers.values()].filter(peer => peer.channel?.readyState === 'open').length
  }

  async create(capacity: 2 | 4 | 8 = 2) {
    await this.openSignal('host', '', capacity)
  }

  async join(code: string) {
    await this.openSignal('guest', code)
  }

  private openSignal(role: V2NetworkRole, code = '', capacity = 2): Promise<void> {
    this.close()
    this.intentionalClose = false
    this.role = role
    this.code = code.toUpperCase().trim()
    this.capacity = capacity
    return new Promise((resolve, reject) => {
      let settled = false
      const socket = new WebSocket(signalUrl())
      this.socket = socket
      const timeout = setTimeout(() => {
        if (settled) return
        settled = true
        reject(new Error('訊號服務連線逾時'))
        socket.close()
      }, 8000)
      socket.onopen = () => {
        const request = role === 'host' ? { type: 'create', capacity: this.capacity } : { type: 'join', code: this.code }
        socket.send(JSON.stringify(request))
      }
      socket.onerror = () => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        reject(new Error('無法連接訊號服務，請先啟動 npm run signal'))
      }
      socket.onclose = () => {
        if (!this.intentionalClose) {
          this.onStatus('訊號服務中斷')
          this.onDisconnect()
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
          reject(error)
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
      } else if (message.type === 'peer-left' && message.peerId) {
        this.closePeer(message.peerId)
        this.onPeerLeft(message.peerId)
      } else if (message.type === 'error') {
        const error = new Error(message.message || '連線錯誤')
        this.onStatus(error.message)
        failed(error)
      }
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error))
      this.onStatus('連線處理失敗：' + failure.message)
      failed(failure)
    }
  }

  private signal(type: 'offer' | 'answer' | 'candidate', peerId: string, data: RTCSessionDescriptionInit | RTCIceCandidateInit) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type, peerId, data }))
  }

  private ensurePeer(peerId: string): Peer {
    const existing = this.peers.get(peerId)
    if (existing) return existing
    const connection = new RTCPeerConnection({ iceServers: iceServers() })
    const peer: Peer = { connection, channel: null, candidates: [], closing: false }
    this.peers.set(peerId, peer)
    connection.onicecandidate = event => {
      if (event.candidate) this.signal('candidate', peerId, event.candidate.toJSON())
    }
    connection.onconnectionstatechange = () => {
      if (!peer.closing && (connection.connectionState === 'failed' || connection.connectionState === 'closed')) {
        this.onStatus('玩家 ' + peerId + ' 的 RTC 連線中斷')
        this.closePeer(peerId)
        if (!this.intentionalClose) this.onDisconnect(peerId)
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
      this.onStatus('玩家 ' + peerId + ' 已透過 RTCDataChannel 連線')
      this.onReady(peerId)
    }
    channel.onclose = () => {
      if (!peer.closing && !this.intentionalClose) {
        this.closePeer(peerId)
        this.onPeerLeft(peerId)
        this.onDisconnect(peerId)
      }
    }
    channel.onmessage = event => {
      if (typeof event.data !== 'string' || event.data.length > 256_000) return
      try { this.onPacket(JSON.parse(event.data), peerId) } catch { /* discard malformed packets */ }
    }
  }

  private async createOffer(peerId: string) {
    const peer = this.ensurePeer(peerId)
    this.attachChannel(peerId, peer.connection.createDataChannel('game-' + peerId, { ordered: true }))
    const offer = await peer.connection.createOffer()
    await peer.connection.setLocalDescription(offer)
    this.signal('offer', peerId, offer)
  }

  private async receiveOffer(peerId: string, offer: RTCSessionDescriptionInit) {
    const peer = this.ensurePeer(peerId)
    await peer.connection.setRemoteDescription(offer)
    await this.flushCandidates(peerId)
    const answer = await peer.connection.createAnswer()
    await peer.connection.setLocalDescription(answer)
    this.signal('answer', peerId, answer)
  }

  private async flushCandidates(peerId: string) {
    const peer = this.peers.get(peerId)
    if (!peer?.connection.remoteDescription) return
    for (const candidate of peer.candidates.splice(0)) await peer.connection.addIceCandidate(candidate)
  }

  send(packet: unknown, peerId?: string) {
    const encoded = JSON.stringify(packet)
    if (encoded.length > 256_000) return false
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
    const peer = this.peers.get(peerId)
    if (!peer) return
    this.peers.delete(peerId)
    peer.closing = true
    peer.channel?.close()
    peer.connection.close()
  }

  close() {
    this.intentionalClose = true
    for (const peerId of this.peers.keys()) this.closePeer(peerId)
    const socket = this.socket
    this.socket = null
    if (socket) { socket.onclose = null; socket.close() }
    this.role = null
    this.code = ''
    this.team = 0
    this.capacity = 2
  }
}
