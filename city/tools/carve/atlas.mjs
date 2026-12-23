// A capital for the city: a light mesh whose drill work lies in a texture. Symmetry does most of the work: only one wedge (an eighth or a quarter)
// is carved, reduced, unfolded and painted; the finished mesh repeats it, mirrored, and then strays a little so that no two leaves are alike.
//   wedge()  carves the wedge very finely     reduce()  light mesh of it     unfold()  cuts that mesh into flat charts and packs them
//   paint()  normals, open sky and colour of the fine surface for every texel, in the tangent frame of `bump` in src/engine/shading.js
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { abs, ceil, clamp, floor, hypot, lerp, max, min, round, smooth, sqrt } from '../../kit/geom.js'
import { nets, noise3 } from './solid.mjs'
import { normals } from './mesh.mjs'

const fold = { d4: (x, z) => { x = abs(x), z = abs(z); return x > z ? [z, x] : [x, z] }, d2: (x, z) => [abs(x), abs(z)] }
/** Planes that bound the wedge: a·x + b·z ≥ 0. */
const planes = { d4: [[1, 0], [-Math.SQRT1_2, Math.SQRT1_2]], d2: [[1, 0], [0, 1]], one: [] }
/** The copies that make the whole: [xx, xz, zx, zz], mirrored ones turn the faces round. */
export const copies = { d2: [[1, 0, 0, 1], [-1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, -1]] }
copies.one = [[1, 0, 0, 1]]
copies.d4 = [...copies.d2, ...copies.d2.map(([a, , , d]) => [0, a, d, 0])]
/** Empty margin round the field of every capital, in texels of the large sheet, and how far normals are carried past the edge of a chart. */
const MARGIN = 20, CARRY = 4

/** Cut a mesh at a plane, keeping a·x + b·z ≥ 0. New points lie exactly on it. */
function cut({ pos, idx }, [a, b]) {
  const P = Array.from(pos), side = (i) => a * P[i * 3] + b * P[i * 3 + 2], S = Float64Array.from({ length: pos.length / 3 }, (_, i) => side(i)), out = [], made = new Map()
  const at = (i, j) => {
    const k = i < j ? i + '_' + j : j + '_' + i
    if (made.has(k)) return made.get(k)
    const t = S[i] / (S[i] - S[j]), n = P.length / 3, x = lerp(P[i * 3], P[j * 3], t), z = lerp(P[i * 3 + 2], P[j * 3 + 2], t), e = a * x + b * z
    P.push(x - a * e, lerp(P[i * 3 + 1], P[j * 3 + 1], t), z - b * e), made.set(k, n)
    return n
  }
  for (let f = 0; f < idx.length; f += 3) {
    const t = [idx[f], idx[f + 1], idx[f + 2]], poly = []
    for (let k = 0; k < 3; k++) { const i = t[k], j = t[(k + 1) % 3]; if (S[i] >= 0) poly.push(i); if (S[i] >= 0 !== S[j] >= 0) poly.push(at(i, j)) }
    for (let k = 2; k < poly.length; k++) if (poly[0] !== poly[k - 1] && poly[k - 1] !== poly[k] && poly[k] !== poly[0]) out.push(poly[0], poly[k - 1], poly[k])
  }
  return tidy({ pos: P, idx: out })
}
/** Drop unused points and join equal ones. */
function tidy({ pos, idx }) {
  const map = new Map(), P = [], I = [], key = (i) => round(pos[i * 3] * 2e5) + ',' + round(pos[i * 3 + 1] * 2e5) + ',' + round(pos[i * 3 + 2] * 2e5)
  for (let f = 0; f < idx.length; f += 3) {
    const t = [0, 1, 2].map((k) => { const i = idx[f + k], q = key(i); if (!map.has(q)) map.set(q, P.length / 3), P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); return map.get(q) })
    if (t[0] !== t[1] && t[1] !== t[2] && t[2] !== t[0]) I.push(...t)
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I) }
}
/** Keep the pieces that hold at least `share` of the surface. */
function pieces({ pos, idx }, share = 0.01) {
  const n = pos.length / 3, p = Int32Array.from({ length: n }, (_, i) => i), find = (a) => { while (p[a] !== a) a = p[a] = p[p[a]]; return a }, count = new Map()
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); p[find(idx[i + 1])] = a; p[find(idx[i + 2])] = a }
  for (let i = 0; i < idx.length; i += 3) count.set(find(idx[i]), (count.get(find(idx[i])) ?? 0) + 1)
  const I = []
  for (let i = 0; i < idx.length; i += 3) if (count.get(find(idx[i])) > (idx.length / 3) * share) I.push(idx[i], idx[i + 1], idx[i + 2])
  return tidy({ pos, idx: I })
}

/** The fine surface of one wedge, and a softened one in which teeth and small holes have melted together (source of the middle level). */
export const heal = pieces
export function wedge(field, { half, H, sym = 'd4', cell = 0.0085, wear = 0.0035, seed = 5 }) {
  const [HX, HZ] = Array.isArray(half) ? half : [half, half], m = 4, nx = ceil(HX / cell) + m + 3, nz = ceil(HZ / cell) + m + 3, ny = ceil(H / cell) + 5
  const lo = [-m * cell, -2 * cell, -m * cell], D = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => (k * ny + j) * nx + i, rough = noise3(seed)
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const X = lo[0] + i * cell, Z = lo[2] + k * cell
    if (sym === 'd4' && X > Z + m * cell) continue
    const [x, z] = fold[sym](X, Z)
    for (let j = 0; j < ny; j++) {
      const y = lo[1] + j * cell
      let d = field(x, y, z)
      if (abs(d) < 0.04) d += wear * (0.6 * rough(x * 9, y * 9, z * 9) + 0.4 * rough(x * 27, y * 27, z * 27)) * clamp(min(y, H - y) * 12, 0, 1)
      D[at(i, j, k)] = d
    }
  }
  const trim = (mesh) => planes[sym].reduce(cut, mesh)
  const hi = pieces(trim(nets(D, nx, ny, nz, cell, lo)))
  // Softened: mean over a block, slightly fuller than the mean, since what is lost are the holes and not the leaves.
  const c = cell * 4, s = 3, sx = ceil(nx / 4) + 3, sy = ceil(ny / 4) + 3, sz = ceil(nz / 4) + 3, so = [-2 * c, -1.5 * c, -2 * c], S = new Float32Array(sx * sy * sz), lim = cell * 5
  const look = (x, y, z) => { const [a, b] = fold[sym](x, z), i = round((a - lo[0]) / cell), j = clamp(round((y - lo[1]) / cell), 2, ny - 4), k = round((b - lo[2]) / cell); return i < nx && k < nz ? D[at(i, j, k)] : lim }
  for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
    const x = so[0] + i * c, y = so[1] + j * c, z = so[2] + k * c
    if (sym === 'd4' && x > z + 3 * c) { S[(k * sy + j) * sx + i] = 1; continue }
    let sum = 0, n = 0
    for (let w = -s; w <= s; w += 1.5) for (let v = -s; v <= s; v += 1.5) for (let u = -s; u <= s; u += 1.5) sum += clamp(look(x + u * cell, y + v * cell, z + w * cell), -lim, lim), n++
    S[(k * sy + j) * sx + i] = max(sum / n - cell * 0.5, -y, y - H)
  }
  return { hi, soft: pieces(trim(nets(S, sx, sy, sz, c, so)), 0.03) }
}

const tree = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos.slice(), 3)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return new MeshBVH(g) }
/** The whole fine capital, thinned out a little: what hides and shades. */
export function crowd(simp, hi, sym) {
  const [thin] = simp.simplify(hi.idx, hi.pos, 3, min(hi.idx.length, 210000), 0.004), P = [], I = []
  for (const c of copies[sym]) { const base = P.length / 3; for (let i = 0; i < hi.pos.length; i += 3) P.push(c[0] * hi.pos[i] + c[1] * hi.pos[i + 2], hi.pos[i + 1], c[2] * hi.pos[i] + c[3] * hi.pos[i + 2]); for (let i = 0; i < thin.length; i++) I.push(base + thin[i]) }
  return tree({ pos: Float32Array.from(P), idx: Uint32Array.from(I) })
}
const sphere = (n) => Array.from({ length: n }, (_, k) => { const y = 1 - (2 * (k + 0.5)) / n, a = k * 2.399963, r = sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)] })
/** Open sky above every point, 0..1, for materials that do not use the sheet. */
export function light(all, pos, nor, reach = 0.2) {
  const ray = new THREE.Ray(), dirs = sphere(64), out = []
  for (let i = 0; i < pos.length; i += 3) {
    let open = 0, tot = 0
    for (const [x, y, z] of dirs) {
      const g = x * nor[i] + y * nor[i + 1] + z * nor[i + 2]
      if (g < 0.05) continue
      ray.origin.set(pos[i] + nor[i] * 0.008, pos[i + 1] + nor[i + 1] * 0.008, pos[i + 2] + nor[i + 2] * 0.008), ray.direction.set(x, y, z)
      const h = all.raycastFirst(ray, THREE.DoubleSide, 0, reach)
      tot += g, open += h ? (g * h.distance * 0.6) / reach : g
    }
    out.push(min(1, 0.12 + (0.95 * open) / (tot || 1)))
  }
  return out
}
/** Drop triangles that no one can see from anywhere outside: backs of leaves, the ground behind them. */
function visible({ pos, idx }, all) {
  const I = [], ray = new THREE.Ray(), dirs = sphere(140), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3()
  const spots = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, 1], [1, 3, 3], [3, 1, 3], [9, 1, 1], [1, 9, 1], [1, 1, 9]].map((w) => w.map((v) => v / (w[0] + w[1] + w[2])))
  for (let f = 0; f < idx.length; f += 3) {
    A.fromArray(pos, idx[f] * 3), B.fromArray(pos, idx[f + 1] * 3), C.fromArray(pos, idx[f + 2] * 3), n.crossVectors(q.copy(B).sub(A), C.clone().sub(A)).normalize()
    const seen = [0.015, 0.05, 0.11].some((lift) => spots.some(([u, v, w]) => {
      ray.origin.set(0, 0, 0).addScaledVector(A, u).addScaledVector(B, v).addScaledVector(C, w).addScaledVector(n, lift)
      return dirs.some((d) => d[0] * n.x + d[1] * n.y + d[2] * n.z > 0.05 && !all.raycastFirst(ray.set(ray.origin, q.set(d[0], d[1], d[2])), THREE.DoubleSide, 0, 9))
    }))
    if (seen) I.push(idx[f], idx[f + 1], idx[f + 2])
  }
  return tidy({ pos, idx: I })
}
/**
 * Reduced to about n visible triangles. Points on the bounding planes stay there, so that the mirrored copies meet.
 * keep(x, y, z): 0..1, where round outlines (volutes, rings) must stay round: bends count several times there.
 */
export function reduce(simp, mesh, n, weight = 0.12, all = null, keep = null) {
  const bend = normals(mesh), P = mesh.pos, N = keep ? new Float32Array(P.length * 2) : bend, k3 = [weight, weight, weight], width = keep ? 6 : 3
  if (keep) for (let i = 0; i < P.length; i += 3) { const q = keep(P[i], P[i + 1], P[i + 2]); for (let c = 0; c < 3; c++) N[i * 2 + c] = bend[i + c], N[i * 2 + 3 + c] = bend[i + c] * q }
  let want = n * (all ? 1.3 : 1), out
  for (let k = 0; k < 4; k++) {
    const [idx] = simp.simplifyWithAttributes(mesh.idx, mesh.pos, 3, N, width, keep ? [...k3, ...k3.map((v) => v * 4)] : k3, null, min(mesh.idx.length, floor(want) * 3), 1, ['Prune'])
    out = pieces({ pos: mesh.pos, idx }, 0.02)
    if (all) out = visible(out, all)
    const got = out.idx.length / 3
    if (got <= n && got > n * 0.965) break
    want *= (n * 0.985) / got
  }
  return out
}

/**
 * Corner normals, charts and packing. meshes: [{ pos, idx, scale }], scale: texels per unit relative to the first. box: [x, y, w, h] in texels of the
 * sheet. Returns { list: [{ P, N, UV, I }], density (texels per unit), charts }.
 */
export function unfold(meshes, box, { sym = 'd4', pad = 3, edge = 95 } = {}) {
  const charts = [], list = meshes.map(({ pos, idx, scale = 1 }, m) => {
    const F = idx.length / 3, fn = [], area = [], near = Array.from({ length: F }, () => []), top = pos.reduce((m, v, i) => (i % 3 === 1 ? max(m, v) : m), 0), edges = new Map(), around = new Map()
    for (let f = 0; f < F; f++) {
      const [a, b, c] = [0, 1, 2].map((k) => idx[f * 3 + k] * 3), u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k])
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1e-12
      fn.push(n.map((q) => q / l)), area.push(l / 2)
      for (let k = 0; k < 3; k++) {
        const i = idx[f * 3 + k], j = idx[f * 3 + ((k + 1) % 3)], e = i < j ? i + '_' + j : j + '_' + i
        if (edges.has(e)) { const g = edges.get(e); near[f].push(g), near[g].push(f) } else edges.set(e, f)
        around.has(i) ? around.get(i).push(f) : around.set(i, [f])
      }
    }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tilt = Math.cos((edge * Math.PI) / 180)
    const corner = (f, k) => {
      const i = idx[f * 3 + k], n = [0, 0, 0]
      for (const g of around.get(i)) if (dot(fn[f], fn[g]) > tilt) for (let c = 0; c < 3; c++) n[c] += fn[g][c] * area[g]
      // On a mirror plane the neighbour's normal is the reflection of this one: their mean lies in the plane, unless the surface has a ridge there.
      for (const [a, b] of planes[sym]) if (abs(a * pos[i * 3] + b * pos[i * 3 + 2]) < 1e-5) { const l = hypot(...n) || 1, e = (a * n[0] + b * n[2]) / l; if (abs(e) < 0.6) n[0] -= a * e * l, n[2] -= b * e * l }
      const l = hypot(...n) || 1
      return n.map((v) => v / l)
    }
    // Charts: grow from the largest free triangle while faces look roughly the same way.
    const own = new Int32Array(F).fill(-1), order = Array.from({ length: F }, (_, i) => i).sort((a, b) => area[b] - area[a])
    const flat = (tris) => { // drawn in its mean plane, turned to the narrowest box
      const n = [0, 0, 0]
      for (const f of tris) for (let c = 0; c < 3; c++) n[c] += fn[f][c] * area[f]
      const l = hypot(...n) || 1, w = n.map((v) => v / l), h = abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u0 = new THREE.Vector3(...h).cross(new THREE.Vector3(...w)).normalize(), v0 = new THREE.Vector3(...w).cross(u0)
      let best = null
      for (let q = 0; q < 12; q++) {
        const a = (q / 12) * (Math.PI / 2), U = u0.clone().multiplyScalar(Math.cos(a)).addScaledVector(v0, Math.sin(a)), V = v0.clone().multiplyScalar(Math.cos(a)).addScaledVector(u0, -Math.sin(a))
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
        const pts = tris.map((f) => [0, 1, 2].map((k) => { const i = idx[f * 3 + k] * 3, x = U.x * pos[i] + U.y * pos[i + 1] + U.z * pos[i + 2], y = -(V.x * pos[i] + V.y * pos[i + 1] + V.z * pos[i + 2]); x0 = min(x0, x), x1 = max(x1, x), y0 = min(y0, y), y1 = max(y1, y); return [x, y] }))
        const size = (x1 - x0 + 0.03) * (y1 - y0 + 0.03)
        if (!best || size < best.size) best = { size, w: x1 - x0, h: y1 - y0, pts: pts.map((t) => t.map(([x, y]) => [x - x0, y - y0])) }
      }
      if (best.w > best.h) { const { w: a, h: b } = best; best.pts = best.pts.map((t) => t.map(([x, y]) => [y, a - x])), best.w = b, best.h = a }
      return best
    }
    const twice = (c) => { // does the drawing overlap itself?
      const q = 90 / max(c.w, c.h, 1e-6), W = ceil(c.w * q) + 2, G = new Uint8Array(W * (ceil(c.h * q) + 2))
      let over = 0, all = 0
      for (const t of c.pts) raster(t.map(([x, y]) => [x * q, y * q]), (x, y) => { all++; if (G[y * W + x]++) over++ })
      return over > 6 && over > all * 0.02
    }
    const grow = (seed, limit) => {
      const tris = [seed], sum = fn[seed].map((v) => v * area[seed]), has = new Set(tris)
      for (let i = 0; i < tris.length; i++) for (const g of near[tris[i]]) {
        if (has.has(g) || own[g] >= 0 || dot(fn[g], sum) / (hypot(...sum) || 1) < limit) continue
        has.add(g), tris.push(g)
        for (let c = 0; c < 3; c++) sum[c] += fn[g][c] * area[g]
      }
      return tris
    }
    for (const f of order) {
      if (own[f] >= 0) continue
      let tris, c
      for (const deg of [60, 45, 30, 15]) { tris = grow(f, Math.cos((deg * Math.PI) / 180)); c = flat(tris); if (!twice(c)) break }
      for (const g of tris) own[g] = charts.length
      // Joints above and below are never seen closely.
      const flatTop = tris.every((g) => abs(fn[g][1]) > 0.98) && [idx[tris[0] * 3] * 3 + 1].every((i) => pos[i] < 0.004 || pos[i] > top - 0.004)
      charts.push({ ...c, tris, m, scale: scale * (flatTop ? 0.25 : 1) })
    }
    return { pos, idx, corner, P: [], N: [], UV: [], I: [] }
  })
  // Largest density at which everything fits the box, with a skyline.
  const [bx, by, bw, bh] = [box[0] + MARGIN - pad, box[1] + MARGIN - pad, box[2] - 2 * (MARGIN - pad), box[3] - 2 * (MARGIN - pad)], sorted = charts.map((_, i) => i).sort((a, b) => charts[b].h * charts[b].scale - charts[a].h * charts[a].scale)
  const place = (q) => {
    const sky = new Int32Array(bw), spot = []
    for (const i of sorted) {
      const c = charts[i], w = ceil(c.w * c.scale * q) + 2 * pad, h = ceil(c.h * c.scale * q) + 2 * pad
      if (w > bw) return null
      let best = 1e9, at = 0
      for (let x = 0; x + w <= bw; x += 2) { let y = 0; for (let k = 0; k < w && y < best; k++) if (sky[x + k] > y) y = sky[x + k]; if (y < best) best = y, at = x }
      if (best + h > bh) return null
      sky.fill(best + h, at, at + w), (spot[i] = [at + pad, best + pad])
    }
    return spot
  }
  let lo = 5, hi = 2000
  for (let k = 0; k < 16; k++) { const q = (lo + hi) / 2; place(q) ? (lo = q) : (hi = q) }
  const spot = place(lo)
  charts.forEach((c, i) => {
    const o = list[c.m], q = lo * c.scale, known = new Map()
    c.tris.forEach((f, t) => { for (let k = 0; k < 3; k++) {
      const v = o.idx[f * 3 + k], n = o.corner(f, k), key = v + ':' + n.map((e) => round(e * 40))
      if (!known.has(key)) known.set(key, o.P.length / 3), o.P.push(o.pos[v * 3], o.pos[v * 3 + 1], o.pos[v * 3 + 2]), o.N.push(...n), o.UV.push(bx + spot[i][0] + c.pts[t][k][0] * q, by + spot[i][1] + c.pts[t][k][1] * q)
      o.I.push(known.get(key))
    } })
  })
  return { list, density: lo, charts: charts.length }
}
/** All texels (whole numbers) whose centre lies in the triangle, with barycentric weights. */
function raster(t, fn) {
  const [[ax, ay], [bx, by], [cx, cy]] = t, d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  if (abs(d) < 1e-9) return
  for (let y = max(0, floor(min(ay, by, cy))); y <= max(ay, by, cy); y++) for (let x = max(0, floor(min(ax, bx, cx))); x <= max(ax, bx, cx); x++) {
    const px = x + 0.5, py = y + 0.5, v = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / d, w = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / d
    if (v >= -1e-4 && w >= -1e-4 && v + w <= 1.0001) fn(x, y, 1 - v - w, v, w)
  }
}

/**
 * Paints the box: returns { a, n }: RGBA pictures of w × h (colour + roughness; normal xy, open sky, height).
 * stone(x, y, z) → [r, g, b] 0..255 of the bare stone. rough: 0..1.
 */
export function paint({ hi, all, unfolded, box, reach = 0.5, rays = 56, stone, rough = 0.55, dirt = [0.6, 0.52, 0.42] }) {
  const [bx, by, bw, bh] = box, hn = normals(hi), near = tree(hi), ray = new THREE.Ray()
  const sum = new Float32Array(bw * bh * 8), dirs = sphere(rays)
  const V = () => new THREE.Vector3(), q = V(), n = V(), a = V(), b = V(), T = V(), B = V(), H = V(), spot = V(), cr = V(), A0 = V(), A1 = V(), A2 = V(), bary = V(), w3 = [0, 0, 0]
  for (const o of unfolded.list) for (let f = 0; f < o.I.length; f += 3) {
    const c = [0, 1, 2].map((k) => o.I[f + k]), p = c.map((i) => new THREE.Vector3(o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2])), nn = c.map((i) => new THREE.Vector3(o.N[i * 3], o.N[i * 3 + 1], o.N[i * 3 + 2])), uv = c.map((i) => [o.UV[i * 2] - bx, o.UV[i * 2 + 1] - by])
    const e1 = p[1].clone().sub(p[0]), e2 = p[2].clone().sub(p[0]), t1 = [uv[1][0] - uv[0][0], uv[1][1] - uv[0][1]], t2 = [uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]]
    for (const [sx, sy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) raster(uv.map(([x, y]) => [x - sx, y - sy]), (x, y, u, v, w) => {
      if (x < 0 || y < 0 || x >= bw || y >= bh) return
      q.set(0, 0, 0).addScaledVector(p[0], u).addScaledVector(p[1], v).addScaledVector(p[2], w)
      n.set(0, 0, 0).addScaledVector(nn[0], u).addScaledVector(nn[1], v).addScaledVector(nn[2], w).normalize()
      // The frame of the shader, with the edges of the triangle in place of the steps on the screen (both turn the same way).
      a.crossVectors(e2, n), b.crossVectors(n, e1)
      T.copy(a).multiplyScalar(t1[0]).addScaledVector(b, t2[0]), B.copy(a).multiplyScalar(t1[1]).addScaledVector(b, t2[1])
      const k = 1 / sqrt(max(T.lengthSq(), B.lengthSq(), 1e-20)); T.multiplyScalar(k), B.multiplyScalar(k)
      // Closest fine surface along the normal, outwards or inwards, that looks the same way.
      let best = null, far = 1e9
      for (const s of [1, -1]) {
        ray.origin.copy(q).addScaledVector(n, -s * 0.004), ray.direction.copy(n).multiplyScalar(s)
        const h = near.raycastFirst(ray, THREE.DoubleSide, 0, 0.35)
        if (h && h.distance < far && h.face.normal.dot(n) > 0.05) best = h, far = h.distance
      }
      if (best) {
        const i = [best.face.a, best.face.b, best.face.c] // numbers of points, which the tree does not change
        spot.copy(best.point), A0.fromArray(hi.pos, i[0] * 3), A1.fromArray(hi.pos, i[1] * 3), A2.fromArray(hi.pos, i[2] * 3)
        THREE.Triangle.getBarycoord(spot, A0, A1, A2, bary)
        for (let e = 0; e < 3; e++) w3[e] = hn[i[0] * 3 + e] * bary.x + hn[i[1] * 3 + e] * bary.y + hn[i[2] * 3 + e] * bary.z
        H.set(...w3).normalize()
      } else H.copy(n), spot.copy(q)
      // H = x·T + y·B + z·n
      const det = T.dot(cr.crossVectors(B, n)) || 1e-9
      const hx = H.dot(cr.crossVectors(B, n)) / det, hy = T.dot(cr.crossVectors(H, n)) / det, hz = max(0.08, T.dot(cr.crossVectors(B, H)) / det)
      const l = hypot(hx, hy, hz), at = (y * bw + x) * 8
      sum[at] += hx / l, sum[at + 1] += hy / l, sum[at + 2] += 1, sum[at + 3] += spot.x, sum[at + 4] += spot.y, sum[at + 5] += spot.z
      if (sum[at + 6]) return // light: once per texel is enough
      let open = 0, tot = 0
      for (const d of dirs) {
        const g = d[0] * H.x + d[1] * H.y + d[2] * H.z
        if (g <= 0.03) continue
        ray.origin.copy(spot).addScaledVector(H, 0.012), ray.direction.set(d[0], d[1], d[2])
        const h = all.raycastFirst(ray, THREE.DoubleSide, 0, reach)
        tot += g, open += h ? g * smooth(0.15, 1, h.distance / reach) * 0.8 : g
      }
      sum[at + 6] = 1, sum[at + 7] = open / (tot || 1)
    })
  }
  const A = new Uint8Array(bw * bh * 4), N = new Uint8Array(bw * bh * 4), full = new Uint8Array(bw * bh)
  let mean = 0, count = 0
  for (let i = 0; i < bw * bh; i++) {
    const c = sum[i * 8 + 2]
    if (!c) continue
    full[i] = 1
    const ao = clamp(sum[i * 8 + 7], 0, 1), s = stone(sum[i * 8 + 3] / c, sum[i * 8 + 4] / c, sum[i * 8 + 5] / c)
    // Dust and soot stay in the drill holes, rain and hands keep the high parts pale.
    const k = smooth(0.62, 0.12, ao) * 0.62, p = smooth(0.7, 1, ao) * 0.05
    for (let e = 0; e < 3; e++) A[i * 4 + e] = clamp(s[e] * (1 - k + k * dirt[e]) * (0.97 + p), 0, 255)
    A[i * 4 + 3] = clamp((rough + k * 0.25) * 255, 0, 255)
    N[i * 4] = clamp(round(127.5 + (sum[i * 8] / c) * 127.5), 0, 255), N[i * 4 + 1] = clamp(round(127.5 + (sum[i * 8 + 1] / c) * 127.5), 0, 255), N[i * 4 + 2] = clamp(0.06 + ao * 0.94, 0, 1) * 255, N[i * 4 + 3] = 128
    mean += ao, count++
  }
  // Between the charts and in the margin: colour of the nearest edge, its normal for a few texels, then flat. Coarser mip levels then mix in nothing foreign.
  let open = [], next, step = 0
  for (let i = 0; i < bw * bh; i++) if (full[i]) open.push(i)
  while (open.length) {
    next = [], step++
    for (const i of open) { const x = i % bw, y = floor(i / bw); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v, j = Y * bw + X; if (X < 0 || Y < 0 || X >= bw || Y >= bh || full[j]) continue; full[j] = 1; for (let e = 0; e < 4; e++) A[j * 4 + e] = A[i * 4 + e], N[j * 4 + e] = e < 2 && step > CARRY ? 128 : N[i * 4 + e]; next.push(j) } }
    open = next
  }
  return { a: A, n: N, open: mean / count, used: count / (bw * bh) }
}

/** The whole capital from its wedge: copies, then the hand of the carver (`warp`: how far it strays; joints above and below stay flat). */
export function whole({ P, N, UV, I }, sym, H, { warp = 0.014, seed = 5, sheet = 2048 } = {}) {
  const wx = noise3(seed), wy = noise3(seed + 1), wz = noise3(seed + 2), pos = [], nor = [], uv = [], idx = [], n = P.length / 3
  copies[sym].forEach((c, k) => {
    const flip = c[0] * c[3] - c[1] * c[2] < 0
    for (let i = 0; i < n; i++) {
      const X = c[0] * P[i * 3] + c[1] * P[i * 3 + 2], Y = P[i * 3 + 1], Z = c[2] * P[i * 3] + c[3] * P[i * 3 + 2], e = warp * clamp(min(Y, H - Y) * 5, 0, 1)
      pos.push(X + e * wx(X * 1.6 + 7, Y * 1.6, Z * 1.6), Y + e * wy(X * 1.6, Y * 1.6 + 3, Z * 1.6), Z + e * wz(X * 1.6, Y * 1.6, Z * 1.6 + 5))
      nor.push(c[0] * N[i * 3] + c[1] * N[i * 3 + 2], N[i * 3 + 1], c[2] * N[i * 3] + c[3] * N[i * 3 + 2]), uv.push(UV[i * 2] / sheet, UV[i * 2 + 1] / sheet)
    }
    for (let i = 0; i < I.length; i += 3) idx.push(k * n + I[i], k * n + I[i + (flip ? 2 : 1)], k * n + I[i + (flip ? 1 : 2)])
  })
  return { pos, nor, uv, idx }
}
