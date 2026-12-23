// Clips of people for both rigs. Everything is made from published gait data (joint curves of level walking after Winter, Biomechanics and Motor
// Control of Human Movement, and Perry, Gait Analysis) and from hand-set keys; no captured motion is used.
//   import { makeRig } from './people-clips.mjs'
// Feet are placed first: while a foot stands, the point it stands on moves with the ground exactly; legs follow by inverse kinematics.
import { Rig, solve, at as place, wander, keys, clamp, mix, mix3, smooth, add, sub, app, mul, mulT, turn, Rx, Ry, Rz, rot, rad, sin, cos, PI, abs, max, min, floor, len, norm, I3, minrot, frame, hypot, sqrt } from './people-pose.mjs'
import { hang } from './people-cloth-bones.mjs'
const FPS = 30, TAU = 2 * PI, wave = (x, peak) => cos(TAU * (x - peak))

// ---------------------------------------------------------------- walking
/**
 * One foot of a walking person at phase f (0 = heel strike) → { at, pitch, toe } in the frame of the walker. g: { travel: metres per stride, stance, mid, x, strike, push, lift }
 */
function foot(rig, g, f, side) {
  const S = rig.k, H = rig.H, k = side === 'R' ? 1 : -1, A = H['foot' + side], B = H['toes' + side], tip = rig.T['toes' + side], out = g.out ?? rig.toeOut
  const back = rig.data.heel[2] - A[2] - 0.012 * S, ball = hypot(B[0] - A[0], B[2] - A[2]), drop = B[1] - A[1], toeLen = hypot(tip[0] - B[0], tip[2] - B[2]) + 0.012 * S
  const pitchKeys = g.pitchKeys, q = f - floor(f)
  const stance = (x) => {
    const p = pitchKeys(x), z = g.travel * (x - g.mid), flat = [0, A[1], z] // the ankle over the flat foot
    if (p >= 0) { const c = [0, -A[1] + 0.006 * S, back], m = Rx(p), r = app(m, c); return { y: 0.006 * S - r[1], z: z + back - r[2], p, t: 0 } }
    // Heel up: the foot turns about the ball while the toes lie on the ground; at the very end it rolls over the tip of the toes.
    const tau = min(0, p + g.roll), toe = Rx(tau), bz = z - ball, tipz = bz - toeLen, by0 = B[1], T = app(toe, [0, by0 - 0.004, toeLen]), J = tau < 0 ? [0, 0.004 + T[1], tipz + T[2]] : [0, by0, bz], r = app(Rx(p), [0, -drop, ball])
    return { y: J[1] + r[1], z: J[2] + r[2], p, t: tau - p }
  }
  let o
  if (q <= g.stance) o = stance(q)
  else {
    const a = stance(g.stance), b = stance(0), e = 1e-3, a1 = stance(g.stance - e), b1 = stance(e), D = 1 - g.stance, t = (q - g.stance) / D, p = pitchKeys(q)
    const h = (y0, y1, m0, m1) => (2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * y1 + (t ** 3 - t * t) * m1
    let z = h(a.z, b.z, ((a.z - a1.z) / e) * D * 1.15, ((b1.z - b.z) / e) * D * 0.5), y = h(a.y, b.y, ((a.y - a1.y) / e) * D * 0.55, ((b1.y - b.y) / e) * D * 0.2)
    // The lowest point of the foot keeps clear of the ground.
    const m = Rx(p), toe = mix(a.t, 4, smooth(0, 0.5, t)), m2 = mul(m, Rx(toe)), low = min(app(m, [0, -A[1] + 0.006 * S, back])[1], app(m, [0, -A[1] + 0.004, -ball])[1], app(m, [0, drop, -ball])[1] + app(m2, [0, -B[1] + 0.005, -toeLen])[1])
    const clear = g.lift * S * sin(PI * clamp(t * 1.02)) ** 0.8, need = clear - low, soft = 0.012 * S; y = need > y - soft ? (need + y + soft) / 2 + abs(need - y) / 2 * (need > y ? 1 : 0) + (need <= y ? 0 : 0) : y
    y = max(y, need)
    o = { y, z, p, t: toe }
  }
  const across = g.x * k, swing = q > g.stance ? sin((PI * (q - g.stance)) / (1 - g.stance)) * (g.round ?? 0.012) * S * k : 0
  return { at: [across + swing + sin(out * k * rad) * 0, o.y, o.z], pitch: o.p, toe: o.t, yaw: out }
}
const PITCH = (strike = 17, push = 58) => keys([[0, strike], [0.045, strike * 0.42], [0.09, 0], [0.34, 0], [0.43, -push * 0.08], [0.5, -push * 0.27], [0.565, -push * 0.63], [0.62, -push], [0.675, -push * 1.14], [0.75, -push * 0.85], [0.81, -push * 0.45], [0.87, -push * 0.06], [0.93, strike * 0.75], [0.975, strike * 1.05]])

/** A walking clip. o: { name, frames (per stride), speed, strides, … amplitudes; extra(p, x, X): changes the pose } x = phase of the right foot, X = 0…1 over the clip. */
export function walk(rig, o) {
  const S = rig.k, o2 = { strides: 4, width: 0.045, drop: 0.017, bob: 0.017, sway: 0.017, turn: 4.5, hip: 3.6, lean: 2.5, stoop: 0, arm: 17, elbow: 17, abd: 11, strike: 17, push: 58, lift: 0.016, mid: 0.24, seed: 1, look: [0, 5, 0], glance: 7, ...o }
  const { frames, strides } = o2, n = frames * strides, travel = (o2.speed * frames) / FPS
  const g = { travel, stance: 0.62, mid: o2.mid, x: o2.width * S, out: o2.out ?? 7, pitchKeys: PITCH(o2.strike, o2.push), roll: 47, lift: o2.lift, round: o2.round }
  const w = [...Array(9)].map((_, i) => wander(o2.seed * 31 + i, 1, strides + 1)), poses = [], list = []
  for (let i = 0; i < n; i++) {
    const X = i / n, x = i / frames, v = w.map((f) => f(X)), amp = 1 + v[0] * 0.09
    const yaw = o2.turn * wave(x, 0.0), lean = -o2.hip * wave(x, 0.14)
    const p = {
      hips: [(o2.sway * wave(x, 0.31) + v[1] * 0.004) * S, (-o2.drop + o2.bob * cos(2 * TAU * (x - 0.31))) * S, 0.004 * cos(2 * TAU * (x - 0.1)) * S],
      turn: [yaw + v[2] * 0.8, o2.lean * 0.6 + 1.1 * cos(2 * TAU * (x - 0.05)), lean],
      spine: [-yaw * 0.9, o2.lean * 0.5 + o2.stoop * 0.5, -lean * 0.75], chest: [-yaw * 0.95 * (o2.counter ?? 1), o2.stoop * 0.5 - 0.6 * cos(2 * TAU * (x - 0.1)), -lean * 0.3],
      look: [o2.look[0] + v[3] * o2.glance, o2.look[1] + v[4] * 2 + 0.6 * cos(2 * TAU * (x - 0.45)), o2.look[2] + v[5] * 1.2 + lean * 0.12],
      footR: foot(rig, g, x, 'R'), footL: foot(rig, g, x + 0.5, 'L'),
    }
    for (const [s, f, j] of [['R', 0.5, 6], ['L', 0, 7]]) {
      const q = wave(x, f + 0.03), e = wave(x, f + 0.08), a = o2.arm * (s === 'R' ? 1 : 0.93) * amp
      p[s] = { flex: -1.5 + o2.stoop * 0.35 + a * q, abd: o2.abd + (1 - q) * 0.8, rot: 7 + 5 * q, elbow: o2.elbow + o2.arm * 0.55 * e + v[j] * 2, pron: 30 + 6 * e, wrist: 5 + 4 * wave(x, f + 0.18), dev: -2, curl: 3 + 5 * e, fwd: 2.4 * q, shrug: 0.5 * cos(2 * TAU * (x - 0.05)) }
    }
    o2.extra?.(p, x, X, v)
    list.push(p)
  }
  settle(rig, list, (i, s) => { const q = i / frames + (s === 'L' ? 0.5 : 0), f = q - floor(q); return f < 0.56 || f > 0.93 })
  for (const p of list) poses.push(solve(rig, p))
  return { name: o2.name, fps: FPS, loop: true, speed: +(o2.speed).toFixed(3), poses, stride: +travel.toFixed(3), contact: { frames, heel: [0.05, 0.33], ball: [0.09, 0.5] }, more: o2.more, prop: o2.prop, phase: { frames, stance: 0.62 } }
}

/** Lowers the hips of a row of poses (a loop) just enough that no leg which carries weight is overstretched, without any jerk. */
export function settle(rig, list, carries, reach = 0.994) {
  const n = list.length, most = reach * (rig.thigh + rig.shin), H = rig.H
  const limit = list.map((p, i) => {
    const m = turn(...p.turn); let y = 1e9
    for (const s of ['L', 'R']) if (carries(i, s)) { const a = p['foot' + s].at, h = add(add(H.hips, [p.hips[0], 0, p.hips[2]]), app(m, sub(H['thigh' + s], H.hips))), d = most ** 2 - (a[0] - h[0]) ** 2 - (a[2] - h[2]) ** 2; y = min(y, a[1] + sqrt(max(0, d)) - h[1]) }
    return y
  })
  let y = list.map((p, i) => min(p.hips[1], limit[i]))
  for (let k = 0; k < 5; k++) { y = y.map((_, i) => { let v = 0, w = 0; for (let j = -3; j <= 3; j++) { const g = Math.exp(-j * j / 2); v += g * y[(i + j + n * 2) % n]; w += g } return v / w }); if (k < 4) y = y.map((v, i) => min(v, limit[i])) }
  list.forEach((p, i) => (p.hips = [p.hips[0], y[i], p.hips[2]]))
}

// ---------------------------------------------------------------- standing
/** Weight on one leg. side: the leg that carries; amount 0…1. Returns a pose to build on. */
export function stance(rig, o = {}) {
  const S = rig.k, side = o.side ?? 'R', k = side === 'R' ? 1 : -1, free = side === 'R' ? 'L' : 'R', a = o.amount ?? 1, H = rig.H
  const wide = o.wide ?? 0.075, fwd = o.fwd ?? 0.07, A = rig.ankleY
  return {
    hips: [k * 0.036 * a * S, (-0.008 - 0.012 * a) * S, 0.006 * S], turn: [-k * 4 * a, 1, k * -4.2 * a],
    spine: [k * 2.5 * a, 1.5, k * 3.6 * a], chest: [k * 2 * a, 1.5, k * 2.2 * a], look: [0, 4, 0],
    ['foot' + side]: { at: [k * wide * S, A, 0.012 * S], yaw: 8 }, ['foot' + free]: { at: [-k * (wide + 0.055) * S, A, (-fwd) * S], yaw: 19 },
    L: { flex: 1, abd: 12, rot: 10, elbow: 14, pron: 32, wrist: 5, curl: 4 }, R: { flex: 0, abd: 11.5, rot: 8, elbow: 17, pron: 30, wrist: 6, curl: 6 },
  }
}
/** A standing clip of `seconds`; change(p, X, v, t) alters the base pose. Breathing and small sways are always there. */
export function still(rig, o, change) {
  const n = Math.round((o.seconds ?? 8) * FPS), w = [...Array(12)].map((_, i) => wander(o.seed * 57 + i, 1, i < 4 ? 3 : 6)), breaths = Math.round((o.seconds ?? 8) / 3.8), list = []
  for (let i = 0; i < n; i++) {
    const X = i / n, v = w.map((f) => f(X)), p = (o.base ?? stance)(rig, o), b = sin(TAU * breaths * X)
    p.hips = add(p.hips, [v[0] * 0.007 * rig.k, 0, v[1] * 0.005 * rig.k]); p.turn = add(p.turn, [v[2] * 1.2, v[1] * 0.4, v[0] * 0.8])
    p.spine = add(p.spine, [v[3] * 1, -0.35 * b, -v[0] * 0.8]); p.chest = add(p.chest, [v[3] * 0.8, -0.5 * b, 0])
    p.look = add(p.look, [v[4] * 6, v[5] * 1.8, v[6] * 1.4])
    for (const s of ['L', 'R']) { const a = (p[s] ??= {}), j = s === 'L' ? 7 : 9; a.flex ??= 0; a.elbow ??= 20; a.shrug = (a.shrug ?? 0) + 0.7 * b; if (!a.at) { a.flex += v[j] * 1.1; a.elbow += v[j + 1] * 1.6 } a.curl = (a.curl ?? 4) + v[j + 1] * 2.5 }
    change?.(p, X, v, X * n / FPS)
    list.push(p)
  }
  if (o.feet !== false) settle(rig, list, () => true, 0.99)
  const poses = list.map((p) => solve(rig, p))
  return { name: o.name, fps: FPS, loop: true, speed: 0, poses, more: o.more, boxes: o.boxes, prop: o.prop, cloth: o.cloth, still: o.feet !== false }
}
const nod = (X, at, width = 0.02) => { const d = abs(((X - at + 1.5) % 1) - 0.5) / width; return d > 1 ? 0 : (1 + cos(PI * d)) / 2 }

/** Sitting on something `seat` metres high: hips over the origin, the front edge of the seat at z = −0.2. */
export const SEAT = 0.45
export function sitting(rig, o = {}) {
  const S = rig.k, y = SEAT * (rig.name === 'child' ? 0.72 : 1), A = rig.ankleY, front = -(0.02 + rig.thigh * 0.97)
  return {
    hips: [0, y + 0.098 * S - rig.hipY, 0.02], turn: [0, -9, 0], spine: [0, 14, 0], chest: [0, 8, 0], look: [0, 6, 0],
    footR: { at: [0.11 * S, A, front + 0.045 * S], yaw: 12, knee: [0.16, 0.35, -1] }, footL: { at: [-0.13 * S, A, front - 0.05 * S], yaw: 15, knee: [-0.2, 0.35, -1] },
    L: { at: [-0.12, 0.13, -0.34].map((x) => x * S), in: 'hips', pole: [-0.75, -0.6, 0.35], hand: { dir: [0.35, -0.28, -1], side: [0.9, 0.25, 0.1], in: 'hips' }, curl: 12, tips: 18 },
    R: { at: [0.13, 0.13, -0.33].map((x) => x * S), in: 'hips', pole: [0.75, -0.6, 0.35], hand: { dir: [-0.3, -0.3, -1], side: [-0.9, 0.25, 0.1], in: 'hips' }, curl: 12, tips: 16 },
  }
}
const bench = (rig) => { const y = SEAT * (rig.name === 'child' ? 0.72 : 1); return { more: { seat: +y.toFixed(3) }, boxes: [{ min: [-1, 0, -0.2 * rig.k], max: [1, y, 0.3] }] } }

function talkPose(r) {
  const S = r.k, hand = keys([[0, [0.16, -0.24, -0.27]], [0.08, [0.2, -0.1, -0.37]], [0.13, [0.26, -0.14, -0.38]], [0.18, [0.2, -0.09, -0.39]], [0.24, [0.27, -0.15, -0.36]], [0.33, [0.19, -0.22, -0.29]], [0.44, [0.17, -0.23, -0.28]], [0.5, [0.24, -0.02, -0.36]], [0.55, [0.33, -0.09, -0.36]], [0.6, [0.3, -0.05, -0.39]], [0.66, [0.34, -0.11, -0.34]], [0.76, [0.2, -0.22, -0.29]], [0.9, [0.16, -0.24, -0.27]]])
  const open = keys([[0, 0], [0.07, 1], [0.24, 0.9], [0.34, 0.1], [0.44, 0.1], [0.5, 1], [0.66, 0.85], [0.78, 0]])
  return (p, X, v) => {
    const h = hand(X), o = open(X), on = max(0, sin(TAU * X * 23) * 0.5 + 0.5) * (o > 0.05 ? 1 : 0.25) * (X > 0.8 ? 0 : 1)
    p.R = { at: h.map((x, i) => (x + v[7 + i] * 0.006) * S), in: 'chest', pole: [0.55, -0.8, 0.35], hand: { dir: [-0.42 + o * 0.25, 0.02 + o * 0.16, -1], side: [-0.45 + 0.4 * o, 0.75 - 0.05 * o, -0.1], in: 'chest' }, curl: mix(22, 5, o), tips: mix(24, 9, o), thumb: mix(10, -4, o), shrug: 1.5 * o }
    p.L = { at: [-0.13 * S, 0.12 * S, -0.165 * S], in: 'hips', pole: [-0.9, -0.3, 0.45], hand: { dir: [0.88, -0.32, -0.3], side: [0.1, 0.5, -0.8], in: 'hips' }, curl: 24, tips: 30 }
    p.look = add(p.look, [5 * o - 3, 2.5 * nod(X, 0.13) + 4 * nod(X, 0.55) + 3 * nod(X, 0.24) - 2, 2.5 * (o - 0.5)])
    p.chest = add(p.chest, [2.5 * o, 1.2 * o, 0]); p.jaw = on * 3.2 * (0.6 + 0.4 * sin(TAU * X * 9))
  }
}


// ---------------------------------------------------------------- hands that hold something
const GRIP = [0.075, 0.03] // the middle of a closed fist: along the hand from the wrist, out of the palm (metres)
/** Arm so that the fist closes round the point g. dir: along the fingers, side: towards the index finger (thumb), both in the same frame as g. */
export function hold(rig, s, g, dir, side, o = {}) {
  const k = s === 'R' ? 1 : -1, d = norm(dir), Y = [-d[0], -d[1], -d[2]], Z = norm(add([-side[0], -side[1], -side[2]], Y, side[0] * Y[0] + side[1] * Y[1] + side[2] * Y[2])), X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]]
  const at = add(add(g, d, -GRIP[0] * rig.k), X, k * GRIP[1] * rig.k)
  return { at, in: o.in ?? 'world', hand: { dir: d, side, in: o.in ?? 'world' }, curl: 62, tips: 68, thumb: 34, pole: [k * 0.6, -0.7, 0.3], ...o }
}
/** Where the fist of hand s is in a solved pose, and the turn of that hand. */
const fist = (rig, q, s = 'R') => { const m = q.R['hand' + s], f = rig.F['hand' + s], k = s === 'R' ? 1 : -1, d = [-f[1], -f[4], -f[7]], x = [f[0], f[3], f[6]]; return add(q.P['hand' + s], app(m, add(d.map((v) => v * GRIP[0] * rig.k), x, -k * GRIP[1] * rig.k))) }
/** Prop that hangs from the fist like a pendulum with a handle; swing(x) in degrees. */
const hanging = (swing = () => 0, lean = () => 0) => (q, X, rig) => ({ m: rot(Ry(yawOf(q.R.hips)), Rx(swing(X)), Rz(lean(X))), at: fist(rig, q) })
const yawOf = (m) => Math.atan2(m[2], m[0]) / rad
/** Prop whose shaft points from the fist to `tip(X)`. */
const shaft = (tip, s = 'R', roll = 0) => (q, X, rig) => { const g = fist(rig, q, s); return { m: mul(minrot([0, -1, 0], sub(tip(X, g), g)), Ry(roll)), at: g } }

// ---------------------------------------------------------------- standing poses with something to do

function talk2Pose(r) {
  const S = r.k
  const R = keys([[0, [0.13, -0.2, -0.27]], [0.06, [0.2, -0.02, -0.36]], [0.11, [0.27, -0.08, -0.36]], [0.17, [0.23, -0.0, -0.38]], [0.23, [0.3, -0.09, -0.33]], [0.32, [0.14, -0.2, -0.27]], [0.5, [0.12, -0.19, -0.28]], [0.56, [0.17, 0.05, -0.36]], [0.6, [0.17, -0.03, -0.39]], [0.64, [0.17, 0.06, -0.37]], [0.68, [0.17, -0.03, -0.39]], [0.74, [0.21, -0.02, -0.37]], [0.84, [0.13, -0.2, -0.27]]])
  const L = keys([[0, [-0.12, -0.21, -0.26]], [0.07, [-0.22, -0.06, -0.34]], [0.13, [-0.29, -0.1, -0.33]], [0.2, [-0.24, -0.06, -0.35]], [0.26, [-0.31, -0.13, -0.3]], [0.35, [-0.12, -0.21, -0.26]], [0.55, [-0.1, -0.17, -0.27]], [0.7, [-0.11, -0.16, -0.28]], [0.85, [-0.12, -0.21, -0.26]]])
  const o = keys([[0, 0], [0.06, 1], [0.24, 0.9], [0.33, 0], [0.5, 0], [0.56, 0.35], [0.7, 0.35], [0.76, 1], [0.84, 0]]), ol = keys([[0, 0], [0.07, 1], [0.26, 0.9], [0.36, 0], [0.85, 0]])
  return (p, X, v) => {
    const a = o(X), b = ol(X), speak = X < 0.86 && !(X > 0.36 && X < 0.48) ? 1 : 0
    p.R = { at: R(X).map((x, i) => (x + v[7 + i] * 0.006) * S), in: 'chest', pole: [0.6, -0.75, 0.3], hand: { dir: [-0.55 + a * 0.35, 0.05 + a * 0.22, -1], side: [-0.3 + 0.25 * a, 0.75, -0.2], in: 'chest' }, curl: mix(26, 6, a), tips: mix(28, 12, a), thumb: mix(12, -3, a), shrug: 2 * a }
    p.L = { at: L(X).map((x, i) => (x + v[9 + i] * 0.006) * S), in: 'chest', pole: [-0.6, -0.75, 0.3], hand: { dir: [0.55 - b * 0.35, 0.03 + b * 0.2, -1], side: [0.3 - 0.25 * b, 0.75, -0.2], in: 'chest' }, curl: mix(24, 6, b), tips: mix(26, 12, b), thumb: mix(12, -3, b), shrug: 2 * b }
    p.look = add(p.look, [7 * sin(TAU * X) - 2, 3 * (nod(X, 0.11) + nod(X, 0.6) + nod(X, 0.68)) - 2, 3 * (a - 0.4)]); p.chest = add(p.chest, [3 * (a - b), 1.4 * (a + b), 0]); p.hips = add(p.hips, [0.012 * sin(TAU * X) * S, 0, 0])
    p.jaw = speak * max(0, 1.6 + 1.7 * sin(TAU * X * 27) * (0.6 + 0.4 * sin(TAU * X * 7)))
  }
}
function listenPose(r) {
  const S = r.k, up = keys([[0, 1], [0.42, 1], [0.5, 0], [0.86, 0], [0.95, 1]])
  return (p, X, v) => {
    const u = up(X), rub = sin(TAU * X * 9) * (X < 0.32 ? 1 : 0)
    p.L = { at: [0.045 * S, (0.215 - 0.02 * (1 - u)) * S, -0.215 * S], in: 'hips', pole: [-0.95, -0.35, 0.2], hand: { dir: [0.93, 0.02, -0.02], side: [0, 0.75, -0.65], in: 'hips' }, curl: 26, tips: 30 }
    p.R = { at: mix3([0.02, 0.06, -0.24], [0.075, 0.135 + 0.006 * rub, -0.215], u).map((x) => x * S), in: 'chest', pole: [0.35, -1, 0.0], hand: { dir: mix3([-0.85, 0.15, 0.05], [-0.38, 0.9, 0.06], u), side: mix3([0.1, 0.8, -0.5], [-0.35, 0.05, -0.9], u), in: 'chest' }, curl: mix(24, 44, u), tips: mix(28, 40, u), thumb: mix(8, 16, u) }
    p.look = add(p.look, [-5 + 4 * sin(TAU * X), 5 * (nod(X, 0.2, 0.025) + nod(X, 0.25, 0.025) + nod(X, 0.62, 0.03) + nod(X, 0.68, 0.025)) + 2, 4 + 2 * sin(TAU * (X + 0.3))])
  }
}
function hagglePose(r) {
  const S = r.k, count = keys([[0, 0], [0.05, 1], [0.38, 1], [0.44, 0], [0.96, 0]]), open = keys([[0, 0], [0.4, 0], [0.47, 1], [0.66, 0.9], [0.74, 0], [0.96, 0]]), tap = (X) => (X > 0.05 && X < 0.38 ? abs(sin(PI * X * 24)) : 1)
  return (p, X, v) => {
    const c = count(X), o = open(X), t = tap(X)
    const rest = [0.12, -0.2, -0.26], cnt = [0.085, -0.045 + 0.05 * t, -0.33], wide = [0.33, -0.07 + 0.02 * sin(TAU * X * 14), -0.31], a = mix3(mix3(rest, cnt, c), wide, o)
    p.R = { at: a.map((x) => x * S), in: 'chest', pole: [0.7, -0.75, 0.2], hand: { dir: mix3([-0.75, -0.25 - 0.25 * c, -0.65], [0.35, 0.18, -1], o), side: mix3([-0.45, 0.35, -0.7], [0.1, 0.62, 0.35], o), in: 'chest' }, curl: mix(mix(22, 38, c), 4, o), tips: mix(mix(24, 30, c), 8, o), thumb: mix(14, -4, o), shrug: 5 * o }
    const wl = [-0.33, -0.09 + 0.015 * sin(TAU * X * 14 + 1), -0.3], cl = [-0.07, -0.115, -0.35], rl = [-0.12, -0.21, -0.25], b = mix3(mix3(rl, cl, c), wl, o)
    p.L = { at: b.map((x) => x * S), in: 'chest', pole: [-0.7, -0.75, 0.2], hand: { dir: mix3([0.6, 0.05, -0.75], [-0.35, 0.18, -1], o), side: mix3([0.5, 0.25, 0.75].map((x, i) => mix([0.3, 0.7, -0.4][i], x, c)), [-0.1, 0.62, 0.35], o), in: 'chest' }, curl: mix(14, 4, o), tips: mix(14, 8, o), thumb: mix(4, -4, o), shrug: 5 * o }
    const shake = X > 0.46 && X < 0.68 ? sin(TAU * (X - 0.46) * 14) * 8 : 0
    p.look = add(p.look, [shake, 10 * c - 3 * o + 2 * nod(X, 0.85), 3 * o]); p.chest = add(p.chest, [0, 3 * c + 2 * o, 0]); p.jaw = X < 0.72 ? max(0, 1.5 + 2 * sin(TAU * X * 25)) : 0
  }
}
/** Behind a stall whose top is 0.82 m high and begins 0.3 m in front of the body. */
function sellPose(r) {
  const S = r.k, R = keys([[0, [0.2, 0.94, -0.44]], [0.07, [0.3, 0.92, -0.56]], [0.12, [0.3, 0.91, -0.56]], [0.2, [0.1, 1.0, -0.47]], [0.27, [0.02, 0.93, -0.5]], [0.32, [0.02, 0.92, -0.5]], [0.4, [0.22, 0.95, -0.45]], [0.52, [0.25, 1.16, -0.52]], [0.58, [0.3, 1.1, -0.56]], [0.64, [0.26, 1.15, -0.53]], [0.74, [0.2, 0.95, -0.44]], [0.88, [0.23, 0.92, -0.48]]])
  const L = keys([[0, [-0.2, 0.93, -0.43]], [0.16, [-0.14, 0.93, -0.48]], [0.24, [-0.05, 0.98, -0.5]], [0.31, [-0.08, 0.93, -0.52]], [0.42, [-0.24, 0.92, -0.42]], [0.7, [-0.25, 0.91, -0.41]], [0.8, [-0.16, 0.95, -0.52]], [0.9, [-0.22, 0.92, -0.5]]])
  const busy = keys([[0, 1], [0.4, 1], [0.5, 0], [0.68, 0], [0.78, 1]])
  return (p, X, v) => {
    const b = busy(X), grab = (X > 0.09 && X < 0.3) ? 1 : 0.35
    p.turn = add(p.turn, [0, 7 * b + 2, 0]); p.spine = add(p.spine, [4 * sin(TAU * X), 6 * b + 1, 0]); p.chest = add(p.chest, [4 * sin(TAU * X), 4 * b, 0]); p.hips = add(p.hips, [0, -0.004, (0.03 * b + 0.01) * S])
    p.R = { at: R(X).map((x) => x * S), pole: [0.7, -0.6, 0.4], hand: { dir: mix3([-0.05, 0.25, -1], [-0.12, -0.55, -0.8], b), side: mix3([-0.1, 0.75, 0.3], [-0.95, 0.05, -0.1], b) }, curl: mix(6, 14 + 26 * grab, b), tips: mix(9, 20 + 22 * grab, b), thumb: mix(-3, 16, b) }
    p.L = { at: L(X).map((x) => x * S), pole: [-0.7, -0.6, 0.4], hand: { dir: [0.15, -0.5, -0.85], side: [0.95, 0.05, -0.1] }, curl: 20, tips: 24, thumb: 12 }
    p.look = [v[4] * 4 + mix(-4, -8 * sin(TAU * X), b), mix(3, 27, b), 2]; p.jaw = b < 0.3 ? max(0, 1.5 + 2 * sin(TAU * X * 26)) : 0
  }
}
function callPose(r) {
  const S = r.k, up = keys([[0, 0], [0.08, 1], [0.36, 1], [0.46, 0], [0.55, 0], [0.63, 1], [0.8, 1], [0.92, 0]]), wave2 = (X) => sin(TAU * X * 12)
  return (p, X, v) => {
    const u = up(X), shout = (X > 0.1 && X < 0.34) || (X > 0.65 && X < 0.79) ? 1 : 0
    p.R = { at: mix3([0.17, -0.2, -0.25], [0.125, 0.235, -0.215], u).map((x) => x * S), in: 'chest', pole: [0.9, -0.45, -0.05], hand: { dir: mix3([-0.5, -0.1, -1], [-0.32, 0.85, -0.3], u), side: mix3([-0.3, 0.8, -0.2], [0.25, 0.35, 0.95], u), in: 'chest' }, curl: mix(24, 14, u), tips: mix(26, 22, u), thumb: mix(10, -2, u), shrug: 3 * u }
    p.L = { at: mix3([-0.16, -0.21, -0.22], [-0.42, 0.28 + 0.03 * wave2(X), -0.22], X < 0.5 ? u : u * 0.15).map((x) => x * S), in: 'chest', pole: [-0.8, -0.6, 0.2], hand: { dir: mix3([0.5, -0.1, -1], [-0.25 + 0.2 * wave2(X), 1, -0.15], X < 0.5 ? u : u * 0.15), side: mix3([0.3, 0.8, -0.2], [0.9, 0.2, -0.3], X < 0.5 ? u : u * 0.15), in: 'chest' }, curl: mix(24, 5, X < 0.5 ? u : 0), tips: mix(26, 8, X < 0.5 ? u : 0), thumb: 0, shrug: 4 * (X < 0.5 ? u : 0) }
    p.look = [26 * (X < 0.5 ? 1 : -1) * u * 0.8, 3 - 9 * u, 0]; p.chest = add(p.chest, [6 * (X < 0.5 ? 1 : -1) * u, -4 * u, 0]); p.jaw = shout * (6 + 5 * abs(sin(TAU * X * 11)))
  }
}
/** Cross-legged on the ground. */
export function onGround(r, o = {}) {
  const S = r.k
  return {
    hips: [0, 0.118 * S - r.hipY, 0.06 * S], turn: [0, -14, 0], spine: [0, 20, 0], chest: [0, 14, 0], look: [0, 8, 0],
    footR: { at: [-0.13 * S, 0.112 * S, -0.3 * S], yaw: -52, pitch: -22, roll: 46, knee: [1.0, 0.35, -0.55] }, footL: { at: [0.1 * S, 0.106 * S, -0.41 * S], yaw: -46, pitch: -20, roll: -48, knee: [-1.0, 0.35, -0.55] },
    L: { at: [-0.22 * S, 0.2 * S, -0.33 * S], in: 'hips', pole: [-0.85, -0.5, 0.35], hand: { dir: [0.2, -0.45, -0.9], side: [0.95, 0.1, -0.1], in: 'hips' }, curl: 16, tips: 22 }, R: { at: [0.16 * S, 0.17 * S, -0.3 * S], in: 'hips', pole: [0.85, -0.5, 0.35], hand: { dir: [-0.6, -0.35, -0.8], side: [-0.8, 0.2, 0.3], in: 'hips' }, curl: 18, tips: 24 },
  }
}

const SEATED = { stiff: 0.004, close: 0.78 } // the cloth lies on the legs

export const CLIPS = {
  walk: (r) => walk(r, r.name === 'child' ? { name: 'walk', frames: 27, speed: 0.95, seed: 3, lean: 1.5, glance: 14, arm: 20, prop: hanging() } : { name: 'walk', frames: 33, speed: 1.22, seed: 1, prop: hanging((X) => 7 * cos(TAU * (X * 4 - 0.62))) }),
  'walk-brisk': (r) => walk(r, { name: 'walk-brisk', frames: 29, speed: 1.6, seed: 9, bob: 0.021, turn: 5.6, lean: 4, arm: 24, elbow: 26, strike: 20, push: 62, glance: 5, prop: hanging((X) => 9 * cos(TAU * (X * 4 - 0.62))) }),
  // Old: short, slow, wide steps, bent back, little push at the toes, hands kept in front.
  'walk-old': (r) => walk(r, { name: 'walk-old', frames: 38, speed: 0.72, seed: 11, strides: 4, width: 0.062, drop: 0.045, bob: 0.009, sway: 0.027, turn: 2.6, hip: 2.4, lean: 5, stoop: 24, arm: 8, elbow: 34, abd: 9, strike: 8, push: 36, lift: 0.009, mid: 0.27, look: [0, 11, 0], glance: 6, out: 13, counter: 0.6, prop: hanging() }),
  'walk-staff': (r) => {
    const S = r.k, L = 1.05 * S, F = 35, speed = 1.0, travel = (speed * F) / FPS, x0 = 0.36 * S, st = 0.6
    const tip = (x) => { const f = x - floor(x), z = f < st ? travel * (f - 0.3) : mix(travel * (st - 0.3), travel * -0.3, smooth(0, 1, (f - st) / (1 - st))), y = f < st ? 0 : 0.11 * S * sin((PI * (f - st)) / (1 - st)); return [x0 + 0.02 * S, y, z - 0.17 * S] }
    const grip = (x) => { const t = tip(x), z = 0.36 * t[2] - 0.17 * S; return [x0 - 0.02 * S, t[1] * 0.75 + sqrt(L * L - (z - t[2]) ** 2), z] }
    return walk(r, { name: 'walk-staff', frames: F, speed, seed: 13, drop: 0.026, bob: 0.013, lean: 4, stoop: 7, arm: 13, look: [0, 7, 0], prop: (q, X) => { const x = X * 4 + 0.5, g = fist(r, q); return { m: minrot([0, -1, 0], sub(tip(x), g)), at: g } }, extra: (p, x) => { p.R = hold(r, 'R', grip(x + 0.5), [-0.35, 0.02, -1], [0, 1, 0.12], { pole: [0.75, -0.6, 0.25] }) } })
  },
  // Load on the head: upright, neck still, one hand at the load.
  'walk-carry-head': (r) => walk(r, { name: 'walk-carry-head', frames: 33, speed: 1.08, seed: 15, bob: 0.012, sway: 0.02, turn: 5, hip: 4.4, lean: 0, arm: 13, glance: 2.5, look: [0, 1, 0], extra: (p, x) => { p.chest = add(p.chest, [0, -2, 0]); p.look = [p.look[0], 1, 0]; p.R = { at: [0.235, 0.165 + 0.004 * cos(2 * TAU * x), -0.03].map((v) => v * r.k), in: 'head', pole: [1, -0.25, 0.15], hand: { dir: [-0.5, 0.85, -0.12], side: [-0.1, 0.1, -1], in: 'head' }, curl: 22, tips: 26, thumb: 4, shrug: 9 } } }),
  'walk-carry-shoulder': (r) => walk(r, { name: 'walk-carry-shoulder', frames: 34, speed: 1.0, seed: 17, bob: 0.012, sway: 0.022, turn: 3.6, lean: 3, arm: 12, glance: 4, look: [6, 6, -5], extra: (p, x) => { p.spine = add(p.spine, [0, 1, -4]); p.chest = add(p.chest, [0, 2, -4]); p.R = { at: [0.155, 0.235, -0.2].map((v) => v * r.k), in: 'chest', pole: [0.75, -0.65, -0.15], hand: { dir: [-0.12, 0.85, 0.5], side: [-0.9, 0.0, 0.1], in: 'chest' }, curl: 24, tips: 26, thumb: 6, shrug: 7 } } }),
  // Load on the back: bent, both hands at the ropes in front of the shoulders.
  'walk-carry-back': (r) => walk(r, { name: 'walk-carry-back', frames: 35, speed: 0.92, seed: 19, drop: 0.05, bob: 0.01, sway: 0.024, turn: 3, hip: 2.8, lean: 17, stoop: 22, strike: 12, push: 48, glance: 5, look: [0, 12, 0], extra: (p, x) => { p.L = hold(r, 'L', [-0.115, 0.03, -0.17].map((v) => v * r.k), [0.55, 0.5, 0.35], [0.25, 0.45, -0.75], { in: 'chest', pole: [-0.5, -0.9, -0.05] }); p.R = hold(r, 'R', [0.115, 0.015, -0.17].map((v) => v * r.k), [-0.55, 0.5, 0.35], [-0.25, 0.45, -0.75], { in: 'chest', pole: [0.5, -0.9, -0.05] }) } }),
  'walk-carry-front': (r) => walk(r, { name: 'walk-carry-front', frames: 33, speed: 0.98, seed: 21, bob: 0.012, sway: 0.021, turn: 3, lean: -2, glance: 5, look: [0, 6, 0], prop: (q) => ({ m: rot(Ry(yawOf(q.R.chest)), Rx(2)), at: place(r, q, 'spine2', [0, 1.02 * r.k, -0.34 * r.k]) }), extra: (p, x) => { p.chest = add(p.chest, [0, -5, 0]); for (const [s, k] of [['L', -1], ['R', 1]]) p[s] = { at: [k * 0.235, -0.205, -0.31].map((v) => v * r.k), in: 'chest', pole: [k * 0.65, -0.55, 0.6], hand: { dir: [-k * 0.12, -0.3, -1], side: [0, 1, -0.3], in: 'chest' }, curl: 18, tips: 34, thumb: 2 } } }),
  'walk-lead': (r) => walk(r, { name: 'walk-lead', frames: 34, speed: 1.05, seed: 23, extra: (p, x, X, v) => { p.R = hold(r, 'R', [0.4 + 0.012 * v[6], 1.02 + 0.012 * cos(2 * TAU * x), -0.02 + 0.03 * v[7]].map((q) => q * r.k), [0.35, -0.12, -0.75], [-0.35, 0.8, -0.2], { pole: [0.45, -0.6, 0.75] }) } }),
  'walk-push': (r) => walk(r, { name: 'walk-push', frames: 35, speed: 0.9, seed: 25, drop: 0.055, bob: 0.009, sway: 0.018, turn: 3.4, lean: 13, stoop: 5, strike: 11, push: 60, mid: 0.2, glance: 5, look: [0, 5, 0], more: { handles: { y: 0.86, z: -0.47, x: 0.27 } }, extra: (p, x) => { for (const [s, k] of [['L', -1], ['R', 1]]) p[s] = hold(r, s, [k * 0.27, 0.86, -0.47].map((v) => v * r.k), [-k * 0.15, -0.25, -1], [-k * 0.95, 0.1, -0.05], { pole: [k * 0.5, -0.5, 0.75] }) } }),
  'run-child': (r) => run(r, { name: 'run-child', frames: r.name === 'child' ? 18 : 20, speed: r.name === 'child' ? 2.3 : 2.9, seed: 27 }),
  stand: (r) => still(r, { name: 'stand', seconds: 9, seed: 2, side: 'R', prop: hanging() }, (p, X) => { p.look = add(p.look, [24 * (smooth(0.18, 0.24, X) - smooth(0.47, 0.54, X)) - 15 * (smooth(0.66, 0.71, X) - smooth(0.86, 0.92, X)), 0, 0]) }),
  // Hands laid together before the body.
  'stand-2': (r) => still(r, { name: 'stand-2', seconds: 10, seed: 4, side: 'L', fwd: 0.04 }, (p, X) => {
    p.L = { at: [-0.085, 0.045, -0.185].map((v) => v * r.k), in: 'hips', pole: [-0.95, -0.2, 0.35], hand: { dir: [0.86, -0.42, -0.14], side: [0.3, 0.55, -0.75], in: 'hips' }, curl: 26, tips: 24, thumb: 6 }
    p.R = { at: [0.1, 0.06, -0.215].map((v) => v * r.k), in: 'hips', pole: [0.95, -0.2, 0.35], hand: { dir: [-0.88, -0.4, 0.0], side: [-0.25, 0.6, -0.72], in: 'hips' }, curl: 34, tips: 30, thumb: 12 }
    p.look = add(p.look, [-20 * (smooth(0.12, 0.17, X) - smooth(0.38, 0.45, X)) + 28 * (smooth(0.6, 0.66, X) - smooth(0.8, 0.88, X)), 2, 0])
  }),
  talk: (r) => still(r, { name: 'talk', seconds: 8, seed: 5, side: 'L', fwd: 0.05 }, talkPose(r)),
  'talk-2': (r) => still(r, { name: 'talk-2', seconds: 8, seed: 6, side: 'R', fwd: 0.06 }, talk2Pose(r)),
  listen: (r) => still(r, { name: 'listen', seconds: 9, seed: 7, side: 'R', fwd: 0.03 }, listenPose(r)),
  haggle: (r) => still(r, { name: 'haggle', seconds: 8, seed: 9, side: 'L', fwd: 0.09 }, hagglePose(r)),
  sell: (r) => still(r, { name: 'sell', seconds: 9, seed: 10, side: 'R', amount: 0.5, more: { table: { y: 0.82, z: -0.3 } } }, sellPose(r)),
  call: (r) => still(r, { name: 'call', seconds: 7, seed: 12, side: 'R', amount: 0.6 }, callPose(r)),
  'sit-bench': (r) => still(r, { name: 'sit-bench', seconds: 9, seed: 8, base: sitting, cloth: SEATED, ...bench(r) }, (p, X) => { p.look = add(p.look, [18 * (smooth(0.1, 0.16, X) - smooth(0.38, 0.46, X)) - 20 * (smooth(0.6, 0.66, X) - smooth(0.85, 0.92, X)), 0, 0]) }),
  'sit-ground': (r) => still(r, { name: 'sit-ground', seconds: 9, seed: 14, base: onGround, feet: false, cloth: SEATED }, (p, X) => { p.look = add(p.look, [22 * (smooth(0.2, 0.27, X) - smooth(0.5, 0.58, X)), 3 * sin(TAU * X), 0]) }),
  // Begging: sitting on the ground, one hand held out, the head bows again and again.
  beg: (r) => still(r, { name: 'beg', seconds: 7, seed: 16, base: onGround, feet: false, cloth: SEATED }, (p, X, v) => {
    const b = nod(X, 0.25, 0.1) + nod(X, 0.72, 0.12), t = sin(TAU * X * 31) * 0.003
    p.spine = add(p.spine, [-3, 5 + 7 * b, 0]); p.chest = add(p.chest, [-5, 3 + 5 * b, 0]); p.look = [4 + v[4] * 4, 4 + 24 * b, 5]
    p.R = { at: [0.2 + 0.01 * v[7], 0.03 + 0.03 * v[8] + t, -0.5].map((x) => x * r.k), in: 'chest', pole: [0.55, -0.8, 0.3], hand: { dir: [-0.1, 0.12, -1], side: [0.9, 0.35, 0.1], in: 'chest' }, curl: 14, tips: 18, thumb: 4 }; p.jaw = b > 0.3 ? 2.5 * abs(sin(TAU * X * 15)) : 0
  }),
  // The old gesture of prayer: hands raised, palms open.
  pray: (r) => still(r, { name: 'pray', seconds: 10, seed: 18, side: 'R', amount: 0.15, fwd: 0.0 }, (p, X, v) => {
    const b = nod(X, 0.55, 0.13); for (const [s, k] of [['L', -1], ['R', 1]]) p[s] = { at: [k * (0.3 + 0.008 * v[7]), 0.07 + 0.012 * v[8] - 0.05 * b, -0.24].map((x) => x * r.k), in: 'chest', pole: [k * 0.45, -0.95, 0.15], hand: { dir: [k * 0.16, 0.9, -0.32], side: [-k * 0.55, 0.1, 0.45], in: 'chest' }, curl: 5, tips: 9, thumb: -4 }
    p.look = [v[4] * 2, -8 + 26 * b, 0]; p.spine = add(p.spine, [0, 9 * b, 0]); p.chest = add(p.chest, [0, -2 + 6 * b, 0]); p.jaw = 1.1 + 1.1 * sin(TAU * X * 21)
  }),
  // Reading aloud under his breath from a book held open with both hands.
  read: (r) => still(r, { name: 'read', seconds: 9, seed: 21, side: 'R', amount: 0.7, prop: (q) => { const a = fist(r, q, 'L'), b = fist(r, q, 'R'); return { m: rot(Ry(yawOf(q.R.chest)), Rx(38)), at: add(add(a, sub(b, a), 0.5), [0, 0.01, -0.03]) } } }, (p, X, v) => {
    const t = nod(X, 0.8, 0.05), S = r.k; for (const [s, k] of [['L', -1], ['R', 1]]) p[s] = { at: [k * 0.125 + (k > 0 ? -0.05 * t : 0), -0.115 + 0.004 * v[8] + (k > 0 ? 0.035 * t : 0), -0.235].map((x) => x * S), in: 'chest', pole: [k * 0.65, -0.8, 0.15], hand: { dir: [-k * 0.28, 0.28, -0.9], side: [k * 0.25, 0.85, 0.35], in: 'chest' }, curl: 24, tips: 20, thumb: 10 }
    p.look = [7 * sin(TAU * X * 3), 31 + 3 * sin(TAU * X), 0]; p.spine = add(p.spine, [0, 2, 0]); p.jaw = 1.2 + 1.2 * sin(TAU * X * 23)
  }),
  // On both knees, upright, hands open before the breast; now and then a deep bow.
  kneel: (r) => still(r, { name: 'kneel', seconds: 10, seed: 19, feet: false, base: (q) => { const S = q.k, back = q.shin * 0.985; return { hips: [0, q.thigh * 0.985 + 0.06 * S - q.hipY - (q.H.thighR[1] - q.H.hips[1]), 0.02 * S], turn: [0, 1, 0], spine: [0, 3, 0], chest: [0, 2, 0], look: [0, 12, 0], footR: { at: [0.1 * S, 0.066 * S, back + 0.02 * S], yaw: 3, pitch: -168, toe: 0, knee: [0.1, -0.5, -1] }, footL: { at: [-0.1 * S, 0.066 * S, back + 0.04 * S], yaw: 3, pitch: -168, toe: 0, knee: [-0.1, -0.5, -1] } } } }, (p, X, v) => {
    const b = nod(X, 0.62, 0.16), S = r.k; p.spine = add(p.spine, [0, 17 * b, 0]); p.chest = add(p.chest, [0, 13 * b, 0]); p.look = [v[4] * 2, 10 + 16 * b, 0]; p.jaw = 1 + sin(TAU * X * 19)
    for (const [s, k] of [['L', -1], ['R', 1]]) p[s] = { at: [k * (0.12 + 0.006 * v[7]), -0.05 + 0.01 * v[8] - 0.03 * b, -0.3].map((x) => x * S), in: 'chest', pole: [k * 0.6, -0.9, 0.2], hand: { dir: [-k * 0.1, 0.62, -0.78], side: [k * 0.15, 0.7, 0.55], in: 'chest' }, curl: 10, tips: 14, thumb: -2 }
  }),
  // Forehead, breast, right shoulder, left shoulder; then a bow.
  'cross-self': (r) => {
    const R = keys([[0, [0.2, -0.3, -0.12]], [0.1, [0.075, 0.27, -0.235]], [0.16, [0.075, 0.27, -0.225]], [0.25, [0.075, -0.16, -0.245]], [0.3, [0.075, -0.16, -0.235]], [0.38, [0.23, 0.045, -0.19]], [0.42, [0.225, 0.045, -0.18]], [0.51, [-0.035, 0.05, -0.235]], [0.56, [-0.035, 0.05, -0.225]], [0.7, [0.2, -0.3, -0.12]]]), on = keys([[0, 0], [0.08, 1], [0.57, 1], [0.7, 0]]), low = keys([[0, 0], [0.1, 0.6], [0.16, 0.7], [0.25, 0], [0.38, 0.15], [0.7, 0]])
    return still(r, { name: 'cross-self', seconds: 7, seed: 20, side: 'R', amount: 0.15, fwd: 0 }, (p, X) => {
      const o = on(X), b = nod(X, 0.78, 0.15), h = low(X); p.R = { at: R(X).map((x) => x * r.k), in: 'chest', pole: [0.75, -0.75, 0.05], hand: { dir: mix3([0, -1, -0.2], [-0.72, 0.18 + 0.45 * h, 0.35], o), side: mix3([-0.45, 0, -0.9], [0.2, 0.9, -0.15], o), in: 'chest' }, curl: mix(6, 30, o), tips: mix(6, 26, o), thumb: mix(2, 26, o) }
      p.L = { ...p.L, flex: 6, elbow: 30, rot: 25 }; p.look = [0, 8 + 7 * h + 22 * b, 0]; p.turn = add(p.turn, [0, 9 * b, 0]); p.spine = add(p.spine, [0, 16 * b, 0]); p.chest = add(p.chest, [0, 10 * b, 0]); p.hips = add(p.hips, [0, 0, 0.05 * b * r.k])
    })
  },
  sweep: (r) => {
    const S = r.k, T = 1.24 * S, side = keys([[0, 0.34], [0.11, 0.3], [0.36, -0.36], [0.44, -0.38], [0.8, 0.3]]), lift = (x) => { const f = x - floor(x); return f > 0.42 && f < 0.95 ? sin((PI * (f - 0.42)) / 0.53) * 0.09 : 0 }, head = (X) => { const x = X * 4, s = side(x); return [s * S, 0.02 * S + lift(x) * S, (-0.66 + 0.18 * s * s) * S] }
    const grip = (X) => { const h = head(X), g = [0.12 * S + 0.12 * h[0], 0, -0.13 * S]; g[1] = h[1] + sqrt(max(0.1, T * T - (g[0] - h[0]) ** 2 - (g[2] - h[2]) ** 2)); return g }
    return still(r, { name: 'sweep', seconds: 6.4, seed: 22, side: 'L', amount: 0.3, wide: 0.12, fwd: 0.16, more: { broom: 1.24 }, prop: (q, X) => { const g = fist(r, q); return { m: minrot([0, -1, 0], sub(head(X), g)), at: g } } }, (p, X) => {
      const h = head(X), g = grip(X), u = norm(sub(h, g)), l = add(g, u, 0.42 * S), s = h[0] / S; p.spine = add(p.spine, [-s * 12, 10, 0]); p.chest = add(p.chest, [-s * 14, 8, 0]); p.turn = add(p.turn, [-s * 7, 5, 0]); p.hips = add(p.hips, [s * 0.02 * S, -0.03 * S, 0.05 * S])
      const up = u.map((v) => -v); p.R = hold(r, 'R', g, [-0.75, -0.1, -0.6], up, { pole: [0.9, -0.3, 0.3] }); p.L = hold(r, 'L', l, [0.6, -0.2, -0.75], up, { pole: [-0.8, -0.6, 0.2] }); p.look = [-s * 12, 34, 0]
    })
  },
  hammer: (r) => {
    // Smith or carpenter at a block 0.8 m high, half a metre in front. Six blows, then the piece is turned.
    const S = r.k, B = [0.03, 0.86, -0.5], up = [0.24, 1.36, -0.26], beat = (X) => { const x = X * 7, i = floor(x), f = x - i; return i >= 6 ? 0.25 * sin(PI * f) + 0.0 : f < 0.42 ? smooth(0, 0.42, f) : f < 0.56 ? 1 : f < 0.7 ? 1 - ((f - 0.56) / 0.14) ** 1.6 : 0.13 * sin((PI * (f - 0.7)) / 0.3) }
    return still(r, { name: 'hammer', seconds: 7, seed: 24, side: 'L', amount: 0.35, wide: 0.12, fwd: 0.12, more: { block: { y: 0.8, z: -0.5 } }, prop: (q) => ({ m: q.R.handR, at: fist(r, q) }) }, (p, X) => {
      const h = beat(X), g = add(mix3(B, up, h), [0.0, 0.05 * sin(PI * h), 0]).map((v) => v * S); p.spine = add(p.spine, [-3 + 5 * h, 13 - 5 * h, 0]); p.chest = add(p.chest, [-3 + 7 * h, 9 - 6 * h, 0]); p.turn = add(p.turn, [0, 6, 0]); p.hips = add(p.hips, [0, -0.015 * S, 0.05 * S])
      p.R = hold(r, 'R', add(g, [0.02 * S, 0.02 * S, 0.17 * S]), mix3([-0.65, -0.35, -0.5], [-0.75, 0.25, 0.25], h), mix3([-0.05, 0.25, -1], [0.05, 0.95, -0.25], h), { pole: [0.85, -0.6, 0.35], shrug: 5 * h })
      const t = X > 0.86 ? sin((PI * (X - 0.86)) / 0.14) : 0; p.L = hold(r, 'L', [-0.16, 0.87 + 0.03 * t, -0.42].map((v) => v * S), [0.35, -0.45 + 0.3 * t, -0.8], [0.8, 0.35 + 0.6 * t, 0.1], { pole: [-0.75, -0.6, 0.3], curl: 48, tips: 52, thumb: 28 }); p.look = [2, 33 - 3 * h, -2]
    })
  },
  // Pulls a bucket out of a well hand over hand, lifts it over the rim (0.75 m high, 0.35 m in front) and lets it down again.
  'draw-water': (r) => {
    const S = r.k, pull = 0.56, phase = (X) => (X / pull) * 3, y = keys([[0, 1.02], [0.5, 1.34], [1, 1.02]]), hz = [0.045, 1.0, -0.42], bucket = keys([[0, -0.9], [pull, 0.42], [pull + 0.09, 0.62], [pull + 0.2, 0.62], [pull + 0.28, 0.4], [0.995, -0.9]])
    const hand = (x, o) => { const f = ((x + o) % 1 + 1) % 1; return f < 0.62 ? [0, 1.34 - (f / 0.62) * 0.42, 0] : [0.03 * sin((PI * (f - 0.62)) / 0.38), 0.92 + smooth(0, 1, (f - 0.62) / 0.38) * 0.42, -0.02 * sin((PI * (f - 0.62)) / 0.38)] }
    return still(r, { name: 'draw-water', seconds: 9, seed: 26, side: 'R', amount: 0.2, wide: 0.13, fwd: 0.12, more: { well: { y: 0.75, z: -0.35 } }, prop: (q, X) => ({ m: Rx(2 * sin(TAU * X * 3)), at: [0.03 * S, (bucket(X) + 0.5) * S, -0.5 * S] }) }, (p, X) => {
      const w = 1 - smooth(pull - 0.02, pull + 0.05, X) + smooth(0.95, 1, X), x = phase(min(X, pull)), a = hand(x, 0), b = hand(x, 0.5), lower = X > pull + 0.12 ? 1 : 0, low = [0.0, 0.62 + bucket(X) * 0.6, 0], c = X > pull ? [0, 1.0 + 0.12 * nod(X, pull + 0.13, 0.12), 0] : a
      const A = mix3(c, a, w), D = mix3(add(c, [0, -0.1, 0]), b, w), g = (q, k) => [k * 0.03 + k * q[0], q[1], -0.47 + q[2]].map((v) => v * S), bend = 13 + 5 * sin(TAU * x) * w
      p.spine = add(p.spine, [3 * cos(TAU * x) * w, bend, 0]); p.chest = add(p.chest, [4 * cos(TAU * x) * w, 7, 0]); p.turn = add(p.turn, [0, 7, 0]); p.hips = add(p.hips, [0, -0.03 * S, 0.07 * S]); p.look = [0, 30 + 6 * w, 0]
      p.R = hold(r, 'R', g(A, 1), [-0.6, -0.1, -0.7], [-0.1, 0.95, -0.2], { pole: [0.9, -0.45, 0.25] }); p.L = hold(r, 'L', g(D, -1), [0.6, -0.1, -0.7], [0.1, 0.95, -0.2], { pole: [-0.9, -0.45, 0.25] })
    })
  },
  guard: (r) => { const S = r.k, foot = [0.36 * S, 0, -0.26 * S], g = [0.345 * S, 1.05 * S, -0.235 * S]; return still(r, { name: 'guard', seconds: 10, seed: 28, side: 'R', amount: 0.45, wide: 0.1, fwd: 0.03, prop: shaft(() => foot) }, (p, X) => { p.R = hold(r, 'R', g, [-0.3, 0.05, -1], [0, 1, 0.05], { pole: [0.8, -0.65, 0.2] }); p.L = { at: [-0.2 * S, 0.06 * S, -0.12 * S], in: 'hips', pole: [-1, 0, 0.45], hand: { dir: [0.62, -0.62, -0.45], side: [0.45, 0.4, -0.75], in: 'hips' }, curl: 30, tips: 34, thumb: 14 }; p.look = add(p.look, [30 * (smooth(0.2, 0.26, X) - smooth(0.42, 0.5, X)) - 34 * (smooth(0.58, 0.65, X) - smooth(0.84, 0.92, X)), -1, 0]) }) },
  // Leaning with the back against a wall 0.24 m behind the origin, one foot forward.
  lean: (r) => still(r, { name: 'lean', seconds: 10, seed: 30, more: { wall: 0.24 }, base: (q) => { const S = q.k, A = q.ankleY; return { hips: [0.01 * S, -0.03 * S, 0.085 * S], turn: [3, -5, -2], spine: [-2, -3, 3], chest: [-3, 5, 1], look: [0, 6, 0], footL: { at: [-0.1 * S, A, -0.19 * S], yaw: 13 }, footR: { at: [0.02 * S, A, -0.3 * S], yaw: 4 }, L: {}, R: {} } } }, (p, X) => {
    const S = r.k; p.L = { at: [0.075, -0.075, -0.2].map((v) => v * S), in: 'chest', pole: [-0.9, -0.5, 0.0], hand: { dir: [0.93, 0.16, 0.18], side: [0, 0.85, -0.45], in: 'chest' }, curl: 22, tips: 26, thumb: 4 }; p.R = { at: [-0.05, -0.11, -0.235].map((v) => v * S), in: 'chest', pole: [0.9, -0.5, 0.0], hand: { dir: [-0.92, 0.22, 0.22], side: [0, 0.85, -0.45], in: 'chest' }, curl: 20, tips: 24, thumb: 4 }
    p.look = add(p.look, [26 * (smooth(0.1, 0.16, X) - smooth(0.44, 0.52, X)) - 22 * (smooth(0.64, 0.7, X) - smooth(0.88, 0.94, X)), 0, 0])
  }),
  // Astride: the seat is at the origin, the legs hang down on both sides of an animal about half a metre wide.
  ride: (r) => { const S = r.k; return still(r, { name: 'ride', seconds: 6, seed: 32, feet: false, more: { saddle: true }, cloth: { ground: -2, full: 1.6 }, base: () => ({ hips: [0, 0.1 * S - r.hipY, 0], turn: [0, 2, 0], spine: [0, 4, 0], chest: [0, 5, 0], look: [0, 6, 0], footL: { at: [-0.33 * S, -0.62 * S, -0.16 * S], yaw: 16, pitch: 8, knee: [-0.45, 0.35, -1] }, footR: { at: [0.33 * S, -0.62 * S, -0.16 * S], yaw: 16, pitch: 8, knee: [0.45, 0.35, -1] } }) }, (p, X) => { const b = sin(TAU * X * 5); p.spine = add(p.spine, [0, 2 * b, 0]); p.look = add(p.look, [14 * sin(TAU * X), -b, 0]); p.R = hold(r, 'R', [0.05, 0.13, -0.36].map((v) => v * S), [-0.35, -0.1, -0.9], [-0.25, 0.9, -0.1], { in: 'hips', pole: [0.55, -0.6, 0.6] }); p.L = hold(r, 'L', [-0.05, 0.11, -0.34].map((v) => v * S), [0.35, -0.1, -0.9], [0.25, 0.9, -0.1], { in: 'hips', pole: [-0.55, -0.6, 0.6] }) }) },
  'look-up': (r) => { const u = keys([[0, 0], [0.12, 1], [0.7, 1], [0.84, 0]]), h = keys([[0, 0], [0.16, 0], [0.24, 1], [0.6, 1], [0.7, 0]]); return still(r, { name: 'look-up', seconds: 9, seed: 34, side: 'L' }, (p, X, v) => { const a = u(X), b = h(X), S = r.k; p.look = [16 * sin(TAU * X) * a + v[4] * 3, 5 - 33 * a, 3 * a]; p.chest = add(p.chest, [6 * sin(TAU * X) * a, -7 * a, 0]); p.spine = add(p.spine, [0, -4 * a, 0]); p.jaw = 2.4 * a * (1 - b); p.R = { at: mix3([0.16, -0.34, -0.1], [0.165, 0.3, -0.2], b).map((x) => x * S), in: 'chest', pole: [0.95, -0.45, 0.05], hand: { dir: mix3([-0.05, -1, -0.15], [-0.85, 0.35, -0.35], b), side: mix3([-0.45, 0, -0.9], [-0.1, 0.45, -0.85], b), in: 'chest' }, curl: mix(5, 7, b), tips: mix(6, 10, b), thumb: 3, shrug: 7 * b } }) },
  'play-child': (r) => play(r),
  // Rowing: seat 0.35 m high; both hands draw a sweep.
  row: (r) => { const S = r.k, y = 0.35, s = keys([[0, 0], [0.42, 1], [0.52, 1], [0.9, 0]]), d = keys([[0, 0], [0.42, 0.02], [0.5, 1], [0.86, 1], [0.96, 0]]); return still(r, { name: 'row', seconds: 3.2, seed: 36, feet: false, more: { seat: y }, boxes: [{ min: [-1, 0, -0.2], max: [1, y, 0.3] }], prop: (q) => ({ m: q.R.handR, at: fist(r, q) }), base: () => ({ hips: [0, y + 0.098 * S - r.hipY, 0.02], turn: [0, -6, 0], spine: [0, 12, 0], chest: [0, 8, 0], look: [0, 6, 0], footR: { at: [0.12 * S, r.ankleY + 0.04, -0.62 * S], yaw: 6, pitch: 24, knee: [0.12, 0.8, -0.6] }, footL: { at: [-0.12 * S, r.ankleY + 0.04, -0.62 * S], yaw: 6, pitch: 24, knee: [-0.12, 0.8, -0.6] }, L: {}, R: {} }) }, (p, X) => { const a = s(X), u = d(X), g = [0, 0.94 - 0.13 * u + 0.03 * a, -0.66 + 0.42 * a]; p.turn = add(p.turn, [0, 14 - 24 * a, 0]); p.spine = add(p.spine, [0, 10 - 16 * a, 0]); p.look = add(p.look, [0, 6 - 4 * a, 0]); for (const [q, k] of [['L', -1], ['R', 1]]) p[q] = hold(r, q, [k * 0.13, g[1], g[2]].map((v) => v * S), [-k * 0.05, -0.25, -1], [-k, 0.05, 0], { pole: [k * 0.6, -0.55, 0.6] }) }) },
}

/** Running with a flight phase. */
function run(rig, o) {
  const S = rig.k, F = o.frames, strides = 6, n = F * strides, travel = (o.speed * F) / FPS, H = rig.H, w = [...Array(8)].map((_, i) => wander(o.seed * 31 + i, 1, 7)), list = [], st = 0.36
  const pitch = keys([[0, 5], [0.05, 0], [0.16, 0], [0.26, -22], [st, -52], [0.46, -78], [0.6, -62], [0.75, -28], [0.88, 0], [0.96, 7]]), A = rig.ankleY, ball = H.toesR[2] - H.footR[2]
  const place_ = (f) => { // body-fixed path of the ankle
    const q = f - floor(f), p = pitch(q); if (q <= st) { const z = travel * (q - 0.17), b = z + ball, m = app(Rx(min(p, 0)), [0, A - H.toesR[1], -ball]); return { y: p >= 0 ? A + 0.03 * S * sin(p * rad) : H.toesR[1] + m[1], z: p >= 0 ? z : b + m[2], p } }
    const a = place_(st), b = place_(0), t = (q - st) / (1 - st), h = (y0, y1, m0, m1) => (2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * y1 + (t ** 3 - t * t) * m1
    return { z: h(a.z, b.z, travel * (1 - st) * 0.5, travel * (1 - st) * 0.8), y: h(a.y, b.y, 0.35 * S, -0.12 * S) + 0.2 * S * sin(PI * t) ** 1.5, p }
  }
  for (let i = 0; i < n; i++) {
    const X = i / n, x = i / F, v = w.map((f) => f(X)), foot = (f, k) => { const q = place_(f); return { at: [k * 0.035 * S, q.y, q.z], pitch: q.p, toe: q.p < 0 ? min(45, -q.p * (((f % 1) + 1) % 1 <= st ? 1 : 0.25)) : 0, yaw: 5 } }, yaw = 9 * wave(x, 0.02)
    const p = { hips: [0.012 * S * wave(x, 0.18), (-0.045 - 0.028 * cos(2 * TAU * (x - 0.14))) * S, 0], turn: [yaw, 10, -4 * wave(x, 0.18)], spine: [-yaw, 4, 3 * wave(x, 0.18)], chest: [-yaw * 0.9, 1, 0], look: [v[0] * 12, 3 + v[1] * 4, v[2] * 3], footR: foot(x, 1), footL: foot(x + 0.5, -1), jaw: 3 + 2 * v[5] }
    for (const [s, f] of [['R', 0.5], ['L', 0]]) { const q = wave(x, f + 0.03); p[s] = { flex: 2 + 36 * q, abd: 14 + 5 * v[3], rot: 14, elbow: 78 + 16 * q, pron: 35, wrist: 6, curl: 28, tips: 30, fwd: 5 * q } }
    list.push(p)
  }
  settle(rig, list, (i, s) => { const q = i / F + (s === 'L' ? 0.5 : 0); return q - floor(q) < st }, 0.985)
  return { name: o.name, fps: FPS, loop: true, speed: o.speed, poses: list.map((p) => solve(rig, p)), stride: +travel.toFixed(3), contact: { frames: F, ball: [0.05, 0.3] }, phase: { frames: F, stance: st } }
}
/** A child hops on one leg, then on both, claps and turns to and fro. */
function play(rig) {
  const S = rig.k, n = 192, A = rig.ankleY, hops = 10, list = [], w = [...Array(6)].map((_, i) => wander(900 + i, 1, 6)), one = keys([[0, 1], [0.44, 1], [0.5, 0], [0.92, 0], [0.98, 1]])
  for (let i = 0; i < n; i++) {
    const X = i / n, h = X * hops, f = h - floor(h), air = f > 0.42 ? sin((PI * (f - 0.42)) / 0.58) : 0, dip = f <= 0.42 ? sin((PI * f) / 0.42) : 0, v = w.map((g) => g(X)), o = one(X), up = air * 0.1 * S, clap = X > 0.5 && X < 0.95 ? (1 + cos(TAU * h)) / 2 : 0, y = 14 * sin(TAU * X)
    const p = { hips: [0.035 * S * o, up - (0.03 + 0.05 * dip) * S, 0], turn: [y, 5 + 5 * dip, -4 * o], spine: [4 * v[0], 5 * dip, 5 * o], chest: [5 * v[1], 3, 0], look: [y + 14 * v[2], 9 - 8 * air, 5 * v[3]], jaw: 4 + 2 * v[4] }
    const st = (k) => ({ at: [k * 0.06 * S * (1 - 0.35 * o), A + up + 0.035 * S * air, (0.01 - 0.02 * k) * S], pitch: -34 * air, yaw: 7, toe: 10 * air }); p.footR = st(1); p.footL = st(-1)
    const lift = [-0.075 * S, A + up + 0.24 * S, 0.17 * S]; p.footL = { at: mix3(p.footL.at, lift, o), pitch: mix(p.footL.pitch, -52, o), yaw: 6, toe: 6 }
    for (const [s, k] of [['L', -1], ['R', 1]]) { const wide = { flex: 12 + 14 * v[3 + (k > 0 ? 1 : 0)], abd: 58 + 18 * sin(TAU * h + k) }, c = clap; p[s] = c > 0.02 || X > 0.5 && X < 0.95 ? { at: mix3([k * 0.26, 0.05, -0.2], [k * 0.035, 0.07, -0.3], c).map((q) => q * S), in: 'chest', pole: [k * 0.8, -0.6, 0.1], hand: { dir: [-k * 0.05, 0.55, -0.8], side: [0, 0.75, 0.5], in: 'chest' }, curl: 3, tips: 5, thumb: -4 } : { ...wide, elbow: 34, rot: -8, pron: 5, curl: 6, tips: 9 } }
    list.push(p)
  }
  return { name: 'play-child', fps: FPS, loop: true, speed: 0, poses: list.map((p) => solve(rig, p)), still: false }
}

// ---------------------------------------------------------------- packing and checks
export function build(rig, names, log = console.log) {
  const out = [], bones = rig.bones, nb = bones.length
  for (const name of names) {
    const c = CLIPS[name](rig), n = c.poses.length, deep = hang(rig, c.poses, { fps: c.fps, loop: c.loop, speed: c.speed, boxes: c.boxes, ground: 0, ...c.cloth })
    const m = new Float32Array(n * nb * 12)
    c.poses.forEach((q, f) => {
      const pr = c.prop?.(q, f / n, rig) ?? { m: q.R.handR, at: fist(rig, q) }
      q.R.prop = pr.m; q.P.prop = pr.at
      bones.forEach((b, i) => { const R = q.R[b.name], t = sub(q.P[b.name], app(R, b.head)), o = (f * nb + i) * 12; m.set([R[0], R[1], R[2], t[0], R[3], R[4], R[5], t[1], R[6], R[7], R[8], t[2]], o) })
    })
    out.push({ name, fps: c.fps, loop: c.loop, speed: c.speed, frames: n, matrices: m, ...c.more, ...(c.stride ? { stride: c.stride } : {}) })
    log(report(rig, c, deep))
  }
  return out
}
/** Foot contact, joint angles and speed of joints of a clip as one line. */
export function report(rig, c, deep) {
  const n = c.poses.length, S = rig.k, pts = (s) => { const A = rig.H['foot' + s], B = rig.H['toes' + s], h = [A[0], 0.005, rig.data.heel[2]], b = [B[0], 0.005, B[2]], t = [B[0], 0.006, rig.data.tip[2] + 0.008]; return [['foot' + s, h], ['foot' + s, b], ['toes' + s, t]] }
  let low = 1e9, high = -1e9, drift = 0, reach = 0
  const kneeR = []
  const P = c.poses.map((q) => ['L', 'R'].flatMap((s) => pts(s).map(([b, v]) => place(rig, q, b, v))))
  P.forEach((p, i) => { const l = min(...p.map((v) => v[1])); low = min(low, l); high = max(high, l) })
  // Whole way of a contact point over the ground while it carries weight: standing clips over the clip, moving ones over the phases in c.contact (0 = heel strike).
  const over = (j, from, to) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = from; i <= to; i++) { const a = P[((i % n) + n) % n][j], z = a[2] - (c.speed * i) / c.fps; x0 = min(x0, a[0]); x1 = max(x1, a[0]); z0 = min(z0, z); z1 = max(z1, z) } drift = max(drift, hypot(x1 - x0, z1 - z0)) }
  if (c.contact) for (const [s, j] of [['L', 0], ['R', 3]]) for (let k = 0; k < n / c.contact.frames; k++) for (const [name, q] of [['heel', 0], ['ball', 1]]) { const w = c.contact[name], o = (k + (s === 'L' ? 0.5 : 0)) * c.contact.frames; if (w) over(j + q, Math.ceil(o + w[0] * c.contact.frames), floor(o + w[1] * c.contact.frames)) }
  else if (c.still) for (let j = 0; j < 6; j++) over(j, 0, n - 1)
  c.poses.forEach((q) => { reach = max(reach, q.P.reachL, q.P.reachR) })
  return `${rig.name} ${c.name.padEnd(20)} ${String(n).padStart(4)} frames  lowest foot point ${(low * 1000).toFixed(1)}…${(high * 1000).toFixed(1)} mm  contact drift ${c.contact || c.still ? (drift * 1000).toFixed(1) + ' mm' : 'not measured'}  leg reach ${(reach * 100).toFixed(1)} %  leg out of skirt: knee ${(deep[0] * 1000).toFixed(0)} hem ${(deep[1] * 1000).toFixed(0)} mm`
}
export { Rig }
