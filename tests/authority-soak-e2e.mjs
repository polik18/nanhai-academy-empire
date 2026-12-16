import { spawn } from 'node:child_process'

const duration = Number(process.env.AUTHORITY_SOAK_MS || 300_000)
if (!Number.isFinite(duration) || duration < 30_000) throw new Error('AUTHORITY_SOAK_MS 必須至少為 30000 毫秒')

const child = spawn(process.execPath, ['tests/authority-worker-e2e.mjs'], {
  cwd: process.cwd(),
  env: { ...process.env, AUTHORITY_SOAK_MS: String(duration) },
  stdio: 'inherit'
})

child.on('error', error => { throw error })
const [code, signal] = await new Promise(resolve => child.once('exit', (exitCode, exitSignal) => resolve([exitCode, exitSignal])))
if (code !== 0) process.exitCode = code ?? 1
if (signal) throw new Error(`Authority soak process stopped by ${signal}`)
