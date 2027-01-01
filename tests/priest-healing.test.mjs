// 神父單位治療流程（v1.755，盤點 A-17）：教堂只為教堂 230 內的陸上傷兵
// 派神父；治療對象在治療中失效（離開教堂範圍、登船、進防空洞、落入焦
// 土、死亡）或教堂被毀時，神父即撤回，教堂下一 tick 可為下一個有效傷
// 兵重派，不會被一名永遠治不到的傷兵佔住唯一神父名額。
// 兩處修復：(1) 派發與治療中皆以同一條件驗證傷兵（陸域、未登船、未進
// 防空洞、不在焦土、仍在教堂 230 內）；(2) v1.755 把神父改為獨立 priest
// 單位後，tests/v2.test.mjs 的教堂測試仍找 unit.healer，基線即失敗，
// 本檔以 type==='priest' 鎖住獨立單位身份。
import test from 'node:test'
import assert from 'node:assert/strict'
import { RTSGame } from '../src/v2/sim.ts'

const makeGame = () => new RTSGame('jianguo', 'guoyu', false, 2, [], undefined, 'lowland', 'easy', true)
const step = (game, seconds) => { for (let i = 0; i < seconds * 20; i++) game.update(.05) }
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const churchAt = (game, x = 1000, y = 700) => game.spawnBuilding(0, 'church', x, y, true)
const priests = (game) => game.units.filter(unit => unit.type === 'priest' && unit.team === 0)
const woundNear = (game, church, type, dx = 100, dy = 0, damage = 60) => {
  const patient = game.units.find(unit => unit.team === 0 && unit.type === type)
  patient.x = church.x + dx; patient.y = church.y + dy; patient.hp -= damage
  return patient
}

test('步兵受傷：神父現身、治滿後撤回', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1, 'a priest should emerge from a ready church')
  assert.equal(priests(game)[0].healingTargetId, patient.id)
  step(game, 10)
  assert.ok(patient.hp >= patient.maxHp - .5, 'the priest should restore the patient to full health')
  assert.equal(priests(game).length, 0, 'the priest should leave once the patient is fully healed')
})

test('受傷轟炸機不派神父，教堂旁步兵照常受治', () => {
  const game = makeGame()
  const church = churchAt(game)
  const bomber = game.spawnUnit(0, 'bomber', church.x + 100, church.y)
  bomber.hp -= 50
  const bomberHp = bomber.hp
  const patient = woundNear(game, church, 'infantry', -100, 0)
  step(game, 30)
  assert.equal(bomber.hp, bomberHp, 'an orbiting bomber must not be chased or healed by a land priest')
  assert.ok(patient.hp >= patient.maxHp - .5, 'the church must stay free to heal a reachable land patient')
  assert.equal(priests(game).length, 0)
})

test('焦土內的傷兵不派神父，教堂旁步兵照常受治', () => {
  const game = makeGame()
  const church = churchAt(game)
  // Giant mechs are exempt from fallout mutation. Keep a stable patient inside
  // the zone so this case isolates priest eligibility instead of testing the
  // separate conversion-and-rampage behavior of ordinary ground units.
  const patient=game.spawnUnit(0,'giant-mech',church.x+100,church.y)
  patient.hp-=60
  game.falloutZones.push({ x: patient.x, y: patient.y, radius: 150 })
  const patientHp = patient.hp
  const other = woundNear(game, church, 'archer', -100, 0, 50)
  step(game, 30)
  assert.equal(patient.hp, patientHp, 'a patient inside fallout must not draw the priest into the blast zone')
  assert.ok(other.hp >= other.maxHp - .5, 'the church must stay free to heal a patient outside fallout')
})

test('傷兵被調離教堂範圍：神父撤回，教堂改治留下的傷兵', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  game.command(300, 300, 0, [patient.id])
  const other = woundNear(game, church, 'archer', -100, 0, 50)
  step(game, 10)
  assert.ok(D(patient, church) > 230, 'the ordered patient should have left the church radius')
  assert.ok(other.hp >= other.maxHp - .5, 'the church should heal the patient who stayed behind')
})

test('傷兵治療中登船：神父撤回', () => {
  const game = makeGame()
  const church = churchAt(game, 1000, 1300)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  const ship = game.spawnUnit(0, 'transport', 1000, 1550)
  patient.embarkedOn = ship.id; patient.x = ship.x; patient.y = ship.y
  step(game, 2)
  assert.equal(priests(game).length, 0, 'an embarked patient must release the priest')
})

test('傷兵治療中進防空洞：神父撤回', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  const shelter = game.spawnBuilding(0, 'shelter', church.x + 300, church.y, true)
  patient.shelteredIn = shelter.id; patient.x = shelter.x; patient.y = shelter.y
  step(game, 2)
  assert.equal(priests(game).length, 0, 'a sheltered patient must release the priest')
})

test('傷兵治療中落入焦土：神父撤回，不在焦土邊緣空等', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  game.falloutZones.push({ x: patient.x, y: patient.y, radius: 150 })
  step(game, 2)
  assert.equal(priests(game).length, 0, 'fallout appearing over the patient must release the priest')
})

test('巨神兵是陸域傷兵：神父能治', () => {
  const game = makeGame()
  const church = churchAt(game)
  const mech = game.spawnUnit(0, 'giant-mech', church.x + 150, church.y)
  mech.hp -= 500
  const hpBefore = mech.hp
  step(game, 20)
  assert.ok(mech.hp > hpBefore + 300, 'the priest should heal a wounded giant mech')
})

test('傷兵中途死亡或教堂被毀：神父撤回', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  game.damage(patient, 10000, 'cannon', 1)
  step(game, 2)
  assert.equal(priests(game).length, 0, 'a dead patient must release the priest')
  const patient2 = woundNear(game, church, 'archer', -100, 0, 50)
  step(game, 1)
  assert.equal(priests(game).length, 1)
  game.damage(church, 10000, 'cannon', 1)
  step(game, 2)
  assert.equal(priests(game).length, 0, 'a destroyed church must release its priest')
  assert.ok(patient2.hp < patient2.maxHp - 1, 'no healing should happen without the church')
})

test('神父中途被殺：教堂重派神父治完傷兵', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  step(game, 1)
  assert.equal(priests(game).length, 1)
  game.damage(priests(game)[0], 10000, 'cannon', 1)
  step(game, 10)
  assert.ok(patient.hp >= patient.maxHp - .5, 'a replacement priest should finish the healing')
})

test('舊格式 worker+healer 相容：仍能治療陸上傷兵', () => {
  const game = makeGame()
  const church = churchAt(game)
  const patient = woundNear(game, church, 'infantry')
  const healer = game.spawnUnit(0, 'worker', church.x, church.y + 49)
  healer.healer = true; healer.targetId = church.id; healer.healingTargetId = patient.id
  step(game, 10)
  assert.ok(patient.hp >= patient.maxHp - .5, 'a legacy worker+healer should still heal under the same guards')
  assert.equal(game.units.filter(unit => unit.healer).length, 0, 'the legacy healer should leave once done')
})

test('受傷拓荒者亦為陸上傷兵：神父能治', () => {
  const game = makeGame()
  const church = churchAt(game)
  const worker = woundNear(game, church, 'worker')
  step(game, 10)
  assert.ok(worker.hp >= worker.maxHp - .5, 'the priest should heal a wounded worker')
})
