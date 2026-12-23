// The last hand on the lanes and yards: what people keep outside against their walls, and what age and repairs have added to these
// (monuments/fabric/lanes.js). Comes after everything else and has random numbers of its own, so that houses, lanes, plants and all that
// stood there before stay where they are. Everything keeps to a wall, clear of doors, gates and windows, and leaves the way free.
import { BIT, Hash, PI, abs, atan2, floor, hash2, hypot, max, min, random, segment, sin } from './lib.mjs'

const STOP = BIT.water | BIT.site | BIT.wall | BIT.forum | BIT.fence
// [half width along the wall, depth, lowest and highest part that must not hide an opening, share of the slope it can stand on]
const SIZE = {
  'p-stoop': [0.82, 0.55, 0, 0.6, 0.12], 'p-handcart': [1.1, 0.9, 0, 0.7, 0.08], 'p-bricks': [0.85, 0.62, 0, 0.5, 0.12], 'p-works': [1.35, 0.95, 0, 0.6, 0.1], 'p-scaffold': [1.95, 1.2, 0, 0, 0.14],
  'p-drying': [1.05, 0.6, 0, 1.6, 0.12], 'p-leanto': [1.4, 1.45, 0, 2.4, 0.14], 'p-buttress': [0.62, 0.85, 0, 3.3, 0.5], 'p-vine': [1.55, 0.35, 0.3, 3, 0.4], 'p-pigeons': [0.9, 0.5, 2.4, 3.8, 1],
  'p-firewood': [1, 0.7, 0, 1, 0.2], 'p-jars': [0.9, 0.95, 0, 1.1, 0.16], 'p-baskets': [0.8, 0.95, 0, 0.5, 0.16], 'p-pots': [0.75, 0.8, 0, 0.6, 0.16], 'p-ladder': [0.3, 1.05, 0, 0, 0.2], 'p-pithoi': [1.2, 0.5, 0, 0.4, 0.14], 'p-sacks': [0.8, 0.85, 0, 0.7, 0.14],
}
const FRONT = [['p-stoop', 30], ['p-pots', 14], ['p-vine', 10], ['p-handcart', 9], ['p-firewood', 8], ['p-bricks', 7], ['p-works', 7], ['p-jars', 6], ['p-baskets', 5], ['p-scaffold', 4]]
const YARD = [['p-leanto', 18], ['p-firewood', 12], ['p-vine', 17], ['p-buttress', 11], ['p-jars', 6], ['p-stoop', 7], ['p-handcart', 6], ['p-bricks', 6], ['p-ladder', 2], ['p-works', 5], ['p-pithoi', 3], ['p-pots', 3], ['p-scaffold', 4]]
const SHOP = [['p-handcart', 20], ['p-sacks', 20], ['p-baskets', 20], ['p-jars', 15], ['p-stoop', 25]]

/** open: name of a prototype → openings of each storey, as house.js has made them. Returns what it has put where. */
export function lived(d, open, { quays = [], seed = 1 } = {}) {
  const { b, region, height } = d, rnd = random(seed * 7919 + 13), count = {}
  const trees = new Hash(4), hung = new Hash(8)
  for (const t of d.trees) trees.add(t.x, t.z, t)
  for (const i of b.items) if (i.name === 'p-washing' || i.name === 'p-rugs') hung.add(i.x, i.z, i)
  const shore = (x, z) => quays.some((q) => q.some((p, i) => i && segment(x, z, q[i - 1], p) < 130))
  const pick = (list) => { let r = rnd() * list.reduce((s, q) => s + q[1], 0); for (const [n, w] of list) if ((r -= w) < 0) return n; return list[0][0] }
  // The free walls of a house: a point along them, the way out, their length, and how their openings are counted
  const walls = (h) => {
    const w = h.p.w * h.sx, D = h.p.d, at = (u, v) => [h.x + h.rx * u + h.fx * v, h.z + h.rz * u + h.fz * v]
    return [
      { key: 'front', L: w, k: h.sx, yaw: h.yaw, p: (s) => at(-w / 2 + s, 0) },
      { key: 'right', L: D, k: 1, yaw: h.yaw + PI / 2, p: (s) => at(w / 2, -s) },
      { key: 'back', L: w, k: h.sx, yaw: h.yaw + PI, p: (s) => at(w / 2 - s, -D) },
      { key: 'left', L: D, k: 1, yaw: h.yaw - PI / 2, p: (s) => at(-w / 2, -D + s) },
    ]
  }
  const put = (h, W, name, s, way) => {
    const [a, deep, y0, y1, slope] = SIZE[name], storeys = open.get(h.p.name)
    if (s - a < 0.2 || s + a > W.L - 0.2) return false
    if (y1) for (const f of storeys) for (const o of f[W.key]) if (!o.none && abs(o.x * W.k - s) < (o.w * W.k) / 2 + a - 0.1 && o.y < y1 && o.y + o.h > y0) return false
    const [x, z] = W.p(s), nx = sin(W.yaw), nz = Math.cos(W.yaw), at = (u, v) => [x + nz * u + nx * v, z - nx * u + nz * v]
    // Free way beyond it, measured against the houses themselves and the raster of everything else
    for (const u of [-a, 0, a]) for (let v = 0.25; v < deep + way; v += 0.45) { const q = at(u, v); if (region.bits(...q) & STOP || d.solid(...q, 0.05, h)) return false }
    if (d.solid(...at(0, 0.12), 0, h)) return false
    for (const t of trees.near(x, z, a + 1.5)) { const X = t.x - x, Z = t.z - z; if (abs(X * nz - Z * nx) < a + 0.5 && X * nx + Z * nz < deep + 0.6) return false }
    const l = height(...at(-a, deep / 2)), r = height(...at(a, deep / 2)), m = height(...at(0, deep / 2)), tilt = (r - l) / (2 * a)
    if (abs(tilt) > slope || abs(m - (l + r) / 2) > 0.12 || m > h.y + 0.9) return false
    const flat = /stoop|bricks|works|firewood|jars|baskets|pots|pithoi|sacks/.test(name), y = name === 'p-pigeons' ? h.y + 2.95 : flat ? m : min(l, r, m) + 0.02
    const c = at(0, deep / 2)
    if (name === 'p-pigeons') b.put(name, ...at(0, 0.01), W.yaw, { y })
    else {
      const it = d.prop(name, ...c, W.yaw, a * 0.95, { y, tilt: flat ? tilt : 0, s: /leanto|buttress|scaffold|vine/.test(name) ? 0.94 + rnd() * 0.12 : 0.92 + rnd() * 0.16 })
      if (!it) return false
      // The place is counted from the middle, the model from the wall
      ;[it.x, it.z] = at(0, 0.03)
    }
    count[name] = (count[name] ?? 0) + 1
    return true
  }
  for (const h of b.houses) {
    const k = h.p.kind
    if (!open.has(h.p.name) || h.mix === 'open' || /church|bath|shed|oikos|court/.test(k) || h.p.boxes.length > 1 || h.p.boxes[0].yaw) continue
    const all = walls(h), l = h.lane, shop = /shop|bakery|warehouse/.test(k), poor = hash2(floor(h.x), floor(h.z), 21)
    if (l && !l.porticoed) for (let t = 0; t < (shop ? 2 : 1); t++) if (rnd() < (shop ? 0.4 : 0.36)) {
      let name = pick(shop ? SHOP : FRONT)
      if (!shop && rnd() < 0.3 && shore(h.x, h.z)) name = 'p-drying'
      if ((name === 'p-handcart' && l.w < 4) || (name === 'p-scaffold' && l.w < 4.6) || (name === 'p-works' && l.w < 3.6)) name = 'p-stoop'
      for (let i = 0; i < 4; i++) if (put(h, all[0], name, rnd() * all[0].L, 1.9)) break
    }
    // Sides and back, most of them on yards
    for (const W of all.slice(1)) for (let t = 0; t < (W.L > 8 ? 2 : 1); t++) if (rnd() < 0.31 + poor * 0.2) {
      let name = pick(YARD)
      if (name === 'p-buttress' && h.p.eave < 3.5) name = 'p-firewood'
      if (rnd() < 0.12 && shore(h.x, h.z)) name = 'p-drying'
      for (let i = 0; i < 4; i++) if (put(h, W, name, rnd() * W.L, 1.7)) break
    }
    if (h.p.storeys > 1 && rnd() < 0.1) put(h, all[1 + floor(rnd() * 3)], 'p-pigeons', all[1].L * (0.25 + rnd() * 0.5), 1.2)
    // More washing across narrow lanes, and bedding over the sills
    if (l && !l.porticoed && h.p.storeys > 1 && l.w < 4.6 && rnd() < 0.09) {
      const u = (rnd() - 0.5) * (all[0].L - 2), X = h.x + h.rx * u, Z = h.z + h.rz * u
      let s = 0.5
      while (s < 5.4 && !d.solid(X + h.fx * s, Z + h.fz * s, 0, h)) s += 0.1
      const o = [...b.hash.near(X + h.fx * (s + 1), Z + h.fz * (s + 1), 8)].find((o) => o !== h && o.p.storeys > 1 && d.solid.call({ b: { hash: { near: () => [o] } } }, X + h.fx * (s + 0.2), Z + h.fz * (s + 0.2), 0.05))
      if (s < 5.3 && o && ![...hung.near(X, Z, 7)].some((q) => hypot(q.x - X, q.z - Z) < 6.5)) {
        const it = b.put('p-washing', X + (h.fx * s) / 2, Z + (h.fz * s) / 2, h.yaw + PI / 2, { y: max(h.y, o.y) + 4.1 + rnd() * 0.5, sx: (s + 0.1) / 4 })
        hung.add(it.x, it.z, it), (count['p-washing'] = (count['p-washing'] ?? 0) + 1)
      }
    }
  }
  return Object.entries(count).sort((p, q) => q[1] - p[1]).map(([n, c]) => n.slice(2) + ' ' + c).join(', ')
}
