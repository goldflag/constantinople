// Clips of the animals. Quiet clips run at 15 frames a second, moving ones at 30.
import { PI, TAU, abs, min, max, sin, cos, clamp, mix, smooth } from './animals-core.mjs'
import { clip, foot, keys, drift, pulse, reach, pose, place } from './animals-rig.mjs'

const wave = (t, k = 1, p = 0) => sin(TAU * (k * t + p))
/**
 * Walk or trot of a hoofed animal. g: { seconds, stride, phases { LH, LF, RH, RF } (when each foot touches down), fore, hind (foot paths), sink (m the body is lower
 * than at rest), bob (m), nod (°), sway (°), hip (°), neck: [°, °, °], head (°), tail (°), ears }
 */
export function gait(sk, name, g) {
  const speed = g.stride / g.seconds, F = { stride: g.stride, ...g.fore }, H = { stride: g.stride, ...g.hind }, P = g.phases
  const fn = (t) => {
    const at = (l) => foot(l[1] === 'F' ? F : H, t - P[l]), feet = { LF: at('LF'), RF: at('RF'), LH: at('LH'), RH: at('RH') }
    const rel = (l) => { const h = l[1] === 'F' ? F : H; return clamp((feet[l].f - (h.bias ?? 0)) / ((h.stride * h.duty) / 2), -1.15, 1.15) }
    const two = g.trot ? 2 : 2, b = wave(t, two, g.bobAt ?? 0.1), b2 = wave(t, two, (g.bobAt ?? 0.1) + 0.12)
    const side = (rel('LH') - rel('RH')) / 2, fs = (rel('LF') - rel('RF')) / 2 // −1 … 1: left leg in front
    const lift = (l) => (feet[l].swing !== undefined ? sin(PI * feet[l].swing) : 0)
    return {
      root: [0, -g.sink + g.bob * b, 0.006 * (g.lateral ?? 1) * wave(t, 1, P.LH + 0.1)],
      hips: { pitch: (g.rock ?? 0.8) * wave(t, 2, 0.3), yaw: -side * (g.hip ?? 3), roll: (lift('RH') - lift('LH')) * (g.drop ?? 2) },
      loin: { yaw: side * (g.hip ?? 3) * 0.7, roll: -(lift('RH') - lift('LH')) * (g.drop ?? 2) * 0.6, pitch: -(g.rock ?? 0.8) * wave(t, 2, 0.3) },
      chest: { yaw: side * (g.hip ?? 3) * 0.3 + fs * (g.sway ?? 1.5), pitch: (g.chest ?? 0) + (g.heave ?? 0.5) * wave(t, 2, 0.55), roll: (lift('RF') - lift('LF')) * (g.drop ?? 2) * 0.5 },
      neck: [0, 1, 2].map((i) => ({ pitch: g.neck[i] + g.nod * [0.5, 0.3, 0.2][i] * -b2, yaw: -fs * (g.sway ?? 1.5) * 0.35 })),
      head: { pitch: g.head + g.nod * 0.55 * wave(t, 2, (g.bobAt ?? 0.1) + 0.02), roll: (g.headRoll ?? 0.8) * wave(t, 1, 0.2) },
      ears: { L: { pitch: (g.earBack ?? 0) + 5 * wave(t, 2, 0.2), roll: 4 * wave(t, 1, 0.1) + (g.earOut ?? 0) }, R: { pitch: (g.earBack ?? 0) + 5 * wave(t, 2, 0.28), roll: 4 * wave(t, 1, 0.15) - (g.earOut ?? 0) } },
      tail: [0, 1, 2].map((i) => ({ pitch: (g.tail?.[i] ?? 0) + 1.5 * wave(t, 2, -0.12 * i), roll: (g.wag ?? 4) * wave(t, 1, 0.05 - 0.1 * i) * [0.5, 0.8, 1][i] })),
      scapula: { L: { pitch: rel('LF') * (g.scap ?? 9) }, R: { pitch: rel('RF') * (g.scap ?? 9) } },
      feet,
    }
  }
  const step = Object.values(P).map((p) => ((p % 1) + 1) % 1 * g.seconds).sort((a, b) => a - b).map((v) => +v.toFixed(3))
  return clip(sk, name, { seconds: g.seconds, speed, marks: { step }, fps: g.fps }, fn)
}
export const LATERAL = (lag) => ({ LH: 0, LF: lag, RH: 0.5, RF: 0.5 + lag }), DIAGONAL = (lead = 0) => ({ LH: 0, RF: lead, RH: 0.5, LF: 0.5 + lead })
/** Standing: breath, weight moving from side to side, ears and tail at work. s: { seconds, sway, neck, head, turn (° the head looks round), ears, tail, rest: 'LH' (hoof tipped) } */
export function standing(sk, name, s) {
  const a = drift(s.seed ?? 1), b = drift((s.seed ?? 1) + 7, 4), c = drift((s.seed ?? 1) + 13, 4), breaths = Math.round(s.seconds / (s.breath ?? 3.4))
  const fn = (t) => {
    const w = a(t), look = s.look ? keys(s.look, t) : 0, dip = s.dip ? keys(s.dip, t) : 0, br = sin(TAU * breaths * t), earL = (s.flicks?.L ?? []).reduce((q, e) => q + pulse(t, e, 0.35 / s.seconds), 0), earR = (s.flicks?.R ?? []).reduce((q, e) => q + pulse(t, e, 0.35 / s.seconds), 0)
    const sw = (i) => (s.swish ?? []).reduce((q, [e, k]) => q + k * pulse(t - i * 0.12 / s.seconds, e, 0.9 / s.seconds) , 0), rest = s.rest ? { [s.rest]: { f: s.restF ?? 0.07, pitch: -(s.tip ?? 32), y: 0 } } : {}
    const hipRoll = s.rest ? (s.rest === 'LH' ? -1 : 1) * (s.slouch ?? 4) : 0
    return {
      root: [0.006 * b(t), -(s.sink ?? 0.004) - (s.rest ? 0.012 : 0), 0.012 * w * (s.sway ?? 1)],
      hips: { roll: hipRoll + 0.6 * w, pitch: 0.2 * c(t), yaw: 0.5 * b(t) }, loin: { roll: -hipRoll * 0.6 - 0.4 * w }, chest: { yaw: -0.5 * b(t), roll: -hipRoll * 0.3, pitch: (s.chestPitch ?? 0) + 0.25 * br },
      neck: [0, 1, 2].map((i) => ({ pitch: s.neck[i] + (s.crop ? 0.15 : 0.8) * c(t) * (s.sway ?? 1) + dip * [0.4, 0.35, 0.25][i], yaw: look * [0.2, 0.25, 0.25][i] })),
      head: { pitch: s.head + 0.8 * b(t) - dip * 0.3 + (s.crop ? s.crop * sin(TAU * Math.round(s.seconds * 0.9) * t) : 0), yaw: look * 0.35, roll: look * 0.06 }, jaw: { pitch: s.chew ? -(s.chew[1] ?? 5) * (0.5 + 0.5 * sin(TAU * s.chew[0] * s.seconds * t)) * smooth(0, 0.2, 0.6 + 0.6 * a(t)) : 0 },
      ears: { L: { pitch: (s.earBack ?? 0) - 26 * earL + 4 * b(t), roll: (s.earOut ?? 0) - 14 * earL, yaw: 18 * c(t) + 25 * earL }, R: { pitch: (s.earBack ?? 0) - 26 * earR + 4 * a(t), roll: -(s.earOut ?? 0) + 14 * earR, yaw: 14 * a(t) - 25 * earR } },
      tail: [0, 1, 2].map((i) => ({ pitch: s.tail?.[i] ?? 0, yaw: s.tailYaw?.[i] ?? 0, roll: (1.2 * b(t) + (s.swishAngle ?? 26) * sw(i)) * [0.5, 0.8, 0.9][i] })),
      feet: { LF: s.set?.LF ?? {}, RF: s.set?.RF ?? {}, LH: s.set?.LH ?? {}, RH: s.set?.RH ?? {}, ...rest }, swell: { chest: 0.008 * br, loin: 0.011 * br },
    }
  }
  return clip(sk, name, { seconds: s.seconds, fps: 15 }, fn)
}

/** Clips of donkey (k = 1) and mule. */
export function equidClips(d, k = 1) {
  const sk = d.sk, T = Math.sqrt(k)
  const base = { neck: [-3, -2, 0], head: 2, tail: [-3, 0, 0], earOut: 6, earBack: -8 }
  const walk = gait(sk, 'walk', {
    ...base, seconds: 1.1 * T, stride: 1.1 * k, phases: LATERAL(0.23), sink: 0.02 * k, bob: 0.008 * k, nod: 4, sway: 1.6, hip: 3.2, drop: 2, wag: 5, scap: 9,
    fore: { duty: 0.63, lift: 0.055 * k, off: 32, fold: 58, land: 5, knee: 54, bias: 0.02 * k, narrow: 0.022 * k }, hind: { duty: 0.63, lift: 0.042 * k, off: 28, fold: 44, land: 6, bias: 0.035 * k, narrow: 0.02 * k },
  })
  const trot = gait(sk, 'trot', {
    ...base, seconds: 0.62 * T, stride: 1.45 * k, trot: true, phases: DIAGONAL(0), sink: 0.034 * k, bob: 0.016 * k, bobAt: 0.3, nod: 1.5, sway: 1, hip: 2.4, drop: 1.2, neck: [3, 2, 0], wag: 4, scap: 11, earBack: -16,
    fore: { duty: 0.46, lift: 0.1 * k, off: 36, fold: 70, land: 6, knee: 78, bias: 0.01 * k, narrow: 0.03 * k }, hind: { duty: 0.46, lift: 0.075 * k, off: 32, fold: 56, land: 6, bias: 0.03 * k, narrow: 0.028 * k },
  })
  const calm = { earOut: 8, earBack: -6, sink: 0.004 * k }
  const stand = standing(sk, 'stand', { ...calm, seconds: 9, seed: 3, neck: [-6, -4, -2], head: 4, look: [[0, 0], [0.18, 4], [0.3, 16], [0.48, 14], [0.62, -3], [0.85, -8]], flicks: { L: [0.12, 0.55, 0.6], R: [0.33, 0.8] }, swish: [[0.25, 1], [0.32, -0.9], [0.74, 0.8]] })
  // dozing: head low, one hind foot resting on its tip
  const doze = standing(sk, 'stand-2', { ...calm, seconds: 11, seed: 8, neck: [-15, -12, -6], head: 14, earBack: 14, earOut: 24, rest: 'LH', restF: 0.055 * k, restY: 0.012 * k, look: [[0, 3], [0.5, -3]], flicks: { L: [0.4], R: [0.42, 0.9] }, swish: [[0.6, 0.7]] })
  const graze = grazing(sk, 'graze', { seconds: 9, seed: 5, mouth: d.mouthPoint, ground: 0.05 * k, face: -22, bow: 6, weights: [1.6, 0.9, 0.35], step: 0.11 * k, chew: [1.3, 6], swish: [[0.2, 1], [0.28, -0.9], [0.7, 1]], flicks: { L: [0.3], R: [0.65] }, earBack: -4, earOut: 8, sink: 0.012 * k })
  return [walk, trot, stand, doze, graze]
}
export function horseClips(d) {
  const sk = d.sk, base = { neck: [-3, -2, 0], head: 3, tail: [-6, 2, 2], earOut: 4, earBack: -4 }
  const walk = gait(sk, 'walk', {
    ...base, seconds: 1.12, stride: 1.6, phases: LATERAL(0.23), sink: 0.03, bob: 0.011, nod: 4, sway: 1.6, hip: 3, drop: 2, wag: 4, scap: 9,
    fore: { duty: 0.62, lift: 0.075, off: 32, fold: 60, land: 5, knee: 58, bias: 0.02, narrow: 0.026 }, hind: { duty: 0.62, lift: 0.055, off: 28, fold: 44, land: 6, bias: 0.05, narrow: 0.025 },
  })
  const trot = gait(sk, 'trot', {
    ...base, seconds: 0.66, stride: 2.2, trot: true, phases: DIAGONAL(0), sink: 0.045, bob: 0.026, bobAt: 0.3, nod: 1.2, sway: 0.8, hip: 2.2, drop: 1.2, neck: [2, 1, 0], head: -2, tail: [-18, 4, 6], wag: 4, scap: 12,
    fore: { duty: 0.42, lift: 0.15, off: 36, fold: 74, land: 6, knee: 84, bias: 0.01, narrow: 0.04 }, hind: { duty: 0.42, lift: 0.11, off: 32, fold: 58, land: 6, bias: 0.04, narrow: 0.035 },
  })
  const stand = standing(sk, 'stand', { seconds: 9, seed: 4, neck: [-7, -4, -2], head: 6, tail: [2, 0, 0], sink: 0.005, look: [[0, 0], [0.2, 12], [0.4, 9], [0.6, -10], [0.82, -6]], flicks: { L: [0.2, 0.7], R: [0.45, 0.5] }, swish: [[0.15, 0.7], [0.23, -0.7], [0.66, 0.8]], swishAngle: 18, earOut: 4 })
  const rest = standing(sk, 'stand-2', { seconds: 11, seed: 9, neck: [-20, -14, -6], head: 16, tail: [2, 0, 0], sink: 0.005, earOut: 16, earBack: 10, rest: 'RH', restF: 0.07, restY: 0.016, look: [[0, -2], [0.5, 4]], flicks: { L: [0.35], R: [0.8] }, swish: [[0.5, 0.6]], swishAngle: 18 })
  const graze = grazing(sk, 'graze', { seconds: 9, seed: 6, mouth: d.mouthPoint, ground: 0.062, face: -20, bow: 6, weights: [1.6, 0.9, 0.4], step: 0.16, chew: [1.2, 6], tail: [2, 0, 0], swish: [[0.3, 0.8], [0.4, -0.8]], swishAngle: 18, flicks: { L: [0.5], R: [0.15] }, earOut: 4, sink: 0.02 })
  return [walk, trot, stand, rest, graze]
}
/**
 * Head down to the ground, cropping and chewing; the forefeet a little apart. s: as standing() plus mouth (rest point on the head), ground (height of the
 * lips), face (° the head as a whole is turned from its rest position), weights, step
 */
export function grazing(sk, name, s) {
  const set = s.set ?? { LF: { f: s.step }, RF: { f: -s.step * 0.6 } }, bow = -(s.bow ?? 3)
  const p0 = { root: [0, -(s.sink ?? 0.01), 0], hips: {}, loin: {}, chest: { pitch: bow }, feet: set }
  const w = s.weights, sum = w.reduce((a, b) => a + b, 0)
  // ahead: how far the muzzle lies before the leading forefoot. The turn of the head decides that, the bend of the neck the height
  if (s.ahead !== undefined) {
    const toe = -sk.bones[sk.index['foot-fore.R']].t[2] + max(set.LF.f, set.RF.f), low = (face) => { const a = reach(sk, p0, s.mouth, s.ground, w, face, s.range, true); return place(sk, pose(sk, { ...p0, neck: w.map((k) => ({ pitch: a * k })), head: { pitch: face - bow - a * sum } }), 'head', s.mouth) }
    let best = 1e9, face = s.face, got = 0
    for (let a = s.faces?.[0] ?? -45; a <= (s.faces?.[1] ?? 20); a += 1) { const m = low(a), c = abs(m[0] - toe - s.ahead) + 4 * max(0, m[1] - s.ground - 0.004); if (c < best) { best = c; face = a; got = m } }
    s = { ...s, face }
    console.log(`   ${name}: muzzle ${((got[0] - toe) * 100).toFixed(0)} cm before the leading forefoot, ${(got[1] * 100).toFixed(1)} cm high, head turned ${face}`)
  }
  const bend = reach(sk, p0, s.mouth, s.ground, w, s.face, s.range)
  return standing(sk, name, { ...s, set, chestPitch: bow, neck: w.map((k) => k * bend), head: s.face - bow - bend * sum, look: s.look ?? [[0, 6], [0.3, -9], [0.6, 8], [0.8, -3]], crop: s.crop ?? 2.2 })
}

/**
 * Clips of the cloven-footed and of the camel, from few numbers. o: { walk: gait values, pull: changes for a second gait under load, stand, graze, sniff, lie } with lengths in metres.
 */
export function farmClips(d, o) {
  const sk = d.sk, out = []
  if (o.walk) out.push(gait(sk, 'walk', { neck: [0, 0, 0], head: 0, phases: LATERAL(0.22), ...o.walk }))
  if (o.pull) out.push(gait(sk, 'pull', { neck: [0, 0, 0], head: 0, phases: LATERAL(0.22), ...o.walk, ...o.pull }))
  if (o.stand) out.push(standing(sk, 'stand', { neck: [0, 0, 0], head: 0, ...o.stand }))
  if (o.graze) out.push(grazing(sk, 'graze', { mouth: d.mouthPoint, weights: [1.5, 0.9, 0.4], ...o.graze }))
  if (o.sniff) out.push(grazing(sk, 'sniff', { mouth: d.mouthPoint, weights: [1, 1, 0.6], ...o.sniff }))
  if (o.lie) out.push(lying(sk, 'lie', { neck: [0, 0, 0], head: 0, ...o.lie }))
  return out
}
/** Angles for legs given as directions of the segments in the side view: 0 = forwards, −90 = down, 180 = backwards. */
export function aim(sk, end, dirs) {
  const names = sk.kind === 'bird' ? ['femur', 'tibia', 'tarsus'] : end === 'F' ? ['humerus', 'radius', 'cannon-fore', 'foot-fore'] : ['femur', 'tibia', 'cannon-hind', 'foot-hind'], at = (n) => sk.bones[sk.index[n + '.R']]
  return dirs.map((want, i) => { if (want === null) return 0; const b = at(names[i]), to = i < names.length - 1 ? at(names[i + 1]).h : b.t, rest = Math.atan2(to[1] - b.h[1], -(to[2] - b.h[2])) / (PI / 180); let a = want - rest; while (a > 180) a -= 360; while (a < -180) a += 360; return a })
}
/** Directions for a folded leg: start height of its upper joint, then for each segment the height its lower end should have and which way it points (1 = forwards, −1 = backwards). */
export function fold(sk, end, drop, plan, start) {
  const names = end === 'F' ? ['humerus', 'radius', 'cannon-fore', 'foot-fore'] : ['femur', 'tibia', 'cannon-hind', 'foot-hind'], at = (n) => sk.bones[sk.index[n + '.R']]
  let y = start ?? at(names[0]).h[1] - drop
  return plan.map(([h, way], i) => { const b = at(names[i]), to = i < names.length - 1 ? at(names[i + 1]).h : b.t, L = Math.hypot(to[1] - b.h[1], to[2] - b.h[2]), s = clamp((h - y) / L, -0.985, 0.985), a = Math.asin(s) / (PI / 180); y += L * s; return way > 0 ? a : 180 - a })
}
/** Lying on the breast with folded legs. s: as standing() plus drop (m), trunk { hips, loin, chest }, fore / hind: directions of the segments, outF / outH (°), side: legs of L and R differ by these degrees */
/** Tail let down behind a resting animal: pitches that bring the ends of its three bones to the heights y. */
function laid(sk, up, y, yaw = [0, 0, 0]) {
  const tail = [{}, {}, {}], ends = [0, 1, 2].map((i) => { const b = sk.bones[sk.index['tail' + (i + 1)]]; return { name: b.name, h: [-b.h[2], b.h[1], b.h[0]], t: [-b.t[2], b.t[1], b.t[0]] } })
  for (let i = 0; i < 3; i++) { let best = 1e9, at = 0; for (let a = -130; a <= 130; a += 1) { tail[i] = { pitch: a, yaw: yaw[i] }; const q = pose(sk, { ...up, feet: {}, tail }), e = place(sk, q, ends[i].name, ends[i].t), h = place(sk, q, ends[i].name, ends[i].h), c = abs(e[1] - y[i]) + max(0, e[0] - h[0] + 0.01) * 2; if (c < best) { best = c; at = a } } tail[i] = { pitch: at, yaw: yaw[i] } }
  return tail.map((q) => q.pitch)
}
export function lying(sk, name, s) {
  if (s.tailAt) s = { ...s, tail: laid(sk, { root: [s.shift ?? 0, -s.drop, 0], ...s.trunk }, s.tailAt, s.tailYaw), swish: [] }
  const base = { sway: 0.3, ...s }, clipOf = standing(sk, name, base), legs = {}
  for (const l of ['LF', 'RF', 'LH', 'RH']) { const end = l[1], plan = s.legs?.[l] ?? (end === 'F' ? s.fore : s.hind), v = Array.isArray(plan[0]) ? fold(sk, end, s.drop, plan) : plan; legs[l] = { angles: aim(sk, end, v), out: s.outs?.[l] ?? (end === 'F' ? s.outF ?? 4 : s.outH ?? 12), turn: s.turns?.[l] ?? 0, free: true } }
  return clip(sk, name, { seconds: s.seconds, fps: 15 }, (t) => {
    const p = clipOf.fn(t), T = s.trunk ?? {}, plus = (a, b) => ({ pitch: (a?.pitch ?? 0) + (b?.pitch ?? 0), yaw: (a?.yaw ?? 0) + (b?.yaw ?? 0), roll: (a?.roll ?? 0) + (b?.roll ?? 0) })
    return { ...p, root: [s.shift ?? 0, -s.drop, 0], hips: plus({ pitch: 0, yaw: 0, roll: 0 }, T.hips), loin: plus({ pitch: 0 }, T.loin), chest: plus({ pitch: p.chest.pitch * 0.4 }, T.chest), feet: legs }
  })
}
export const farm = {
  ox: {
    walk: { seconds: 1.42, stride: 1.26, sink: 0.03, bob: 0.008, nod: 3.5, sway: 1.8, hip: 3.4, drop: 2, wag: 5, scap: 8, neck: [-5, -3, 0], head: 4, tail: [-2, 1, 1], earOut: 5, fore: { duty: 0.66, lift: 0.055, off: 30, fold: 52, land: 4, knee: 50, bias: 0.02, narrow: 0.03 }, hind: { duty: 0.66, lift: 0.045, off: 27, fold: 42, land: 5, bias: 0.04, narrow: 0.028 } },
    pull: { seconds: 1.5, stride: 1.12, nod: 1.6, neck: [-9, -4, 0], head: 0, chest: -1.5, earBack: -10 },
    stand: { seconds: 10, seed: 21, neck: [-6, -4, 0], head: 5, look: [[0, 0], [0.2, 9], [0.45, 6], [0.65, -12], [0.85, -5]], flicks: { L: [0.1, 0.5], R: [0.35, 0.72, 0.76] }, swish: [[0.2, 1], [0.28, -0.9], [0.62, 0.9], [0.69, -0.7]], swishAngle: 24, chew: [1.1, 7] },
    graze: { seconds: 10, seed: 22, ground: 0.045, face: -14, ahead: 0.28, set: { LF: { f: 0.02 }, RF: { f: -0.1 } }, sink: 0.095, bow: 21, weights: [1.3, 0.4, 0.15], flicks: { L: [0.4], R: [0.15, 0.8] }, swish: [[0.3, 1], [0.38, -1], [0.85, 0.7]], chew: [1.1, 6] },
    lie: { seconds: 10, seed: 23, drop: 0.512, neck: [4, 2, 0], head: 0, look: [[0, 6], [0.3, 14], [0.6, -8]], flicks: { L: [0.3], R: [0.7] }, chew: [1.1, 8], fore: [[0.1, -1], [0.06, 1], [0.055, -1], [0.05, -1]], hind: [[0.2, 1], [0.065, -1], [0.055, 1], [0.03, 1]], outF: 6, outH: 24, trunk: { hips: { roll: 5 }, loin: { roll: -3 } }, tailAt: [0.42, 0.075, 0.03], tailYaw: [0, 6, 14] },
  },
  goat: {
    walk: { seconds: 0.86, stride: 0.72, sink: 0.012, bob: 0.005, nod: 3.5, sway: 1.8, hip: 3.4, drop: 2.2, wag: 3, scap: 10, neck: [-2, -2, 0], head: 2, earOut: 4, fore: { duty: 0.62, lift: 0.035, off: 34, fold: 58, land: 5, knee: 56, bias: 0.01, narrow: 0.02 }, hind: { duty: 0.62, lift: 0.028, off: 30, fold: 46, land: 6, bias: 0.018, narrow: 0.018 } },
    stand: { seconds: 8, seed: 31, breath: 2, neck: [0, 0, 0], head: 2, look: [[0, 4], [0.15, 26], [0.35, 22], [0.5, -20], [0.72, -26], [0.88, 0]], flicks: { L: [0.25, 0.7], R: [0.1, 0.55] }, swish: [[0.4, 1], [0.43, -1], [0.46, 1]], swishAngle: 14, chew: [1.7, 8] },
    graze: { seconds: 8, seed: 32, breath: 2, ground: 0.018, face: -42, ahead: 0.25, set: { LF: { f: 0 }, RF: { f: -0.06 } }, sink: 0.07, bow: 24, weights: [1.3, 0.4, 0.15], flicks: { L: [0.5], R: [0.2] }, swish: [[0.6, 1], [0.63, -1], [0.66, 1]], swishAngle: 14, chew: [1.8, 6] },
    lie: { seconds: 9, seed: 33, breath: 2, drop: 0.327, neck: [6, 2, 0], head: -4, look: [[0, 8], [0.3, 20], [0.6, -14]], flicks: { L: [0.3], R: [0.7] }, chew: [1.7, 8], fore: [[0.05, -1], [0.03, 1], [0.025, -1], [0.022, -1]], hind: [[0.1, 1], [0.03, -1], [0.026, 1], [0.014, 1]], outF: 6, outH: 24, trunk: { hips: { roll: 5 }, loin: { roll: -3 } } },
  },
  pig: {
    walk: { seconds: 0.72, stride: 0.6, sink: 0.012, bob: 0.004, nod: 3, sway: 2, hip: 3.6, drop: 2.4, wag: 8, scap: 9, neck: [-3, -3, 0], head: 2, fore: { duty: 0.62, lift: 0.03, off: 30, fold: 48, land: 4, knee: 48, bias: 0.008, narrow: 0.022 }, hind: { duty: 0.62, lift: 0.024, off: 27, fold: 40, land: 5, bias: 0.012, narrow: 0.02 } },
    stand: { seconds: 8, seed: 41, breath: 2, neck: [-2, -2, 0], head: 2, look: [[0, 4], [0.2, 14], [0.4, 8], [0.6, -14], [0.85, -4]], flicks: { L: [0.2, 0.6], R: [0.4, 0.85] }, swish: [[0.3, 1], [0.35, -1], [0.7, 1], [0.74, -1]], swishAngle: 30, earOut: 3 },
    graze: { seconds: 7, seed: 42, breath: 1.8, ground: 0.012, face: -32, step: 0.05, sink: 0.02, bow: 8, weights: [1, 1, 0.8], crop: 5, look: [[0, 10], [0.2, -14], [0.45, 12], [0.7, -10]], flicks: { L: [0.4], R: [0.75] }, swish: [[0.2, 1], [0.25, -1], [0.6, 1], [0.65, -1]] },
    sniff: { seconds: 6, seed: 43, breath: 1.4, ground: 0.05, face: -18, step: 0.05, sink: 0.014, bow: 6, weights: [1, 1, 0.8], crop: 3.5, look: [[0, 12], [0.3, -16], [0.6, 16], [0.8, -6]], swish: [[0.5, 1], [0.55, -1]] },
    lie: { seconds: 9, seed: 44, breath: 2.2, drop: 0.218, neck: [-6, -4, 0], head: 0, look: [[0, 3], [0.5, -4]], flicks: { L: [0.3], R: [0.7] }, fore: [[0.07, -1], [0.035, 1], [0.03, -1], [0.026, -1]], hind: [[0.11, 1], [0.035, -1], [0.028, 1], [0.014, 1]], outF: 8, outH: 26, trunk: { hips: { roll: 5 }, loin: { roll: -3 } } },
  },
  camel: {
    walk: { seconds: 1.75, stride: 1.95, phases: LATERAL(0.14), sink: 0.05, bob: 0.014, nod: 3, sway: 1.6, hip: 2.8, drop: 2, wag: 4, scap: 8, lateral: 3, neck: [-2, -1, 0], head: 2, fore: { duty: 0.64, lift: 0.09, off: 26, fold: 52, land: 3, knee: 58, bias: 0.04, narrow: 0.045 }, hind: { duty: 0.64, lift: 0.07, off: 24, fold: 40, land: 3, bias: 0.06, narrow: 0.04 } },
    stand: { seconds: 10, seed: 51, breath: 4, neck: [0, 0, 0], head: 2, look: [[0, 0], [0.2, 24], [0.42, 18], [0.62, -22], [0.85, -8]], flicks: { L: [0.2], R: [0.6] }, swish: [[0.3, 1], [0.38, -0.8]], chew: [0.9, 9] },
    lie: { seconds: 11, seed: 52, breath: 4, drop: 0.81, neck: [4, 2, 0], head: 2, look: [[0, 6], [0.3, 22], [0.6, -14]], flicks: { L: [0.3], R: [0.7] }, chew: [0.9, 9], fore: [[0.24, -1], [0.07, 1], [0.09, -1], [0.085, -1]], hind: [[0.42, 1], [0.07, -1], [0.155, 1], [0.13, 1]], outF: 4, outH: 13, tail: [-8, 4, 10] },
  },
}
farm.sheep = { ...farm.goat, walk: { ...farm.goat.walk, neck: [-3, -3, 0], head: 4, seconds: 0.84, stride: 0.66 }, stand: { ...farm.goat.stand, seed: 35, neck: [-2, -2, 0], look: [[0, 2], [0.3, 14], [0.6, -12]] }, graze: { ...farm.goat.graze, seed: 36, face: -36 }, lie: { ...farm.goat.lie, seed: 37, drop: 0.29 } }

/** Sitting on the haunches with straight forelegs, as dogs and cats do. s: as standing() plus drop, shift, trunk { hips, loin, chest } in °, fore: f of the forefeet, hind: plan for fold(), outH */
export function sitting(sk, name, s) {
  if (s.tailAt) s = { ...s, tail: laid(sk, { root: [s.shift ?? 0, -s.drop, 0], hips: { pitch: s.trunk.hips }, loin: { pitch: s.trunk.loin }, chest: { pitch: s.trunk.chest } }, s.tailAt, s.tailYaw) }
  const base = standing(sk, name, { sway: 0.4, neck: [0, 0, 0], head: 0, ...s }), T = s.trunk, up = { root: [s.shift ?? 0, -s.drop, 0], hips: { pitch: T.hips }, loin: { pitch: T.loin }, chest: { pitch: T.chest } }
  const hip = pose(sk, { ...up, feet: {} }).H[sk.index['femur.R']][1], legs = (l) => ({ angles: aim(sk, 'H', fold(sk, 'H', 0, s.hind, hip)), out: s.outH ?? 14, turn: s.turnH ?? 6, free: true })
  return clip(sk, name, { seconds: s.seconds, fps: 15 }, (t) => { const p = base.fn(t); return { ...p, root: [up.root[0], up.root[1], p.root[2] * 0.4], hips: { ...p.hips, pitch: T.hips }, loin: { ...p.loin, pitch: T.loin }, chest: { ...p.chest, pitch: T.chest + p.chest.pitch }, feet: { LF: { f: s.fore, x: s.narrow ?? 0 }, RF: { f: s.fore - (s.split ?? 0.01), x: s.narrow ?? 0 }, LH: legs('LH'), RH: legs('RH') } } })
}
export function dogClips(d) {
  const sk = d.sk, tail = [-38, -26, -22] // carried as a sickle over the back
  const walk = gait(sk, 'walk', {
    seconds: 0.7, stride: 0.7, phases: LATERAL(0.2), sink: 0.02, bob: 0.005, nod: 3, sway: 2.2, hip: 4, drop: 3, neck: [-3, -2, 0], head: 0, tail, wag: 9, scap: 13, earOut: 0,
    fore: { duty: 0.6, lift: 0.04, off: 34, fold: 52, land: 6, knee: 62, bias: 0.006, narrow: 0.014 }, hind: { duty: 0.6, lift: 0.03, off: 30, fold: 40, land: 6, bias: 0.01, narrow: 0.012 },
  })
  const trot = gait(sk, 'trot', {
    seconds: 0.44, stride: 0.95, trot: true, phases: DIAGONAL(0), sink: 0.024, bob: 0.01, bobAt: 0.3, nod: 1, sway: 1.2, hip: 3, drop: 1.6, neck: [-4, -3, 0], head: 4, tail: [-20, -14, -10], wag: 6, scap: 14, earBack: -8,
    fore: { duty: 0.42, lift: 0.055, off: 36, fold: 60, land: 6, knee: 76, bias: 0.006, narrow: 0.022 }, hind: { duty: 0.42, lift: 0.045, off: 32, fold: 50, land: 6, bias: 0.01, narrow: 0.018 },
  })
  const calm = { breath: 1.4, sway: 0.5, swishAngle: 30 }
  const stand = standing(sk, 'stand', { ...calm, seconds: 7, seed: 5, neck: [2, 2, 0], head: 0, look: [[0, 10], [0.2, 32], [0.36, 30], [0.5, -10], [0.72, -34], [0.88, -6]], flicks: { L: [0.3, 0.9], R: [0.1, 0.62] }, tail, swish: [[0.1, 0.8], [0.18, -0.8], [0.27, 0.8], [0.35, -0.7]] })
  const sit = sitting(sk, 'sit', { ...calm, seconds: 8, seed: 6, drop: 0.29, shift: -0.02, trunk: { hips: 44, loin: 2, chest: -6 }, fore: -0.095, hind: [[0.17, 1], [0.05, -1], [0.031, 1], [0.006, 1]], outH: 20, neck: [-14, -14, -6], head: -8, look: [[0, 0], [0.15, 26], [0.4, 30], [0.55, -14], [0.8, -30], [0.93, -4]], flicks: { L: [0.25], R: [0.7] }, tailAt: [0.052, 0.038, 0.036], tailYaw: [8, 14, 20], swish: [[0.2, 0.5], [0.28, -0.4]], swishAngle: 14 })
  const lie = lying(sk, 'lie', { ...calm, seconds: 9, seed: 7, drop: 0.252, neck: [-2, -4, -2], head: -2, look: [[0, 4], [0.25, 20], [0.45, 14], [0.7, -22], [0.9, -6]], flicks: { L: [0.2, 0.8], R: [0.5] }, fore: [[0.036, -1], [0.03, 1], [0.028, 1], [0.005, 1]], hind: [[0.115, 1], [0.034, -1], [0.031, 1], [0.006, 1]], outF: 4, outH: 24, trunk: { hips: { roll: 6 }, loin: { roll: -4 } }, tailAt: [0.09, 0.028, 0.02], tailYaw: [6, 10, 10], swish: [] })
  const sniff = grazing(sk, 'sniff', { ...calm, seconds: 6, seed: 8, breath: 0.8, mouth: d.mouthPoint, ground: 0.02, face: -36, weights: [1.4, 0.8, 0.3], step: 0.03, sink: 0.05, bow: 16, crop: 3, look: [[0, 10], [0.2, -14], [0.45, 16], [0.7, -12]], tail, swish: [[0.2, 0.8], [0.28, -0.8], [0.6, 0.8], [0.68, -0.8]] })
  return [walk, trot, stand, sit, lie, sniff]
}
export function catClips(d) {
  const sk = d.sk, calm = { breath: 2, sway: 0.3, swishAngle: 24 }
  const walk = gait(sk, 'walk', {
    seconds: 0.62, stride: 0.35, phases: LATERAL(0.2), sink: 0.013, bob: 0.0025, nod: 1.5, sway: 2.6, hip: 5, drop: 3, neck: [-10, -8, -2], head: 8, tail: [-14, -10, -30], wag: 7, scap: 16, lateral: 0.4,
    fore: { duty: 0.63, lift: 0.02, off: 36, fold: 54, land: 6, knee: 60, bias: 0.004, narrow: 0.014 }, hind: { duty: 0.63, lift: 0.015, off: 32, fold: 42, land: 6, bias: 0.006, narrow: 0.012 },
  })
  const stand = standing(sk, 'stand', { ...calm, seconds: 7, seed: 61, neck: [0, 0, 0], head: 0, look: [[0, 6], [0.2, 34], [0.4, 30], [0.52, -24], [0.8, -34], [0.93, 0]], flicks: { L: [0.3], R: [0.65] }, tail: [-6, -8, -26], swish: [[0.2, 0.7], [0.32, -0.7], [0.7, 0.6], [0.82, -0.6]] })
  const sit = sitting(sk, 'sit', { ...calm, seconds: 9, seed: 62, drop: 0.135, shift: 0.0, trunk: { hips: 46, loin: -3, chest: -17 }, fore: -0.026, narrow: -0.008, split: 0.003, hind: [[0.085, 1], [0.028, -1], [0.0145, 1], [0.002, 1]], outH: 24, neck: [-12, -10, -4], head: -8, look: [[0, 0], [0.12, 22], [0.35, 26], [0.5, -20], [0.75, -30], [0.9, -4]], flicks: { L: [0.2, 0.6], R: [0.45] }, tailAt: [0.026, 0.014, 0.012], tailYaw: [22, 38, 46], swish: [] })
  const lie = lying(sk, 'lie', { ...calm, seconds: 10, seed: 63, drop: 0.118, neck: [-2, -4, -2], head: 0, look: [[0, 2], [0.3, 12], [0.6, -14]], flicks: { L: [0.3], R: [0.75] }, fore: [[0.019, -1], [0.0165, 1], [0.014, 1], [0.002, 1]], hind: [[0.055, 1], [0.017, -1], [0.0145, 1], [0.002, 1]], outF: 5, outH: 26, trunk: { hips: { roll: 5 }, loin: { roll: -3 } }, tailAt: [0.04, 0.014, 0.012], tailYaw: [15, 32, 42], swish: [] })
  return [walk, stand, sit, lie]
}

/** Two-legged walk with the head thrust forward once a step and held still in between, as fowl do. */
export function strut(sk, name, g) {
  const speed = g.stride / g.seconds, H = { stride: g.stride, ...g.leg }
  const fn = (t) => {
    const L = foot(H, t), R = foot(H, t - 0.5), u = (t * 2 + (g.headAt ?? 0.15)) % 1
    // the head stays where it is in the world for most of a step, then darts forward
    const hold = g.thrust ?? 0.32, half = g.stride / 2, k = u < 1 - hold ? 0.5 - u / (1 - hold) : -0.5 + smooth(0, 1, (u - 1 + hold) / hold), z = k * half * (1 - hold) * (g.bobbing ?? 1)
    const lift = (q) => (q.swing !== undefined ? sin(PI * q.swing) : 0), w = lift(R) - lift(L), arm = g.neckLength
    const a = Math.asin(clamp(z / arm, -0.9, 0.9)) / (PI / 180)
    return {
      root: [0, -g.sink + g.bob * sin(TAU * (2 * t + 0.1)), g.shift * w * -1], body: { pitch: (g.pitch ?? 0) + (g.rock ?? 1.5) * sin(TAU * (2 * t + 0.3)), roll: -w * (g.roll ?? 3), yaw: (g.yaw ?? 3) * sin(TAU * t) },
      neck: [{ pitch: -a * 0.7 + g.neck[0], roll: w * (g.roll ?? 3) * 0.6 }, { pitch: -a * 0.5 + g.neck[1], roll: w * (g.roll ?? 3) * 0.4 }, { pitch: a * 0.2 + g.neck[2] }, { pitch: a * 0.4 + g.neck[3] }], head: { pitch: a * 0.6 + (g.head ?? 0) - (g.pitch ?? 0), yaw: -(g.yaw ?? 3) * sin(TAU * t) },
      tail: { pitch: (g.tail ?? 0) + 1.5 * sin(TAU * (2 * t + 0.6)), yaw: 2 * sin(TAU * t) }, feet: { LH: L, RH: R }, wings: g.wings,
    }
  }
  return clip(sk, name, { seconds: g.seconds, speed, marks: { step: [0, +(g.seconds / 2).toFixed(3)] } }, fn)
}
/** Fowl standing: quick turns of the head with rests in between. s: { seconds, looks: [[t, yaw, pitch]…], neck, head } */
export function perch(sk, name, s) {
  const a = drift(s.seed ?? 1), jump = (k) => (t) => { // steps with fast transitions
    const l = s.looks, n = l.length
    let i = 0
    while (i < n && l[i][0] <= t) i++
    const p = l[(i - 1 + n) % n], q = l[i % n], next = i < n ? q[0] : 1 + q[0]
    return mix(p[k], q[k], smooth(next - 0.12 / s.seconds, next, t))
  }
  const yaw = jump(1), dip = jump(2), br = Math.round(s.seconds / 1.6)
  return clip(sk, name, { seconds: s.seconds, fps: 20 }, (t) => ({
    root: [0, -(s.sink ?? 0.003), 0.002 * a(t)], body: { pitch: (s.pitch ?? 0) + 0.7 * a(t), roll: 0.8 * a(t) },
    neck: [0, 1, 2, 3].map((i) => ({ yaw: yaw(t) * [0.1, 0.2, 0.2, 0.2][i], pitch: s.neck[i] + dip(t) * [0.3, 0.2, 0, -0.1][i] })), head: { yaw: yaw(t) * 0.3, pitch: (s.head ?? 0) - dip(t) * 0.4, roll: yaw(t) * 0.12 },
    tail: { pitch: (s.tail ?? 0) + 1.5 * a(t) }, swell: { body: 0.012 * sin(TAU * br * t) }, feet: { LH: s.set?.L ?? {}, RH: s.set?.R ?? {} }, wings: s.wings,
  }))
}
/** Pecking or grazing fowl: the beak goes down to the ground in quick jabs. s: { seconds, low: { body, neck[4], head } in °, tip (rest point of the beak), jabs: [[t from, t to, count]…], looks } */
export function pecking(sk, name, s) {
  const L = s.low, at = (u, more = {}) => ({ root: [0, -(s.sink ?? 0.004) - (s.dive ?? 0) * u, 0], body: { pitch: L.body * u }, neck: L.neck.map((a, i) => ({ pitch: a * u, yaw: (more.yaw ?? 0) * 0.25 })), head: { pitch: L.head * u, yaw: (more.yaw ?? 0) * 0.3 }, tail: { pitch: -(s.tail ?? 0.5) * L.body * u * 0.5 }, feet: { LH: s.set?.L ?? {}, RH: s.set?.R ?? {} }, wings: s.wings })
  let lo = 0, hi = 1.6
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, p = at(m); place(sk, pose(sk, p), 'head', s.tip)[1] > 0.002 ? (lo = m) : (hi = m) }
  if (hi > 1.55) console.log(`   ${name}: the beak does not reach the ground`)
  const deep = (lo + hi) / 2, side = drift(s.seed ?? 3), br = Math.round(s.seconds / 1.6)
  return clip(sk, name, { seconds: s.seconds, fps: 20 }, (t) => {
    let u = s.rest ?? 0.12, yaw = 26 * side(t)
    for (const [a, b, n] of s.jabs) { const k = smooth(a - 0.35 / s.seconds, a, t) * smooth(b + 0.4 / s.seconds, b, t), q = ((t - a) / (b - a)) * n; if (k > 0) { const jab = t > a && t < b ? abs(sin(PI * q)) ** 3 : 0, d = mix(s.hover ?? 0.72, 1, jab); u = mix(u, d, k); yaw = mix(yaw, 14 * sin(Math.floor(q) * 2.4 + a * 30), k) } }
    const p = at(deep * u, { yaw: yaw * (1 - 0.4 * u) })
    return { ...p, swell: { body: 0.01 * sin(TAU * br * t) } }
  })
}
export function henClips(d) {
  const sk = d.sk
  return [
    strut(sk, 'walk', { seconds: 0.8, stride: 0.27, sink: 0.012, bob: 0.004, shift: 0.007, neckLength: 0.13, neck: [0, 0, 0, 0], leg: { duty: 0.62, lift: 0.032, off: 30, fold: 58, land: 6, bias: 0.006, narrow: 0.014, pull: 0.6, rollFrom: 0.88 }, tail: 4 }),
    perch(sk, 'stand', { seconds: 8, neck: [0, 0, 0, 0], looks: [[0, 0, 0], [0.09, 35, 0], [0.2, -30, 6], [0.31, -52, 0], [0.42, 12, -8], [0.55, 48, 10], [0.68, 20, -4], [0.8, -24, 0], [0.92, 0, 6]] }),
    pecking(sk, 'peck', { seconds: 7, seed: 71, low: { body: -30, neck: [-52, -38, -12, 0], head: 50 }, tip: d.beakTip, sink: 0.012, dive: 0.022, jabs: [[0.08, 0.36, 5], [0.55, 0.88, 6]] }),
  ]
}
export function gooseClips(d) {
  const sk = d.sk
  return [
    strut(sk, 'walk', { seconds: 0.92, stride: 0.4, sink: 0.014, bob: 0.005, shift: 0.016, roll: 6, yaw: 5, bobbing: 0.35, neckLength: 0.3, neck: [0, 0, 0, 0], leg: { duty: 0.63, lift: 0.04, off: 26, fold: 54, land: 4, bias: 0.01, narrow: 0.03, pull: 0.6, rollFrom: 0.88 }, tail: 2 }),
    perch(sk, 'stand', { seconds: 9, neck: [0, 0, 0, 0], looks: [[0, 0, 0], [0.12, 24, 0], [0.3, -18, 8], [0.45, -40, 2], [0.6, 8, -6], [0.75, 38, 4], [0.9, 10, 0]] }),
    pecking(sk, 'peck', { seconds: 8, seed: 72, low: { body: -9, neck: [-58, -46, -14, 6], head: 48 }, tip: d.beakTip, sink: 0.012, hover: 0.88, rest: 0.05, jabs: [[0.1, 0.42, 6], [0.6, 0.9, 5]] }),
  ]
}
/** On the ground the pigeon's flight wings are scaled to nothing; in the air it is the folded wing that shrinks. */
export function pigeonClips(d) {
  const sk = d.sk, still = { L: [{}, { scale: 0.002 }, {}], R: [{}, { scale: 0.002 }, {}] }
  const fly = clip(sk, 'fly', { seconds: 0.3, fps: 60, speed: 0 }, (t) => {
    const beat = sin(TAU * t), a = 12 + 52 * beat, lag = sin(TAU * (t - 0.13)), fold = max(0, cos(TAU * (t - 0.02))) // upstroke: the hand bends in
    const wing = (s) => [{ scale: [0.55, 0.7, 0.8] }, { roll: -s * a, pitch: 10 * cos(TAU * t), yaw: -s * 4 }, { roll: -s * (24 * lag - 16), yaw: -s * (8 + 26 * fold), pitch: 8 * cos(TAU * t) }]
    return { root: [0, 0.012 * -beat, 0], body: { pitch: 8 + 2 * beat }, neck: [{ pitch: -24 }, { pitch: -16 }, { pitch: 2 }, { pitch: 8 }], head: { pitch: 20 - 2 * beat }, tail: { pitch: 4 * beat }, wings: { L: wing(-1), R: wing(1) }, feet: { LH: { angles: aim(sk, 'H', [150, -170, 178]).concat(60), out: 0 }, RH: { angles: aim(sk, 'H', [150, -170, 178]).concat(60), out: 0 } } }
  })
  return [
    strut(sk, 'walk', { seconds: 0.42, stride: 0.11, sink: 0.006, bob: 0.002, shift: 0.004, roll: 4, yaw: 4, neckLength: 0.065, neck: [0, 0, 0, 0], leg: { duty: 0.6, lift: 0.012, off: 28, fold: 50, land: 5, bias: 0.002, narrow: 0.007, pull: 0.6, rollFrom: 0.88 }, wings: still }),
    perch(sk, 'stand', { seconds: 7, neck: [0, 0, 0, 0], wings: still, looks: [[0, 0, 0], [0.1, 40, 0], [0.24, -20, 4], [0.36, -48, 0], [0.5, 10, -6], [0.63, 52, 6], [0.8, -10, 0], [0.92, 0, 4]] }),
    pecking(sk, 'peck', { seconds: 5, seed: 73, low: { body: -30, neck: [-40, -34, -16, 0], head: 40 }, tip: d.beakTip, sink: 0.006, jabs: [[0.08, 0.4, 6], [0.58, 0.9, 6]], wings: still }),
    fly,
  ]
}
