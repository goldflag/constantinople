// Poses of people: from a few meaningful numbers (joint angles, places of hands and feet) to the matrices of all bones.
// Frame: metres, +Y up, the person faces −Z, right hand at +X. Angles in degrees.
// Every joint has a plain neutral frame (limb straight down, X to the right, palm to the thigh). The rest pose of the rig is one such pose;
// a bone's matrix is pose × rest⁻¹.
export const rad = Math.PI / 180, { sin, cos, sqrt, abs, min, max, PI, hypot, floor, atan2, acos } = Math
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
// 3×3 matrices, row-major
export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
export const mul = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o }
export const mulT = (a, b) => mul(a, [b[0], b[3], b[6], b[1], b[4], b[7], b[2], b[5], b[8]]) // a × bᵀ
export const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], appT = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]
export const Rx = (d) => { const c = cos(d * rad), s = sin(d * rad); return [1, 0, 0, 0, c, -s, 0, s, c] }, Ry = (d) => { const c = cos(d * rad), s = sin(d * rad); return [c, 0, s, 0, 1, 0, -s, 0, c] }, Rz = (d) => { const c = cos(d * rad), s = sin(d * rad); return [c, -s, 0, s, c, 0, 0, 0, 1] }
export const rot = (...m) => m.reduce(mul)
export const axis = (u, d) => { const [x, y, z] = norm(u), c = cos(d * rad), s = sin(d * rad), C = 1 - c; return [x * x * C + c, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, y * y * C + c, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, z * z * C + c] }
/** Frame whose −Y is `down` and whose X lies as near as possible to `x`. */
export const frame = (down, x) => { const Y = norm([-down[0], -down[1], -down[2]]), X = norm(add(x, Y, -dot(x, Y))), Z = cross(X, Y); return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]] }
export const minrot = (a, b) => { a = norm(a); b = norm(b); const v = cross(a, b), c = dot(a, b); if (c < -0.9999) return axis(abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], 180); const k = 1 / (1 + c); return [1 - (v[1] ** 2 + v[2] ** 2) * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[0] * v[1] * k + v[2], 1 - (v[0] ** 2 + v[2] ** 2) * k, v[1] * v[2] * k - v[0], v[0] * v[2] * k - v[1], v[1] * v[2] * k + v[0], 1 - (v[0] ** 2 + v[1] ** 2) * k] }
/** Body turn: yaw to the left, bend forwards, lean to the right. */
export const turn = (yaw = 0, bend = 0, lean = 0) => rot(Ry(yaw), Rx(-bend), Rz(-lean))
/** Twist of the rotation m about the unit vector u, degrees. */
export const twistOf = (m, u) => { const w = sqrt(max(0, 1 + m[0] + m[4] + m[8])) / 2 || 1e-6, q = [(m[7] - m[5]) / (4 * w), (m[2] - m[6]) / (4 * w), (m[3] - m[1]) / (4 * w)]; let d = 2 * atan2(dot(q, u), w) / rad; if (d > 180) d -= 360; if (d < -180) d += 360; return d }

export class Rig {
  constructor(data) {
    this.name = data.name; this.data = data; this.bones = data.bones; this.k = data.tall / 1.7
    this.ix = Object.fromEntries(data.bones.map((b, i) => [b.name, i]))
    this.H = Object.fromEntries(data.bones.map((b) => [b.name, b.head])); this.T = Object.fromEntries(data.bones.map((b) => [b.name, b.tail]))
    const { H, T } = this, L = (n) => len(sub(T[n], H[n]))
    this.thigh = L('thighR'); this.shin = L('shinR'); this.upper = L('upperarmR'); this.fore = L('forearmR') + L('twistR'); this.palm = L('handR')
    this.hipY = H.thighR[1]; this.hipX = H.thighR[0]; this.ankleY = H.footR[1]
    // Rest frames of the limbs
    const F = (this.F = {})
    for (const s of ['L', 'R']) {
      const u = sub(T['upperarm' + s], H['upperarm' + s]), f = sub(T['twist' + s], H['forearm' + s]), hinge = norm(cross(u, f)), h = sub(T['hand' + s], H['hand' + s]), side = data.side[s]
      F['upperarm' + s] = frame(u, hinge); F['forearm' + s] = frame(f, hinge)
      const Y = norm([-h[0], -h[1], -h[2]]), Z = norm(add([-side[0], -side[1], -side[2]], Y, dot(side, Y))) // −Z of the hand = the side of the index finger
      const X = cross(Y, Z); F['hand' + s] = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]
      const t = sub(T['thigh' + s], H['thigh' + s]), g = sub(T['shin' + s], H['shin' + s])
      F['thigh' + s] = frame(t, [1, 0, 0]); F['shin' + s] = frame(g, [1, 0, 0])
      // The feet of the rest pose point outwards; a foot frame looks along the foot.
      const o = sub(T['foot' + s], H['foot' + s]); this.toeOut = abs(atan2(o[0], -o[2])) / rad
      F['foot' + s] = Ry(s === 'L' ? this.toeOut : -this.toeOut)
    }
  }
}

/** Two-bone chain from a to b: position of the middle joint, bending towards `pole`. */
export function knee(a, b, l1, l2, pole) {
  let d = sub(b, a), D = len(d); const most = (l1 + l2) * 0.9995
  if (D > most) { d = norm(d).map((x) => x * most); D = most }
  D = max(D, abs(l1 - l2) + 0.01)
  const u = norm(d), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = sqrt(max(0, l1 * l1 - x * x)), p = norm(add(pole, u, -dot(pole, u)))
  return add(add(a, u, x), p, h)
}

/**
 * The pose p (all optional):
 *  hips: [x, y, z] shift from standing straight, turn: [yaw left, bend forward, lean right] of the pelvis
 *  spine, chest, neck, head: [yaw, bend, lean] relative to what is below; look: [yaw, bend, lean] of the head in the world instead of `head`
 *  jaw, L/R: { shrug, fwd, flex, abd, rot, elbow, pron, wrist, dev, curl, tips, thumb } joint angles of the arm, or
 *            { at: [x,y,z] of the wrist, in: 'world'|'chest'|'hips'|'head', pole, hand: { dir, side } (dir along the fingers, side = towards the index finger), … }
 *  legs: footL/footR: { at: ankle position in the world, yaw (out), pitch (toes up), roll, toe (bend up), knee: pole direction }
 *  prop: { m: 3×3, at } or a function (bones) => ({ m, at })
 */
export function solve(rig, p) {
  const { H, T, F, k: S } = rig, R = {}, P = {}
  const put = (n, m, at) => { R[n] = m; P[n] = at }
  const from = (parent, n) => add(P[parent], app(R[parent], sub(H[n], H[parent])))
  const hips = turn(...(p.turn ?? [0, 0, 0]))
  put('hips', hips, add(H.hips, p.hips ?? [0, 0, 0]))
  const sp = p.spine ?? [0, 0, 0], ch = p.chest ?? [0, 0, 0]
  put('spine', mul(hips, turn(sp[0] * 0.4, sp[1] * 0.5, sp[2] * 0.5)), from('hips', 'spine'))
  put('spine2', mul(R.spine, turn(sp[0] * 0.6, sp[1] * 0.5, sp[2] * 0.5)), from('spine', 'spine2'))
  put('chest', mul(R.spine2, turn(...ch)), from('spine2', 'chest'))
  let neck, head
  if (p.look) {
    const goal = turn(...p.look), rel = mul([R.chest[0], R.chest[3], R.chest[6], R.chest[1], R.chest[4], R.chest[7], R.chest[2], R.chest[5], R.chest[8]], goal)
    // Half of the way in the neck, the rest in the head.
    const w = sqrt(max(0, 1 + rel[0] + rel[4] + rel[8])) / 2, a = 2 * acos(clamp(w, -1, 1)) / rad, u = [rel[7] - rel[5], rel[2] - rel[6], rel[3] - rel[1]]
    neck = mul(R.chest, a < 0.01 ? I3 : axis(u, a * 0.48)); head = goal
  } else { neck = mul(R.chest, turn(...(p.neck ?? [0, 0, 0]))); head = mul(neck, turn(...(p.head ?? [0, 0, 0]))) }
  put('neck', neck, from('chest', 'neck')); put('head', head, from('neck', 'head'))
  put('jaw', mul(head, Rx(p.jaw ?? 0)), from('head', 'jaw'))
  for (const s of ['L', 'R']) {
    const k = s === 'R' ? 1 : -1, a = { ...(p[s] ?? {}) }
    put('clavicle' + s, rot(R.chest, Rz(k * ((a.shrug ?? 0) - (rig.slope ?? 9))), Ry(k * (a.fwd ?? 0))), from('chest', 'clavicle' + s))
    const root = from('clavicle' + s, 'upperarm' + s), base = rot(R.chest, Ry(k * (a.fwd ?? 0))) // the slope of the shoulders does not turn the arms
    let U, E, G
    if (a.at) {
      const m = { world: I3, chest: R.chest, hips: R.hips, head: R.head }[a.in ?? 'world'], o = { world: [0, 0, 0], chest: P.chest, hips: P.hips, head: P.head }[a.in ?? 'world']
      const w = add(o, app(m, a.at)), pole = app(R.chest, norm(a.pole ?? [k * 0.5, -0.55, 0.65]))
      const e = knee(root, w, rig.upper, rig.fore, pole), u = sub(e, root), f = sub(w, e)
      let hinge = cross(u, f)
      if (len(hinge) < 1e-4) hinge = cross(pole, u)
      U = frame(u, hinge); E = frame(f, hinge)
      a.wristAt = w
    } else {
      U = rot(base, Rx(a.flex ?? 0), Rz(k * (a.abd ?? 11.5)), Ry(k * (a.rot ?? 0))); E = mul(U, Rx(a.elbow ?? 12))
    }
    const fa = mulT(E, F['forearm' + s])
    if (a.hand?.dir) {
      const m = { world: I3, chest: R.chest, hips: R.hips, head: R.head }[a.hand.in ?? a.in ?? 'world'], d = app(m, a.hand.dir), g = app(m, a.hand.side)
      const Y = norm([-d[0], -d[1], -d[2]]), Z = norm(add([-g[0], -g[1], -g[2]], Y, dot(g, Y))), X = cross(Y, Z)
      G = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]
    } else G = rot(E, Ry(k * (a.pron ?? 25)), Rz(-k * (a.wrist ?? 4)), Rx(a.dev ?? 0))
    const hand = mulT(G, F['hand' + s])
    put('upperarm' + s, mulT(U, F['upperarm' + s]), root)
    put('forearm' + s, fa, from('upperarm' + s, 'forearm' + s))
    const u = norm(sub(T['twist' + s], H['forearm' + s])), rel = mul([fa[0], fa[3], fa[6], fa[1], fa[4], fa[7], fa[2], fa[5], fa[8]], hand)
    put('twist' + s, mul(fa, axis(u, twistOf(rel, u) * 0.6)), from('forearm' + s, 'twist' + s))
    put('hand' + s, hand, from('twist' + s, 'hand' + s))
    const c = a.curl ?? 0, t = a.tips ?? c, th = a.thumb ?? c * 0.4, inv = F['hand' + s]
    put('fingers' + s, mulT(mul(G, Rz(-k * c)), inv), from('hand' + s, 'fingers' + s))
    put('fingertips' + s, mulT(mul(G, Rz(-k * (c + t))), inv), from('fingers' + s, 'fingertips' + s))
    put('thumb' + s, mulT(rot(G, Rz(-k * th * 0.8), Rx(-th * 0.35)), inv), from('hand' + s, 'thumb' + s))
    // Leg
    const g = p['foot' + s] ?? {}, hip = from('hips', 'thigh' + s), out = g.yaw ?? rig.toeOut, FR = rot(Ry(-k * out), Rx(g.pitch ?? 0), Rz(-(g.roll ?? 0)))
    const at = g.at ?? H['foot' + s], n = knee(hip, at, rig.thigh, rig.shin, g.knee ?? [k * sin(out * 0.7 * rad), 0.05, -cos(out * 0.7 * rad)])
    const side = cross([0, -1, 0], g.knee ?? [k * sin(out * 0.7 * rad), 0, -cos(out * 0.7 * rad)]), dT = sub(n, hip), dS = sub(at, n)
    let hx = cross(dS, dT); if (len(hx) < 1e-3 * S || g.knee === undefined) hx = side
    put('thigh' + s, mulT(frame(dT, hx), F['thigh' + s]), hip)
    put('shin' + s, mulT(frame(dS, hx), F['shin' + s]), from('thigh' + s, 'shin' + s))
    put('foot' + s, mulT(FR, F['foot' + s]), from('shin' + s, 'foot' + s))
    put('toes' + s, mulT(mul(FR, Rx(g.toe ?? 0)), F['foot' + s]), from('foot' + s, 'toes' + s))
    R['hinge' + s] = dT; P['reach' + s] = len(sub(at, hip)) / (rig.thigh + rig.shin)
  }
  return { R, P }
}

/** World position of a point given in the rest pose, moved with bone n. */
export const at = (rig, q, n, v) => add(q.P[n], app(q.R[n], sub(v, rig.H[n])))

// ---------------------------------------------------------------- noise and keys that repeat with the clip
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** Smooth wandering between about −1 and 1 that repeats after x = 1; waves from `lo` to `hi` per loop. */
export function wander(seed, lo = 1, hi = 5) {
  const r = rng(seed + 17), w = []
  let e = 0
  for (let n = lo; n <= hi; n++) { const a = (0.5 + r()) / sqrt(n - lo + 1); e += a * a / 2; w.push([n, a, r() * 2 * PI]) }
  const s = 0.75 / sqrt(e)
  return (x) => { let v = 0; for (const [n, a, f] of w) v += a * sin(2 * PI * n * x + f); return clamp(v * s, -1.6, 1.6) }
}
/** Keys [[x, value | [values]], …] on a loop of length 1, joined by soft curves (monotone cubic, so that it never overshoots). */
export function keys(list, loop = true) {
  const n = list.length, X = list.map((k) => k[0]), many = Array.isArray(list[0][1]), D = many ? list[0][1].length : 1, V = list.map((k) => (many ? k[1] : [k[1]])), get = (i) => { const j = ((i % n) + n) % n, t = floor(i / n); return loop ? [X[j] + t, V[j]] : [X[clamp(i, 0, n - 1)], V[clamp(i, 0, n - 1)]] }
  const slope = (i, d) => { const [x0, a] = get(i - 1), [x1, b] = get(i), [x2, c] = get(i + 1), h0 = x1 - x0, h1 = x2 - x1, s0 = h0 ? (b[d] - a[d]) / h0 : 0, s1 = h1 ? (c[d] - b[d]) / h1 : 0; return s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1) }
  return (x) => {
    if (loop) { x = x - floor(x); if (x < X[0]) x += 1 } else x = clamp(x, X[0], X[n - 1])
    let i = 0; while (i < n - (loop ? 0 : 2) && get(i + 1)[0] <= x) i++
    const [x0, a] = get(i), [x1, b] = get(i + 1), h = x1 - x0 || 1, t = (x - x0) / h, o = []
    for (let d = 0; d < D; d++) { const m0 = slope(i, d) * h, m1 = slope(i + 1, d) * h, t2 = t * t, t3 = t2 * t; o.push((2 * t3 - 3 * t2 + 1) * a[d] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[d] + (t3 - t2) * m1) }
    return many ? o : o[0]
  }
}
