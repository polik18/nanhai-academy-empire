import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { FACTIONS, factionBonusDetails } from '../src/v2/sim.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const checkOnly = process.argv.includes('--check')
const rows = Object.entries(FACTIONS)
const description = rows.map(([id, faction]) => `${faction.name}${factionBonusDetails(id)}`).join('；')

const blocks = new Map([
  ['README.md', `- 三勢力被動：${description}。此行由 \`src/v2/sim.ts\` 的 \`FACTIONS\` 生成，平衡報告同步自同一來源；更新執行 \`npm run docs:balance\`。詳見 [平衡紀錄](docs/balance-report.md)。`],
  ['docs/balance-report.md', `| 勢力 | 目前被動 |\n|---|---|\n${rows.map(([id, faction]) => `| ${faction.name} | ${factionBonusDetails(id)} |`).join('\n')}\n\n勢力被動的唯一數值來源為 \`src/v2/sim.ts\` 的 \`FACTIONS\`；執行 \`npm run docs:balance\` 同步本表與 README。`]
])

const updates = []
for (const [relativePath, body] of blocks) {
  const path = new URL(relativePath, `file://${root}/`)
  const source = await readFile(path, 'utf8')
  const marker = /<!-- faction-balance:start -->[\s\S]*?<!-- faction-balance:end -->/g
  const matches = source.match(marker) ?? []
  if (matches.length !== 1) throw new Error(`${relativePath}: expected exactly one faction-balance marker block`)
  const next = source.replace(marker, `<!-- faction-balance:start -->\n${body}\n<!-- faction-balance:end -->`)
  if (checkOnly && next !== source) throw new Error(`${relativePath}: faction balance docs are out of date; run npm run docs:balance`)
  updates.push([path, next])
}

if (!checkOnly) for (const [path, next] of updates) await writeFile(path, next)
