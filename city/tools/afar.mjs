// Pieces that hang in the air at a distance, because a coarser level of detail left out what carries them (a roof on posts that are no longer
// drawn). Whatever is carried in the finest level must be carried in the others too. Pieces under a metre are left alone: a cloth without its line,
// a lamp without its chain cannot be told from afar. First every house, prop and ship by itself, level by level.
// Then the same for every monument as a whole, with all that is drawn of it 60 m and 200 m away: from the ground up, does it hold together?
//   node tools/afar.mjs [id …]
import { ground, ids, open, pieces } from './scene.mjs'
const want = process.argv.slice(2), GAP = 0.15, SMALL = 1
const size = (b) => Math.max(...b.max.map((v, c) => v - b.min[c])), near = (a, b, gap = GAP) => [0, 1, 2].every((c) => a.min[c] <= b.max[c] + gap && b.min[c] <= a.max[c] + gap)
/** Splits a level into pieces that are carried from below and loose ones. */
function sort(m) {
  const { boxes } = pieces(m), low = m.min[1], foot = Math.max(low + 0.3, low < 0 && m.max[1] > 1 ? 0.06 : -1e9), on = boxes.map((b) => b.min[1] < foot), todo = boxes.flatMap((_, i) => (on[i] ? [i] : []))
  while (todo.length) { const a = boxes[todo.pop()]; boxes.forEach((b, i) => { if (!on[i] && near(a, b)) { on[i] = true; todo.push(i) } }) }
  return { on: boxes.filter((_, i) => on[i]), loose: boxes.filter((_, i) => !on[i]) }
}
let faults = 0, levels = 0
for (const id of ['houses', 'ships']) {
  if (want.length && !want.includes(id)) continue
  const f = open(id)
  for (const p of f.head.protos) {
    const [first, ...rest] = p.lods, fine = first?.mesh && sort(f.mesh(first.mesh))
    for (const [k, l] of rest.entries()) {
      if (!l.mesh) continue
      levels++
      const loose = sort(f.mesh(l.mesh)).loose.filter((b) => size(b) >= SMALL && !fine.loose.some((q) => near(b, q, 0) && size(q) > size(b) / 2))
      if (!loose.length) continue
      faults++
      const b = loose.reduce((a, q) => (size(q) > size(a) ? q : a))
      console.log(`${id}:${p.name} level ${k + 1} (${rest[k - 1]?.far ?? first.far}–${l.far} m): ${loose.length} loose, largest ${b.min.map((v) => v.toFixed(2))} … ${b.max.map((v) => v.toFixed(2))}`)
    }
  }
}
console.log(`${levels} coarser levels, ${faults} with pieces that hang in the air`)

/** Boxes of all pieces of a model as drawn at distance d, in world coordinates; loose ones are not joined to the ground. */
function whole(f, d) {
  const { x, y, z, yaw } = f.site, c = Math.cos(yaw), s = Math.sin(yaw), W = [c, 0, s, x, 0, 1, 0, y, -s, 0, c, z], all = []
  const add = (name, boxes, m) => { for (const b of boxes) {
    const o = { name, min: [0, 0, 0], max: [0, 0, 0] }
    for (let r = 0; r < 3; r++) { let lo = m[r * 4 + 3], hi = lo; for (let k = 0; k < 3; k++) { const p = m[r * 4 + k] * b.min[k], q = m[r * 4 + k] * b.max[k]; lo += Math.min(p, q); hi += Math.max(p, q) } o.min[r] = lo; o.max[r] = hi }
    all.push(o)
  } }
  for (const p of f.head.parts) if (p.near <= d && d < p.far && !p.name.startsWith('water')) add(p.name, pieces(f.mesh(p.mesh)).boxes, W)
  for (const p of f.head.protos) {
    const l = p.lods.find((l) => d < l.far); if (!l?.mesh) continue
    const { boxes } = pieces(f.mesh(l.mesh)), t = f.instances(p)
    for (let i = 0; i < p.count; i++) { const q = t.subarray(i * 13, i * 13 + 12), m = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) m.push(W[r * 4] * q[k] + W[r * 4 + 1] * q[4 + k] + W[r * 4 + 2] * q[8 + k] + (k === 3 ? W[r * 4 + 3] : 0)); add(p.name, boxes, m) }
  }
  const grid = new Map(), C = 5, big = [], cells = (b, fn) => { for (let i = Math.floor((b.min[0] - GAP) / C); i <= Math.floor((b.max[0] + GAP) / C); i++) for (let j = Math.floor((b.min[2] - GAP) / C); j <= Math.floor((b.max[2] + GAP) / C); j++) fn(i * 65536 + j) }
  for (const b of all) { if ((b.max[0] - b.min[0]) * (b.max[2] - b.min[2]) > 6000) { big.push(b); continue } cells(b, (k) => { let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(b) }) }
  const todo = []
  for (const b of all) { const q = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([u, v]) => ground(b.min[0] + (b.max[0] - b.min[0]) * u, b.min[2] + (b.max[2] - b.min[2]) * v)); if (b.min[1] < Math.max(...q) + 0.4 || b.min[1] < 1.2) { b.on = true; todo.push(b) } }
  const reach = (a, b) => { if (!b.on && near(a, b)) { b.on = true; todo.push(b) } }
  while (todo.length) { const a = todo.pop(); for (const b of big) reach(a, b); if (big.includes(a)) for (const b of all) reach(a, b); else cells(a, (k) => { for (const b of grid.get(k)) reach(a, b) }) }
  return all.filter((b) => !b.on)
}
let hanging = 0
for (const id of want.length ? want : ids()) {
  if (id === 'houses' || id === 'ships') continue
  const f = open(id), first = whole(f, 0)
  for (const d of [60, 200]) {
    const loose = whole(f, d).filter((b) => size(b) >= 1.2 && !first.some((q) => near(b, q, 0) && size(q) > size(b) / 2)), kinds = new Map()
    for (const b of loose) { const k = kinds.get(b.name) ?? { n: 0, b }; k.n++; if (size(b) > size(k.b)) k.b = b; kinds.set(b.name, k) }
    for (const [name, { n, b }] of kinds) { hanging++; console.log(`${id} from ${d} m: ${name}, ${n} hanging, largest ${size(b).toFixed(1)} m at ${b.min.map((v, c) => ((v + b.max[c]) / 2).toFixed(1))}`) }
  }
}
console.log(`${hanging} kinds of parts of monuments hang in the air at a distance`)
faults += hanging
process.exit(faults ? 1 : 0)
