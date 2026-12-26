// v1.815（盤點 A-24）：戰局進行中才按「公開邀請」的驗證缺口。
// 戰局中 toggleMatchmaking 過去直接以 playerNickname() 上架（未填回
// 「玩家」），未經開局驗證；本輪改為與開局前公開邀請按鈕同一規則：
// 先驗證再建房，稱呼不可辨識時不建房、不上架，顯示名稱來源亦相同
// （開局稱呼優先，舊邀請暱稱欄只在開局稱呼不可辨識時沿用）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveInviteDisplayName, validateMidMatchInvite, validateOpeningChoice } from '../src/v2/opening.ts'

const REFUSAL = /公開邀戰需要一個能認出你的稱呼/

test('A-24：匿名（空白稱呼）戰局中按公開邀請應拒絕，不建房、不上架', () => {
  const blank = validateMidMatchInvite({ nickname: '' })
  assert.equal(blank.ok, false)
  if (!blank.ok) assert.match(blank.message, REFUSAL)
  const spaces = validateMidMatchInvite({ nickname: '   ', legacyInviteNickname: '' })
  assert.equal(spaces.ok, false)
  if (!spaces.ok) assert.match(spaces.message, REFUSAL)
  const nonString = validateMidMatchInvite({ nickname: null })
  assert.equal(nonString.ok, false)
})

test('A-24：佔位名稱呼戰局中按公開邀請應拒絕，「玩家」「玩家 N」「匿名…」「AI（席位 N）」皆不得上架', () => {
  for (const nickname of ['玩家', '玩家 2', '玩家 12', '匿名玩家', '匿名房主', 'AI（席位 1）', 'AI（席位 8）']) {
    const result = validateMidMatchInvite({ nickname })
    assert.equal(result.ok, false, nickname)
    if (!result.ok) assert.match(result.message, REFUSAL, nickname)
  }
})

test('A-24：可辨識稱呼戰局中按公開邀請應通過，上架名稱即開局稱呼（去空白與角括號、最多 16 字）', () => {
  assert.deepEqual(validateMidMatchInvite({ nickname: '小明' }), { ok: true, displayName: '小明' })
  assert.deepEqual(validateMidMatchInvite({ nickname: '  海風玩家  ' }), { ok: true, displayName: '海風玩家' })
  assert.deepEqual(validateMidMatchInvite({ nickname: '<小明>' }), { ok: true, displayName: '小明' })
  assert.deepEqual(validateMidMatchInvite({ nickname: '小明', legacyInviteNickname: '另一名字' }), { ok: true, displayName: '小明' })
})

test('A-24：開局稱呼不可辨識時沿用舊邀請暱稱欄，與開局前公開邀請按鈕同一來源；兩者皆不可辨識才拒絕', () => {
  assert.deepEqual(validateMidMatchInvite({ nickname: '', legacyInviteNickname: '另一名字' }), { ok: true, displayName: '另一名字' })
  assert.deepEqual(validateMidMatchInvite({ nickname: '玩家', legacyInviteNickname: '另一名字' }), { ok: true, displayName: '另一名字' })
  const bothBad = validateMidMatchInvite({ nickname: '玩家', legacyInviteNickname: '匿名房主' })
  assert.equal(bothBad.ok, false)
  if (!bothBad.ok) assert.match(bothBad.message, REFUSAL)
})

test('A-24：戰局中拒絕文案與開局驗證同一句話，玩家在戰局內外看到同一說明', () => {
  const mid = validateMidMatchInvite({ nickname: '' })
  const opening = validateOpeningChoice({ nickname: '', wantsPublicInvite: true })
  assert.equal(mid.ok, false)
  assert.equal(opening.ok, false)
  if (!mid.ok && !opening.ok) assert.equal(mid.message, opening.message)
  const midPlaceholder = validateMidMatchInvite({ nickname: '玩家' })
  const openingPlaceholder = validateOpeningChoice({ nickname: '玩家', wantsPublicInvite: true })
  assert.equal(midPlaceholder.ok, false)
  assert.equal(openingPlaceholder.ok, false)
  if (!midPlaceholder.ok && !openingPlaceholder.ok) assert.equal(midPlaceholder.message, openingPlaceholder.message)
})

test('A-24：顯示名稱解析與開局前按鈕共用同一函數，兩路徑不會各寫一套', () => {
  // resolveInviteDisplayName 是開局前按鈕與戰局中驗證的共同來源；
  // 此處交叉檢查戰局中驗證回傳的 displayName 即該函數的結果。
  for (const [nickname, legacy] of [['小明', '另一名字'], ['', '另一名字'], ['玩家', '另一名字'], ['玩家', '匿名房主'], ['', '']]) {
    const result = validateMidMatchInvite({ nickname, legacyInviteNickname: legacy })
    const expected = resolveInviteDisplayName(nickname, legacy)
    if (result.ok) assert.equal(result.displayName, expected)
    else assert.equal(expected, '')
  }
})
