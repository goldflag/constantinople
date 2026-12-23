// Skeletons, gaits and clips of the animals.
//
// Bone order and names are fixed: meshes store the numbers. Bones with .L and .R exist on both sides. Every quadruped has the same 31 bones, every
// bird the same 22. Points are [f, y, x]: forwards, up, to the animal's right; world X = x, Y = y, Z = −f.
//
// A pose gives each bone a rotation D from the rest pose (3×3, world axes) and a new place H for its joint; the clip matrix is x′ = D·(x − h) + H.
// Legs are solved from the ground up: the hoof follows its path exactly (it stands still on the ground while it carries weight), the joints above
// follow. In the hind leg stifle and hock bend together, as the tendons of hoofed animals enforce; in the fore leg the carpus is straight while it
// carries weight. Footfall order of the walk after Hildebrand and the plates of Muybridge: left hind, left fore, right hind, right fore.
import { PI, TAU, DEG, abs, min, max, sin, cos, hypot, sqrt, atan2, acos, clamp, mix, smooth, rng } from './animals-core.mjs'

export const QUAD = ['hips', 'loin', 'chest', 'neck1', 'neck2', 'neck3', 'head', 'jaw', 'ear.L', 'ear.R', 'tail1', 'tail2', 'tail3',
  'scapula.L', 'humerus.L', 'radius.L', 'cannon-fore.L', 'foot-fore.L', 'scapula.R', 'humerus.R', 'radius.R', 'cannon-fore.R', 'foot-fore.R',
  'femur.L', 'tibia.L', 'cannon-hind.L', 'foot-hind.L', 'femur.R', 'tibia.R', 'cannon-hind.R', 'foot-hind.R']
export const BIRD = ['body', 'neck1', 'neck2', 'neck3', 'neck4', 'head', 'beak', 'tail', 'wing1.L', 'wing2.L', 'wing3.L', 'femur.L', 'tibia.L', 'tarsus.L', 'toes.L',
  'wing1.R', 'wing2.R', 'wing3.R', 'femur.R', 'tibia.R', 'tarsus.R', 'toes.R']

const PARENT = { hips: null, loin: 'hips', chest: 'loin', neck1: 'chest', neck2: 'neck1', neck3: 'neck2', neck4: 'neck3', head: 'neck3', jaw: 'head', ear: 'head', tail1: 'hips', tail2: 'tail1', tail3: 'tail2',
  scapula: 'chest', humerus: 'scapula', radius: 'humerus', 'cannon-fore': 'radius', 'foot-fore': 'cannon-fore', femur: 'hips', tibia: 'femur', 'cannon-hind': 'tibia', 'foot-hind': 'cannon-hind',
  body: null, beak: 'head', tail: 'body', wing1: 'body', wing2: 'wing1', wing3: 'wing2', tarsus: 'tibia', toes: 'tarsus' }

/** The same skeleton at another size. */
export function grown(sk, k) {
  const q = (p) => p.map((v) => v * k), feet = Object.fromEntries(Object.entries(sk.feet).map(([a, e]) => [a, { ...e, toe: e.toe * k, heel: e.heel * k }]))
  const bones = sk.bones.map((b) => ({ ...b, h: q(b.h), t: q(b.t) }))
  return { ...sk, bones, feet, list: bones.map((b) => ({ name: b.name, parent: b.parent, head: b.h.map(r5), tail: b.t.map(r5) })) }
}
/** joints: { name: [f, y, x] head, …, tails: { name: [f,y,x] } }. Side bones are given once, for the right side. */
export function skeleton(kind, joints, ends = {}) {
  const names = kind === 'bird' ? BIRD : QUAD, bones = []
  const base = (n) => n.replace(/\.[LR]$/, '')
  names.forEach((name, i) => {
    const b = base(name), s = name.endsWith('.L') ? -1 : 1, p = joints[b]
    if (!p) throw new Error('No joint for ' + name)
    let q = PARENT[b]
    if (kind === 'bird') { if (b === 'neck1') q = 'body'; if (b === 'head') q = 'neck4'; if (b === 'femur') q = 'body' }
    const parent = q === null ? -1 : names.indexOf(names.includes(q) ? q : q + name.slice(-2))
    bones.push({ name, parent, h: [s * (p[2] ?? 0), p[1], -p[0]] })
  })
  const childOf = (i) => bones.findIndex((b) => b.parent === i && !/^(ear|jaw|beak|tail|scapula|wing|femur)/.test(b.name))
  bones.forEach((b, i) => {
    const e = ends[base(b.name)], s = b.name.endsWith('.L') ? -1 : 1, c = childOf(i)
    b.t = e ? [s * (e[2] ?? 0), e[1], -e[0]] : c >= 0 ? bones[c].h.slice() : [b.h[0], b.h[1] - 0.03, b.h[2]]
  })
  return { kind, bones, index: Object.fromEntries(names.map((n, i) => [n, i])), list: bones.map((b) => ({ name: b.name, parent: b.parent, head: b.h.map(r5), tail: b.t.map(r5) })) }
}
const r5 = (v) => Math.round(v * 1e5) / 1e5

// ---- matrices (row-major 3×3) ----------------------------------------------------------------------------------------
export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
export const mul = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]]
export const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
/** Nose up. */ export const pitch = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c] }
/** To the left. */ export const yaw = (a) => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c] }
/** Right side down. */ export const roll = (a) => { const c = cos(a), s = sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1] }
const turn = (o) => (o?.scale !== undefined ? turn({ ...o, scale: undefined }).map((v, i) => v * (o.scale[i % 3] ?? o.scale)) : o ? mul(mul(yaw((o.yaw ?? 0) * DEG), pitch((o.pitch ?? 0) * DEG)), roll((o.roll ?? 0) * DEG)) : I3)

// ---- posing ------------------------------------------------------------------------------------------------------------
/**
 * p: { root: [f, y, x] offset, hips, loin, chest, neck: [a, b, c], head, jaw, ears: { L, R }, tail: [a, b, c], scapula: { L, R }, breath,
 *      feet: { LF, RF, LH, RH }: { f, y, x, pitch, knee } or { angles: [upper, middle, cannon, foot] (degrees from the rest pose), out } , look: head kept level }
 * Angles in degrees. Returns { D, H }.
 */
export function pose(sk, p) {
  const { bones, index: ix } = sk, n = bones.length, D = new Array(n), H = new Array(n), S = p.swell ?? {}
  const put = (name, local, move = [0, 0, 0]) => {
    const i = ix[name], b = bones[i]
    if (b.parent < 0) { D[i] = turn(local); H[i] = add(b.h, [move[2], move[1], -move[0]]) }
    else { D[i] = mul(D[b.parent], turn(local)); H[i] = add(H[b.parent], app(D[b.parent], sub(b.h, bones[b.parent].h))) }
  }
  const bird = sk.kind === 'bird'
  if (bird) {
    put('body', p.body, p.root)
    p.neck?.length || (p.neck = [{}, {}, {}, {}])
    for (let i = 0; i < 4; i++) put('neck' + (i + 1), p.neck[i])
    put('head', p.head); put('beak', p.beak); put('tail', p.tail)
    for (const s of 'LR') for (let i = 1; i < 4; i++) { const w = p.wings?.[s]?.[i - 1]; put(`wing${i}.${s}`, w) }
  } else {
    put('hips', p.hips, p.root); put('loin', p.loin); put('chest', p.chest)
    for (let i = 0; i < 3; i++) put('neck' + (i + 1), p.neck?.[i])
    put('head', p.head); put('jaw', p.jaw)
    for (const s of 'LR') put('ear.' + s, p.ears?.[s])
    for (let i = 0; i < 3; i++) put('tail' + (i + 1), p.tail?.[i])
    for (const s of 'LR') put('scapula.' + s, p.scapula?.[s])
  }
  let miss = 0
  for (const s of 'LR') for (const end of bird ? ['H'] : ['F', 'H']) {
    const q = p.feet?.[s + end] ?? {}, names = bird ? ['femur', 'tibia', 'tarsus', 'toes'] : end === 'F' ? ['humerus', 'radius', 'cannon-fore', 'foot-fore'] : ['femur', 'tibia', 'cannon-hind', 'foot-hind']
    const [a, b, c, d] = names.map((m) => ix[m + '.' + s]), up = bones[a].parent
    H[a] = add(H[up], app(D[up], sub(bones[a].h, bones[up].h)))
    const v = [sub(bones[b].h, bones[a].h), sub(bones[c].h, bones[b].h), sub(bones[d].h, bones[c].h)]
    if (q.angles) {
      const tilt = roll((s === 'L' ? 1 : -1) * -(q.out ?? 0) * DEG), T = mul(yaw((s === 'L' ? 1 : -1) * (q.turn ?? 0) * DEG), tilt)
      const base = q.free ? I3 : D[up]
      D[a] = mul(base, mul(T, pitch(q.angles[0] * DEG))); D[b] = mul(base, mul(T, pitch(q.angles[1] * DEG))); D[c] = mul(base, mul(T, pitch(q.angles[2] * DEG))); D[d] = mul(base, mul(T, pitch(q.angles[3] * DEG)))
      H[b] = add(H[a], app(D[a], v[0])); H[c] = add(H[b], app(D[b], v[1])); H[d] = add(H[c], app(D[c], v[2]))
      continue
    }
    // where the fetlock has to be
    const g = sk.feet[end], P = (q.pitch ?? 0) * DEG, pivot = P < 0 ? g.toe : g.heel, F0 = bones[d].h, sx = s === 'L' ? -1 : 1
    const piv = [F0[0], 0, -pivot], arm = sub(F0, piv), foot = mul(yaw((q.yaw ?? 0) * DEG * -sx), pitch(P)), K = add(add(piv, app(foot, arm)), [sx * (q.x ?? 0), q.y ?? 0, -(q.f ?? 0)])
    const t = sub(K, H[a]), want = hypot(...t)
    const bend = end === 'H'
      ? (phi) => [0, -phi, -phi + phi * (g.couple ?? 1)]
      : (phi) => [0, phi, phi - (q.knee ?? 0) * DEG]
    const chain = (phi) => bend(phi).reduce((e, k, i) => add(e, app(pitch(k), v[i])), [0, 0, 0])
    let lo = (end === 'H' ? g.min ?? -40 : g.min ?? -45) * DEG, hi = (end === 'H' ? 150 : 150) * DEG
    // the chain is longest when straight; look for the bend from there
    let best = lo, len = 0
    for (let k = 0; k <= 40; k++) { const phi = mix(lo, hi, k / 40), l = hypot(...chain(phi)); if (l > len) { len = l; best = phi } }
    lo = best
    if (want > len) { miss = max(miss, want - len); hi = lo }
    for (let k = 0; k < 40 && hi > lo; k++) { const m = (lo + hi) / 2; hypot(...chain(m)) > want ? (lo = m) : (hi = m) }
    const phi = (lo + hi) / 2, e = chain(phi), sag = hypot(e[1], e[2]), tf = clamp(-t[2] / sag, -1, 1) * sag
    const back = bird || q.over ? 1 : 1
    const beta = back * (-acos(tf / sag)) - atan2(e[1], -e[2]), y1 = -sqrt(max(sag * sag - tf * tf, 0))
    // roll the leg's plane sideways: (e.x, y1) → (t.x, t.y)
    const rho = atan2(e[0], -y1) - atan2(t[0], -t[1]), R = roll(rho), an = bend(phi)
    D[a] = mul(R, pitch(beta + an[0])); D[b] = mul(R, pitch(beta + an[1])); D[c] = mul(R, pitch(beta + an[2])); D[d] = foot
    H[b] = add(H[a], app(D[a], v[0])); H[c] = add(H[b], app(D[b], v[1])); H[d] = add(H[c], app(D[c], v[2]))
  }
  // breathing: the trunk swells a little around its own axis
  for (const [name, k] of Object.entries(S)) { const i = ix[name]; D[i] = mul(D[i], [1 + k, 0, 0, 0, 1 + k * 0.6, 0, 0, 0, 1]) }
  return { D, H, miss }
}
export function toMatrices(sk, { D, H }, out, at) {
  sk.bones.forEach((b, i) => {
    const d = D[i], t = sub(H[i], app(d, b.h)), o = at + i * 12
    for (let r = 0; r < 3; r++) { out[o + r * 4] = d[r * 3]; out[o + r * 4 + 1] = d[r * 3 + 1]; out[o + r * 4 + 2] = d[r * 3 + 2]; out[o + r * 4 + 3] = t[r] }
  })
}
/** Where a rest-pose point [f,y,x] fixed to a bone goes. */
export const place = (sk, po, bone, [f, y, x = 0]) => { const i = sk.index[bone], q = add(po.H[i], app(po.D[i], sub([x, y, -f], sk.bones[i].h))); return [-q[2], q[1], q[0]] }

// ---- curves --------------------------------------------------------------------------------------------------------------
/** Smooth curve through keys [[t, v], …] on 0..1; loop closes it. */
export function keys(list, t, loop = true) {
  const n = list.length
  if (loop) t = ((t % 1) + 1) % 1
  let i = 0
  while (i < n && list[i][0] <= t) i++
  const g = (k) => (loop ? [list[((k % n) + n) % n][0] + Math.floor(k / n), list[((k % n) + n) % n][1]] : list[clamp(k, 0, n - 1)])
  const a = g(i - 2), b = g(i - 1), c = g(i), d = g(i + 1), h = c[0] - b[0] || 1e-6, u = clamp((t - b[0]) / h)
  const m0 = ((c[1] - a[1]) / (c[0] - a[0] || 1e-6)) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0] || 1e-6)) * h, u2 = u * u, u3 = u2 * u
  return b[1] * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + c[1] * (3 * u2 - 2 * u3) + m1 * (u3 - u2)
}
/** Quiet random wandering that closes after one loop: a few whole-numbered waves. */
export function drift(seed, n = 3) { const r = rng(seed), w = Array.from({ length: n }, (_, i) => [i + 1, r() * TAU, r.range(0.5, 1) / (i + 1)]); return (t) => w.reduce((s, [k, p, a]) => s + a * sin(TAU * k * t + p), 0) }
/** A short event (ear flick, tail swish) around t0 with the given width, on a loop. */
export const pulse = (t, t0, w) => { let d = (((t - t0 + 0.5) % 1) + 1) % 1 - 0.5; d /= w; return abs(d) < 1 ? 0.5 + 0.5 * cos(PI * d) : 0 }

/**
 * Path of one foot. g: { stride (m per cycle), duty, lift, off (heel-up at toe-off, °), fold (° while swinging), land (toe-up before landing), knee (max carpal bend), bias }.
 * u = phase of this foot, 0 = it touches down.
 */
export function foot(g, u) {
  u = ((u % 1) + 1) % 1
  const A = (g.stride * g.duty) / 2 + (g.bias ?? 0)
  if (u < g.duty) {
    const r = u / g.duty, w = g.rollFrom ?? 0.84
    return { f: A - g.stride * u, y: 0, x: -(g.narrow ?? 0), pitch: r > w ? -g.off * ((r - w) / (1 - w)) ** 1.6 : 0, knee: r > 0.9 ? 6 * smooth(0.9, 1, r) : 0, stance: r }
  }
  const s = (u - g.duty) / (1 - g.duty), s2 = s * s, s3 = s2 * s, v = -g.stride * (1 - g.duty) * (g.pull ?? 0.75)
  const f = (A - g.stride * g.duty) * (2 * s3 - 3 * s2 + 1) + v * (s3 - 2 * s2 + s) + A * (3 * s2 - 2 * s3) + v * (s3 - s2)
  const y = g.lift * keys([[0, 0], [0.12, 0.42], [0.36, 1], [0.68, 0.5], [0.9, 0.14], [1, 0]], s, false)
  return { f, y: max(y, 0), x: -(g.narrow ?? 0) + (g.swingOut ?? 0) * sin(PI * s), pitch: keys([[0, -g.off], [0.22, -g.fold], [0.5, -g.fold * 0.55], [0.8, g.land * 0.6], [0.92, g.land], [1, 0]], s, false), knee: g.knee ? keys([[0, 6], [0.2, g.knee * 0.72], [0.42, g.knee], [0.72, g.knee * 0.3], [0.9, 0], [1, 0]], s, false) : 0, swing: s }
}

/** Bends the neck so that the mouth (rest point `mouth` on the head) comes to height y; head = how far the head as a whole is turned from its rest position (°). Returns the bend in degrees. */
export function reach(sk, p, mouth, y, weights = [1, 1, 1], head = -20, range = [-80, 20], quiet = false) {
  let [lo, hi] = range
  const sum = weights.reduce((a, b) => a + b, 0), up = (p.chest?.pitch ?? 0) + (p.hips?.pitch ?? 0) + (p.loin?.pitch ?? 0)
  const at = (a) => { const q = { ...p, neck: weights.map((w) => ({ pitch: a * w })), head: { pitch: head - up - a * sum } }; return place(sk, pose(sk, q), 'head', mouth)[1] }
  // the first bend from above that reaches down, not the one with the neck curled under
  let low = hi, least = 1e9
  for (let a = hi; a >= range[0]; a -= 1) { const v = at(a); if (v < least) { least = v; low = a } if (v <= y) { lo = a; hi = a + 1; break } }
  if (least > y + 0.002) { if (!quiet) console.log(`   the mouth stays ${((least - y) * 1000).toFixed(0)} mm too high`); lo = hi = low }
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; at(m) > y ? (hi = m) : (lo = m) }
  return (lo + hi) / 2
}

/** Frames a clip from a function of the loop phase t (0..1). */
export function clip(sk, name, { seconds, fps = 30, speed = 0, marks, contacts, ...more }, fn) {
  const frames = max(2, Math.round(seconds * fps)), matrices = new Float32Array(frames * sk.bones.length * 12)
  let miss = 0
  for (let i = 0; i < frames; i++) { const q = pose(sk, fn(i / frames)); miss = max(miss, q.miss); toMatrices(sk, q, matrices, i * sk.bones.length * 12) }
  if (miss > 0.002) console.log(`   ${name}: a leg is ${(miss * 1000).toFixed(0)} mm too short`)
  return { name, fps, loop: true, speed: r5(speed), frames, ...(marks ? { marks } : {}), ...(contacts ? { contacts } : {}), ...more, matrices, fn }
}
