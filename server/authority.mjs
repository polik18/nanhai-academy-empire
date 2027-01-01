import { createServer } from 'node:http'
import { randomBytes, randomInt } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { RTCPeerConnection } from 'werift'
import { BUILDING, diffCheckpoint, FACTIONS, MAPS, RTSGame, TECHNOLOGIES, UNIT } from '../src/v2/sim.ts'
import { CEASEFIRE_PROPOSAL_TIMEOUT_MS, ceasefireProposalAfterMemberLeft, ceasefireProposalExpired, createCeasefireProposal, normalizeCeasefireDuration, voteCeasefire } from '../src/v2/ceasefire.ts'
import { createActionDedup } from '../src/v2/reconnect.ts'

const PORT = Number(process.env.AUTHORITY_PORT || 8788)
const HOST = process.env.AUTHORITY_HOST || '127.0.0.1'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_ROOMS = 64
const MAX_ACTIVE_GAMES = 8
const MAX_PENDING_RTC_PEERS = 128
const EMPTY_ROOM_TTL = 15 * 60 * 1000
const rooms = new Map()
const sockets = new WeakMap()
const visitorSockets = new WeakMap()
const rtcPeers = new WeakMap()
const socketRates = new WeakMap()
const pendingRtcPeers = new Set()
const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((sum, room) => sum + [...room.seats.values()].filter(seat => seat.socket).length, 0) }))
    return
  }
  res.writeHead(404); res.end()
})
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 })

function send(socket, packet) {
  if (socket?.readyState !== WebSocket.OPEN && socket?.readyState !== 'open') return false
  if (socket.bufferedAmount > 1024 * 1024) { socket.close(1013, 'client is too slow'); return false }
  socket.send(JSON.stringify(packet))
  return true
}

function sendSignal(socket, packet) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet))
}

function attachRtcTransport(signalingSocket, channel, peerConnection) {
  const transport = {
    get readyState() { return channel.readyState === 'open' ? WebSocket.OPEN : WebSocket.CLOSED },
    get bufferedAmount() { return channel.bufferedAmount || 0 },
    send: value => channel.send(value),
    close: () => channel.close()
  }
  const peer = rtcPeers.get(signalingSocket) || {}
  rtcPeers.set(signalingSocket, { ...peer, peerConnection, transport })
  channel.onopen = () => {
    clearTimeout(rtcPeers.get(signalingSocket)?.negotiationTimer)
    pendingRtcPeers.delete(signalingSocket)
  }
  channel.onmessage = ({ data }) => handleTransportMessage(transport, data.toString())
  channel.onclose = () => {
    dropSocket(transport)
    peerConnection.close()
  }
  channel.onerror = () => dropSocket(transport)
}

async function negotiateRtc(signalingSocket, packet) {
  if (rtcPeers.has(signalingSocket)) throw new Error('資料通道已建立')
  if (pendingRtcPeers.size >= MAX_PENDING_RTC_PEERS) throw new Error('WebRTC 協商中的連線已滿，請稍後重試')
  const configuredIce = process.env.AUTHORITY_ICE_SERVERS
  let iceServers = []
  if (configuredIce) {
    try { iceServers = JSON.parse(configuredIce) } catch { throw new Error('AUTHORITY_ICE_SERVERS 必須是有效 JSON') }
    const validFreeIceServers = Array.isArray(iceServers) && iceServers.every(server => {
      if (!server || typeof server !== 'object' || Array.isArray(server)) return false
      const urls = typeof server.urls === 'string' ? [server.urls] : server.urls
      return Array.isArray(urls) && urls.length > 0 && urls.every(url => typeof url === 'string' && /^stuns?:[^\s]+$/i.test(url))
    })
    if (!validFreeIceServers) throw new Error('AUTHORITY_ICE_SERVERS 只允許 STUN URL；依零付費政策停用 TURN 中繼。')
  }
  const peerConnection = new RTCPeerConnection({ iceServers })
  const negotiationTimer = setTimeout(() => {
    pendingRtcPeers.delete(signalingSocket)
    peerConnection.close()
    signalingSocket.close(1008, 'WebRTC negotiation timeout')
  }, 30_000)
  pendingRtcPeers.add(signalingSocket)
  const rtcState = { peerConnection, transport: null, negotiationTimer, pendingCandidates: [] }
  rtcPeers.set(signalingSocket, rtcState)
  peerConnection.onicecandidate = ({ candidate }) => {
    if (candidate) sendSignal(signalingSocket, { type: 'rtc-candidate', candidate: candidate.toJSON?.() ?? candidate })
  }
  peerConnection.ondatachannel = ({ channel }) => attachRtcTransport(signalingSocket, channel, peerConnection)
  try {
    await peerConnection.setRemoteDescription(packet.description)
    for (const candidate of rtcState.pendingCandidates.splice(0)) await peerConnection.addIceCandidate(candidate)
    await peerConnection.setLocalDescription(await peerConnection.createAnswer())
    sendSignal(signalingSocket, { type: 'rtc-answer', description: peerConnection.localDescription })
  } catch (error) {
    clearTimeout(negotiationTimer)
    pendingRtcPeers.delete(signalingSocket)
    rtcPeers.delete(signalingSocket)
    peerConnection.close()
    throw error
  }
}

function createCode() {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = ''
    for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)]
    if (!rooms.has(code)) return code
  }
  throw new Error('房間代碼暫時無法建立')
}

function clientId(value) {
  return typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value) ? value : randomBytes(18).toString('hex')
}

// 23 項：帶 code 的錯誤，讓客戶端能區分「房間已結束」「重複加入」與一般失敗。
function codedError(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

function alliancesFor(mode, capacity) {
  if (mode === '2v2' && capacity === 4) return [0, 1, 1, 0]
  if (mode === '3v3' && capacity === 6) return [0, 0, 0, 1, 1, 1]
  if (mode === '4v4' && capacity === 8) return [0, 0, 0, 0, 1, 1, 1, 1]
  return Array.from({ length: capacity }, (_, team) => team)
}

function connectedCount(room) {
  return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).length
}

function broadcastLobby(room) {
  const state = { type: 'room-status', capacity: room.capacity, mode: room.mode, nuclearEraEnabled: room.nuclearEraEnabled === true, connected: connectedCount(room), started: room.started, players: [...room.seats.values()].map(seat => ({ team: seat.team, connected: Boolean(seat.socket && seat.socket.readyState === WebSocket.OPEN), ready: seat.ready, faction: seat.faction, latency: seat.latency, inConversation: seat.inConversation === true })) }
  for (const seat of room.seats.values()) send(seat.socket, state)
}

// 26 項「多人一致停戰」：權威伺服器是唯一能把提議變成停戰的一方。
// 選民＝目前仍連線的真人席位；已生效的停戰是模擬層的確定性 tick 區間，
// 斷線者重連後由快照還原剩餘秒數，提議本身則因選民變動而作廢。
function connectedTeams(room) {
  return [...room.seats.values()].filter(seat => seat.socket?.readyState === WebSocket.OPEN).map(seat => seat.team).sort((a, b) => a - b)
}

function broadcastCeasefire(room, packet) {
  for (const seat of room.seats.values()) if (seat.socket) send(seat.socket, packet)
}

function ceasefireProposalPacket(room) {
  const proposal = room.ceasefireProposal
  return { type: 'ceasefire-proposal', proposalId: proposal.id, roundId: room.roundId, proposer: proposal.proposer, durationSeconds: proposal.durationSeconds, votes: [...proposal.votes], total: proposal.electorate.length, electorate: [...proposal.electorate] }
}

function openCeasefireProposal(room, socket, proposer, durationSeconds, clientProposalId) {
  const electorate = connectedTeams(room)
  if (electorate.length < 2 || !electorate.includes(proposer)) {
    send(socket, { type: 'ceasefire-cancel', proposalId: clientProposalId, roundId: room.roundId, message: '停戰需要至少兩名仍在局內的真人玩家。' })
    return false
  }
  const made = createCeasefireProposal({ id: `${room.roundId}-${Date.now()}-${Math.random().toString(36).slice(2)}`, roundId: room.roundId, proposer, durationSeconds, electorate })
  if (!made.ok) {
    send(socket, { type: 'ceasefire-cancel', proposalId: clientProposalId, roundId: room.roundId, message: made.message })
    return false
  }
  room.ceasefireProposal = made.proposal
  broadcastCeasefire(room, ceasefireProposalPacket(room))
  return true
}

function cancelCeasefireProposal(room, message) {
  const proposal = room.ceasefireProposal
  if (!proposal) return
  room.ceasefireProposal = null
  broadcastCeasefire(room, { type: 'ceasefire-cancel', proposalId: proposal.id, roundId: room.roundId, message })
}

function activateCeasefire(room) {
  const proposal = room.ceasefireProposal
  if (!proposal || !room.game) return
  if (!room.game.startCeasefire(proposal.proposer, proposal.durationSeconds)) { room.ceasefireProposal = null; return }
  const state = room.game.ceasefireState()
  room.ceasefireProposal = null
  broadcastCeasefire(room, { type: 'ceasefire-started', proposalId: proposal.id, roundId: room.roundId, proposer: proposal.proposer, durationSeconds: proposal.durationSeconds, startTick: state.startTick, endTick: state.endTick })
}

function sendSnapshot(room, seat, forceFull = false, audioEvents = []) {
  const checkpoint = room.game.checkpointFor(seat.team)
  const visibleAudioEvents = audioEvents.filter(event => {
    if (event.type === 'nuclear-global-alert') return true
    if (event.type === 'nuclear-warning' || event.type === 'nuclear-detected') return event.team !== undefined && room.game.isAlly(seat.team, event.team)
    if (event.team === seat.team) return true
    return Number.isFinite(event.x) && Number.isFinite(event.y) && room.game.isVisible(seat.team, { x: event.x, y: event.y })
  })
  const previous = room.lastSnapshots.get(seat.team)
  if (!forceFull && previous?.hash === checkpoint.hash) {
    if (visibleAudioEvents.length) send(seat.socket, { type: 'battle-audio', roundId: room.roundId, events: visibleAudioEvents })
    return
  }
  const delta = previous && diffCheckpoint(previous, checkpoint)
  const sent = !forceFull && delta && room.snapshotNumber % 40 !== 0
    ? send(seat.socket, { type: 'snapshot-delta', roundId: room.roundId, delta, audioEvents: visibleAudioEvents })
    : send(seat.socket, { type: 'snapshot', roundId: room.roundId, state: checkpoint, audioEvents: visibleAudioEvents })
  if (sent) room.lastSnapshots.set(seat.team, checkpoint)
}

function addAiSeat(room, team) {
  if (!room.game || !room.started) return
  const ai = [...room.seats.values()].filter(seat => !seat.socket).map(seat => seat.team)
  if (team !== undefined && !room.seats.get(team)?.socket && !ai.includes(team)) ai.push(team)
  room.game.setAiTeams(ai)
}

function dropSocket(socket) {
  // v1.813（A-22）：洽談訪客離開只通知房主，不動房間與席位。
  const visitor = visitorSockets.get(socket)
  if (visitor) {
    visitorSockets.delete(socket)
    const room = rooms.get(visitor.code)
    if (room?.visitorSocket === socket) {
      room.visitorSocket = null
      room.visitorId = null
      const hostSeat = room.seats.get(0)
      if (hostSeat?.socket) send(hostSeat.socket, { type: 'pre-join-chat-left', code: visitor.code, visitorId: visitor.visitorId })
    }
    return
  }
  const session = sockets.get(socket)
  if (!session) return
  sockets.delete(socket)
  const room = rooms.get(session.code)
  if (!room) return
  const seat = room.seats.get(session.team)
  if (seat?.socket === socket) {
    seat.socket = null
    if (!room.started) seat.ready = false
    // v1.813（A-22）：房主離線，洽談中的訪客收到明確的結束通知。
    if (session.team === 0 && room.visitorSocket) {
      send(room.visitorSocket, { type: 'pre-join-chat-ended', message: '房主已離開，洽談已結束。' })
      const visitorSocket = room.visitorSocket
      room.visitorSocket = null
      room.visitorId = null
      try { visitorSocket.close(1000, '房主已離開') } catch {}
    }
    // 26 項：選民離線，進行中的停戰提議作廢（已生效的停戰不受影響）。
    if (room.started && room.ceasefireProposal && ceasefireProposalAfterMemberLeft(room.ceasefireProposal, session.team)) cancelCeasefireProposal(room, '有玩家離線，停戰提議已取消；已生效的停戰不受影響。')
    addAiSeat(room, session.team)
    for (const other of room.seats.values()) if (other.socket && other.team !== session.team) send(other.socket, { type: 'peer-left', peerId: `p${session.team}`, team: session.team })
  }
  broadcastLobby(room)
}

function acceptSeat(socket, room, seat, creator = false) {
  room.lastActivity = Date.now()
  seat.socket = socket
  seat.lastSeen = Date.now()
  sockets.set(socket, { code: room.code, team: seat.team })
  const packet = { type: creator ? 'created' : 'joined', code: room.code, capacity: room.capacity, team: seat.team, peerId: seat.team === 0 ? 'p0' : `p${seat.team}`, clientId: seat.clientId, reconnectToken: seat.reconnectToken, authoritative: true }
  send(socket, packet)
  if (room.started) addAiSeat(room)
  for (const other of room.seats.values()) if (other.socket && other.team !== seat.team) send(other.socket, { type: 'peer-joined', peerId: `p${seat.team}`, team: seat.team })
  if (room.started && room.game) {
    const checkpoint = room.game.checkpointFor(seat.team)
    if (send(socket, { type: 'start', roundId: room.roundId, state: checkpoint })) room.lastSnapshots.set(seat.team, checkpoint)
  }
  broadcastLobby(room)
}

function createRoom(socket, packet) {
  if (rooms.size >= MAX_ROOMS) throw new Error('目前房間數量已滿，請稍後再試')
  const capacity = [2, 4, 6, 8].includes(packet.capacity) ? packet.capacity : 2
  const mode = packet.mode === '2v2' || packet.mode === '3v3' || packet.mode === '4v4' ? packet.mode : 'ffa'
  if ((mode === '2v2' && capacity !== 4) || (mode === '3v3' && capacity !== 6) || (mode === '4v4' && capacity !== 8)) throw new Error('隊伍模式與房間席位不符')
  if (typeof packet.faction !== 'string' || !(packet.faction in FACTIONS)) throw new Error('勢力設定無效')
  if (typeof packet.map !== 'string' || !(packet.map in MAPS)) throw new Error('地圖設定無效')
  const code = createCode()
  const id = clientId(packet.clientId)
  const seats = new Map()
  for (let team = 0; team < capacity; team++) seats.set(team, { team, socket: null, clientId: team === 0 ? id : null, reconnectToken: team === 0 ? randomBytes(32).toString('hex') : null, faction: team === 0 ? packet.faction : 'jianguo', ready: false, latency: null, lastSeen: Date.now() })
  const room = { code, capacity, mode, map: packet.map, hostFaction: packet.faction, nuclearEraEnabled: packet.nuclearEraEnabled === true, seats, actionDedup: createActionDedup(500), game: null, started: false, roundId: 0, ceasefireProposal: null, created: Date.now(), lastActivity: Date.now(), lastSnapshot: 0, snapshotNumber: 0, lastSnapshots: new Map(), pendingAudioEvents: [], globalNuclearAlertActive: false, lastGlobalNuclearAlertAt: 0 }
  rooms.set(code, room)
  acceptSeat(socket, room, seats.get(0), true)
}

function joinRoom(socket, packet) {
  const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
  const room = rooms.get(code)
  if (!room) throw codedError('房間不存在或已結束', 'room-ended')
  const id = clientId(packet.clientId)
  // 23 項：席位重回必須憑 reconnectToken。token 指向的席位若仍在連線，
  // 是重複加入而非重連，明確拒絕而不是悄悄分到另一個席位；沒有有效
  // token 時，clientId 只能證明「曾經是某席位」，不得用來搶回席位，
  // 也不得把冒用者分到另一個從未有人坐過的空席（既有測試要求此行為）。
  const tokenSeat = typeof packet.reconnectToken === 'string' ? [...room.seats.values()].find(candidate => candidate.reconnectToken === packet.reconnectToken) : null
  if (tokenSeat?.socket) throw codedError('此席位仍在連線中，可能由另一個分頁或尚未結束的舊連線使用。請切回原分頁；若已關閉，等候連線釋放後再重試。', 'duplicate-seat')
  let seat = tokenSeat ?? null
  if (!seat) {
    if ([...room.seats.values()].some(candidate => candidate.clientId && candidate.clientId === id)) throw new Error('房間已滿')
    seat = [...room.seats.values()].find(candidate => !candidate.socket && !candidate.clientId)
  }
  if (!seat) throw new Error('房間已滿')
  if (typeof packet.faction === 'string' && packet.faction in FACTIONS) seat.faction = packet.faction
  seat.ready = false
  seat.clientId = id
  if (!seat.reconnectToken) seat.reconnectToken = randomBytes(32).toString('hex')
  acceptSeat(socket, room, seat)
}

function startRoom(socket, room, packet) {
  const session = sockets.get(socket)
  if (!session || session.team !== 0 || room.started) return
  if ([...rooms.values()].filter(candidate => candidate.started && candidate.game?.winner === null && !candidate.game?.draw).length >= MAX_ACTIVE_GAMES) {
    send(socket, { type: 'error', message: '目前對戰伺服器已滿，請稍後再建立戰局' })
    return
  }
  if (packet.map !== room.map || packet.mode !== room.mode) { send(socket, { type: 'error', message: '房間地圖或隊伍設定不一致' }); return }
  if ([...room.seats.values()].some(seat => seat.socket?.readyState === WebSocket.OPEN && !seat.ready)) { send(socket, { type: 'error', message: '所有已連線玩家都要先準備才能開戰' }); return }
  const factions = [...room.seats.values()].map(seat => seat.faction)
  if ((packet.nuclearEraEnabled === true) !== room.nuclearEraEnabled) { send(socket, { type: 'error', message: '房間核能時代規則不一致，請重新同步設定' }); return }
  const game = new RTSGame(factions[0], factions[1] ?? 'jianguo', false, room.capacity, [], alliancesFor(room.mode, room.capacity), room.map, 'standard', room.nuclearEraEnabled)
  factions.forEach((faction, team) => game.setFaction(team, faction))
  room.game = game
  room.started = true
  // 23 項：每開一局回合 ID 加一，快照／命令回覆都帶 roundId，
  // 客戶端可拒絕舊回合的封包覆寫新局。
  room.roundId++
  addAiSeat(room)
  game.enableReplayRecording()
  for (const seat of room.seats.values()) if (seat.socket) {
    const checkpoint = game.checkpointFor(seat.team)
    if (send(seat.socket, { type: 'start', roundId: room.roundId, state: checkpoint })) room.lastSnapshots.set(seat.team, checkpoint)
  }
  broadcastLobby(room)
}

function applyAction(room, team, value) {
  const game = room.game
  if (!game || !value || typeof value !== 'object' || typeof value.kind !== 'string') return false
  const action = value
  if (action.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200) {
    const modes = ['move', 'attack-move', 'patrol', 'guard', 'rally', 'behavior-attack', 'behavior-defense', 'demolish', 'takeoff', 'nuclear-strike']
    const mode = modes.includes(action.mode) ? action.mode : 'move'
    return game.command(action.x, action.y, team, action.ids.filter(Number.isInteger), mode)
  }
  if (action.kind === 'train' && typeof action.unit === 'string' && action.unit in UNIT) return game.train(action.unit, team, Number.isInteger(action.producerId) ? action.producerId : undefined)
  if (action.kind === 'cancel-training' && Number.isInteger(action.producerId) && Number.isInteger(action.queueIndex)) return game.cancelTraining(action.producerId, action.queueIndex, team)
  if (action.kind === 'advance') return game.advance(team)
  if (action.kind === 'research' && typeof action.tech === 'string' && action.tech in TECHNOLOGIES) return game.research(action.tech, team)
  if (action.kind === 'cancel-research') return game.cancelResearch(team)
  if (action.kind === 'manufacture-nuclear-bomb') return game.manufactureNuclearBomb(team)
  if (action.kind === 'cancel-nuclear-bomb') return game.cancelNuclearBomb(team)
  if (action.kind === 'cancel-b2-reload' && Number.isInteger(action.unitId)) return game.cancelB2Reload(action.unitId, team)
  if (action.kind === 'trade' && ['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(action.deal)) return game.trade(action.deal, team)
  if (action.kind === 'build' && typeof action.building === 'string' && action.building in BUILDING && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200) return game.build(action.building, action.x, action.y, team, action.ids.filter(Number.isInteger))
  if (action.kind === 'cancel-construction' && Number.isInteger(action.buildingId)) return game.cancelConstruction(action.buildingId, team)
  if (action.kind === 'shelter' && Number.isInteger(action.buildingId) && Array.isArray(action.ids) && action.ids.length <= 8 && typeof action.enter === 'boolean') {
    return action.enter ? game.shelterWorkers(action.buildingId, action.ids.filter(Number.isInteger), team) : game.evacuateShelter(action.buildingId, team)
  }
  if (action.kind === 'surrender') return game.surrender(team)
  return false
}

function handleTransportMessage(socket, raw) {
  try {
    const now = Date.now()
    let rate = socketRates.get(socket)
    if (!rate || now - rate.windowStart >= 1000) {
      rate = { messages: 0, windowStart: now }
      socketRates.set(socket, rate)
    }
    if (++rate.messages > 50) { socket.close(1008, 'message rate exceeded'); return }
    const packet = JSON.parse(raw.toString())
    if (!packet || typeof packet !== 'object' || typeof packet.type !== 'string') return
    if (packet.type === 'create') { if (!sockets.has(socket)) createRoom(socket, packet); return }
    if (packet.type === 'join') { if (!sockets.has(socket)) joinRoom(socket, packet); return }
    // v1.813（A-22）：加入前洽談。訪客經權威訊號與房主對話，不佔席位、
    // 不計入房間人數；一間房同時只接受一位洽談訪客。訪客只走 WebSocket
    // 訊號連線，不走 RTC DataChannel 遊戲通道。
    if (packet.type === 'pre-join-chat' || packet.type === 'pre-join-chat-end') {
      const cleanNickname = typeof packet.nickname === 'string' ? packet.nickname.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) || '玩家' : '玩家'
      const cleanText = typeof packet.text === 'string' ? packet.text.trim().slice(0, 240) : ''
      const cleanMessageId = typeof packet.messageId === 'string' && packet.messageId.length >= 1 && packet.messageId.length <= 128 ? packet.messageId : ''
      const visitor = visitorSockets.get(socket)
      if (visitor) {
        const room = rooms.get(visitor.code)
        const hostSeat = room?.seats.get(0)
        if (packet.type === 'pre-join-chat' && room && hostSeat?.socket && cleanText && cleanMessageId) send(hostSeat.socket, { type: 'pre-join-chat', visitorId: visitor.visitorId, nickname: visitor.nickname, text: cleanText, messageId: cleanMessageId })
        return
      }
      const session = sockets.get(socket)
      if (session && session.team === 0) {
        const room = rooms.get(session.code)
        if (!room) return
        const visitorSocket = room.visitorSocket
        if (!visitorSocket) return
        if (packet.type === 'pre-join-chat-end') {
          send(visitorSocket, { type: 'pre-join-chat-ended', message: typeof packet.message === 'string' && packet.message.trim() ? packet.message.trim().slice(0, 120) : '房主已結束洽談。' })
          room.visitorSocket = null
          room.visitorId = null
          try { visitorSocket.close(1000, '房主已結束洽談') } catch {}
          return
        }
        if (cleanText && cleanMessageId) send(visitorSocket, { type: 'pre-join-chat', visitorId: room.visitorId, nickname: cleanNickname, text: cleanText, messageId: cleanMessageId, fromHost: true })
        return
      }
      if (session || !(socket instanceof WebSocket)) return
      // 尚未註冊的連線：第一則 pre-join-chat 是開洽談（須帶房號），不是訊息。
      const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : ''
      const room = rooms.get(code)
      const hostSeat = room?.seats.get(0)
      if (!room || !hostSeat?.socket) { send(socket, { type: 'error', message: '房間不存在或房主已離開' }); return }
      if (room.started) { send(socket, { type: 'error', message: '戰局已開始，無法洽談' }); return }
      if (room.visitorSocket) { send(socket, { type: 'error', message: '房主正在與另一位玩家洽談，請稍後再試' }); return }
      const visitorId = `v${(room.visitorSeq || 0) + 1}`
      room.visitorSeq = (room.visitorSeq || 0) + 1
      room.visitorSocket = socket
      room.visitorId = visitorId
      visitorSockets.set(socket, { code, visitorId, nickname: cleanNickname })
      send(socket, { type: 'pre-join-chat-opened', visitorId, code })
      send(hostSeat.socket, { type: 'pre-join-chat-started', code, visitorId, nickname: cleanNickname })
      return
    }
    const session = sockets.get(socket)
    if (!session) return
    const room = rooms.get(session.code)
    const seat = room?.seats.get(session.team)
    if (!room || !seat || seat.socket !== socket) return
    room.lastActivity = now
    if (packet.type === 'conversation' && !room.started && typeof packet.active === 'boolean') {
      // v1.813（A-22）：入房後洽談狀態（尚未接受應戰）同步給房主，
      // 房主名單才能把洽談者與一般等待準備的玩家區分開。
      seat.inConversation = packet.active
      broadcastLobby(room)
    } else if (packet.type === 'hello' && !room.started && typeof packet.faction === 'string' && packet.faction in FACTIONS) {
      seat.faction = packet.faction
      seat.ready = false
      send(socket, { type: 'hello-accepted', team: seat.team })
      broadcastLobby(room)
    } else if (packet.type === 'room-rules' && !room.started && session.team === 0 && typeof packet.nuclearEraEnabled === 'boolean') {
      room.nuclearEraEnabled = packet.nuclearEraEnabled
      for (const candidate of room.seats.values()) if (candidate.socket) candidate.ready = false
      broadcastLobby(room)
    } else if (packet.type === 'ready' && !room.started && typeof packet.ready === 'boolean') {
      seat.ready = packet.ready
      broadcastLobby(room)
    } else if (packet.type === 'start') startRoom(socket, room, packet)
    else if (packet.type === 'resync' && room.started && room.game) sendSnapshot(room, seat, true)
    else if (packet.type === 'export-replay' && room.started && room.game) {
      const replay = room.game.replayData()
      send(socket, { type: 'replay-data', requestId: typeof packet.requestId === 'string' ? packet.requestId : undefined, replay, message: replay ? undefined : room.game.replayRecordingOverflowed ? '重播命令超過儲存上限，這場多人重播無法下載' : '目前無法匯出這場多人重播' })
    }
    else if (packet.type === 'action' && room.started) {
      const rawRequestId = packet.requestId
      const requestId = typeof rawRequestId === 'string' && rawRequestId.trim() && rawRequestId.length <= 128 && !/[\u0000-\u001f\u007f]/.test(rawRequestId) ? rawRequestId : undefined
      if (!requestId) {
        send(socket, { type: 'error', roundId: room.roundId, message: '命令缺少有效識別碼，未執行。' })
        return
      }
      if (packet.roundId !== room.roundId) {
        send(socket, { type: 'error', roundId: room.roundId, requestId, message: '命令屬於舊戰局，未執行。請重新同步目前戰局。' })
        return
      }
      const cachedAction = room.actionDedup.check(`p${seat.team}`, requestId, room.roundId)
      if (cachedAction) {
        send(socket, { type: cachedAction.ok ? 'action-accepted' : 'error', roundId: room.roundId, requestId, message: cachedAction.message })
        return
      }
      const action = packet.action
      const commandWarning = action?.kind === 'command' && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids)
        ? room.game?.commandAirAttackWarning(action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
        : undefined
      const failureMessage = action?.kind === 'train' && typeof action.unit === 'string' && action.unit in UNIT
        ? room.game?.trainFailureReason(action.unit, seat.team, Number.isInteger(action.producerId) ? action.producerId : undefined)
        : action?.kind === 'build' && typeof action.building === 'string' && action.building in BUILDING && Number.isFinite(action.x) && Number.isFinite(action.y) && Array.isArray(action.ids) && action.ids.length <= 200
          ? room.game?.buildFailureReason(action.building, action.x, action.y, seat.team, action.ids.filter(Number.isInteger))
        : undefined
      if (applyAction(room, seat.team, packet.action)) {
        // 26 項：投降者不再是「仍在局內」的選民，進行中的停戰提議作廢。
        if (action?.kind === 'surrender' && room.ceasefireProposal && ceasefireProposalAfterMemberLeft(room.ceasefireProposal, seat.team)) cancelCeasefireProposal(room, '有玩家投降，停戰提議已取消；已生效的停戰不受影響。')
        const message = commandWarning ?? '命令已接受'
        room.actionDedup.remember(`p${seat.team}`, requestId, room.roundId, { ok: true, message })
        send(socket, { type: 'action-accepted', roundId: room.roundId, requestId, message })
        sendSnapshot(room, seat, true)
      } else {
        const message = failureMessage || '操作未成功：請確認資源、時代、建築與人口條件'
        room.actionDedup.remember(`p${seat.team}`, requestId, room.roundId, { ok: false, message })
        send(socket, { type: 'error', roundId: room.roundId, requestId, message })
      }
    } else if (packet.type === 'ceasefire-propose' && room.started && room.game && typeof packet.proposalId === 'string') {
      // 26 項：只有權威伺服器能開案；提議者更改秒數時舊案作廢、開新案（全員重新投票）。
      const durationSeconds = normalizeCeasefireDuration(packet.durationSeconds)
      if (room.game.winner !== null || room.game.draw) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '戰局已結束，無法提議停戰。' })
      else if (room.game.isCeasefireActive()) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '停戰進行中，無法再提議停戰。' })
      else if (room.ceasefireProposal && room.ceasefireProposal.proposer === seat.team) {
        cancelCeasefireProposal(room, `玩家 ${seat.team + 1} 把停戰秒數改為 ${durationSeconds} 秒，舊提議已撤回。`)
        openCeasefireProposal(room, socket, seat.team, durationSeconds, packet.proposalId)
      } else if (room.ceasefireProposal) send(socket, { type: 'ceasefire-cancel', proposalId: packet.proposalId, roundId: room.roundId, message: '已有停戰提議進行中，請稍後再提。' })
      else openCeasefireProposal(room, socket, seat.team, durationSeconds, packet.proposalId)
    } else if (packet.type === 'ceasefire-vote' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId) {
      const result = voteCeasefire(room.ceasefireProposal, seat.team, packet.yes === true)
      if (result.status === 'declined') cancelCeasefireProposal(room, result.message)
      else if (result.status === 'unanimous') activateCeasefire(room)
      else broadcastCeasefire(room, { type: 'ceasefire-progress', proposalId: room.ceasefireProposal.id, roundId: room.roundId, votes: room.ceasefireProposal.votes.length, total: room.ceasefireProposal.electorate.length })
    } else if (packet.type === 'ceasefire-withdraw' && room.started && room.ceasefireProposal && packet.proposalId === room.ceasefireProposal.id && packet.roundId === room.roundId && room.ceasefireProposal.proposer === seat.team) {
      cancelCeasefireProposal(room, '提議者撤回停戰提議；戰局繼續。')
    } else if (packet.type === 'ping') send(socket, { type: 'pong', nonce: packet.nonce, time: Date.now() })
    else if (packet.type === 'latency-report' && Number.isFinite(packet.milliseconds)) {
      seat.latency = Math.max(0, Math.min(60_000, Math.round(packet.milliseconds)))
      broadcastLobby(room)
    }
  } catch (error) { send(socket, { type: 'error', ...(error instanceof Error && typeof error.code === 'string' ? { code: error.code } : {}), message: error instanceof Error ? error.message : '訊息格式錯誤' }) }
}

wss.on('connection', socket => {
  socketRates.set(socket, { messages: 0, windowStart: Date.now() })
  socket.on('message', raw => {
    let packet
    try { packet = JSON.parse(raw.toString()) } catch { sendSignal(socket, { type: 'error', message: '訊息格式錯誤' }); return }
    if (packet?.type === 'rtc-offer') {
      void negotiateRtc(socket, packet).catch(error => sendSignal(socket, { type: 'error', message: error instanceof Error ? error.message : 'WebRTC 協商失敗' }))
      return
    }
    if (packet?.type === 'rtc-candidate') {
      const rtc = rtcPeers.get(socket)
      if (!rtc || !packet.candidate) return
      if (rtc.peerConnection.remoteDescription) void rtc.peerConnection.addIceCandidate(packet.candidate).catch(() => {})
      else rtc.pendingCandidates.push(packet.candidate)
      return
    }
    if (rtcPeers.has(socket)) return
    handleTransportMessage(socket, raw)
  })
  socket.on('close', () => {
    pendingRtcPeers.delete(socket)
    const rtc = rtcPeers.get(socket)
    clearTimeout(rtc?.negotiationTimer)
    rtc?.peerConnection.close()
    if (rtc) dropSocket(rtc.transport)
    dropSocket(socket)
  })
  socket.on('error', () => {
    pendingRtcPeers.delete(socket)
    const rtc = rtcPeers.get(socket)
    clearTimeout(rtc?.negotiationTimer)
    rtc?.peerConnection.close()
    if (rtc) dropSocket(rtc.transport)
    dropSocket(socket)
  })
})

setInterval(() => {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (!connectedCount(room) && now - room.lastActivity > EMPTY_ROOM_TTL) { rooms.delete(code); continue }
    if (!room.started || !room.game) continue
    // 26 項：停戰提議 30 秒無人回覆即自動撤回。
    if (room.ceasefireProposal && ceasefireProposalExpired(room.ceasefireProposal, now, CEASEFIRE_PROPOSAL_TIMEOUT_MS)) cancelCeasefireProposal(room, '停戰提議逾時；戰局繼續。')
    room.game.update(.05)
    const drainedEvents = room.game.drainEvents()
    room.pendingAudioEvents.push(...drainedEvents.filter(event => ['work', 'shot', 'hit', 'blast', 'hoof', 'recycle', 'air-raid', 'air-raid-clear', 'nuclear-detected', 'nuclear-warning', 'nuclear-global-alert', 'nuclear-explosion'].includes(event.type)))
    const remainingCountdowns = room.game.winner === null && !room.game.draw ? room.game.units.filter(unit => unit.type === 'b2' && unit.nuclearCountdown !== undefined && unit.nuclearCountdown > 0).map(unit => unit.nuclearCountdown) : []
    if (remainingCountdowns.length) {
      if (drainedEvents.some(event => event.type === 'nuclear-global-alert')) { room.globalNuclearAlertActive = true; room.lastGlobalNuclearAlertAt = now }
      else if (!room.globalNuclearAlertActive || now - room.lastGlobalNuclearAlertAt >= 1000) {
        room.pendingAudioEvents.push({ type: 'nuclear-global-alert', countdownSeconds: Math.ceil(Math.min(...remainingCountdowns)), message: '全圖核警報：B-2 核打擊倒數，落點情報未公開。' })
        room.globalNuclearAlertActive = true
        room.lastGlobalNuclearAlertAt = now
      }
    } else if (room.globalNuclearAlertActive) {
      room.pendingAudioEvents.push({ type: 'nuclear-global-alert', countdownSeconds: 0 })
      room.globalNuclearAlertActive = false
      room.lastGlobalNuclearAlertAt = 0
    }
    if (now - room.lastSnapshot < 150) continue
    room.lastSnapshot = now
    room.snapshotNumber++
    const audioEvents = room.pendingAudioEvents.splice(0)
    for (const seat of room.seats.values()) if (seat.socket) sendSnapshot(room, seat, false, audioEvents)
  }
}, 50).unref()

server.listen(PORT, HOST, () => console.log(`南海爭霸權威服務：http://${HOST}:${PORT}（WebSocket 訊號 + WebRTC DataChannel 遊戲資料）`))
