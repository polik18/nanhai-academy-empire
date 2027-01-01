import { researchBlockerSummary, type RequirementResource } from './upgrade-requirements.ts'

export interface ResearchCardStateInput {
  tech: string
  requiredEraName: string
  currentEraName: string
  eraMet: boolean
  hasTech: boolean
  pending: { tech: string; name: string; remaining: number; total: number } | null
  facilityName: string
  facility: 'ready' | 'building' | 'missing'
  resources: RequirementResource[]
  gameEnded: boolean
  costLabel: string
}

export interface ResearchCardState {
  isActive: boolean
  hasTech: boolean
  blocker: string
  hint: string
  paused: boolean
  ready: boolean
  progress: { percent: number; label: string } | null
}

/** Pure presentation state for a research command card. */
export function researchCommandCardState(input: ResearchCardStateInput): ResearchCardState {
  const { pending } = input
  const isActive = pending?.tech === input.tech
  const blocker = input.hasTech || isActive ? '' : researchBlockerSummary({
    requiredEraName: input.requiredEraName,
    currentEraName: input.currentEraName,
    eraMet: input.eraMet,
    researchQueue: pending ? { name: pending.name, remainingSeconds: pending.remaining } : null,
    facilityName: input.facilityName,
    facility: input.facility,
    resources: input.resources,
    gameEnded: input.gameEnded,
  })
  const paused = isActive && input.facility !== 'ready'
  const hint = input.hasTech
    ? '已研發'
    : isActive
      ? paused ? '研究暫停（缺少研究設施）' : `研發中 ${Math.ceil(pending!.remaining)} 秒`
      : blocker || input.costLabel
  const progress = isActive && pending
    ? { percent: Math.max(0, Math.min(100, (1 - pending.remaining / pending.total) * 100)), label: hint }
    : null
  return { isActive, hasTech: input.hasTech, blocker, hint, paused, ready: !input.hasTech && !isActive && !blocker, progress }
}
