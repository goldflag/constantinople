// Which columns, posts and poles stand in the air?
// node tools/floating.mjs [id…] [--part 0/3] [--gap 0.03]     without ids: all monuments
// node tools/floating.mjs --city                              houses, yards and street objects on the slopes they stand on
// Every slender upright piece is followed downwards, from piece to piece, until it reaches the ground or something large.
// "gap" = nothing under its foot; "overhang" = more than 45 % of the foot sticks out over the edge of what carries it.
import { ground, ids, layout, open, pieces, world } from './scene.mjs'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d), flag = (n) => args.includes(n) && !!args.splice(args.indexOf(n), 1)
const GAP = +opt('--gap', 0.03), [part, parts] = opt('--part', '0/1').split('/').map(Number), city = flag('--city')
const HANGING = /p-rugs|p-rack|semantron|lamp|choros|chain|crown|^pk-|tuft|hall-ring|polykandelon|mosaic|glass|loophole|bell-rope/
const FAR = -1e4, W = city ? await world([], { soil: () => FAR }) : await world()

const box = (o, p) => {
  o.boxes ??= []
  if (o.boxes[p]) return o.boxes[p]
  const b = W.ready(o.mesh).pieces.boxes[p], r = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tris: b.tris }
  for (let c = 0; c < 8; c++) { const x = c & 1 ? b.min[0] : b.max[0], y = c & 2 ? b.min[1] : b.max[1], z = c & 4 ? b.min[2] : b.max[2]; for (let q = 0; q < 3; q++) { const v = o.m[q * 4] * x + o.m[q * 4 + 1] * y + o.m[q * 4 + 2] * z + o.m[q * 4 + 3]; if (v < r.min[q]) r.min[q] = v; if (v > r.max[q]) r.max[q] = v } }
  const s = (q) => Math.hypot(o.m[q], o.m[4 + q], o.m[8 + q])
  r.w = (b.max[0] - b.min[0]) * s(0); r.d = (b.max[2] - b.min[2]) * s(2); r.h = r.max[1] - r.min[1]
  return (o.boxes[p] = r)
}
/** Up to a dozen corners of the lowest 3 cm of a piece, in the world */
const feet = (o, p) => {
  const { pos, idx, pieces: q } = W.ready(o.mesh), m = o.m, out = new Map()
  q.lists ??= q.boxes.map(() => null)
  if (!q.lists[p]) { const s = new Set(); for (let t = 0; t < q.of.length; t++) if (q.of[t] === p) for (let c = 0; c < 3; c++) s.add(idx[t * 3 + c]); q.lists[p] = [...s] }
  let lowest = 1e9
  const all = q.lists[p].map((i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], w = [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]]; lowest = Math.min(lowest, w[1]); return w })
  for (const w of all) if (w[1] < lowest + 0.03) out.set(Math.round(w[0] * 40) + ',' + Math.round(w[2] * 40), w)
  const l = [...out.values()], n = Math.ceil(l.length / 12)
  return l.filter((_, i) => i % n === 0)
}
const slender = (mesh) => {
  mesh.pieces ??= pieces(mesh)
  return (mesh.slender ??= mesh.pieces.boxes.map((b, i) => [b, i]).filter(([b]) => { const w = b.max[0] - b.min[0], h = b.max[1] - b.min[1], d = b.max[2] - b.min[2]; return h > 0.55 && Math.max(w, d) < Math.min(h * 0.55, 2.6) && b.tris >= 6 }).map(([, i]) => i))
}
/** Follows a piece down. Returns null if it stands well, else { gap, over, what, x, y, z } (over = share of the foot in the air). `free` counts as ground: used for feet of props. */
function stand(o, p) {
  const done = [[o, p]], skip = (a, q) => done.some(([c, e]) => c === a && e === q)
  for (let step = 0; step < 12; step++) {
    const [co, cp] = done.at(-1), c = box(co, cp), rim = feet(co, cp), foot = c.min[1], mx = (c.min[0] + c.max[0]) / 2, mz = (c.min[2] + c.max[2]) / 2, H = c.max[1] - foot
    let next = null, held = 0, drop = 0
    for (const [x, y, z] of rim) {
      if (W.soil(x, z) > y - GAP && !W.inHole(x, z)) { held++; continue }
      const t = W.touch(x, y, z, GAP, skip)
      if (t) { held++; next ??= t; continue }
      // Sunk into something: a surface above the foot, seen from inside the piece
      const q = W.below(x + (mx - x) * 0.06, foot + Math.min(H * 0.45, 1.5), z + (mz - z) * 0.06, skip)
      if (q && y - q.y <= GAP) { held++; if (q.object) next ??= q; continue }
      drop = Math.max(drop, q ? y - q.y : 99)
    }
    const share = held / rim.length
    if (share >= 0.55) {
      if (!next) return null
      const e = box(next.object, next.piece)
      if (Math.max(e.w, e.d) > 3.2 || e.min[1] > foot - 0.02) return null
      done.push([next.object, next.piece])
      continue
    }
    const half = Math.max(c.max[0] - c.min[0], c.max[2] - c.min[2]) / 2
    for (const k of [0.03, 0.12, 0.3, 0.6]) for (let i = 0; i < 8; i++) if (W.beside(mx, foot + k * H, mz, Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4), half + 0.06, skip)) return null
    const q = W.below(mx, foot + 0.02, mz, skip)
    return { gap: held ? drop : q ? foot - q.y : 99, over: held ? 1 - share : 0, what: q ? (q.object ? q.object.model + ':' + q.object.name : 'ground') : 'nothing', x: mx, y: foot, z: mz, via: step ? done.at(-1)[0].name : '', rim }
  }
  return null
}

const found = new Map()
let bad = 0, looked = 0
const note = (key, k, r, b) => {
  const e = found.get(key) ?? { n: 0, gap: -1, low: 1e9, over: 0 }
  e.n++
  e.low = Math.min(e.low, r.gap)
  e.over = Math.max(e.over, r.over)
  if (r.gap > e.gap) Object.assign(e, { ...r, over: e.over, h: b.h, w: Math.max(b.w, b.d) })
  found.set(key, e)
  bad++
}
if (!city) {
  const all = ids(), want = args.length ? args : all.filter((_, i) => i % parts === part), mine = new Set(want)
  for (const o of W.objects) {
    if (!mine.has(o.model) || HANGING.test(o.name)) continue
    for (const p of slender(o.mesh)) { looked++; const r = stand(o, p); if (r) note(o.model + ': ' + o.name, o.k, r, box(o, p)) }
  }
} else {
  // Each prototype alone: which feet need the ground? Then every one of its places on the real slope.
  const f = open('houses'), { head, data } = layout(), protos = new Map(f.head.protos.map((p) => [p.name, p])), floors = await world()
  for (const [i, p] of head.protos.entries()) {
    if (i % parts !== part || !protos.has(p.name)) continue
    const mesh = f.mesh(protos.get(p.name).lods[0].mesh), at = i * 400
    W.put('houses', p.name, -1, mesh, [1, 0, 0, at, 0, 1, 0, 0, 0, 0, 1, 0])
    const o = W.objects.at(-1), open = []
    for (const q of slender(mesh)) { looked++; const r = stand(o, q); if (r && !HANGING.test(p.name)) open.push([r, box(o, q)]) }
    for (const [r, b] of open) if (r.y > 0.35 && b.h > 1.4) note(`${p.name} (in the model)`, 0, { ...r, x: r.x - at, gap: 98 }, b)
    const low = HANGING.test(p.name) ? [] : open.filter(([r]) => r.y <= 0.35)
    if (!low.length) continue
    for (let k = 0; k < p.count; k++) {
      const a = (p.first + k) * head.stride, [x, y, z, yaw, sx, sy, sz, tilt] = data.subarray(a, a + 8), c = Math.cos(yaw), s = Math.sin(yaw)
      let worst = null
      for (const [r, b] of low) {
        const u = (r.x - at) * sx, v = r.z * sz, X = x + u * c + v * s, Z = z - u * s + v * c, Y = y + r.y * sy + tilt * (r.x - at) * sx, g = ground(X, Z)
        if (Y - g <= GAP + 0.02) continue
        const q = floors.below(X, Y + 0.3, Z), gap = Y - Math.max(g, q?.y ?? -1e9)
        if (gap > GAP + 0.02 && (!worst || gap > worst[0].gap)) worst = [{ gap, over: 0, what: 'ground', x: X, y: Y, z: Z, via: '' }, b]
      }
      if (worst) note(p.name, k, ...worst)
    }
    const e = found.get(p.name)
    if (e) e.of = p.count
  }
}
for (const [name, e] of [...found].sort((a, b) => (city ? b[1].n - a[1].n : a[0].localeCompare(b[0])))) console.log(`${name}  ×${e.n}${e.of ? ' of ' + e.of : ''}  ${e.over ? `overhang ${Math.round(e.over * 100)} %` : `gap ${e.low.toFixed(2)}–${e.gap.toFixed(2)}`} over ${e.what}${e.via ? ' (under ' + e.via + ')' : ''}  ${e.h.toFixed(1)} high ${e.w.toFixed(2)} wide  @${e.x.toFixed(1)},${e.y.toFixed(2)},${e.z.toFixed(1)}`)
console.log(`${looked} upright pieces, ${bad} without proper support`)
