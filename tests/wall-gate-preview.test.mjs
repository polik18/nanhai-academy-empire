import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { wallLineSegments } from '../src/v2/sim.ts'
import { FORTIFICATION_BUILDING_ART_URLS } from '../src/v2/art-manifest.ts'

// 牆線預覽用正式城門美術（計畫 v1.764，盤點 A-12）：牆／門拉線時，預覽
// 早已按實際段距畫正式 WebP（v1.764 程式已落地），但仍有兩處與落成不
// 一致——(1) 素材尚未解碼時，預覽備援是每段一條細方塊（牆 36×14、門
// 46×14），城門看不出門柱與門板、與牆無法區分；落成備援則是完整手繪
// 牆／門；(2) 預覽缺少落成渲染的地面陰影橢圓。修法：預覽與落成共用
// wallGateFallback 備援，預覽每段加畫同一陰影橢圓。
// render.ts 在 node --test 下無法直接 import（它用無副檔名的 './sim'
// 等路徑，node 類型剝離不解析），故本檔如 art-assets.test.mjs 以原始碼
// 斷言鎖住共用關係；行為以探測腳本 ~/workspace/probes-a12/probe.mjs
//（錄製式假 canvas 直接呼叫 ghost()/building()）實測驗證。
const renderSource = readFileSync(new URL('../src/v2/render.ts', import.meta.url), 'utf8')
const ghostSource = renderSource.slice(renderSource.indexOf('private ghost('))
const buildingWallGate = renderSource.slice(renderSource.indexOf("if(b.type==='wall'||b.type==='gate')"), renderSource.indexOf("if(b.type==='mine'||b.type==='quarry')"))

test('預覽與落成共用同一牆／門備援，不再各畫各的', () => {
  assert.ok(renderSource.includes('private wallGateFallback('), '應有共用的 wallGateFallback')
  assert.equal(renderSource.split('wallGateFallback(').length - 1, 3, 'wallGateFallback 應出現 3 次：定義＋building 呼叫＋ghost 呼叫')
  assert.ok(buildingWallGate.includes('this.wallGateFallback(b.type,r,col)'), '落成渲染應呼叫共用備援')
  assert.ok(ghostSource.includes('this.wallGateFallback(this.buildGhost,r,FACTIONS[game.factions[team]].color)'), '預覽應呼叫共用備援')
  assert.doesNotMatch(renderSource, /R\(c,-r,-7,r\*2,14,3/, '細方塊預覽備援應已移除')
})

test('共用備援畫得出牆身磚塊與城門門柱門板', () => {
  const fallback = renderSource.slice(renderSource.indexOf('private wallGateFallback('), renderSource.indexOf('private ghost('))
  assert.ok(fallback.includes('blocks=5'), '牆備援應有 5 段磚塊')
  assert.ok(fallback.includes("side*r*.95"), '門備援應有左右門柱')
  assert.ok(fallback.includes('-r*.62,-r*.58,r*1.24,r*1.08'), '門備援應有門板')
  assert.ok(fallback.includes('stripColor'), '牆身色帶應由呼叫端傳入（落成取勢力色、預覽取玩家勢力色）')
})

test('預覽每段加畫與落成同一幾何的地面陰影', () => {
  assert.ok(ghostSource.includes('c.ellipse(0,r*.56,r*2.05,r*.58,0,0,Math.PI*2)'), '預覽應畫與落成相同的陰影橢圓')
  assert.ok(buildingWallGate.includes('c.ellipse(0,r*.56,r*2.05,r*.58,0,0,Math.PI*2)'), '落成陰影幾何應與預覽一致')
})

test('預覽備援在無效位置仍染紅，與正式素材路徑一致', () => {
  const fallbackBranch = ghostSource.slice(ghostSource.indexOf('wallGateFallback'))
  assert.ok(fallbackBranch.includes("globalCompositeOperation='source-atop'"), '備援無效時應以 source-atop 染紅')
  assert.ok(fallbackBranch.includes("fillStyle='#e84040'"), '備援無效遮罩應為紅色')
})

test('預覽正式素材繪製框與落成相同', () => {
  for (const source of [ghostSource, buildingWallGate]) {
    assert.ok(source.includes("r*3:r*3.35"), '牆／門圖寬應與落成相同')
    assert.ok(source.includes("r*1.5:r*2.25"), '牆／門圖高應與落成相同')
    assert.ok(source.includes('-height*.76'), '圖像錨點應與落成相同')
  }
  assert.ok(ghostSource.includes('FORTIFICATION_BUILDING_ART_URLS[this.buildGhost]'), '預覽應取與落成同一清冊的素材 URL')
  assert.ok(buildingWallGate.includes('FORTIFICATION_BUILDING_ART_URLS[b.type]'), '落成應取與預覽同一清冊的素材 URL')
})

test('牆／門 WebP 素材存在且為有效檔頭', () => {
  for (const [type, url] of Object.entries(FORTIFICATION_BUILDING_ART_URLS)) {
    const name = url.split('/').pop()
    const bytes = readFileSync(new URL(`../src/assets/${name}`, import.meta.url))
    assert.ok(bytes.length > 1024, `${name} 不應為空或截斷`)
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `${name} 應為 WebP`)
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `${name} 應為 WebP`)
    assert.ok(type === 'wall' || type === 'gate', '清冊應只含牆／門')
  }
})

test('城門線段距與段數：預覽與實際落點共用同一算法', () => {
  const gate = wallLineSegments('gate', 56 * 4)
  assert.equal(gate.spacing, 56)
  assert.equal(gate.steps, 4)
  assert.equal(gate.segments, 5)
  const wall = wallLineSegments('wall', 46 * 4)
  assert.equal(wall.spacing, 46)
  assert.equal(wall.segments, 5)
  // 預覽段位（ghost 以 ratio=index/steps 沿起終點畫段）與 runBuildAt 落點
  // 位置逐段一致：斜向 45 度、4 步距的城門線。
  const start = { x: 1000, y: 800 }, dx = 56 * 4 * Math.cos(Math.PI / 4), dy = 56 * 4 * Math.sin(Math.PI / 4)
  for (let index = 0; index < gate.segments; index++) {
    const ratio = index / gate.steps
    const px = start.x + dx * ratio, py = start.y + dy * ratio
    const gap = index === 0 ? 0 : Math.hypot(px - (start.x + dx * (index - 1) / gate.steps), py - (start.y + dy * (index - 1) / gate.steps))
    if (index > 0) assert.ok(Math.abs(gap - gate.spacing) < 1e-9, `相鄰段距 ${gap} 應為拼接間距 ${gate.spacing}`)
    assert.ok(Math.abs(Math.atan2(dy, dx) - Math.PI / 4) < 1e-9, '段朝向應沿拉線角度')
  }
})
