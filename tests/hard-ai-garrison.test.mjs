import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

// 困難 AI 守軍配置（盤點 A-18，v1.777）：困難 AI 依威脅耐久與反制效率
// 分派守軍——重型威脅應分到更多守軍、多點威脅應按需分配、反制兵種
// 應優先對上被克制的敵人；神父不是作戰單位，不得編入守軍／出擊部隊；
// 空中威脅應分派給打得到的防空砲車（自由追擊、不設守點），地面單位
// 不得追轟炸機，海上威脅另走海軍路徑、不拉陸軍守軍。
const makeGame = (difficulty = 'hard') => {
  const game = new RTSGame('jianguo', 'guoyu', true, 2, [1], undefined, 'lowland', difficulty, false)
  const hq = game.buildings.find(b => b.team === 1 && b.type === 'hq')
  game.units = []
  return { game, hq }
}
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const assignments = game => game.units.filter(u => u.team === 1 && u.targetId != null && (u.behavior === 'defense' || u.behavior === 'attack'))

test('困難 AI 應按威脅耐久加派守軍：巨神兵分到的守軍多於步兵', () => {
  const { game, hq } = makeGame('hard')
  const mech = game.spawnUnit(0, 'giant-mech', hq.x - 200, hq.y + 40)
  const inf = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y - 60)
  for (let i = 0; i < 10; i++) game.spawnUnit(1, 'infantry', hq.x + 100 + i * 20, hq.y)
  game.aiTurn(1)
  const a = assignments(game)
  const onMech = a.filter(u => u.targetId === mech.id).length
  const onInf = a.filter(u => u.targetId === inf.id).length
  assert.equal(a.length, 10, '困難上限 10 名守軍應全數分派')
  assert.ok(onMech > onInf, `重型威脅應分到更多守軍，實際巨神兵 ${onMech}、步兵 ${onInf}`)
})

test('標準 AI 仍用輪流分派，不按耐久加派', () => {
  const { game, hq } = makeGame('standard')
  const mech = game.spawnUnit(0, 'giant-mech', hq.x - 200, hq.y + 40)
  const inf = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y - 60)
  for (let i = 0; i < 10; i++) game.spawnUnit(1, 'infantry', hq.x + 100 + i * 20, hq.y)
  game.aiTurn(1)
  const a = assignments(game)
  assert.equal(a.length, 7, '標準上限 7 名守軍應全數分派')
  assert.ok(Math.abs(a.filter(u => u.targetId === mech.id).length - a.filter(u => u.targetId === inf.id).length) <= 1,
    '標準輪流分派不應像困難那樣向重型威脅傾斜')
})

test('困難 AI 多點遭襲時守軍應分到兩處據點', () => {
  const { game, hq } = makeGame('hard')
  const mine = game.spawnBuilding(1, 'mine', hq.x + 700, hq.y, true)
  const t1 = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
  const t2 = game.spawnUnit(0, 'infantry', mine.x + 150, mine.y)
  for (let i = 0; i < 8; i++) game.spawnUnit(1, 'infantry', hq.x + 100 + i * 20, hq.y)
  game.aiTurn(1)
  const a = assignments(game)
  assert.ok(a.some(u => u.targetId === t1.id), '主城威脅應有守軍')
  assert.ok(a.some(u => u.targetId === t2.id), '礦坑威脅應有守軍')
})

test('困難 AI 反制分派：騎兵威脅分到的守軍不少於步兵威脅', () => {
  const { game, hq } = makeGame('hard')
  const cav = game.spawnUnit(0, 'cavalry', hq.x - 220, hq.y + 40)
  const inf = game.spawnUnit(0, 'infantry', hq.x - 220, hq.y - 60)
  for (let i = 0; i < 4; i++) game.spawnUnit(1, 'infantry', hq.x + 100 + i * 20, hq.y + 20)
  for (let i = 0; i < 4; i++) game.spawnUnit(1, 'archer', hq.x + 100 + i * 20, hq.y - 20)
  game.aiTurn(1)
  const a = assignments(game)
  const onCav = a.filter(u => u.targetId === cav.id).length
  const onInf = a.filter(u => u.targetId === inf.id).length
  assert.ok(onCav >= onInf, `騎兵威脅應至少分到與步兵威脅相同的守軍，實際 ${onCav} 比 ${onInf}`)
})

test('神父不得編入守軍：受威脅時仍留守治療，不被刪掉', () => {
  const { game, hq } = makeGame('hard')
  const church = game.spawnBuilding(1, 'church', hq.x + 150, hq.y, true)
  const wounded = game.spawnUnit(1, 'infantry', hq.x + 100, hq.y)
  wounded.hp = 30
  const priest = game.spawnUnit(1, 'priest', church.x, church.y + 50)
  priest.targetId = church.id
  priest.healingTargetId = wounded.id
  const threat = game.spawnUnit(0, 'infantry', hq.x - 200, hq.y)
  game.spawnUnit(1, 'infantry', hq.x + 120, hq.y)
  game.aiTurn(1)
  assert.notEqual(priest.behavior, 'defense', '神父不得掛防禦行為')
  assert.equal(priest.targetId, church.id, '神父應留守教堂，不被改派去打威脅')
  assert.equal(priest.guardPoint, undefined, '神父不得取得守點')
  step(game, 5)
  assert.ok(game.units.some(u => u.id === priest.id), '神父不得在 aiTurn 後被治療流程刪掉')
  assert.ok(wounded.hp > 100, `傷兵應持續受治療，實際 ${wounded.hp.toFixed(1)} / ${wounded.maxHp}`)
  assert.ok(game.units.some(u => u.id === threat.id), '威脅仍應存在（對照用）')
})

test('神父不得編入出擊部隊：無威脅時也不得下出擊令', () => {
  const { game, hq } = makeGame('hard')
  const church = game.spawnBuilding(1, 'church', hq.x + 150, hq.y, true)
  const wounded = game.spawnUnit(1, 'infantry', hq.x + 100, hq.y)
  wounded.hp = 30
  const priest = game.spawnUnit(1, 'priest', church.x, church.y + 50)
  priest.targetId = church.id
  priest.healingTargetId = wounded.id
  game.aiTurn(1)
  assert.equal(priest.targetId, church.id, '無威脅時神父也應留守教堂')
  step(game, 2)
  assert.ok(game.units.some(u => u.id === priest.id), '神父不得在 aiTurn 後消失')
})

test('空中威脅應分派給防空砲車自由追擊，地面單位不得追轟炸機', () => {
  const { game, hq } = makeGame('hard')
  const bomber = game.spawnUnit(0, 'bomber', hq.x - 200, hq.y)
  const aa = game.spawnUnit(1, 'aa-vehicle', hq.x + 100, hq.y)
  const inf = game.spawnUnit(1, 'infantry', hq.x + 130, hq.y)
  const archer = game.spawnUnit(1, 'archer', hq.x + 160, hq.y)
  game.aiTurn(1)
  assert.equal(aa.targetId, bomber.id, '防空砲車應被分派去攔轟炸機')
  assert.equal(aa.behavior, 'attack', '對空不設守點，砲車自由追擊（守點會把它釘在原地追不上時速 128 的轟炸機）')
  assert.equal(aa.guardPoint, undefined, '對空不得設守點')
  assert.equal(inf.targetId, null, '步兵打不到空軍，不得分派')
  assert.equal(archer.targetId, null, '弓兵打不到空軍，不得分派')
})

test('武器射程外的空中威脅不應拉走防空砲車', () => {
  const { game, hq } = makeGame('hard')
  game.spawnUnit(0, 'bomber', hq.x - 500, hq.y)
  const aa = game.spawnUnit(1, 'aa-vehicle', hq.x + 100, hq.y)
  game.aiTurn(1)
  assert.equal(aa.targetId, null, '500 外的轟炸機不在武器射程內，不得分派')
})

test('海上威脅不拉陸軍守軍（另走海軍路徑）', () => {
  const { game, hq } = makeGame('hard')
  const dock = game.spawnBuilding(1, 'dock', hq.x + 400, hq.y + 300, true)
  game.spawnUnit(0, 'warship', dock.x + 250, dock.y + 150)
  for (let i = 0; i < 4; i++) game.spawnUnit(1, 'cannon', hq.x + 100 + i * 20, hq.y)
  game.aiTurn(1)
  assert.equal(assignments(game).length, 0, '戰艦威脅不得分派陸軍守軍去追')
})

test('空襲實戰：兩架防空砲車應在 60 秒內擊落轟炸機、主城存活', () => {
  const { game, hq } = makeGame('hard')
  const bomber = game.spawnUnit(0, 'bomber', hq.x - 400, hq.y)
  bomber.behavior = 'attack'
  bomber.targetId = hq.id
  game.spawnUnit(1, 'aa-vehicle', hq.x + 100, hq.y)
  game.spawnUnit(1, 'aa-vehicle', hq.x + 130, hq.y + 40)
  for (let i = 0; i < 4; i++) game.spawnUnit(1, 'infantry', hq.x + 100 + i * 20, hq.y - 40)
  step(game, 60)
  assert.ok(!game.units.some(u => u.id === bomber.id), '轟炸機應在 60 秒內被擊落')
  assert.ok(hq.hp > 0, `主城應存活，實際 ${hq.hp.toFixed(0)}`)
})
