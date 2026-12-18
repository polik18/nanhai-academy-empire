export const P2P_NETWORK_PROFILES = Object.freeze({
  normal: Object.freeze({ kind: 'normal' }),
  lossy: Object.freeze({ kind: 'netem', delayMs: 80, jitterMs: 20, lossPercent: 2 }),
  degraded: Object.freeze({ kind: 'netem', delayMs: 140, jitterMs: 40, lossPercent: 5 }),
  stress: Object.freeze({ kind: 'netem', delayMs: 180, jitterMs: 60, lossPercent: 8 }),
  'udp-blocked': Object.freeze({ kind: 'udp-blocked' })
})

export function getP2PNetworkProfile(name) {
  const profile = P2P_NETWORK_PROFILES[name]
  if (!profile) throw new Error(`Unknown P2P network profile: ${name}`)
  return profile
}
