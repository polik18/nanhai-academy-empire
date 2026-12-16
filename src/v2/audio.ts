import type { BattleEvent } from './sim'

export class GameAudio {
  private ctx: AudioContext | null = null
  private output: GainNode | null = null
  private background: HTMLAudioElement | null = null
  private last: Record<string, number> = {}
  muted = false
  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.output = this.ctx.createGain()
      this.output.gain.value = .23
      this.output.connect(this.ctx.destination)
    }
    if (this.ctx.state !== 'running') await this.ctx.resume()
    if (!this.background) {
      this.background = new Audio('/assets/audio/The%20March%20of%20Kings.mp3')
      this.background.loop = true
      this.background.preload = 'auto'
      this.background.volume = .36
    }
    this.background.muted = this.muted
    await this.background.play()
  }
  toggleMute() { this.muted = !this.muted; if (this.output) this.output.gain.value = this.muted ? 0 : .23; if (this.background) this.background.muted = this.muted; return this.muted }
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
