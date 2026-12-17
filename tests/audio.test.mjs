import test from 'node:test'
import assert from 'node:assert/strict'
import { GameAudio } from '../src/v2/audio.ts'

test('combat events use bundled sword clash, bow release and horse hoof recordings',()=>{
  const started=[]
  const context={
    currentTime:1,
    createBufferSource(){return{buffer:null,playbackRate:{value:1},connect(){},start(){started.push(this.buffer)}}},
    createGain(){return{gain:{setValueAtTime(){}},connect(){}}}
  }
  const buffers=new Map([['swordClash1',{name:'sword'}],['bowRelease',{name:'bow'}],['horseGround',{name:'hoof'}]])
  const audio=new GameAudio()
  audio.ctx=context
  audio.output={}
  audio.battleSamples=buffers
  audio.play({type:'hit',unitType:'infantry'})
  audio.play({type:'shot',unitType:'archer'})
  audio.play({type:'hoof',unitType:'cavalry'})
  assert.deepEqual(started.map(buffer=>buffer.name),['sword','bow','hoof'])
})
