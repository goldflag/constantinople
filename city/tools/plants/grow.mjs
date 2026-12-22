// Plants with real branching: a trunk splits into limbs, limbs into branches, and twig cards sit on the last ones.
// grow(species, seed) → { wood: [{ p:[[x,y,z]…], r:[…], level }], cards: [{ p, d, n, w, h, layer, flex, phase }], … }
// mesh(plant, lod) turns that into vertex arrays. Units are metres, +Y up, the root collar is at the origin.
const { PI, sin, cos, sqrt, abs, max, min, hypot, pow, floor, round, exp } = Math
const TAU = 2 * PI
export function random(seed) {
  let s = (seed * 2654435761) >>> 0 || 1
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  r.range = (a, b) => a + (b - a) * r()
  r.pm = (a) => a * (2 * r() - 1)
  r.pick = (l) => l[floor(r() * l.length)]
  return r
}
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const norm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const side = (d) => norm(cross(d, abs(d[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0]))
/** d turned away from itself by `angle`, towards direction `spin` around it. */
const tilt = (d, angle, spin) => {
  const s = side(d), u = cross(s, d)
  return norm([0, 1, 2].map((k) => d[k] * cos(angle) + (s[k] * cos(spin) + u[k] * sin(spin)) * sin(angle)))
}

/** One branch as a bent line. */
function limb(r, p, d, length, r0, r1, o) {
  const n = max(2, round(length / o.step)), pts = [p], rs = [r0], dirs = [d]
  let q = p, e = d
  for (let i = 1; i <= n; i++) {
    const t = i / n
    e = norm([e[0] + r.pm(o.crook), e[1] + r.pm(o.crook * 0.7) + o.rise * (o.curve ? t : 1), e[2] + r.pm(o.crook)])
    q = add(q, e, length / n)
    pts.push(q)
    rs.push(lerp(r0, r1, pow(t, o.taper ?? 1)))
    dirs.push(e)
  }
  return { p: pts, r: rs, d: dirs, length, level: o.level }
}
const along = (b, t) => {
  const f = clamp(t) * (b.p.length - 1), i = min(floor(f), b.p.length - 2), k = f - i
  return { p: [0, 1, 2].map((c) => lerp(b.p[i][c], b.p[i + 1][c], k)), r: lerp(b.r[i], b.r[i + 1], k), d: norm([0, 1, 2].map((c) => lerp(b.d[i][c], b.d[i + 1][c], k))) }
}

/**
 * Species. levels: from the trunk's children outwards.
 *   n: children per metre of parent (or `count`), from/to: where on the parent, angle: away from it, len: length as a share of the
 *   crown radius at that height or of the parent, rise: how it bends to the light (+) or hangs (−), crook: irregularity.
 * crown(h 0..1) = radius envelope. twig: size, layers, spacing on the last branches.
 */
const dome = (lo, k = 0.5) => (h) => (h < lo ? 0 : pow(max(0, sin(PI * pow((h - lo) / (1 - lo), k) * 0.97 + 0.03)), 0.72))
export const species = {
  cypress: {
    h: [11, 17], trunk: 0.017, crook: 0.012, width: [0.95, 1.35], bark: 'cypress', crown: (h) => pow(clamp(h / 0.1), 0.5) * pow(max(0, 1 - pow(h, 2.4)), 0.8) * 0.96 + 0.04,
    levels: [{ n: 9.5, from: 0.03, to: 0.985, angle: [0.42, 0.75], len: 1.25, rise: 0.22, crook: 0.06, step: 0.35 }],
    twig: { size: [0.62, 0.86], every: 0.17, from: 0.25, angle: 0.5, up: 0.75, layers: ['cypress0', 'cypress1'], face: 0.1 }, stiff: 0.55,
  },
  pine: {
    h: [9, 15], trunk: 0.019, crook: 0.06, width: [3, 4.4], bark: 'pine', crown: (h) => (h < 0.3 ? 0 : pow(sin(PI * pow((h - 0.3) / 0.7, 0.6) * 0.94 + 0.06), 0.75)),
    levels: [{ n: 3.4, from: 0.32, to: 0.98, angle: [0.95, 1.5], len: 1, rise: 0.06, crook: 0.13, step: 0.4 }, { n: 3.2, from: 0.25, to: 1, angle: [0.5, 0.95], len: 0.42, rise: 0.1, crook: 0.14, step: 0.25 }],
    twig: { size: [0.62, 0.92], every: 0.115, from: 0.25, angle: 0.7, up: 0.5, layers: ['pine0', 'pine1'], face: 0.2 }, stiff: 0.6,
  },
  stonepine: {
    h: [11, 16], trunk: 0.024, crook: 0.035, width: [4.6, 6.2], bark: 'pine',
    crown: (h) => (h < 0.62 ? 0 : sqrt(max(0, 1 - pow((h - 0.62) / 0.4, 2)))),
    levels: [{ count: 17, from: 0.6, to: 0.93, angle: [0.85, 1.25], len: 1, rise: 0.05, crook: 0.08, step: 0.45, curve: true }, { n: 2.4, from: 0.3, to: 1, angle: [0.5, 0.9], len: 0.42, rise: 0.2, crook: 0.12, step: 0.3 }, { n: 2.2, from: 0.3, to: 1, angle: [0.5, 0.9], len: 0.5, rise: 0.22, crook: 0.12, step: 0.3 }],
    twig: { size: [0.65, 0.95], every: 0.15, from: 0.25, angle: 0.7, up: 0.85, layers: ['pine1', 'pine0'], face: 0.35 }, stiff: 0.55, top: 0.66,
  },
  olive: {
    h: [4.6, 6.8], trunk: 0.04, crook: 0.14, width: [2.5, 3.5], bark: 'olive', gnarl: 0.24, flare: 0.3, split: { at: [0.17, 0.27], count: [3, 5], angle: [0.45, 0.9], reach: 0.72 }, crown: dome(0.2, 0.62),
    levels: [{ n: 4.6, from: 0.14, to: 1, angle: [0.6, 1.1], len: 0.95, rise: 0.04, crook: 0.2, step: 0.28 }, { n: 4.6, from: 0.2, to: 1, angle: [0.6, 1.1], len: 0.5, rise: -0.02, crook: 0.2, step: 0.22 }],
    twig: { size: [0.5, 0.74], every: 0.11, from: 0.1, angle: 0.75, up: 0.25, layers: ['olive0', 'olive1'], face: 0.15 }, stiff: 0.8,
  },
  plane: {
    h: [18, 25], trunk: 0.03, crook: 0.05, width: [7.5, 10.5], bark: 'plane', split: { at: [0.2, 0.3], count: [3, 5], angle: [0.35, 0.7] }, crown: dome(0.2, 0.72),
    levels: [{ n: 1.05, from: 0.08, to: 1, angle: [0.6, 1.05], len: 0.95, rise: 0.05, crook: 0.12, step: 0.8 }, { n: 1.25, from: 0.18, to: 1, angle: [0.6, 1], len: 0.5, rise: 0.02, crook: 0.14, step: 0.6 }, { n: 1.6, from: 0.2, to: 1, angle: [0.5, 1], len: 0.5, rise: -0.05, crook: 0.14, step: 0.5 }],
    twig: { size: [1.15, 1.6], every: 0.36, from: 0.2, angle: 0.8, up: 0.15, layers: ['plane0', 'plane1'], face: 0.35 }, stiff: 0.9,
  },
  fig: {
    h: [3.6, 5.6], trunk: 0.036, crook: 0.12, width: [2.5, 3.6], bark: 'fig', split: { at: [0.06, 0.14], count: [3, 5], angle: [0.5, 1] }, crown: dome(0.1, 0.6),
    levels: [{ n: 2.4, from: 0.15, to: 1, angle: [0.6, 1.05], len: 0.95, rise: 0.09, crook: 0.18, step: 0.3 }, { n: 3, from: 0.2, to: 1, angle: [0.55, 1], len: 0.55, rise: 0.12, crook: 0.18, step: 0.25 }],
    twig: { size: [0.75, 1.05], every: 0.14, from: 0.25, angle: 0.75, up: 0.45, layers: ['fig0', 'fig1'], face: 0.4 }, stiff: 1,
  },
  fruit: {
    h: [3.6, 5], trunk: 0.03, crook: 0.08, width: [1.9, 2.6], bark: 'fruit', split: { at: [0.24, 0.32], count: [3, 5], angle: [0.45, 0.8] }, crown: dome(0.26, 0.62),
    levels: [{ n: 3.2, from: 0.12, to: 1, angle: [0.55, 1], len: 0.95, rise: 0.09, crook: 0.14, step: 0.25 }, { n: 3.4, from: 0.2, to: 1, angle: [0.5, 1], len: 0.5, rise: 0.05, crook: 0.16, step: 0.2 }],
    twig: { size: [0.5, 0.72], every: 0.1, from: 0.15, angle: 0.75, up: 0.3, layers: ['apple0', 'apple0', 'apple0', 'apple1'], face: 0.25 }, stiff: 1,
  },
  orange: {
    h: [3.2, 4.2], trunk: 0.03, crook: 0.05, width: [1.35, 1.75], bark: 'fruit', split: { at: [0.3, 0.38], count: [3, 5], angle: [0.4, 0.8], reach: 0.8 }, crown: dome(0.3, 0.6),
    levels: [{ n: 5, from: 0.08, to: 1, angle: [0.55, 1.05], len: 0.95, rise: 0.05, crook: 0.14, step: 0.22 }, { n: 5, from: 0.15, to: 1, angle: [0.5, 1], len: 0.5, rise: 0.03, crook: 0.16, step: 0.2 }],
    twig: { size: [0.42, 0.6], every: 0.13, from: 0.15, angle: 0.75, up: 0.3, layers: ['orange0', 'orange0', 'orange1'], face: 0.25 }, stiff: 0.6,
  },
  pomegranate: {
    h: [2.8, 4], trunk: 0.026, crook: 0.12, width: [1.4, 2], bark: 'olive', split: { at: [0.05, 0.12], count: [4, 6], angle: [0.25, 0.6] }, crown: dome(0.1, 0.62),
    levels: [{ n: 6, from: 0.12, to: 1, angle: [0.5, 1], len: 0.95, rise: 0.02, crook: 0.18, step: 0.22 }, { n: 6.5, from: 0.15, to: 1, angle: [0.5, 1], len: 0.5, rise: -0.04, crook: 0.18, step: 0.2 }],
    twig: { size: [0.42, 0.6], every: 0.1, from: 0.2, angle: 0.8, up: 0.2, layers: ['pom0', 'pom0', 'pom0', 'pom0', 'pom1'], face: 0.15 }, stiff: 1.1,
  },
  bay: {
    h: [4.5, 8], trunk: 0.02, crook: 0.05, width: [1.5, 2.3], bark: 'fig', split: { at: [0.04, 0.08], count: [3, 5], angle: [0.12, 0.3] }, crown: (h) => (h < 0.07 ? 0 : pow(sin(PI * pow((h - 0.07) / 0.93, 0.58) * 0.95 + 0.05), 0.7)),
    levels: [{ n: 6, from: 0.06, to: 1, angle: [0.5, 0.9], len: 0.95, rise: 0.1, crook: 0.1, step: 0.3 }, { n: 5, from: 0.15, to: 1, angle: [0.5, 0.9], len: 0.45, rise: 0.12, crook: 0.12, step: 0.22 }],
    twig: { size: [0.5, 0.72], every: 0.12, from: 0.2, angle: 0.65, up: 0.6, layers: ['bay0', 'bay1'], face: 0.2 }, stiff: 0.7,
  },
  poplar: {
    h: [16, 23], trunk: 0.018, crook: 0.03, width: [2.9, 4.3], bark: 'poplar', crown: (h) => (h < 0.13 ? 0 : pow(sin(PI * pow((h - 0.13) / 0.87, 0.7) * 0.96 + 0.04), 0.7)),
    levels: [{ n: 1.9, from: 0.14, to: 0.98, angle: [0.5, 0.9], len: 1.1, rise: 0.12, crook: 0.08, step: 0.6 }, { n: 1.7, from: 0.2, to: 1, angle: [0.5, 0.9], len: 0.42, rise: 0.1, crook: 0.12, step: 0.4 }, { n: 1.8, from: 0.25, to: 1, angle: [0.5, 0.9], len: 0.45, rise: 0.03, crook: 0.12, step: 0.35 }],
    twig: { size: [0.75, 1.1], every: 0.2, from: 0.15, angle: 0.8, up: 0.2, layers: ['poplar0', 'poplar1'], face: 0.15 }, stiff: 1.2,
  },
  oak: {
    h: [9, 14.5], trunk: 0.032, crook: 0.08, width: [4.2, 6.2], bark: 'oak', split: { at: [0.2, 0.32], count: [3, 4], angle: [0.4, 0.85] }, crown: dome(0.2, 0.66),
    levels: [{ n: 2, from: 0.06, to: 1, angle: [0.6, 1.1], len: 0.95, rise: 0.05, crook: 0.18, step: 0.5 }, { n: 1.9, from: 0.2, to: 1, angle: [0.6, 1.1], len: 0.5, rise: 0.04, crook: 0.2, step: 0.35 }, { n: 1.9, from: 0.2, to: 1, angle: [0.5, 1], len: 0.5, rise: 0.02, crook: 0.2, step: 0.3 }],
    twig: { size: [0.75, 1.1], every: 0.17, from: 0.12, angle: 0.8, up: 0.3, layers: ['oak0', 'oak1'], face: 0.35 }, stiff: 0.8,
  },
}

/** Trees. */
export function grow(name, seed) {
  const S = species[name], r = random(seed * 977 + name.length * 131 + name.charCodeAt(1))
  const H = lerp(...S.h, (seed * 0.618) % 1), W = lerp(...S.width, (seed * 0.382 + 0.2) % 1), wood = [], cards = []
  const R0 = max(0.05, S.trunk * H * r.range(0.9, 1.15))
  const reach = (y) => W * S.crown(clamp(y / H))
  const twigs = (b) => {
    const t = S.twig, n = max(1, round((b.length * (1 - t.from)) / t.every))
    for (let i = 0; i <= n; i++) {
      const f = lerp(t.from, 1, i / n), at = along(b, f), last = i === n
      const spin = i * 2.4 + r.pm(0.6)
      let d = last ? at.d : tilt(at.d, t.angle * r.range(0.75, 1.3), spin)
      d = norm([d[0] + r.pm(0.15), d[1] + t.up * r.range(0.3, 1) * 0.6, d[2] + r.pm(0.15)])
      cards.push(card(r, at.p, d, r.range(...t.size), r.pick(t.layers), t.face))
    }
  }
  /** How far one can go from p along d before leaving the crown sideways. */
  const room = (p, d) => {
    let t = W
    for (let i = 0; i < 3; i++) {
      const R = max(0.25, reach(clamp(p[1] + d[1] * t * 0.7, 0, H * 0.96))), a = max(0.04, d[0] * d[0] + d[2] * d[2]), b = p[0] * d[0] + p[2] * d[2], c = p[0] * p[0] + p[2] * p[2] - R * R
      t = c > 0 ? 0.35 : (-b + sqrt(b * b - a * c)) / a
      if (d[1] > 0.1) t = min(t, (H * 1.02 - p[1]) / d[1])
    }
    return max(0.3, t)
  }
  const spawn = (parent, k, trunk) => {
    const L = S.levels[k]
    if (!L) return twigs(parent)
    const count = L.count ?? max(k ? 1 : 3, round(L.n * parent.length * (L.to - L.from) * r.range(0.85, 1.15)))
    let turn = r() * TAU
    for (let i = 0; i < count; i++) {
      const t = lerp(L.from, L.to, clamp((i + 0.5 + r.pm(0.45)) / count)), at = along(parent, t)
      turn += 2.39996 + r.pm(0.35)
      const low = trunk && S.split ? max(0, 1 - t * 1.6) : 0
      let d = tilt(at.d, r.range(...L.angle) * (1 + low * 0.35), turn)
      // The lowest limbs spread flat or hang.
      if (low) d = norm([d[0], d[1] * (1 - low * 0.75) - low * 0.12, d[2]])
      let len
      if (trunk) len = max(0.25, min(room(at.p, d), W * 1.5) * min(1, L.len * 1.1) * r.range(0.74, 1.04))
      else {
        len = parent.length * L.len * (1.12 - 0.62 * t) * r.range(0.7, 1.15)
        len = min(len, room(at.p, d) * 1.05)
      }
      if (len < 0.18) continue
      const rad = min(at.r * 0.72, max(0.006, len * (k === 0 ? 0.021 : 0.014)))
      const b = limb(r, at.p, d, len, rad, max(0.003, rad * 0.22), { ...L, rise: L.rise * (1 - low * 1.5), level: k + 1 })
      wood.push(b)
      spawn(b, k + 1, false)
    }
  }
  const lean = [r.pm(S.crook * 1.6), 1, r.pm(S.crook * 1.6)]
  if (S.split) {
    const h = H * r.range(...S.split.at), n = round(r.range(...S.split.count))
    const trunk = limb(r, [0, -0.35, 0], norm(lean), h + 0.35, R0, R0 * 0.6, { step: max(0.18, h / 7), crook: S.crook * 0.6, rise: 0.03, level: 0 })
    wood.push(trunk)
    const top = trunk.p.at(-1), up = trunk.d.at(-1), turn = r() * TAU
    for (let i = 0; i < n; i++) {
      const lead = i === 0 && r() < 0.6, a = lead ? 0.12 : r.range(...S.split.angle)
      const d = tilt([0, 1, 0], a, turn + (i / n) * TAU + r.pm(0.35)), length = ((H - top[1]) * r.range(0.82, 1.02) * (S.split.reach ?? 0.9)) / max(0.62, cos(a * 0.7))
      const rr = R0 * (0.98 / sqrt(n)) * r.range(0.95, 1.2)
      const b = limb(r, top, d, length, rr, max(0.008, rr * 0.07), { step: length / 11, crook: S.crook * 0.9, rise: 0.045, level: 1, taper: 0.72 })
      wood.push(b)
      spawn(b, 0, true)
      twigs({ ...b, length: b.length * 0.25, p: b.p.slice(-3), r: b.r.slice(-3), d: b.d.slice(-3) })
      // Limbs grow out of the heart of the trunk, first along it, then outwards.
      const lift = norm([0, 1, 2].map((k) => up[k] * 0.6 + d[k] * 0.4))
      b.p.unshift(add(top, up, -R0 * 1.5), add(top, up, -R0 * 0.55))
      b.r.unshift(R0 * 0.4, min(rr * 0.92, R0 * 0.56))
      b.d.unshift(up, lift)
    }
    trunk.p.push(add(top, up, R0 * 0.32))
    trunk.r.push(R0 * 0.2)
    trunk.d.push(up)
  } else {
    const trunk = limb(r, [0, -0.35, 0], norm(lean), H * (S.top ? S.top + 0.28 : 0.985) + 0.35, R0, S.top ? R0 * 0.45 : 0.02, { step: H / 14, crook: S.crook, rise: 0.05, level: 0, taper: 0.95 })
    wood.push(trunk)
    spawn(trunk, 0, true)
    twigs({ ...trunk, length: 1.2, p: trunk.p.slice(-2), r: trunk.r.slice(-2), d: trunk.d.slice(-2) })
  }
  return finish({ name, H, W, R0, wood, cards, bark: S.bark, gnarl: S.gnarl ?? 0.06, stiff: S.stiff, flare: S.flare ?? (S.split ? 0.5 : 0.4) })
}

/** A twig card rooted at p growing along d. face: how much the leaves turn up to the light. */
export function card(r, p, d, size, layer, face = 0.2, aspect = 1) {
  let n = norm([r.pm(1), r.pm(1) + face * 2.2, r.pm(1)])
  n = norm(add(n, d, -dot(n, d)))
  if (n[1] < 0) n = n.map((c) => -c)
  return { p, d, n, w: size * aspect, h: size, layer, phase: r() }
}

/** Light and shape of the crown from a coarse grid of leaf density: soft outward normals and depth-dependent shade. */
export function finish(plant) {
  const { cards } = plant
  if (!cards.length) return plant
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const c of cards) {
    c.c = add(c.p, c.d, c.h * 0.5)
    for (let k = 0; k < 3; k++) (lo[k] = min(lo[k], c.c[k])), (hi[k] = max(hi[k], c.c[k]))
  }
  const big = max(...[0, 1, 2].map((k) => hi[k] - lo[k])), s = max(big / 22, 0.12), pad = 3
  const dim = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / s) + pad * 2 + 1)
  const at = (x, y, z) => (z * dim[1] + y) * dim[0] + x
  const grid = new Float32Array(dim[0] * dim[1] * dim[2])
  const cell = (p) => [0, 1, 2].map((k) => (p[k] - lo[k]) / s + pad)
  for (const c of cards) {
    const [x, y, z] = cell(c.c).map(round)
    grid[at(x, y, z)] += (c.w * c.h * 0.42) / (s * s * s)
  }
  const blur = (g) => {
    for (const [ax, st] of [[0, 1], [1, dim[0]], [2, dim[0] * dim[1]]]) {
      const o = new Float32Array(g.length)
      for (let z = 0; z < dim[2]; z++) for (let y = 0; y < dim[1]; y++) for (let x = 0; x < dim[0]; x++) {
        const i = at(x, y, z), q = [x, y, z][ax]
        o[i] = g[i] * 0.5 + (q ? g[i - st] : 0) * 0.25 + (q < dim[ax] - 1 ? g[i + st] : 0) * 0.25
      }
      g = o
    }
    return g
  }
  const fine = blur(grid), soft = blur(blur(blur(fine)))
  const read = (g, p) => {
    const q = cell(p), i = q.map((v, k) => min(max(floor(v), 0), dim[k] - 2)), f = q.map((v, k) => clamp(v - i[k]))
    let v = 0
    for (let k = 0; k < 8; k++) v += g[at(i[0] + (k & 1), i[1] + ((k >> 1) & 1), i[2] + (k >> 2))] * (k & 1 ? f[0] : 1 - f[0]) * ((k >> 1) & 1 ? f[1] : 1 - f[1]) * (k >> 2 ? f[2] : 1 - f[2])
    return v
  }
  const rays = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + 0.5) / 16.5, a = i * 2.39996, q = sqrt(1 - y * y); return [q * cos(a), y, q * sin(a)] })
  plant.shade = (p) => {
    let sum = 0, w = 0
    for (const d of rays) {
      let depth = 0
      for (let t = 0.8; t < 14; t++) {
        const q = add(p, d, t * s)
        if (q[1] > hi[1] + s) break
        depth += read(fine, q) * s
      }
      const k = 0.35 + d[1]
      sum += exp(-0.62 * depth) * k
      w += k
    }
    return clamp(sum / w, 0.1, 1)
  }
  const e = s * 1.2
  const mid = [(lo[0] + hi[0]) / 2, lerp(lo[1], hi[1], 0.4), (lo[2] + hi[2]) / 2]
  plant.outward = (p) => {
    const g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] -= e; b[k] += e; return read(soft, a) - read(soft, b) })
    const o = norm([(p[0] - mid[0]) / (hi[0] - lo[0] + 0.1), (p[1] - mid[1]) / (hi[1] - lo[1] + 0.1), (p[2] - mid[2]) / (hi[2] - lo[2] + 0.1)])
    return norm(add(add(norm(g), o, 0.7), [0, 0.35, 0]))
  }
  plant.lo = lo
  plant.hi = hi
  return plant
}

// ------------------------------------------------------------------ meshes

/** Collects vertices: position, crown normal + shade, uv, layer, sway, flutter, phase. */
export class Mesh {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.ext = []; this.idx = []
  }
  get count() { return this.pos.length / 3 }
  vertex(p, n, shade, u, v, layer, sway, flutter, phase) {
    this.pos.push(...p)
    this.nor.push(...n, shade)
    this.uv.push(u, v)
    this.ext.push(layer, clamp(sway) * 255, clamp(flutter) * 255, clamp(phase) * 255)
    return this.count - 1
  }
}

/**
 * Higher levels keep a share of the cards and enlarge them so that the crown stays as dense.
 * layers: name → index. share: fraction of cards, wood: thinnest branch kept (m), seg: sides of the trunk, fold: V-shaped cards.
 */
export function mesh(plant, layers, { share = 1, wood = 0, seg = 10, fold = false, grow = 1 } = {}) {
  const m = new Mesh(), H = plant.H ?? 1, bark = layers['bark-' + (plant.bark ?? 'oak')], tile = 0.9
  const sway = (p) => pow(clamp(p[1] / H), 1.6) * (plant.stiff ?? 1) * 0.8
  for (const b of plant.wood ?? []) {
    if (b.r[0] < wood) continue
    const trunk = b.level === 0, sides = max(3, round(seg * clamp(0.35 + b.r[0] / (plant.R0 * 0.9), 0.3, 1)))
    const keep = b.p.map((_, i) => i).filter((i) => !(wood > 0 && b.p.length > 5) || i % 2 === 0 || i === b.p.length - 1)
    const around = max(1, round((TAU * b.r[0]) / tile)), rings = []
    let len = 0, prev = null, up = null
    const phase = (((b.p[0][0] * 13.7 + b.p[0][2] * 7.3) % 1) + 1) % 1
    for (const i of keep) {
      const p = b.p[i], d = b.d[i]
      if (prev) len += hypot(...add(p, prev, -1))
      prev = p
      const s = up ? norm(add(up, d, -dot(up, d))) : side(d)
      up = s
      const q = cross(d, s), ring = []
      const shade = plant.shade ? 0.16 + 0.84 * plant.shade(p) : 1
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * TAU, lobes = plant.gnarl * (sin(a * 3 + p[1] * 2.1) * 0.6 + sin(a * 5 - p[1] * 3.3 + 1) * 0.4)
        const flare = trunk ? 1 + plant.flare * exp(-max(0, p[1]) / (plant.R0 * 1.3)) * (0.75 + 0.35 * sin(a * 4 + 0.7)) : 1
        const R = b.r[i] * (1 + (trunk || b.level === 1 ? lobes : 0)) * flare
        const o = norm([0, 1, 2].map((c) => s[c] * cos(a) + q[c] * sin(a)))
        ring.push(m.vertex(add(p, o, R), o, shade * (trunk ? clamp(0.6 + p[1], 0.55, 1) : 1), (k / sides) * around, len / tile, bark, sway(p), 0, phase))
      }
      rings.push(ring)
    }
    for (let j = 0; j + 1 < rings.length; j++)
      for (let k = 0; k < sides; k++) {
        const [a, b2, c, e] = [rings[j][k], rings[j][k + 1], rings[j + 1][k + 1], rings[j + 1][k]]
        m.idx.push(a, c, b2, a, e, c)
      }
  }
  // Even thinning: a steady pick keeps the shape of the crown.
  const n = plant.cards.length, scale = pow(1 / share, 0.47) * grow
  let owed = 0.5
  for (let i = 0; i < n; i++) {
    owed += share
    if (owed < 1) continue
    owed -= 1
    const c = plant.cards[i], w = c.w * scale, h = c.h * scale, s = cross(c.d, c.n)
    const start = add(c.p, c.d, -(h - c.h) * 0.45)
    const shade = plant.shade ? plant.shade(c.c) : (c.shade ?? 1), tip = plant.shade ? min(1, plant.shade(add(c.p, c.d, c.h)) * 1.04) : 1
    const o = plant.outward ? plant.outward(c.c) : c.n, L = layers[c.layer]
    if (L === undefined) throw new Error('No layer ' + c.layer)
    const S = sway(c.c ?? c.p), cols = fold ? [-0.5, 0, 0.5] : [-0.5, 0.5], rows = c.rows ?? 1, ids = []
    for (let j = 0; j <= rows; j++)
      for (const q of cols) {
        const v = j / rows
        let p = add(add(start, c.d, v * h), s, q * w)
        if (fold) p = add(p, c.n, (q ? 0.09 : -0.05) * w)
        p[1] -= (c.droop ?? 0) * v * v * h
        ids.push(m.vertex(p, norm(add(o, s, q * 0.5)), lerp(shade, tip, v), c.flip ? 0.5 - q : q + 0.5, v, L, S, (c.flutter ?? 1) * (0.25 + 0.75 * v), c.phase))
      }
    const C = cols.length
    for (let j = 0; j < rows; j++) for (let q = 0; q + 1 < C; q++) {
      const a = ids[j * C + q], b = a + 1, d = a + C, e = d + 1
      m.idx.push(a, b, e, a, e, d)
    }
  }
  return m
}
