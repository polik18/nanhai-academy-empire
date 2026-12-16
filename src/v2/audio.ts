import type { BattleEvent } from './sim'

export class GameAudio {
  private ctx: AudioContext | null = null
  private output: GainNode | null = null
  private musicOutput: GainNode | null = null
  private musicTimer: ReturnType<typeof setInterval> | null = null
  private musicStep = 0
  private musicNext = 0
  private last: Record<string, number> = {}
  private musicVolume = this.savedVolume('nanhai-v2-music-volume', .36)
  private sfxVolume = this.savedVolume('nanhai-v2-sfx-volume', 1)
  muted = false
  private savedVolume(key: string, fallback: number) {
    try {
      const value = Number(localStorage.getItem(key))
      return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback
    } catch { return fallback }
  }
  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.output = this.ctx.createGain()
      this.output.gain.value = .23 * this.sfxVolume
      this.output.connect(this.ctx.destination)
      this.musicOutput = this.ctx.createGain()
      this.musicOutput.gain.value = this.muted ? 0 : this.musicVolume
      this.musicOutput.connect(this.ctx.destination)
    }
    if (this.ctx.state !== 'running') await this.ctx.resume()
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
    const beat = 60 / 76
    const stepDuration = beat / 4
    const roots = [50, 46, 48, 43]
    const chords = [[62, 65, 69], [58, 62, 65], [60, 64, 67], [55, 59, 62]]
    const melody = [74, -1, 77, -1, 81, -1, 77, -1, 74, -1, 72, -1, 69, 72, 74, -1]
    const horizon = this.ctx.currentTime + .22
    while (this.musicNext < horizon) {
      const step = this.musicStep % 64
      const bar = Math.floor(step / 16)
      const withinBar = step % 16
      const at = Math.max(this.musicNext, this.ctx.currentTime + .005)
      if (withinBar === 0) {
        this.note(roots[bar], at, beat * 3.6, .018, 'sine', 420)
        for (const pitch of chords[bar]) this.note(pitch, at, beat * 3.4, .009, 'triangle', 950)
      }
      if (melody[withinBar] >= 0) this.note(melody[withinBar], at, stepDuration * 3.4, .022, 'sine', 1700)
      this.musicNext += stepDuration
      this.musicStep++
    }
  }
  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    try { localStorage.setItem('nanhai-v2-music-volume', String(this.musicVolume)) } catch {}
    if (this.musicOutput) this.musicOutput.gain.value = this.muted ? 0 : this.musicVolume
  }
  setSfxVolume(value: number) {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    try { localStorage.setItem('nanhai-v2-sfx-volume', String(this.sfxVolume)) } catch {}
    if (this.output) this.output.gain.value = this.muted ? 0 : .23 * this.sfxVolume
  }
  get volumes() { return { music: this.musicVolume, sfx: this.sfxVolume } }
  toggleMute() { this.muted = !this.muted; if (this.output) this.output.gain.value = this.muted ? 0 : .23 * this.sfxVolume; if (this.musicOutput) this.musicOutput.gain.value = this.muted ? 0 : this.musicVolume; return this.muted }
  private tone(freq: number, duration: number, kind: OscillatorType, volume: number, delay = 0, fall = .05) {
    if (!this.ctx || !this.output || this.muted) return
    const at = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain()
    osc.type = kind; osc.frequency.setValueAtTime(freq, at); osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq * fall), at + duration)
    gain.gain.setValueAtTime(.001, at); gain.gain.exponentialRampToValueAtTime(volume, at + .012)
    gain.gain.exponentialRampToValueAtTime(.001, at + duration)
    osc.connect(gain); gain.connect(this.output); osc.start(at); osc.stop(at + duration + .02)
  }
  play(event: BattleEvent['type']) {
    const now = performance.now()
    const minGap = event === 'hit' ? 65 : event === 'blast' ? 110 : 150
    if (now - (this.last[event] ?? 0) < minGap) return
    this.last[event] = now
    if (event === 'hit') { this.tone(220,.09,'triangle',.13,0,.4); this.tone(480,.045,'square',.04) }
    else if (event === 'blast') { this.tone(130,.36,'sawtooth',.19,0,.38); this.tone(65,.46,'triangle',.13,.02,.65) }
    else if (event === 'build') { this.tone(260,.12,'triangle',.1,0,1.35); this.tone(390,.14,'sine',.06,.09,1.15) }
    else if (event === 'train') { this.tone(480,.08,'triangle',.06); this.tone(660,.13,'triangle',.05,.08) }
    else if (event === 'advance') { [220,277,330,440].forEach((f,i)=>this.tone(f,.55,'sine',.06,i*.13,1.01)) }
    else if (event === 'warning') this.tone(180,.25,'square',.07,0,.7)
    else if (event === 'win') [330,415,495,660].forEach((f,i)=>this.tone(f,.8,'sine',.07,i*.17,1.02))
  }
  update(_dt: number, _combat: boolean) { /* BGM 使用使用者提供的音樂檔，音效仍由 Web Audio 即時合成。 */ }
}
