// The noise of the streets, synthesised like everything in src/ui/sound.js: the murmur of a crowd, sellers calling without words, hooves on paving, cart
// wheels, a hammer, hens, a dog, and the wooden semantron of the monasteries. What is heard follows from who is near (Life.near and the people themselves).
const { hypot, exp, min, max, random, atan2, sin } = Math

export class StreetSound {
  constructor(sound, life, world) {
    Object.assign(this, { sound, life, world, ready: false, call: 2, hoof: 0, hammer: 1, hen: 3, dog: 12, bell: 20, clank: 0, strokes: 0 })
    this.bells = life.bells
  }
  start() {
    const { ctx: c, noise, bus } = this.sound
    // The murmur: eight voices, each a hoarse tone through two wandering vowels, in syllables, with pauses for breath (see update). None says a word.
    this.murmur = c.createGain()
    this.murmur.gain.value = 0
    this.murmur.connect(bus)
    this.voices = [108, 124, 139, 97, 151, 205, 228, 118].map((f, i) => {
      const o = c.createOscillator(), n = c.createBufferSource(), hiss = c.createGain(), say = c.createGain(), turn = c.createGain(), p = c.createStereoPanner(), beat = c.createOscillator(), depth = c.createGain(), tune = c.createOscillator(), lift = c.createGain()
      o.type = 'sawtooth'; o.frequency.value = f; tune.frequency.value = 0.23 + i * 0.07; lift.gain.value = f * 0.09; tune.connect(lift).connect(o.frequency)
      n.buffer = noise; n.loop = true; hiss.gain.value = 0.5
      say.gain.value = 0.5; beat.frequency.value = 2.9 + i * 0.31; depth.gain.value = 0.42; beat.connect(depth).connect(say.gain)
      turn.gain.value = 0; p.pan.value = ((i * 0.618) % 1) * 1.7 - 0.85
      for (const [at, q, k, wave] of [[520, 4, 1, 0.3], [1280 + i * 60, 6, 0.42, 0.24], [2500, 7, 0.1, 0.05]]) {
        const b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), d = c.createGain()
        b.type = 'bandpass'; b.frequency.value = at * (f > 180 ? 1.15 : 1); b.Q.value = q; g.gain.value = k; l.frequency.value = 1.3 + ((i * 0.755 + at * 0.001) % 1) * 1.9; d.gain.value = at * wave; l.connect(d).connect(b.frequency); l.start()
        o.connect(b); n.connect(hiss).connect(b); b.connect(g).connect(say)
      }
      say.connect(turn).connect(p).connect(this.murmur)
      for (const x of [o, beat, tune]) x.start()
      n.start(0, random() * 3)
      return { turn: turn.gain, beat: beat.frequency, pitch: o.frequency, f, until: 0, on: false }
    })
    const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = noise; s.loop = true; b.type = 'lowpass'; b.frequency.value = 210; g.gain.value = 0
    s.connect(b).connect(g).connect(bus); s.start(0, 1)
    this.wheels = g.gain
    this.ready = true
  }
  /** Loudness and side of something at x, z. */
  from(x, z, reach) {
    const { camera } = this.world, dx = x - camera.position.x, dz = z - camera.position.z, d = hypot(dx, dz), a = atan2(dx, -dz) + camera.rotation.y
    return { k: exp(-d / reach), pan: sin(a) * min(1, d / 6) * 0.85, d }
  }
  burst(type, f, q, volume, length, pan, delay = 0, attack = 0.003) {
    const { ctx: c, noise, bus } = this.sound, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner()
    s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; p.pan.value = pan
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0006, t + length)
    s.connect(b).connect(g).connect(p).connect(bus); s.start(t, random() * 3, length + 0.05)
  }
  tone(type, notes, volume, pan, { formants = null, delay = 0 } = {}) {
    // notes: [[time, frequency, level]…]
    const { ctx: c, bus } = this.sound, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), end = notes.at(-1)[0]
    o.type = type; p.pan.value = pan; g.gain.value = 0
    o.frequency.setValueAtTime(notes[0][1], t); g.gain.setValueAtTime(0, t)
    for (const [at, f, v] of notes) { o.frequency.linearRampToValueAtTime(f, t + at + 0.001); g.gain.linearRampToValueAtTime(v * volume, t + at + 0.001) }
    if (formants) for (const [f, q, k] of formants) { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; h.gain.value = k; o.connect(b).connect(h).connect(g) } else o.connect(g)
    g.connect(p).connect(bus); o.start(t); o.stop(t + end + 0.1)
  }
  /** A seller's cry: two to five sung syllables with changing vowels, no words. */
  cry(k, pan) {
    const low = random() < 0.72, base = (low ? 150 : 250) * (0.85 + random() * 0.4), n = 2 + ((random() * 4) | 0), vowels = [[700, 1150], [480, 1750], [430, 850], [330, 2100]]
    let t = 0
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, l = last ? 0.45 + random() * 0.4 : 0.14 + random() * 0.14, f = base * [1, 1.12, 1.26, 1.12, 0.94][(i + n) % 5] * (last ? 0.98 : 1), [a, b] = vowels[(random() * 4) | 0]
      this.tone('sawtooth', [[0, f * 0.95, 0], [0.04, f, 1], [l * 0.7, f * (last ? 1.02 : 1), 0.8], [l, f * 0.9, 0]], 0.075 * k, pan, { delay: t, formants: [[a, 7, 1], [b, 9, 0.45], [2600, 8, 0.12]] })
      t += l + 0.03
    }
  }
  update() {
    const { sound, life, world } = this, c = sound.ctx, now = performance.now() / 1000, dt = min(0.5, now - (this.before ?? now))
    this.before = now
    if (!c || c.state !== 'running') return
    if (!this.ready) this.start()
    const t = c.currentTime, indoors = world.shelter, { people, hooves, wheels } = life.visible ? life.near : { people: 0, hooves: 0, wheels: 0 }, open = 1 - indoors * 0.86
    // Ten people murmur, a hundred hum; in church they keep their voices down
    const crowd = (1 - exp(-people / 16)) * (0.55 + 0.45 * min(1, people / 45)) * (1 - indoors * 0.8)
    this.murmur.gain.setTargetAtTime(crowd * 0.4, t, 0.5)
    // Few people: one or two voices with long pauses. Many: all of them, one over the other
    for (const [i, v] of this.voices.entries()) if (t > v.until) {
      v.on = !v.on && people * 0.35 > i * random()
      v.until = t + (v.on ? 0.9 + random() * 2.6 : (0.25 + random() * 1.3) * (1 + 6 / (1 + people * 0.3)))
      v.turn.setTargetAtTime(v.on ? 0.55 + random() * 0.45 : 0, t, 0.07)
      if (v.on) { v.beat.setTargetAtTime(2.8 + random() * 2.4, t, 0.1); v.pitch.setTargetAtTime(v.f * (0.9 + random() * 0.24), t, 0.1) }
    }
    this.wheels.setTargetAtTime(min(1, wheels) * open * 0.3, t, 0.4)
    if (!life.visible) return
    const { crowd: C } = life, near = (r, test) => { let best = null, d = r; const look = (o) => { if (o.away < d && test(o)) (d = o.away), (best = o) }; C.around(world.camera.position.x, world.camera.position.z, r, look); return best }
    const some = (r, test) => { const l = []; C.around(world.camera.position.x, world.camera.position.z, r, (o) => { if (test(o)) l.push(o) }); return l.length ? l[(random() * l.length) | 0] : null }
    if ((this.call -= dt) < 0) {
      const o = some(48, (o) => o.kind === 'seller')
      this.call = (o ? 1.8 : 4) + random() * 6
      if (o && indoors < 0.5) { const { k, pan } = this.from(o.x, o.z, 16); this.cry(k * open, pan); if (o.rig.clips.has('call') && o.meshes.length === 1) { o.timer = 4; C.play(o, o.rig.clips.get('call')) } }
    }
    // Hooves: a walk in four beats, dull on earth and bright on stone
    if (hooves > 0.02 && (this.hoof -= dt) < 0) {
      this.hoof = 0.27 + random() * 0.05 - min(0.12, hooves * 0.03)
      const o = C.live.reduce((b, q) => (q.beast && q.radius > 0.4 && q.v > 0.2 && (!b || q.away < b.away) ? q : b), null)
      if (o) { const { k, pan } = this.from(o.x, o.z, 13), f = 1250 * (0.8 + random() * 0.45); this.burst('bandpass', f, 5, 0.5 * k * open, 0.07, pan); this.burst('bandpass', f * 0.42, 4, 0.4 * k * open, 0.09, pan, 0.012) }
    }
    if (wheels > 0.05 && (this.clank -= dt) < 0) { this.clank = 0.25 + random() * 0.6; const o = C.live.find((o) => o.yoked && o.away < 50); if (o) { const { k, pan } = this.from(o.x, o.z, 15); this.burst('lowpass', 260, 1, 0.5 * k * open, 0.16, pan); if (random() < 0.3) this.tone('sawtooth', [[0, 420, 0], [0.05, 460, 1], [0.3, 390, 0.6], [0.4, 380, 0]], 0.012 * k * open, pan, { formants: [[1500, 9, 1]] }) } }
    if ((this.hammer -= dt) < 0) {
      if (this.strokes-- > 0 && this.smith) { const { k, pan } = this.from(this.smith.x, this.smith.z, 22), v = 0.1 * k * open * (0.7 + random() * 0.5); for (const [f, l] of [[1980, 0.35], [3170, 0.24], [5230, 0.12]]) this.tone('sine', [[0, f, 1], [l, f, 0]], v * 0.5, pan); this.burst('highpass', 2500, 0.7, v * 1.6, 0.03, pan); this.hammer = 0.52 + random() * 0.05 } else { this.smith = near(70, (o) => o.kind === 'smith'); this.strokes = this.smith ? 5 + ((random() * 9) | 0) : 0; this.hammer = this.smith ? 2 + random() * 5 : 3 }
    }
    if ((this.hen -= dt) < 0) {
      const o = some(26, (o) => o.kind === 'hen')
      this.hen = o ? 1.6 + random() * 6 : 4
      if (o) { const { k, pan } = this.from(o.x, o.z, 9), n = 2 + ((random() * 5) | 0); for (let i = 0; i < n; i++) this.tone('sawtooth', [[0, 520, 0], [0.02, 640 + random() * 90, 1], [0.09, 430, 0]], 0.05 * k * open, pan, { delay: i * (0.16 + random() * 0.09), formants: [[1100, 4, 1], [2300, 6, 0.5]] }) }
    }
    if ((this.dog -= dt) < 0) {
      this.dog = 14 + random() * 40
      const o = some(85, (o) => o.kind === 'dog')
      if (o) { const { k, pan } = this.from(o.x, o.z, 34), n = 1 + ((random() * 4) | 0), f = 260 + random() * 160; for (let i = 0; i < n; i++) { this.tone('sawtooth', [[0, f, 0], [0.02, f * 1.5, 1], [0.08, f * 1.15, 0.7], [0.15, f * 0.7, 0]], 0.16 * k * open, pan, { delay: i * 0.34, formants: [[720, 3, 1], [1500, 4, 0.5]] }); this.burst('bandpass', 1100, 1.2, 0.12 * k * open, 0.1, pan, i * 0.34) } }
    }
    // Semantron: a plank struck with a mallet, slow at first and then faster
    if ((this.bell -= dt) < 0) {
      this.bell = 70 + random() * 120
      let best = null
      for (const [x, z] of this.bells) { const d = hypot(x - world.camera.position.x, z - world.camera.position.z); if (d < 260 && (!best || d < best[2])) best = [x, z, d] }
      if (best) { const { k, pan } = this.from(best[0], best[1], 95); let at = 0; for (let i = 0; i < 26; i++) { const f = i % 3 ? 590 : 470; this.tone('triangle', [[0, f, 1], [0.05, f, 0.4], [0.22, f, 0]], 0.16 * k * open, pan, { delay: at }); this.burst('bandpass', f * 2.7, 6, 0.16 * k * open, 0.05, pan, at); at += max(0.15, 0.62 - i * 0.026) } }
    }
  }
}
