import assert from 'node:assert/strict'
import test from 'node:test'
import { preJoinReportsRequest, storePreJoinReport } from '../server/signal-worker/src/prejoin-reports.mjs'

function memoryStorage() {
  const values = new Map()
  return {
    values,
    async put(key, value) { values.set(key, structuredClone(value)) },
    async transaction(callback) {
      const nextValues = new Map(values)
      const transaction = {
        async get(key) { return nextValues.get(key) },
        async put(keyOrEntries, value) {
          if (typeof keyOrEntries === 'string') {
            if (value === undefined) throw new TypeError('storage values require a key and value')
            nextValues.set(keyOrEntries, structuredClone(value))
            return
          }
          if (!keyOrEntries || typeof keyOrEntries !== 'object' || Array.isArray(keyOrEntries)) throw new TypeError('storage entries must be an object')
          for (const [key, entryValue] of Object.entries(keyOrEntries)) nextValues.set(key, structuredClone(entryValue))
        },
        async delete(key) { return nextValues.delete(key) },
      }
      const result = await callback(transaction)
      values.clear()
      for (const [key, entryValue] of nextValues) values.set(key, entryValue)
      return result
    },
    async list({ prefix, reverse, limit }) {
      const entries = [...values.entries()].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b))
      if (reverse) entries.reverse()
      return new Map(entries.slice(0, limit))
    }
  }
}

test('檢舉讀取端點未設定管理憑證時回 503', async () => {
  const response = await preJoinReportsRequest(new Request('https://worker.test/prejoin-reports'), {}, memoryStorage())
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('檢舉讀取只接受管理憑證與 GET，且限制查詢數量', async () => {
  const storage = memoryStorage()
  const env = { REPORT_REVIEW_TOKEN: 'a-secret-review-token' }
  const request = (path, method = 'GET', token = 'a-secret-review-token') => new Request(`https://worker.test${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {} })

  assert.equal((await preJoinReportsRequest(request('/prejoin-reports', 'GET', 'wrong'), env, storage)).status, 401)
  assert.equal((await preJoinReportsRequest(request('/prejoin-reports', 'POST'), env, storage)).status, 405)
  assert.equal((await preJoinReportsRequest(request('/prejoin-reports?limit=201'), env, storage)).status, 400)
  assert.equal((await preJoinReportsRequest(request('/prejoin-reports?limit=0'), env, storage)).status, 400)
})

test('檢舉以時間排序保存並且唯讀回傳最晚指定數量', async () => {
  const storage = memoryStorage()
  const first = { reportId: 'r1', code: 'ABC234', visitorId: 'v1', reporterRole: 'visitor', category: 'spam', createdAt: 100 }
  const second = { reportId: 'r2', code: 'ABC234', visitorId: 'v1', reporterRole: 'host', category: 'other', createdAt: 200 }
  await storePreJoinReport(storage, first)
  await storePreJoinReport(storage, second)
  const response = await preJoinReportsRequest(new Request('https://worker.test/prejoin-reports?limit=1', { headers: { authorization: 'Bearer a-secret-review-token' } }), { REPORT_REVIEW_TOKEN: 'a-secret-review-token' }, storage)
  const result = await response.json()
  assert.equal(response.status, 200)
  assert.deepEqual(result.reports, [second])
  assert.equal(result.count, 1)
  assert.equal(result.retentionDays, 30)
})
