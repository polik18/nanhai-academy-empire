// Unit sprites in the faction atlases face diagonally down-left (135°).
// Convert a world-space movement vector into the rotation needed to point that art forward.
const spriteForwardAngle = Math.PI * 3 / 4

export function unitFacingRotation(domain: 'land' | 'sea' | 'air', dx: number, dy: number) {
  return domain === 'land' ? 0 : Math.atan2(dy, dx) - spriteForwardAngle
}
