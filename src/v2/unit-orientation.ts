import type { Faction, UnitType } from './sim'

// Aircraft and ship bows both point down-left, but their atlas axes differ.
const SPRITE_FORWARD_ANGLE = { air: 135 * Math.PI / 180, sea: 150 * Math.PI / 180 } as const

const spriteForwardAngle = (domain: 'land' | 'sea' | 'air', _faction?: Faction, _era = 2, type?: UnitType) => {
  if (domain === 'land') return 0
  if (domain === 'air' && type === 'b2') return -Math.PI / 2
  return SPRITE_FORWARD_ANGLE[domain]
}

export function unitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number, faction?: Faction, era = 2, type?: UnitType) {
  if (domain === 'land') return 0
  const rotation = Math.atan2(dy, dx) - spriteForwardAngle(domain, faction, era, type)
  return Math.atan2(Math.sin(rotation), Math.cos(rotation))
}

// The canvas fallback ship points down-screen, while the fallback plane points
// up-screen. Keep those temporary silhouettes aligned with their actual motion.
export function fallbackUnitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  if (domain === 'land') return 0
  const movementAngle = Math.atan2(dy, dx)
  return domain === 'sea' ? movementAngle - Math.PI / 2 : movementAngle + Math.PI / 2
}
