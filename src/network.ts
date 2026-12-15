import type { FactionId, Snapshot, UnitKind } from './game'

export type RemoteCommand =
  | { type: 'move'; seq: number; x: number; y: number; unitIds: number[] }
  | { type: 'recruit'; seq: number; kind: UnitKind }
  | { type: 'workshop'; seq: number; unitIds: number[] }
export type GamePacket =
  | { type: 'hello'; faction: FactionId }
  | { type: 'start'; hostFaction: FactionId; guestFaction: FactionId }
  | { type: 'snapshot'; state: Snapshot }
  | { type: 'command'; command: RemoteCommand }

type SignalMessage = { type: string; code?: string; data?: RTCSessionDescriptionInit | RTCIceCandidateInit; message?: string }
export type NetworkRole = 'host' | 'guest'

function iceServers(): RTCIceServer[] {
  try { return JSON.parse(import.meta.env.VITE_ICE_SERVERS || '[]') as RTCIceServer[] } catch { return [] }
}
function signalUrl() {
  const configured = import.meta.env.VITE_SIGNAL_URL
  if (configured) return configured
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.hostname}:8787`
}

export class Multiplayer {
  role: NetworkRole | null = null
  code = ''
  onStatus: (message: string) => void = () => {}
  onReady: () => void = () => {}
  onPacket: (packet: GamePacket) => void = () => {}
  onDisconnect: () => void = () => {}
  private socket: WebSocket | null = null
  private peer: RTCPeerConnection | null = null
  private channel: RTCDataChannel | null = null
  private candidates: RTCIceCandidateInit[] = []
  private intentionalClose = false

  get connected() { return this.channel?.readyState === 'open' }
  async create() { await this.openSignal('host') }
  async join(code: string) { await this.openSignal('guest', code) }

  private openSignal(role: NetworkRole, code = ''): Promise<void> {
    this.close()
    this.intentionalClose = false
    this.role = role
    this.code = code.toUpperCase().trim()
    return new Promise((resolve, reject) => {
      let settled = false
      const ws = new WebSocket(signalUrl())
      this.socket = ws
      const timeout = setTimeout(() => { if (!settled) { settled = true; reject(new Error('訊號服務連線逾時')); ws.close() } }, 8000)
      ws.onopen = () => { ws.send(JSON.stringify(role === 'host' ? { type: 'create' } : { type: 'join', code: this.code })) }
      ws.onerror = () => { if (!settled) { settled = true; clearTimeout(timeout); reject(new Error('無法連接訊號服務，請先啟動 npm run signal')) } }
      ws.onclose = () => { if (!this.intentionalClose) { this.onStatus('訊號服務中斷'); this.onDisconnect() } }
      ws.onmessage = async event => {
        try {
          const msg = JSON.parse(event.data) as SignalMessage
          if (msg.type === 'created' || msg.type === 'joined') {
            this.code = msg.code || this.code
            this.onStatus(role === 'host' ? `房間 ${this.code}：等待對手加入` : `已加入 ${this.code}：連線中`)
            if (!settled) { settled = true; clearTimeout(timeout); resolve() }
          } else if (msg.type === 'peer-joined' && role === 'host') {
            await this.createOffer()
          } else if (msg.type === 'offer' && role === 'guest' && msg.data) {
            await this.receiveOffer(msg.data as RTCSessionDescriptionInit)
          } else if (msg.type === 'answer' && role === 'host' && msg.data) {
            await this.ensurePeer().setRemoteDescription(msg.data as RTCSessionDescriptionInit)
            await this.flushCandidates()
          } else if (msg.type === 'candidate' && msg.data) {
            const candidate = msg.data as RTCIceCandidateInit
            if (this.peer?.remoteDescription) await this.peer.addIceCandidate(candidate)
            else this.candidates.push(candidate)
          } else if (msg.type === 'peer-left') {
            this.onStatus('對手已離開，本局結束')
            this.onDisconnect()
          } else if (msg.type === 'error') {
            this.onStatus(msg.message || '連線錯誤')
            if (!settled) { settled = true; clearTimeout(timeout); reject(new Error(msg.message || '連線錯誤')) }
          }
        } catch (error) { this.onStatus(`連線處理失敗：${String(error)}`) }
      }
    })
  }
  private signal(type: string, data: RTCSessionDescriptionInit | RTCIceCandidateInit) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type, data }))
  }
  private ensurePeer() {
    if (this.peer) return this.peer
    const pc = new RTCPeerConnection({ iceServers: iceServers() })
    this.peer = pc
    pc.onicecandidate = event => { if (event.candidate) this.signal('candidate', event.candidate.toJSON()) }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { this.onStatus('對戰連線中斷'); this.onDisconnect() }
    }
    pc.ondatachannel = event => this.attachChannel(event.channel)
    return pc
  }
  private attachChannel(channel: RTCDataChannel) {
    this.channel = channel
    channel.binaryType = 'arraybuffer'
    channel.onopen = () => { this.onStatus('RTCDataChannel 已連線'); this.onReady() }
    channel.onclose = () => { if (!this.intentionalClose) { this.onStatus('資料通道已關閉'); this.onDisconnect() } }
    channel.onmessage = event => {
      if (typeof event.data !== 'string' || event.data.length > 128_000) return
      try {
        const packet = JSON.parse(event.data) as GamePacket
        if (packet && typeof packet.type === 'string') this.onPacket(packet)
      } catch { /* ignore malformed peer packets */ }
    }
  }
  private async createOffer() {
    const pc = this.ensurePeer()
    this.attachChannel(pc.createDataChannel('game', { ordered: true }))
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    this.signal('offer', offer)
  }
  private async receiveOffer(offer: RTCSessionDescriptionInit) {
    const pc = this.ensurePeer()
    await pc.setRemoteDescription(offer)
    await this.flushCandidates()
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    this.signal('answer', answer)
  }
  private async flushCandidates() {
    if (!this.peer?.remoteDescription) return
    for (const candidate of this.candidates.splice(0)) await this.peer.addIceCandidate(candidate)
  }
  send(packet: GamePacket) {
    if (this.channel?.readyState !== 'open') return false
    if (this.channel.bufferedAmount > 256_000 && packet.type === 'snapshot') return false
    const encoded = JSON.stringify(packet)
    if (encoded.length > 128_000) return false
    this.channel.send(encoded)
    return true
  }
  close() {
    this.intentionalClose = true
    this.channel?.close(); this.peer?.close(); this.socket?.close()
    this.channel = null; this.peer = null; this.socket = null; this.candidates = []; this.role = null; this.code = ''
  }
}
