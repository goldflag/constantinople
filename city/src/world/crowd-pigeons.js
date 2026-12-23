// Pigeons on the forums: they walk about and peck, and fly up together when the visitor comes near, circle once and come down again, there or a little further on.
import { random } from './crowd-kinds.js'

const { sin, cos, atan2, PI, exp, min, max, sqrt } = Math, hypot = (a, b) => sqrt(a * a + b * b)
const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)), smooth = (t) => t * t * (3 - 2 * t)

export class Pigeons {
  constructor(life, places) {
    const { crowd } = life, { cast } = crowd
    this.flocks = []
    if (!cast.has('pigeon')) return
    places.forEach(([x, y, z, r, n], i) => {
      const rnd = random(500 + i), birds = []
      for (let k = 0; k < n; k++) {
        const made = cast.make('pigeon', 50000 + i * 40 + k, ['peck', 'stand', 'walk'])
        if (!made) return
        const o = crowd.person(made, 50000 + i * 40 + k), a = rnd() * 6.283, d = r * Math.sqrt(rnd())
        Object.assign(o, { x: x + cos(a) * d, y, z: z + sin(a) * d, yaw: rnd() * 6.283, hx: x + cos(a) * d, hz: z + sin(a) * d, p: rnd(), q: rnd(), t: -1, moving: 0, still: true, bird: true })
        o.peck = made.rig.clips.get('peck') ?? made.clip
        o.up = made.rig.clips.get('fly') ?? made.clip
        o.go = made.rig.clips.get('walk') ?? o.peck
        birds.push(o)
      }
      this.flocks.push({ x, y, z, r, birds, up: -1, rest: 0, dx: 0, dz: 0 })
    })
  }
  update(dt, eye, high) {
    for (const f of this.flocks) {
      const d = hypot(f.x - eye.x, f.z - eye.z)
      f.away = d
      if (d > 200) continue
      if (f.up < 0) {
        if ((f.rest -= dt) < 0 && !high && d < 4.6 + f.r && Math.abs(eye.y - f.y) < 4) {
          f.up = 0
          // They fly off from him, and come down where he is not
          const l = d || 1
          f.dx = (f.x - eye.x) / l; f.dz = (f.z - eye.z) / l
        }
      } else if ((f.up += dt) > 16) { f.up = -1; f.rest = 2 }
      for (const o of f.birds) {
        o.away = hypot(o.x - eye.x, o.z - eye.z)
        const start = o.p * 0.9, time = f.up < 0 ? -1 : f.up - start, T = 9.5 + o.q * 4
        if (time > 0 && time < T) {
          // Up within a second and a half, two rounds over the square, then down in a glide
          const u = time / T, lift = smooth(min(1, time / 2.2)) * smooth(min(1, (T - time) / 3)), R = (5 + o.p * 5) * lift, a = o.q * 0.8 + u * 4 * PI + atan2(f.dz, f.dx), e = 6 * lift
          const x = o.hx + (cos(a) - cos(o.q * 0.8)) * 0 + cos(a) * R + f.dx * e, z = o.hz + sin(a) * R + f.dz * e, y = f.y + lift * (4.5 + o.p * 3.5) + 0.3 * sin(time * 2 + o.p * 6) * lift
          const vx = (x - o.x) / max(dt, 1e-3), vz = (z - o.z) / max(dt, 1e-3)
          if (hypot(vx, vz) > 0.3) o.yaw = wrap(o.yaw + wrap(atan2(vx, -vz) - o.yaw) * (1 - exp(-dt * 9)))
          o.x = x; o.y = y; o.z = z
          this.play(o, o.up)
          o.f = (o.f + o.clip.fps * dt * (0.9 + o.p * 0.3)) % o.clip.frames
        } else {
          o.y = f.y
          // A few steps, then pecking again
          if ((o.moving -= dt) < -2 - o.q * 5) { o.moving = 0.5 + o.p * 1.4; o.p = (o.p * 7.31 + 0.137) % 1; const back = hypot(o.x - f.x, o.z - f.z) > f.r; o.to = back ? atan2(f.x - o.x, -(f.z - o.z)) : o.yaw + (o.p - 0.5) * 3 }
          if (o.moving > 0) { o.yaw = wrap(o.yaw + wrap(o.to - o.yaw) * (1 - exp(-dt * 6))); const v = 0.22; o.x += sin(o.yaw) * v * dt; o.z -= cos(o.yaw) * v * dt; this.play(o, o.go); o.f = (o.f + (o.go.speed ? (v / (o.go.speed * o.size)) : 1) * o.clip.fps * dt) % o.clip.frames; o.hx = o.x; o.hz = o.z } else { this.play(o, o.peck); o.f = (o.f + o.clip.fps * dt * o.rate) % o.clip.frames }
        }
      }
    }
  }
  play(o, clip) { if (o.clip !== clip) { o.clip = clip; o.f = o.p * clip.frames } }
  draw(show) { for (const f of this.flocks) if (f.away < 150) for (const o of f.birds) show(o) }
}
