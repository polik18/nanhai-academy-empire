// Unit sprites in the faction atlases face diagonally down-left (135°).
// Convert a world-space movement vector into the rotation needed to point that art forward.
const spriteForwardAngle = Math.PI * 3 / 4

export function unitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  return domain === 'land' ? 0 : Math.atan2(dy, dx) - spriteForwardAngle
}

// The canvas fallback ship points down-screen, while the fallback plane points
// up-screen. Keep those temporary silhouettes aligned with their actual motion.
export function fallbackUnitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  if (domain === 'land') return 0
  const movementAngle = Math.atan2(dy, dx)
  return domain === 'sea' ? movementAngle - Math.PI / 2 : movementAngle + Math.PI / 2
}
