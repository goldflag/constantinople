// People and animals that stay where they are: sellers and their customers, talkers, those who sit, guards, beggars, the devout, children at play, tethered and
// roaming animals. Every place is tested against the colliders and becomes an obstacle for the routes. Output: [{ kind, x, y, z, yaw, h, group }].
import * as THREE from 'three'
import { random, stand } from '../../src/world/crowd-kinds.js'
import { openGround, perched, viewpoints } from './world.mjs'
const { hypot, cos, sin, atan2, PI, abs, min, max, floor, ceil } = Math

export const world = (o, u, v) => { const c = cos(o.yaw), s = sin(o.yaw); return [o.x + u * c + v * s, o.z - u * s + v * c] }
export const facing = (dx, dz) => atan2(dx, -dz)
/** Direction of the local +z axis of an object, as the yaw of a figure that looks the same way. */
const front = (o) => facing(sin(o.yaw), cos(o.yaw))
export const inside = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c } return c }

export function places(city, nav, surface, { lanes, churches, dense, wharf }) {
  const rnd = random(11), out = [], P = (n) => city.places.get(n) ?? [], skipped = {}
  let group = 0
  // Where the visitor is shown something nobody stands in his way
  const stops = city.drawn.flatMap(({ file, world: m }) => (file.head.stops ?? []).map((q) => new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(m)).map((v, i) => { const q = file.head.stops[i], e = new THREE.Vector3(sin(q.yaw), 0, -cos(q.yaw)).transformDirection(m); return [v.x, v.z, e.x, e.z] }))
  // … nor close before him in the middle of the picture
  const shown = (x, z) => stops.some((s) => { const a = x - s[0], b = z - s[1], d = hypot(a, b); return d < 1.5 || (d < 6 && (a * s[2] + b * s[3]) / d > 0.93) })
  /** Animals that rest lie along a wall or look away from it: nose and tail at least 25 cm clear. Returns the heading, or null. */
  const LONG = { cat: 0.36, dog: 0.62, camel: 1.55 }
  const free = (kind, x, z, y, yaw) => {
    const l = LONG[kind] + 0.25, clear = (w) => [1, 0.55, -0.55, -1].every((k) => { const f = nav.stand(x + sin(w) * l * k, z - cos(w) * l * k, y, 0.05); return abs(f - y) < 0.25 })
    for (let i = 0; i < 12; i++) { const w = yaw + (i % 2 ? 1 : -1) * ceil(i / 2) * (PI / 6); if (clear(w)) return w }
    return null
  }
  /** Puts somebody down if there is room. seat: height of the seat, no test of the ground there. room: metres kept free of others. */
  const put = (kind, x, z, y, yaw, { seat = 0, room = 0.5, g = 0, gap = 0.12, solid = 0.3, inShop = false } = {}) => {
    let f = y
    if (shown(x, z) || nav.water.wet(x, z, y)) return null
    if (!seat) {
      f = nav.stand(x, z, y, gap)
      if (!(f === f) || abs(f - y) > 0.5) return (skipped[kind] = (skipped[kind] ?? 0) + 1), null
      if (!/^(cat|hen|goose|goat)$/.test(kind) && perched(city.physics, x, f, z)) return (skipped[kind] = (skipped[kind] ?? 0) + 1), null
      f = surface(x, z, f)
      if (kind in LONG) { yaw = free(kind, x, z, y, yaw); if (yaw === null) return (skipped[kind] = (skipped[kind] ?? 0) + 1), null }
    }
    for (const o of near(x, z)) if (abs(o.y - f) < 1.5 && hypot(o.x - x, o.z - z) < room) return null
    const o = { kind: stand(kind), name: kind, x, y: f, z, yaw, h: seat, group: g }
    out.push(o)
    const k = floor(x / 4) * 65536 + floor(z / 4)
    grid.has(k) ? grid.get(k).push(o) : grid.set(k, [o])
    if (solid) later.push({ x, z, y: f, r: solid })
    return o
  }
  const grid = new Map(), later = [], near = (x, z) => { const r = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) r.push(...(grid.get((floor(x / 4) + i) * 65536 + floor(z / 4) + j) ?? [])); return r }
  const settle = () => { for (const o of later.splice(0)) nav.block(o) }
  /** 2–4 people in a ring who talk. */
  const talkers = (x, z, y, kinds = ['talk'], n = 2 + floor(rnd() ** 1.6 * 3)) => {
    const a = rnd() * 6.283, r = n === 2 ? 0.45 : 0.42 + n * 0.09, g = ++group, spots = []
    if (!(nav.stand(x, z, y, 0.2) === nav.stand(x, z, y, 0.2))) return 0
    for (let i = 0; i < n; i++) { const b = a + (i / n) * 6.283 + rnd.range(-0.25, 0.25), X = x + cos(b) * r, Z = z + sin(b) * r, f = nav.stand(X, Z, y, 0.15); if (!(f === f)) return 0; spots.push([X, Z, facing(x - X, z - Z) + rnd.range(-0.2, 0.2)]) }
    const k = rnd.pick(kinds)
    let c = 0
    for (const [X, Z, w] of spots) if (put(k, X, Z, y, w, { g, room: 0.62 })) c++
    return c
  }

  // ---------------------------------------------------------------- selling
  const counter = (o, { zs, zc, xs = 0.7, busy = 1, table = 1.1 }) => {
    const g = ++group, f = front(o), [sx, sz] = world(o, rnd.range(-xs, xs) * 0.5, zs)
    if (!put('seller', sx, sz, o.y, f + rnd.range(-0.2, 0.2), { g, gap: 0.02, inShop: true })) return
    const n = rnd() < 0.55 * busy ? 1 + floor(rnd() * 2.4 * busy) : 0
    for (let i = 0; i < n; i++) { const [x, z] = world(o, rnd.range(-table, table), zc + rnd.range(0, 0.35) + (i > 1 ? 0.5 : 0)), [tx, tz] = world(o, 0, zs); put('customer', x, z, o.y, facing(tx - x, tz - z) + rnd.range(-0.3, 0.3), { g, room: 0.6 }) }
  }
  for (const n of ['p-stall-a', 'p-stall-b', 'p-stall-c', 's-stall-a', 's-stall-b', 's-stall-c', 'g-stall-a', 'g-stall-c']) for (const o of P(n)) counter(o, { zs: -0.32, zc: 1.45, busy: n[0] === 'p' ? 0.8 : 1.2 })
  for (const n of ['stall-0', 'stall-1', 'stall-2']) for (const o of P(n)) counter(o, { zs: -0.72, zc: 1.75, busy: 1.2 })
  for (const o of P('p-mat')) { const g = ++group, [x, z] = world(o, 0, -1.15); if (put('mat', x, z, o.y, front(o), { g, gap: 0 }) && rnd() < 0.5) { const [a, b] = world(o, rnd.range(-0.5, 0.5), 1.4); put('customer', a, b, o.y, facing(x - a, z - b), { g }) } }
  // Shops of the porticoes: bay frame of monuments/forums/portico.js. How busy they are falls off with the distance from the centre.
  const busy = (x, z) => { const d = hypot(x + 700, z); return d < 800 ? 1 : d < 1400 ? 0.75 : d < 2000 ? 0.5 : 0.3 }
  for (const n of ['pottery', 'cloth', 'bread', 'wine', 'grocer', 'metal']) for (const o of P('shop-' + n)) {
    const b = busy(o.x, o.z), g = ++group, L = 3.7 * o.sx
    if (rnd() > 0.06 + b * 0.58) continue
    const [sx, sz] = world(o, L / 2 - 0.45 + rnd.range(-0.4, 0.4), -5.72), s = put('seller', sx, sz, o.y, front(o) + rnd.range(-0.3, 0.3), { g, gap: 0, room: 0.4, solid: 0 })
    const k = rnd() < 0.5 * b ? 1 + floor(rnd() * 2.2) : 0
    for (let i = 0; i < k; i++) { const u = L / 2 + rnd.range(-1.1, 1.1), [x, z] = world(o, u, rnd.range(-3.55, -3.3)), [tx, tz] = s ? [s.x, s.z] : world(o, L / 2, -5.5); put('customer', x, z, o.y, facing(tx - x, tz - z), { g, room: 0.6 }) }
    if (rnd() < 0.05) { const [x, z] = world(o, 0.35, -3.5); put('sweeper', x, z, o.y, rnd() * 6.28, { room: 0.9, solid: 0.5 }) }
  }
  settle()

  // ---------------------------------------------------------------- sitting
  for (const [n, share, v, h] of [['p-bench', 0.12, 0.26, 0.47], ['g-bench', 0.8, 0.26, 0.47], ['s-bench', 1, 0.26, 0.47], ['sc-bench', 0.3, 0, 0.45], ['bench', 0.6, 0, 0.48]]) for (const o of P(n)) {
    if (n === 'bench' && o.model !== 'mese') continue
    if (n === 'p-bench' && rnd() > share * (0.4 + dense(o.x, o.z))) continue
    if (n !== 'p-bench' && rnd() > share) continue
    const two = rnd() < 0.45, g = two ? ++group : 0, y = o.y
    for (const u of two ? [-0.42, 0.42] : [rnd.range(-0.4, 0.4)]) {
      const [x, z] = world(o, u, v), [fx, fz] = world(o, u, v + 0.75), f = nav.physics.floor(fx, fz, y + 0.45)
      if (abs(f - y) > 0.25) continue
      put('bench', x, z, y, front(o) + rnd.range(-0.12, 0.12), { seat: h, g, room: 0.6, solid: 0 })
    }
  }

  // ---------------------------------------------------------------- water
  for (const n of ['p-well', 'p-fountain', 'sc-well', 'st-fountain', 'wellhead']) for (const o of P(n)) {
    if (rnd() > (n === 'p-well' ? 0.3 + dense(o.x, o.z) * 0.45 : 0.85)) continue
    const a = rnd() * 6.283, g = ++group
    let w = null
    for (let k = 0; k < 8 && !w; k++) for (const r of n === 'st-fountain' ? [2.65, 2.85, 3.1] : [0.95, 1.15, 1.4]) { const x = o.x + cos(a + k * 0.8) * r, z = o.z + sin(a + k * 0.8) * r; if ((w = put(n === 'sc-well' ? 'monk' : 'water', x, z, o.y, facing(o.x - x, o.z - z), { g, gap: 0.05 }))) break }
    if (!w) continue
    for (let k = floor(rnd() * 3); k > 0; k--) { const b = rnd() * 6.283, x = w.x + cos(b) * 1.2, z = w.z + sin(b) * 1.2; put(n === 'sc-well' ? 'monk' : 'fetcher', x, z, o.y, facing(w.x - x, w.z - z) + rnd.range(-0.4, 0.4), { g, room: 0.7 }) }
  }

  // ---------------------------------------------------------------- pens: closed to everybody who comes later
  const S = (id) => city.sites.find((s) => s.id === id), at = (id, u, v) => world(S(id), u, v)
  const pen = (site, u, v, half, kind, n) => {
    const s = S(site), g = ++group, [px, pz] = world(s, u, v)
    for (let i = 0, t = 0; i < n && t < n * 14; t++) { const [x, z] = world(s, u + rnd.range(-half, half), v + rnd.range(-half, half)); if (put(kind, x, z, s.y + 0.1, rnd() * 6.283, { g, room: kind === 'ox' ? 1.7 : kind === 'pig' ? 1 : 0.9, solid: 0, gap: 0.2 })) i++ }
    later.push({ x: px, z: pz, y: s.y + 0.1, r: half * 1.25 + 0.4 })
  }
  pen('forum-bovis', -20, -8, 1.7, 'goat', 6), pen('forum-bovis', -20, -18, 1.5, 'ox', 2), pen('forum-bovis', 19, 14, 1.7, 'pig', 5)
  pen('strategion', 4.6, 21.8, 1.6, 'goat', 6), pen('strategion', -20.2, 13.2, 1.6, 'ox', 2)
  settle()

  // ---------------------------------------------------------------- squares, forums, lanes: talk, idle, play
  const areas = city.geo.forums.map((f) => ({ id: f.id, poly: f.poly, y: (city.sites.find((s) => s.id === f.id) ?? {}).y }))
  const share = { strategion: 14, augustaion: 11, 'forum-constantine': 17, 'forum-theodosius': 18, philadelphion: 8, 'forum-bovis': 13, 'forum-arcadius': 7 }
  const GATHER = [
    [['nymphaeum', 'fountain', 'st-fountain', 'daniel-basin'], 1, 6, 11, ['water', 'fetcher', 'fetcher', 'talk', 'ground', 'idle']],
    [['column', 'column-body', 'horseman', 'st-obelisk', 'cross-col', 'ox', 'aug-emperor', 'st-emperor'], 1, 4, 9, ['visitor', 'visitor', 'talk', 'talk', 'ground', 'idle']],
    [['helios', 'athena', 'lion', 'tetrarchs', 'lady', 'cuirass', 'nude', 'toga', 'aug-senator', 'aug-lady', 'aug-helena', 'aug-god', 'st-magistrate', 'st-horsebase', 'chapel'], 0.4, 1, 4, ['visitor', 'talk', 'idle', 'ground', 'visitor']],
    [['stall-0', 'stall-1', 'stall-2', 's-stall-a', 's-stall-b', 's-stall-c', 's-sacks', 's-barrels'], 0.75, 2, 5, ['customer', 'talk', 'customer', 'idle']],
  ]
  for (const f of areas) {
    const xs = f.poly.map((p) => p[0]), zs = f.poly.map((p) => p[1]), pick = () => { for (;;) { const x = rnd.range(min(...xs), max(...xs)), z = rnd.range(min(...zs), max(...zs)); if (inside(x, z, f.poly)) return [x, z] } }
    // People gather round something: fountains, columns, statues, stalls
    for (const [names, chance, lo, hi, kinds] of GATHER) for (const name of names) for (const o of kinds[0] === 'water' ? nav.water.list.filter((w) => w.name.endsWith(' ' + name)) : P(name)) {
      if (!inside(o.x, o.z, f.poly) || rnd() > chance) continue
      const g = ++group, y = city.physics.floor(o.x, o.z, f.y + 0.3), a = rnd() * 6.283, spread = rnd.range(1.6, 4.2)
      for (let i = 0, t = 0, n = lo + floor(rnd() * (hi - lo + 1)); i < n && t < n * 5; t++) {
        // From the middle outwards to the first place with room
        const b = a + rnd.range(-spread, spread), kind = rnd.pick(kinds)
        for (let r = 0.7; r < 9; r += 0.3) {
          const x = o.x + cos(b) * r, z = o.z + sin(b) * r, h = nav.stand(x, z, f.y + 0.2, 0.15)
          if (!(h === h) || abs(h - f.y) > 0.8) continue
          const R = r + (kind === 'water' ? 0.05 : rnd.range(0.1, 1.5)), X = o.x + cos(b) * R, Z = o.z + sin(b) * R
          const k = kind === 'talk' ? talkers(X, Z, h) : put(kind, X, Z, h, kind === 'visitor' || kind === 'water' || kind === 'customer' ? facing(o.x - X, o.z - Z) + rnd.range(-0.35, 0.35) : facing(X - o.x, Z - o.z) + rnd.range(-0.8, 0.8), { g, room: 0.75 })
          if (k) i += k === true || typeof k === 'object' ? 1 : k
          break
        }
      }
      void y
    }
    let n = 0
    share[f.id] *= 0.55
    for (let t = 0; t < 400 && n < share[f.id]; t++) { const [x, z] = pick(), y = city.physics.floor(x, z, f.y + 1.2); if (abs(y - f.y) < 0.8 && talkers(x, z, y)) n++ }
    for (let t = 0, k = 0; t < 200 && k < share[f.id] * 0.7; t++) { const [x, z] = pick(), y = city.physics.floor(x, z, f.y + 1.2); if (abs(y - f.y) < 0.8 && put(rnd.pick(['idle', 'idle', 'visitor', 'ground']), x, z, y, rnd() * 6.283, { room: 1.2 })) k++ }
    if (/bovis|strategion/.test(f.id)) for (let t = 0, k = 0; t < 60 && k < 3; t++) { const [x, z] = pick(), y = city.physics.floor(x, z, f.y + 1.2); if (abs(y - f.y) < 0.8 && put('dog', x, z, y, rnd() * 6.283, { room: 1.5, solid: 0.45 })) k++ }
  }
  settle()
  for (const [x, z, r] of city.layout.squares) {
    const n = 1 + floor(rnd() * 3 * (0.4 + dense(x, z)))
    for (let k = 0, t = 0; k < n && t < 12; t++) { const a = rnd() * 6.283, d = r * (0.35 + rnd() * 0.5), X = x + cos(a) * d, Z = z + sin(a) * d; if (talkers(X, Z, city.height(X, Z))) k++ }
    if (rnd() < 0.6) play(x + rnd.range(-r, r) * 0.4, z + rnd.range(-r, r) * 0.4)
  }
  function play(x, z) {
    const g = ++group, n = 2 + floor(rnd() * 3), a = rnd() * 6.283, y = city.height(x, z)
    for (let i = 0; i < n; i++) { const b = a + (i / n) * 6.283, r = rnd.range(0.7, 1.1), X = x + cos(b) * r, Z = z + sin(b) * r; put('play', X, Z, y, facing(x - X, z - Z), { g, room: 0.7, solid: 0.45 }) }
  }
  for (const l of lanes) {
    if (l.w < 3) continue
    for (let i = 3; i < l.pts.length - 3; i += 2) {
      const [x, z] = l.pts[i], d = dense(x, z), a = l.pts[i - 1], b = l.pts[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, s = rnd() < 0.5 ? -1 : 1, m = l.w > 20 ? 5.5 : l.w / 2, r = rnd()
      const at = (o) => [x + nx * s * o, z + nz * s * o], y = city.height(x, z)
      // Wide enough that others still pass
      if (r < 0.014 * d * (l.w > 7 ? 1.7 : 1) && l.w >= 3.6) talkers(...at(m - 1.15), y)
      else if (r < 0.02 * d) { const [X, Z] = at(m - 0.55); put(rnd.pick(['idle', 'ground', 'idle', 'sweeper']), X, Z, y, facing(-nx * s, -nz * s) + rnd.range(-0.5, 0.5), { room: 1 }) }
      else if (r < 0.026 * d && l.w < 9 && l.w >= 3.4) play(...at(m - 1.3))
      else if (r < 0.036 * d) { const [X, Z] = at(m - 0.7); put('dog', X, Z, y, rnd() * 6.283, { room: 1.5, solid: 0.4, gap: 0.4 }) }
      else if (r < 0.047 * d) { const [X, Z] = at(m - 0.55); put('cat', X, Z, y, rnd() * 6.283, { room: 1, solid: 0.25, gap: 0.35 }) }
      else if (r < 0.056 * d && l.w < 12) hens(...at(m - 0.9), y, 3 + floor(rnd() * 4))
      else if (r < 0.0585 * d && l.w >= 5 && l.w < 12) { const [X, Z] = at(m - 0.85); put('donkey', X, Z, y, facing((b[0] - a[0]) * s, (b[1] - a[1]) * s), { room: 2, solid: 0.85, gap: 0.5 }) }
    }
  }
  function hens(x, z, y, n) { const g = ++group; for (let i = 0, k = 0; i < n * 3 && k < n; i++) { const a = rnd() * 6.283, r = sqrt01(rnd) * 1.5; if (put('hen', x + cos(a) * r, z + sin(a) * r, y, rnd() * 6.283, { g, room: 0.35, solid: 0.12, gap: 0.05 })) k++ } }
  const coops = P('p-coop'), lanesNear = new Set()
  for (const l of lanes) for (const [x, z] of l.pts) lanesNear.add(floor(x / 14) * 65536 + floor(z / 14))
  let k = 0
  for (const o of coops) { if (!lanesNear.has(floor(o.x / 14) * 65536 + floor(o.z / 14)) || k > 190 || rnd() > 0.4) continue; const n = out.length; hens(...world(o, 0, 1.4), o.y, 3 + floor(rnd() * 4)); if (out.length > n) k++ }
  settle()

  // ---------------------------------------------------------------- churches and monasteries
  for (const [id, c] of Object.entries(churches)) {
    const Q = c.points, n = Q.length, last = Q[n - 1], door = Q[max(1, n - 2)], g = ++group
    // Beggars beside the gate towards the street
    const gate = Q[1] ?? Q[0], a = Q[0], L = hypot(gate[0] - a[0], gate[1] - a[1]) || 1, nx = -(gate[1] - a[1]) / L, nz = (gate[0] - a[0]) / L
    for (const s of [-1, 1]) if (rnd() < 0.55) for (const e of [1.5, 1.9, 2.3]) { const x = gate[0] - ((gate[0] - a[0]) / L) * 1.1 + nx * s * e, z = gate[1] - ((gate[1] - a[1]) / L) * 1.1 + nz * s * e; if (put('beggar', x, z, city.height(x, z) + 0.2, facing(a[0] - gate[0], a[1] - gate[1]), {})) break }
    // The devout, facing the altar
    const dx = last[0] - door[0], dz = last[1] - door[1], l = hypot(dx, dz) || 1
    for (let i = 0, m = 1 + floor(rnd() * 3); i < m; i++) { const u = rnd.range(-1.6, 1.6), v = rnd.range(-2.5, 0.5), x = last[0] + (dx / l) * v - (dz / l) * u, z = last[1] + (dz / l) * v + (dx / l) * u; put(rnd() < 0.15 ? 'priest' : 'devout', x, z, c.y, facing(dx, dz) + rnd.range(-0.15, 0.15), { room: 0.9, g }) }
  }
  for (const n of ['p-semantron', 'sc-semantron']) for (const o of P(n)) {
    const m = 1 + floor(rnd() * 3)
    for (let i = 0, t = 0; i < m && t < 14; t++) { const a = rnd() * 6.283, r = 1.5 + rnd() * 6, x = o.x + cos(a) * r, z = o.z + sin(a) * r; if (rnd() < 0.4 ? talkers(x, z, o.y, ['monk'], 2) : put(rnd() < 0.2 ? 'reader' : 'monk', x, z, o.y, rnd() * 6.283, { room: 1 })) i++ }
  }
  // Large churches: [site, x, z, half length and width of the area in its own frame, how many, kinds]
  const crowd = (x, z, y, r, n, kinds, look) => { for (let i = 0, t = 0; i < n && t < n * 12; t++) { const a = rnd() * 6.283, d = r * sqrt01(rnd), X = x + cos(a) * d, Z = z + sin(a) * d, k = rnd.pick(kinds); if (k === 'talk' || k === 'monks' ? talkers(X, Z, y, [k === 'talk' ? 'talk' : 'monk']) : put(k, X, Z, y, look ? facing(look[0] - X, look[1] - Z) + rnd.range(-0.3, 0.3) : rnd() * 6.283, { room: 1.1 })) i++ } }
  const V = 'visitor', D = 'devout', T = 'talk', M = 'monk'
  // Hagia Sophia
  crowd(-68, -41, 33, 15, 10, [T, T, V, V, M, 'beggar'], null)
  crowd(-32, -32, 33, 9, 5, [V, D, M, T], [-20, -14])
  crowd(-3, -4, 33, 12, 13, [D, D, V, V, M, D, 'priest'], [22, 20])
  crowd(10, -22, 33, 9, 5, [D, V, D], [25, 0]), crowd(-17, 18, 33, 9, 4, [D, V, D], [4, 40])
  crowd(-61, -12, 33, 5, 3, ['beggar', 'beggar', T], null)
  for (const [x, z, y, r, n, kinds, look] of [
    [65, -157, 31.4, 7, 4, [D, V], [82, -141]], [33, -181, 31.4, 7, 4, [T, M, V], null], [-153, -148, 24.2, 5, 3, [D], [-143, -142]],
    [-2559, -1255, 60.9, 12, 8, [D, V, D, M], [-2540, -1225]], [-2591, -1297, 60.9, 8, 4, [T, 'beggar', V], null], [-663, 643.6, 5.5, 5, 3, [D, M], [-650, 650]], [-693, 633, 5.5, 6, 3, [M, T, 'beggar'], null],
    [-4338, 1378, 20.3, 7, 5, [M, M, D], [-4320, 1386]], [-4369, 1374, 20.3, 9, 6, [M, 'monks', 'reader'], null], [-2277, -616, 37.7, 6, 3, [D, V], [-2262, -610]], [-2311, -625, 33.5, 9, 3, [T, V], null],
    [-3697, -124, 53.1, 6, 3, [T, 'beggar', M], null], [-3679, -119, 53.1, 6, 3, [D, D], [-3660, -112]], [-3178, -3325, 6, 7, 5, [D, D, 'nun'], [-3160, -3322]], [-3200, -3326, 6, 8, 4, [T, 'beggar', V], null],
    [-3045, -730, 17.4, 4, 2, ['nun'], [-3035, -727]], [-3059, -731, 17.4, 6, 3, ['nun'], null], [-3447, -2515, 59.5, 4, 2, [M, D], [-3438, -2511]], [-28, 466, 17, 6, 3, [D, 'priest'], [-15, 472]], [-57, 452, 17, 7, 3, ['official', T], null],
    [-2050, 6, 30, 3.5, 2, ['nun', D], [-2040, 8]], [20, -83, 31.9, 9, 4, [T, 'priest', 'beggar', 'ground'], null], [-23, 50, 38.6, 6, 3, ['priest', 'reader', M], null],
    // palaces and public buildings
    [-346, 377, 30.7, 9, 3, ['official'], null], [-143, 200, 29.6, 10, 4, ['guard', 'official', 'official'], null], [-282, 361, 30.5, 10, 3, ['official', 'guard'], null], [-374, 402, 30.5, 8, 2, ['official'], null], [-183, 497, 16, 7, 3, ['official', 'guard'], null],
    [-280, 445, 26, 12, 3, ['official'], null], [35, 145, 29.4, 6, 3, ['official', 'guard'], null], [-3216, -3219, 24.2, 7, 3, ['guard', 'official'], null], [-3249, -3199, 24.2, 7, 3, ['guard', 'official', 'soldier'], null], [-317, 672, 9, 6, 2, ['guard', 'official'], null],
    [-158, 5, 31.8, 14, 7, [T, V, 'official', 'reader'], null], [-570, 5, 50.9, 6, 3, [T, 'soldier', 'official'], null], [-145, 125, 31.5, 8, 4, [V, T], null], [-323, 230, 31, 12, 4, [V, T, 'idle'], null], [-442, 368, 31, 14, 3, [V, 'idle'], null], [-270, 150, 31.3, 8, 5, [T, 'idle', V], null],
    [497, -295, 14, 8, 3, ['soldier', 'smith'], null], [-298, -1516, 2.8, 5, 2, ['soldier'], null], [-4846, 1738, 13.3, 6, 3, ['soldier', T], null], [-2636, -1172, 60, 10, 3, [T], null],
  ]) crowd(x, z, y, r, n, kinds, look)
  // The Chalke: guards on either side of the bronze gate
  let guards = 0
  const posts = [[-59, 93.5, 32.4, 0.545, -0.838, 2.4], [-66, 112, 32, 0.545, -0.838, 2.2], [-389, 21, 43.2, 0, 1, 3]]
  for (const [x, z, y, fx, fz, w] of posts) guard2(x, z, y, fx, fz, w, 'guard')
  for (const g of city.geo.walls.land.gates) { if (g.kind === 'postern') continue; const dx = sin(g.yaw), dz = cos(g.yaw); guard2(g.x - dx * 9, g.z - dz * 9, city.physics.floor(g.x - dx * 9, g.z - dz * 9, city.height(g.x, g.z) + 1.5), -dx, -dz, 3, 'soldier') }
  // Soldiers off duty and people who wait at the gates
  for (const g of city.geo.walls.land.gates) if (g.kind === 'main') { const x = g.x - sin(g.yaw) * 17, z = g.z - cos(g.yaw) * 17; crowd(x, z, city.physics.floor(x, z, city.height(g.x, g.z) + 1.5), 8, 5, ['soldier', T, 'donkey', 'idle', 'soldier'], null) }
  function guard2(x, z, y, fx, fz, w, kind) {
    for (const s of [-1, 1]) search: for (const e of [w, w + 0.5, w - 0.5, w + 1, w + 1.6]) for (const d of [0, 1, -1, 2]) if (put(kind, x - fz * s * e + fx * d, z + fx * s * e + fz * d, y, facing(fx, fz), { room: 1 })) { guards++; break search }
  }
  settle()

  // ---------------------------------------------------------------- the shore: crews, porters at rest, cats at the nets
  for (const [n, kinds, share] of [['g-crane', ['sailor', 'idle'], 0.8], ['g-steelyard', ['official', 'talk'], 0.9], ['g-nets', ['cat', 'sailor'], 0.9], ['g-bales', ['ground', 'sailor'], 0.4], ['g-sacks', ['ground', 'idle'], 0.35], ['g-jars', ['sailor', 'idle'], 0.25], ['g-crates', ['cat', 'ground'], 0.25], ['g-boat', ['smith', 'smith'], 1], ['p-timber', ['smith'], 0.5], ['boards', ['smith'], 0.6], ['jetty', ['sailor'], 0.5], ['p-nets', ['cat', 'sailor'], 1]]) for (const o of P(n)) {
    if (rnd() > share) continue
    const kind = rnd.pick(kinds), a = rnd() * 6.283
    for (let t = 0; t < 10; t++) { const r = (kind === 'smith' ? 0.6 : 1.1) + t * 0.18, x = o.x + cos(a + t * 1.9) * r, z = o.z + sin(a + t * 1.9) * r; if (kind === 'talk' ? talkers(x, z, o.y) : put(kind, x, z, o.y, facing(o.x - x, o.z - z), { room: 0.9 })) break }
  }
  if (wharf) for (let q = wharf.s[0] + 12; q < 3985; q += 9) if (rnd() < 0.55) { const [x, z] = wharf.at(q, rnd() < 0.5 ? 17 + rnd() * 5 : 4 + rnd() * 5), y = wharf.Y(q); rnd() < 0.62 ? talkers(x, z, y, ['sailor', 'sailor', 'talk']) : put(rnd.pick(['sailor', 'idle', 'ground', 'dog', 'cat', 'cat']), x, z, y, rnd() * 6.283, { room: 1.1 }) }

  // ---------------------------------------------------------------- beasts at the markets and on farms
  for (const [id, n, kind, r] of [['strategion', 5, 'donkey', 22], ['forum-bovis', 6, 'donkey', 30], ['forum-bovis', 3, 'ox', 30], ['forum-bovis', 2, 'camel', 30], ['strategion', 3, 'goose', 20], ['forum-bovis', 5, 'goose', 28], ['forum-theodosius', 3, 'horse', 40], ['augustaion', 2, 'horse', 30], ['forum-constantine', 3, 'donkey', 45], ['forum-arcadius', 3, 'donkey', 30]]) {
    const s = S(id), big = { donkey: 0.85, ox: 1, camel: 1.1, horse: 0.95, goose: 0.2 }[kind]
    for (let i = 0, t = 0; i < n && t < 160; t++) { const a = rnd() * 6.283, d = r * (0.45 + 0.55 * rnd()), x = s.x + cos(a) * d, z = s.z + sin(a) * d; if (put(kind, x, z, s.y + 0.2, rnd() * 6.283, { room: big * 1.9, solid: big, gap: big * 0.7 })) i++ }
  }
  for (const [n, kinds, share, m] of [['farm-01', ['goat', 'hen', 'pig'], 0.12, 4], ['farm-02', ['hen', 'goat', 'goose'], 0.12, 4], ['farm-03', ['goat', 'donkey', 'hen'], 0.1, 3], ['barn-01', ['ox', 'donkey', 'goat'], 0.4, 2], ['p-hay', ['donkey', 'ox', 'goat'], 0.5, 2]]) for (const o of P(n)) {
    if (rnd() > share) continue
    const kind = rnd.pick(kinds), a = rnd() * 6.283, r0 = n === 'p-hay' ? 2.4 : 8, g = ++group, big = { donkey: 0.8, ox: 1 }[kind] ?? 0.3
    for (let i = 0, t = 0; i < m && t < 24; t++) { const b = a + rnd.range(-0.5, 0.5), r = r0 + rnd() * 5, x = o.x + cos(b) * r, z = o.z + sin(b) * r; if (put(kind, x, z, city.height(x, z), rnd() * 6.283, { g, room: big * 2 + 0.3, solid: big, gap: big * 0.6 })) i++ }
  }
  // Camels rest where the caravans arrive: outside the great gates and behind the wharf
  for (const g of city.geo.walls.land.gates) if (g.kind === 'main' && rnd() < 0.6) for (let i = 0, t = 0; i < 2 && t < 30; t++) { const d = rnd.range(98, 125), e = rnd.range(-22, 22), x = g.x + sin(g.yaw) * d + cos(g.yaw) * e, z = g.z + cos(g.yaw) * d - sin(g.yaw) * e; if (put('camel', x, z, city.height(x, z), rnd() * 6.283, { room: 2.4, solid: 1.1, gap: 0.7 })) i++ }
  if (wharf) for (let i = 0, t = 0; i < 4 && t < 80; t++) { const q = rnd.range(wharf.s[0] + 40, 3900), [x, z] = wharf.at(q, 17 + rnd() * 5); if (put('camel', x, z, wharf.Y(q), rnd() * 6.283, { room: 2.4, solid: 1.1, gap: 0.7 })) i++ }
  settle()

  // ---------------------------------------------------------------- the insides: people go to the things that are there
  const names = [...city.places.keys()], many = new Map(), full = (o, most) => (many.get(o.model) ?? 0) >= most, count = (o, k) => k && many.set(o.model, (many.get(o.model) ?? 0) + 1)
  /** In front of a thing, u metres to the side and v before it (or behind it, if the wall is in front), looking at it. */
  const before = (kind, o, u, v, away = false) => { for (const s of [1, -1]) { const [x, z] = world(o, u * s, v * s), y = city.physics.floor(x, z, o.y + 1); if (!(abs(y - o.y) < 1.2)) continue; const k = put(kind, x, z, y, facing(o.x - x, o.z - z) + (away ? PI : 0) + rnd.range(-0.12, 0.12), { room: 0.85, gap: 0.1 }); if (k) return k } return null }
  const each = (re, fn) => { for (const n of names) if (re.test(n)) for (const o of P(n)) fn(o) }
  const most = (o) => (o.model === 'small-churches' ? 90 : 9)
  // Icons and candles: prayer, and somebody who lights a candle or trims the wicks
  each(/^fit-icon/, (o) => { if (!full(o, most(o)) && rnd() < 0.42) count(o, before(rnd() < 0.85 ? 'devout' : 'monk', o, rnd.range(-0.35, 0.35), rnd.range(1, 1.5))) })
  each(/^(fit-great-candle|candlestick|q-stand)$/, (o) => { if (!full(o, most(o)) && rnd() < 0.3) count(o, before(rnd() < 0.5 ? 'monk' : 'devout', o, rnd.range(-0.2, 0.2), rnd.range(0.7, 0.9))) })
  // Clergy at the templon and the ambo, a few listeners before them
  const used = [], fresh = (o, r) => (used.some((q) => hypot(q.x - o.x, q.z - o.z) < r) ? false : (used.push(o), true))
  each(/^templon-post/, (o) => { if (fresh(o, 9) && rnd() < 0.55) before('priest', o, rnd.range(0.6, 1.4), 1.3, rnd() < 0.5) })
  each(/^(ambo-column|c-ambo)$/, (o) => {
    if (!fresh(o, 9)) return
    const a = rnd() * 6.283
    for (let i = 0, n = 0; i < 24 && n < 1; i++) { const b = a + i * 0.6, r = 1.7 + i * 0.07, x = o.x + cos(b) * r, z = o.z + sin(b) * r; if (put(rnd() < 0.5 ? 'priest' : 'reader', x, z, city.physics.floor(x, z, o.y + 0.6), facing(cos(b), sin(b)), { room: 1 })) n++ }
    for (let i = 0, n = 0; i < 16 && n < 3; i++) { const b = a + rnd.range(-0.9, 0.9), r = rnd.range(3, 4.6), x = o.x + cos(b) * r, z = o.z + sin(b) * r; if (put(rnd() < 0.7 ? 'devout' : 'visitor', x, z, city.physics.floor(x, z, o.y + 0.6), facing(-cos(b), -sin(b)), { room: 1 })) n++ }
  })
  // Thrones: a guard on either side, officials who wait
  each(/^(court-throne|fit-throne)/, (o) => {
    if (!fresh(o, 9)) return
    for (const s of [-1, 1]) for (const v of [0.9, 1.6, 2.3]) { const [x, z] = world(o, s * 2.1, v), y = city.physics.floor(x, z, o.y + 0.6); if (abs(y - o.y) < 1.3 && put('guard', x, z, y, front(o), { room: 1 })) break }
    for (let i = 0, n = 0; i < 20 && n < (o.model === 'hippodrome' ? 0 : 3); i++) { const [x, z] = world(o, rnd.range(-3.5, 3.5), rnd.range(4, 8)), y = city.physics.floor(x, z, o.y + 0.6); if (abs(y - o.y) < 1.5 && put('official', x, z, y, facing(o.x - x, o.z - z) + rnd.range(-0.5, 0.5), { room: 1.1 })) n++ }
  })
  // Hagia Sophia: the doorkeepers at the doors from the narthex; the baths of Zeuxippos
  crowd(-41, -26, 33, 2.6, 2, ['priest', M], [-52, -32])
  for (const [x, z] of [[-118, 142.6], [-129.7, 134.9]]) crowd(x, z, city.physics.floor(x, z, 34), 6, 4, [T, 'idle', T, 'sweeper'], null)
  settle()

  // ---------------------------------------------------------------- open paved ground round the great buildings
  for (const { poly, area, share } of openGround(city)) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), n = (area * share) / 420
    for (let t = 0, k = 0; t < 900 && k < n; t++) {
      const x = rnd.range(min(...xs), max(...xs)), z = rnd.range(min(...zs), max(...zs))
      if (!inside(x, z, poly)) continue
      const y = city.physics.floor(x, z, city.height(x, z) + 0.8), r = rnd()
      if (!(abs(y - city.height(x, z)) < 0.8)) continue
      if (r < 0.52 ? talkers(x, z, y) : put(r < 0.68 ? V : r < 0.82 ? 'idle' : r < 0.9 ? 'ground' : r < 0.94 ? 'sweeper' : r < 0.97 ? 'dog' : 'donkey', x, z, y, rnd() * 6.283, { room: r > 0.97 ? 1.7 : 1.2, ...(r > 0.97 ? { solid: 0.85, gap: 0.6 } : {}) })) k++
      if (r > 0.86 && r < 0.9) play(x + 3, z + 2)
    }
  }
  settle()
  // Famous places that nothing above has filled: [model, viewpoint, reach, how many, kinds]
  const sights = viewpoints(city), G = 'guard', O = 'official', W = 'soldier'
  for (const [id, title, r, n, kinds] of [
    ['hagia-sophia', /^South gallery/, 9, 6, [V, V, D, O, T]], ['hagia-sophia', /^West gallery/, 9, 4, [T, V, G]], ['hagia-sophia', /^North gallery/, 9, 5, [V, D, T]], ['hagia-sophia', /^Marble door/, 6, 3, ['priest', V, M]],
    ['hagia-irene', /gallery/, 7, 3, [V, D, M]], ['holy-apostles', /gallery/, 7, 4, [V, D, M]], ['holy-apostles', /^Mausoleum of Con/, 7, 4, [D, V, 'priest']], ['sergius-bacchus', /gallery/, 6, 3, [M, V]], ['stoudios', /gallery/, 6, 2, [M]],
    ['hippodrome', /^Obelisk of Theo/, 15, 8, [V, T, V, 'idle', 'ground']], ['hippodrome', /^The Serpent/, 12, 6, [V, T, V, 'idle']], ['hippodrome', /Constantine VII/, 15, 7, [V, T, 'horse', 'idle', 'ground']], ['hippodrome', /sphendone/, 15, 5, [T, 'idle', 'horse', V]],
    ['hippodrome', /^In the seats/, 9, 6, ['idle', T, 'idle']], ['hippodrome', /^Under the seats/, 8, 4, ['idle', 'ground', 'sweeper', 'cat']],
    ['golden-gate', /^Golden Gate/, 14, 9, [W, T, 'idle', T, V, 'donkey']], ['golden-gate', /pylon/, 5, 2, [W]], ['land-walls', /^Gate of Rhegion/, 13, 6, [W, T, 'idle', 'donkey', 'ground']], ['land-walls', /^Fifth Military/, 12, 4, [W, W, T]],
    ['land-walls', /^Gate of (Charisius|Xylokerkos|Pege|St Romanus)/, 13, 5, [W, T, 'idle', 'donkey', 'ground']], ['land-walls', /^Walls of Blach/, 12, 3, [W, 'idle', 'goat']], ['land-walls', /^On the inner wall/, 14, 3, [W]],
    ['sea-walls', /Marmara/, 12, 4, ['sailor', 'idle', T]], ['sea-walls', /Eugenius/, 12, 6, [T, 'sailor', 'idle', 'ground']], ['sea-walls', /Hodegetria/, 12, 7, [V, D, 'beggar', T, 'sailor']], ['marble-tower', /./, 8, 2, [W, 'sailor']],
    ['column-goths', /./, 14, 6, [V, T, 'idle', 'goat']], ['column-marcian', /./, 11, 5, [T, V, 'idle']], ['constantinian-wall', /^Remains/, 12, 5, ['goat', 'goat', 'idle', T]], ['constantinian-wall', /^Old/, 12, 4, [T, 'idle', W]],
    ['boukoleon', /quay/, 12, 6, [G, 'sailor', O, 'sailor']], ['boukoleon', /balcony/, 7, 2, [O, G]], ['chrysotriklinos', /^Garden/, 9, 3, [O, 'sweeper', O]], ['chrysotriklinos', /^The terrace/, 12, 4, [G, O, T]], ['pharos-church', /./, 6, 3, ['priest', O, D]],
    ['palace-grounds', /./, 11, 4, [O, G, 'sweeper', O]], ['tzykanisterion', /./, 20, 7, ['horse', O, O, G, 'horse']], ['mangana', /./, 9, 3, [O, M, W]], ['great-palace', /guards/, 9, 4, [G, O]], ['magnaura', /^The Magnaura/, 10, 4, [O, G]],
    ['patriarchate', /^Library/, 5, 2, ['reader', 'priest']], ['sampson', /./, 9, 4, ['idle', 'ground', M, 'priest']], ['kastellion', /./, 12, 4, [W, 'sailor']], ['philoxenos-cistern', /yard/, 8, 4, ['fetcher', T, 'fetcher']], ['open-cisterns', /./, 14, 4, ['idle', T, 'ground', 'goat']],
    ['harbours', /Neorion|Kontoskalion|Theodosius/, 13, 5, ['sailor', T, 'sailor', 'ground', 'cat']], ['aqueduct-valens', /^Aqueduct/, 13, 5, [T, 'idle', 'play', 'donkey']],
  ]) for (const s of sights) if (s.id === id && title.test(s.title)) crowd(s.x, s.z, s.y + 0.1, r, n, kinds, null)
  settle()
  return { list: out, skipped, guards, stops: stops.length }
}
const sqrt01 = (rnd) => Math.sqrt(rnd())
