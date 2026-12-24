import { writeFile } from 'node:fs/promises'
import { RTSGame } from '../src/v2/sim.ts'

const output = process.env.NUCLEAR_MATRIX_OUTPUT ?? 'docs/nuclear-progression-matrix-2026-12-24-after-bootstrap-fix.json'
const maps = ['strait', 'lowland', 'isles']
const factions = ['jianguo', 'guoyu', 'shiyou']
const difficulties = ['easy', 'standard', 'hard']
const rows = []

for (const nuclearEraEnabled of [false, true]) {
  for (const map of maps) {
    for (const faction of factions) {
      for (const difficulty of difficulties) {
        const game = new RTSGame(faction, faction, true, 2, [0, 1], [0, 1], map, difficulty, nuclearEraEnabled)
        let warnings = 0
        let explosions = 0
        for (let tick = 0; tick < 18_000 && game.winner === null && !game.draw; tick++) {
          game.update(.1)
          for (const event of game.drainEvents()) {
            if (event.type === 'nuclear-warning') warnings++
            if (event.type === 'nuclear-explosion') explosions++
          }
        }
        const teams = [0, 1].map(team => {
          const units = game.units.filter(unit => unit.team === team)
          const buildings = game.buildings.filter(building => building.team === team)
          return {
            team,
            era: game.era[team],
            technologies: [...game.technologies[team]],
            buildings: Object.fromEntries(['nuclear-plant', 'mech-yard'].map(type => [type, buildings.some(building => building.type === type && building.progress >= 1)])),
            unitCounts: Object.fromEntries(['giant-mech', 'b2'].map(type => [type, units.filter(unit => unit.type === type).length])),
            nuclearWarheads: game.nuclearWarheads[team],
            nuclearBombQueued: game.nuclearBombQueue[team] !== null,
            nuclearBombLoaded: units.filter(unit => unit.type === 'b2' && unit.nuclearBombLoaded === true).length,
            researchQueue: game.researchQueue[team]?.tech ?? null,
            wallet: { ...game.wallets[team] },
            resourceBuildings: Object.fromEntries(['mine', 'quarry', 'windfarm'].map(type => [type, buildings.filter(building => building.type === type && building.progress >= 1).length]))
          }
        })
        const row = {
          nuclearEraEnabled,
          map,
          faction,
          difficulty,
          result: game.draw ? 'draw' : game.winner === null ? 'time-limit' : `team${game.winner}-win`,
          seconds: Math.round(game.time),
          teams,
          warnings,
          explosions
        }
        rows.push(row)
        process.stdout.write(`${nuclearEraEnabled ? 'nuclear' : 'standard'},${map},${faction},${difficulty},${row.result},${row.seconds},${teams[0].era},${teams[1].era},${warnings},${explosions}\n`)
        if (nuclearEraEnabled) process.stdout.write(`nuclear-state,${map},${faction},${difficulty},${JSON.stringify(teams)}\n`)
      }
    }
  }
}

await writeFile(output, `${JSON.stringify(rows, null, 2)}\n`)
const enabled = rows.filter(row => row.nuclearEraEnabled)
const milestones = ['nuclear-plant', 'mech-yard', 'giant-mech', 'b2']
for (const milestone of milestones) {
  const reached = enabled.filter(row => row.teams.some(team => milestone === 'giant-mech' || milestone === 'b2' ? team.unitCounts[milestone] > 0 : team.buildings[milestone])).length
  process.stderr.write(`${milestone}: ${reached}/${enabled.length} matches\n`)
}
process.stderr.write(`Saved ${rows.length} matches to ${output}\n`)
