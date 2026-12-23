// The movement of everybody, without drawing (tools/life/check.mjs runs it in Node). Walkers follow closed routes made by tools/life/build.mjs, each on a
// line of its own to the right or left of the route, as far as there is room. Where someone far away is follows from the clock alone; near the visitor
// people step round each other and him, wait when there is no room, stop for a chat and turn their heads.
import { POINT, SPOT, STAND, WALK, random } from './crowd-kinds.js'

const { sin, cos, atan2, abs, min, max, floor, sqrt, PI, exp, round } = Math, hypot = (a, b) => sqrt(a * a + b * b) // Math.hypot takes many times as long
export const ACTIVE = 350, NEAR = 48
const F = 10 // numbers per point of a route: x y z lo hi slopeLeft slopeRight s nx nz
const wrap = (a) => a - 2 * PI * round(a / (2 * PI))
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
/** The rig has more clips than some of its meshes can wear. */
const can = (o, clip) => o.rig.clips.has(clip) && (!o.knows || o.knows.includes(clip))

/** life.json + life.bin → { spots, routes, P } */
export function decode(head, buffer) {
  const spots = new Float32Array(buffer, 0, head.spots * SPOT), view = new DataView(buffer), total = head.routes.reduce((s, r) => s + r[2], 0), P = new Float64Array(total * F)
  let at = head.spots * SPOT * 4, n = 0
  if (buffer.byteLength < at + total * POINT) throw new Error('life.bin is too short')
  const routes = head.routes.map(([kind, count, points, x, y, z]) => {
    const r = { kind, count, first: n, points, length: 0, x: 0, z: 0, r: 0, on: false, units: [] }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
    for (let i = 0; i < points; i++, at += POINT, n++) {
      x += view.getInt16(at, true); y += view.getInt16(at + 2, true); z += view.getInt16(at + 4, true)
      const o = n * F
      P[o] = x / 100; P[o + 1] = y / 1000; P[o + 2] = z / 100; P[o + 3] = -view.getUint8(at + 6) / 100; P[o + 4] = view.getUint8(at + 7) / 100
      P[o + 5] = view.getInt8(at + 8) / 200; P[o + 6] = view.getInt8(at + 9) / 200
      x0 = min(x0, P[o]); x1 = max(x1, P[o]); z0 = min(z0, P[o + 2]); z1 = max(z1, P[o + 2])
    }
    const a = r.first, q = (i) => (a + ((i + points) % points)) * F
    for (let i = 0; i < points; i++) {
      const p = q(i), b = q(i - 1), c = q(i + 1), tx = P[c] - P[b], tz = P[c + 2] - P[b + 2], l = hypot(tx, tz) || 1
      P[p + 7] = r.length; P[p + 8] = -tz / l; P[p + 9] = tx / l
      r.length += hypot(P[c] - P[p], P[c + 2] - P[p + 2])
    }
    r.x = (x0 + x1) / 2; r.z = (z0 + z1) / 2; r.r = hypot(x1 - x0, z1 - z0) / 2
    return r
  })
  return { spots, routes, P }
}

/** What a walker carries and how he walks, by role: [clip, things to try, clip without the thing]. */
function gait(role, rnd, laden, quiet) {
  const p = rnd()
  if (role === 'porter' || laden) return p < 0.72 || laden && p < 0.6 ? rnd.pick([['walk-carry-shoulder', ['amphora-shoulder']], ['walk-carry-back', ['sack-back']], ['walk-carry-back', ['firewood-back', 'sack-back']], ['walk-carry-front', ['crate-front']], ['walk-carry-head', ['bundle-head']]]) : ['walk', []]
  if (role === 'water-carrier') return ['walk-carry-shoulder', ['water-yoke', 'amphora-shoulder']]
  if (/^old/.test(role)) return p < 0.6 ? ['walk-staff', ['staff'], 'walk-old'] : ['walk-old', []]
  if (quiet) return ['walk', p < 0.15 ? ['book'] : []]
  if (role === 'monk') return p < 0.12 ? ['walk-staff', ['staff']] : ['walk', p < 0.25 ? ['book'] : []]
  if (/^woman/.test(role)) return p < 0.16 ? ['walk-carry-head', rnd() < 0.5 ? ['basket-head', 'bundle-head'] : ['bundle-head']] : p < 0.34 ? ['walk', ['jug-hand']] : p < 0.42 ? ['walk-brisk', []] : ['walk', []]
  if (role === 'farmer') return p < 0.2 ? ['walk-carry-back', ['firewood-back', 'sack-back']] : p < 0.42 ? ['walk-staff', ['staff']] : ['walk', []]
  if (role === 'soldier') return ['walk-staff', ['spear-shield']]
  if (role === 'guard-varangian') return ['walk-staff', rnd() < 0.6 ? ['axe-long'] : ['spear-shield']]
  if (role === 'man-poor' || role === 'sailor') return p < 0.16 ? ['walk-carry-shoulder', ['amphora-shoulder']] : p < 0.26 ? ['walk-carry-back', ['sack-back']] : ['walk', []]
  return [p < 0.1 && !/rich|official|priest/.test(role) ? 'walk-brisk' : 'walk', []]
}

export class Crowd {
  /** cast: crowd-cast.js. people: the most who may live here, for weak computers. */
  constructor({ spots, routes, P }, cast) {
    Object.assign(this, { spots, routes, P, cast, all: [], time: 0, live: [], cells: new Map(), frame: 0 })
    this.settle()
    this.start()
    this.buckets = new Int32Array(4096)
    this.next = new Int32Array(this.all.length + 1)
    this.last = [1e9, 1e9]
    this.behind = [] // riders and carts, who follow somebody of `live`
    this.changed = true
    this.sight = new Int32Array(this.all.length + 1).fill(1e9) // by unit: the frame in which one of them was last drawn
  }
  /** Everybody who stands or sits. */
  settle() {
    const { spots } = this
    for (let i = 0; i < spots.length / SPOT; i++) {
      const [x, y, z, yaw, kind, h, group] = spots.subarray(i * SPOT, i * SPOT + SPOT), K = STAND[kind], rnd = random(i + 1)
      let made = null
      if (K.beast) {
        const role = rnd.weighted(K.beast), clips = K.clips.slice(floor(rnd() ** 1.5 * K.clips.length)).concat(K.clips)
        // Feathers do not swap: without a goose there is no goose
        if (role === 'goose' && this.cast.bodies(role)[1] !== 'goose') continue
        made = this.cast.make(role, i, clips, { load: K.load ?? 0, saddle: !!K.saddle })
      } else {
        const role = rnd.weighted(K.who), k = floor(rnd() ** 1.7 * K.clips.length), carry = Object.entries(K.carry ?? {}).filter(([, p]) => rnd() < p).map(([n]) => n)
        made = this.cast.make(role, i, K.clips.slice(k).concat(K.clips), { carry, must: K.must, bare: K.bare })
      }
      if (!made) continue
      const o = this.person(made, i)
      Object.assign(o, { still: true, x, y, z, yaw, home: yaw, kind: K.name, group, seat: h, clips: K.clips.filter((c) => can(made, c)) })
      if (h) this.sit(o)
      o.f = rnd() * o.clip.frames
      const key = floor(x / 40) * 65536 + floor(z / 40)
      if (!this.cells.has(key)) this.cells.set(key, { x: floor(x / 40) * 40 + 20, z: floor(z / 40) * 40 + 20, list: [] })
      this.cells.get(key).list.push(o)
    }
  }
  /** Moves somebody so that the hips are over the seat. The clip says how high its seat is; hips: where the pelvis is in the clip. */
  sit(o) {
    const { clip, size } = o, [hx, , hz] = clip.hips ?? [0, 0, 0], c = cos(o.yaw), s = sin(o.yaw)
    o.x -= (hx * c - hz * s) * size
    o.z -= (hx * s + hz * c) * size
    o.y += o.seat - (clip.seat ?? 0.45) * size
  }
  person(made, seed) {
    const clip = made.rig.clips.get(made.clip), o = {
      ...made, id: this.all.length, seed, clip, f: 0, was: null, g: 0, blend: 0, rate: 0.93 + ((seed * 0.618) % 1) * 0.14, timer: 3 + ((seed * 0.755) % 1) * 9, look: 0, still: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, slope: 0,
      route: null, s: 0, u: 0, side: 0, want: 0, pace: 0, seg: 0, leader: null, gap: 0, du: 0, wait: 0, ghost: 0, rest: 0, on: null, tow: 0, group: 0, shy: (seed * 0.7548) % 1, alone: 0, hidden: 0, checked: 0, away: 0, due: 0, unit: 0, wide: false, rx: 0, rz: 0, duLo: 0, duHi: 0, rank: 0, file: 0, walk: clip, stop: null, tx: 0, tz: -1, vx: 0, vz: 0, limit: 9, other: null, lean: 0, sway: 0,
    }
    o.index = o.id
    this.all.push(o)
    return o
  }
  /** Everybody who walks. */
  start() {
    this.routes.forEach((r, ri) => {
      const K = WALK[r.kind], rnd = random(9000 + ri), n = r.count
      for (let j = 0; j < n; j++) {
        let p = rnd(), unit = 'single'
        for (const [name, share] of Object.entries(K.units)) { if ((p -= share) < 0) { unit = name; break } }
        const seed = 100000 + ri * 64 + j * 7, list = this.unit(unit, K, seed, rnd)
        if (!list.length) continue
        const lead = list[0], s0 = ((j + rnd.range(-0.3, 0.3)) / n) * r.length, tempo = list.length > 1 ? rnd.range(0.8, 1) : rnd() < 0.15 ? rnd.range(1.15, 1.28) : rnd.range(0.84, 1.12), pace = min(...list.filter((o) => !o.on && !o.tow).map((o) => (o.other ? o.walk.speed + (o.other.speed - o.walk.speed) * o.lean : o.walk.speed || 1.1) * o.size * o.rate)) * (K.run ? 1 : tempo) // strollers, most, and some in a hurry
        // Most keep to the side they walk on, a few go in the middle
        const q = clamp(0.5 + (rnd() - 0.42) * 0.95, 0, 1)
        r.units.push({ s0, pace: K.quiet ? pace * 0.84 : pace, q, list })
        // How far the others walk to his left and right
        for (const o of list) if (o.pair) { lead.duLo = min(lead.duLo, o.du); lead.duHi = max(lead.duHi, o.du) }
        for (const o of list) Object.assign(o, { rank: list.indexOf(o), route: r, pace: K.quiet ? pace * 0.84 : pace, q, f: rnd() * o.clip.frames, unit: lead.id, kindOf: K.name, leader: o === lead ? null : (o.leader ?? lead), wide: list.length > 1 })
      }
    })
  }
  /** One walker, or several who belong together; the first leads. gap = metres behind the leader, du = metres to his right. */
  unit(unit, K, seed, rnd) {
    const { cast } = this, list = [], put = (role, wants, o = {}, more = {}) => {
      const made = cast.make(role, seed + list.length, wants, { bare: K.bare, ...o })
      if (!made) return null
      const p = this.person(made, seed + list.length)
      // Someone who cannot walk in this mesh is left out
      if (!more.on && !more.tow && !(p.clip.speed > 0)) { this.all.pop(); return null }
      // With something in his hands he can only stand as the thing allows; if it does not, he waits in mid-step
      p.stop = p.fits ? p.rig.clips.get(['stand', 'stand-2', 'guard', 'listen'].find((c) => p.fits.includes(c))) ?? null : p.rig.clips.get(/lead/.test(p.clip.name) ? 'stand-2' : 'stand') ?? p.rig.clips.get('stand') ?? p.clip
      // Nobody walks quite like his neighbour: a share of the brisk or of the old walk, which are in step with the common one
      if (p.clip.name === 'walk' && !p.beast) {
        const h = (p.seed * 0.5698) % 1, k = (p.seed * 0.3247) % 1, name = h < 0.45 ? 'walk-brisk' : h < 0.75 ? 'walk-old' : '', other = can(p, name) ? p.rig.clips.get(name) : null
        if (other && (!p.fits || p.fits.includes(name))) { p.other = other; p.lean = name === 'walk-old' ? 0.1 + k * 0.28 : 0.15 + k * 0.35 }
      }
      list.push(Object.assign(p, more))
      return p
    }
    const single = (role, more) => { const [clip, carry, bare = 'walk'] = K.run ? ['run-child', []] : gait(role, rnd, K.laden, K.quiet); return put(role, [clip, bare], { carry, bound: /carry|staff/.test(clip) }, more) }
    const beast = (table) => { const t = Object.fromEntries(Object.entries(table).filter(([k]) => cast.has(k))); return Object.keys(t).length ? rnd.weighted(t) : null }
    if (unit === 'donkey') {
      const role = beast({ donkey: 5, mule: 1.6, ...(K.name === 'gate' ? { camel: 0.9 } : {}) })
      if (role) { const man = put(rnd.pick(['man-poor', 'farmer', 'porter']), ['walk-lead', 'walk']); if (man) put(role, ['walk'], { load: 0.85 }, { gap: role === 'camel' ? 2.9 : 2.25, du: 0.1, led: true }) }
      if (list.length) return list
    }
    if (unit === 'rider') {
      const role = beast({ mule: 2, horse: 2.4, donkey: 0.8 }), horse = role && put(role, ['walk'], { saddle: true })
      if (horse) { put(rnd.pick(['man-rich', 'official', 'soldier', 'man', 'priest', 'monk']), ['ride', 'sit-bench'], {}, { on: horse }); return list }
    }
    if (unit === 'handcart' && cast.has('handcart')) {
      // The cart goes first, the handles end 1.22 m behind its axle
      if (put('handcart', ['roll'])) { put('porter', ['walk-push', 'walk'], {}, { gap: 1.22, du: 0 }); return list }
    }
    if (unit === 'cart' && cast.has('ox') && cast.has('cart')) {
      const ox = put('ox', ['pull', 'walk'], {}, { yoked: true })
      if (ox) { put('cart', ['roll', 'stand'], {}, { tow: 1, gap: 3.1 }); put('man-poor', ['walk-staff', 'walk'], { carry: ['staff'] }, { gap: 0.2, du: -1.25 }); return list }
    }
    if (unit === 'flock') {
      const kind = beast({ goat: 1, sheep: 1.3 })
      if (kind) {
        const n = 6 + floor(rnd() * 7)
        for (let i = 0; i < n; i++) put(i && rnd() < 0.2 && cast.has('goat') ? 'goat' : kind, ['walk'], {}, { gap: i ? floor((i + 1) / 2) * 0.95 + rnd() * 0.3 : 0, du: i ? (i % 2 ? -1 : 1) * (0.28 + rnd() * 0.22) : 0, herd: true })
        put('farmer', ['walk-staff', 'walk'], { carry: ['staff'] }, { gap: (n / 2) * 0.95 + 1.5 })
        return list
      }
    }
    if (unit === 'dog') { if (cast.has('dog')) put('dog', ['walk']); return list }
    if (!Object.keys(K.who).length) return list
    const role = rnd.weighted(K.who)
    if (unit === 'pair') { if (single(role)) { const other = /child/.test(role) ? role : rnd() < 0.7 ? role : rnd.weighted(K.who); single(/child/.test(other) ? role : other, { gap: rnd.range(-0.1, 0.25), du: 0.62 * (rnd() < 0.5 ? -1 : 1), pair: true }) } return list }
    if (unit === 'group') {
      // Two in front, one or two behind them
      const n = 3 + (rnd() < 0.35), side = rnd() < 0.5 ? -1 : 1
      for (let i = 0; i < n; i++) if (!single(/child/.test(role) ? 'man' : rnd() < 0.6 ? role : rnd.weighted(K.who), i ? { gap: (i > 1 ? 0.95 : 0) + rnd.range(-0.12, 0.2), du: side * [0, 0.64, 0.12, 0.76][i], pair: true } : undefined) && !i) break
      return list
    }
    if (unit === 'family') { if (put(rnd.pick(['woman', 'woman-poor', 'man', 'woman']), ['walk'])) put(rnd.pick(['child-boy', 'child-girl']), ['walk', 'run-child'], {}, { gap: 0.1, du: rnd() < 0.5 ? -0.5 : 0.5, pair: true }); return list }
    single(role)
    return list
  }
  // ---------------------------------------------------------------- places on a route
  /** Puts o at s, u of its route. */
  place(o) {
    const { P } = this, r = o.route, n = r.points, a0 = r.first
    let s = o.s % r.length
    if (s < 0) s += r.length
    o.s = s
    let k = o.seg
    if (!(P[(a0 + k) * F + 7] <= s)) k = 0
    // Far ahead: by halves, else step by step
    if (k < n - 1 && P[(a0 + min(n - 1, k + 4)) * F + 7] <= s) { let lo = k, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; P[(a0 + m) * F + 7] <= s ? (lo = m) : (hi = m - 1) } k = lo }
    while (k < n - 1 && P[(a0 + k + 1) * F + 7] <= s) k++
    o.seg = k
    const a = (a0 + k) * F, b = (a0 + (k + 1 === n ? 0 : k + 1)) * F, s0 = P[a + 7], l = (k + 1 === n ? r.length : P[b + 7]) - s0 || 1, t = (s - s0) / l
    o.lo = P[a + 3] + (P[b + 3] - P[a + 3]) * t
    o.hi = P[a + 4] + (P[b + 4] - P[a + 4]) * t
    const u = o.u, h = (q) => P[q + 1] + (u < 0 ? -u * P[q + 5] : u * P[q + 6])
    o.x = P[a] + P[a + 8] * u + (P[b] + P[b + 8] * u - P[a] - P[a + 8] * u) * t
    o.z = P[a + 2] + P[a + 9] * u + (P[b + 2] + P[b + 9] * u - P[a + 2] - P[a + 9] * u) * t
    o.y = h(a) + (h(b) - h(a)) * t
    o.tx = (P[b] - P[a]) / l
    o.tz = (P[b + 2] - P[a + 2]) / l
    o.slope = (h(b) - h(a)) / l
    // On the outside of a bend one has farther to go than along the route
    o.stretch = max(0.4, hypot(P[b] + P[b + 8] * u - P[a] - P[a + 8] * u, P[b + 2] + P[b + 9] * u - P[a + 2] - P[a + 9] * u) / l)
  }
  /** Members of the unit fall in where they belong. */
  fall(o) {
    const l = o.leader
    o.s = l.s - o.gap
    o.u = l.u + o.du
    this.place(o)
    o.u = clamp(o.u, o.lo, o.hi)
    this.place(o)
  }
  wake(r) {
    r.on = this.changed = true
    for (const g of r.units) for (const o of g.list) {
      if (o.on || o.tow) continue
      if (!o.leader) { o.s = (g.s0 + g.pace * this.time) % r.length; o.u = 0; this.place(o); o.u = o.want = o.lo + (o.hi - o.lo) * g.q; this.place(o) } else this.fall(o)
      o.v = o.pace
      o.rest = o.wait = o.due = 0
      o.yaw = atan2(o.tx, -o.tz)
      this.play(o, o.walk, true)
    }
    for (const g of r.units) for (const o of g.list) if (o.tow) this.drag(o, 0, true)
  }
  sleep(r) {
    r.on = false
    this.changed = true
    for (const g of r.units) g.s0 = (((g.list[0].s - g.pace * this.time) % r.length) + r.length) % r.length
  }
  // ---------------------------------------------------------------- one step of time
  /** x, y, z: feet of the visitor; flying: he is not among the people. */
  step(dt, x, y, z, flying = false) {
    this.time += dt
    this.frame++
    const { routes, live } = this, jump = hypot(x - this.last[0], z - this.last[1]) > 40, vx = jump || !dt ? 0 : (x - this.last[0]) / dt, vz = jump || !dt ? 0 : (z - this.last[1]) / dt
    this.last = [x, z]
    // Which routes come near? All at once after a jump, else an eighth per frame
    if (jump || this.frame === 1) { for (const r of routes) this.reach(r, x, z, 0) } else for (let i = this.frame % 8; i < routes.length; i += 8) this.reach(routes[i], x, z, 25)
    if (this.changed) {
      this.changed = false
      live.length = this.behind.length = 0
      for (const r of routes) if (r.on) for (const g of r.units) for (const o of g.list) (o.on || o.tow ? this.behind : live).push(o)
    }
    // Everybody near the visitor goes into a grid of 3 m
    const { buckets, next } = this, key = (a, b) => (Math.imul(floor(a / 3), 73856093) ^ Math.imul(floor(b / 3), 19349663)) & 4095
    buckets.fill(-1)
    this.key = key
    for (let i = 0; i < live.length; i++) {
      const o = live[i]
      o.away = hypot(o.x - x, o.z - z)
      if (o.away < NEAR + 8) { const k = key(o.x, o.z); next[i] = buckets[k]; buckets[k] = i }
    }
    const visitor = flying ? null : { x, y, z, vx: clamp(vx, -6, 6), vz: clamp(vz, -6, 6), radius: 0.34 }
    for (let i = 0; i < live.length; i++) {
      const o = live[i]
      if (o.away < NEAR && !o.leader) { if ((i + this.frame) % 3 === 0 || dt > 0.05) this.think(o, visitor) } else if (!o.leader) { o.limit = o.pace; o.rest = 0; o.want = o.lo + (o.hi - o.lo) * o.q }
      // Far away or out of sight a step every few frames is enough; those who belong together step together (`sight`: see crowd.js)
      const d = (o.leader ?? o).away, every = d > 30 && this.frame - this.sight[o.unit] > 3 ? 6 : d > 180 ? 4 : d > 90 ? 2 : 1
      o.due += dt
      if (every > 1 && (this.frame + o.unit) % every) continue
      this.go(o, o.due)
      o.due = 0
    }
    for (const o of this.behind) if (o.tow) this.drag(o, dt); else { const m = o.on; o.x = m.x; o.y = m.y; o.z = m.z; o.yaw = m.yaw; o.away = m.away; o.slope = 0 }
    if (visitor) for (const o of live) if (o.away < 1.6 && o.route && !o.on && !o.tow) this.yield(o, visitor, dt)
    if (visitor) this.look(visitor, dt)
  }
  /** Whatever the plan was, nobody walks through the visitor: one step to the side, and no step forward. */
  yield(o, v, dt) {
    if (abs(o.y - v.y) > 1.5 || o.ghost > 0) return
    const dx = o.x - v.x, dz = o.z - v.z, d = hypot(dx, dz), w = o.radius + v.radius, ahead = -(dx * o.tx + dz * o.tz)
    if (d > w + 0.3) return
    if (ahead > 0.05) o.v = min(o.v, max(0, (d - w) * 3))
    if (d > w + 0.05) return
    const b = -dx * o.tz + dz * o.tx, u = clamp(o.u + (b < 0 ? -1 : 1) * min(1.3 * dt, w + 0.05 - d), o.lo ?? -9, o.hi ?? 9)
    if (u !== o.u) { o.u = u; this.place(o) }
  }
  reach(r, x, z, margin) {
    const d = hypot(r.x - x, r.z - z) - r.r
    if (!r.on && d < ACTIVE) this.wake(r)
    else if (r.on && d > ACTIVE + margin) this.sleep(r)
  }
  /** Where to walk and how fast: a free line within the room of the route, nearest to one's own. */
  think(o, visitor) {
    const lo = o.lo, hi = o.hi, nx = -o.tz, nz = o.tx, wish = lo + (hi - lo) * o.q, ahead = 1.3 + o.v * 2.4, { live, buckets, next, key } = this, block = this.block ??= [], ghost = o.ghost > 0
    let n = 0, near = 1e9
    const meet = (p, r, vx, vz) => {
      if (abs((p.y ?? o.y) - o.y) > 1.6) return
      const dx = p.x - o.x, dz = p.z - o.z, a = dx * o.tx + dz * o.tz
      if (a < -0.25 || a > ahead) return
      const along = vx * o.tx + vz * o.tz, closing = o.pace - along, w = o.radius + r + 0.14
      if (closing < 0.12 && a > w * 1.2) return
      // Where will he be when we meet?
      const t = min(2.2, max(0, a - w) / max(0.25, closing)), b = dx * nx + dz * nz + (vx * nx + vz * nz) * t
      if (abs(b) > w + hi - lo) return
      block[n * 3] = o.u + b - w; block[n * 3 + 1] = o.u + b + w; block[n * 3 + 2] = a - w; n++
    }
    if (o.rest <= 0) {
      if (!ghost) {
        const cx = o.x + o.tx * ahead * 0.5, cz = o.z + o.tz * ahead * 0.5, R = ahead * 0.5 + 0.8
        for (let i = floor((cx - R) / 3); i <= floor((cx + R) / 3); i++) for (let j = floor((cz - R) / 3); j <= floor((cz + R) / 3); j++) for (let k = buckets[key(i * 3 + 1, j * 3 + 1)]; k >= 0; k = next[k]) {
          const p = live[k]
          if (p.unit === o.unit || p.ghost > 0 || abs(p.x - cx) > R + 1 || abs(p.z - cz) > R + 1) continue
          meet(p, p.radius + (p.led || p.yoked ? 0.25 : 0), p.vx, p.vz)
        }
      }
      // Who has waited long enough squeezes past, and pushes him a little (pushVisitor in crowd.js)
      if (visitor && !ghost) meet(visitor, visitor.radius, visitor.vx, visitor.vz)
    }
    // Free line nearest to one's own; to the right when in doubt
    const free = (u) => { for (let i = 0; i < n; i++) if (u > block[i * 3] + 1e-4 && u < block[i * 3 + 1] - 1e-4) return false; return true }
    let best = null, cost = 1e9
    const { duLo, duHi } = o
    if (duHi > duLo) for (let i = 0; i < n; i++) { block[i * 3] -= duHi; block[i * 3 + 1] -= duLo }
    const test = (u) => { if (u < lo - 1e-3 || u > hi + 1e-3 || !free(u)) return; const c = abs(u - wish) * 0.4 + abs(u - o.u) - (u > o.u ? 0.12 : 0); if (c < cost) (cost = c), (best = u) }
    test(clamp(wish, lo, hi))
    for (let i = 0; i < n; i++) { test(block[i * 3]); test(block[i * 3 + 1]) }
    if (duHi > duLo) {
      const none = best === null
      for (let i = 0; i < n; i++) { block[i * 3] += duHi; block[i * 3 + 1] += duLo }
      // No room for all of them side by side: one behind the other
      if (none) { o.file = 1.6; test(clamp(wish, lo, hi)); for (let i = 0; i < n; i++) { test(block[i * 3]); test(block[i * 3 + 1]) } }
    }
    let limit = o.pace
    for (let i = 0; i < n; i++) if (o.u > block[i * 3] && o.u < block[i * 3 + 1]) near = min(near, block[i * 3 + 2])
    if (best === null) limit = clamp((near - 0.05) * 1.1, 0, o.pace)
    else if (near < 1.1) limit = clamp((near + 0.15) * 1.2, 0.25, o.pace)
    o.want = best ?? o.u
    o.limit = limit
  }
  /** Nobody within r metres, and nobody on his way there to stop? */
  room(o, x, z, r) {
    const { buckets, next, live, key } = this
    for (let i = floor((x - 2) / 3); i <= floor((x + 2) / 3); i++) for (let j = floor((z - 2) / 3); j <= floor((z + 2) / 3); j++) for (let k = buckets[key(i * 3 + 1, j * 3 + 1)]; k >= 0; k = next[k]) {
      const p = live[k], l = p.leader ?? p
      if (p.unit !== o.unit && abs(p.y - o.y) < 1.5 && (hypot(p.x - x, p.z - z) < r || (l.rest > 0 && hypot(l.rx - x, l.rz - z) < r + (l.wide ? 0.6 : 0)))) return false
    }
    return true
  }
  go(o, dt) {
    const r = o.route, l = o.leader
    if (l) {
      // Fall in with the leader: side by side where there is room, behind him where not
      const file = o.pair && l.file > 0
      let u = l.u + o.du * (file ? 0.15 : 1), gap = file ? max(o.gap, 0.85 * o.rank) : o.gap
      const c = clamp(u, o.lo, o.hi)
      if (o.pair && abs(c - l.u) < 0.5) gap = max(gap, 0.85)
      let d = l.s - gap - o.s
      d -= r.length * round(d / r.length)
      if (abs(d) > 9) { this.fall(o); d = 0 }
      o.want = c
      const v = clamp(l.v + d * 1.4, 0, o.pace * 1.7)
      o.v += (v - o.v) * (1 - exp(-dt * 5))
    } else {
      if (o.ghost > 0) o.ghost -= dt
      if (o.file > 0) o.file -= dt
      if (o.rest > 0) { o.rest -= dt; o.v *= exp(-dt * 5); o.want = o.side > 0 ? o.hi : o.lo } else {
        o.v += (o.limit - o.v) * (1 - exp(-dt * (o.limit < o.v ? 7 : 3)))
        if (o.away < NEAR && o.v < o.pace * 0.2) { if ((o.wait += dt) > 4 + o.shy * 3) (o.ghost = 2.5), (o.wait = 0) } else o.wait = 0
        // Now and then somebody stops: at the edge, for a look or a word
        if (o.away < NEAR && !o.led && !o.herd && !o.yoked && o.stop && o.kindOf !== 'porters' && (o.timer -= dt) < 0) { o.timer = 35 + 60 * ((o.id * 0.618 + this.time * 0.13) % 1); if (o.hi - o.lo > 0.9) {
          // … if there is room, also for those who are with him
          const side = o.u > (o.lo + o.hi) / 2 ? 1 : -1, u = side > 0 ? o.hi : o.lo, X = o.x - o.tz * (u - o.u), Z = o.z + o.tx * (u - o.u)
          if (this.room(o, X, Z, o.wide ? 1.35 : 0.72)) { o.rest = o.kindOf === 'kids' ? 2 : 5 + 13 * ((o.id * 0.755 + this.time * 0.37) % 1); o.side = side; o.rx = X; o.rz = Z } else o.timer = 2 + o.shy * 5
        } }
      }
    }
    if (o.v < 0.02) o.v = 0
    const x0 = o.x, z0 = o.z
    o.s += (o.v * dt) / (o.stretch || 1)
    const du = clamp(o.want - o.u, -1, 1) * (1 - exp(-dt * 2.2)), most = (0.12 + o.v * 0.42) * dt
    o.u = clamp(o.u + clamp(du, -most, most), o.lo ?? -9, o.hi ?? 9)
    this.place(o)
    const dx = o.x - x0, dz = o.z - z0, d = hypot(dx, dz)
    if (dt > 0) { o.vx = dx / dt; o.vz = dz / dt }
    let to = d > 1e-4 && o.v > 0.15 ? atan2(dx, -dz) : o.v > 0.15 ? atan2(o.tx, -o.tz) : o.yaw
    // Those who stop together face each other
    const mate = o.pair ? l : null
    if (mate && mate.rest > 0 && o.v < 0.2) to = atan2(mate.x - o.x, -(mate.z - o.z))
    else if (o.rest > 0 && o.v < 0.2 && o.mate) to = atan2(o.mate.x - o.x, -(o.mate.z - o.z))
    if (mate) mate.mate = o
    o.yaw += clamp(wrap(to - o.yaw) * (1 - exp(-dt * 6)), -3.2 * dt, 3.2 * dt)
    o.yaw = wrap(o.yaw)
    // Legs: the clip passes as fast as the ground does
    if (o.v > 0.14) this.play(o, o.walk)
    else if (o.v < 0.07 && o.clip === o.walk && o.stop) this.play(o, o.rest > 0 && (mate || o.mate) && can(o, o.id % 2 ? 'talk' : 'listen') && o.meshes.length === 1 ? o.rig.clips.get(o.id % 2 ? 'talk' : 'listen') : o.stop)
    this.run(o, dt, d)
  }
  /** A cart behind its ox. */
  drag(o, dt, first = false) {
    const l = o.leader, x0 = o.x, z0 = o.z
    if (first) { o.s = l.s - o.gap; o.u = l.u; this.place(o) } else {
      // The shafts pull: the axle follows at a fixed distance
      const d = hypot(l.x - o.x, l.z - o.z) || 1, k = (d - o.gap) / d
      o.x += (l.x - o.x) * k; o.z += (l.z - o.z) * k
      const q = { ...o, s: l.s - o.gap, u: l.u, seg: 0 }
      this.place(q)
      o.y += (q.y - o.y) * (1 - exp(-dt * 8)); o.slope = q.slope
    }
    o.yaw = atan2(l.x - o.x, -(l.z - o.z))
    o.away = l.away
    this.run(o, dt, hypot(o.x - x0, o.z - z0))
  }
  /** Changes the clip, softly unless now. */
  play(o, clip, now = false) {
    if (o.clip === clip) return
    if (!now && o.away < 60) { o.was = o.clip; o.g = o.f; o.blend = 1 } else { o.was = null; o.blend = 0 }
    o.clip = clip
    o.f = clip.speed ? (o.id * 0.618 % 1) * clip.frames : (o.id * 0.755 % 1) * clip.frames
  }
  run(o, dt, moved) {
    const { clip, other } = o
    let step
    if (other && clip === o.walk) {
      // The second clip fades with the pace, so that nothing jumps when somebody stops
      const to = o.was ? 0 : o.lean * clamp((o.v / o.pace - 0.3) * 2, 0, 1)
      o.sway += clamp(to - o.sway, -dt * 1.5, dt * 1.5)
      const a = (clip.speed * clip.frames) / clip.fps, b = (other.speed * other.frames) / other.fps
      step = (moved / ((a + (b - a) * o.sway) * o.size)) * clip.frames
    } else step = clip.speed ? (moved / (clip.speed * o.size)) * clip.fps : clip.fps * dt * o.rate
    o.f = clip.loop === false ? min(clip.frames - 1.01, o.f + step) : (o.f + step) % clip.frames
    if (o.was) {
      o.blend -= dt / 0.35
      if (o.blend <= 0) { o.was = null; o.blend = 0 } else if (!o.was.speed) o.g = (o.g + o.was.fps * dt) % o.was.frames
    }
  }
  /** Somebody who stands: time passes, and those in talk take turns. */
  idle(o, dt) {
    this.run(o, dt, 0)
    if (o.away < 60 && o.clips.length > 1 && !o.seat && (o.timer -= dt) < 0) {
      o.timer = 5 + ((o.id * 0.618 + this.time * 0.71) % 1) * 11
      const k = floor(((o.id * 0.755 + this.time * 0.37) % 1) * o.clips.length)
      // What is in the hands stays there: only clips the thing goes with
      if (o.meshes.length === 1) this.play(o, o.rig.clips.get(o.clips[k]))
    }
  }
  /** Heads turn to a visitor who comes close. */
  look(v, dt) {
    const turn = (o) => {
      let to = 0
      if (!o.beast && o.shy < 0.8 && o.away < 6.5 && o.away > 0.4 && abs(o.y - v.y) < 2) { const a = wrap(atan2(v.x - o.x, -(v.z - o.z)) - o.yaw); if (abs(a) < 1.9) to = clamp(a, -1.1, 1.1) * min(1, (6.5 - o.away) / 1.5) }
      o.look += (to - o.look) * (1 - exp(-dt * 4))
    }
    for (const o of this.live) if (o.away < 9 || abs(o.look) > 0.01) turn(o)
    this.around(v.x, v.z, 9, turn)
  }
  /** fn(o) for everybody standing within r. */
  around(x, z, r, fn) {
    for (let i = floor((x - r) / 40); i <= floor((x + r) / 40); i++) for (let j = floor((z - r) / 40); j <= floor((z + r) / 40); j++) for (const o of this.cells.get(i * 65536 + j)?.list ?? []) { const d = hypot(o.x - x, o.z - z); if (d < r) { o.away = d; fn(o) } }
  }
}
