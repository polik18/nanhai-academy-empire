import test from 'node:test'
import assert from 'node:assert/strict'
import { aiShouldAssault, aiShouldNavalSortie, aiShouldAirSortie, aiShouldLandOnIsles, aiPrioritizeUnfinishedBuildings, aiChooseConstructionRoster, aiChooseHarvestNode } from '../src/v2/ai.ts'

test('AI conventional assault timing preserves map and difficulty gates', () => {
  assert.equal(aiShouldAssault(0, 2000, 'hard', 'strait'), false, 'AI cannot assault before the industrial era')
  assert.equal(aiShouldAssault(1, 480, 'hard', 'strait'), false, 'mainland assault gate is strict')
  assert.equal(aiShouldAssault(1, 481, 'hard', 'strait'), true)
  assert.equal(aiShouldAssault(1, 780, 'hard', 'isles'), false, 'isles retain the longer transport staging gate')
  assert.equal(aiShouldAssault(1, 781, 'hard', 'isles'), true)
  assert.equal(aiShouldAssault(1, 1201, 'easy', 'strait'), true)
})

test('AI naval, air and island sortie schedules preserve era prerequisites', () => {
  assert.equal(aiShouldNavalSortie(0, 1000, 'standard'), false)
  assert.equal(aiShouldNavalSortie(1, 361, 'standard'), true)
  assert.equal(aiShouldAirSortie(2, 1000, 'hard'), false)
  assert.equal(aiShouldAirSortie(3, 361, 'hard'), true)
  assert.equal(aiShouldLandOnIsles('strait', 4, 1000, 'hard', true), false)
  assert.equal(aiShouldLandOnIsles('isles', 1, 300, 'standard', true), false)
  assert.equal(aiShouldLandOnIsles('isles', 1, 301, 'standard', true), true)
  assert.equal(aiShouldLandOnIsles('isles', 1, 200, 'standard', false), false)
  assert.equal(aiShouldLandOnIsles('isles', 1, 201, 'standard', false), true)
})

test('unfinished building order restores emergency airfields and keeps stable lower priorities', () => {
  assert.deepEqual(
    aiPrioritizeUnfinishedBuildings(['outpost','airfield','nuclear-plant','mech-yard','airfield','house'],true),
    ['airfield','nuclear-plant','mech-yard','outpost','house'],
    'an incomplete emergency airfield should claim construction before lower-priority sites'
  )
  assert.deepEqual(
    aiPrioritizeUnfinishedBuildings(['outpost','airfield','nuclear-plant','mech-yard','dock','house'],false),
    ['nuclear-plant','mech-yard','outpost','dock','airfield','house'],
    'without an emergency airfield, existing facility priority and stable tie ordering should remain'
  )
})

test('construction roster chooses the largest valid subset in stable ID order', () => {
  const workers=[{id:9},{id:2},{id:5},{id:1}]
  const roster=aiChooseConstructionRoster(workers,3,(a,b)=>a.id-b.id,proposed=>proposed.every(worker=>worker.id!==2))
  assert.deepEqual(roster.map(worker=>worker.id),[1,5,9],'invalid candidate subsets should be skipped before selecting the largest valid roster')
  const none=aiChooseConstructionRoster(workers,2,(a,b)=>a.id-b.id,()=>false)
  assert.deepEqual(none,[],'no valid work point must return an empty roster')
})

test('harvest node selection spreads workers and resolves equal cost by node ID', () => {
  const nodes=[{id:9},{id:2},{id:4}]
  const planned=new Map([[2,1],[4,0],[9,0]])
  const selected=aiChooseHarvestNode(nodes,planned,node=>node.id===9?20:node.id===2?10:20,90)
  assert.equal(selected?.id,4,'a farther empty node should beat a nearby node already assigned a worker')
  assert.equal(aiChooseHarvestNode([{id:9},{id:2}],new Map(),()=>20,0)?.id,2,'equal travel cost should retain stable ID order')
})
