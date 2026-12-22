// Figures for the reliefs of the Golden Gate propylon, and the bronze elephants on its arch. Simplified shapes that read from the road.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, max, min, sin } from '../../kit/geom.js'

/** Limbs as tapering rods in the XY plane, flattened to low relief. p: joints on a figure of height 1 standing on y = 0. */
const POSES = {
  stand: { head: [0.01, 0.92], neck: [0, 0.83], chest: [0, 0.7], hip: [0.01, 0.5], eL: [-0.17, 0.64], hL: [-0.14, 0.48], eR: [0.17, 0.66], hR: [0.27, 0.8], kL: [-0.06, 0.27], fL: [-0.08, 0.02], kR: [0.09, 0.28], fR: [0.12, 0.02] },
  fight: { head: [0.06, 0.88], neck: [0.03, 0.8], chest: [0, 0.68], hip: [-0.04, 0.47], eL: [-0.2, 0.78], hL: [-0.27, 0.96], eR: [0.2, 0.68], hR: [0.36, 0.62], kL: [-0.22, 0.27], fL: [-0.34, 0.02], kR: [0.16, 0.3], fR: [0.17, 0.02] },
  kneel: { head: [0.1, 0.72], neck: [0.05, 0.64], chest: [0.02, 0.53], hip: [-0.03, 0.33], eL: [-0.13, 0.5], hL: [0.02, 0.42], eR: [0.2, 0.52], hR: [0.34, 0.58], kL: [-0.13, 0.06], fL: [-0.36, 0.05], kR: [0.2, 0.33], fR: [0.21, 0.02] },
  recline: { head: [-0.38, 0.5], neck: [-0.33, 0.42], chest: [-0.25, 0.33], hip: [-0.02, 0.2], eL: [-0.42, 0.24], hL: [-0.5, 0.12], eR: [-0.12, 0.42], hR: [0.04, 0.38], kL: [0.24, 0.3], fL: [0.46, 0.12], kR: [0.2, 0.18], fR: [0.5, 0.08] },
  sit: { head: [-0.03, 0.82], neck: [-0.04, 0.73], chest: [-0.05, 0.6], hip: [-0.09, 0.38], eL: [-0.2, 0.52], hL: [-0.1, 0.42], eR: [0.1, 0.56], hR: [0.24, 0.62], kL: [0.12, 0.4], fL: [0.1, 0.05], kR: [0.17, 0.36], fR: [0.24, 0.02] },
}
const rod = (g, a, b, r0, r1, seg = 9) => g.tube([[a[0], a[1], a[2] ?? 0], [b[0], b[1], b[2] ?? 0]], r0, { seg, end: r1 })
/** Limb with a swell of muscle and rounded ends. */
const limb = (g, a, b, r0, r1, swell = 1.18, seg = 9) => {
  const m = [lerp(a[0], b[0], 0.38), lerp(a[1], b[1], 0.38)], r = lerp(r0, r1, 0.38) * swell
  g.ball(a[0], a[1], 0, r0 * 1.02, { seg })
  rod(g, a, m, r0, r, seg)
  rod(g, m, b, r, r1, seg)
  g.ball(b[0], b[1], 0, r1 * 1.05, { seg })
}
export function figure(g, x, y, h, pose, { flip = 1, dress = false, seg = 10, club = false, cloak = !dress } = {}) {
  const J = Object.fromEntries(Object.entries(POSES[pose]).map(([k, [a, b]]) => [k, [a * h * flip, b * h]])), k = h
  g.at(x, y, 0, 0, () => {
    // Head with hair, neck
    g.ball(J.head[0], J.head[1], 0.01, 0.06 * k, { seg: 12, sy: 1.25 })
    g.ball(J.head[0] - flip * 0.012 * k, J.head[1] + 0.022 * k, 0, 0.066 * k, { seg: 10, sy: 1.05 })
    rod(g, J.neck, J.head, 0.038 * k, 0.034 * k, 8)
    // Trunk: hips, waist, ribs, shoulders
    const waist = [lerp(J.hip[0], J.chest[0], 0.45), lerp(J.hip[1], J.chest[1], 0.45)]
    g.ball(J.hip[0], J.hip[1], 0, 0.098 * k, { seg })
    rod(g, J.hip, waist, 0.096 * k, 0.08 * k, seg)
    rod(g, waist, J.chest, 0.08 * k, 0.112 * k, seg)
    g.ball(J.chest[0], J.chest[1], 0.012 * k, 0.116 * k, { seg })
    rod(g, J.chest, J.neck, 0.112 * k, 0.05 * k, seg)
    for (const s of ['L', 'R']) {
      const e = (s === 'L' ? -1 : 1) * flip, sh = [lerp(J.chest[0], J.neck[0], 0.55) + e * 0.1 * k, lerp(J.chest[1], J.neck[1], 0.55)]
      rod(g, [lerp(J.chest[0], J.neck[0], 0.7), lerp(J.chest[1], J.neck[1], 0.7)], sh, 0.05 * k, 0.05 * k, 8)
      limb(g, sh, J['e' + s], 0.05 * k, 0.036 * k)
      limb(g, J['e' + s], J['h' + s], 0.037 * k, 0.026 * k, 1.12)
      g.ball(J['h' + s][0], J['h' + s][1], 0, 0.034 * k, { seg: 7 })
      const hp = [J.hip[0] + e * 0.045 * k, J.hip[1] - 0.02 * k]
      limb(g, hp, J['k' + s], 0.074 * k, 0.048 * k)
      limb(g, J['k' + s], J['f' + s], 0.047 * k, 0.028 * k, 1.25)
      g.at(J['f' + s][0] + flip * 0.03 * k, J['f' + s][1] + 0.005 * k, 0.01, 0, () => g.ball(0, 0, 0, 0.055 * k, { seg: 8, sy: 0.42 }))
    }
    // Folds: a long dress, or a cloak hanging from the arm.
    if (dress) {
      const a = min(J.kL[0], J.kR[0]), b = max(J.kL[0], J.kR[0]), w = 0.1 * k, y0 = min(J.fL[1], J.fR[1]) + 0.035 * k
      for (let i = 0; i < 11; i++) {
        const u = i / 10, top = [J.hip[0] + (u - 0.5) * 0.2 * k, J.hip[1] + 0.09 * k], low = [lerp(a - w, b + w, u), y0 + 0.012 * k * sin(i * 2.6)], mid = [lerp(top[0], low[0], 0.45) + (u - 0.5) * 0.07 * k, lerp(top[1], low[1], 0.45), (i % 2) * 0.03 * k]
        g.tube([[top[0], top[1], 0.02 * k], mid, [low[0], low[1], (i % 2) * 0.035 * k]], 0.022 * k, { seg: 6, end: 0.03 * k })
      }
      for (let i = 0; i < 4; i++) g.tube([[J.chest[0] - 0.1 * k * flip, J.chest[1] + (0.05 - i * 0.045) * k, 0.06 * k], [J.chest[0], J.chest[1] + (0.0 - i * 0.05) * k, 0.11 * k], [J.chest[0] + 0.1 * k * flip, J.chest[1] + (0.06 - i * 0.045) * k, 0.06 * k]], 0.016 * k, { seg: 5 })
    } else if (cloak) {
      const q = J.eL
      for (let i = 0; i < 6; i++) g.tube([[lerp(J.neck[0], q[0], 0.35 + i * 0.13), lerp(J.neck[1], q[1], 0.35 + i * 0.13), -0.02], [q[0] - flip * (0.03 + i * 0.012) * k, q[1] - 0.12 * k, -0.01], [q[0] - flip * (0.02 + i * 0.02) * k, q[1] - (0.24 + 0.03 * sin(i * 2)) * k, 0]], 0.017 * k, { seg: 5, end: 0.022 * k })
    }
    if (club) {
      const d = [J.hL[0] + 0.32 * k * flip, J.hL[1] + 0.13 * k]
      rod(g, J.hL, d, 0.02 * k, 0.045 * k, 8)
      g.ball(d[0], d[1], 0, 0.047 * k, { seg: 8 })
    }
  })
}
/** Four-footed animal of length l facing +X. */
export function beast(g, x, y, l, { flip = 1, legs = 0.42, neck = 0.3, wing = false, mane = false, rear = 0 } = {}) {
  g.at(x, y, 0, 0, () => {
    const X = (v) => v * l * flip, L = legs * l, up = rear * l
    rod(g, [X(-0.32), L], [X(-0.05), L + up * 0.4 - 0.015 * l], 0.135 * l, 0.118 * l, 10)
    rod(g, [X(-0.05), L + up * 0.4 - 0.015 * l], [X(0.28), L + up], 0.118 * l, 0.15 * l, 10)
    g.ball(X(-0.32), L, 0, 0.145 * l, { seg: 10 })
    g.ball(X(0.28), L + up, 0, 0.157 * l, { seg: 10 })
    g.ball(X(0.44), L + up + neck * l + 0.02 * l, 0, 0.078 * l, { seg: 8 })
    for (const e of [-0.02, 0.03]) rod(g, [X(0.42 + e), L + up + neck * l + 0.06 * l], [X(0.41 + e), L + up + neck * l + 0.14 * l], 0.022 * l, 0.006 * l, 5)
    if (mane) for (let i = 0; i < 9; i++) g.ball(X(0.37 + 0.11 * cos(i * 0.7)), L + up + neck * l * 0.75 + 0.12 * l * sin(i * 0.7), 0.02, 0.06 * l, { seg: 6 })
    rod(g, [X(0.32), L + up + 0.04 * l], [X(0.46), L + up + neck * l], mane ? 0.15 * l : 0.1 * l, 0.07 * l, 7)
    rod(g, [X(0.44), L + up + neck * l + 0.02 * l], [X(0.62), L + up + neck * l - 0.05 * l], 0.075 * l, 0.045 * l, 7)
    for (const [a, b, c] of [[-0.36, -0.42, 0], [-0.26, -0.2, 0], [0.24, 0.3, up], [0.34, 0.46, up * 1.4]]) {
      limb(g, [X(a), L + (a > 0 ? up : 0)], [X((a + b) / 2 + 0.03), L * 0.5 + c * 0.9], 0.072 * l, 0.038 * l, 1.1, 8)
      limb(g, [X((a + b) / 2 + 0.03), L * 0.5 + c * 0.9], [X(b), 0.02 * l + c * 0.75], 0.038 * l, 0.026 * l, 1.05, 7)
      g.ball(X(b + 0.02), 0.02 * l + c * 0.75, 0, 0.036 * l, { seg: 6, sy: 0.7 })
    }
    g.tube([[X(-0.42), L + 0.06 * l, 0], [X(-0.55), L + 0.02 * l, 0], [X(-0.58), L - 0.2 * l, 0]], 0.025 * l, { seg: 5, end: 0.03 * l })
    if (wing) for (let i = 0; i < 9; i++) g.tube([[X(0.14 - i * 0.012), L + up + 0.06 * l, 0.02], [X(0.02 - i * 0.02), L + up + (0.26 + i * 0.01) * l, 0.04], [X(-0.42 + i * 0.052), L + up + (0.24 + i * 0.05) * l, 0.01]], 0.03 * l, { seg: 6, end: 0.014 * l })
  })
}
export function tree(g, x, y, h) {
  g.tube([[x, y, 0], [x + 0.04 * h, y + 0.35 * h, 0], [x - 0.02 * h, y + 0.65 * h, 0]], 0.045 * h, { seg: 6, end: 0.03 * h })
  for (let i = 0; i < 34; i++) { const r = 0.055 + 0.2 * Math.sqrt(i / 34); g.at(x + cos(i * 2.4) * r * h, y + (0.76 + sin(i * 2.4) * r * 0.72) * h, 0, 0, () => g.ball(0, 0, 0, 0.05 * h, { seg: 6, sy: 0.55 }), { roll: i * 1.3 }) }
}
export const rock = (g, x, y, r) => { for (let i = 0; i < 7; i++) g.ball(x + (i - 3) * 0.3 * r, y + ((i * 5) % 4) * 0.13 * r - 0.1 * r, -0.05, r * (0.36 + ((i * 3) % 5) * 0.06), { seg: 7, sy: 0.8 }) }

/**
 * The twelve panels, from the descriptions of travellers (Manuel Chrysoloras, Gyllius 1544, Sir Thomas Roe's agents 1625):
 * labours of Hercules, Prometheus, Selene and Endymion, Pegasus with nymphs, Satyrs. Which one hung where is only partly known.
 */
export const panels = [
  (g) => { figure(g, -0.3, 0, 1.42, 'fight', { club: true }); beast(g, 0.5, 0, 0.85, { flip: -1, mane: true, legs: 0.36 }) },
  (g) => { rock(g, -0.55, 0.2, 0.4); figure(g, -0.35, 0.15, 1.25, 'recline'); figure(g, 0.55, 0, 1.4, 'fight', { flip: -1, club: true }) },
  (g) => { beast(g, 0, 0, 1.25, { wing: true, neck: 0.36 }); figure(g, -0.72, 0, 1.15, 'stand', { dress: true }); figure(g, 0.76, 0, 1.1, 'stand', { dress: true, flip: -1 }) },
  (g) => { rock(g, 0.35, 0.15, 0.45); figure(g, 0.3, 0.12, 1.3, 'recline', { flip: -1 }); figure(g, -0.55, 0.05, 1.42, 'stand', { dress: true }) },
  (g) => { tree(g, 0.05, 0, 1.6); figure(g, -0.55, 0, 1.4, 'stand', { club: true }); figure(g, 0.62, 0, 1.3, 'stand', { dress: true, flip: -1 }) },
  (g) => { figure(g, -0.45, 0, 1.4, 'fight', {}); figure(g, 0.42, 0, 1.36, 'fight', { flip: -1 }) },
  (g) => { figure(g, -0.42, 0, 1.4, 'stand', { club: true }); beast(g, 0.42, 0, 0.95, { legs: 0.3, neck: 0.2 }) },
  (g) => { rock(g, -0.1, 0.2, 0.42); figure(g, -0.05, 0.28, 1.2, 'sit', { dress: true }); figure(g, 0.62, 0, 1.3, 'stand', { flip: -1 }) },
  (g) => { beast(g, 0.15, 0, 1.35, { legs: 0.38, neck: 0.22, rear: 0.12 }); figure(g, -0.35, 0.1, 1.3, 'fight', { club: true }) },
  (g) => { for (const [x, p, f] of [[-0.62, 'stand', 1], [0, 'stand', -1], [0.6, 'stand', -1]]) figure(g, x, 0, 1.36, p, { dress: true, flip: f }) },
  (g) => { figure(g, -0.4, 0, 1.38, 'kneel'); figure(g, 0.42, 0, 1.4, 'stand', { flip: -1 }) },
  (g) => { tree(g, 0.62, 0, 1.5); figure(g, -0.12, 0, 1.4, 'fight', {}); beast(g, -0.55, 0, 0.6, { legs: 0.4 }) },
]
/** Framed marble panel w × h with figure relief, lower left corner at the origin, face towards +Z. */
export function panel(g, w, h, i, L) {
  const f = 0.11
  g.use(M.marble, 0xe9e2d5, 0.97).box(w / 2, 0, 0, w, h, 0.12, { bevel: L ? 0 : 0.02, skip: 'back' })
  if (L > 1) return
  g.use(M.marble, 0xf4efe5)
  for (const [x, y, a, b] of [[w / 2, 0, w, f], [w / 2, h - f, w, f], [f / 2, f, f, h - 2 * f], [w - f / 2, f, f, h - 2 * f]]) g.box(x, y, 0.09, a, b, 0.1, { bevel: L ? 0 : 0.018, skip: 'back' })
  g.use(M.marble, 0xd9d1c3, 0.72, 0.5).quad([f, f, 0.066], [w - f, f, 0.066], [w - f, h - f, 0.066], [f, h - f, 0.066])
  g.use(M.limestone, 0xfbf3e6)
  if (!L) g.at(w / 2, f + 0.03, 0.07, 0, () => panels[i % 12](g), { scale: [(w - 0.3) / 1.95, (h - 2 * f - 0.08) / 1.58, 0.6] })
}

/** Bronze elephant about 3 m tall, feet on y = 0, looking towards +Z. */
export function elephant(g, L = 0) {
  const seg = [18, 9, 5][L], q = (x, y, z, sx, sy, sz) => g.at(x, y, z, 0, () => g.ball(0, 0, 0, 1, { seg }), { scale: [sx, sy, sz] })
  g.use(M.bronze, 0xb59a72, 1.05)
  q(0, 1.95, -0.1, 0.82, 0.9, 1.35)
  q(0, 2.05, -0.85, 0.72, 0.78, 0.68)
  q(0, 2.02, 0.75, 0.74, 0.82, 0.62)
  for (const [x, z, f] of [[0.42, 0.85, 0.1], [-0.42, 0.72, -0.05], [0.42, -0.85, -0.1], [-0.42, -0.95, 0.1]]) {
    g.tube([[x, 1.75, z], [x * 1.03, 0.95, z + f], [x * 1.03, 0.3, z + f * 0.5], [x * 1.03, 0, z + f * 0.6]], 0.36, { seg: L ? 6 : 12, end: 0.24 })
    if (!L) g.cyl(x * 1.03, 0, z + f * 0.6, 0.29, 0.14, { seg: 14, top: 0.26 })
  }
  q(0, 2.62, 1.5, 0.5, 0.6, 0.52)
  for (const s of [-1, 1]) q(s * 0.17, 2.98, 1.42, 0.26, 0.26, 0.3)
  g.tube([[0, 2.55, 1.72], [0, 2.2, 2.05], [0, 1.6, 2.2], [0, 1.0, 2.18], [0, 0.62, 2.32], [0, 0.6, 2.62], [0, 0.78, 2.78]], 0.27, { seg: L ? 6 : 12, end: 0.09 })
  for (const s of [-1, 1]) {
    if (L < 2) g.use(M.marble, 0xf3ead6).tube([[s * 0.2, 2.18, 1.88], [s * 0.3, 1.86, 2.2], [s * 0.33, 1.78, 2.6], [s * 0.28, 1.9, 2.9]], 0.075, { seg: L ? 5 : 8, end: 0.02 })
    g.use(M.bronze, 0xa88d66, 0.95).at(s * 0.46, 2.6, 1.35, s * 0.95, () => g.prismY(s > 0 ? [[0, -0.5], [0.42, -0.72], [0.72, -0.2], [0.66, 0.32], [0.3, 0.5], [0, 0.36]] : [[0, -0.5], [0, 0.36], [-0.3, 0.5], [-0.66, 0.32], [-0.72, -0.2], [-0.42, -0.72]], 0.06, { bevel: 0 }))
  }
  g.use(M.bronze, 0xb59a72).tube([[0, 2.3, -1.45], [0.03, 1.7, -1.62], [0, 1.1, -1.58]], 0.06, { seg: 5, end: 0.03 })
  // Gilded harness straps.
  if (L < 2) {
    g.use(M.gilt, 0xf2dca0)
    for (const [z, a, b] of [[0.5, 0.86, 0.93], [-0.35, 0.86, 0.95]]) g.tube(Array.from({ length: 21 }, (_, i) => [a * sin((i * 2 * PI) / 20), 1.97 + b * cos((i * 2 * PI) / 20), z]), 0.035, { seg: 5, closed: true })
    g.box(0, 2.72, 0.05, 0.9, 0.12, 0.7, { bevel: 0.03 })
  }
}
