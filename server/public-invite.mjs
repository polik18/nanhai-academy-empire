/** Normalize and validate the public name shown in the room browser. */
export function normalizePublicInviteName(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24)
}

/** Match the public-record identity rule; server-side invite listing must not
 * turn anonymous or AI placeholder names into apparently identifiable hosts. */
export function isIdentifiablePublicInviteName(value) {
  if (typeof value !== 'string') return false
  const name = value.trim()
  return Boolean(name) && !/^玩家( \d+)?$/.test(name) && !/^匿名/.test(name) && !/^AI（席位 [1-9]\d*）$/.test(name)
}
