import type { RTSGame } from './sim'

/** Check that the player performed the action named by the current tutorial step. */
export function tutorialStepComplete(game: RTSGame, step: number, initialInfantry: number, team = 0): boolean {
  const workers = game.units.filter(unit => unit.team === team && unit.type === 'worker')
  if (step === 0) return workers.some(worker => game.selected.has(worker.id))
  if (step === 1) return workers.some(worker => {
    if (worker.harvestId === null) return false
    const node = game.nodes.find(item => item.id === worker.harvestId)
    return node?.type === 'food' || node?.type === 'wood'
  })
  if (step === 2) return game.buildings.some(building => building.team === team && building.type === 'house' && building.progress > 0)
  if (step === 3) return game.units.filter(unit => unit.team === team && unit.type === 'infantry').length > initialInfantry || game.buildings.some(building => building.team === team && building.type === 'barracks' && building.queue.some(item => item.type === 'infantry'))
  return false
}
