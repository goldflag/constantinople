// Work of the mosaicist and the carver: tesserae, glazed transennae, vine-scroll relief.
import { load, repeat, flatten, grade, rough, relief, fbm, addHeight, map, mean, meanRgb, clamp, mix, smooth, mod, rng, tex, quilt, resizeTex, blur, occlusion, multiplyAO, lum, sdPoly, quantiles } from './lib.mjs'
import { marble, black } from './compose-stone.mjs'

const W = 2048

/**
 * Rows of hand-set tesserae, n × n to the tile, one to each cell of the grid (the shader varies the glint per cell).
 * look(i, j, R) → { col, r, tilt, z, scan } or null for no tessera.
 */
function tesserae(t, n, look, { gap = 0.12, jitter = 0.06, turn = 0.065, wave = 0.075, seed = 1, scan, scanK = 0.5, bump = 0.0002, round = 0.0009 } = {}) {
  const p = W / n, ppm = t.ppm, R = rng(seed), wx = fbm(W, W, 5, { oct: 3, seed: seed + 1 }), wy = fbm(W, W, 5, { oct: 3, seed: seed + 2 }), edge = fbm(W, W, Math.min(512, n * 5), { oct: 2, seed: seed + 3 }), sm = scan && lum(...meanRgb(scan))
  const macro = t.macro ?? new Float32Array(W * W), glass = fbm(W, W, Math.min(400, n * 2), { oct: 3, seed: seed + 4, gain: 0.45 })
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = look(i, j, R)
    if (!c) continue
    const a = R.gauss() * turn, ca = Math.cos(a), sa = Math.sin(a), hw = (p / 2) * (1 - gap * R.range(0.75, 1.3)), hh = (p / 2) * (1 - gap * R.range(0.75, 1.3))
    const k0 = Math.floor((j + 0.5) * p) * W + Math.floor((i + 0.5) * p), cx = (i + 0.5) * p + R.gauss() * jitter * p * 0.6 + wx[k0] * wave * p, cy = (j + 0.5) * p + R.gauss() * jitter * p * 0.6 + wy[k0] * wave * p
    const q = () => R.gauss() * jitter * p
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => { x += q(); y += q(); return [x * ca - y * sa, x * sa + y * ca] })
    if (R() < 0.07) { const c = R.int(4), P = pts[c], A = pts[(c + 3) % 4], B = pts[(c + 1) % 4], e = R.range(0.2, 0.5), f = R.range(0.2, 0.5); pts.splice(c, 1, [mix(P[0], A[0], e), mix(P[1], A[1], e)], [mix(P[0], B[0], f), mix(P[1], B[1], f)]) } // a corner lost in the cutting
    const b = Math.ceil(p * 0.72), tx = R.gauss() * c.tilt, ty = R.gauss() * c.tilt, ox = R.int(W), oy = R.int(W), rr = round * ppm
    for (let y = -b; y <= b; y++) for (let x = -b; x <= b; x++) {
      const X = Math.floor(cx) + x, Y = Math.floor(cy) + y, id = mod(Y, W) * W + mod(X, W), dx = X + 0.5 - cx, dy = Y + 0.5 - cy, d = sdPoly(pts, dx, dy) + edge[id] * 0.35
      const w = clamp(d + 0.5)
      if (w <= 0) continue
      const s = scan ? 1 + (clamp(lum(scan.a[(mod(Y + oy, W) * W + mod(X + ox, W)) * 3], scan.a[(mod(Y + oy, W) * W + mod(X + ox, W)) * 3 + 1], scan.a[(mod(Y + oy, W) * W + mod(X + ox, W)) * 3 + 2]) / sm, 0.4, 1.6) - 1) * scanK : 1
      const rim = 1 - 0.16 * Math.exp(-d / (rr * 0.8))
      for (let k = 0; k < 3; k++) t.a[id * 3 + k] = mix(t.a[id * 3 + k], c.col[k] * s * rim, w)
      t.r[id] = mix(t.r[id], clamp(c.r + (s - 1) * 0.25, 0.08, 0.95), w)
      t.sx[id] *= 1 - w; t.sy[id] *= 1 - w
      const z = (c.z ?? 0) + (dx * tx + dy * ty) / ppm - round * 0.9 * Math.exp(-Math.max(0, d) / rr) + glass[id] * bump
      macro[id] = mix(macro[id], z, w)
    }
  }
  t.macro = macro
  return t
}
const finish = (t, o) => { addHeight(t, t.macro); multiplyAO(t, occlusion(t.macro, W, W, t.ppm, o)); return t }

export async function goldmosaic(m) {
  const t = tex(W, W, W / m.size, { a: [0.2, 0.16, 0.115], r: 0.95 }), leaf = repeat(await load('Metal007', { size: 0.64, ppm: W / 0.64, flat: true }), W), g = fbm(W, W, 120, { oct: 4, seed: 501, gain: 0.7 })
  t.macro = map(g.slice(), (v) => -0.0016 + v * 0.00016)
  for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) t.a[i * 3 + k] *= 1 + 0.16 * g[i]
  tesserae(t, 64, (i, j, R) => {
    const f = R(), v = R.range(0.74, 1.04), warm = R.gauss() * 0.05
    if (f < 0.022) return { col: [0.11 * v, 0.07 * v, 0.032 * v], r: R.range(0.2, 0.45), tilt: 0.1, z: -R() * 0.0004 } // leaf lost, brown glass left
    if (f < 0.09) return { col: [0.56 * v, 0.27 * v, 0.085 * v], r: R.range(0.18, 0.34), tilt: 0.13 } // thin leaf over amber
    if (f < 0.115) return { col: [0.74 * v, 0.69 * v, 0.56 * v], r: R.range(0.18, 0.3), tilt: 0.12 } // silver
    return { col: [0.93 * v, (0.6 + warm) * v, (0.225 + warm * 0.9) * v], r: R.range(0.15, 0.32), tilt: 0.135, z: R.gauss() * 0.00025 }
  }, { seed: 511, scan: leaf, scanK: 0.55, bump: 0.00011 })
  // Pinholes and rubbed spots in the leaf.
  const n = fbm(W, W, 40, { oct: 6, seed: 521, gain: 0.75 })
  for (let i = 0; i < W * W; i++) { const k = smooth(1.9, 2.7, n[i]) * 0.65; for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(t.a[i * 3 + c], [0.13, 0.08, 0.035][c], k), 0.01, 0.97); t.r[i] = mix(t.r[i], 0.5, k * 0.6) }
  return finish(t, { radii: [0.0007, 0.0016, 0.004], strength: 0.8 })
}

export async function palemosaic(m) {
  const t = tex(W, W, W / m.size, { a: [0.4, 0.365, 0.305], r: 0.95 }), scan = repeat(await load('Marble021', { size: 0.64, ppm: W / 0.64, flat: true }), W), g = fbm(W, W, 120, { oct: 4, seed: 531, gain: 0.7 })
  t.macro = map(g.slice(), (v) => -0.0012 + v * 0.00016)
  for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) t.a[i * 3 + k] *= 1 + 0.13 * g[i]
  tesserae(t, 64, (i, j, R) => {
    const f = R(), v = clamp(0.95 + R.gauss() * 0.09, 0.62, 1.16), base = f < 0.07 ? [0.4, 0.375, 0.335] : f < 0.14 ? [0.6, 0.52, 0.41] : f < 0.2 ? [0.52, 0.555, 0.55] : f < 0.235 ? [0.27, 0.25, 0.225] : [0.665, 0.64, 0.585]
    const glass = R() < 0.55
    return { col: base.map((c) => c * v), r: glass ? R.range(0.16, 0.34) : R.range(0.42, 0.7), tilt: 0.062, z: R.gauss() * 0.0002 }
  }, { seed: 541, scan, scanK: 0.8, bump: 0.00008 })
  return finish(t, { radii: [0.0007, 0.0016, 0.004], strength: 0.8 })
}

/** Marble transenna: roundels of crown glass, small ones in the corners, set 3 cm back behind a chamfer. */
export async function window(m) {
  const S = m.size, ppm = W / S, P = S / 5, t = await marble({ size: 1.6 })
  t.ppm = ppm
  for (let i = 0; i < t.sx.length; i++) { t.sx[i] = 0; t.sy[i] = 0; t.z[i] = 0; t.o[i] = 1; t.r[i] = 0.62 }
  grade(t, [0.6, 0.575, 0.52], { contrast: 0.9 })
  const n = fbm(W, W, 26, { oct: 4, seed: 551 }), w1 = fbm(W, W, 9, { oct: 4, seed: 552, gain: 0.45 }), w2 = fbm(W, W, 16, { oct: 3, seed: 553 }), chip = fbm(W, W, 30, { oct: 5, seed: 554 }), R = rng(555), z = new Float32Array(W * W), g = new Float32Array(W * W)
  const pane = {}, info = (k) => (pane[k] ??= { hue: R(), v: R.range(0.78, 1.15), ex: R.gauss() * 0.012, ey: R.gauss() * 0.012, tx: R.gauss() * 0.02, ty: R.gauss() * 0.02, f: R.range(260, 420), a: R.range(0.2, 1), r: R.gauss() * 0.0015, dx: R.gauss() * 0.0012, dy: R.gauss() * 0.0012 })
  const seeds = Array.from({ length: 900 }, () => [R() * S, R() * S, 0.0004 + 0.0011 * R() ** 2, R.range(0.5, 1)])
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, X = (x + 0.5) / ppm, Y = (y + 0.5) / ppm, a = [Math.floor(X / P), Math.floor(Y / P)], b = [Math.round(X / P) % 5, Math.round(Y / P) % 5]
    const A = info('A' + a), B = info('B' + b)
    const dx = X - (a[0] + 0.5) * P - A.dx, dy = Y - (a[1] + 0.5) * P - A.dy, ex = X - Math.round(X / P) * P - B.dx, ey = Y - Math.round(Y / P) * P - B.dy
    const dA = 0.0755 + A.r - Math.hypot(dx, dy), dB = 0.0335 + B.r - Math.hypot(ex, ey), big = dA > dB, q = big ? A : B, u = big ? dx : ex, v = big ? dy : ey
    const d = (big ? dA : dB) + n[i] * 0.00035 + Math.max(0, chip[i] - 1.9) * 0.0012 // > 0 inside the opening
    const f = smooth(0.0005, -0.0005, d - 0.0055) // the chamfer runs 5.5 mm into the opening
    const putty = smooth(0.0135, 0.007, d + 0.002 * w2[i]) * (1 - f)
    const rad = Math.hypot(u - q.ex, v - q.ey)
    g[i] = 1 - f
    const hue = q.hue < 0.62 ? [0.235, 0.31, 0.235] : q.hue < 0.85 ? [0.3, 0.31, 0.215] : [0.235, 0.3, 0.29]
    const swirl = 1 + 0.05 * w1[i] + 0.035 * Math.sin(rad * q.f + w2[i]) * q.a, dust = 0.12 * smooth(0.03, 0, d)
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(mix(hue[c] * q.v * swirl, [0.42, 0.38, 0.31][c], Math.max(dust, putty * 0.9)), t.a[i * 3 + c] * (1 - 0.18 * smooth(-0.004, 0.004, d)), f)
    t.r[i] = mix(mix(0.09 + 0.02 * w1[i] + dust * 0.5, 0.9, putty), 0.6 + 0.05 * n[i], f)
    // Frame: worn face, chamfer, then the drop to the glass.
    const face = -0.0016 * Math.exp(-Math.max(0, -d) / 0.0035) - Math.max(0, d) * 1.1 + n[i] * 0.00018 + w1[i] * 0.0004
    const glass = -0.03 + 0.003 * putty + u * q.tx + v * q.ty + 0.00055 * w1[i] + 0.00004 * Math.sin(rad * q.f + w2[i]) * q.a - 0.0009 * Math.exp(-((rad / 0.008) ** 2)) * (big ? 1 : 0)
    z[i] = mix(glass, face, f)
  }
  for (const [sx, sy, r, o] of seeds) { // bubbles
    const b = Math.ceil(r * ppm) + 1
    for (let y = -b; y <= b; y++) for (let x = -b; x <= b; x++) { const i = mod(Math.floor(sy * ppm) + y, W) * W + mod(Math.floor(sx * ppm) + x, W), d = Math.hypot(x, y * 1.4) / (r * ppm); if (d < 1 && g[i] > 0.99) { z[i] += 0.00025 * Math.sqrt(1 - d * d) * o; for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= 1 + 0.25 * (1 - d) * o } }
  }
  addHeight(t, blur(z, W, W, 0.8))
  // The wall of the opening is all but vertical: keep the slope a normal map can hold.
  for (let i = 0; i < W * W; i++) { const l = Math.hypot(t.sx[i], t.sy[i]); if (l > 2.2) { t.sx[i] *= 2.2 / l; t.sy[i] *= 2.2 / l } }
  multiplyAO(t, occlusion(z, W, W, ppm, { radii: [0.004, 0.012, 0.03], strength: 0.55 }))
  t.zRange = [-0.03, -0.003]
  return t
}

// ---- carving ------------------------------------------------------------------------------------------------------------
/**
 * Three friezes of vine scroll, 0.4 m each, between plain fillets. In every coil a rosette, a leaf or a bunch of grapes.
 * The cutting is Byzantine: flat ground, steep sides, lobes with a V-shaped channel, drill holes at the forks.
 */
export async function carved(m) {
  const S = m.size, ppm = W / S, z = new Float32Array(W * W), hole = new Float32Array(W * W), R = rng(601)
  const stamp = (x0, y0, r, f) => { const X = Math.floor(x0 * ppm), Y = Math.floor(y0 * ppm), b = Math.ceil(r * ppm) + 2; for (let y = -b; y <= b; y++) for (let x = -b; x <= b; x++) { const v = f((X + x + 0.5) / ppm - x0, (Y + y + 0.5) / ppm - y0); if (v > 0) { const i = mod(Y + y, W) * W + mod(X + x, W); if (v > z[i]) z[i] = v } } }
  const side = (d, h) => h * clamp(1 - Math.exp(-d / 0.0016)) // steep flank, soft top edge
  /** One lobe: pointed oval from (x, y) along angle a, channelled down the middle, tip curling slightly down. */
  const lobe = (x, y, a, len, wid, h, chan = 0.55) => {
    const ca = Math.cos(a), sa = Math.sin(a), bend = R.gauss() * 0.12
    stamp(x + (ca * len) / 2, y + (sa * len) / 2, len * 0.62, (dx, dy) => {
      const px = dx + (ca * len) / 2, py = dy + (sa * len) / 2, u = (px * ca + py * sa) / len, v = (-px * sa + py * ca) / len - bend * u * u
      if (u <= 0 || u >= 1) return 0
      const w = (wid / len) * Math.sin(Math.PI * u ** 0.62) ** 0.75 * 0.5, d = (w - Math.abs(v)) * len
      if (d <= 0) return 0
      const c = Math.abs(v) / w
      return side(d, h * (1 - 0.28 * u * u) * (1 - chan * (1 - smooth(0, 0.8, c)) * smooth(0, 0.25, u) * smooth(1, 0.7, u)))
    })
  }
  /** Acanthus leaf along a curved rib: pairs of broad lobes, then a terminal one, eyes drilled at the forks. */
  const leaf = (x, y, a, len, h, curl = 0, pairs = 3, fat = 1) => {
    let px = x, py = y, ang = a
    const step = (len * 0.6) / pairs, rib = [[x, y]]
    for (let k = 0; k < pairs; k++) {
      const s = [0.4, 0.46, 0.38, 0.3][k + (pairs < 3 ? 1 : 0)] * len * R.range(0.94, 1.06), w = s * 0.6 * fat
      for (const q of [-1, 1]) {
        const sp = 0.92 - k * 0.14 + R.gauss() * 0.04
        lobe(px, py, ang + q * sp, s, w, h * (0.92 - 0.04 * k), 0.6)
        drill(px + Math.cos(ang + q * sp * 0.52) * s * 0.52, py + Math.sin(ang + q * sp * 0.52) * s * 0.52, 0.0023 * Math.sqrt(len / 0.07))
      }
      px += Math.cos(ang) * step; py += Math.sin(ang) * step; ang += curl / pairs
      rib.push([px, py])
    }
    lobe(px - Math.cos(ang) * step * 0.3, py - Math.sin(ang) * step * 0.3, ang, len * 0.48, len * 0.27 * fat, h, 0.6)
    stroke(rib, 0.0036 * Math.sqrt(len / 0.07), 0.0018, h * 1.04, 0.35)
  }
  const drill = (x, y, r) => { const X = Math.floor(x * ppm), Y = Math.floor(y * ppm), b = Math.ceil(r * ppm) + 2; for (let v = -b; v <= b; v++) for (let u = -b; u <= b; u++) { const d = 1 - Math.hypot(u, v) / (r * ppm); if (d > 0) { const i = mod(Y + v, W) * W + mod(X + u, W); hole[i] = Math.max(hole[i], smooth(0, 0.45, d)) } } }
  const near = new Float32Array(W * W).fill(9)
  const stroke = (pts, r0, r1, h, groove = 0) => { // round stem through points, tapering
    const hit = []
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1], ex = bx - ax, ey = by - ay, l = Math.hypot(ex, ey) || 1e-6, ra = mix(r0, r1, k / (pts.length - 1)), rb = mix(r0, r1, (k + 1) / (pts.length - 1))
      const X = Math.floor(((ax + bx) / 2) * ppm), Y = Math.floor(((ay + by) / 2) * ppm), c = Math.ceil((l / 2 + ra) * ppm) + 2
      for (let y = -c; y <= c; y++) for (let x = -c; x <= c; x++) { const px = (X + x + 0.5) / ppm - ax, py = (Y + y + 0.5) / ppm - ay, t = clamp((px * ex + py * ey) / (l * l)), d = Math.hypot(px - ex * t, py - ey * t) / mix(ra, rb, t); if (d < 1) { const i = mod(Y + y, W) * W + mod(X + x, W); if (near[i] === 9) hit.push(i); if (d < near[i]) near[i] = d } }
    }
    for (const i of hit) { const d = near[i], v = h * (1 - d ** 2.6) ** 0.6 * (1 - groove * Math.exp(-((d / 0.24) ** 2))); if (v > z[i]) z[i] = v; near[i] = 9 }
  }
  const boss = (x, y, r, h) => stamp(x, y, r, (dx, dy) => { const d = Math.hypot(dx, dy) / r; return d < 1 ? h * Math.sqrt(1 - d * d) ** 0.8 : 0 })
  const H = S / 3, P = S / 4, Q = P / 2 // frieze height, coil pitch, coil radius
  for (let row = 0; row < 3; row++) {
    const yc = (row + 0.5) * H, ph = [0, 1, 0.5][row] * P
    // The stem is a chain of half circles, over one coil and under the next.
    const pts = []
    for (let c = 0; c < 4; c++) { const s = c % 2 ? 1 : -1, x0 = ph + c * P + Q; for (let k = 0; k < 40; k++) { const a = Math.PI * (1 - k / 40); pts.push([x0 + Math.cos(a) * Q, yc + s * Math.sin(a) * (Q - 0.004)]) } }
    pts.push([ph + S, yc])
    for (const p of pts) { p[0] += R.gauss() * 0.0002; p[1] += R.gauss() * 0.0002 }
    for (let c = 0; c < 4; c++) {
      const s = c % 2 ? 1 : -1, cx = ph + c * P + Q, cy = yc // stem passes above (s = −1) or below
      // Where the stem crosses to the next coil a shoot carries on round this one and winds inwards.
      const coil = [], turns = 1.13 + R.gauss() * 0.02, n = 90, r1 = 0.05
      for (let k = 0; k <= n; k++) { const u = k / n, r = mix(Q - 0.002, r1, u ** 0.86), a = -s * u * turns * 2 * Math.PI; coil.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]) }
      const at = (u) => { const k = Math.min(n - 1, Math.floor(u * n)), [ax, ay] = coil[k], [bx, by] = coil[k + 1]; return [ax, ay, Math.atan2(by - ay, bx - ax)] }
      const inward = -s // turning this way from the direction of travel points to the centre
      // Leaves in the ring between shoot and heart, then outside it, each following the curl.
      for (const [u, len, side0, spread, curl] of [[0.1, 0.094, 1, 0.4, 1.15], [0.27, 0.09, 1, 0.4, 1.15], [0.44, 0.08, 1, 0.42, 1.1], [0.6, 0.066, -1, 0.5, -0.6], [0.77, 0.058, -1, 0.5, -0.6], [0.93, 0.05, -1, 0.5, -0.6]]) {
        const [x, y, a] = at(u), k = inward * side0
        leaf(x + Math.cos(a + k * 1.57) * 0.005, y + Math.sin(a + k * 1.57) * 0.005, a + k * spread + R.gauss() * 0.05, len * R.range(0.95, 1.05), 0.0098, inward * Math.abs(curl) * (side0 > 0 ? 1 : 0.4), 3, 1.18)
      }
      stroke(coil, 0.0082, 0.0052, 0.0116, 0.32)
      // Heart of the coil.
      const kind = [[0, 1, 2, 1], [1, 2, 0, 2], [2, 0, 1, 0]][row][c]
      if (kind === 0) { // rosette
        const m = 7, tw = R() * 6.28
        for (let k = 0; k < m; k++) { const a = tw + (k / m) * 6.2832; lobe(cx + Math.cos(a) * 0.005, cy + Math.sin(a) * 0.005, a, 0.041, 0.028, 0.0112, 0.62); drill(cx + Math.cos(a + Math.PI / m) * 0.026, cy + Math.sin(a + Math.PI / m) * 0.026, 0.0022) }
        boss(cx, cy, 0.0092, 0.0142); drill(cx, cy, 0.0024)
      } else if (kind === 1) { // bunch of grapes hanging from two small leaves
        const rows = [3, 4, 3, 2, 1]
        rows.forEach((n, r) => { for (let k = 0; k < n; k++) boss(cx + (k - (n - 1) / 2) * 0.0152 + R.gauss() * 0.0006, cy - 0.016 + r * 0.0124 + R.gauss() * 0.0006, 0.0086, 0.0118 + R() * 0.0012) })
        for (const q of [-1, 1]) lobe(cx + q * 0.002, cy - 0.02, -Math.PI / 2 + q * 0.95, 0.034, 0.02, 0.0098, 0.6)
      } else leaf(cx - Math.cos(0.9 * s) * 0.036, cy - Math.sin(0.9 * s) * 0.036, 0.9 * s, 0.072, 0.0108, -0.35 * s, 3, 1.15)
      // Broad leaves in the triangles above and below the crossing, and a sheath over the fork.
      const fx = cx + Q
      for (const q of [-1, 1]) leaf(fx + R.gauss() * 0.002, yc + q * 0.052, (q * Math.PI) / 2 + R.gauss() * 0.05, 0.128, 0.0098, R.gauss() * 0.12, 4, 1.25)
      lobe(fx - 0.004, yc + s * 0.03, -s * 1.57, 0.062, 0.03, 0.0126, 0.5)
    }
    stroke(pts, 0.0102, 0.0102, 0.0128, 0.32)
    // Fillets between the friezes: a flat band with a groove either side.
    for (let x = 0; x < W; x++) for (let k = -Math.ceil(0.016 * ppm); k <= 0.016 * ppm; k++) { const d = 0.0125 - Math.abs(k + 0.5) / ppm, y = Math.floor(row * H * ppm) + k; if (d > 0) { const i = mod(y, W) * W + x, v = side(d, 0.0112); if (v > z[i]) z[i] = v } }
  }
  const n1 = fbm(W, W, 60, { oct: 4, seed: 611, gain: 0.6 }), n2 = fbm(W, W, 9, { oct: 5, seed: 612 }), tool = fbm(W, W, 200, { cellsY: 34, oct: 2, seed: 613 }), chip = fbm(W, W, 24, { oct: 5, seed: 614, gain: 0.6 })
  let f = new Float32Array(W * W)
  for (let i = 0; i < W * W; i++) {
    const g = smooth(0.0035, 0, z[i]) // ground
    const wear = Math.max(0, chip[i] - 1.75) * 0.0035 * smooth(0.003, 0.008, z[i])
    f[i] = Math.max(-0.0015, z[i] - wear) + g * (tool[i] * 0.00007 + n2[i] * 0.0004) + n1[i] * 0.0001 - hole[i] * 0.0055
  }
  f = blur(f, W, W, 1.1)
  const t = await marble({ size: 2.4 }), skin = tex(W, W, ppm) // the slab is 1.2 m: use a quarter of the 2.4 m marble at full sharpness
  const small = resizeTex(t, W) // 2.4 m scan read at 1.2 m keeps it seamless
  for (let i = 0; i < W * W; i++) { for (let c = 0; c < 3; c++) skin.a[i * 3 + c] = small.a[i * 3 + c]; skin.r[i] = 0.5 }
  grade(skin, [0.66, 0.635, 0.58], { contrast: 0.85 })
  addHeight(skin, f)
  for (let i = 0; i < W * W; i++) { const l = Math.hypot(skin.sx[i], skin.sy[i]); if (l > 2.6) { skin.sx[i] *= 2.6 / l; skin.sy[i] *= 2.6 / l } }
  const o = occlusion(f, W, W, ppm, { radii: [0.0015, 0.004, 0.01], strength: 0.62 }), soft = blur(f, W, W, 0.012 * ppm)
  for (let i = 0; i < W * W; i++) {
    const deep = clamp((1 - o[i]) * 0.95 + smooth(0, -0.004, f[i]) * 0.5), top = smooth(0.001, 0.005, f[i] - soft[i])
    for (let c = 0; c < 3; c++) skin.a[i * 3 + c] = clamp(skin.a[i * 3 + c] * mix(1, [0.6, 0.53, 0.43][c], deep) * (1 + 0.05 * top), 0.03, 0.84)
    skin.r[i] = clamp(0.55 + 0.25 * deep - 0.14 * top + 0.03 * n2[i], 0.25, 0.95)
  }
  return multiplyAO(skin, o)
}

// ---- portico floor --------------------------------------------------------------------------------------------------------
/** Panels of packed pebbles framed and centred by coarse tessera work in white, blue-black, brick red and ochre. */
export async function opusfloor(m) {
  const S = m.size, ppm = W / S, s = await load('pebble_cemented_floor', { ppm }), t = quilt(s, W, W, { patch: 0.9, overlap: 0.25, seed: 701, tries: 40 })
  flatten(t, 0.3, 0.6)
  relief(t, 0.9)
  grade(t, [0.34, 0.3, 0.24], { contrast: 1.1, sat: 0.8 })
  rough(t, 0.72, 0.6)
  const scan = repeat(await load('Marble021', { size: 1, ppm: W / 1, flat: true }), W), N = 200, half = N / 2, loss = fbm(W, W, 7, { oct: 5, seed: 702, gain: 0.6 })
  const C = { w: [0.6, 0.57, 0.5], k: [0.075, 0.08, 0.09], r: [0.34, 0.14, 0.095], o: [0.5, 0.35, 0.16], g: [0.2, 0.23, 0.18] }
  const code = (i, j) => {
    const x = (i % half) - half / 2 + 0.5, y = (j % half) - half / 2 + 0.5, a = Math.max(Math.abs(x), Math.abs(y)), e = half / 2 - a // rows in from the panel edge
    const odd = (Math.floor(i / half) + Math.floor(j / half)) % 2
    if (e < 2) return 'k'
    if (e < 4) return 'w'
    if (e < 13) { // a running wave of stepped diamonds
      const along = Math.abs(x) > Math.abs(y) ? y : x, q = mod(along + 0.5 * 0, 10) - 4.5, p = e - 8.5, d = Math.abs(q) + Math.abs(p)
      return d < 1.6 ? 'w' : d < 3.1 ? (odd ? 'r' : 'o') : d < 4.6 ? 'k' : 'w'
    }
    if (e < 15) return 'r'
    if (e < 16) return 'w'
    const r = Math.hypot(x, y)
    if (r < 17) { // eight-petalled rosette in a ring
      if (r > 15) return 'k'
      if (r > 13.4) return 'w'
      const th = Math.atan2(y, x), petal = Math.abs(Math.cos(th * 4)) * 11.5
      if (r < 2.6) return 'o'
      return r < petal - 1.6 ? (Math.round((th / Math.PI) * 4) % 2 ? 'r' : odd ? 'g' : 'o') : r < petal ? 'k' : 'w'
    }
    return null
  }
  t.macro = new Float32Array(W * W)
  const mask = new Float32Array(W * W), bed = [0.36, 0.315, 0.25], grit = fbm(W, W, 200, { oct: 3, seed: 703, gain: 0.8 })
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (code(Math.floor((x / W) * N), Math.floor((y / W) * N))) mask[y * W + x] = 1
  const sm = blur(mask, W, W, 1)
  for (let i = 0; i < W * W; i++) { const k = sm[i]; for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], bed[c] * (1 + 0.12 * grit[i]), k); t.r[i] = mix(t.r[i], 0.93, k); t.sx[i] *= 1 - k; t.sy[i] *= 1 - k; t.o[i] = mix(t.o[i], 1, k); t.z[i] *= 1 - k; t.macro[i] = k * (-0.0014 + grit[i] * 0.0002) }
  tesserae(t, N, (i, j, R) => {
    const c = code(i, j)
    if (!c || loss[Math.floor(((j + 0.5) / N) * W) * W + Math.floor(((i + 0.5) / N) * W)] + R.gauss() * 0.1 > 1.85 || R() < 0.004) return null
    const v = clamp(1 + R.gauss() * 0.13, 0.6, 1.35), h = R.gauss() * 0.03
    return { col: [C[c][0] * v * (1 + h), C[c][1] * v, C[c][2] * v * (1 - h)], r: R.range(0.38, 0.6), tilt: 0.022, z: R.gauss() * 0.0005 }
  }, { seed: 711, scan, scanK: 0.7, gap: 0.16, jitter: 0.055, turn: 0.07, wave: 0.12, round: 0.0014, bump: 0.0001 })
  const dirt = fbm(W, W, 4, { oct: 7, seed: 721, gain: 0.6 }), sag = fbm(W, W, 4, { oct: 3, seed: 722 })
  for (let i = 0; i < W * W; i++) { const k = smooth(0, 2.2, dirt[i]); for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * (1 - k * [0.24, 0.28, 0.34][c]), 0.02, 0.8); t.r[i] = clamp(t.r[i] + 0.16 * k, 0.2, 0.96); t.macro[i] += sag[i] * 0.002 }
  return finish(t, { radii: [0.003, 0.008], strength: 0.9 })
}
