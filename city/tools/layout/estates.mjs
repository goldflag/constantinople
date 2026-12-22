// Large walled properties inside the built-up quarters. The city of the 10th century was not one carpet of houses: between
// the crowded streets lay the houses of the great families (oikoi) with courts, a hall, a chapel and gardens, and dozens of
// convents. Their ground is taken before the lanes are drawn, so lanes and houses go round them.
import { BIT, PI, abs, atan2, cos, floor, hypot, inside, max, min, noise, round, segment, sin } from './lib.mjs'
import { G } from '../../src/world/ground-kinds.js'

const STOP = BIT.water | BIT.site | BIT.wall | BIT.forum | BIT.house

export class Estates {
  constructor(dressing, geo, walled, core) {
    Object.assign(this, { d: dressing, geo, walled, core, list: [] })
  }
  /** Finds the places and keeps everybody else out of them. */
  reserve(houses, convents) {
    const { d, geo, walled } = this, { region, f, height, rnd } = d, { x0, z0, size } = region
    const roads = geo.streets.map((s) => ({ pts: s.points, r: (s.width ?? 6) / 2 + (s.porticoed ? 9 : 4) }))
    const taken = this.list
    for (const [kind, want, gap] of [['oikos', houses, 170], ['convent', convents, 200]]) {
      let n = 0
      for (let t = 0; t < 30000 && n < want; t++) {
        const x = x0 + rnd() * size, z = z0 + rnd() * size
        if (!walled(x, z)) continue
        const dense = f.density(x, z), sort = f.kind(x, z)
        if (dense < 0.5 || sort === 'palace' || (this.core && inside(this.core, x, z))) continue
        if (taken.some((q) => hypot(q.x - x, q.z - z) < (q.kind === kind ? gap : 120))) continue
        // The richer the quarter, the tighter the plot
        const k = 1.15 - 0.4 * (dense - 0.5), W = (kind === 'oikos' ? 27 + rnd() * 15 : 24 + rnd() * 7) * k, D = (kind === 'oikos' ? 30 + rnd() * 14 : 21 + rnd() * 6) * k, a = f.angle(x, z)
        const o = { kind, x, z, W, D, U: [cos(a), sin(a)], V: [-sin(a), cos(a)] }
        if (!this.clear(o, roads, height, region)) continue
        taken.push(o)
        n++
        this.mark(o, true)
      }
    }
    return this
  }
  clear({ x, z, W, D, U, V }, roads, height, region) {
    const R = hypot(W, D) + 8, close = []
    for (const s of roads) for (let i = 1; i < s.pts.length; i++) { const e = segment(x, z, s.pts[i - 1], s.pts[i]); if (e < R + s.r) close.push([s.pts[i - 1], s.pts[i], s.r]) }
    let lo = 1e9, hi = -1e9
    for (let i = -1; i <= 1.001; i += 0.125) for (let j = -1; j <= 1.001; j += 0.125) {
      const u = i * (W + 1.5), v = j * (D + 1.5), X = x + U[0] * u + V[0] * v, Z = z + U[1] * u + V[1] * v, h = height(X, Z)
      lo = min(lo, h)
      hi = max(hi, h)
      if (hi - lo > 6.5 || h < 2.5 || region.bits(X, Z) & STOP || close.some(([p, q, r]) => segment(X, Z, p, q) < r)) return false
    }
    return true
  }
  corners(o, m = 0) {
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => this.at(o, i * (o.W + m), j * (o.D + m)))
  }
  at({ x, z, U, V }, u, v) {
    return [x + U[0] * u + V[0] * v, z + U[1] * u + V[1] * v]
  }
  mark(o, on) {
    const { region } = this.d
    region.fill(this.corners(o, 0.6), (k) => { region.mask[k] = on ? region.mask[k] | BIT.site : region.mask[k] & ~BIT.site })
  }
  /** Once the streets are there: which side has the shortest way to one? Turns the frame so that the gate is on +V. */
  open(o) {
    const { region } = this.d
    let way = null
    for (const [nu, nv, half, across] of [[0, 1, o.D, o.W], [0, -1, o.D, o.W], [1, 0, o.W, o.D], [-1, 0, o.W, o.D]]) for (const t of [0.15, -0.2, 0.45, -0.5]) {
      const g = this.at(o, nu * half + nv * t * across, nv * half - nu * t * across), n = [o.U[0] * nu + o.V[0] * nv, o.U[1] * nu + o.V[1] * nv]
      for (let s = 0.8; s < 60; s += 0.6) {
        const X = g[0] + n[0] * s, Z = g[1] + n[1] * s
        if (region.bits(X, Z) & STOP) break
        if (region.street(X, Z) > 0.4) { if (!way || s + abs(t) * 6 < way.s) way = { s: s + abs(t) * 6, g, to: [X, Z], n, t: t * across, half, across }; break }
      }
    }
    if (!way) return null
    const V = way.n, U = [V[1], -V[0]] // U to the right of somebody who looks out of the gate … as fronts are laid out in houses.mjs
    const gu = (way.g[0] - o.x) * U[0] + (way.g[1] - o.z) * U[1]
    Object.assign(o, { U, V, W: way.across, D: way.half, gu, gate: way.g, to: way.to })
    return o
  }
  build() {
    const { d } = this, done = { oikos: 0, convent: 0 }
    const built = []
    for (const o of this.list) this.mark(o, false)
    for (const o of this.list) {
      if (!this.open(o)) continue
      const l = hypot(o.to[0] - o.gate[0], o.to[1] - o.gate[1])
      if (l > 1.6) d.extra.push({ id: 91000 + built.length, pts: [o.gate, [(o.gate[0] + o.to[0]) / 2, (o.gate[1] + o.to[1]) / 2], o.to], w: 2.8, kind: 'path' })
      o.kind === 'oikos' ? this.oikos(o) : this.convent(o)
      done[o.kind]++
      built.push(o)
    }
    this.list = built
    for (const o of built) this.mark(o, true)
    return done
  }
  /** After the houses: the ground belongs to the gardens again. */
  release() {
    const { region } = this.d
    for (const o of this.list) {
      this.mark(o, false)
      region.fill(this.corners(o, 0.2), (k) => { region.mask[k] |= BIT.yard })
    }
  }
  tools(o) {
    const { d } = this, { b, rnd } = d, at = (u, v) => this.at(o, u, v), face = (nu, nv) => atan2(o.U[0] * nu + o.V[0] * nv, o.U[1] * nu + o.V[1] * nv)
    return {
      at, face,
      proto: (n) => b.protos.find((p) => p.name === n),
      /** p with the middle of its front at (u, v), looking along (nu, nv) */
      set: (p, u, v, nu, nv, more = {}) => p && b.place(p, ...at(u, v), face(nu, nv), { drop: 3.4, margin: 0.4, tint: rnd() < 0.6 ? 0xf3ece0 : undefined, ...more }),
      wall: (style) => {
        const c = [[-o.W, -o.D], [o.W, -o.D], [o.W, o.D], [-o.W, o.D]]
        for (let i = 0; i < 4; i++) d.fence(style, at(...c[i]), at(...c[(i + 1) % 4]), { gate: i === 2 ? o.W - o.gu : null })
      },
      ground: (fn) => d.region.fill([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => at(i * (o.W - 0.3), j * (o.D - 0.3))), (k, X, Z) => {
        if (d.region.mask[k] & (STOP | BIT.fence)) return
        const u = (X - o.x) * o.U[0] + (Z - o.z) * o.U[1], v = (X - o.x) * o.V[0] + (Z - o.z) * o.V[1]
        d.region.mask[k] |= BIT.yard
        d.region.ground[k] = fn(u, v, X, Z)
      }),
      beds: (u, v, a, e) => { const p = [[u - a, v - e], [u + a, v - e], [u + a, v + e], [u - a, v + e]].map((q) => at(...q)); if (p.every((q) => d.free(...q, 0.4)) && d.free(...at(u, v), min(a, e))) d.bed(p, atan2(o.U[1], o.U[0])) },
      tree: (kind, u, v, s = 1, r = 1.8) => { const [X, Z] = at(u, v); if (d.free(X, Z, r) && !d.near(X, Z, 2.4)) d.tree(kind, X, Z, s) },
      prop: (name, u, v, nu, nv, r = 1.4) => { const [X, Z] = at(u, v); if (d.free(X, Z, r)) d.prop(name, X, Z, face(nu, nv), r) },
    }
  }
  /** House of a great family: gate court, hall at its head, wings, a chapel, a garden behind. */
  oikos(o) {
    const { d } = this, { b, rnd } = d, { W, D, gu } = o, { set, proto, wall, ground, beds, tree, prop } = this.tools(o)
    const halls = [proto('oikos-01'), proto('oikos-02'), ...b.by.mansion.filter((p) => p.w < 26)].filter((p) => p && p.w < 2 * W - 6 && p.d < 1.1 * D)
    const court = D - max(15, min(24, D * 0.62)) // where the front of the hall stands
    let hall = null
    for (let t = 0; t < 8 && !hall; t++) { const p = halls[t < 3 ? floor(rnd() * min(2, halls.length)) : floor(rnd() * halls.length)]; if (p) hall = set(p, (rnd() - 0.5) * 3, court - t * 1.2, 0, 1) }
    const wings = [...b.by.cells, ...b.by.row.filter((p) => p.w > 6.5), ...b.by.free, ...b.by.barn ?? []]
    // Kitchens, stables and servants on both sides of the gate court, facing into it
    for (const s of [-1, 1]) {
      let v = D - 1.2
      for (let t = 0; t < 9 && v > court + 4; t++) {
        const p = b.pick(wings)
        if (p.w > v - court + 6 || p.d > W * 0.42) continue
        if (set(p, s * (W - 1.1 - p.d), v - p.w / 2, -s, 0)) v -= p.w + 0.8 + rnd() * 2
      }
    }
    // The chapel faces west like every church, so it stands at an odd angle to the rest
    const chapel = b.by.church.filter((p) => p.w < 14).sort((p, q) => p.w * p.d - q.w * q.d)[floor(rnd() * 2)]
    for (let t = 0; t < 14 && chapel; t++) {
      const u = (rnd() < 0.5 ? -1 : 1) * (W - 6 - rnd() * W * 0.5), v = -D + 8 + rnd() * (D * 0.8)
      if (b.place(chapel, ...this.at(o, u, v), -PI / 2, { drop: 2.6, margin: 1.4, tint: 0xffffff })) break
    }
    wall(rnd() < 0.45 ? 'wall-c' : rnd() < 0.6 ? 'wall-a' : 'wall-b')
    ground((u, v, X, Z) => (v > court - 1 ? (abs(u - gu * max(0, min(1, (v - court) / (D - court)))) < 2.2 ? G.slabs : noise(X / 6, Z / 6, 131) > 0.4 ? G.gravel : G.cobble) : abs(u) < 1.2 || abs(v + D * 0.42) < 1 ? G.gravel : noise(X / 15, Z / 15, 132) > 0.3 ? G.grass : G.scrub))
    prop('p-well', -W * 0.25, (court + D) / 2, 0, 1)
    // Garden: cypresses along the walk, beds and fruit trees on both sides of it
    for (let v = court - (hall?.p.d ?? 15) - 4; v > -D + 3; v -= 5.2) for (const s of [-1, 1]) tree('cypress', s * 2.6, v, 0.95, 1.2)
    for (const s of [-1, 1]) for (let u = 7.5; u < W - 5; u += 9.5) for (let v = -D + 6; v < court - 16; v += 8.5) rnd() < 0.5 ? beds(s * u, v, 3.7, 2.8) : [[-2.4, -2], [2.4, -2], [2.4, 2.4], [-2.4, 2.4]].forEach(([p, q]) => tree(rnd() < 0.7 ? 'fruit' : 'fig', s * u + p, v + q, 0.95, 1.4))
    for (let k = 0; k < 7; k++) tree(['plane', 'cypress', 'pine', 'olive'][floor(rnd() * 4)], (rnd() * 2 - 1) * (W - 2.5), (rnd() * 2 - 1) * (D - 2.5), 1.05, 2.2)
    for (const [n, u, v] of [['p-cart', W * 0.35, D - 5], ['p-firewood', -W * 0.45, court + 3], ['p-amphorae', W * 0.3, court + 4], ['p-trough', -W * 0.38, D - 6], ['p-hives', W * 0.6, -D + 4], ['p-bench', 4, -D * 0.4], ['p-fountain', 0, -D + 1.2]]) if (rnd() < 0.7) prop(n, u, v, 0, n === 'p-fountain' ? 1 : -1)
  }
  /** Convent: church on the axis of its court, cells and refectory round it. */
  convent(o) {
    const { d } = this, { b, rnd, region } = d, { W, D, gu } = o, { set, proto, wall, ground, beds, tree, prop, at } = this.tools(o)
    const churches = [proto('church-03'), proto('church-01'), ...b.by.church.filter((p) => p.d < D * 1.1)]
    let church = null
    for (let t = 0; t < 10 && !church; t++) {
      const p = churches[t < 2 ? floor(rnd() * 2) : floor(rnd() * churches.length)], [X, Z] = at((rnd() - 0.5) * W * 0.5, (rnd() - 0.6) * D * 0.3)
      church = b.place(p, X - p.d / 2, Z, -PI / 2, { drop: 3, margin: 1.5, tint: 0xffffff })
    }
    // Along the walls, looking into the court
    const cells = [proto('cells-01'), proto('cells-02'), proto('refectory-01'), proto('cells-02')]
    set(cells[0], (rnd() - 0.5) * 4, -D + 1 + cells[0].d, 0, 1) || set(cells[1], (rnd() - 0.5) * 6, -D + 1 + cells[1].d, 0, 1)
    set(cells[2], -W + 1 + cells[2].d, 0, 1, 0) || set(cells[1], -W + 1 + cells[1].d, 0, 1, 0)
    set(cells[3], W - 1 - cells[3].d, 0, -1, 0)
    wall(rnd() < 0.4 ? 'wall-a' : 'wall-b')
    ground((u, v, X, Z) => (abs(u - gu) < 1.3 && v > 0 ? G.cobble : noise(X / 8, Z / 8, 61) > 0.5 ? G.grass : G.gravel))
    for (const s of [-1, 1]) beds(s * W * 0.5, D - 5.5, 3.6, 2.7), beds(s * W * 0.45, -D * 0.35, 3.4, 2.5)
    for (let k = 0; k < 10; k++) tree(rnd() < 0.55 ? 'cypress' : rnd() < 0.5 ? 'olive' : 'fruit', (rnd() * 2 - 1) * (W - 2.5), (rnd() * 2 - 1) * (D - 2.5), 1, 1.8)
    prop('p-well', gu * 0.4 + 4, D * 0.45, 0, 1)
    prop('p-semantron', gu * 0.4 - 4, D * 0.45, 0, 1, 1.6)
    ;(d.convents ??= []).push({ x: o.x, z: o.z })
  }
}
