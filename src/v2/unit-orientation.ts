// Aircraft and ships in the faction atlases face diagonally down-left (135°).
// Keep the native art axis explicit so each sprite's nose follows movement.
const spriteForwardAngle: Record<'sea' | 'air', number> = {
  sea: Math.PI * 3 / 4,
  air: Math.PI * 3 / 4,
}

export function unitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  if (domain === 'land') return 0
  const rotation = Math.atan2(dy, dx) - spriteForwardAngle[domain]
  return Math.atan2(Math.sin(rotation), Math.cos(rotation))
}

// The canvas fallback ship points down-screen, while the fallback plane points
// up-screen. Keep those temporary silhouettes aligned with their actual motion.
export function fallbackUnitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  if (domain === 'land') return 0
  const movementAngle = Math.atan2(dy, dx)
  return domain === 'sea' ? movementAngle - Math.PI / 2 : movementAngle + Math.PI / 2
}
