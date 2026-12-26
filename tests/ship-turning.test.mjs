import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame, coastDistance, isLandAt } from '../src/v2/sim.ts'

// 21 項「航母與船艦轉向／脫困」回歸測試（v1.789）。
// 背景：海峽地圖北岸有一處向南凸出的波浪岸線，航母（船長 312、轉彎半徑 156）
// 沿岸東行或掉頭時，船頭斜角會讓掃掠淨距超過岸距：前進步伐不合法、倒退往岸邊
// 走、轉舵掃掠又擋住改向，船面對著目標卻原地凍結；直接航線也因岸距細波擺動
// 在邊界上反覆合法／不合法，只能前進一格、倒退兩格地蠕行。
// 驗證方式：以 game.command 下令、game.update 推進，斷言船在時限內抵達（以遊戲
// 本身的抵達門檻為準：航母 gap=5 時 arrivalGap=39）、抵達前零凍結 tick，且全程
// 船身中心不入陸。
const ARRIVAL_TICKS = 3000

function sail(label, type, sx, sy, heading, tx, ty, maxTicks) {
  const game = new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'strait', 'easy', true)
  game.units = []
  const unit = game.spawnUnit(0, type, sx, sy)
  unit.heading = heading
  assert.equal(game.command(tx, ty, 0, [unit.id]), true, `${label}: command should accept the order`)
  const target = { ...unit.target }
  let arrivedAt = -1, frozenTicks = 0, minCoast = Infinity
  for (let tick = 0; tick < maxTicks; tick++) {
    const before = { x: unit.x, y: unit.y }
    game.update(0.05)
    const step = Math.hypot(unit.x - before.x, unit.y - before.y)
    assert.ok(!isLandAt('strait', unit.x, unit.y), `${label}: hull center must stay in water at tick ${tick} (${unit.x.toFixed(0)},${unit.y.toFixed(0)})`)
    minCoast = Math.min(minCoast, coastDistance('strait', unit.x, unit.y))
    if (step < 0.01) frozenTicks++
    if (!unit.target || Math.hypot(unit.x - target.x, unit.y - target.y) <= 40) { arrivedAt = tick; break }
  }
  return { arrivedAt, frozenTicks, minCoast, final: { x: unit.x, y: unit.y } }
}

test('航母在海峽凸岸掉頭向西應抵達，不凍結（21 項）', () => {
  const result = sail('carrier U-turn west', 'carrier', 1500, 1700, 0, 1100, 1700, ARRIVAL_TICKS)
  assert.notEqual(result.arrivedAt, -1, `carrier should arrive west, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
  assert.equal(result.frozenTicks, 0, `carrier should not freeze before arrival (frozen ${result.frozenTicks} ticks)`)
})

test('航母沿凸岸東行應抵達，不蠕行（21 項）', () => {
  const result = sail('carrier east straight', 'carrier', 1500, 1700, 0, 2000, 1700, ARRIVAL_TICKS)
  assert.notEqual(result.arrivedAt, -1, `carrier should arrive east, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
  assert.equal(result.frozenTicks, 0, `carrier should not freeze before arrival (frozen ${result.frozenTicks} ticks)`)
  assert.ok(result.arrivedAt < 900, `carrier should cross the bulge at full speed, arrived at tick ${result.arrivedAt}`)
})

test('航母在更貼岸的水線東行也應抵達（21 項）', () => {
  const result = sail('carrier east y=1650', 'carrier', 1500, 1650, 0, 2000, 1650, ARRIVAL_TICKS)
  assert.notEqual(result.arrivedAt, -1, `carrier should arrive east from y=1650, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
  assert.equal(result.frozenTicks, 0, `carrier should not freeze before arrival (frozen ${result.frozenTicks} ticks)`)
})

test('航母南向深水應抵達（21 項）', () => {
  const result = sail('carrier south', 'carrier', 1500, 1700, 0, 1500, 1900, ARRIVAL_TICKS)
  assert.notEqual(result.arrivedAt, -1, `carrier should arrive south, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
  assert.equal(result.frozenTicks, 0, `carrier should not freeze before arrival (frozen ${result.frozenTicks} ticks)`)
})

test('戰艦與裝甲艦在凸岸掉頭應抵達（21 項）', () => {
  for (const type of ['warship', 'armoredship']) {
    const result = sail(`${type} U-turn west`, type, 1500, 1700, 0, 1100, 1700, ARRIVAL_TICKS)
    assert.notEqual(result.arrivedAt, -1, `${type} should arrive west, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
    assert.equal(result.frozenTicks, 0, `${type} should not freeze before arrival`)
  }
})

test('運輸船沿凸岸東行應抵達（21 項）', () => {
  const result = sail('transport east straight', 'transport', 1500, 1700, 0, 2000, 1700, ARRIVAL_TICKS)
  assert.notEqual(result.arrivedAt, -1, `transport should arrive east, final=${result.final.x.toFixed(0)},${result.final.y.toFixed(0)}`)
  assert.equal(result.frozenTicks, 0, `transport should not freeze before arrival`)
})
