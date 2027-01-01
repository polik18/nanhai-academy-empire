import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeAssembledTransportPacket, encodeSerializedTransportPacket, encodeTransportPacket, TransportPacketAssembler } from '../src/v2/transport.ts'

test('P2P／權威連線 oversized JSON 分片後可亂序重組且每段低於 Worker 訊息上限', () => {
  const packetPrefix = JSON.stringify({ type: 'snapshot', state: { label: '南海戰場', payload: '' } }).slice(0, -3)
  const value = { type: 'snapshot', state: { label: '南海戰場', payload: 'x'.repeat(16_000 - packetPrefix.length - 1) + '🛩️' + 'x'.repeat(285_000) } }
  assert.ok(JSON.stringify(value).length > 256_000, 'fixture must exceed the former 256 KB hard rejection threshold')
  const packets = encodeTransportPacket(value, 'transport-test-packet-0001')
  assert.ok(packets && packets.length > 2)
  assert.ok(packets.every(packet => packet.length < 17_000 && Buffer.byteLength(packet) < 64 * 1024), 'each fragment envelope must stay below both RTCDataChannel and Worker message limits')
  const assembler = new TransportPacketAssembler()
  let encoded = null
  for (const raw of packets.slice().reverse()) encoded = assembler.accept(JSON.parse(raw), 100)
  assert.deepEqual(JSON.parse(encoded), value)

  const cjkPackets = encodeTransportPacket({ payload: '界'.repeat(20_000) }, 'transport-test-packet-cjk-0001')
  assert.ok(cjkPackets && cjkPackets.every(packet => Buffer.byteLength(packet) < 64 * 1024), 'three-byte UTF-8 text must stay below Worker frame limits after envelope encoding')
})

test('共用傳輸重組忽略重複片段、過期清除並拒絕衝突片段', () => {
  const packets = encodeTransportPacket({ payload: 'x'.repeat(20_000) }, 'transport-test-packet-0002')
  assert.ok(packets && packets.length > 1)
  const fragments = packets.map(packet => JSON.parse(packet))
  const assembler = new TransportPacketAssembler()
  assert.equal(assembler.accept(fragments[0], 0), null)
  assert.equal(assembler.accept(fragments[0], 1), null, 'identical retransmission must not count twice')
  for (let index = 1; index < fragments.length; index++) assembler.accept(fragments[index], 2)

  const expiring = new TransportPacketAssembler()
  assert.equal(expiring.accept(fragments[0], 0), null)
  assert.equal(expiring.accept(fragments[1], 16_000), null, 'expired partial packet must not join a later fragment')
  assert.deepEqual(expiring.drainFailures(), [{ id: fragments[0].id, reason: 'expired' }], 'expiry must be observable by the network layer')
  const quietExpiry = new TransportPacketAssembler()
  assert.equal(quietExpiry.accept(fragments[0], 0), null)
  assert.deepEqual(quietExpiry.sweep(15_001), [{ id: fragments[0].id, reason: 'expired' }], 'a packet that never receives another fragment must still expire observably')

  const conflicting = new TransportPacketAssembler()
  assert.equal(conflicting.accept(fragments[0], 0), null)
  assert.equal(conflicting.accept({ ...fragments[0], payload: 'different' }, 1), null)
  assert.equal(conflicting.accept(fragments[1], 2), null, 'conflicting duplicate must discard the partial packet')
  assert.deepEqual(conflicting.drainFailures(), [{ id: fragments[0].id, reason: 'conflicting-duplicate' }], 'conflicting fragments must not be silently discarded')
})

test('分片重組佇列擠出舊封包時提供可處理的失敗通知', () => {
  const fragments = ['transport-test-packet-evict-01', 'transport-test-packet-evict-02', 'transport-test-packet-evict-03'].map(id => ({ type: 'transport-fragment', id, index: 0, total: 2, payload: 'part' }))
  const assembler = new TransportPacketAssembler()
  for (const fragment of fragments) assert.equal(assembler.accept(fragment, 0), null)
  assert.deepEqual(assembler.drainFailures(), [{ id: fragments[0].id, reason: 'pending-limit' }], 'bounded pending storage must report which partial packet was evicted')
})

test('共用傳輸會在重組界限之外拒絕封包', () => {
  assert.equal(encodeTransportPacket({ payload: 'x'.repeat(1_300_001) }, 'transport-test-packet-0003'), null)
  const assembler = new TransportPacketAssembler()
  const id = 'transport-test-packet-0004'
  assert.equal(assembler.accept({ type: 'transport-fragment', id, index: 0, total: 83, payload: 'x' }, 0), null)
  assert.deepEqual(assembler.drainFailures(), [{ id, reason: 'invalid-fragment' }], 'a valid packet ID with an invalid fragment must be observable by the network layer')
  const partial = encodeTransportPacket({ payload: 'x'.repeat(20_000) }, 'transport-test-packet-0007')
  assert.ok(partial && partial.length > 1)
  assert.equal(assembler.accept(JSON.parse(partial[0]), 1), null)
  assert.equal(assembler.accept({ type: 'transport-fragment', id: JSON.parse(partial[0]).id, index: 4, total: partial.length, payload: 'bad-index' }, 2), null)
  assert.deepEqual(assembler.drainFailures(), [{ id: JSON.parse(partial[0]).id, reason: 'invalid-fragment' }], 'malformed fragments must discard and report partial assembly state')
})

test('循環物件與 undefined 封包會被拒絕且不拋例外', () => {
  const cyclic = { type: 'snapshot' }
  cyclic.self = cyclic
  assert.equal(encodeTransportPacket(cyclic), null)
  assert.equal(encodeTransportPacket(undefined), null)
})

test('重組完成但 JSON 損毀的封包會回報可重同步錯誤', () => {
  const decoded=decodeAssembledTransportPacket('{broken-json','transport-test-packet-invalid-01')
  assert.deepEqual(decoded,{ok:false,failure:{id:'transport-test-packet-invalid-01',reason:'invalid-packet'}})
  assert.deepEqual(decodeAssembledTransportPacket('[]','transport-test-packet-invalid-02'),{ok:false,failure:{id:'transport-test-packet-invalid-02',reason:'invalid-packet'}})
  assert.deepEqual(decodeAssembledTransportPacket('{}','transport-test-packet-invalid-03'),{ok:false,failure:{id:'transport-test-packet-invalid-03',reason:'invalid-packet'}})
  assert.deepEqual(decodeAssembledTransportPacket('{"type":"snapshot"}','transport-test-packet-valid-01'),{ok:true,packet:{type:'snapshot'}})
})

test('大型分片封包只接受接收端可識別的封包 ID', () => {
  const payload = { payload: 'x'.repeat(20_000) }
  assert.equal(encodeTransportPacket(payload, 'short-id'), null)
  assert.equal(encodeTransportPacket(payload, 'transport-test-packet-0005')?.length, 2)
})

test('已序列化與物件編碼路徑產生相同封包', () => {
  const packet = { type: 'snapshot', state: { payload: 'x'.repeat(20_000) } }
  const encoded = JSON.stringify(packet)
  assert.deepEqual(encodeSerializedTransportPacket(encoded, 'transport-test-packet-0006'), encodeTransportPacket(packet, 'transport-test-packet-0006'))
})
