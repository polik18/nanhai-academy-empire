import test from 'node:test'
import assert from 'node:assert/strict'
import { movementFalloutStepBlocked, movementNextWaypointIndex, movementSafeLookaheadIndex, movementSteerAngle, movementStepToward } from '../src/v2/movement.ts'

test('movement steering follows the shortest wrapped arc within its turn budget', () => {
  const current = Math.PI - 0.1
  const target = -Math.PI + 0.1
  assert.ok(Math.abs(movementSteerAngle(current, target, 0.05) - (Math.PI - 0.05)) < 1e-10)
  assert.ok(Math.abs(movementSteerAngle(0, Math.PI / 2, Math.PI) - Math.PI / 2) < 1e-10)
  assert.equal(movementSteerAngle(1, 0, 0), 1)
})

test('movement route capture skips consecutive reached waypoints and stops at the first pending one', () => {
  const route=[{x:4,y:0},{x:9,y:0},{x:12,y:0},{x:40,y:0}]
  assert.equal(movementNextWaypointIndex({x:0,y:0},route,0,10),2)
  assert.equal(movementNextWaypointIndex({x:0,y:0},route,2,10),2,'the current pending waypoint remains active')
  assert.equal(movementNextWaypointIndex({x:39,y:0},route,3,10),4,'capturing the last waypoint returns the route length')
  assert.equal(movementNextWaypointIndex({x:0,y:0},route,8,10),8,'an exhausted route index remains exhausted')
})

test('movement braking stops on the forward edge of the target radius', () => {
  assert.ok(Math.abs(movementStepToward({x:0,y:0},{x:10,y:0},2,0,20)-8)<1e-10)
  assert.ok(Math.abs(movementStepToward({x:0,y:0},{x:10,y:1},2,0,20)-(10-Math.sqrt(3)))<1e-10)
  assert.equal(movementStepToward({x:0,y:0},{x:-10,y:0},2,0,3),3,'a target behind the heading does not brake forward motion')
  assert.equal(movementStepToward({x:0,y:0},{x:1,y:0},2,0,3),0,'an overlapping target circle stops immediately')
})

test('ship lookahead skips points behind or around an unsafe turn and chooses the farthest clear point', () => {
  const route=[{x:10,y:0},{x:20,y:1},{x:30,y:0},{x:-5,y:0}]
  const checked=[]
  const index=movementSafeLookaheadIndex({x:0,y:0},route,0,3,0,60,2,100,(from,to)=>{checked.push(to);return to.x<25})
  assert.equal(index,1,'the farthest point failing the clear-segment check falls back to the next safe point')
  assert.deepEqual(checked,[route[2],route[1]])
  assert.equal(movementSafeLookaheadIndex({x:0,y:0},route,1,3,0,60,2,100,()=>false),1,'no valid lookahead keeps the current route index')
})

test('fallout movement blocks fresh entry, overlapping-zone entry, and non-progress escape steps', () => {
  const zones=[{x:0,y:0,radius:10},{x:12,y:0,radius:10}]
  assert.equal(movementFalloutStepBlocked({x:-15,y:0},{x:-9,y:0},zones,false),true,'ground units cannot enter fallout from outside')
  assert.equal(movementFalloutStepBlocked({x:0,y:0},{x:8,y:0},zones,false),true,'escaping one zone cannot move deeper into an overlapping new zone')
  assert.equal(movementFalloutStepBlocked({x:0,y:0},{x:-3,y:0},zones,false),false,'ground units can escape when total overlap penetration decreases')
  assert.equal(movementFalloutStepBlocked({x:0,y:0},{x:0,y:0},zones,false),true,'a step that does not reduce overlap penetration remains blocked')
  assert.equal(movementFalloutStepBlocked({x:-15,y:0},{x:-9,y:0},zones,true),false,'air units and giant mechs can traverse fallout')
})
