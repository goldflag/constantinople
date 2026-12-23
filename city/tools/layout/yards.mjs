// Everything around the houses: churches, monasteries, yard walls, sheds, beds, trees, things standing in the street, steps, graves.
import { BIT, Hash, PI, abs, atan2, bounds, ceil, cos, floor, hash2, hypot, inside, lerp, max, min, noise, round, segment, sin, walkLine } from './lib.mjs'
import { paintStreets } from './lanes.mjs'
import { garden } from './houses.mjs'
import { G } from '../../src/world/ground-kinds.js'

const STOP = BIT.water | BIT.site | BIT.wall | BIT.forum | BIT.house
const WEST = -PI / 2 // a front turned west: the apse looks east

export class Dressing {
  constructor(b, f) {
    Object.assign(this, { b, f, region: b.region, height: b.height, rnd: b.rnd, trees: [], areas: [], hedges: [], extra: [], used: new Hash(6), ways: new Hash(8) }) // ways: points in front of back doors and gates that stay open
  }
  tree(kind, x, z, s = 1) {
    this.trees.push({ kind, x, z, s: s * (0.82 + this.rnd() * 0.36), yaw: this.rnd() * 6.283 })
  }
  /** Is a disc free of streets, houses and everything else? */
  free(x, z, r, street = 0.2) {
    const { region } = this
    for (let k = 0; k < 9; k++) {
      const X = k ? x + r * cos((k * PI) / 4) : x, Z = k ? z + r * sin((k * PI) / 4) : z
      if (region.bits(X, Z) & (STOP | BIT.fence) || region.street(X, Z) > -street) return false
    }
    for (const p of this.used.near(x, z, r + 2)) if (hypot(p.x - x, p.z - z) < p.r + r * 0.4) return false
    return true
  }
  /** Is this point inside a house (measured exactly, not on the raster), or m metres round it? */
  solid(x, z, m = 0, except = null) {
    for (const h of this.b.hash.near(x, z, 24)) {
      if (h === except) continue
      const X = x - h.box.x, Z = z - h.box.z
      if (abs(X * h.box.dx + Z * h.box.dz) < (h.p.w * h.sx) / 2 + m && abs(Z * h.box.dx - X * h.box.dz) < h.p.d / 2 + m) return true
    }
    return false
  }
  /** Doors at the backs and sides of the houses, at the height the ground really has there; none where it is too high or blocked. */
  backDoors() {
    const { b, region, height, rnd } = this
    let n = 0
    for (const h of b.houses) {
      // Trodden earth in front of the street door, where the lane does not reach it
      region.box(h.doorX + h.fx * 2 - 3.5, h.doorZ + h.fz * 2 - 3.5, h.doorX + h.fx * 2 + 3.5, h.doorZ + h.fz * 2 + 3.5, (k, X, Z) => {
        const s = (X - h.doorX) * h.fx + (Z - h.doorZ) * h.fz, t = abs((X - h.doorX) * h.fz - (Z - h.doorZ) * h.fx)
        if (s > -0.5 && s < 5 && t < 1.5 - s * 0.14 && !(region.mask[k] & (STOP | BIT.street | BIT.fence))) (region.ground[k] = G.lane), (region.mask[k] |= BIT.yard)
      })
      if (!h.p.back?.length || h.mix === 'open') continue
      const first = floor(rnd() * h.p.back.length)
      for (let i = 0; i < h.p.back.length; i++) {
        const [u, v, a] = h.p.back[(first + i) % h.p.back.length], yaw = h.yaw + a, nx = sin(yaw), nz = cos(yaw)
        const x = h.x + h.rx * u * h.sx + h.fx * v, z = h.z + h.rz * u * h.sx + h.fz * v
        if ([0.7, 1.4, 2.1].some((s) => region.bits(x + nx * s, z + nz * s) & (STOP & ~BIT.house) || this.solid(x + nx * s, z + nz * s, 0.35, h))) continue
        const g = height(x + nx * 0.4, z + nz * 0.4), side = abs(height(x + nz * 0.5, z - nx * 0.5) - height(x - nz * 0.5, z + nx * 0.5))
        if (g > h.y + 0.6 || g < h.y - 2.7 || side > 0.4) continue
        b.put(rnd() < 0.6 ? 'p-backdoor-a' : 'p-backdoor-b', x + nx * 0.015, z + nz * 0.015, yaw, { y: h.y > g && h.y - g < 0.42 ? h.y : g + 0.09 })
        h.out = { x: x + nx * 0.9, z: z + nz * 0.9, nx, nz }
        this.ways.add(h.out.x, h.out.z, h.out)
        // Trodden earth in front of it
        region.box(x + nx * 2 - 3.5, z + nz * 2 - 3.5, x + nx * 2 + 3.5, z + nz * 2 + 3.5, (k, X, Z) => {
          const s = (X - x) * nx + (Z - z) * nz, t = abs((X - x) * nz - (Z - z) * nx)
          if (s > -0.5 && s < 5 && t < 1.5 - s * 0.14 && !(region.mask[k] & (STOP | BIT.street | BIT.fence))) (region.ground[k] = G.lane), (region.mask[k] |= BIT.yard)
        })
        n++
        break
      }
    }
    return n
  }
  /** Wall, fence or hedge from a to b, following the ground. Leaves out what stands in the way: lanes, houses, doors. */
  fence(style, a, b, { gate = null } = {}) {
    const { b: B, height, region, rnd } = this, L = hypot(b[0] - a[0], b[1] - a[1])
    if (L < 0.5) return
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, yaw = atan2(-dz, dx), at = (s, o = 0) => [a[0] + dx * s - dz * o, a[1] + dz * s + dx * o]
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, hs = [...B.hash.near(mx, mz, L / 2 + 16)], outs = [...this.ways.near(mx, mz, L / 2 + 3)]
    const house = (x, z, m) => hs.some((h) => { const X = x - h.box.x, Z = z - h.box.z; return abs(X * h.box.dx + Z * h.box.dz) < (h.p.w * h.sx) / 2 + m && abs(Z * h.box.dx - X * h.box.dz) < h.p.d / 2 + m })
    const shut = (s) => {
      const [x, z] = at(s)
      return region.street(x, z) > 0.1 || house(x, z, -0.25) || hs.some((h) => hypot(x - h.doorX - h.fx * 0.7, z - h.doorZ - h.fz * 0.7) < 1.1) || outs.some((o) => hypot(x - o.x, z - o.z) < 1.1)
    }
    const runs = []
    for (let i = 0, n = max(2, ceil(L / 0.4)), from = -1; i <= n + 1; i++) {
      const s = (L * i) / n, ok = i <= n && !shut(s)
      if (ok && from < 0) from = s
      if (ok || from < 0) continue
      const e = (L * (i - 1)) / n
      if (e - from > 0.7) runs.push([from, e])
      from = -1
    }
    if (style === 'hedge') return void runs.forEach(([s, e]) => { if (e - s > 1.5) { const p = at(s), q = at(e); this.hedges.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1] }) } })
    const piece = (name, s, l, base) => {
      const p = at(s), q = at(s + l), c = at(s + l / 2), h0 = height(...p), h1 = height(...q)
      B.put(name, ...c, yaw, { y: (h0 + h1) / 2 - 0.04, sx: l / base, tilt: (h1 - h0) / l, tint: 0xffffff })
    }
    const run = (s, e) => {
      while (e - s > 0.4) {
        const long = e - s > 6.5 && style !== 'wattle', l = long ? min(e - s, 7.5 + rnd() * 3) : min(e - s, 3.4), rest = e - s - l
        const m = rest > 0 && rest < 1.2 ? (e - s) / 2 : l
        piece('p-' + style + (long && m > 5 ? '-long' : ''), s, m, long && m > 5 ? 9 : 3)
        s += m
      }
    }
    // A gate only where one can walk through it: as near as possible to the place that was asked for
    let g = null
    if (gate !== null) for (let t = 0; t < L && g === null; t += 0.5) for (const s of [gate + t, gate - t]) {
      const r = runs.find(([p, q]) => s - p > 0.95 && q - s > 0.95)
      if (r && ![-1.3, -0.7, 0.7, 1.3].some((o) => house(...at(s, o), 0.25)) && abs(height(...at(s - 0.7)) - height(...at(s + 0.7))) < 0.5) { g = s; break }
    }
    for (const [s, e] of runs) {
      if (g !== null && g > s && g < e) {
        run(s, g - 0.88)
        const [x, z] = at(g)
        B.put('p-gate', x, z, yaw, { y: max(height(...at(g - 0.7)), height(...at(g + 0.7))) + 0.02 })
        this.ways.add(x, z, { x: x - dz * 0.9, z: z + dx * 0.9 })
        this.ways.add(x, z, { x: x + dz * 0.9, z: z - dx * 0.9 })
        run(g + 0.88, e)
      } else run(s, e)
      region.line([at(s), at(e)], 0.75, BIT.fence)
    }
  }
  /** Prop that must not overlap other props. size = half extents, r = clearance. */
  prop(name, x, z, yaw, r, o) {
    for (const p of this.used.near(x, z, r + 2)) if (hypot(p.x - x, p.z - z) < r + p.r) return null
    // Nothing in front of a door or a gate
    for (const h of this.b.hash.near(x, z, 16)) if (hypot(x - h.doorX - h.fx * 0.8, z - h.doorZ - h.fz * 0.8) < r + 0.3) return null
    for (const o of this.ways.near(x, z, r + 1)) if (hypot(x - o.x, z - o.z) < r * 0.8 + 0.5) return null
    this.used.add(x, z, { x, z, r })
    return this.b.put(name, x, z, yaw, o)
  }

  // ---------------------------------------------------------------- before the houses

  churches(lanes, squares) {
    const { b, f, rnd } = this, spots = new Hash(100), list = b.by.church
    let n = 0
    const add = (x, z, nx, nz, off, gap) => {
      if ([...spots.near(x, z, gap)].some((q) => hypot(q.x - x, q.z - z) < gap)) return
      const d = f.density(x, z), p = d > 0.6 && rnd() < 0.7 ? list[floor(rnd() * 2)] : b.pick(list), yaw = WEST + (rnd() - 0.5) * 0.5
      const fx = sin(yaw), fz = cos(yaw), ext = (abs(fx * nx + fz * nz) * p.d + abs(fz * nx - fx * nz) * p.w) / 2 + off + 2.6
      const cx = x + nx * ext, cz = z + nz * ext, h = b.place(p, cx + (fx * p.d) / 2, cz + (fz * p.d) / 2, yaw, { margin: 2.2, drop: 2.2, tint: 0xffffff })
      if (!h) return
      h.box.a += 2.2
      h.box.b += 2.2
      h.lane = null
      spots.add(x, z, { x, z })
      n++
      this.region.rect(h.box.x, h.box.z, h.box.a, h.box.b, h.box.dx, h.box.dz, (k) => {
        if (!(this.region.mask[k] & (STOP | BIT.street))) (this.region.mask[k] |= BIT.yard), (this.region.ground[k] = G.gravel)
      })
      this.churchyard = (this.churchyard ?? []).concat(h)
    }
    for (const q of squares) for (let k = 0; k < 8; k++) { const a = rnd() * 6.283; add(q.x, q.z, cos(a), sin(a), q.r * 0.9, 110) }
    for (const l of lanes) if (l.kind === 'lane' || l.kind === 'minor') for (const p of walkLine(l.pts, 28)) if (f.density(p.x, p.z) > 0.2 && f.kind(p.x, p.z) !== 'palace' && rnd() < 0.5) { const s = rnd() < 0.5 ? 1 : -1; add(p.x, p.z, -p.dz * s, p.dx * s, l.w / 2, 215) }
    return n
  }

  monasteries(walled, want) {
    const { b, f, region, height, rnd } = this, proto = (n) => b.protos.find((p) => p.name === n), done = []
    for (let t = 0; t < 9000 && done.length < want; t++) {
      const x = region.x0 + rnd() * region.size, z = region.z0 + rnd() * region.size
      if (!walled(x, z)) continue
      const d = f.density(x, z)
      if (d > 0.52 || d < 0.05 || f.kind(x, z) === 'palace' || [...done, ...(this.convents ?? [])].some((q) => hypot(q.x - x, q.z - z) < 190)) continue
      const W = 25 + rnd() * 9, D = 21 + rnd() * 6, a = (rnd() - 0.5) * 0.6, U = [cos(a), sin(a)], V = [-sin(a), cos(a)]
      const at = (u, v) => [x + U[0] * u + V[0] * v, z + U[1] * u + V[1] * v]
      let ok = true, lo = 1e9, hi = -1e9
      for (let i = -1; i <= 1 && ok; i += 0.125) for (let j = -1; j <= 1 && ok; j += 0.125) {
        const [X, Z] = at(i * (W + 2.5), j * (D + 2.5)), h = height(X, Z)
        lo = min(lo, h)
        hi = max(hi, h)
        if (region.bits(X, Z) & (STOP | BIT.yard) || region.street(X, Z) > -0.5 || hi - lo > 5) ok = false
      }
      if (!ok) continue
      // The gate looks to the nearest street
      let way = null
      for (const [gu, gv, nu, nv] of [[-W, 6, -1, 0], [W, 6, 1, 0], [-8, D, 0, 1], [-8, -D, 0, -1]]) {
        const g = at(gu, gv), n = [U[0] * nu + V[0] * nv, U[1] * nu + V[1] * nv]
        for (let s = 1; s < 70; s += 1) {
          const X = g[0] + n[0] * s, Z = g[1] + n[1] * s
          if (region.bits(X, Z) & STOP) break
          if (region.street(X, Z) > 0.4) { if (!way || s < way.s) way = { s, g, to: [X, Z], gu, gv, nu, nv }; break }
        }
      }
      if (!way) continue
      done.push({ x, z })
      if (way.s > 2) this.extra.push({ id: 90000 + done.length, pts: [way.g, [(way.g[0] + way.to[0]) / 2, (way.g[1] + way.to[1]) / 2], way.to], w: 2.6, kind: 'path' })
      const face = (nu, nv) => atan2(U[0] * nu + V[0] * nv, U[1] * nu + V[1] * nv)
      const set = (name, u, v, nu, nv) => { const [X, Z] = at(u, v); return b.place(proto(name), X, Z, face(nu, nv), { drop: 2.9, tint: rnd() < 0.6 ? 0xf3ece0 : undefined }) }
      const south = way.gv > 0 && way.nv === 1, north = way.nv === -1, east = way.nu === 1, big = proto('church-03')
      const church = rnd() < 0.55 ? big : proto('church-01')
      set(church.name, -church.d / 2 - 1, 0, -1, 0)
      if (!north) set('cells-01', -4 + rnd() * 6, -D + 7.3, 0, 1)
      if (!south) set(rnd() < 0.6 ? 'refectory-01' : 'cells-02', 3, D - 9.4, 0, -1)
      if (!east) set('cells-02', W - 7.2, 0, -1, 0)
      const style = ['wall-a', 'wall-b', 'wall-b'][floor(rnd() * 3)], c = [[-W, -D], [W, -D], [W, D], [-W, D]]
      for (let i = 0; i < 4; i++) {
        const p = c[i], q = c[(i + 1) % 4], len = hypot(q[0] - p[0], q[1] - p[1]), du = (q[0] - p[0]) / len, dv = (q[1] - p[1]) / len
        const t = (way.gu - p[0]) * du + (way.gv - p[1]) * dv, here = abs((way.gu - p[0]) * dv - (way.gv - p[1]) * du) < 0.1
        this.fence(style, at(...p), at(...q), { gate: here ? t : null })
      }
      // Garden, cypresses, a well, the wooden beam that calls to prayer
      region.fill(c.map((p) => at(p[0] * 0.98, p[1] * 0.98)), (k, X, Z) => {
        if (region.mask[k] & (STOP | BIT.fence)) return
        region.mask[k] |= BIT.yard
        region.ground[k] = noise(X / 8, Z / 8, 61) > 0.55 ? G.drygrass : G.gravel
      })
      for (const [u, v] of [[-W + 7, -D + 13], [-W + 7, D - 7]]) {
        const bed = [[u - 4, v - 3.5], [u + 4, v - 3.5], [u + 4, v + 3.5], [u - 4, v + 3.5]].map((p) => at(...p))
        if (this.free(...at(u, v), 4.6, 0.4)) this.bed(bed, face(1, 0) - PI / 2)
      }
      for (let k = 0; k < 9; k++) { const [X, Z] = at((rnd() * 2 - 1) * (W - 2.5), (rnd() * 2 - 1) * (D - 2.5)); if (this.free(X, Z, 2)) this.tree(rnd() < 0.6 ? 'cypress' : rnd() < 0.5 ? 'olive' : 'fruit', X, Z) }
      const [wx, wz] = at(-church.d / 2 - 4, 5.5)
      if (this.free(wx, wz, 1)) this.prop('p-well', wx, wz, a, 1)
      const [sx, sz] = at(-church.d / 2 - 3.5, -5.5)
      if (this.free(sx, sz, 1.4)) this.prop('p-semantron', sx, sz, face(-1, 0), 1.6)
    }
    if (this.extra.length) paintStreets(region, this.extra, [], () => G.lane)
    this.convents = [...(this.convents ?? []), ...done]
    return done.length
  }
  bed(poly, row) {
    const { region } = this
    // Weeds along the edge, where nobody digs
    const cx = poly.reduce((t, q) => t + q[0], 0) / poly.length, cz = poly.reduce((t, q) => t + q[1], 0) / poly.length
    region.fill(poly.map(([x, z]) => { const l = hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / l) * 2.4, z + ((z - cz) / l) * 2.4] }), (k, x, z) => {
      if (!(region.mask[k] & (STOP | BIT.street | BIT.fence | BIT.yard)) && noise(x / 2.6, z / 2.6, 91) > 0.36) region.ground[k] = noise(x / 9, z / 9, 92) > 0.5 ? G.grass : G.scrub
    })
    region.fill(poly, (k) => { if (!(region.mask[k] & (STOP | BIT.street | BIT.fence))) (region.ground[k] = G.garden), (region.mask[k] |= BIT.yard) })
    this.areas.push({ kind: 'vegetables', poly, row })
  }

  // ---------------------------------------------------------------- after the houses

  frontages(lanes) {
    const { b, f, region, rnd } = this
    for (const l of lanes) {
      if (l.porticoed || l.kind === 'mese') continue
      const line = walkLine(l.pts, 1)
      for (const side of [1, -1]) {
        const off = l.w / 2 + 0.34, P = (q, o) => [q.x - q.dz * side * o, q.z + q.dx * side * o]
        // A monument that faces the street stays in view
        const faced = (q) => { for (let o = 1; o < 11; o += 1.5) { const m = region.bits(...P(q, l.w / 2 + o)); if (m & BIT.house) return false; if (m & BIT.site) return true } return false }
        let from = -1
        for (let i = 0; i <= line.length; i++) {
          const q = line[i], open = q && !faced(q) && !(region.bits(...P(q, l.w / 2 + 1.3)) & (STOP | BIT.fence)) && region.street(...P(q, l.w / 2 + 0.7)) < -0.3
          if (open && from < 0) from = i
          if (open || from < 0) continue
          const a = from, e = i - 1, L = e - a, mid = line[(a + e) >> 1], d = f.density(mid.x, mid.z)
          from = -1
          if (L < 1 || f.kind(mid.x, mid.z) === 'palace') continue
          const r = rnd()
          let style
          if (d > 0.42) { if (L < 3 && r < 0.45) continue; style = r < 0.45 ? 'wall-a' : r < 0.8 ? 'wall-b' : 'wall-c' }
          else if (d > 0.19) { if (r < 0.12) continue; style = r < 0.35 ? 'wall-b' : r < 0.45 ? 'wall-a' : r < 0.68 ? 'wall-low' : r < 0.82 ? 'wattle' : 'hedge' }
          else if (d > 0.05) { if (r < 0.4) continue; style = r < 0.65 ? 'wall-low' : r < 0.74 ? 'wall-b' : r < 0.82 ? 'wattle' : 'hedge' }
          else { if (r < 0.72) continue; style = r < 0.86 ? 'wall-low' : 'hedge' }
          // Pieces between bends; the one in the middle gets the gate
          const step = d > 0.42 ? 9 : 14, n = max(1, round(L / step)), gate = L > 4 ? floor(rnd() * n) : -1
          for (let k = 0; k < n; k++) {
            const p = P(line[a + round((L * k) / n)], off), c = P(line[a + round((L * (k + 1)) / n)], off)
            if (k === 0) p[0] -= (c[0] - p[0]) * (0.9 / max(1, L / n)), p[1] -= (c[1] - p[1]) * (0.9 / max(1, L / n))
            if (k === n - 1) c[0] += (c[0] - p[0]) * (0.9 / max(1, L / n)), c[1] += (c[1] - p[1]) * (0.9 / max(1, L / n))
            if (region.street((p[0] + c[0]) / 2, (p[1] + c[1]) / 2) > 0.12 || region.street(...p) > 0.12 || region.street(...c) > 0.12) continue
            if (d < 0.19 && rnd() < 0.15) continue
            this.fence(style, p, c, { gate: k === gate || (d < 0.42 && rnd() < 0.2) ? (0.3 + rnd() * 0.4) * hypot(c[0] - p[0], c[1] - p[1]) : null })
          }
        }
      }
    }
  }
  yards() {
    const { b, f, region, rnd, height } = this, sheds = b.by.shed
    for (const h of [...b.houses]) {
      if (!h.lane || h.p.kind === 'church' || h.p.kind === 'cells') continue
      const d = f.density(h.x, h.z), w = h.p.w * h.sx, B = (u, v) => [h.x + h.rx * u - h.fx * v, h.z + h.rz * u - h.fz * v]
      // How deep is the yard?
      const reach = (u) => { let v = h.p.d + 0.8; while (v < h.p.d + 24) { const [X, Z] = B(u, v); if (region.bits(X, Z) & (STOP | BIT.fence) || region.street(X, Z) > -0.6) break; v += 0.8 } return v - h.p.d }
      const depth = reach(0)
      h.yard = depth
      if (depth < 2.5) continue
      if (d > 0.3 && rnd() < (depth > 14 ? 0.34 : 0.46)) {
        // To the next yard: seldom straight, often shorter than the plot, sometimes with a return along the back
        const u = w / 2 + 0.1, v = min(reach(u), 7 + rnd() * 12), bend = (rnd() - 0.5) * 2.4
        if (v > 2) {
          const style = d > 0.5 ? (rnd() < 0.6 ? 'wall-b' : rnd() < 0.6 ? 'wall-low' : 'wall-a') : rnd() < 0.5 ? 'wall-low' : rnd() < 0.7 ? 'wattle' : 'hedge'
          const e = B(u + bend, h.p.d + v - 0.4), m = B(u + bend * 0.35, h.p.d + v / 2)
          v > 9 ? (this.fence(style, B(u, h.p.d - 0.1), m), this.fence(style, m, e)) : this.fence(style, B(u, h.p.d - 0.1), e)
          if (rnd() < 0.6 && v < reach(0) - 2) {
            const t = B(-w / 2, h.p.d + v - 0.4 + (rnd() - 0.5) * 2)
            if (this.free((e[0] + t[0]) / 2, (e[1] + t[1]) / 2, 0.5)) this.fence(style, e, t, { gate: rnd() < 0.4 ? w / 2 : null })
          }
        }
      }
      if (depth > 5.5 && rnd() < (d > 0.45 ? 0.3 : 0.4)) {
        const p = b.pick(sheds), u = (rnd() - 0.5) * max(0, w - p.w), v = h.p.d + min(depth - 0.9, 14) - p.d
        if (v > h.p.d + 1.6) b.place(p, ...B(u, v), h.yaw, { margin: 0.1, drop: 1.6, slack: 0.02 })
      }
    }
    // Beds, trees and tools once every shed stands
    for (const h of [...b.houses]) {
      if (!h.yard || h.yard < 2.5) continue
      const d = f.density(h.x, h.z), w = h.p.w * h.sx, depth = h.yard, B = (u, v) => [h.x + h.rx * u - h.fx * v, h.z + h.rz * u - h.fz * v]
      const vv = min(depth, 16)
      if (vv > 6 && rnd() < 0.42) {
        const a = min(w / 2 - 0.6, 1.4 + rnd() * 2), e = min(vv / 2 - 1.6, 1.2 + rnd() * 2.6), u = (rnd() - 0.5) * max(0, w - 2 * a - 1), v = h.p.d + 1.4 + e + rnd() * max(0, vv - 2 * e - 3)
        const poly = [B(u - a, v - e), B(u + a, v - e), B(u + a, v + e), B(u - a, v + e)]
        if (poly.every((q) => this.free(...q, 0.35))) this.bed(poly, h.yaw)
      }
      const n = d > 0.45 ? (rnd() < 0.62 ? 1 : 0) + (vv > 6 && rnd() < 0.4 ? 1 : 0) : floor(rnd() * 3.4)
      for (let k = 0; k < n; k++) {
        const [X, Z] = B((rnd() - 0.5) * (w + 2), h.p.d + 2 + rnd() * max(0, vv - 3.2))
        if (!this.free(X, Z, 1.7, 0.7) || this.near(X, Z, 3.2)) continue
        const r = rnd()
        this.tree(r < 0.3 ? 'fig' : r < 0.58 ? 'fruit' : r < 0.74 ? 'olive' : r < 0.86 ? 'cypress' : r < 0.94 ? 'plane' : 'pine', X, Z, d > 0.6 ? 0.8 : 1)
      }
      // Signs of work: things against the wall and things that stand free
      if (vv > 4 && d > 0.15) for (let k = 0, m = (rnd() < 0.75 ? 1 : 0) + (vv > 7 && rnd() < 0.6 ? 1 : 0) + (vv > 10 && rnd() < 0.5 ? 1 : 0); k < m; k++) {
        const [name, r] = [['p-line', 2.2], ['p-line', 2.2], ['p-coop', 1.05], ['p-shade', 1.9], ['p-oven', 1.05], ['p-dung', 1.25], ['p-tubs', 1.2], ['p-chopping', 1.15], ['p-pithoi', 1.3], ['p-rack', 1.25], ['p-trough', 1.1]][floor(rnd() * 11)]
        const [X, Z] = B((rnd() - 0.5) * max(0, w - 2 * r + 1.5), h.p.d + r + 0.3 + rnd() * max(0, vv - 2 * r - 0.8))
        if (this.free(X, Z, r, 0.5) && !this.solid(X, Z, r * 0.95) && abs(height(X + 0.8, Z) - height(X - 0.8, Z)) < 0.3 && abs(height(X, Z + 0.8) - height(X, Z - 0.8)) < 0.3) this.prop(name, X, Z, h.yaw + floor(rnd() * 4) * (PI / 2) + (rnd() - 0.5) * 0.3, r)
      }
      if (vv > 3 && rnd() < 0.45) { const [X, Z] = B((rnd() - 0.5) * (w - 2), h.p.d + 1.1); const name = ['p-firewood', 'p-firewood', 'p-jars', 'p-pots', 'p-rubbish', 'p-ladder', 'p-tiles'][floor(rnd() * 7)]; if (this.free(X, Z, 0.9)) this.prop(name, ...B((rnd() - 0.5) * (w - 2.4), h.p.d + 0.06), h.yaw + PI, 1.1) }
      if (d < 0.25) {
        const [X, Z] = B((rnd() < 0.5 ? -1 : 1) * (w / 2 + 3.5), rnd() * h.p.d), r = rnd()
        if (this.free(X, Z, 2.2)) r < 0.22 ? this.prop('p-hay', X, Z, rnd() * 6, 2.2) : r < 0.34 ? this.prop('p-cart', X, Z, rnd() * 6, 2) : r < 0.42 ? this.prop('p-hives', X, Z, h.yaw, 1.2) : r < 0.5 && this.prop('p-trough', X, Z, h.yaw, 1.3)
      }
    }
  }
  /** What is left open between the houses: a few beds, weeds, trees, washing places. Whole gardens follow in plots.mjs. */
  gardens() {
    const { f, region, rnd } = this, step = 7.5
    for (let j = 0; j < region.size / step; j++) for (let i = 0; i < region.size / step; i++) {
      const x = region.x0 + (i + 0.15 + rnd() * 0.7) * step, z = region.z0 + (j + 0.15 + rnd() * 0.7) * step
      if (region.bits(x, z) & (STOP | BIT.fence | BIT.street | BIT.yard)) continue
      const d = f.density(x, z)
      if (d < 0.42 || f.kind(x, z) === 'palace' || region.street(x, z) > -5 || (d > 0.46 && garden(f, x, z, d)) || !this.free(x, z, 2.6, 4)) continue
      const n = noise(x / 34, z / 34, 81) * 0.7 + noise(x / 11, z / 11, 82) * 0.3, r = rnd()
      if (f.core && inside(f.core, x, z)) {
        // Working yards: a tree for shade here and there, otherwise goods and tools
        if (r < 0.14 && !this.near(x, z, 6)) this.tree(rnd() < 0.5 ? 'fig' : rnd() < 0.6 ? 'plane' : 'cypress', x, z, 0.85)
        else if (r < 0.62) this.prop(['p-timber', 'p-barrels', 'p-amphorae', 'p-sacks', 'p-baskets', 'p-cart', 'p-trough', 'p-spolia'][floor(rnd() * 8)], x, z, rnd() * 6.283, 1.8)
        continue
      }
      if (n > 0.38) {
        const R = 3.5 + rnd() * 3.5
        region.box(x - R, z - R, x + R, z + R, (k, X, Z) => { if (!(region.mask[k] & (STOP | BIT.street | BIT.yard)) && hypot(X - x, Z - z) < R * (0.7 + 0.5 * noise(X / 3, Z / 3, 83))) region.ground[k] = n > 0.62 ? G.grass : G.scrub })
      }
      if (r < 0.2 && this.free(x, z, 4.2, 4)) {
        const t = f.angle(x, z), a = 2.4 + rnd() * 1.4, b = 1.6 + rnd() * 1.2, c = cos(t), q = sin(t)
        this.bed([[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c - v * q, z + u * q + v * c]), t)
      } else if (r < 0.6 && !this.near(x, z, 4)) {
        const k = rnd()
        this.tree(k < 0.34 ? 'fruit' : k < 0.58 ? 'fig' : k < 0.78 ? 'olive' : k < 0.92 ? 'cypress' : k < 0.96 ? 'plane' : 'pine', x, z, 0.92)
      } else if (r > 0.985) this.prop('p-well', x, z, rnd() * 6, 1.4)
    }
  }
  near(x, z, r) {
    this.stems ??= new Hash(8)
    for (const p of this.stems.near(x, z, r)) if (hypot(p.x - x, p.z - z) < r) return true
    this.stems.add(x, z, { x, z })
    return false
  }

  /** Things by the doors. They keep to the wall and leave at least 1.9 m of the lane free. */
  streetLife(lanes, squares, quays) {
    const { b, f, region, height, rnd } = this
    const wares = { shop: ['p-amphorae', 'p-jars', 'p-baskets', 'p-sacks', 'p-barrels', 'p-bench', 'p-baskets', 'p-mat'], bakery: ['p-sacks', 'p-firewood', 'p-baskets', 'p-firewood'], warehouse: ['p-amphorae', 'p-barrels', 'p-sacks', 'p-timber', 'p-cart'], tenement: ['p-bench', 'p-rubbish', 'p-pots', 'p-baskets'], farm: ['p-cart', 'p-firewood', 'p-trough', 'p-bench', 'p-pots'] }
    const home = ['p-bench', 'p-pots', 'p-pots', 'p-firewood', 'p-jars', 'p-rubbish', 'p-ladder', 'p-baskets', 'p-tiles']
    const size = { 'p-amphorae': [1.1, 0.9], 'p-jars': [0.9, 0.95], 'p-baskets': [0.8, 0.9], 'p-sacks': [0.8, 0.85], 'p-barrels': [1.05, 0.85], 'p-bench': [0.85, 0.5], 'p-mat': [1, 1.3], 'p-firewood': [1, 0.7], 'p-timber': [2.1, 1], 'p-cart': [2.2, 1.05], 'p-rubbish': [1, 0.85], 'p-pots': [0.75, 0.8], 'p-ladder': [0.25, 1], 'p-tiles': [0.7, 0.6], 'p-trough': [1, 0.85] }
    for (const h of b.houses) {
      const l = h.lane, k = h.p.kind
      if (!l || l.porticoed || k === 'shed') continue
      const p = { shop: 0.95, bakery: 1, warehouse: 0.85, tenement: 0.6, farm: 0.6 }[k] ?? 0.42, w = h.p.w * h.sx, tries = k === 'shop' || k === 'warehouse' ? 3 : 2
      for (let t = 0; t < tries; t++) {
        if (rnd() > (t && tries < 3 ? p * 0.4 : p)) continue
        const list = wares[k] ?? home, name = list[floor(rnd() * list.length)], [a, d] = size[name]
        const side = t === 1 ? -1 : rnd() < 0.5 ? 1 : -1, u = h.p.door * h.sx + side * (0.85 + a + rnd() * (t ? 2.5 : 0.5))
        if (abs(u) + a > w / 2 - 0.1) continue
        const at = (u, v) => [h.x + h.rx * u + h.fx * v, h.z + h.rz * u + h.fz * v]
        // Free passage beyond it
        let ok = true
        for (const s of [-a, 0, a]) for (const v of [d + 0.4, d + 1.1, d + 1.9]) if (region.bits(...at(u + s, v)) & (STOP | BIT.fence)) ok = false
        if (!ok || (name === 'p-cart' && l.w < 5.5)) continue
        // Carts stand along the wall, on level ground
        const cart = name === 'p-cart', [x, z] = at(u, cart ? 1.15 : 0.05), tilt = (height(x + h.rx * a, z + h.rz * a) - height(x - h.rx * a, z - h.rz * a)) / (2 * a)
        if (abs(tilt) > (cart ? 0.07 : 0.22)) continue
        this.prop(name, x, z, h.yaw + (cart ? PI / 2 : 0), a, { tilt: cart || name === 'p-ladder' ? 0 : tilt, s: 0.92 + rnd() * 0.16 })
      }
      const flat = h.p.jut < 0.05 && h.p.storeys > 1
      if (flat && rnd() < 0.05) { const u = -h.p.door * h.sx; b.put('p-rugs', h.x + h.rx * u + h.fx * 0.04, h.z + h.rz * u + h.fz * 0.04, h.yaw, { y: h.y + 3.05 }) }
      if (h.p.storeys > 1 && l.w < 4 && rnd() < 0.11) {
        // A washing line to the house across
        let s = 0.5
        const u = (rnd() - 0.5) * (w - 2), X = h.x + h.rx * u, Z = h.z + h.rz * u
        while (s < 5 && !(region.bits(X + h.fx * s, Z + h.fz * s) & BIT.house)) s += 0.25
        const o = [...b.hash.near(X + h.fx * (s + 1), Z + h.fz * (s + 1), 8)].find((o) => o !== h && o.p.storeys > 1 && hypot(o.box.x - X - h.fx * (s + 4), o.box.z - Z - h.fz * (s + 4)) < 5)
        if (s < 4.7 && o) b.put('p-washing', X + (h.fx * s) / 2, Z + (h.fz * s) / 2, h.yaw + PI / 2, { y: max(h.y, o.y) + 4.1 + rnd() * 0.5, sx: (s + 0.2) / 4 })
      }
    }
    // Squares
    const paths = new Hash(8)
    for (const l of lanes) for (const p of walkLine(l.pts, 1)) paths.add(p.x, p.z, p)
    const clear = (x, z, r) => { for (const p of paths.near(x, z, r)) if (hypot(p.x - x, p.z - z) < r) return false; return true }
    for (const q of squares) {
      const at = (r, a) => [q.x + r * cos(a), q.z + r * sin(a)], a0 = rnd() * 6
      const big = q.r > 10
      if (rnd() < 0.75) this.prop('p-well', ...at(big ? 2.4 : 1.2, a0), a0, 1.5)
      if (big || rnd() < 0.4) this.tree('plane', ...at(big ? 2.6 : 2.2, a0 + PI), big ? 1.2 : 0.85)
      for (let k = 0; k < 5; k++) if (rnd() < (big ? 0.85 : 0.45)) for (let t = 0; t < 6; t++) {
        const [x, z] = at(q.r * (0.55 + rnd() * 0.15), a0 + 1 + k * 0.95 + t * 0.2)
        if (clear(x, z, 2.2)) { if (this.prop(['p-stall-a', 'p-stall-b', 'p-stall-c', 'p-mat', 'p-amphorae'][k], x, z, rnd() * 6.283, 1.9)) break }
      }
      for (let e = 0; e < 12; e++) {
        const i = e % 4, p = q.ring[i], o = q.ring[(i + 1) % 4], t = 0.12 + rnd() * 0.76, x = lerp(p[0], o[0], t), z = lerp(p[1], o[1], t), l = hypot(q.x - x, q.z - z), nx = (q.x - x) / l, nz = (q.z - z) / l
        const name = ['p-bench', 'p-shrine', 'p-amphorae', 'p-spolia', 'p-fountain', 'p-bench', 'p-baskets', 'p-barrels', 'p-sacks', 'p-trough', 'p-pots', 'p-timber'][floor(rnd() * (e < 4 ? 6 : 12))]
        // Only against a wall, never in the mouth of a lane
        if (region.bits(x - nx * 1.1, z - nz * 1.1) & (BIT.house | BIT.fence) && [-1.2, 1.2].every((u) => region.bits(x - nx * 1.4 + nz * u, z - nz * 1.4 - nx * u) & BIT.house) && clear(x + nx * 0.9, z + nz * 0.9, 2.3)) this.prop(name, x + nx * 0.25, z + nz * 0.25, atan2(nx, nz), 1.6)
      }
    }
    // Quays
    for (const poly of quays) {
      const ring = walkLine([...poly, poly[0]], 7)
      for (const p of ring) for (const s of [1, -1]) {
        if (rnd() > 0.62) continue
        const o = 7 + rnd() * 16, x = p.x - p.dz * s * o, z = p.z + p.dx * s * o
        if (!this.free(x, z, 2.2, 0.3) || height(x, z) < 1 || height(x, z) > 7) continue
        // Only where there is water to load from
        if (![12, 20, 30].some((q) => height(p.x + p.dz * s * q, p.z - p.dx * s * q) < 0.2)) continue
        const name = ['p-amphorae', 'p-barrels', 'p-nets', 'p-timber', 'p-sacks', 'p-amphorae', 'p-stall-a', 'p-stall-c', 'p-cart', 'p-baskets'][floor(rnd() * 10)]
        this.prop(name, x, z, atan2(p.dx, p.dz) + (rnd() - 0.5) * 0.8, 2.2)
      }
    }
    // Stalls and wells along the wider streets
    for (const l of lanes) if (!l.porticoed && l.w >= 6.5) for (const p of walkLine(l.pts, 22)) {
      if (f.density(p.x, p.z) < 0.45 || rnd() > 0.45) continue
      const s = rnd() < 0.5 ? 1 : -1, o = l.w / 2 - 1.15, x = p.x - p.dz * s * o, z = p.z + p.dx * s * o
      if (!(region.bits(p.x - p.dz * s * (l.w / 2 + 1), p.z + p.dx * s * (l.w / 2 + 1)) & BIT.house)) continue
      const tilt = height(x + p.dx, z + p.dz) - height(x, z)
      if (abs(tilt) < 0.12 && clear(x, z, 1.95)) this.prop(['p-stall-a', 'p-stall-b', 'p-stall-c', 'p-cart', 'p-trough'][floor(rnd() * 5)], x, z, atan2(p.dz * s, -p.dx * s) , 2.2)
    }
  }
  /** Trees that ended up in a wall or a house, because that came later, step aside or go. */
  tidy() {
    const { region } = this, bad = (x, z) => region.bits(x, z) & ((STOP & ~BIT.house) | BIT.fence) || region.street(x, z) > 0.1 || this.solid(x, z, 0.7) || [...this.ways.near(x, z, 1.2)].some((o) => hypot(o.x - x, o.z - z) < 1.1)
    let moved = 0, gone = 0
    this.trees = this.trees.filter((t) => {
      if (t.fixed || !bad(t.x, t.z)) return true
      for (const r of [0.9, 1.6]) for (let k = 0; k < 8; k++) { const x = t.x + r * cos((k * PI) / 4), z = t.z + r * sin((k * PI) / 4); if (!bad(x, z)) { t.x = x; t.z = z; moved++; return true } }
      gone++
      return false
    })
    return `${moved} trees moved out of the way, ${gone} taken out`
  }
  steps(lanes) {
    const { b, height, f } = this
    let n = 0
    for (const l of lanes) {
      if (l.w > 5 || l.kind === 'path' || l.main) continue
      let since = 0
      const line = walkLine(l.pts, 0.5)
      for (let i = 2; i < line.length - 2; i++) {
        const p = line[i], q = line[i + 1], g = (height(p.x + p.dx * 1.5, p.z + p.dz * 1.5) - height(p.x - p.dx * 1.5, p.z - p.dz * 1.5)) / 3
        if (abs(g) < 0.17 || f.density(p.x, p.z) < 0.3) { since = 0; continue }
        since += 0.5
        if (since < 0.17 / abs(g)) continue
        since = 0
        const u = -Math.sign(g) // +Z looks downhill
        b.put('p-step', p.x, p.z, atan2(p.dx * u, p.dz * u), { y: height(p.x, p.z) + 0.1, sx: (l.w - 0.1) / 3 })
        n++
      }
    }
    return n
  }
  /** Flights of steps on paved ground wherever it is steep: rows of blocks along the contours, one every 20 cm of height. own: areas where a monument has its steps. */
  flights(rings, own = []) {
    const { b, height, region } = this, rise = 0.2, e = 0.6
    const grad = (x, z) => [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]
    let n = 0
    for (const ring of rings.filter((r) => !r.covered)) {
      const [x0, z0, x1, z1] = bounds(ring), done = new Map()
      const ok = (x, z) => inside(ring, x, z) && !own.some((p) => inside(p, x, z)) && region.street(x, z) > 0.2 && hypot(...grad(x, z)) > 0.26
      // Moves a point onto the contour of height h
      const snap = (x, z, h) => { for (let i = 0; i < 5; i++) { const g = grad(x, z), q = g[0] * g[0] + g[1] * g[1]; if (q < 0.01) return null; const t = max(-1, min(1, (h - height(x, z)) / q)); x += g[0] * t; z += g[1] * t } return abs(height(x, z) - h) < 0.04 ? [x, z] : null }
      for (let x = x0; x < x1; x += 1.5) for (let z = z0; z < z1; z += 1.5) {
        if (!inside(ring, x, z)) continue
        const level = round(height(x, z) / rise), h = level * rise, seed = ok(x, z) && snap(x, z, h)
        if (!seed || !ok(...seed)) continue
        if (!done.has(level)) done.set(level, new Hash(4))
        const row = done.get(level), taken = (q) => [...row.near(q[0], q[1], 1.6)].some((o) => hypot(o.x - q[0], o.z - q[1]) < 1.55)
        if (taken(seed)) continue
        const found = []
        for (const side of [1, -1]) {
          let a = seed
          for (let i = 0; i < 80; i++) {
            const g = grad(...a), l = hypot(...g), q = snap(a[0] - (g[1] / l) * 2.9 * side, a[1] + (g[0] / l) * 2.9 * side, h)
            if (!q || !ok(...q)) break
            const m = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], w = hypot(q[0] - a[0], q[1] - a[1])
            if (taken(m) || w < 0.8) break
            const k = grad(...m), d = (q[1] - a[1]) * k[0] - (q[0] - a[0]) * k[1] > 0 ? -1 : 1 // +Z looks downhill
            found.push([m[0], m[1], atan2((q[1] - a[1]) * d, -(q[0] - a[0]) * d), w])
            row.add(m[0], m[1], { x: m[0], z: m[1] })
            a = q
          }
        }
        // No stray blocks
        if (found.reduce((t, o) => t + o[3], 0) < 9) continue
        for (const [X, Z, yaw, w] of found) {
          // As deep as it takes for the back edge to run into the ground; none at the head, where the ground levels off
          const deep = [-0.5, 0, 0.5].map((t) => { let q = 0.3; while (q < 1.7 && height(X - sin(yaw) * q + cos(yaw) * t * w, Z - cos(yaw) * q - sin(yaw) * t * w) < h + rise + 0.03) q += 0.05; return q })
          if (max(...deep) >= 1.7) continue
          b.put('p-stair', X, Z, yaw, { y: h + rise, sx: (w + 0.04) / 3, sz: max(1, (max(...deep) + 0.08) / 0.54) }), n++
        }
      }
    }
    return n
  }
  /** Traders on the great crossing, by the walls and clear of the ways between the gates. at: Milion frame → world. */
  market(at) {
    const put = (name, x, z, dx, dz, r = 2) => { const p = at(x, z), q = at(x + dx, z + dz); this.prop(name, ...p, atan2(q[0] - p[0], q[1] - p[1]), r) }
    ;[['p-stall-a', -18], ['p-stall-c', -25], ['p-stall-b', -54], ['p-stall-a', -61], ['p-stall-c', -68]].forEach(([k, x]) => put(k, x, 14.2 + (x + 8) * 0.258 - 3.4, 0.25, -1))
    ;[['p-stall-b', 14, -21.5], ['p-cart', 15, -27], ['p-amphorae', 17, -32], ['p-baskets', 17, -35], ['p-stall-a', 13, -55]].forEach(([k, x, z]) => put(k, x, z, -1, 0, 1.6))
  }
  graves(spots) {
    const { b, rnd, region, height } = this
    for (const [x, z] of spots) {
      region.box(x - 26, z - 26, x + 26, z + 26, (k, X, Z) => {
        if (hypot(X - x, Z - z) > 21 + 3 * sin(X * 0.4) || region.mask[k] & (STOP | BIT.street | BIT.fence)) return
        region.mask[k] |= BIT.yard
        region.ground[k] = noise(X / 7, Z / 7, 71) > 0.5 ? G.drygrass : G.scrub
      })
      const a = (rnd() - 0.5) * 0.5
      for (let i = -5; i <= 5; i++) for (let j = -4; j <= 4; j++) {
        if (rnd() < 0.42) continue
        const u = i * 3.1 + (rnd() - 0.5) * 1, v = j * 3.6 + (rnd() - 0.5) * 1.2, X = x + u * cos(a) - v * sin(a), Z = z + u * sin(a) + v * cos(a)
        if (hypot(u, v) > 19 || !this.free(X, Z, 1.3, 0.8)) continue
        const r = rnd()
        if (r < 0.1) this.tree('cypress', X, Z)
        else if (r < 0.4) this.prop('p-tomb', X, Z, PI / 2 - a + (rnd() - 0.5) * 0.2, 1)
        else b.put('p-stele', X, Z, -PI / 2 - a + (rnd() - 0.5) * 0.3, { y: height(X, Z), s: 0.8 + rnd() * 0.4 })
      }
    }
  }
}
