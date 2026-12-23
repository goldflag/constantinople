// Things people carry: public/models/figures/<id>.bin, kind 'prop', on the human rig. Every thing is modelled round the body in the first frame of the clip it goes with
// and turned back into the rest pose of its bone, so that it lies in the hand or on the shoulder exactly.
//   node people-props.mjs <rig-human.bin> [--out dir]
import fs from 'node:fs'
import { packMesh, unpack } from '../../kit/figure.js'
import { people } from '../../kit/figures/people-materials.js'
import { writeIndex } from './people.mjs'
import { rng } from '../textures/lib.mjs'
import { MeshoptSimplifier as MS } from 'three/addons/libs/meshopt_simplifier.module.js'
await MS.ready
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi < 0 ? new URL('../../public/models/figures', import.meta.url).pathname : args.splice(oi, 2)[1]
const { sin, cos, PI, hypot, max, min, round, abs } = Math, TAU = 2 * PI, file = fs.readFileSync(args[0]), rig = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)), bones = rig.head.bones, nb = bones.length, bi = (n) => bones.findIndex((b) => b.name === n)
const MAT = Object.fromEntries(people.map((m, i) => [m.name, i])), DYE = { none: 0, skin: 1, hair: 2, main: 3, second: 4, cloak: 5, leather: 6, coat: 7 }
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), len = (a) => hypot(...a), norm = (a) => { const l = len(a) || 1; return a.map((v) => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
/** Posed bones in one frame of a clip. */
function pose(clip, frame = 0) {
  const c = rig.head.clips.find((x) => x.name === clip); if (!c) throw new Error('no clip ' + clip)
  const m = rig.array(Float32Array, c.at, c.frames * nb * 12).subarray(frame * nb * 12, (frame + 1) * nb * 12), M = (b) => m.subarray(bi(b) * 12, bi(b) * 12 + 12)
  return {
    at: (b, p) => { const r = M(b); return [0, 4, 8].map((o) => r[o] * p[0] + r[o + 1] * p[1] + r[o + 2] * p[2] + r[o + 3]) }, turn: (b, p) => { const r = M(b); return [0, 4, 8].map((o) => r[o] * p[0] + r[o + 1] * p[1] + r[o + 2] * p[2]) },
    back: (b, p) => { const r = M(b), q = [p[0] - r[3], p[1] - r[7], p[2] - r[11]]; return [0, 1, 2].map((i) => r[i] * q[0] + r[4 + i] * q[1] + r[8 + i] * q[2]) }, head: (b) => { const h = bones[bi(b)].head; return [0, 4, 8].map((o) => M(b)[o] * h[0] + M(b)[o + 1] * h[1] + M(b)[o + 2] * h[2] + M(b)[o + 3]) },
  }
}
class Thing {
  constructor(p, q) { this.p = p; this.q = q; this.parts = [] } // q: 1 = finest
  n(full, least = 3) { return max(least, round(full * this.q)) }
  /** pos: points in the world of the pose, tri, uv per point; bone: name or function of the point → [[name, weight] …] */
  part(pos, tri, uv, mat, { dye = 'none', col = [255, 255, 255], bone = 'prop', flat = false } = {}) {
    if (flat) { const P = [], U = [], T = []; for (const t of tri) { T.push([P.length, P.length + 1, P.length + 2]); for (const i of t) { P.push(pos[i]); U.push(uv[i]) } } pos = P; uv = U; tri = T }
    const nor = pos.map(() => [0, 0, 0]), key = new Map(), id = pos.map((p) => { const k = p.map((v) => round(v * 1e4)).join(); if (flat) return -1; if (!key.has(k)) key.set(k, [0, 0, 0]); return key.get(k) })
    for (const [a, b, c] of tri) { const f = cross(sub(pos[b], pos[a]), sub(pos[c], pos[a])); for (const i of [a, b, c]) { const t = flat ? nor[i] : id[i]; for (let k = 0; k < 3; k++) t[k] += f[k] } }
    this.parts.push({ pos, nor: nor.map((n, i) => norm(flat ? n : id[i])), tri, uv, mat: MAT[mat], dye: DYE[dye], col: pos.map((p, i) => (typeof col === 'function' ? col(p, i) : col)), bone })
  }
  /** Turned round the axis from `at` along `up`: profile [[radius, height] …] from below; squash: width in the second direction. */
  lathe(profile, at, mat, { up = [0, 1, 0], seg = 20, squash = 1, turnBy = 0, uvr, ...o } = {}) {
    const s = this.n(seg, 5), y = norm(up), x = norm(abs(y[2]) > 0.9 ? cross([1, 0, 0], y) : cross([0, 0, 1], y).map((v) => -v)), z = cross(x, y), P = [], U = [], T = [], c = round(((uvr ?? max(...profile.map((p) => p[0]))) * TAU) / 0.1) * 0.1 || 0.1; let v = 0
    profile.forEach(([r, h], j) => { if (j) v += hypot(r - profile[j - 1][0], h - profile[j - 1][1]); for (let i = 0; i <= s; i++) { const a = (i / s) * TAU + turnBy; P.push(add(add(add(at, y, h), x, r * cos(a)), z, r * sin(a) * squash)); U.push([(i / s) * c, v]) } })
    for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i, b = a + s + 1; T.push([a, b, a + 1], [a + 1, b, b + 1]) }
    const f = T.map(([a, b, c]) => cross(sub(P[b], P[a]), sub(P[c], P[a]))), out = T.reduce((q, [a], i) => q + f[i].reduce((w, v, k) => w + v * sub(P[a], add(at, y, (profile[0][1] + profile.at(-1)[1]) / 2))[k], 0), 0)
    this.part(P, (out < 0 ? T.map(([a, b, c]) => [a, c, b]) : T).filter(([a, b, c]) => len(cross(sub(P[b], P[a]), sub(P[c], P[a]))) > 1e-9), U, mat, o)
  }
  /** Round rope, rod or handle through points. */
  tube(pts, r, mat, { seg = 7, ...o } = {}) {
    const s = this.n(seg, 3), P = [], U = [], T = []; let v = 0, x = null
    pts.forEach((p, j) => { const d = norm(sub(pts[min(j + 1, pts.length - 1)], pts[max(j - 1, 0)])); x = norm(x ? sub(x, d.map((k) => k * (x[0] * d[0] + x[1] * d[1] + x[2] * d[2]))) : cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); const z = cross(d, x); if (j) v += len(sub(p, pts[j - 1])); const R = Array.isArray(r) ? r[j] : r; for (let i = 0; i <= s; i++) { const a = (i / s) * TAU; P.push(add(add(p, x, R * cos(a)), z, R * sin(a))); U.push([(i / s) * 0.1, v]) } })
    for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i, b = a + s + 1; T.push([a, a + 1, b], [a + 1, b + 1, b]) }
    this.part(P, T, U, mat, o)
  }
  /** Lump: an ellipsoid with dents; dent(u, v) → factor. */
  lump(at, [a, b, c], mat, { seg = 16, rows = 10, dent = () => 1, tilt, ...o } = {}) {
    const s = this.n(seg, 5), m = this.n(rows, 4), P = [], U = [], T = []
    for (let j = 0; j <= m; j++) for (let i = 0; i <= s; i++) { const t = (j / m) * PI, f = (i / s) * TAU, k = dent(i === s ? 0 : f, t); let p = [a * sin(t) * cos(f) * k, -b * cos(t) * k, c * sin(t) * sin(f) * k]; if (tilt) p = tilt(p); P.push(add(at, p)); U.push([(i / s) * TAU * (a + c) / 2, (j / m) * PI * b]) }
    for (let j = 0; j < m; j++) for (let i = 0; i < s; i++) { const q = j * (s + 1) + i, r = q + s + 1; if (j) T.push([q, r, q + 1]); if (j < m - 1) T.push([q + 1, r, r + 1]) }
    this.part(P, T, U, mat, o)
  }
  box(at, [w, h, d], mat, { x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1], ...o } = {}) {
    const P = [], U = [], T = []; for (const [a, b, c, la, lb, lc] of [[x, y, z, w, h, d], [y, x, z, h, w, d], [z, x, y, d, w, h]]) for (const s of [-1, 1]) { const o0 = P.length; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(add(add(add(at, a, (s * la) / 2), b, (i * lb) / 2), c, (j * lc) / 2)); U.push([(i * lb) / 2, (j * lc) / 2]) } const n = cross(sub(P[o0 + 1], P[o0]), sub(P[o0 + 2], P[o0])), k = n[0] * a[0] + n[1] * a[1] + n[2] * a[2]; T.push(...(k * s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]).map((t) => t.map((i) => i + o0))) }
    this.part(P, T, U, mat, { ...o, flat: true })
  }
  lod(far) {
    const o = { far, pos: [], nor: [], uv: [], mat: [], dye: [], col: [], bone: [], weight: [], idx: [] }; let base = 0
    for (const p of this.parts) {
      p.pos.forEach((q, i) => {
        const w = typeof p.bone === 'function' ? p.bone(q) : [[p.bone, 1]], B = [0, 0, 0, 0], K = [0, 0, 0, 0], b = w.reduce((a, c) => (c[1] > a[1] ? c : a))[0]
        w.slice(0, 4).forEach(([n, k], j) => { B[j] = bi(n); K[j] = k })
        o.pos.push(...this.p.back(b, q)); const n0 = this.p.back(b, [0, 0, 0]); o.nor.push(...sub(this.p.back(b, p.nor[i]), n0)); o.uv.push(...p.uv[i]); o.mat.push(p.mat); o.dye.push(p.dye); o.col.push(...p.col[i]); o.bone.push(...B); o.weight.push(...K)
      })
      for (const t of p.tri) o.idx.push(...t.map((i) => i + base)); base += p.pos.length
    }
    const most = far > 1000 ? 110 : far > 22 ? 580 : 1e9 // triangles
    if (o.idx.length / 3 > most) {
      const P = Float32Array.from(o.pos), I = Uint32Array.from(o.idx), att = Float32Array.from(o.nor); let [k] = MS.simplifyWithAttributes(I, P, 3, att, 3, [0.2, 0.2, 0.2], null, most * 3, 1, ['Permissive', 'Prune']); if (k.length > most * 3 * 1.08) [k] = MS.simplifySloppy(I, P, 3, null, most * 3, 1)
      const at = new Map(), idx = [...k].map((i) => at.get(i) ?? (at.set(i, at.size), at.size - 1)), n = { pos: 3, nor: 3, uv: 2, mat: 1, dye: 1, col: 3, bone: 4, weight: 4 }; for (const q in n) { const a = []; for (const i of at.keys()) for (let c = 0; c < n[q]; c++) a.push(o[q][i * n[q] + c]); o[q] = a } o.idx = idx
    }
    const f = { pos: Float32Array, nor: Float32Array, uv: Float32Array, mat: Uint8Array, dye: Uint8Array, col: Uint8Array, bone: Uint8Array, weight: Float32Array }; for (const k in f) o[k] = f[k].from(o[k])
    return o
  }
}
const arc = (a, b, h, n, dir = [0, 1, 0]) => [...Array(n + 1)].map((_, i) => add(mix3(a, b, i / n), dir, h * sin((PI * i) / n)))
const top = (P) => P.at('head', [0, 1.712, 0.012]), grip = (P) => P.head('prop')
const WOODY = ['#ffffff', '#d9c7b0', '#b7a48c'], CLOTHS = ['#d6c9ac', '#8c7454', '#a4553c', '#4f6478', '#c0a052', '#7c8790', '#5b4a38']
const bucket = (t, at, r, h, bone, fill = true) => { t.lathe([[0.001, 0], [r * 0.86, 0], [r, h], [r * 0.93, h], [r * 0.9, h * 0.72]], at, 'wood', { seg: 18, bone, col: (p) => ((k) => [k, k, k])(p[1] - at[1] < 0.01 ? 120 : 235) }); for (const y of [0.18, 0.78]) t.lathe([[r * mix(0.865, 1.005, y - 0.05), h * y], [r * mix(0.875, 1.015, y), h * y + 0.012], [r * mix(0.865, 1.005, y + 0.06), h * y + 0.024]], at, 'steel', { seg: 18, bone, col: [150, 130, 115] }); if (fill) t.lathe([[r * 0.9, h * 0.8], [0.001, h * 0.8]], at, 'plain', { seg: 14, bone, col: [70, 82, 84] }) }
const ropesOver = (t, P, from) => { for (const [s, k] of [['L', -1], ['R', 1]]) { const h = P.at('hand' + s, bones[bi('hand' + s)].head), g = P.at('hand' + s, add(bones[bi('hand' + s)].head, sub(bones[bi('fingers' + s)].head, bones[bi('hand' + s)].head), 0.85)), sh = add(P.head('upperarm' + s), [-k * 0.075, 0.1, -0.01]); t.tube([from(k), add(sh, [0, 0.0, 0.085]), sh, add(sh, [0, -0.035, -0.1]), add(mix3(sh, g, 0.6), [0, 0, -0.05]), g], 0.008, 'straw', { seg: 5, col: [225, 205, 170], bone: (p) => (len(sub(p, g)) < 0.05 ? [['hand' + s, 1]] : [['chest', 1]]) }) } }

const THINGS = {
  'basket-head': { clip: 'walk-carry-head', clips: ['walk-carry-head', 'stand', 'stand-2', 'listen'], roles: ['woman-poor', 'porter', 'farmer', 'seller'], dyes: { second: CLOTHS }, make(t, P) {
    const c = top(P), y = c[1] + 0.022, bone = 'head', R = rng(5)
    t.lathe([[0.05, 0], [0.078, -0.012], [0.095, 0.006], [0.08, 0.024], [0.05, 0.02]], [c[0], y - 0.008, c[2]], 'linen', { dye: 'second', bone, seg: 16 })
    t.lathe([[0.001, 0], [0.165, 0], [0.185, 0.05], [0.215, 0.12], [0.235, 0.165]], [c[0], y + 0.012, c[2]], 'wicker', { bone, seg: 24, uvr: 0.19 }); t.lathe([[0.235, 0.165], [0.243, 0.175], [0.236, 0.187], [0.224, 0.178], [0.205, 0.12]], [c[0], y + 0.012, c[2]], 'wicker', { bone, seg: 24 })
    if (t.q > 0.2) for (let i = 0; i < 11; i++) { const a = i < 7 ? (i / 7) * TAU : ((i - 7) / 3) * TAU + 0.4, r = i < 7 ? 0.14 : i < 10 ? 0.065 : 0, k = R.range(170, 225), f = R() * TAU; t.lump([c[0] + r * cos(a), y + 0.165 + (i < 7 ? 0 : 0.04) + R() * 0.01, c[2] + r * sin(a)], [0.072, 0.036, 0.062], 'plain', { bone, seg: 10, rows: 6, col: (p) => { const e = 0.8 + 0.2 * sin(p[0] * 90 + f); return [k * e, k * 0.66 * e, k * 0.36 * e] } }) }
    else t.lathe([[0.21, 0.16], [0.1, 0.225], [0.001, 0.24]], [c[0], y, c[2]], 'plain', { bone, col: [190, 128, 72] })
  } },
  'bundle-head': { clip: 'walk-carry-head', clips: ['walk-carry-head', 'stand', 'stand-2', 'listen'], roles: ['woman-poor', 'woman', 'porter'], dyes: { second: CLOTHS }, make(t, P) {
    const c = top(P), dent = (f, v) => 1 + 0.05 * sin(3 * f + 1) + 0.045 * sin(5 * f + 2 * v) + 0.05 * sin(4 * v + f * 2) - 0.05 * max(0, cos(v * 2)), at = [c[0], c[1] + 0.135, c[2]]
    t.lump(at, [0.29, 0.145, 0.22], 'linen', { dye: 'second', bone: 'head', dent, seg: 26, rows: 14 })
    if (t.q > 0.4) for (const [x, z] of [[0.09, 0.02], [-0.08, 0.03], [0.02, -0.08]]) t.tube([[c[0], at[1] + 0.128, c[2]], [c[0] + x * 0.5, at[1] + 0.165, c[2] + z * 0.5], [c[0] + x, at[1] + 0.15, c[2] + z]], [0.026, 0.02, 0.006], 'linen', { dye: 'second', bone: 'head', seg: 6 })
  } },
  'amphora-shoulder': { clip: 'walk-carry-shoulder', clips: ['walk-carry-shoulder', 'stand-2'], roles: ['porter', 'water-carrier', 'sailor', 'man-poor'], dyes: {}, make(t, P) {
    // The usual wine jar of the Marmara: pear-shaped, short neck, two heavy handles.
    const s = P.head('upperarmR'), up = norm([-0.05, 0.16, -1]), at = add([s[0] + 0.055, s[1] + 0.182, s[2] + 0.02], up, -0.2), bone = 'chest', pr = [[0.001, 0], [0.05, 0.006], [0.098, 0.05], [0.127, 0.12], [0.132, 0.19], [0.118, 0.26], [0.082, 0.312], [0.047, 0.338], [0.037, 0.36], [0.036, 0.395], [0.045, 0.405], [0.043, 0.418], [0.03, 0.418], [0.026, 0.38]]
    t.lathe(pr, at, 'clay', { up, bone, seg: 24, uvr: 0.12, col: (p) => ((k) => [k, k * 0.97, k * 0.93])(215 + 30 * sin(p[1] * 31)) })
    const x = norm(cross(up, [0, 1, 0])); for (const k of [-1, 1]) t.tube([[0.036, 0.392], [0.075, 0.397], [0.097, 0.36], [0.1, 0.3], [0.094, 0.272]].map(([r, h]) => add(add(at, up, h), x, k * r)), 0.0125, 'clay', { bone, seg: 7 })
  } },
  'sack-back': { clip: 'walk-carry-back', clips: ['walk-carry-back'], roles: ['porter', 'sailor', 'man-poor', 'farmer'], dyes: { second: ['#c9bda2', '#a3947a', '#8c7a5e'] }, make(t, P) {
    const c = P.at('chest', [0, 1.315, 0.27]), y = norm(P.turn('chest', [0, 1, 0])), z = norm(P.turn('chest', [0, 0, 1])), x = cross(y, z), tilt = (p) => add(add(x.map((v) => v * p[0]), y, p[1]), z, p[2])
    t.lump(c, [0.235, 0.37, 0.165], 'homespun', { dye: 'second', bone: 'chest', tilt, seg: 26, rows: 16, dent: (f, v) => 1 + 0.035 * sin(3 * f + v * 2) + 0.03 * sin(7 * f - v * 3) + 0.05 * max(0, -cos(v)) - 0.13 * Math.exp(-(((v - 2.75) / 0.14) ** 2)) })
    t.lathe([[0.062, 0], [0.07, 0.008], [0.062, 0.016]], add(c, y, 0.338), 'straw', { up: y, bone: 'chest', seg: 12 }); ropesOver(t, P, (k) => add(add(add(c, y, 0.17), x, k * 0.15), z, -0.12))
  } },
  'firewood-back': { clip: 'walk-carry-back', clips: ['walk-carry-back'], roles: ['farmer', 'man-poor', 'porter'], dyes: {}, make(t, P) {
    const c = P.at('chest', [0, 1.30, 0.30]), y = norm(P.turn('chest', [0, 1, 0])), z = norm(P.turn('chest', [0, 0, 1])), x = cross(y, z), R = rng(9), n = t.q > 0.6 ? 34 : t.q > 0.3 ? 20 : 9, big = t.q > 0.6 ? 1 : t.q > 0.3 ? 1.35 : 2.1
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 0.165 * Math.sqrt((i + 0.5) / n), l = R.range(0.36, 0.5), o = add(add(c, y, r * 1.15 * cos(a)), z, r * sin(a)), b = [R.gauss() * 0.02, R.gauss() * 0.02], k = R.range(120, 215), w = R.range(0.012, 0.024) * big; t.tube([-1, -0.3, 0.4, 1].map((s) => add(add(add(o, x, s * l), y, b[0] * s * s + R.gauss() * 0.004), z, b[1] * s)), [w, w * 1.05, w * 0.95, w * 0.7], 'wood', { bone: 'chest', seg: 7, col: [k, k * 0.9, k * 0.8] }) }
    for (const k of [-0.2, 0.2]) t.lathe([[0.196, -0.008], [0.204, 0], [0.196, 0.008]], add(c, x, k), 'straw', { up: x, bone: 'chest', seg: 18 }); ropesOver(t, P, (k) => add(add(add(c, y, 0.17), x, k * 0.2), z, -0.09))
  } },
  'water-yoke': { clip: 'walk-carry-shoulder', clips: ['walk-carry-shoulder', 'stand-2'], roles: ['water-carrier', 'porter', 'farmer'], dyes: {}, make(t, P) {
    const s = P.head('upperarmR'), c = [s[0] - 0.02, s[1] + 0.085, s[2]], bone = 'chest', d = norm([-0.02, 0, -1])
    t.tube([-0.72, -0.4, 0, 0.4, 0.72].map((k) => add(add(c, d, k), [0, 1, 0], 0.03 - 0.10 * k * k)), [0.014, 0.018, 0.021, 0.018, 0.014], 'wood', { bone, seg: 8 })
    for (const k of [-0.68, 0.68]) { const h = add(add(c, d, k), [0, 1, 0], -0.02), b = add(h, [0, -0.74, 0]); for (const q of [-1, 1]) t.tube([h, add(b, [q * 0.128, 0.235, 0])], 0.005, 'straw', { bone, seg: 5 }); bucket(t, b, 0.135, 0.24, bone) }
  } },
  'jug-hand': { clip: 'stand', clips: ['stand', 'walk', 'walk-brisk', 'walk-old'], roles: ['woman', 'woman-poor', 'water-carrier'], dyes: {}, make(t, P) {
    const g = grip(P), up = norm([-0.17, 1, 0]), at = add(add(g, [0.062, 0, 0]), up, -0.3), ax = norm([1, 0.17, 0]), h = (r, y) => add(add(at, up, y), ax, r)
    t.lathe([[0.001, 0], [0.055, 0], [0.09, 0.05], [0.104, 0.11], [0.09, 0.17], [0.05, 0.215], [0.036, 0.24], [0.04, 0.275], [0.05, 0.29], [0.045, 0.292], [0.03, 0.25]], at, 'clay', { up, seg: 22, uvr: 0.1 })
    t.tube([h(-0.036, 0.272), h(-0.06, 0.29), h(-0.082, 0.278), h(-0.094, 0.24), h(-0.095, 0.2), h(-0.084, 0.165)], 0.0095, 'clay', { seg: 7 })
  } },
  'basket-arm': { clip: 'listen', clips: ['stand-2', 'listen', 'talk'], roles: ['woman', 'woman-poor', 'old-woman', 'man'], dyes: {}, make(t, P) {
    const e = P.head('forearmL'), w = P.head('handL'), c = mix3(e, w, 0.3), bone = 'forearmL', at = [c[0] - 0.085, c[1] - 0.285, c[2] - 0.05], R = rng(4)
    t.lathe([[0.001, 0], [0.12, 0], [0.145, 0.05], [0.165, 0.125]], at, 'wicker', { bone, seg: 22, squash: 0.78, uvr: 0.14 }); t.lathe([[0.165, 0.125], [0.173, 0.134], [0.165, 0.145], [0.155, 0.137], [0.145, 0.09]], at, 'wicker', { bone, seg: 22, squash: 0.78 })
    t.tube([[0, 0.13, 0.128], [0.03, 0.22, 0.10], [0.075, 0.296, 0.045], [0.085, 0.31, 0], [0.075, 0.296, -0.045], [0.03, 0.22, -0.10], [0, 0.13, -0.128]].map((v) => add(at, v)), 0.0085, 'wicker', { bone, seg: 6 })
    if (t.q > 0.2) for (let i = 0; i < 9; i++) { const a = (i / 8) * TAU, r = i < 8 ? 0.095 : 0, g = i % 3; t.lump(add(at, [r * cos(a), 0.115 + 0.012 * R(), r * 0.75 * sin(a)]), [0.042, 0.036, 0.04], 'plain', { bone, seg: 8, rows: 6, col: g === 0 ? [150, 60, 40] : g === 1 ? [120, 128, 60] : [196, 150, 84] }) }
  } },
  staff: { clip: 'walk-staff', clips: ['walk-staff', 'guard'], roles: ['old-man', 'monk', 'beggar', 'farmer', 'priest'], dyes: {}, make(t, P) {
    const h = bones[bi('prop')].head, w = (y, x = 0) => P.at('prop', add(h, [x, y, 0])); t.tube([w(-1.045), w(-0.7, 0.006), w(-0.35, -0.005), w(0, 0), w(0.2, 0.007), w(0.36, 0)], [0.0105, 0.012, 0.0135, 0.0145, 0.015, 0.0165], 'wood', { seg: 8, col: [190, 165, 140] }); t.lump(w(0.365), [0.024, 0.02, 0.022], 'wood', { seg: 9, rows: 6, col: [180, 155, 130] })
  } },
  'spear-shield': { clip: 'guard', clips: ['guard', 'walk-staff'], roles: ['soldier', 'guard-varangian'], dyes: { coat: ['#8a2f2a', '#2f4a66', '#b08a34', '#355a50', '#ded3bc'] }, make(t, P) {
    const h = bones[bi('prop')].head, w = (y, x = 0, z = 0) => P.at('prop', add(h, [x, y, z])), n = t.n(12, 4)
    t.tube([w(-1.045), w(-1.0), w(-0.99), w(0.2), w(1.18)], [0.004, 0.012, 0.0135, 0.0145, 0.0125], 'wood', { seg: 8, col: [205, 180, 150] }); t.tube([w(-1.05), w(-0.94)], [0.003, 0.0155], 'steel', { seg: 7 }); t.tube([w(1.1), w(1.2)], [0.0165, 0.012], 'steel', { seg: 7 })
    const A = [0, 0.012, 0.027, 0.03, 0.022, 0.0], L = [1.2, 1.225, 1.27, 1.32, 1.4, 1.48], pts = [], tri = [], uv = []; A.forEach((a, i) => { for (const [x, z] of [[-a, 0], [0, 0.006], [a, 0], [0, -0.006]]) { pts.push(w(L[i], x, z * (i === 5 ? 0 : 1))); uv.push([x, L[i]]) } if (i) for (let q = 0; q < 4; q++) { const b = (i - 1) * 4, r = (q + 1) % 4; tri.push([b + q, b + r, i * 4 + q], [b + r, i * 4 + r, i * 4 + q]) } }); t.part(pts, tri, uv, 'steel')
    // Oval shield slung on the back: painted leather over wood, iron rim and boss.
    const c = P.at('chest', [0.02, 1.20, 0.245]), y = norm(P.turn('chest', [0.16, 1, 0.02])), z = norm(P.turn('chest', [0, 0, 1])), x = cross(y, z), N = t.n(26, 8), M = t.n(6, 2), Q = [], T = [], U = [], C = []
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const r = j / M, a = (i / N) * TAU, X = 0.25 * r * cos(a), Y = 0.41 * r * sin(a) * (1 + 0.06 * sin(a)); Q.push(add(add(add(c, x, X), y, Y), z, 0.055 * (1 - r * r) - 0.35 * X * X)); U.push([X, Y]); const k = abs(r - 0.62) < 0.09 ? 0 : abs(((a / TAU) * 8) % 1 - 0.5) < 0.09 && r > 0.25 && r < 0.55 ? 0 : 1; C.push(k ? [225, 225, 225] : [255, 225, 160]) }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; if (j) T.push([a, b, a + 1]); T.push([a + 1, b, b + 1]) } const f = cross(sub(Q[T[4][1]], Q[T[4][0]]), sub(Q[T[4][2]], Q[T[4][0]])), ok = f[0] * z[0] + f[1] * z[1] + f[2] * z[2] > 0
    t.part(Q, ok ? T : T.map(([a, b, d]) => [a, d, b]), U, 'leather', { dye: 'coat', bone: 'chest', col: (p, i) => C[i] }); t.tube([...Array(N + 1)].map((_, i) => Q[M * (N + 1) + i]), 0.0065, 'steel', { bone: 'chest', seg: 5 }); t.lathe([[0.066, 0], [0.06, 0.016], [0.035, 0.036], [0.001, 0.044]], add(c, z, 0.052), 'steel', { up: z, bone: 'chest', seg: 14 })
    if (t.q > 0.4) t.tube([[0.13, 1.42, 0.13], [0.135, 1.475, 0.03], [0.09, 1.43, -0.07], [-0.02, 1.27, -0.125], [-0.14, 1.12, -0.115], [-0.2, 1.05, 0.0], [-0.15, 1.05, 0.13]].map((p) => P.at('chest', p)), 0.009, 'leather', { dye: 'leather', bone: 'chest', seg: 5 })
  } },
  'axe-long': { clip: 'guard', clips: ['guard', 'walk-staff'], roles: ['guard-varangian'], dyes: {}, make(t, P) {
    const h = bones[bi('prop')].head, w = (y, x = 0, z = 0) => P.at('prop', add(h, [x, y, z])), y0 = 0.155 // the hand holds it close under the head, so that the blade stays at the height of the chest
    t.tube([w(-1.045), w(-0.5), w(0.05), w(0.235)], [0.0145, 0.0155, 0.0155, 0.0145], 'wood', { seg: 8, col: [205, 175, 140] }); t.tube([w(-1.05), w(-1.0)], [0.013, 0.0165], 'steel', { seg: 7 })
    const e = [[0.018, 0.03, 0.02], [0.06, 0.028, 0.012], [0.115, 0.062, 0.007], [0.165, 0.118, 0.003], [0.182, 0.122, 0.0005]], p = [], T = [], U = []; e.forEach(([x, H, d], i) => { for (const [s, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(w(y0 + s * H + (s < 0 ? -0.18 * x * x * 6 : 0), q * d, -x)); U.push([x, s * H]) } if (i) for (let q = 0; q < 4; q++) { const b = (i - 1) * 4, r = (q + 1) % 4; T.push([b + q, i * 4 + q, b + r], [b + r, i * 4 + q, i * 4 + r]) } }); t.part(p, T, U, 'steel', { flat: true }); t.box(w(y0, 0, 0.008), [0.042, 0.066, 0.05], 'steel')
  } },
  broom: { clip: 'sweep', clips: ['sweep'], roles: ['woman-poor', 'man-poor', 'monk'], dyes: {}, make(t, P) {
    const h = bones[bi('prop')].head, w = (y, x = 0, z = 0) => P.at('prop', add(h, [x, y, z])), R = rng(3), n = t.q > 0.6 ? 26 : t.q > 0.3 ? 12 : 5
    t.tube([w(0.2), w(-0.3, 0.004), w(-0.98)], 0.0125, 'wood', { seg: 7, col: [195, 170, 140] }); t.lathe([[0.022, 0], [0.034, 0.03], [0.034, 0.075], [0.02, 0.1]], w(-0.96), 'straw', { up: norm(sub(w(-1), w(0))), seg: 10 })
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / n), x = r * cos(a), z = r * sin(a), k = R.range(150, 235); t.tube([w(-0.94, x * 0.02, z * 0.02), w(-1.08, x * 0.055, z * 0.04), w(-1.235 + 0.02 * R(), x * 0.105, z * 0.062)], [0.007, 0.009, 0.003].map((v) => v * (t.q > 0.6 ? 1 : 1.6)), 'plain', { seg: 4, col: [k, k * 0.8, k * 0.48] }) }
  } },
  hammer: { clip: 'hammer', clips: ['hammer'], roles: ['craftsman'], dyes: {}, make(t, P) {
    // The haft lies across the fist and points towards the thumb; the face looks where the blow goes.
    const g = grip(P), k = P.at('handR', bones[bi('handR')].head), f = P.at('fingersR', bones[bi('fingersR')].head), th = P.at('thumbR', bones[bi('thumbR')].tail ?? bones[bi('thumbR')].head), d = norm(sub(f, k)), side = norm(sub(sub(th, k), d.map((v) => v * sub(th, k).reduce((s, q, i) => s + q * d[i], 0)))), a = add(g, side, -0.09), b = add(g, side, 0.2)
    t.tube([a, g, b], [0.0135, 0.0125, 0.0105], 'wood', { seg: 8, col: [200, 170, 135] }); t.box(b, [0.036, 0.034, 0.115], 'steel', { x: cross(side, d), y: side, z: d, col: [170, 160, 150] })
  } },
  book: { clip: 'stand', clips: ['stand', 'walk'], roles: ['monk', 'priest', 'official'], dyes: { leather: ['#5a2f22', '#3b2a1f', '#6b4a30', '#7a2620'] }, make(t, P) { const g = grip(P), c = [g[0] - 0.006, g[1] - 0.085, g[2]]; t.box(c, [0.044, 0.2, 0.15], 'plain', { col: [222, 205, 168] }); for (const s of [-1, 1]) t.box(add(c, [s * 0.025, 0, 0]), [0.006, 0.208, 0.158], 'leather', { dye: 'leather' }); t.box(add(c, [0, 0, 0.078]), [0.055, 0.208, 0.006], 'leather', { dye: 'leather' }) } },
  'book-open': { clip: 'read', clips: ['read'], roles: ['monk', 'priest', 'official', 'nun'], dyes: { leather: ['#5a2f22', '#3b2a1f', '#6b4a30', '#7a2620'] }, make(t, P) {
    const h = bones[bi('prop')].head, w = (x, y, z) => P.at('prop', add(h, [x, y, z])), W = 0.15, H = 0.105, n = t.n(6, 2)
    for (const s of [-1, 1]) for (const [d, m, o, x1] of [[0.0, 'leather', { dye: 'leather' }, W + 0.006], [0.022, 'plain', { col: (p, i) => (i % 2 ? [226, 212, 178] : [226, 212, 178]) }, W]]) { const p = [], u = [], T = []; for (let i = 0; i <= n; i++) { const x = (i / n) * x1, y = d * (1 - 0.35 * (i / n) ** 3) * (i ? 1 : 0.35) + 0.012 * sin((PI * i) / n) * (d ? 1 : 0.2) + x * 0.12; for (const z of [-H, H]) { p.push(w(s * x, y, z * (d ? 1 : 1.05))); u.push([x, z]) } if (i) { const b = (i - 1) * 2; T.push(...(s > 0 ? [[b, b + 1, b + 2], [b + 1, b + 3, b + 2]] : [[b, b + 2, b + 1], [b + 1, b + 2, b + 3]])) } } t.part(p, T, u, m, o) }
  } },
  'crate-front': { clip: 'walk-carry-front', clips: ['walk-carry-front'], roles: ['porter', 'craftsman', 'sailor', 'seller'], dyes: {}, make(t, P) {
    const h = bones[bi('prop')].head, w = (x, y, z) => P.at('prop', add(h, [x, y, z])), X = sub(w(1, 0, 0), w(0, 0, 0)), Y = sub(w(0, 1, 0), w(0, 0, 0)), Z = sub(w(0, 0, 1), w(0, 0, 0)), b = (at, s, o) => t.box(w(...at), s, 'wood', { x: X, y: Y, z: Z, ...o }), R = rng(6)
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const k = R.range(185, 245); b([0, -0.07 + i * 0.075, s * 0.125], [0.44, 0.068, 0.014], { col: [k, k * 0.95, k * 0.9] }); b([s * 0.215, -0.07 + i * 0.075, 0], [0.014, 0.068, 0.24], { col: [k * 0.94, k * 0.9, k * 0.85] }) } for (const q of [-1, 1]) b([s * 0.2, 0.005, q * 0.112], [0.026, 0.235, 0.026], { col: [170, 155, 140] }) } b([0, -0.1, 0], [0.43, 0.014, 0.24])
    if (t.q > 0.2) for (let i = 0; i < 12; i++) t.lump(w(-0.155 + (i % 4) * 0.103 + 0.02 * (Math.floor(i / 4) % 2), 0.075 + R() * 0.02, -0.075 + Math.floor(i / 4) * 0.075), [0.05, 0.045, 0.045], 'plain', { seg: 8, rows: 6, col: i % 3 ? [150, 48, 34] : [176, 96, 44] })
  } },
  bucket: { clip: 'draw-water', clips: ['draw-water'], roles: ['woman', 'woman-poor', 'water-carrier'], dyes: {}, make(t, P) {
    const g = grip(P), at = [g[0], g[1] - 0.3, g[2]], hand = P.at('fingersR', bones[bi('fingersR')].head), r = 0.125, b = [g[0], g[1] - 0.005, g[2]]
    bucket(t, at, r, 0.22, 'prop'); t.tube([[-r, 0.19, 0], [-r * 0.8, 0.255, 0], [0, 0.295, 0], [r * 0.8, 0.255, 0], [r, 0.19, 0]].map((v) => add(at, v)), 0.006, 'steel', { seg: 5 })
    t.tube([b, add(b, [0, 0.03, 0]), hand], 0.0075, 'straw', { seg: 5, col: [225, 205, 170], bone: (p) => (len(sub(p, hand)) < 0.03 ? [['fingersR', 1]] : [['prop', 1]]) }); t.tube([hand, add(hand, [0.012, -0.12, 0.03]), add(hand, [0.02, -0.34, 0.035])], 0.007, 'straw', { seg: 5, col: [225, 205, 170], bone: 'fingersR' })
  } },
}
for (const [id, o] of Object.entries(THINGS)) {
  const P = pose(o.clip), lods = [[7, 1], [22, 0.55], [70, 0.3], [1e9, 0.12]].map(([far, q]) => { const t = new Thing(P, q); o.make(t, P); return t.lod(far) }), H = lods[0].pos
  const bin = packMesh({ id, rig: 'human', kind: 'prop', roles: o.roles, clips: o.clips, dyes: o.dyes, height: 1.7, radius: 0.5, owner: 'people', lods }); fs.writeFileSync(`${OUT}/${id}.bin`, bin)
  console.log(`${id.padEnd(18)} ${(bin.length / 1024).toFixed(0).padStart(4)} KB  triangles ${lods.map((l) => l.idx.length / 3).join(' / ')}`)
}
const ix = writeIndex(OUT); console.log(`index-people.json: ${ix.meshes.length} meshes`)
