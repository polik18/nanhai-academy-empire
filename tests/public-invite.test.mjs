import test from 'node:test'
import assert from 'node:assert/strict'
import { isIdentifiablePublicInviteName, normalizePublicInviteName } from '../server/public-invite.mjs'

test('公開邀請名稱正規化與戰績辨識規則一致', () => {
  assert.equal(normalizePublicInviteName('  <海風玩家>\u0000  '), '海風玩家')
  assert.equal(normalizePublicInviteName('甲'.repeat(30)).length, 24)
  for (const name of ['', '   ', '玩家', '玩家 2', '匿名房主', '匿名訪客', 'AI（席位 2）', null, 3]) {
    assert.equal(isIdentifiablePublicInviteName(name), false, `must reject ${String(name)}`)
  }
  for (const name of ['海風玩家', '玩家一號', '台北玩家']) assert.equal(isIdentifiablePublicInviteName(name), true)
})
