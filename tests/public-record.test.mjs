import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assessPublicRecord,
  isAiPlaceholderName,
  isIdentifiableName
} from '../src/v2/public-record.ts'

test('24 項：可公開辨識的名稱須是玩家提供的名字，不是系統佔位名', () => {
  assert.equal(isIdentifiableName('海風玩家'), true)
  assert.equal(isIdentifiableName('台北玩家'), true)
  assert.equal(isIdentifiableName('  海風玩家  '), true, '前後空白不影響辨識')
  assert.equal(isIdentifiableName('玩家一號'), true, '「玩家一號」不是系統預設寫法，視為玩家自取的名稱')
  assert.equal(isIdentifiableName(''), false)
  assert.equal(isIdentifiableName('   '), false)
  assert.equal(isIdentifiableName('玩家'), false, '未填暱稱的預設值不是可公開辨識名稱')
  assert.equal(isIdentifiableName('玩家 2'), false)
  assert.equal(isIdentifiableName('玩家 '), false, '去空白後仍是預設值')
  assert.equal(isIdentifiableName('匿名房主'), false)
  assert.equal(isIdentifiableName('匿名玩家'), false)
  assert.equal(isIdentifiableName('匿名者'), false, '以匿名開頭一律視為匿名，不留例外')
  assert.equal(isIdentifiableName('AI（席位 2）'), false, '補位席位佔位不是參賽者名稱')
  assert.equal(isIdentifiableName(null), false)
  assert.equal(isIdentifiableName(123), false)
})

test('24 項：AI 補位佔位名只認「AI（席位 N）」的固定寫法', () => {
  assert.equal(isAiPlaceholderName('AI（席位 2）'), true)
  assert.equal(isAiPlaceholderName('AI（席位 8）'), true)
  assert.equal(isAiPlaceholderName('AI（席位 0）'), false)
  assert.equal(isAiPlaceholderName('AI 席位 2'), false)
  assert.equal(isAiPlaceholderName('海風玩家'), false)
  assert.equal(isAiPlaceholderName('玩家 2'), false)
})

test('24 項：兩名具名且同意公開的真人，整場可加入公開戰績', () => {
  const result = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '台北玩家', isHuman: true, consented: true }
  ])
  assert.equal(result.recordable, true)
  assert.equal(result.reason, '')
})

test('24 項：任一真人匿名，整場都不加入公開戰績，不改為只記錄具名者', () => {
  const anonymousHost = assessPublicRecord([
    { name: '玩家', isHuman: true, consented: true },
    { name: '台北玩家', isHuman: true, consented: true }
  ])
  assert.equal(anonymousHost.recordable, false)
  assert.match(anonymousHost.reason, /匿名/)

  const anonymousGuest = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '匿名玩家', isHuman: true, consented: true }
  ])
  assert.equal(anonymousGuest.recordable, false)
  assert.match(anonymousGuest.reason, /匿名/)

  const blankGuest = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '玩家 2', isHuman: true, consented: true }
  ])
  assert.equal(blankGuest.recordable, false)
  assert.match(blankGuest.reason, /匿名/)
})

test('24 項：任一真人未明確同意公開，整場都不加入公開戰績', () => {
  const result = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '台北玩家', isHuman: true, consented: false }
  ])
  assert.equal(result.recordable, false)
  assert.match(result.reason, /未明確同意/)
})

test('24 項：真人不足兩名不記錄；AI 補位席位不參與同意判斷', () => {
  const singleHuman = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: 'AI（席位 2）', isHuman: false, consented: false }
  ])
  assert.equal(singleHuman.recordable, false)
  assert.match(singleHuman.reason, /至少需要兩名真人/)

  const withAiFillers = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '台北玩家', isHuman: true, consented: true },
    { name: 'AI（席位 3）', isHuman: false, consented: false },
    { name: 'AI（席位 4）', isHuman: false, consented: false }
  ])
  assert.equal(withAiFillers.recordable, true, 'AI 補位席位不同意也不擋整場')

  const humanNamedAsAi = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: 'AI（席位 2）', isHuman: true, consented: true }
  ])
  assert.equal(humanNamedAsAi.recordable, false, '真人席位即使取了 AI 佔位寫法，仍視為匿名')
})

test('24 項：多人同局以全體真人一致判斷，缺一不可', () => {
  const result = assessPublicRecord([
    { name: '海風玩家', isHuman: true, consented: true },
    { name: '台北玩家', isHuman: true, consented: true },
    { name: '紐約玩家', isHuman: true, consented: true },
    { name: '玩家 4', isHuman: true, consented: true }
  ])
  assert.equal(result.recordable, false)
  assert.match(result.reason, /匿名/)
})
