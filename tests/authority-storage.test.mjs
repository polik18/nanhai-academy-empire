import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { deleteAuthorityRecord, enqueueAuthorityRoomWrite, readAuthorityRecord, writeAuthorityRecord } from '../server/signal-worker/src/authority-storage.mjs'

globalThis.crypto ??= webcrypto

class MemoryStorage {
  values = new Map()
  putRows = 0

  async get(key) { return this.values.get(key) }

  async transaction(callback) {
    const nextValues = new Map(this.values)
    const transaction = {
      get: async key => nextValues.get(key),
      put: async (entries, value) => {
        // DurableObjectStorageTransaction supports both put(key, value) and
        // put({ key: value, ... }). Keep this adapter faithful to both forms.
        if (typeof entries === 'string') {
          if (value === undefined) throw new TypeError('storage values require a key and value')
          this.putRows++
          nextValues.set(entries, value)
          return
        }
        if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new TypeError('storage entries must be an object')
        this.putRows += Object.keys(entries).length
        for (const [key, entryValue] of Object.entries(entries)) nextValues.set(key, entryValue)
      },
      delete: async key => nextValues.delete(key),
    }
    const result = await callback(transaction)
    this.values = nextValues
    return result
  }
}

test('authority records round trip Unicode data across durable chunks', async () => {
  const storage = new MemoryStorage()
  const prefix = 'room:ABCD'
  const record = { version: 1, code: 'ABCD', note: '海陸空🌊'.repeat(20_000) }
  const written = await writeAuthorityRecord(storage, prefix, record)

  assert.ok(written.chunks > 1)
  assert.equal(written.bytes, new TextEncoder().encode(JSON.stringify(record)).byteLength)
  assert.deepEqual(await readAuthorityRecord(storage, prefix), record)
})

test('authority records above the per-record byte cap are rejected before any durable row is written', async () => {
  const storage = new MemoryStorage()
  const prefix = 'room:OVERSZ'
  const index = { key: 'rooms:index', value: 'OVERSZ' }

  await assert.rejects(writeAuthorityRecord(storage, prefix, { payload: 'x'.repeat(7 * 1024 * 1024) }, index), /exceeds the 7340032-byte durable record limit/)

  assert.equal(storage.values.size, 0, 'an oversized checkpoint must not create a header, chunk, or room index row')
})

test('authority records remove old chunk tails when a record shrinks', async () => {
  const storage = new MemoryStorage()
  const prefix = 'room:EFGH'
  await writeAuthorityRecord(storage, prefix, { value: 'a'.repeat(70_000) })
  assert.equal(storage.values.has(`${prefix}:chunk:1`), true)

  await writeAuthorityRecord(storage, prefix, { value: 'small' })

  assert.equal(storage.values.has(`${prefix}:chunk:1`), false)
  assert.deepEqual(await readAuthorityRecord(storage, prefix), { value: 'small' })
})

test('authority record updates write only changed chunks and leave an unchanged room index alone', async () => {
  const storage = new MemoryStorage()
  const prefix = 'room:DIFF23'
  const index = { key: 'rooms:index', value: 'DIFF23' }
  const stable = 'a'.repeat(130_000)
  await writeAuthorityRecord(storage, prefix, { stable, mutable: 'x' }, index)
  const initialRows = storage.putRows

  await writeAuthorityRecord(storage, prefix, { stable, mutable: 'y' }, index)

  assert.equal(storage.putRows - initialRows, 3, 'changing the tail should write the header, changed final chunk, and required daily budget meter')
  assert.deepEqual(await readAuthorityRecord(storage, prefix), { stable, mutable: 'y' })
  assert.deepEqual(await storage.get(index.key), [index.value])
})

test('authority records reject missing, modified, or invalidly deleted chunks', async () => {
  const storage = new MemoryStorage()
  const prefix = 'room:IJKL'
  await writeAuthorityRecord(storage, prefix, { value: 'a'.repeat(70_000) })
  storage.values.delete(`${prefix}:chunk:1`)
  assert.equal(await readAuthorityRecord(storage, prefix), null)

  await writeAuthorityRecord(storage, prefix, { value: 'a'.repeat(70_000) })
  storage.values.set(`${prefix}:chunk:1`, 'changed')
  assert.equal(await readAuthorityRecord(storage, prefix), null)

  await deleteAuthorityRecord(storage, prefix)
  assert.equal(await readAuthorityRecord(storage, prefix), null)
})

test('authority record writes and deletes update the bounded room index atomically', async () => {
  const storage = new MemoryStorage()
  const index = { key: 'rooms:index', value: 'ABCD23' }
  const prefix = 'room:ABCD23'

  await writeAuthorityRecord(storage, prefix, { code: index.value }, index)
  assert.deepEqual(await storage.get(index.key), [index.value])
  assert.deepEqual(await readAuthorityRecord(storage, prefix), { code: index.value })

  await deleteAuthorityRecord(storage, prefix, index)
  assert.deepEqual(await storage.get(index.key), [])
  assert.equal(await readAuthorityRecord(storage, prefix), null)
})

test('authority persistence failure prevents already queued room writes from recreating the deleted checkpoint', async () => {
  const roomWrites = new Map()
  const room = { code: 'QUEUE23', persistenceUnavailable: false }
  let releaseFirstWrite
  const firstWriteGate = new Promise(resolve => { releaseFirstWrite = resolve })
  let writeCount = 0
  let failClosedCount = 0
  const onFailure = async () => {
    failClosedCount++
    room.persistenceUnavailable = true
  }
  const first = enqueueAuthorityRoomWrite(roomWrites, room, async () => {
    writeCount++
    await firstWriteGate
    throw new Error('simulated durable quota failure')
  }, onFailure)
  const queued = enqueueAuthorityRoomWrite(roomWrites, room, async () => {
    writeCount++
  }, onFailure)

  releaseFirstWrite()
  await assert.rejects(first, /simulated durable quota failure/)
  await assert.rejects(queued, /persistence is unavailable/)
  assert.equal(writeCount, 1, 'the write queued behind the failed transaction must never execute')
  assert.equal(failClosedCount, 1, 'the original persistence error should trigger a single fail-closed transition')
  assert.equal(roomWrites.size, 0, 'the completed queue should release its room entry')
})
