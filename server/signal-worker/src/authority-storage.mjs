const FORMAT_VERSION = 1
const MAX_RECORD_BYTES = 7 * 1024 * 1024
const CHUNK_CODE_UNITS = 64 * 1024
const MAX_INDEX_ENTRIES = 64
const ROOM_PERSISTENCE_UNAVAILABLE = 'authority-room-persistence-unavailable'
export const AUTHORITY_DAILY_ROW_MUTATION_CAP = 50_000
export const AUTHORITY_CLEANUP_RESERVE = 5_000
const DAILY_BUDGET_KEY = 'nanhai-authority-daily-row-budget:v1'

export async function reserveDailyRowBudget(transaction, rowMutations, { key = DAILY_BUDGET_KEY, cap = AUTHORITY_DAILY_ROW_MUTATION_CAP, cleanupReserve = AUTHORITY_CLEANUP_RESERVE, cleanup = false } = {}) {
  if (!Number.isSafeInteger(rowMutations) || rowMutations < 0) throw new TypeError('Workers Free row mutation estimate must be a non-negative safe integer')
  const day = new Date().toISOString().slice(0, 10)
  const current = await transaction.get(key)
  if (current !== undefined && (!current || typeof current !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(current.day) || !Number.isSafeInteger(current.used) || current.used < 0 || current.used > cap)) throw new Error('Workers Free 每日寫入預算資料損毀，已停止寫入以免超出免費安全界線。')
  const used = current?.day === day ? current.used : 0
  // This persisted meter row is itself a SQLite row write, included here so
  // the UTC-day reservation survives Durable Object eviction or restart.
  const nextUsed = used + rowMutations + 1
  const limit = cleanup ? cap : cap - cleanupReserve
  if (nextUsed > limit) {
    const error = new Error(`Workers Free 權威房已達每日安全寫入界線（${used}/${limit} 估算列寫入），已停止儲存；沒有切換到付費服務。`)
    error.code = 'authority-free-budget-exhausted'
    throw error
  }
  await transaction.put(key, { day, used: nextUsed })
  return { day, used: nextUsed, limit: cap - cleanupReserve, reservationLimit: limit, hardCap: cap, cleanupReserve }
}

export async function readDailyRowBudget(storage, { key = DAILY_BUDGET_KEY, cap = AUTHORITY_DAILY_ROW_MUTATION_CAP, cleanupReserve = AUTHORITY_CLEANUP_RESERVE } = {}) {
  const current = await storage.get(key)
  if (current === undefined) return { day: new Date().toISOString().slice(0, 10), used: 0, limit: cap - cleanupReserve, hardCap: cap, cleanupReserve }
  if (!current || typeof current !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(current.day) || !Number.isSafeInteger(current.used) || current.used < 0 || current.used > cap) throw new Error('Workers Free 每日寫入預算資料損毀，已停止寫入以免超出免費安全界線。')
  const day = new Date().toISOString().slice(0, 10)
  return { day, used: current.day === day ? current.used : 0, limit: cap - cleanupReserve, hardCap: cap, cleanupReserve }
}

export const reserveAuthorityWriteBudget = (transaction, rowMutations, options) => reserveDailyRowBudget(transaction, rowMutations, options)
export const readAuthorityDailyBudget = (storage, options) => readDailyRowBudget(storage, options)

function persistenceUnavailableError() {
  const error = new Error('Authority room persistence is unavailable')
  error.code = ROOM_PERSISTENCE_UNAVAILABLE
  return error
}

export async function enqueueAuthorityRoomWrite(roomWrites, room, write, onFailure) {
  const previous = roomWrites.get(room.code) ?? Promise.resolve()
  const next = previous.catch(() => {}).then(async () => {
    // A queued write must not recreate a checkpoint after an earlier write
    // failed and fail-closed cleanup removed the room record.
    if (room.persistenceUnavailable) throw persistenceUnavailableError()
    return write()
  })
  roomWrites.set(room.code, next)
  try {
    return await next
  } catch (error) {
    if (error?.code !== ROOM_PERSISTENCE_UNAVAILABLE) await onFailure(error)
    throw error
  } finally {
    if (roomWrites.get(room.code) === next) roomWrites.delete(room.code)
  }
}

function chunkText(value) {
  const chunks = []
  let chunk = ''
  for (const character of value) {
    if (chunk.length + character.length > CHUNK_CODE_UNITS) {
      chunks.push(chunk)
      chunk = ''
    }
    chunk += character
  }
  if (chunk || chunks.length === 0) chunks.push(chunk)
  return chunks
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function writeAuthorityRecord(storage, prefix, record, index) {
  if (index && (typeof index.key !== 'string' || typeof index.value !== 'string' || !index.key || !index.value)) throw new TypeError('Authority room index requires a key and value')
  const serialized = JSON.stringify(record)
  const bytes = new TextEncoder().encode(serialized).byteLength
  if (bytes > MAX_RECORD_BYTES) throw new Error(`Authority room checkpoint exceeds the ${MAX_RECORD_BYTES}-byte durable record limit`)
  const chunks = chunkText(serialized)
  const hash = await sha256(serialized)
  const headerKey = `${prefix}:head`
  const chunkKey = index => `${prefix}:chunk:${index}`
  const result = await storage.transaction(async transaction => {
    const previous = await transaction.get(headerKey)
    let nextIndex
    if (index) {
      const currentIndex = await transaction.get(index.key)
      if (currentIndex !== undefined && (!Array.isArray(currentIndex) || currentIndex.some(value => typeof value !== 'string' || !value))) throw new Error('Authority room index is corrupt')
      nextIndex = [...new Set(currentIndex ?? [])]
      if (!nextIndex.includes(index.value)) nextIndex.push(index.value)
      if (nextIndex.length > MAX_INDEX_ENTRIES) throw new Error('Authority room index is full')
      nextIndex.sort()
    }
    const nextHeader = { formatVersion: FORMAT_VERSION, chunkCount: chunks.length, byteLength: bytes, hash }
    // Checkpoints are also written after accepted player actions. Rewriting
    // every 64 KiB row for a small command mutation multiplies Workers Free
    // row writes by the whole checkpoint size, so only replace changed chunks.
    const entries = { [headerKey]: nextHeader }
    for (let index = 0; index < chunks.length; index++) {
      const key = chunkKey(index)
      if (await transaction.get(key) !== chunks[index]) entries[key] = chunks[index]
    }
    let rowsWritten = Object.keys(entries).length
    let indexNeedsWrite = false
    if (index) {
      const currentIndex = await transaction.get(index.key)
      if (!Array.isArray(currentIndex) || currentIndex.length !== nextIndex.length || currentIndex.some((value, position) => value !== nextIndex[position])) {
        indexNeedsWrite = true
        rowsWritten++
      }
    }
    const staleChunks = previous?.formatVersion === FORMAT_VERSION && Number.isInteger(previous.chunkCount) ? Math.max(0, previous.chunkCount - chunks.length) : 0
    rowsWritten += staleChunks
    const budget = await reserveAuthorityWriteBudget(transaction, rowsWritten)
    await transaction.put(entries)
    if (index && indexNeedsWrite) await transaction.put({ [index.key]: nextIndex })
    if (staleChunks) for (let index = chunks.length; index < previous.chunkCount; index++) await transaction.delete(chunkKey(index))
    return { rowMutations: rowsWritten, budget }
  })
  return { bytes, chunks: chunks.length, hash, rowMutations: result.rowMutations, budgetRowWrites: 1, dailyBudget: result.budget }
}

export async function readAuthorityRecord(storage, prefix) {
  return storage.transaction(async transaction => {
    const header = await transaction.get(`${prefix}:head`)
    if (!header || header.formatVersion !== FORMAT_VERSION || !Number.isInteger(header.chunkCount) || header.chunkCount < 1 || header.chunkCount > 128 || !Number.isInteger(header.byteLength) || header.byteLength < 0 || header.byteLength > MAX_RECORD_BYTES || typeof header.hash !== 'string' || !/^[a-f0-9]{64}$/.test(header.hash)) return null
    const chunks = []
    for (let index = 0; index < header.chunkCount; index++) {
      const chunk = await transaction.get(`${prefix}:chunk:${index}`)
      if (typeof chunk !== 'string') return null
      chunks.push(chunk)
    }
    const serialized = chunks.join('')
    if (new TextEncoder().encode(serialized).byteLength !== header.byteLength || await sha256(serialized) !== header.hash) return null
    try { return JSON.parse(serialized) } catch { return null }
  })
}

export async function deleteAuthorityRecord(storage, prefix, index, { cleanup = false } = {}) {
  if (index && (typeof index.key !== 'string' || typeof index.value !== 'string' || !index.key || !index.value)) throw new TypeError('Authority room index requires a key and value')
  return storage.transaction(async transaction => {
    const header = await transaction.get(`${prefix}:head`)
    let rowsWritten = header === undefined ? 0 : 1
    if (header?.formatVersion === FORMAT_VERSION && Number.isInteger(header.chunkCount) && header.chunkCount > 0 && header.chunkCount <= 128) {
      rowsWritten += header.chunkCount
    }
    let nextIndex
    let indexNeedsWrite = false
    if (index) {
      const currentIndex = await transaction.get(index.key)
      if (Array.isArray(currentIndex)) {
        nextIndex = currentIndex.filter(value => value !== index.value)
        if (nextIndex.length !== currentIndex.length) { indexNeedsWrite = true; rowsWritten++ }
      }
    }
    const budget = await reserveAuthorityWriteBudget(transaction, rowsWritten, { cleanup })
    if (header !== undefined) await transaction.delete(`${prefix}:head`)
    if (header?.formatVersion === FORMAT_VERSION && Number.isInteger(header.chunkCount) && header.chunkCount > 0 && header.chunkCount <= 128) {
      for (let index = 0; index < header.chunkCount; index++) await transaction.delete(`${prefix}:chunk:${index}`)
    }
    if (index && indexNeedsWrite) await transaction.put({ [index.key]: nextIndex })
    return { rowMutations: rowsWritten, budgetRowWrites: 1, dailyBudget: budget }
  })
}

export function isAuthorityRecordHeader(value) {
  return Boolean(value && typeof value === 'object' && value.formatVersion === FORMAT_VERSION && Number.isInteger(value.chunkCount) && value.chunkCount >= 1 && value.chunkCount <= 128)
}
