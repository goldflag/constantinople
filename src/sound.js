// Optional procedural ambience. No recording is presented as period sound.
export class Soundscape {
  enabled = false
  init() {
    const ctx = (this.ctx = new AudioContext())
    const gain = (n, destination) => {
      const v = ctx.createGain()
      v.gain.value = n
      v.connect(destination)
      return v
    }
    this.master = gain(0, ctx.destination)
    this.air = gain(0, this.master)
    this.water = gain(0, this.master)
    this.hall = gain(0, this.master)
    this.echo = ctx.createConvolver()
    const reverb = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const track = reverb.getChannelData(channel)
      for (let k = 0; k < track.length; k++) track[k] = (Math.random() * 2 - 1) * (1 - k / track.length) ** 3
    }
    this.echo.buffer = reverb
    this.echo.connect(this.master)
    this.noise = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const wind = (freq, out, type) => {
      const node = ctx.createBufferSource()
      node.buffer = this.noise
      node.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = freq
      node.connect(filter).connect(out)
      node.start()
    }
    wind(434, this.air, 'lowpass')
    wind(1900, this.water, 'bandpass')
    // A quiet sustained fifth, with overlapping breaths and slow detuning.
    for (const f of [110, 110.42, 165, 219.78, 220.43, 330.4, 439.89, 554.3, 659.64]) {
      const tone = ctx.createOscillator()
      tone.frequency.value = f
      const base = 11 / f
      const amp = gain(base, this.hall)
      tone.connect(amp)
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.056 + Math.random() * 0.15
      lfo.connect(gain(base * 0.89, amp.gain))
      lfo.start()
      tone.start()
    }
    this.hall.connect(this.echo)
    this.nextBird = 0
  }
  async toggle() {
    if (!this.ctx) this.init()
    this.enabled = !this.enabled
    if (this.enabled) await this.ctx.resume()
    this.master.gain.setTargetAtTime(this.enabled ? 0.52 : 0, this.ctx.currentTime, 0.085)
    return this.enabled
  }
  update({ x, z }) {
    if (!this.enabled) return
    const t = this.ctx.currentTime
    if (t < (this.nextUpdate ?? 0)) return
    this.nextUpdate = t + 0.09
    const inside = (this.inside = Math.min(1, Math.max(0, (47 - z) / 12)))
    const dist = Math.hypot(x, z - 72.5)
    this.air.gain.setTargetAtTime((1 - inside) * (0.175 + Math.sin(t * 0.48) * 0.031), t, 0.6)
    this.hall.gain.setTargetAtTime(0.285 * inside, t, 0.88)
    this.water.gain.setTargetAtTime((1 - inside) * Math.min(0.12, 1.67 / (dist * dist + 2)), t, 0.32)
    if (t > this.nextBird && inside < 0.35) {
      this.nextBird = t + 4.5 + Math.random() * 8
      const freq = 1700 + Math.random() * 900
      for (let j = 0; j < 3; j++) {
        const at = t + j * 0.146
        const chirp = this.ctx.createOscillator(),
          env = this.ctx.createGain()
        chirp.frequency.setValueAtTime(freq, at)
        chirp.frequency.exponentialRampToValueAtTime(freq * 1.34, at + 0.047)
        chirp.frequency.exponentialRampToValueAtTime(freq * 0.81, at + 0.125)
        env.gain.setValueAtTime(0.0001, at)
        env.gain.exponentialRampToValueAtTime(0.048, at + 0.031)
        env.gain.exponentialRampToValueAtTime(0.0001, at + 0.124)
        chirp.connect(env).connect(this.air)
        chirp.start(at)
        chirp.stop(at + 0.14)
      }
    }
  }
  step(run) {
    if (!this.enabled) return
    const ctx = this.ctx,
      t = ctx.currentTime
    const tap = ctx.createBufferSource()
    tap.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 480 + Math.random() * 290
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(run ? 0.46 : 0.31, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.19)
    tap.connect(filter).connect(amp).connect(this.master)
    if (this.inside > 0.3) amp.connect(this.echo)
    tap.start(t, Math.random())
    tap.stop(t + 0.21)
  }
}
