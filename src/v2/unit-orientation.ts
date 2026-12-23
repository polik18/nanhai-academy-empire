import type { Faction, UnitType } from './sim'

// Unit art is not aligned identically across factions or atlas generations.
// Angles are measured from the rendered nose/bow in each faction atlas.
const SPRITE_FORWARD_DEGREES = {
  air: { jianguo: 163, guoyu: 164, shiyou: 162 },
  earlySea: { jianguo: 161, guoyu: 159, shiyou: 160 },
  modernSea: { jianguo: 163, guoyu: 162, shiyou: 160 },
} satisfies Record<'air' | 'earlySea' | 'modernSea', Record<Faction, number>>
const MODERN_AIRCRAFT_FORWARD_DEGREES = { jianguo: 160, guoyu: 163, shiyou: 160 } satisfies Record<Faction, number>
const INTERCEPTOR_FORWARD_DEGREES = { jianguo: 155, guoyu: 156, shiyou: 154 } satisfies Record<Faction, number>
const BOMBER_FORWARD_DEGREES = { jianguo: 163, guoyu: 160, shiyou: 164 } satisfies Record<Faction, number>
const radians = (degrees: number) => degrees * Math.PI / 180

const spriteForwardAngle = (domain: 'land' | 'sea' | 'air', faction?: Faction, era = 2, type?: UnitType) => {
  if (domain === 'land') return 0
  if (!faction) return radians(135)
  // Aircraft in the shared atlas face on slightly different diagonals.
  // Calibrate each silhouette instead of applying one faction-wide air angle.
  if (domain === 'air') {
    if (type === 'aircraft') return radians(era >= 2 ? MODERN_AIRCRAFT_FORWARD_DEGREES[faction] : SPRITE_FORWARD_DEGREES.air[faction])
    if (type === 'interceptor') return radians(INTERCEPTOR_FORWARD_DEGREES[faction])
    if (type === 'bomber') return radians(BOMBER_FORWARD_DEGREES[faction])
  }
  const degrees = domain === 'air' ? SPRITE_FORWARD_DEGREES.air[faction]
    : era < 2 ? SPRITE_FORWARD_DEGREES.earlySea[faction]
      : SPRITE_FORWARD_DEGREES.modernSea[faction]
  return radians(degrees)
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
