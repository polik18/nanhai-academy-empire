import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// B-2 核倒數期間保持撤離飛行（盤點 A-6，v1.772）：B-2 到達核打擊位置後
// 進入 10 秒倒數，倒數期間應持續撤離飛行、遠離爆心，而非停在半空。
// 本輪修的三個未收斂案例（皆為實測定位）：
// （一）撤離軌道圓心未防爆偏移：軌道以整補點（或待命中心）為圓心、
// 半徑 230，落點離圓心不到 490 時軌道切進致死半徑 260——無機場、
// 倒數開始時距落點 337，B-2 繞倒數開始位置一圈、引爆時回到近側 255
// 而被自己的核爆炸死。修法：圓心沿「落點→圓心」方向外移，使圓心距
// 落點 ≥ 軌道半徑＋致死半徑＋40（=530），整圈軌道距落點 ≥300。
// （二）末 8 秒進場分段把 B-2 拉回爆心：落點在整補點 300 外時進場分
// 段照常啟用，但 B-2 是從位移後的撤離軌道回頭接近進場點，進場方向
// 不利，固定翼以轉彎半徑 200 繞進場點打轉時切進爆心（S2／D=100 幾
// 何引爆時距爆心 76／154）。修法有二：落點在整補點致死＋40 內時整
// 段倒數留在偏移撤離軌道上；西側進場點是掉頭分段、掉頭包絡可達轉彎
// 直徑 400 外，西側點距爆心 ≤ 致死＋轉彎直徑＋40（=700）時擋下進
// 場（D=325–375 實測引爆時 165–220 而炸死，且隨相位翻轉）。
// （三）倒數期間 B-2 在軌道圓內時向外螺旋：機場在倒數中段被毀、待命
// 中心設在當下位置，B-2 正好在圓心，相對相位軌道點讓它繞出約 400
// 半徑的大弧切進爆心（P1：圓心距爆心 587、軌道近側 357 安全，但
// B-2 螺旋到 194 而炸死）。修法：倒數最後 5 秒、圓內時改用遠離爆
// 心側的軌道角，先飛到遠側再接正常盤旋；已在遠側（圓心角差 <0.6）
// 時交回正常盤旋、繼續飛行（遠側點是固定點，否則 B-2 到了會停駐
// 2.7 秒不動）。最後 5 秒才生效：前段倒數與停戰凍結（倒數凍在 8 秒
// 以上）完全不受影響，正常盤旋相位不被打亂（整圓全程生效曾使 S6
// 停戰迴歸引爆時 175 而炸死）。
// 倒數、攔截窗口、爆炸落點及核彈狀態不變；爆炸後仍續接返航／待命流程。
const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const drain = (game) => { game.events = [] }
const waitUntil = (game, cond, maxSeconds) => {
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    game.update(.05)
    if (tick % 200 === 0) drain(game)
    if (cond()) return tick / 20
  }
  return -1
}

// 機場 (600,600)、已裝彈 B-2 (500,700)、敵方箭塔為目標，下攻擊令。
// 引爆時距爆心以「爆炸當 tick 前一刻的位置」量測（爆炸當 tick B-2 不移動）。
const setup = (towerX, towerY, opts = {}) => {
  const game = makeGame()
  game.era[0] = 4
  if (!opts.noAirfield) game.spawnBuilding(0, 'airfield', 600, 600, true)
  if (opts.dummy) game.spawnUnit(0, 'worker', 300, 300)
  const u = game.spawnUnit(0, 'b2', opts.b2?.x ?? 500, opts.b2?.y ?? 700)
  u.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 1
  const target = game.spawnBuilding(1, 'tower', towerX, towerY, true)
  game.command(towerX, towerY, 0, [u.id])
  u.airFlightRemaining = 108
  return { game, u, target }
}

// 跑到引爆，回傳倒數開始時間、引爆時間、引爆時距爆心、總位移、零位移 tick 數。
const runToBoom = (game, u, target, maxSeconds = 60) => {
  let cdStart = -1, boomAt = -1, dAimAtBoom = null, totalDisp = 0, zeroTicks = 0
  let prev = null
  for (let tick = 0; tick < maxSeconds * 20; tick++) {
    const before = { x: u.x, y: u.y }
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) cdStart = tick / 20
    if (cdStart >= 0 && boomAt < 0) {
      const disp = D(before, u)
      totalDisp += disp
      if (disp < 0.5) zeroTicks++
    }
    if (game.events.some(e => e.type === 'nuclear-explosion')) {
      if (boomAt < 0) { boomAt = tick / 20; dAimAtBoom = D(before, target) }
      drain(game)
    }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
    prev = before
  }
  return { cdStart, boomAt, dAimAtBoom, totalDisp, zeroTicks }
}

test('基準倒數撤離：倒數期間持續飛行、引爆時距爆心 300 以上並存活', () => {
  const { game, u, target } = setup(1000, 1000)
  const m = runToBoom(game, u, target)
  assert.ok(m.cdStart >= 0, 'B-2 應啟動核倒數')
  assert.ok(m.boomAt >= 0, '倒數應完成並引爆')
  assert.ok(m.boomAt - m.cdStart >= 9.5 && m.boomAt - m.cdStart <= 10.5, `倒數應耗時 10 秒，實際 ${(m.boomAt - m.cdStart).toFixed(1)} 秒`)
  assert.ok(m.totalDisp > 1400, `倒數期間應持續飛行（總位移約 1540），實際 ${m.totalDisp.toFixed(0)}`)
  assert.ok(m.zeroTicks <= 3, `倒數期間不應長時間停駐（零位移 tick 應只有倒數開始與引爆當 tick），實際 ${m.zeroTicks}`)
  assert.ok((m.dAimAtBoom ?? 0) >= 300, `引爆時應在設計安全線 300 外，實際 ${m.dAimAtBoom?.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活')
})

test('無機場近處倒數：撤離軌道防爆偏移，引爆時距爆心 300 以上並存活', () => {
  const { game, u, target } = setup(1000, 1000, { noAirfield: true, b2: { x: 900, y: 900 } })
  const m = runToBoom(game, u, target)
  assert.ok(m.boomAt >= 0, '無機場時倒數仍應完成並引爆')
  assert.ok(m.totalDisp > 1400, `倒數期間應持續飛行，實際 ${m.totalDisp.toFixed(0)}`)
  assert.ok((m.dAimAtBoom ?? 0) >= 300, `引爆時應在設計安全線 300 外，實際 ${m.dAimAtBoom?.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活（修復前引爆時距爆心 255 而炸死）')
})

test('落點緊貼機場：進場分段被擋、留在偏移撤離軌道上，引爆時存活', () => {
  const { game, u, target } = setup(760, 660)
  const m = runToBoom(game, u, target)
  assert.ok(m.boomAt >= 0, '倒數應完成並引爆')
  assert.ok((m.dAimAtBoom ?? 0) >= 300, `引爆時應在設計安全線 300 外，實際 ${m.dAimAtBoom?.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活（修復前引爆時距爆心 76 而炸死）')
})

test('西側進場點掉頭包絡：落點在整補點東側 350 處，兩種盤旋方向都存活', () => {
  for (const dummy of [false, true]) {
    const { game, u, target } = setup(1027, 600, { dummy })
    const m = runToBoom(game, u, target)
    assert.ok(m.boomAt >= 0, `dummy=${dummy} 時倒數應完成並引爆`)
    assert.ok((m.dAimAtBoom ?? 0) >= 300, `dummy=${dummy} 時引爆時應在設計安全線 300 外，實際 ${m.dAimAtBoom?.toFixed(0)}`)
    assert.ok(u.hp > 0, `dummy=${dummy} 時引爆後 B-2 應存活（修復前正常 id 引爆時距爆心 165 而炸死）`)
  }
})

test('倒數中段機場被毀：剩 5 秒時機場被毀，B-2 飛向遠側、引爆時存活', () => {
  const { game, u, target } = setup(1000, 1000)
  const field = game.buildings.find(b => b.team === 0 && b.type === 'airfield')
  let destroyed = false
  let cdStart = -1, boomAt = -1, dAimAtBoom = null
  for (let tick = 0; tick < 20 * 60; tick++) {
    const before = { x: u.x, y: u.y }
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) cdStart = tick / 20
    if (cdStart >= 0 && !destroyed && u.nuclearCountdown <= 5.0001) {
      game.damage(field, 99999, 'bomber', 1)
      destroyed = true
    }
    if (game.events.some(e => e.type === 'nuclear-explosion')) {
      if (boomAt < 0) { boomAt = tick / 20; dAimAtBoom = D(before, target) }
      drain(game)
    }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
  }
  assert.equal(destroyed, true, '機場應在倒數剩 5 秒時被摧毀')
  assert.ok(boomAt >= 0, '機場被毀時倒數仍應完成並引爆')
  assert.ok((dAimAtBoom ?? 0) >= 300, `引爆時應在設計安全線 300 外，實際 ${dAimAtBoom?.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活（修復前引爆時距爆心 218 而炸死）')
})

test('停戰凍結倒數：停戰中倒數凍結、B-2 持續飛行，停戰結束後引爆時存活', () => {
  const { game, u, target } = setup(1000, 1000)
  let cdStart = -1, cdAtCeasefire = -1, boomAt = -1, dAimAtBoom = null, frozenOk = true, ceasefireStarted = false
  let ceasefireDisp = 0, ceasefireTicks = 0, prev = null
  for (let tick = 0; tick < 20 * 120; tick++) {
    const before = { x: u.x, y: u.y }
    game.update(.05)
    if (u.nuclearCountdown !== undefined && cdStart < 0) {
      cdStart = tick / 20
      ceasefireStarted = game.startCeasefire(0, 30)
      cdAtCeasefire = u.nuclearCountdown
    }
    if (ceasefireStarted && cdStart >= 0 && boomAt < 0 && game.isCeasefireActive()) {
      ceasefireDisp += D(before, u)
      ceasefireTicks++
      if (u.nuclearCountdown !== undefined && Math.abs(u.nuclearCountdown - cdAtCeasefire) > 0.06) frozenOk = false
    }
    if (game.events.some(e => e.type === 'nuclear-explosion')) {
      if (boomAt < 0) { boomAt = tick / 20; dAimAtBoom = D(before, target) }
      drain(game)
    }
    if (boomAt >= 0) break
    if (tick % 400 === 0) drain(game)
    prev = before
  }
  assert.equal(ceasefireStarted, true, '停戰應啟動')
  assert.equal(frozenOk, true, '停戰期間核倒數應凍結')
  assert.ok(ceasefireDisp > 4000, `停戰凍結倒數期間 B-2 應持續飛行（30 秒約 4620），實際 ${ceasefireDisp.toFixed(0)}`)
  assert.ok(boomAt >= 0, '停戰結束後倒數應恢復並引爆')
  assert.ok((dAimAtBoom ?? 0) >= 300, `引爆時應在設計安全線 300 外，實際 ${dAimAtBoom?.toFixed(0)}`)
  assert.ok(u.hp > 0, '引爆後 B-2 應存活')
})

test('第二次核打擊：整補裝回核彈後再次出擊，引爆時存活', () => {
  // 兩枚彈藥、兩座塔預先建好（第二座在 (1400,1200)，遠離第一爆焦土）；
  // 裝回核彈且 nuclearReloadRemaining 清除後才下第二道令（probe3 P2 流程）。
  const game = makeGame()
  game.era[0] = 4
  game.spawnBuilding(0, 'airfield', 600, 600, true)
  const u = game.spawnUnit(0, 'b2', 500, 700)
  u.nuclearBombLoaded = true
  game.nuclearWarheads[0] = 2
  const t1 = game.spawnBuilding(1, 'tower', 1000, 1000, true)
  const t2 = game.spawnBuilding(1, 'tower', 1400, 1200, true)
  game.command(t1.x, t1.y, 0, [u.id])
  u.airFlightRemaining = 108
  let booms = 0, secondCd = -1, secondBoomAt = -1, dAim2 = null, reloaded = false, secondOrdered = false
  for (let tick = 0; tick < 20 * 600; tick++) {
    const before = { x: u.x, y: u.y }
    game.update(.05)
    if (game.events.some(e => e.type === 'nuclear-explosion')) {
      booms++
      if (booms === 2 && secondBoomAt < 0) { secondBoomAt = tick / 20; dAim2 = D(before, t2) }
      drain(game)
    }
    if (booms === 1 && u.nuclearBombLoaded === true && u.nuclearReloadRemaining === undefined && !reloaded) {
      reloaded = true
      game.command(t2.x, t2.y, 0, [u.id])
      secondOrdered = true
    }
    if (u.nuclearCountdown !== undefined && booms === 1 && secondCd < 0) secondCd = tick / 20
    if (booms >= 2) break
    if (tick % 400 === 0) drain(game)
  }
  assert.equal(booms, 2, '應完成兩次核爆')
  assert.equal(reloaded, true, '第一次爆炸後應整補裝回核彈')
  assert.equal(secondOrdered, true, '裝回核彈後應再下令打第二座塔')
  assert.ok(secondCd >= 0, '第二次倒數應啟動')
  assert.ok((dAim2 ?? 0) >= 300, `第二次引爆時應在設計安全線 300 外，實際 ${dAim2?.toFixed(0)}`)
  assert.ok(u.hp > 0, '第二次引爆後 B-2 應存活')
})
