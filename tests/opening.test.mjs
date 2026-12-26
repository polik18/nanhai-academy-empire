import test from 'node:test'
import assert from 'node:assert/strict'
import {
  backgroundBatches,
  dedupeMatchFactions,
  missingBackgroundFactions,
  normalizeOpeningNickname,
  openingChoiceCopy,
  resolveInviteDisplayName,
  validateOpeningChoice
} from '../src/v2/opening.ts'

test('25 項：開局稱呼正規化，去空白與角括號、最多 16 字、未填為空字串', () => {
  assert.equal(normalizeOpeningNickname('  小明  '), '小明')
  assert.equal(normalizeOpeningNickname('<小明>'), '小明')
  assert.equal(normalizeOpeningNickname(''), '')
  assert.equal(normalizeOpeningNickname('   '), '')
  assert.equal(normalizeOpeningNickname(123), '')
  assert.equal(normalizeOpeningNickname(null), '')
  assert.equal(normalizeOpeningNickname('一二三四五六七八九十一二三四五六七'), '一二三四五六七八九十一二三四五六')
})

test('25 項：公開邀戰需要可辨識稱呼，空白或「玩家」等佔位名先攔下；不公開時可不填', () => {
  const blank = validateOpeningChoice({ nickname: '', wantsPublicInvite: true })
  assert.equal(blank.ok, false)
  if (!blank.ok) assert.match(blank.message, /公開邀戰需要一個能認出你的稱呼/)
  const placeholder = validateOpeningChoice({ nickname: '玩家', wantsPublicInvite: true })
  assert.equal(placeholder.ok, false)
  const anonymous = validateOpeningChoice({ nickname: '匿名玩家', wantsPublicInvite: true })
  assert.equal(anonymous.ok, false)
  const ai = validateOpeningChoice({ nickname: 'AI（席位 1）', wantsPublicInvite: true })
  assert.equal(ai.ok, false)
  assert.deepEqual(validateOpeningChoice({ nickname: '小明', wantsPublicInvite: true }), {
    ok: true,
    choice: { nickname: '小明', wantsPublicInvite: true }
  })
  assert.deepEqual(validateOpeningChoice({ nickname: '', wantsPublicInvite: false }), {
    ok: true,
    choice: { nickname: '', wantsPublicInvite: false }
  })
  assert.deepEqual(validateOpeningChoice({ nickname: '  小明  ', wantsPublicInvite: 'yes' }), {
    ok: true,
    choice: { nickname: '小明', wantsPublicInvite: false }
  })
})

test('25 項：開局選擇一行文案說清稱呼與是否公開邀戰，不含工程術語或背景載入進度', () => {
  const pub = openingChoiceCopy({ nickname: '小明', wantsPublicInvite: true })
  assert.match(pub, /稱呼：小明/)
  assert.match(pub, /公開邀戰：建立房間後自動公開，首頁看得到房號與稱呼/)
  const priv = openingChoiceCopy({ nickname: '', wantsPublicInvite: false })
  assert.match(priv, /稱呼：未填（戰場上顯示「玩家」）/)
  assert.match(priv, /公開邀戰：不公開，只和拿到房號的朋友玩/)
  for (const copy of [pub, priv]) {
    assert.doesNotMatch(copy, /解碼|件數|百分比|補載|背景載入|優先權|fetch|進度/)
  }
})

test('25 項：公開邀請顯示名稱只有一個來源（開局稱呼），舊邀請欄位只在開局稱呼不可辨識時沿用', () => {
  assert.equal(resolveInviteDisplayName('小明', '另一名字'), '小明')
  assert.equal(resolveInviteDisplayName('', '另一名字'), '另一名字')
  assert.equal(resolveInviteDisplayName('玩家', '另一名字'), '另一名字')
  assert.equal(resolveInviteDisplayName('', ''), '')
  assert.equal(resolveInviteDisplayName('玩家', '匿名房主'), '')
  assert.equal(resolveInviteDisplayName('小明'), '小明')
})

test('25 項：參戰勢力去重，只留有效勢力、依首次出現順序，全數無效回傳健國', () => {
  assert.deepEqual(dedupeMatchFactions(['guoyu', 'jianguo', 'guoyu', 'shiyou']), ['guoyu', 'jianguo', 'shiyou'])
  assert.deepEqual(dedupeMatchFactions(['unknown', 123, null]), ['jianguo'])
  assert.deepEqual(dedupeMatchFactions([]), ['jianguo'])
  assert.deepEqual(dedupeMatchFactions(['jianguo', 'jianguo']), ['jianguo'])
})

test('25 項：背景單位圖只補沒載過的勢力，不重複請求同一勢力', () => {
  assert.deepEqual(missingBackgroundFactions(['jianguo'], ['jianguo', 'guoyu', 'guoyu']), ['guoyu'])
  assert.deepEqual(missingBackgroundFactions(['jianguo', 'guoyu', 'shiyou'], ['shiyou', 'jianguo']), [])
  assert.deepEqual(missingBackgroundFactions([], ['shiyou', 'jianguo']), ['shiyou', 'jianguo'])
})

test('25 項：背景分批固定順序，海空圖在前、核能只在規則開啟時、世界圖在最後', () => {
  assert.deepEqual(backgroundBatches(true), ['sea-air', 'units', 'nuclear', 'world'])
  assert.deepEqual(backgroundBatches(false), ['sea-air', 'units', 'world'])
})

test('25 項：開局模組的佔位名規則與勢力清單與 24 項／sim.ts 一致，改一處忘一處會失敗', async () => {
  const { isIdentifiableName } = await import('../src/v2/public-record.ts')
  const { FACTIONS } = await import('../src/v2/sim.ts')
  for (const name of ['', ' ', '玩家', '玩家 2', '匿名玩家', '匿名', 'AI（席位 1）', 'AI（席位 12）', '小明', '第二玩家', '指揮官']) {
    assert.equal(
      validateOpeningChoice({ nickname: name, wantsPublicInvite: true }).ok,
      isIdentifiableName(name),
      `公開邀戰對「${name}」的判定須與 public-record 一致`
    )
  }
  assert.deepEqual(Object.keys(FACTIONS).sort(), ['guoyu', 'jianguo', 'shiyou'])
  assert.deepEqual(dedupeMatchFactions(Object.keys(FACTIONS)), ['jianguo', 'guoyu', 'shiyou'])
})
