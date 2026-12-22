// Towers. Local frame: +Z towards the enemy, z = 0 the outer face of the curtain wall, y = 0 the wall walk.
// The body reaches far below the ground, so one shape serves every slope.
import { M } from '../../kit/materials.js'
import { PI, abs, atan2, cos, hypot, lerp, max, min, random, sin, sqrt } from '../../kit/geom.js'
import { BRICKS, RING, STONE, bandRows, face, outline, reveal, wall, weather } from './masonry.js'

const REAR = -0.7
export const plans = {
  square: (w, l) => [[-w / 2, REAR], [-w / 2, l], [w / 2, l], [w / 2, REAR]],
  // Half octagon in front of a short straight neck.
  octagon: (w, l) => {
    const a = w / 2, k = a * 0.414
    return [[-a, REAR], [-a, l - a + k], [-k, l], [k, l], [a, l - a + k], [a, REAR]]
  },
  // Pentagonal prow.
  prow: (w, l) => [[-w / 2, REAR], [-w / 2, l * 0.52], [0, l], [w / 2, l * 0.52], [w / 2, REAR]],
  // U-shaped, for the small towers of the outer wall.
  round: (w, l) => {
    const r = w / 2, p = [[-r, REAR]]
    for (let i = 0; i <= 8; i++) p.push([-r * cos((PI * i) / 8), l - r + r * sin((PI * i) / 8)])
    return [...p, [r, REAR]]
  },
  // Three sides of a hexagon that is nearly free-standing: the towers of Heraclius at Blachernae.
  hexagon: (w, l) => [[-w / 2, REAR], [-w / 2, l * 0.4], [-w * 0.25, l], [w * 0.25, l], [w / 2, l * 0.4], [w / 2, REAR]],
}
export const edges = (plan) => plan.slice(1).map((b, i) => {
  const a = plan[i]
  return { a, b, len: hypot(b[0] - a[0], b[1] - a[1]), yaw: -atan2(b[1] - a[1], b[0] - a[0]) }
})
/** Moves an open outline inwards by t (mitred), keeping its two ends on the line z = back. */
export function inset(plan, t, back = REAR) {
  const n = plan.length, out = []
  const nor = edges(plan).map(({ a, b, len }) => [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]) // inward
  for (let i = 0; i < n; i++) {
    const p = nor[max(0, i - 1)], q = nor[min(n - 2, i)], v = [p[0] + q[0], p[1] + q[1]], k = (2 * t) / max(0.4, v[0] ** 2 + v[1] ** 2)
    out.push(i === 0 || i === n - 1 ? [plan[i][0] + p[0] * t, back] : [plan[i][0] + v[0] * k, plan[i][1] + v[1] * k])
  }
  return out
}
/** Crenellated parapet along +X from 0 to len, outer face at z = 0, standing on y. */
export function battlement(g, len, y, level, { t = 0.58, low = 0.95, high = 0.95, width = 1.35, gap = 0.72, mat = M.ashlar, tint = STONE, merlons = true, rand = () => 0.5 } = {}) {
  if (level >= 3) {
    g.use(mat, tint, 0.95).box(len / 2, y, -t / 2, len, low + high * 0.62, t, { skip: 'bottom' })
    return
  }
  g.use(mat, tint, 1, 0.9).box(len / 2, y, -t / 2, len, low, t, { skip: level ? 'bottom' : 'bottom', bevel: 0 })
  if (!merlons) {
    if (level === 0) g.use(M.limestone, 0xe6decd).box(len / 2, y + low, -t / 2, len, 0.12, t + 0.1, { bevel: 0.02 })
    return
  }
  const n = max(1, Math.round((len + gap) / (width + gap))), w = (len - (n - 1) * gap) / n
  for (let i = 0; i < n; i++) merlon(g, i * (w + gap) + w / 2, y + low, -t / 2, w, high, t, level, rand)
}
export function merlon(g, x, y, z, w, h, t, level, rand = () => 0.5, { mat = M.ashlar, tint = STONE } = {}) {
  const k = level === 0 ? 0.92 + rand() * 0.14 : 0.98, hh = level === 0 ? h * (0.96 + rand() * 0.07) : h
  if (level >= 2) return g.use(mat, tint, 0.98).box(x, y, z, w, h, t, { skip: 'bottom' })
  if (level === 1) return g.use(mat, tint, k).box(x, y, z, w, h - 0.12, t, { skip: 'bottom' }).use(M.limestone, 0xdcd4c3).box(x, y + h - 0.12, z, w + 0.08, 0.12, t + 0.08)
  // Two courses of stone, a double course of brick, and a sloping cap.
  const a = hh * 0.44, b = 0.15
  g.use(mat, tint, k).box(x, y - 0.08, z, w, a + 0.08, t, { bevel: 0.025, skip: 'bottom' })
  g.use(M.brick, BRICKS, 0.95).box(x, y + a - 0.03, z, w - 0.04, b + 0.06, t - 0.03, { skip: 'topbottom' })
  g.use(mat, tint, 0.9 + rand() * 0.16).box(x, y + a + b, z, w, hh - a - b - 0.13, t, { bevel: 0.025 })
  const y1 = y + hh - 0.13, W = w / 2 + 0.05, T = t / 2 + 0.05, tilt = (rand() - 0.5) * 0.03
  g.use(M.limestone, 0xe2dac9, 0.92 + rand() * 0.14)
  const top = (sx, sz) => [x + sx * (W - 0.06), y1 + 0.17 + tilt * sx, z + sz * T * 0.4], edge = (sx, sz) => [x + sx * W, y1 + 0.08, z + sz * T], low = (sx, sz) => [x + sx * W, y1, z + sz * T]
  for (const [p, q] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
    g.quad(low(...p), low(...q), edge(...q), edge(...p))
    g.quad(edge(...p), edge(...q), top(...q), top(...p))
  }
  g.quad(top(-1, 1), top(1, 1), top(1, -1), top(-1, -1))
  g.quad(low(-1, -1), low(1, -1), low(1, 1), low(-1, 1))
}
/** Dark square sockets left by the scaffolding, in regular rows. */
export function putlogs(g, x0, x1, rows, { from = -11, every = 2.1, map = (x, y, o) => [x, y, o], avoid = [], rand = Math.random, step = 1 } = {}) {
  g.use(M.limestone, 0x0b0a09, 1, 0.05)
  let k = 0
  for (const r of rows) {
    if (r.brick || r.a < from || r.b - r.a < 0.8 || k++ % step) continue
    const y = r.a + 0.07
    for (let x = x0 + every * (0.3 + rand() * 0.4); x < x1 - 0.4; x += every * (0.92 + rand() * 0.16)) {
      if (rand() < 0.15 || avoid.some((o) => abs(x - o.x) < o.w / 2 + 0.45 && y > o.y - 0.5 && y < o.y + o.h + o.w)) continue
      const s = 0.055 + rand() * 0.02
      g.quad(map(x - s, y, 0.004), map(x + s, y, 0.004), map(x + s, y + s * 2.2, 0.004), map(x - s, y + s * 2.2, 0.004))
    }
  }
}
/** Outline of a tower's chamber vault: from the walls up to a flat crown. */
function vault(g, plan, y, rise, seg) {
  const ring = [...plan], c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0])
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]
    g.surf(3, seg, (u, v) => {
      const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], k = v * 0.999
      return [lerp(p[0], c[0], k), y + rise * sqrt(max(0, 1 - (1 - k) ** 2)), lerp(p[1], c[1], k)]
    }, { flip: true })
  }
}
const poly = (g, plan, y, up = true) => g.shape(plan.map(([a, b]) => [a, -b]), [], (a, b) => [a, y, -b], !up)

/**
 * spec: { plan, w, l, top (terrace above the wall walk), foot, t, rows (options for bandRows), windows: count per metre, stair, door,
 *         patches, seed, slits, base (battered foot), stone (tint) }
 * Returns { build(level)(g), collide(g) }.
 */
export function tower(spec) {
  const { shape = 'square', w = 10.6, l = 10.4, top = 5.3, foot = -15.5, t = 1.5, seed = 1, stair = true, slits = [-7.4], chamber = true, stone = STONE, masonry = {}, win = {}, parapet = {}, doorX = w / 2 - 1.75, neck = -0.05, ornament = null, ground = -12, patches: extra = [], over = false } = spec
  const plan = plans[shape](w, l), E = edges(plan), inner = inset(plan, t, REAR + 0.95), I = edges(inner)
  const ww = win.w ?? 0.95, wh = win.h ?? 1.35, wy = win.y ?? 0.95
  const rowsOf = (a, b) => bandRows(a, b, { tint: stone, ...masonry })
  const windowsOn = (e, i) => {
    if (!chamber) return []
    const lo = i === 0 ? 1.9 : i === E.length - 1 ? 0.6 : 0.6, hi = i === E.length - 1 ? 1.9 : 0.6, len = e.len - lo - hi - t
    const n = win.n?.[i] ?? max(e.len > 2.4 ? 1 : 0, Math.floor(len / 2.7))
    return Array.from({ length: n }, (_, k) => ({ x: (i === 0 ? lo : t / 2 + 0.3) + (len * (k + 0.5)) / n + (i ? 0.3 : 0), y: wy, w: ww, h: wh, arch: 1 }))
  }
  const slitsOn = (e, i) => (e.len < 2.2 || i === 0 || i === E.length - 1 ? [] : slits.map((y) => ({ x: e.len / 2, y, w: 0.32, h: 1.15, back: false, depth: 0.7 })))
  const rnd = random(seed * 7717)
  const patches = E.map((e) => {
    const p = []
    if (rnd.chance(0.55) && e.len > 3) {
      const x = rnd.range(0, e.len * 0.6), y = rnd.range(ground, ground + 9)
      p.push({ x0: x, x1: x + rnd.range(1.6, 4), y0: y, y1: y + rnd.range(1.2, 4.2), ...rnd.pick([{ mat: M.rubble, tint: 0xeee6d8 }, { mat: M.brick, tint: 0xefe0d2 }, { mat: M.ashlar, tint: 0xfff8ea }]) })
    }
    return p
  })
  extra.forEach((p) => patches[p.edge].push(p))
  const doorway = { x: doorX, w: 1.15, y: 0, h: 1.75, arch: 1 }
  const build = (level) => (g) => {
    const rand = random(seed * 31 + 5)
    if (level >= 3) {
      // Skyline only.
      for (const e of E) if (e.len > 0.5) g.at(e.a[0], 0, e.a[1], e.yaw, () => g.use(M.ashlar, stone, 0.93).quad([0, foot, 0], [e.len, foot, 0], [e.len, top + 1.55, 0], [0, top + 1.55, 0]))
      const zr = over ? -4.78 : REAR
      g.use(M.ashlar, stone, 0.9).quad([w / 2, -0.5, zr], [-w / 2, -0.5, zr], [-w / 2, top + 1.5, zr], [w / 2, top + 1.5, zr])
      if (over) for (const s of [-1, 1]) {
        const q = [[s * w / 2, 0, zr], [s * w / 2, 0, REAR], [s * w / 2, top + 1.5, REAR], [s * w / 2, top + 1.5, zr]]
        g.quad(...(s < 0 ? q : q.reverse()))
      }
      if (over) poly(g.use(M.dirt, 0xcfc4b0), [[-w / 2, zr], [-w / 2, REAR], [w / 2, REAR], [w / 2, zr]], top + 0.9)
      return poly(g.use(M.dirt, 0xcfc4b0), plan, top + 0.9)
    }
    const L = level
    E.forEach((e, i) => {
      if (e.len < 0.05) return
      const wins = windowsOn(e, i), slot = slitsOn(e, i), holes = [...wins, ...slot], rows = rowsOf(foot, top)
      const tone = L < 2 ? weather({ foot: ground, top, seed: seed * 13 + i }) : null
      g.at(e.a[0], 0, e.a[1], e.yaw, () => {
        face(g, { x0: 0, x1: e.len, rows: L === 2 ? rows.filter((r) => r.b > ground - 3) : rows, holes: L === 2 ? [] : holes, patches: L < 2 ? patches[i] : [], tone, cols: L ? 40 : 2.4, ledge: L === 0, u0: i * 3.7 + seed, arcs: L ? 5 : 10 })
        if (L === 2) for (const o of wins) g.use(M.limestone, 0x1d1a16, 1, 0.1).quad([o.x - o.w / 2, o.y, 0.03], [o.x + o.w / 2, o.y, 0.03], [o.x + o.w / 2, o.y + o.h + 0.4, 0.03], [o.x - o.w / 2, o.y + o.h + 0.4, 0.03])
        if (L < 2)
          for (const o of holes) {
            g.use(M.limestone, 0xe9e2d2, 1, 0.65)
            const depth = o.back === false ? o.depth : L ? 0.5 : t
            reveal(g, o, depth, { ground: -99, seg: L ? 5 : 10 })
            if (o.back === false || L) g.use(M.limestone, 0x16130f, 1, 0.08).shape(outline(o, 5), [], (a, b) => [a, b, -depth])
            if (o.arch) {
              // Brick arch in two rings, stone sill.
              if (L === 0) g.use(M.brick, 0xf3dccb).arch(o.x, o.y + o.h, RING, o.w / 2, 0.33, 0.045, { seg: 12 })
              else g.use(M.brick, 0xf3dccb).arch(o.x, o.y + o.h, 0.01, o.w / 2, 0.33, 0.02, { seg: 5, soffit: false })
              if (L === 0) g.use(M.limestone, 0xeee7d8).box(o.x, o.y - 0.15, -0.06, o.w + 0.4, 0.15, 0.34, { bevel: 0.02 })
            } else if (L === 0) g.use(M.limestone, 0xeee7d8).box(o.x, o.y + o.h, -0.1, o.w + 0.7, 0.26, 0.26, { bevel: 0.02 })
          }
        if (L === 0) putlogs(g, 0.6, e.len - 0.4, rows, { from: ground + 0.5, avoid: holes, rand, step: 2, every: 2.3 })
        // String course and battlements.
        g.use(M.limestone, 0xe9e1d0, 1, 0.95).box(e.len / 2, top - 0.2, -0.2, e.len + 0.24, 0.22, 0.68, { bevel: L ? 0 : 0.03, skip: L ? 'back' : '' })
        battlement(g, e.len, top, L, { rand, tint: stone, ...parapet })
        ornament?.(g, e, i, L)
      })
    })
    // Rear wall above the walk.
    g.at(w / 2, 0, REAR, PI, () => {
      const door = { ...doorway, x: w / 2 - doorX }, rows = rowsOf(-0.6, top)
      face(g, { x0: 0, x1: w, rows, holes: chamber ? [door] : [], tone: weather({ foot: 0, top, seed, damp: 0.5 }), cols: L ? 40 : 2.4, ledge: L === 0, arcs: L ? 5 : 10 })
      if (chamber) {
        g.use(M.limestone, 0xe6dfcf, 1, 0.6)
        reveal(g, door, L ? 0.6 : 0.95, { ground: 0, seg: L ? 5 : 10 })
        if (L) g.use(M.limestone, 0x15120f, 1, 0.08).shape(outline(door, 5), [], (a, b) => [a, b, -0.6])
        else g.use(M.brick, 0xf3dccb).arch(door.x, door.h, RING, door.w / 2, 0.33, 0.045, { seg: 12 })
      }
      g.use(M.limestone, 0xe9e1d0, 1, 0.95).box(w / 2, top - 0.2, -0.2, w + 0.2, 0.22, 0.6, { bevel: L ? 0 : 0.03 })
      // Low parapet, broken where the stair arrives.
      const gap = stair ? [w / 2 - 2.25, w / 2 - 1.05] : null
      if (!over) for (const [a, b] of gap ? [[0, gap[0]], [gap[1], w]] : [[0, w]]) g.at(a, 0, 0, () => battlement(g, b - a, top, L, { merlons: false, low: 0.9, t: 0.5, tint: stone }))
    })
    // Terrace.
    poly(g.use(M.paving, 0xd9cfbd, 1, 0.85), plan, top)
    if (stair) stairway(g, L)
    if (over) house(g, L)
    if (L === 0 && chamber) {
      // Chamber: plastered rubble walls, brick vault, floor of worn slabs.
      const spring = 2.95, rise = top - 0.75 - spring
      I.forEach((e, i) => {
        if (e.len < 0.05) return
        // Inner faces look inwards: walk the edge backwards and carry the windows over.
        const o = E[i], dx = (o.b[0] - o.a[0]) / o.len, dz = (o.b[1] - o.a[1]) / o.len
        const wins = windowsOn(o, i).map((q) => ({ ...q, x: (e.b[0] - o.a[0] - dx * q.x) * dx + (e.b[1] - o.a[1] - dz * q.x) * dz }))
        g.at(e.b[0], 0, e.b[1], e.yaw + PI, () => face(g, { x0: 0, x1: e.len, rows: [{ a: 0, b: spring, mat: M.plasterWorn, tint: 0xe9dfcb, out: 0 }], holes: wins, cols: 4, tone: () => [1, 1, 1, 0.42] }))
      })
      const back = [inner[inner.length - 1], inner[0]]
      g.at(back[1][0], 0, back[1][1], 0, () => face(g, { x0: 0, x1: back[0][0] - back[1][0], rows: [{ a: 0, b: spring, mat: M.plasterWorn, tint: 0xe9dfcb, out: 0 }], holes: [{ ...doorway, x: doorX - back[1][0] }], cols: 4, tone: () => [1, 1, 1, 0.42] }))
      g.use(M.brick, 0xe6d4c4, 1, 0.38)
      vault(g, inner, spring, rise, 5)
      poly(g.use(M.paving, 0xd8cfc0, 1, 0.5), inner, 0)
      g.use(M.paving, 0xd8cfc0, 1, 0.6).quad([doorX - 0.6, 0.004, REAR + 0.96], [doorX + 0.6, 0.004, REAR + 0.96], [doorX + 0.6, 0.004, REAR - 0.01], [doorX - 0.6, 0.004, REAR - 0.01])
    }
  }
  // Steep outside stair from the wall walk to the terrace, against the rear wall.
  const n = Math.round(top / 0.225), rise = top / n, run = 0.262, sx = 1.05 - n * run
  function stairway(g, L, solid = false) {
    const z = REAR - 0.56
    if (solid) {
      const e = 0.55
      g.quad([sx - 0.16, 0, z + e], [sx - 0.16, 0, z - e], [1.05 - 0.16, top, z - e], [1.05 - 0.16, top, z + e])
      g.quad([1.05 - 0.16, top, z + e], [1.05 - 0.16, top, z - e], [2.25, top, z - e], [2.25, top, z + e + 0.3])
      g.quad([2.25, 0, z + e], [2.25, 0, z - e], [2.25, top, z - e], [2.25, top, z + e])
      g.quad([sx + 1.6, 0, z - e], [2.25, 0, z - e], [2.25, top - 0.3, z - e], [sx + 1.6, 1.0, z - e])
      return
    }
    g.use(M.limestone, 0xe4dccb)
    if (L < 2) g.at(sx, 0, z, -PI / 2, () => g.stairs(0, 0, 0, 1.08, n, rise, run, { ramp: false, side: false, bevel: L ? 0 : 0.012 }))
    // Masonry under the flight, with a relieving arch.
    const side = [[sx, 0], [sx + 2.6, 0], [sx + 2.6, 1.0], [sx + 2.9, 1.5], [sx + 3.4, 1.85], [sx + 3.95, 1.95], [sx + 4.5, 1.85], [sx + 5.0, 1.5], [sx + 5.3, 1.0], [sx + 5.3, 0], [2.25, 0], [2.25, top], [1.05, top]]
    for (let k = n; k > 0; k--) if (L === 0) side.push([sx + (k - 1) * run, k * rise], [sx + (k - 1) * run, (k - 1) * rise])
    g.use(M.rubble, 0xece4d6, 1, 0.85)
    const line = L === 0 ? side.slice(0, -1) : side
    g.shape(line, [], (a, b) => [a, b, z - 0.54], true)
    g.use(M.limestone, 0x1a1713, 1, 0.1).quad([sx + 5.3, 0, REAR - 0.02], [sx + 2.6, 0, REAR - 0.02], [sx + 2.6, 2, REAR - 0.02], [sx + 5.3, 2, REAR - 0.02])
    g.use(M.rubble, 0xece4d6, 1, 0.85).quad([2.25, 0, z + 0.54], [2.25, 0, z - 0.54], [2.25, top, z - 0.54], [2.25, top, z + 0.54])
    g.use(M.limestone, 0xe4dccb).box(1.65, top - 0.12, z, 1.3, 0.13, 1.2, { bevel: L ? 0 : 0.015 })
  }
  // Covered passage: the tower reaches back over the wall walk, which runs through two arched doors.
  const back = -4.78, T = 0.75
  function house(g, L) {
    const D = REAR - back, arch = { x: D / 2 - 0.05, y: 0, w: 1.9, h: 1.75, arch: 1 }, rows = rowsOf(-0.3, top), tone = weather({ foot: 0, top, seed: seed + 40, damp: 0.6 }), o = { rows, level: L ? 1 : 0, tone, inside: [M.plasterWorn, 0xe4dac6, 0.42], cols: 2.4 }
    // Ends: seen from outside, left to right.
    g.at(-w / 2, 0, back, -PI / 2, () => wall(g, D, -0.3, top, T, [arch], { ...o, y0back: 0 }))
    g.at(w / 2, 0, REAR, PI / 2, () => wall(g, D, -0.3, top, T, [{ ...arch, x: D - arch.x }], { ...o, y0back: 0 }))
    // City side with windows.
    const n = 3, wins = Array.from({ length: n }, (_, i) => ({ x: (w * (i + 0.5)) / n, y: 1.05, w: 1.05, h: 1.15, arch: 1 }))
    g.at(w / 2, 0, back, PI, () => {
      wall(g, w, -0.3, top, 0.62, wins, { ...o, y0back: 0 })
      if (L < 3) {
        g.use(M.limestone, 0xe9e1d0).box(w / 2, top - 0.2, -0.2, w + 0.24, 0.22, 0.68, { bevel: L ? 0 : 0.03 })
        battlement(g, w, top, L, { tint: stone, rand: random(seed + 9), ...parapet })
      }
    })
    for (const [x, z, yaw] of [[-w / 2, back, -PI / 2], [w / 2, REAR, PI / 2]]) g.at(x, 0, z, yaw, () => {
      g.use(M.limestone, 0xe9e1d0).box(D / 2, top - 0.2, -0.2, D, 0.22, 0.68, { bevel: L ? 0 : 0.03 })
      battlement(g, D, top, L, { tint: stone, rand: random(seed + 11), ...parapet })
    })
    poly(g.use(M.paving, 0xd9cfbd, 1, 0.85), [[-w / 2, back], [-w / 2, REAR + 0.5], [w / 2, REAR + 0.5], [w / 2, back]], top)
    if (L) return
    g.use(M.brick, 0xe6d4c4, 1, 0.4)
    const r = (REAR - back - 0.62) / 2
    g.at(0, 0, (back + 0.62 + REAR) / 2, PI / 2, () => g.barrel(0, 2.85, 0, r, w - 2 * T + 0.02, { seg: 14 }))
    for (const f of [-1, 1]) g.use(M.plasterWorn, 0xe4dac6, 1, 0.4).at(0, 0, f > 0 ? REAR - 0.004 : back + 0.624, f > 0 ? PI : 0, () => g.quad([-w / 2 + T, 2.6, 0], [w / 2 - T, 2.6, 0], [w / 2 - T, 2.86, 0], [-w / 2 + T, 2.86, 0]))
  }
  const collide = (g) => {
    if (over) {
      const D = REAR - back, c = D / 2 - 0.05
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - T / 2)
        g.box(x, 0, back + (c - 0.95) / 2, T, top, c - 0.95, { skip: 'top' })
        g.box(x, 0, REAR - (D - c - 0.95) / 2, T, top, D - c - 0.95, { skip: 'top' })
        g.box(x, 2.7, (back + REAR) / 2, T, top - 2.7, D, { skip: 'top' })
      }
      g.box(0, 0, back + 0.31, w, top + 1.9, 0.62)
      g.quad([-w / 2, top, REAR + 0.5], [w / 2, top, REAR + 0.5], [w / 2, top, back], [-w / 2, top, back])
      for (const s of [-1, 1]) g.box(s * (w / 2 - 0.29), top, (back + REAR) / 2, 0.58, 1.9, D)
    }
    const doorHole = chamber ? [doorX - 0.57, doorX + 0.57] : null
    E.forEach((e, i) => {
      if (e.len < 0.05) return
      g.at(e.a[0], 0, e.a[1], e.yaw, () => {
        const a = i === 0 ? 0.95 : 0, b = i === E.length - 1 ? e.len - 0.95 : e.len
        g.quad([0, foot, 0], [e.len, foot, 0], [e.len, top + 1.5, 0], [0, top + 1.5, 0])
        if (chamber) g.quad([a, 0, -t], [b, 0, -t], [b, 3.2, -t], [a, 3.2, -t])
        g.quad([0, top, -0.55], [e.len, top, -0.55], [e.len, top + 1.5, -0.55], [0, top + 1.5, -0.55])
      })
    })
    const zb = REAR + 0.95
    for (const [a, b] of doorHole ? [[-w / 2, doorHole[0]], [doorHole[1], w / 2]] : [[-w / 2, w / 2]]) g.box((a + b) / 2, 0, (REAR + zb) / 2, b - a, top, zb - REAR, { skip: 'bottomtop' })
    if (doorHole) g.box(doorX, 2.35, (REAR + zb) / 2, 1.2, top - 2.35, 0.95, { skip: 'top' })
    const gap = stair ? [1.05, 2.25] : null
    if (!over) for (const [a, b] of gap ? [[-w / 2, gap[0]], [gap[1], w / 2]] : [[-w / 2, w / 2]]) g.box((a + b) / 2, top, REAR + 0.25, b - a, 0.95, 0.5)
    poly(g, plan, top)
    if (chamber) poly(g, inner, 0)
    if (chamber) g.quad([doorX - 0.6, 0, zb + 0.1], [doorX + 0.6, 0, zb + 0.1], [doorX + 0.6, 0, REAR - 0.1], [doorX - 0.6, 0, REAR - 0.1])
    if (stair) stairway(g, 0, true)
  }
  return { w, l, build, collide, spec, plan }
}
export const register = (m, name, t, far = [75, 330, 1100]) => m.proto(name, [...far.map((f, i) => ({ far: f, build: t.build(i) })), { build: t.build(3) }], { shadow: 1 })
