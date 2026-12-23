// Everything is synthesized: wind, surf near the shore, gulls, swallows, footsteps, and the echo of large rooms.
/** Others who make noise, called with the Sound at every update (the streets: src/world/crowd-sound.js). */
export const others = new Set()

export class Sound {
  constructor() {
    this.volume = 0.6
    this.on = false
  }
  start() {
    if (this.ctx) return this.ctx.resume()
    const c = (this.ctx = new AudioContext()), n = c.sampleRate * 4
    this.noise = c.createBuffer(2, n, c.sampleRate)
    for (let k = 0; k < 2; k++) {
      const d = this.noise.getChannelData(k)
      let b = 0
      for (let i = 0; i < n; i++) d[i] = (b = b * 0.985 + (Math.random() * 2 - 1) * 0.12) * 1.6
    }
    this.master = c.createGain()
    this.master.gain.value = this.volume
    this.master.connect(c.destination)
    // Four seconds of decaying noise stand in for the reverberation of a domed marble hall.
    const ir = c.createBuffer(2, c.sampleRate * 5, c.sampleRate)
    for (let k = 0; k < 2; k++) {
      const d = ir.getChannelData(k)
      let l = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate
        l += (Math.random() * 2 - 1 - l) * Math.max(0.06, 0.6 - t * 0.16)
        d[i] = l * Math.exp(-t * 1.25) * Math.min(1, t * 60)
      }
    }
    const room = c.createConvolver()
    room.buffer = ir
    this.wet = c.createGain()
    this.wet.gain.value = 0
    this.bus = c.createGain()
    this.bus.connect(this.master)
    this.bus.connect(this.wet).connect(room).connect(this.master)
    const bed = (type, f, q, out = this.master) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
      s.buffer = this.noise
      s.loop = true
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      g.gain.value = 0
      s.connect(b).connect(g).connect(out)
      s.start(0, Math.random() * 3)
      return { g: g.gain, f: b.frequency }
    }
    this.wind = bed('bandpass', 380, 0.5)
    this.leaves = bed('highpass', 2600, 0.3)
    this.surf = bed('lowpass', 700, 0.4)
    this.hush = bed('lowpass', 190, 0.5)
    this.next = c.currentTime + 3
  }
  setVolume(v) {
    this.volume = v
    this.master?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1)
  }
  step(run, inside) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise
    b.type = 'bandpass'
    b.frequency.value = (inside ? 1300 : 620) * (0.85 + Math.random() * 0.3)
    b.Q.value = 0.9
    const v = (run ? 0.42 : 0.24) * (0.8 + Math.random() * 0.4)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(v, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.001, t + (inside ? 0.1 : 0.15))
    s.connect(b).connect(g).connect(this.bus)
    s.start(t, Math.random() * 3, 0.25)
  }
  gull(near) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), b = c.createBiquadFilter()
    o.type = 'sawtooth'
    b.type = 'bandpass'
    b.frequency.value = 1900
    b.Q.value = 1.4
    p.pan.value = Math.random() * 1.6 - 0.8
    g.gain.value = 0
    const calls = 2 + Math.floor(Math.random() * 4), f = 780 + Math.random() * 260
    for (let i = 0; i < calls; i++) {
      const a = t + i * 0.34
      o.frequency.setValueAtTime(f * 1.05, a)
      o.frequency.linearRampToValueAtTime(f * 1.42, a + 0.08)
      o.frequency.exponentialRampToValueAtTime(f * 0.86, a + 0.27)
      g.gain.setValueAtTime(0, a)
      g.gain.linearRampToValueAtTime(0.035 * near, a + 0.04)
      g.gain.linearRampToValueAtTime(0, a + 0.29)
    }
    o.connect(b).connect(g).connect(p).connect(this.bus)
    o.start(t)
    o.stop(t + calls * 0.34 + 0.2)
  }
  /** shelter 0..1, sea = metres to the water, height above ground. */
  update({ shelter, sea, height }) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    const t = c.currentTime, out = 1 - shelter * 0.88, gust = 0.6 + 0.4 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1)
    this.wind.g.setTargetAtTime(out * gust * (0.05 + Math.min(0.16, height * 0.004)), t, 0.5)
    this.wind.f.setTargetAtTime(300 + 260 * gust, t, 0.6)
    this.leaves.g.setTargetAtTime(out * gust * 0.012, t, 0.5)
    const near = Math.exp(-Math.max(0, sea) / 90)
    this.surf.g.setTargetAtTime(out * near * (0.16 + 0.1 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.13)), t, 0.3)
    this.hush.g.setTargetAtTime(shelter * 0.09, t, 0.6)
    this.wet.gain.setTargetAtTime(shelter * 0.5, t, 0.4)
    if (t > this.next) {
      this.next = t + 5 + Math.random() * 16
      if (shelter < 0.6) this.gull(0.25 + 0.75 * Math.exp(-Math.max(0, sea) / 500))
    }
    for (const f of others) f(this)
  }
}
