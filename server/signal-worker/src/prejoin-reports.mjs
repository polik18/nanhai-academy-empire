import { reserveAuthorityWriteBudget } from './authority-storage.mjs'

const REPORT_PREFIX = 'nanhai-prejoin-report:v1:'
const REPORT_TTL_SECONDS = 30 * 24 * 60 * 60
const MAX_REPORTS_PER_READ = 200

export function preJoinReportKey(reportId, createdAt) {
  return `${REPORT_PREFIX}${String(createdAt).padStart(13, '0')}:${reportId}`
}

export async function storePreJoinReport(storage, report, budgetOptions) {
  const budget = await storage.transaction(async transaction => {
    const reservation = await reserveAuthorityWriteBudget(transaction, 1, budgetOptions)
    await transaction.put(preJoinReportKey(report.reportId, report.createdAt), report, { expirationTtl: REPORT_TTL_SECONDS })
    return reservation
  })
  return { rowMutations: 1, budgetRowWrites: 1, dailyBudget: budget }
}

async function equalSecret(expected, supplied) {
  if (typeof expected !== 'string' || !expected || typeof supplied !== 'string' || !supplied) return false
  const encoder = new TextEncoder()
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
    crypto.subtle.digest('SHA-256', encoder.encode(supplied))
  ])
  const a = new Uint8Array(left), b = new Uint8Array(right)
  let difference = 0
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index]
  return difference === 0
}

export async function preJoinReportsRequest(request, env, storage) {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET', 'cache-control': 'no-store' } })
  if (typeof env.REPORT_REVIEW_TOKEN !== 'string' || !env.REPORT_REVIEW_TOKEN) {
    return Response.json({ error: 'Pre-join report review is not configured' }, { status: 503, headers: { 'cache-control': 'no-store' } })
  }
  const authorization = request.headers.get('Authorization') || ''
  const supplied = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!await equalSecret(env.REPORT_REVIEW_TOKEN, supplied)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'cache-control': 'no-store' } })
  }
  const rawLimit = new URL(request.url).searchParams.get('limit')
  const requestedLimit = rawLimit === null ? 100 : Number(rawLimit)
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > MAX_REPORTS_PER_READ) {
    return Response.json({ error: `limit must be an integer from 1 to ${MAX_REPORTS_PER_READ}` }, { status: 400, headers: { 'cache-control': 'no-store' } })
  }
  const entries = await storage.list({ prefix: REPORT_PREFIX, reverse: true, limit: requestedLimit })
  const reports = [...entries.values()]
  return Response.json({ reports, count: reports.length, retentionDays: 30 }, { headers: { 'cache-control': 'no-store' } })
}
