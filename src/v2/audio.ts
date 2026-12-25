import type { BattleEvent } from './sim'

type EngineDomain='vehicle'|'sea'|'air'
type EngineLoop={source:AudioBufferSourceNode;gain:GainNode;filter?:BiquadFilterNode}

const BASE_URL=import.meta.env?.BASE_URL??'/'

const BATTLE_SAMPLE_URLS:Record<string,string>={
  bowRelease:new URL('../assets/audio/sfx/bow-release.wav',import.meta.url).href,
  horseGround:new URL('../assets/audio/sfx/horse-hooves-ground.mp3',import.meta.url).href,
  horseGrass:new URL('../assets/audio/sfx/horse-hooves-grass.mp3',import.meta.url).href,
  navalCannon:new URL('../assets/audio/sfx/naval-cannon-fire.ogg',import.meta.url).href,
  navalHit:new URL('../assets/audio/sfx/naval-cannon-hit-ship.ogg',import.meta.url).href,
  heavyExplosion:new URL('../assets/audio/sfx/explosion-crunch-002.ogg',import.meta.url).href,
  heavyExplosion1:new URL('../assets/audio/sfx/explosion-crunch-001.ogg',import.meta.url).href,
  heavyExplosion2:new URL('../assets/audio/sfx/explosion-crunch-003.ogg',import.meta.url).href,
  heavyExplosion3:new URL('../assets/audio/sfx/explosion-crunch-004.ogg',import.meta.url).href,
  nuclearExplosion:new URL('../assets/audio/sfx/low-frequency-explosion-000.ogg',import.meta.url).href,
  nuclearExplosion1:new URL('../assets/audio/sfx/low-frequency-explosion-001.ogg',import.meta.url).href,
  heavyMetalImpact:new URL('../assets/audio/sfx/heavy-metal-impact-000.ogg',import.meta.url).href,
  heavyMetalImpact1:new URL('../assets/audio/sfx/heavy-metal-impact-001.ogg',import.meta.url).href,
  heavyMetalImpact2:new URL('../assets/audio/sfx/heavy-metal-impact-002.ogg',import.meta.url).href,
  heavyMetalImpact3:new URL('../assets/audio/sfx/heavy-metal-impact-003.ogg',import.meta.url).href,
  vehicleEngine:new URL('../assets/audio/sfx/vehicle-engine-loop-000.ogg',import.meta.url).href,
  navalEngine:new URL('../assets/audio/sfx/naval-engine-loop-001.ogg',import.meta.url).href,
  aircraftEngine:new URL('../assets/audio/sfx/aircraft-engine-loop-000.ogg',import.meta.url).href,
  ...Object.fromEntries([
    new URL('../assets/audio/sfx/sword-clash-01.wav',import.meta.url).href,
    new URL('../assets/audio/sfx/sword-clash-02.wav',import.meta.url).href,
    new URL('../assets/audio/sfx/sword-clash-03.wav',import.meta.url).href,
    new URL('../assets/audio/sfx/sword-clash-04.wav',import.meta.url).href
  ].map((url,i)=>[`swordClash${i+1}`,url]))
}

export class GameAudio {
  private ctx: AudioContext | null = null
  private output: GainNode | null = null
  private sfxLimiter: DynamicsCompressorNode | null = null
  private musicOutput: GainNode | null = null
  private musicElement: HTMLAudioElement | null = null
  private musicTimer: ReturnType<typeof setInterval> | null = null
  private musicStep = 0
  private musicNext = 0
  private combatMix = 0
  private soundVariation = 0
  private battleSamples = new Map<string,AudioBuffer>()
  private battleSamplesPromise:Promise<void>|null=null
  private movingEngineDomains=new Set<EngineDomain>()
  private engineLoops=new Map<EngineDomain,EngineLoop>()
  private last: Record<string, number> = {}
  private lastCommandFeedback = 0
  private lastMovementFeedback:Record<string,number>={}
  private musicVolume = this.savedVolume('nanhai-v2-music-volume', .08, [.15, .30, .46])
  private sfxVolume = this.savedVolume('nanhai-v2-sfx-volume', 1, [.95, .82])
  private musicEnabled = this.savedEnabled('nanhai-v2-music-enabled')
  private sfxEnabled = this.savedEnabled('nanhai-v2-sfx-enabled')
  muted = false
  private savedEnabled(key: string) {
    try { return localStorage.getItem(key) !== 'false' } catch { return true }
  }
  private savedVolume(key: string, fallback: number, previousDefaults: number[] = []) {
    try {
      const stored = localStorage.getItem(key)
      if (stored === null || stored.trim() === '') return fallback
      const value = Number(stored)
      if(Number.isFinite(value)&&previousDefaults.some(previous=>Math.abs(value-previous)<.001)){localStorage.setItem(key,String(fallback));return fallback}
      return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback
    } catch { return fallback }
  }
  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.output = this.ctx.createGain()
      this.output.gain.value = this.muted || !this.sfxEnabled ? 0 : 1.5 * this.sfxVolume
      this.sfxLimiter = this.ctx.createDynamicsCompressor()
      this.sfxLimiter.threshold.value = -8
      this.sfxLimiter.knee.value = 12
      this.sfxLimiter.ratio.value = 8
      this.sfxLimiter.attack.value = .003
      this.sfxLimiter.release.value = .18
      this.output.connect(this.sfxLimiter)
      this.sfxLimiter.connect(this.ctx.destination)
      this.musicOutput = this.ctx.createGain()
      this.musicOutput.gain.value = this.muted || !this.musicEnabled ? 0 : this.musicVolume
      this.musicOutput.connect(this.ctx.destination)
    }
    // Start both browser audio engines in the same call stack as the user's
    // gesture. Mobile Safari may reject HTMLAudioElement.play() if it is only
    // called after awaiting AudioContext.resume().
    const resume = this.ctx.state !== 'running' ? this.ctx.resume() : Promise.resolve()
    if (!this.musicElement) {
      this.musicElement = new Audio(`${BASE_URL}assets/audio/The%20March%20of%20Kings.mp3`)
      this.musicElement.loop = true
      this.musicElement.preload = 'auto'
      this.musicElement.volume = this.muted || !this.musicEnabled ? 0 : this.musicVolume
      this.musicElement.addEventListener('error', () => this.startSynthFallback(), { once: true })
      void this.musicElement.play().catch(() => this.startSynthFallback())
    } else if (this.musicElement.paused && !this.musicTimer) {
      void this.musicElement.play().catch(() => this.startSynthFallback())
    }
    await resume
    void this.loadBattleSamples()
  }
  private loadBattleSamples(){
    if(this.battleSamplesPromise||!this.ctx)return this.battleSamplesPromise
    const context=this.ctx
    this.battleSamplesPromise=Promise.all(Object.entries(BATTLE_SAMPLE_URLS).map(async([name,url])=>{
      try{
        const response=await fetch(url)
        if(!response.ok)throw new Error(`SFX ${name}: HTTP ${response.status}`)
        this.battleSamples.set(name,await context.decodeAudioData(await response.arrayBuffer()))
      }catch(error){console.warn(`戰鬥音效 ${name} 載入失敗，改用合成音效`,error)}
    })).then(()=>{this.syncEngineLoops()})
    return this.battleSamplesPromise
  }
  setMovingEngineDomains(domains:Iterable<EngineDomain>){
    const next=new Set(domains)
    if(next.size===this.movingEngineDomains.size&&[...next].every(domain=>this.movingEngineDomains.has(domain)))return
    this.movingEngineDomains=next
    this.syncEngineLoops()
  }
  private syncEngineLoops(){
    if(!this.ctx||!this.output||this.ctx.state!=='running')return
    const at=this.ctx.currentTime
    for(const [domain,loop] of this.engineLoops){
      if(this.movingEngineDomains.has(domain))continue
      this.engineLoops.delete(domain)
      loop.gain.gain.cancelScheduledValues(at)
      loop.gain.gain.setTargetAtTime(.0001,at,.09)
      try{loop.source.stop(at+.32)}catch{}
    }
    for(const domain of this.movingEngineDomains){
      if(this.engineLoops.has(domain))continue
      const buffer=this.battleSamples.get(domain==='air'?'aircraftEngine':domain==='sea'?'navalEngine':'vehicleEngine')
      if(!buffer)continue
      const source=this.ctx.createBufferSource(),gain=this.ctx.createGain(),filter=domain==='sea'?this.ctx.createBiquadFilter():undefined
      source.buffer=buffer;source.loop=true;source.playbackRate.value=domain==='air'?1.16:domain==='sea'?.76:.94
      if(filter){filter.type='lowpass';filter.frequency.setValueAtTime(720,at);filter.Q.setValueAtTime(.72,at);source.connect(filter);filter.connect(gain)}else source.connect(gain)
      gain.gain.setValueAtTime(.0001,at);gain.gain.setTargetAtTime(domain==='air'?.075:.055,at,.16)
      gain.connect(this.output);source.start(at)
      this.engineLoops.set(domain,{source,gain,filter})
    }
  }
  private playSample(name:string,rate=1,level=.34,duration?:number){
    if(!this.ctx||!this.output||this.muted)return false
    const buffer=this.battleSamples.get(name)
    if(!buffer)return false
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    source.buffer=buffer;source.playbackRate.value=rate
    const at=this.ctx.currentTime
    gain.gain.setValueAtTime(level,at)
    if(duration!==undefined){gain.gain.setValueAtTime(level,at+Math.max(0,duration-.18));gain.gain.exponentialRampToValueAtTime(.001,at+duration)}
    source.connect(gain);gain.connect(this.output)
    if(duration===undefined)source.start(at);else source.start(at,0,duration)
    return true
  }
  async previewNavalBattle(){
    if(!this.ctx)await this.unlock()
    await this.battleSamplesPromise
    if(!this.ctx||!this.battleSamples.has('navalCannon')||!this.battleSamples.has('navalHit'))return false
    if(!this.playSample('navalCannon',1,.42))return false
    setTimeout(()=>this.playSample('navalHit',1,.42),1050)
    return true
  }
  async previewBattleSounds(){
    if(!this.ctx)await this.unlock()
    await this.battleSamplesPromise
    if(!this.ctx)return false
    this.play({type:'hit',unitType:'infantry'})
    setTimeout(()=>this.play({type:'shot',unitType:'archer'}),280)
    setTimeout(()=>this.play({type:'hoof',unitType:'cavalry'}),560)
    return true
  }
  private startSynthFallback() {
    if (!this.ctx || this.musicTimer) return
    if (this.musicElement) this.musicElement.pause()
    if (!this.musicTimer) {
      this.musicNext = this.ctx.currentTime + .05
      this.musicTimer = setInterval(() => this.scheduleMusic(), 100)
    }
  }
  private note(midi: number, at: number, duration: number, amplitude: number, wave: OscillatorType, cutoff: number) {
    if (!this.ctx || !this.musicOutput) return
    const osc = this.ctx.createOscillator(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), at)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, at)
    gain.gain.setValueAtTime(.0001, at)
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, amplitude), at + .08)
    gain.gain.setValueAtTime(Math.max(.0002, amplitude) * .75, at + Math.max(.1, duration * .55))
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration)
    osc.connect(filter); filter.connect(gain); gain.connect(this.musicOutput)
    osc.start(at); osc.stop(at + duration + .02)
  }
  private scheduleMusic() {
    if (!this.ctx || !this.musicOutput || this.ctx.state !== 'running') return
    const beat = 60 / 82
    const stepDuration = beat / 4
    const roots = [50, 48, 53, 46]
    const chords = [[62, 65, 69], [60, 64, 67], [65, 69, 72], [58, 62, 65]]
    const phrases = [
      [74, -1, 77, -1, 81, -1, 77, -1, 74, -1, 72, -1, 69, 72, 74, -1],
      [72, -1, 76, 79, -1, 76, -1, 79, 81, -1, 79, -1, 76, 72, -1, -1],
      [77, -1, 81, -1, 84, 81, -1, 79, 77, -1, 74, -1, 72, -1, 74, -1],
      [70, -1, 74, -1, 77, -1, 74, 72, 70, -1, 67, -1, 69, 70, -1, -1]
    ]
    const horizon = this.ctx.currentTime + .22
    while (this.musicNext < horizon) {
      const step = this.musicStep % 128
      const bar = Math.floor(step / 16)
      const withinBar = step % 16
      const cycle = Math.floor(this.musicStep / 128)
      const at = Math.max(this.musicNext, this.ctx.currentTime + .005)
      if (withinBar === 0) {
        const chord = bar % roots.length
        this.note(roots[chord] - 12, at, beat * 3.5, .025, 'sine', 330)
        for (const pitch of chords[chord]) this.note(pitch, at, beat * 3.2, .012, 'triangle', 1100)
      }
      const phrase = phrases[(bar + cycle) % phrases.length]
      if (phrase[withinBar] >= 0) this.note(phrase[withinBar], at, stepDuration * 3.2, .023, 'sine', 1900)
      if (withinBar === 6 || withinBar === 14) {
        const chord = chords[bar % roots.length]
        const pitch = chord[(Math.floor(withinBar / 4) + cycle) % chord.length] + 12
        this.note(pitch, at, stepDuration * 1.7, .006, 'triangle', 2400)
      }
      if (withinBar % 4 === 0) {
        const kick = withinBar === 0 || withinBar === 8
        this.note(kick ? 36 : 45, at, kick ? .14 : .09, kick ? .014 + this.combatMix * .014 : .004 + this.combatMix * .008, kick ? 'sine' : 'triangle', kick ? 150 : 650)
      } else if (withinBar % 4 === 2 && this.combatMix > .12) {
        this.note(82, at, .035, .0015 + this.combatMix * .0025, 'square', 4200)
      }
      this.musicNext += stepDuration
      this.musicStep++
    }
  }
  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    try { localStorage.setItem('nanhai-v2-music-volume', String(this.musicVolume)) } catch {}
    if (this.musicOutput) this.musicOutput.gain.value = this.muted || !this.musicEnabled ? 0 : this.musicVolume
    if (this.musicElement) this.musicElement.volume = this.muted || !this.musicEnabled ? 0 : this.musicVolume
  }
  setSfxVolume(value: number) {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    try { localStorage.setItem('nanhai-v2-sfx-volume', String(this.sfxVolume)) } catch {}
    if (this.output) this.output.gain.value = this.muted || !this.sfxEnabled ? 0 : 1.5 * this.sfxVolume
  }
  setMusicEnabled(value: boolean) {
    this.musicEnabled = Boolean(value)
    try { localStorage.setItem('nanhai-v2-music-enabled', String(this.musicEnabled)) } catch {}
    if (this.musicOutput) this.musicOutput.gain.value = this.muted || !this.musicEnabled ? 0 : this.musicVolume
    if (this.musicElement) this.musicElement.volume = this.muted || !this.musicEnabled ? 0 : this.musicVolume
  }
  setSfxEnabled(value: boolean) {
    this.sfxEnabled = Boolean(value)
    try { localStorage.setItem('nanhai-v2-sfx-enabled', String(this.sfxEnabled)) } catch {}
    if (this.output) this.output.gain.value = this.muted || !this.sfxEnabled ? 0 : 1.5 * this.sfxVolume
  }
  get volumes() { return { music: this.musicVolume, sfx: this.sfxVolume } }
  get enabled() { return { music: this.musicEnabled, sfx: this.sfxEnabled } }
  toggleMute() { this.muted = !this.muted; if (this.output) this.output.gain.value = this.muted || !this.sfxEnabled ? 0 : 1.5 * this.sfxVolume; if (this.musicOutput) this.musicOutput.gain.value = this.muted || !this.musicEnabled ? 0 : this.musicVolume; if (this.musicElement) this.musicElement.volume = this.muted || !this.musicEnabled ? 0 : this.musicVolume; return this.muted }
  private tone(freq: number, duration: number, kind: OscillatorType, volume: number, delay = 0, fall = .05) {
    if (!this.ctx || !this.output || this.muted) return
    const at = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain()
    osc.type = kind; osc.frequency.setValueAtTime(freq, at); osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq * fall), at + duration)
    gain.gain.setValueAtTime(.001, at); gain.gain.exponentialRampToValueAtTime(volume, at + .012)
    gain.gain.exponentialRampToValueAtTime(.001, at + duration)
    osc.connect(gain); gain.connect(this.output); osc.start(at); osc.stop(at + duration + .02)
  }
  private impactNoise(duration:number,volume:number,center:number,delay=0){
    if(!this.ctx||!this.output||this.muted)return
    const frames=Math.max(1,Math.ceil(this.ctx.sampleRate*duration)),buffer=this.ctx.createBuffer(1,frames,this.ctx.sampleRate),data=buffer.getChannelData(0)
    for(let i=0;i<frames;i++)data[i]=(Math.random()*2-1)*(1-i/frames)**2
    const source=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter(),gain=this.ctx.createGain(),at=this.ctx.currentTime+delay
    source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(center,at);filter.Q.setValueAtTime(.8,at);gain.gain.setValueAtTime(volume,at);gain.gain.exponentialRampToValueAtTime(.001,at+duration)
    source.connect(filter);filter.connect(gain);gain.connect(this.output);source.start(at);source.stop(at+duration+.01)
  }
  commandFeedback(mode:'move'|'attack-move'|'patrol'|'rally'='move'){
    if(!this.ctx||!this.output||this.muted)return
    const now=performance.now();if(now-this.lastCommandFeedback<100)return;this.lastCommandFeedback=now
    const base=mode==='attack-move'?470:mode==='patrol'?620:mode==='rally'?540:720
    this.tone(base,.055,'triangle',.045,0,.62)
    this.tone(base*1.42,.09,'sine',.026,.045,.9)
  }
  movementFeedback(domain:EngineDomain){
    const now=performance.now(),key=`movement-${domain}`
    if(now-(this.lastMovementFeedback[key]??-Infinity)<1500)return
    const sample=domain==='air'?'aircraftEngine':domain==='sea'?'navalEngine':'vehicleEngine',rate=domain==='air'?1.16:domain==='sea'?0.76:0.94
    if(this.playSample(sample,rate,domain==='air'?.2:.17,1.3))this.lastMovementFeedback[key]=now
  }
  play(event: BattleEvent | BattleEvent['type']) {
    const eventType=typeof event==='string'?event:event.type
    const unitType=typeof event==='string'?undefined:event.unitType
    const workKind=typeof event==='string'?undefined:event.workKind
    const navalWeapon=unitType==='gunboat'||unitType==='fastboat'||unitType==='warship'||unitType==='destroyer'||unitType==='armoredship'||unitType==='carrier'
    const heavyWeapon=navalWeapon||unitType==='cannon'
    const navalImpact=eventType==='blast'&&heavyWeapon&&typeof event!=='string'&&event.targetDomain==='sea'
    const throttleClass=eventType==='shot'&&navalWeapon?'heavy-shot':eventType==='shot'&&unitType==='cannon'?'field-cannon-shot':navalImpact?'heavy-hit':eventType
    const eventX=typeof event==='string'?undefined:event.x,eventY=typeof event==='string'?undefined:event.y
    const localCombatEvent=(eventType==='shot'||eventType==='hit'||eventType==='blast')&&Number.isFinite(eventX)&&Number.isFinite(eventY)
    const combatRegion=localCombatEvent?`${Math.floor(eventX!/420)}:${Math.floor(eventY!/420)}`:'global'
    const throttleKey=localCombatEvent?`${throttleClass}:${combatRegion}`:throttleClass
    const now = performance.now()
    const minGap = throttleClass==='heavy-shot'?1450:throttleClass==='heavy-hit'?1150:throttleClass==='field-cannon-shot'?420:eventType === 'hit' ? 180 : eventType === 'blast' ? 110 : eventType === 'work' ? 260 : eventType === 'hoof' ? 2000 : eventType === 'shot'&&unitType==='archer' ? 220 : eventType === 'shot' ? 100 : 150
    if (this.last[throttleKey]!==undefined&&now-this.last[throttleKey]<minGap)return
    this.last[throttleKey] = now
    const variation = this.soundVariation++ % 4
    const sample=eventType==='nuclear-explosion'?`nuclearExplosion${variation%2||''}`:
      navalImpact?'navalHit':
      eventType==='blast'&&(unitType==='cannon'||unitType==='giant-mech')?`heavyMetalImpact${variation||''}`:
      eventType==='blast'?`heavyExplosion${variation||''}`:
      eventType==='shot'&&(navalWeapon||unitType==='cannon')?'navalCannon':
      eventType==='hoof'?(variation%2?'horseGrass':'horseGround'):
      eventType==='shot'&&unitType==='archer'?'bowRelease':
      eventType==='hit'&&(unitType==='infantry'||unitType==='cavalry')?`swordClash${(variation%4)+1}`:null
    const fieldCannon=eventType==='shot'&&unitType==='cannon'
    const playbackRate=fieldCannon?.78+(variation%4)*.035:.94+(variation%4)*.04
    const sampleLevel=fieldCannon?.32:sample?.startsWith('nuclearExplosion')?.46:sample?.startsWith('heavyExplosion')?.42:sample?.startsWith('heavyMetalImpact')?.4:sample?.startsWith('horse')?.34:sample?.startsWith('naval')?.42:.52
    if(sample&&this.playSample(sample,playbackRate,sampleLevel))return
    if(eventType==='nuclear-explosion'){this.impactNoise(1.25,.32,48);this.tone([38,42,46,52][variation],1.4,'sawtooth',.19,0,.26);this.tone([68,74,82,91][variation],1.05,'triangle',.12,.12,.42);this.tone([980,1120,1260,1440][variation],.32,'sine',.045,0,.5)}
    if(eventType==='nuclear-warning'){for(let pulse=0;pulse<3;pulse++)this.tone(pulse%2?880:660,.2,'square',.06,pulse*.27,.7)}
    if(eventType==='work'&&workKind==='build'){this.impactNoise(.065,.11,1650);this.tone([185,210,235,260][variation],.085,'triangle',.12,0,.52);this.tone([740,880,990,1120][variation],.045,'square',.035,.025,.35)}
    else if(eventType==='work'){this.impactNoise(.055,.075,980);this.tone([245,275,305,340][variation],.07,'triangle',.1,0,.48);this.tone([520,590,660,720][variation],.035,'sine',.03,.025,.62)}
    else if(eventType==='hoof'){for(let i=0;i<3;i++){this.impactNoise(.045,.095,180+i*18,i*.09);this.tone([92,102,110,122][(variation+i)%4],.07,'triangle',.12,i*.09,.58)}}
    else if(eventType==='shot'&&unitType==='archer'){this.impactNoise(.07,.065,2300);this.tone([880,990,1100,1240][variation],.11,'triangle',.07,0,.28);this.tone(300,.045,'sine',.03,.035,.72)}
    else if(eventType==='shot'&&(unitType==='cannon'||unitType==='warship'||unitType==='gunboat'||unitType==='fastboat'||unitType==='destroyer'||unitType==='armoredship'||unitType==='carrier')){this.impactNoise(.14,.14,420);this.tone([84,92,98,108][variation],.22,'sawtooth',.13,0,.34)}
    else if(eventType==='shot'){this.impactNoise(.095,.07,730);this.tone([150,165,180,198][variation],.13,'sawtooth',.07,0,.3)}
    else if(eventType==='recycle'){this.tone(392,.12,'triangle',.07);this.tone(587,.18,'sine',.05,.11,.9)}
    else if (eventType === 'hit' && unitType==='cavalry') { this.impactNoise(.11,.16,230);this.tone([125,140,150,165][variation],.1,'triangle',.18,0,.55);this.tone([185,205,220,245][variation],.12,'triangle',.1,.12,.5);this.tone(520,.035,'square',.045,.04,.55) }
    else if(eventType==='hit'&&unitType==='archer'){this.impactNoise(.095,.1,1500);this.tone([660,740,820,920][variation],.1,'triangle',.09,0,.3);this.tone(180,.045,'square',.035,.07,.4)}
    else if(eventType==='hit'){this.impactNoise(.075,.14,1900);this.tone([520,590,650,720][variation],.075,'square',.075,0,.7);this.tone([210,245,270,300][variation],.11,'triangle',.12,.015,.45);this.tone(1050,.028,'sine',.04,.025,.85)}
    else if (eventType === 'blast') { this.impactNoise(.24,.19,310,.02);this.tone([110,123,130,146][variation],.36,'sawtooth',.19,0,.38); this.tone([55,62,65,73][variation],.46,'triangle',.13,.02,.65) }
    else if (eventType === 'build') { this.tone([247,260,294,330][variation],.12,'triangle',.1,0,1.35); this.tone([370,390,440,494][variation],.14,'sine',.06,.09,1.15) }
    else if (eventType === 'heal') { this.tone([523,587,659,784][variation],.16,'sine',.07,0,.95);this.tone([784,880,988,1046][variation],.22,'triangle',.045,.11,1.1) }
    else if (eventType === 'train') { this.tone([440,480,523,587][variation],.08,'triangle',.06); this.tone([587,660,698,784][variation],.13,'triangle',.05,.08) }
    else if (eventType === 'advance') { [220,277,330,440].forEach((f,i)=>this.tone(f,.55,'sine',.06,i*.13,1.01)) }
    else if (eventType === 'research') { [440,554,659].forEach((f,i)=>this.tone(f,.22,'triangle',.045,i*.075,1.2)) }
    else if (eventType === 'warning') this.tone(180,.25,'square',.07,0,.7)
    else if (eventType === 'win') [330,415,495,660].forEach((f,i)=>this.tone(f,.8,'sine',.07,i*.17,1.02))
  }
  update(dt: number, combat: boolean) { this.combatMix += ((combat ? 1 : 0) - this.combatMix) * Math.min(1, Math.max(0, dt) * 1.4) }
}
