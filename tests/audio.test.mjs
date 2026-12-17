import test from 'node:test'
import assert from 'node:assert/strict'
import { GameAudio } from '../src/v2/audio.ts'

test('combat events use bundled sword clash, bow release and horse hoof recordings',()=>{
  const started=[]
  const context={
    currentTime:1,
    sampleRate:8000,
    createBuffer(_channels,length){return{name:'noise',getChannelData(){return new Float32Array(length)}}},
    createBufferSource(){return{buffer:null,playbackRate:{value:1},connect(){},start(){started.push(this.buffer)},stop(){}}},
    createBiquadFilter(){return{frequency:{setValueAtTime(){}},Q:{setValueAtTime(){}},connect(){}}},
    createOscillator(){return{frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}},
    createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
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

test('naval shots and naval impacts use bundled battle recordings with separate crowd throttles',()=>{
  const started=[]
  const context={
    currentTime:1,
    sampleRate:8000,
    createBuffer(_channels,length){return{name:'noise',getChannelData(){return new Float32Array(length)}}},
    createBufferSource(){return{buffer:null,playbackRate:{value:1},connect(){},start(){started.push(this.buffer)},stop(){}}},
    createBiquadFilter(){return{frequency:{setValueAtTime(){}},Q:{setValueAtTime(){}},connect(){}}},
    createOscillator(){return{frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}},
    createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
  }
  const audio=new GameAudio()
  audio.ctx=context
  audio.output={}
  audio.battleSamples=new Map([['navalCannon',{name:'naval-cannon'}],['navalHit',{name:'naval-hit'}]])
  audio.play({type:'shot',unitType:'warship'})
  audio.play({type:'shot',unitType:'gunboat'})
  audio.play({type:'blast',unitType:'destroyer',targetDomain:'sea'})
  audio.play({type:'blast',unitType:'armoredship',targetDomain:'sea'})
  audio.play({type:'blast',unitType:'warship',targetDomain:'land'})
  assert.deepEqual(started.map(buffer=>buffer.name),['naval-cannon','naval-hit','noise'],'ship-to-land blasts should retain the existing impact synthesis')
})
