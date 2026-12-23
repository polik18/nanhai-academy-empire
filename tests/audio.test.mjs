import test from 'node:test'
import assert from 'node:assert/strict'
import { GameAudio } from '../src/v2/audio.ts'

test('music playback is requested synchronously with the first user gesture on suspended mobile audio contexts',async()=>{
  const original={Audio:globalThis.Audio,AudioContext:globalThis.AudioContext,fetch:globalThis.fetch}
  const order=[]
  const gains=[]
  let resumeContext
  class SuspendedAudioContext {
    state='suspended';currentTime=0;sampleRate=8000;destination={}
    createGain(){const node={gain:{value:0},connect(){}};gains.push(node.gain);return node}
    createDynamicsCompressor(){return{threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},connect(){}}}
    resume(){order.push('resume');return new Promise(resolve=>{resumeContext=()=>{this.state='running';order.push('resumed');resolve()}})}
    decodeAudioData(){return Promise.resolve({})}
  }
  class FakeAudio {
    paused=true;loop=false;preload='';volume=1
    addEventListener(){}
    play(){order.push('play');this.paused=false;return Promise.resolve()}
    pause(){this.paused=true}
  }
  globalThis.AudioContext=SuspendedAudioContext
  globalThis.Audio=FakeAudio
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})
  try{
    const audio=new GameAudio()
    const unlock=audio.unlock()
    assert.deepEqual(order,['resume','play'],'the music play request must happen before awaiting the suspended context resume')
    resumeContext()
    await unlock
    assert.ok(Math.abs(gains[0].value-1.5)<1e-9,'default battle effects should use the louder limited output')
    audio.setSfxVolume(.5)
    assert.equal(gains[0].value,.75,'the SFX volume control should scale the clearer default output')
  }finally{
    globalThis.Audio=original.Audio
    globalThis.AudioContext=original.AudioContext
    globalThis.fetch=original.fetch
  }
})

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

test('核爆音效走本機音效增益並以低頻衝擊表現',()=>{
  const started=[],frequencies=[]
  const context={currentTime:1,sampleRate:8000,createBuffer(_channels,length){return{getChannelData(){return new Float32Array(length)}}},createBufferSource(){return{buffer:null,playbackRate:{value:1},connect(){},start(){started.push(this.buffer)},stop(){}}},createBiquadFilter(){return{frequency:{setValueAtTime(value){frequencies.push(value)}},Q:{setValueAtTime(){}},connect(){}}},createOscillator(){return{frequency:{setValueAtTime(value){frequencies.push(value)},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}},createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}}
  const audio=new GameAudio();audio.ctx=context;audio.output={};audio.play({type:'nuclear-explosion'})
  assert.equal(started.length,1,'the nuclear blast should include a noise impact through the local output node')
  assert.ok(frequencies.some(value=>value<100),'the blast should include a low-frequency rumble')
})

test('home sound check previews sword, bow and hoof recordings in sequence',async()=>{
  const started=[]
  const timers=[]
  const originalSetTimeout=globalThis.setTimeout
  const context={currentTime:1,createBufferSource(){return{buffer:null,playbackRate:{value:1},connect(){},start(){started.push(this.buffer)},stop(){}}},createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}}
  const audio=new GameAudio()
  audio.ctx=context
  audio.output={}
  audio.battleSamples=new Map([['swordClash1',{name:'sword'}],['bowRelease',{name:'bow'}],['horseGround',{name:'hoof'}]])
  globalThis.setTimeout=(callback,delay)=>{timers.push({callback,delay});return timers.length}
  try{
    assert.equal(await audio.previewBattleSounds(),true)
    assert.deepEqual(started.map(buffer=>buffer.name),['sword'])
    assert.deepEqual(timers.map(timer=>timer.delay),[280,560])
    timers.forEach(timer=>timer.callback())
    assert.deepEqual(started.map(buffer=>buffer.name),['sword','bow','hoof'])
  }finally{globalThis.setTimeout=originalSetTimeout}
})

test('music and battle audio can be enabled independently and their preferences persist locally',async()=>{
  const original={Audio:globalThis.Audio,AudioContext:globalThis.AudioContext,fetch:globalThis.fetch,localStorage:globalThis.localStorage}
  const values=new Map()
  const gains=[]
  class RunningAudioContext {
    state='running';currentTime=0;sampleRate=8000;destination={}
    createGain(){const node={gain:{value:0},connect(){}};gains.push(node.gain);return node}
    createDynamicsCompressor(){return{threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},connect(){}}}
    resume(){return Promise.resolve()}
    decodeAudioData(){return Promise.resolve({})}
  }
  class FakeAudio {
    paused=true;volume=1;loop=false;preload=''
    addEventListener(){}
    play(){this.paused=false;return Promise.resolve()}
    pause(){this.paused=true}
  }
  globalThis.AudioContext=RunningAudioContext
  globalThis.Audio=FakeAudio
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}
  try{
    const audio=new GameAudio()
    await audio.unlock()
    assert.deepEqual(audio.enabled,{music:true,sfx:true})
    assert.equal(gains[0].value,1.5)
    assert.equal(gains[1].value,.08)
    audio.setMusicEnabled(false)
    assert.equal(gains[1].value,0)
    assert.equal(audio.musicElement.volume,0)
    assert.equal(gains[0].value,1.5,'muting music must not mute battle effects')
    audio.setSfxEnabled(false)
    assert.equal(gains[0].value,0)
    audio.setMusicEnabled(true)
    assert.equal(gains[1].value,.08)
    assert.equal(gains[0].value,0,'enabling music must not re-enable battle effects')
    assert.deepEqual(new GameAudio().enabled,{music:true,sfx:false})
  }finally{
    globalThis.Audio=original.Audio
    globalThis.AudioContext=original.AudioContext
    globalThis.fetch=original.fetch
    if(original.localStorage===undefined)delete globalThis.localStorage
    else globalThis.localStorage=original.localStorage
  }
})

test('existing players with untouched older defaults receive the clearer mix while custom volumes stay unchanged',()=>{
  const original=globalThis.localStorage,values=new Map([['nanhai-v2-music-volume','0.46'],['nanhai-v2-sfx-volume','0.82']])
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}
  try{
    const audio=new GameAudio()
    assert.deepEqual(audio.volumes,{music:.08,sfx:1})
    assert.equal(values.get('nanhai-v2-music-volume'),'0.08')
    assert.equal(values.get('nanhai-v2-sfx-volume'),'1')
    values.set('nanhai-v2-music-volume','0.55');values.set('nanhai-v2-sfx-volume','0.73')
    assert.deepEqual(new GameAudio().volumes,{music:.55,sfx:.73},'explicitly adjusted player values must be preserved')
    values.set('nanhai-v2-music-volume','0.15')
    assert.equal(new GameAudio().volumes.music,.08,'the immediately previous untouched music default should also migrate')
  }finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original}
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
