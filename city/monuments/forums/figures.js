// Statues and relief figures from finished meshes (sculpture/*.bin, made by carve.mjs). Feet on y = 0, facing +Z, metres at life size.
import { readFileSync } from 'node:fs'
import { M } from '../../kit/materials.js'
import { abs, cos, hypot, max, min, sin } from '../../kit/geom.js'

const cache = new Map()
/** { min, max, lods: [{ pos, nor, idx }] } */
export function figure(name) {
  if (cache.has(name)) return cache.get(name)
  const f = readFileSync(new URL('sculpture/' + name + '.bin', import.meta.url)), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(b).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
  const s = { ...h, lods: h.lods.map((l) => {
    const q = new Uint16Array(b, base + l.pos, l.n * 4), pos = new Float32Array(l.n * 3)
    for (let i = 0; i < l.n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = h.min[c] + (q[i * 4 + c] / 65535) * (h.max[c] - h.min[c])
    return { pos, nor: new Int8Array(b, base + l.nor, l.n * 4), idx: l.n < 65536 ? new Uint16Array(b, base + l.idx, l.tris * 3) : new Uint32Array(b, base + l.idx, l.tris * 3) }
  }) }
  // The coarsest levels have lost their feet: the legs are drawn down to the ground, so that nobody stands above the base.
  const low = (pos) => { let y = 1e9; for (let i = 1; i < pos.length; i += 3) y = min(y, pos[i]); return y }, foot = low(s.lods[0].pos), half = (h.max[1] - foot) / 2
  for (const { pos } of s.lods.slice(1)) { const gap = low(pos) - foot; if (gap > 0.02 && gap < half * 0.6) for (let i = 1; i < pos.length; i += 3) pos[i] -= gap * max(0, 1 - (pos[i] - foot - gap) / (half - gap)) }
  cache.set(name, s)
  return s
}
/** Draws one level in the current frame and material. flip: mirrored. place(p) and turn(n) change points and normals first; keep(p): triangles none of whose points it accepts are left out. */
export function draw(g, name, level = 0, { flip = false, place = null, turn = null, keep = null } = {}) {
  const s = figure(name), { pos, nor, idx } = s.lods[min(level, s.lods.length - 1)], made = new Map(), wear = g.wear, f = flip ? -1 : 1, P = new Map(), Q = new Map()
  const point = (i) => {
    if (!P.has(i)) {
      const p = [pos[i * 3] * f, pos[i * 3 + 1], pos[i * 3 + 2]], n = [(nor[i * 4] / 127) * f, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127]
      P.set(i, place ? place(p) : p); Q.set(i, turn ? turn(n) : n)
    }
    return P.get(i)
  }
  for (let t = 0; t < idx.length; t += 3) {
    const k = flip ? [idx[t], idx[t + 2], idx[t + 1]] : [idx[t], idx[t + 1], idx[t + 2]], p = k.map(point)
    if (keep && !p.some(keep)) continue
    const n = [0, 1, 2].map((c) => abs(Q.get(k[0])[c] + Q.get(k[1])[c] + Q.get(k[2])[c])), axis = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2
    g.face(...k.map((i, j) => {
      const key = i * 3 + axis
      if (!made.has(key)) { g.wear = nor[i * 4 + 3] * 2; made.set(key, g.vertex(p[j], Q.get(i), axis === 0 ? p[j][2] : p[j][0], axis === 1 ? p[j][2] : p[j][1])) }
      return made.get(key)
    }))
  }
  g.wear = wear
  return g
}
/** The figure as a relief on the plane z: turned by yaw, pressed to `deep` of its depth, its back sunk in by `sink` metres. k: scale; tilt: leaned in the picture plane; keepAbove: only what is higher than this (busts). */
export function relief(g, name, x, y, { k = 1, yaw = 0, deep = 0.3, sink = 0.04, flip = false, level = 0, tilt = 0, z = 0, keepAbove = -1e9 } = {}) {
  const s = figure(name), c = cos(yaw), q = sin(yaw), a = cos(tilt), b = sin(tilt), l = s.lods[0]
  const spin = ([u, v, w]) => { const X = u * c + w * q; return [X * a - v * b, X * b + v * a, -u * q + w * c] }
  let back = 1e9
  for (let i = 0; i < l.pos.length; i += 3) back = min(back, spin([l.pos[i] * (flip ? -1 : 1), l.pos[i + 1], l.pos[i + 2]])[2])
  const place = (p) => { const [u, v, w] = spin([p[0], p[1] - s.min[1], p[2]]); return [x + u * k, y + v * k, z + (w - back) * k * deep - sink] }
  const turn = (n) => { const [u, v, w] = spin(n), d = w / deep, r = hypot(u, v, d) || 1; return [u / r, v / r, d / r] }
  return draw(g, name, level, { flip, place, turn, keep: (p) => p[2] > z - 0.004 && p[1] > y + keepAbove })
}
/** Middle of what touches the base (feet, staff), and the lowest point. */
function stand(name) {
  const { min: lo, lods: [{ pos }] } = figure(name), b = [9, 9, -9, -9]
  for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] < lo[1] + 0.06) { b[0] = min(b[0], pos[i]); b[1] = min(b[1], pos[i + 2]); b[2] = max(b[2], pos[i]); b[3] = max(b[3], pos[i + 2]) }
  return [(b[0] + b[2]) / 2, max(0, lo[1]), (b[1] + b[3]) / 2]
}
/** Registers a figure as a prototype with four levels; the origin is the middle of its footprint. */
export function statue(m, name, fig, { mat = M.bronze, tint = 0xffffff, reach = [14, 42, 120], scale = 1, flip = false, shadow = 2, last = 1e9, extra = null } = {}) {
  const [cx, cy, cz] = stand(fig)
  const level = (l) => (g) => { g.use(mat, tint).at(-cx * scale * (flip ? -1 : 1), -cy * scale, -cz * scale, 0, () => draw(g, fig, l, { flip }), { scale }); extra?.(g.use(mat, tint), l) }
  return m.proto(name, [{ far: reach[0], build: level(0) }, { far: reach[1], build: level(1) }, { far: reach[2], build: level(2) }, { far: last, build: level(3) }], { shadow })
}
