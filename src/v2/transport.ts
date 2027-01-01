const TRANSPORT_PACKET_CHUNK_CHARS = 16_000
// Bound the worst-case UTF-8 payload (three bytes per UTF-16 code unit for
// BMP text) below the 5 MB per-channel send budget, including fragment headers.
const TRANSPORT_PACKET_MAX_CHARS = 1_300_000
const TRANSPORT_PACKET_MAX_PARTS = Math.ceil(TRANSPORT_PACKET_MAX_CHARS / TRANSPORT_PACKET_CHUNK_CHARS)
const TRANSPORT_PACKET_MAX_PENDING = 2
const TRANSPORT_PACKET_TTL_MS = 15_000

type TransportPacketFragment = {
  type: 'transport-fragment'
  id: string
  index: number
  total: number
  payload: string
}

type PendingTransportPacket = {
  total: number
  parts: Array<string | undefined>
  received: number
  chars: number
  createdAt: number
}

export type TransportPacketFailure = {
  id: string
  reason: 'expired' | 'pending-limit' | 'inconsistent-total' | 'conflicting-duplicate' | 'oversized-assembly' | 'invalid-fragment' | 'invalid-packet'
}

export type DecodedTransportPacket = { ok: true; packet: unknown } | { ok: false; failure: TransportPacketFailure }

/** Surface a completed fragment set whose joined payload is not valid JSON. */
export function decodeAssembledTransportPacket(encoded: string, id: string): DecodedTransportPacket {
  try {
    const packet:unknown=JSON.parse(encoded)
    if(!packet||typeof packet!=='object'||Array.isArray(packet))return {ok:false,failure:{id,reason:'invalid-packet'}}
    if(typeof (packet as Record<string,unknown>).type!=='string')return {ok:false,failure:{id,reason:'invalid-packet'}}
    return { ok: true, packet }
  }
  catch { return { ok: false, failure: { id, reason: 'invalid-packet' } } }
}

/** Split oversized JSON packets into bounded strings for P2P and authority transports. */
export function encodeTransportPacket(packet: unknown, id?: string): string[] | null {
  let encoded: string | undefined
  try { encoded = JSON.stringify(packet) } catch { return null }
  return typeof encoded === 'string' ? encodeSerializedTransportPacket(encoded, id) : null
}

/** Split an already serialized packet without repeating JSON.stringify. */
export function encodeSerializedTransportPacket(encoded: string, id?: string): string[] | null {
  if (typeof encoded !== 'string' || encoded.length > TRANSPORT_PACKET_MAX_CHARS) return null
  if (encoded.length <= TRANSPORT_PACKET_CHUNK_CHARS) return [encoded]
  const packetId = id || crypto.randomUUID()
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(packetId)) return null
  const total = Math.ceil(encoded.length / TRANSPORT_PACKET_CHUNK_CHARS)
  if (total > TRANSPORT_PACKET_MAX_PARTS) return null
  const messages: string[] = []
  for (let index = 0; index < total; index++) {
    const fragment: TransportPacketFragment = {
      type: 'transport-fragment',
      id: packetId,
      index,
      total,
      payload: encoded.slice(index * TRANSPORT_PACKET_CHUNK_CHARS, (index + 1) * TRANSPORT_PACKET_CHUNK_CHARS),
    }
    messages.push(JSON.stringify(fragment))
  }
  return messages
}

/** Reassemble transport packets with bounded memory, duplicate handling and expiry. */
export class TransportPacketAssembler {
  private pending = new Map<string, PendingTransportPacket>()
  private failures: TransportPacketFailure[] = []

  drainFailures(): TransportPacketFailure[] {
    const failures = this.failures
    this.failures = []
    return failures
  }

  sweep(now = Date.now()): TransportPacketFailure[] {
    this.expire(now)
    return this.drainFailures()
  }

  private recordFailure(id: string, reason: TransportPacketFailure['reason']) {
    this.failures.push({ id, reason })
    if (this.failures.length > 16) this.failures.shift()
  }

  accept(value: unknown, now = Date.now()): string | null {
    this.expire(now)
    if (!value || typeof value !== 'object') return null
    const fragment = value as Partial<TransportPacketFragment>
    if (fragment.type !== 'transport-fragment' || typeof fragment.id !== 'string' || !/^[a-zA-Z0-9-]{16,64}$/.test(fragment.id)) return null
    if (!Number.isInteger(fragment.index) || !Number.isInteger(fragment.total) || typeof fragment.payload !== 'string') {
      this.pending.delete(fragment.id)
      this.recordFailure(fragment.id, 'invalid-fragment')
      return null
    }
    const index = fragment.index as number
    const total = fragment.total as number
    const payload = fragment.payload
    if (total < 2 || total > TRANSPORT_PACKET_MAX_PARTS || index < 0 || index >= total || payload.length > TRANSPORT_PACKET_CHUNK_CHARS) {
      this.pending.delete(fragment.id)
      this.recordFailure(fragment.id, 'invalid-fragment')
      return null
    }

    let pending = this.pending.get(fragment.id)
    if (pending && pending.total !== total) {
      this.pending.delete(fragment.id)
      this.recordFailure(fragment.id, 'inconsistent-total')
      return null
    }
    if (!pending) {
      if (this.pending.size >= TRANSPORT_PACKET_MAX_PENDING) {
        const oldest = [...this.pending.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0]
        if (oldest) {
          this.pending.delete(oldest[0])
          this.recordFailure(oldest[0], 'pending-limit')
        }
      }
      pending = { total, parts: Array.from({ length: total }), received: 0, chars: 0, createdAt: now }
      this.pending.set(fragment.id, pending)
    }

    const previous = pending.parts[index]
    if (previous !== undefined) {
      if (previous !== payload) {
        this.pending.delete(fragment.id)
        this.recordFailure(fragment.id, 'conflicting-duplicate')
      }
      return null
    }
    pending.parts[index] = payload
    pending.received++
    pending.chars += payload.length
    if (pending.chars > TRANSPORT_PACKET_MAX_CHARS) {
      this.pending.delete(fragment.id)
      this.recordFailure(fragment.id, 'oversized-assembly')
      return null
    }
    if (pending.received !== pending.total) return null
    this.pending.delete(fragment.id)
    return pending.parts.join('')
  }

  clear() { this.pending.clear() }

  private expire(now: number) {
    for (const [id, pending] of this.pending) if (now - pending.createdAt > TRANSPORT_PACKET_TTL_MS) {
      this.pending.delete(id)
      this.recordFailure(id, 'expired')
    }
  }
}
