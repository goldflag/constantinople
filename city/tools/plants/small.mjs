// Bushes, hedges, vines, reeds, vegetables, flowers. Same output as grow(): wood + cards.
import { random, add, norm, card, finish } from './grow.mjs'
const { PI, sin, cos, sqrt, max, pow } = Math
const TAU = 2 * PI
const base = (name, H, extra = {}) => ({ name, H, R0: 0.05, wood: [], cards: [], bark: 'olive', gnarl: 0.05, stiff: 0.5, flare: 0.1, ...extra })
/** Upright card in a clump: root at x,z leaning outwards. */
const upright = (r, x, z, h, layer, lean = 0.25, aspect = 1) => {
  const a = r() * TAU, l = lean * r()
  const d = norm([sin(a) * l + x * 0.25, 1, cos(a) * l + z * 0.25]), b = r() * TAU
  return { ...card(r, [x, -0.03, z], d, h, layer, 0, aspect), n: norm(add([sin(b), 0, cos(b)], d, -(sin(b) * d[0] + cos(b) * d[2]))), flutter: 1 }
}
const stick = (points, r0, r1, level = 1) => ({ p: points, r: points.map((_, i) => r0 + ((r1 - r0) * i) / (points.length - 1)), d: points.map((_, i) => norm(add(points[Math.min(i + 1, points.length - 1)], points[max(0, i - 1)], -1))), length: 1, level })

function mound(name, seed, { r: R, h, n, layers, size, inner = 0.45 }) {
  const r = random(seed * 313 + name.length), H = r.range(...h), W = r.range(...R), p = base(name, H, { stiff: 0.45 })
  const lobes = Array.from({ length: 4 }, () => [r.pm(0.35) * W, r.range(0.4, 0.75) * H, r.pm(0.35) * W, r.range(0.55, 0.8)])
  for (let i = 0; i < n; i++) {
    const o = r.pick(lobes), y = 1 - (i + 0.5) / n * 1.25, a = i * 2.39996, q = sqrt(max(0, 1 - y * y)), dir = norm([q * cos(a), y + 0.12, q * sin(a)])
    const s = r.range(...size), k = o[3] * r.range(0.75, 1.05), at = [o[0] + dir[0] * W * k * inner, max(0.02, o[1] * 0.7 + dir[1] * H * 0.36 * inner), o[2] + dir[2] * W * k * inner]
    p.cards.push(card(r, at, norm([dir[0], dir[1] + 0.35, dir[2]]), s, r.pick(layers), 0.25))
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(); p.wood.push(stick([[0, -0.1, 0], [sin(a) * W * 0.25, H * 0.35, cos(a) * W * 0.25], [sin(a) * W * 0.5, H * 0.65, cos(a) * W * 0.5]], 0.028, 0.008)) }
  return finish(p)
}

export const small = {
  bush: (s) => mound('bush', s, { r: [0.8, 1.5], h: [1, 1.9], n: 150, layers: [['box1', 'box0'], ['box1'], ['bramble1', 'box1']][s % 3], size: [0.42, 0.66] }),
  bramble: (s) => mound('bramble', s, { r: [1, 1.7], h: [0.8, 1.3], n: 120, layers: ['bramble0', 'bramble1'], size: [0.55, 0.8] }),
  hedge: (s) => {
    // Two metres along X, clipped by hand.
    const r = random(s * 71), H = r.range(1.05, 1.35), p = base('hedge', H, { stiff: 0.15 })
    for (let i = 0; i < 230; i++) {
      const x = r.pm(1), face = r(), side = r() < 0.5 ? -1 : 1, top = face < 0.36
      const at = top ? [x, H - 0.34, r.pm(0.3)] : [x, r.range(0.05, H - 0.2), side * 0.2]
      p.cards.push(card(r, at, norm(top ? [r.pm(0.5), 1, r.pm(0.5)] : [r.pm(0.45), r.range(0.1, 0.8), side]), r.range(0.3, 0.44), r() < 0.85 ? 'box0' : 'box1', 0.2))
    }
    return finish(p)
  },
  vine: (s) => {
    // Free-standing vine pruned to a head, on a stake.
    const r = random(s * 53), H = r.range(1.2, 1.55), p = base('vine', H, { stiff: 0.35, R0: 0.05 })
    const lean = [r.pm(0.12), 0.55, r.pm(0.12)]
    p.wood.push(stick([[0, -0.1, 0], [lean[0] * 0.8, 0.25, r.pm(0.06)], lean], 0.05, 0.035, 0), stick([[0.07, -0.1, 0], [0.07, 0.8, 0], [0.07, H + 0.1, 0.01]], 0.018, 0.016))
    for (let i = 0; i < 17; i++) { const a = i * 2.4, t = r(); p.cards.push(card(r, add(lean, [sin(a) * 0.08, t * 0.35, cos(a) * 0.08]), norm([sin(a), r.range(0.1, 1.3), cos(a)]), r.range(0.52, 0.78), r() < 0.35 ? 'vine1' : 'vine0', 0.3)) }
    return finish(p)
  },
  arbour: (s) => {
    // Vine over a frame of poles, 2.6 m square, leaves at 2.3 m.
    const r = random(s * 37), H = 2.75, p = base('arbour', H, { stiff: 0.12, R0: 0.07 }), e = 1.25
    for (const [x, z] of [[-e, -e], [e, -e], [e, e], [-e, e]]) p.wood.push(stick([[x, -0.2, z], [x + r.pm(0.03), 1.2, z], [x, 2.36, z]], 0.05, 0.042, 1))
    for (const q of [-1, -0.33, 0.33, 1]) p.wood.push(stick([[-e - 0.15, 2.32, q * e], [0, 2.3 + r.pm(0.03), q * e], [e + 0.15, 2.33, q * e]], 0.03, 0.026), stick([[q * e, 2.38, -e - 0.15], [q * e, 2.36 + r.pm(0.03), 0], [q * e, 2.38, e + 0.15]], 0.026, 0.022))
    const g = []
    let q = [-e + 0.14, -0.1, -e + 0.1]
    for (let i = 0; i < 9; i++) (g.push(q), (q = [q[0] + r.pm(0.07), q[1] + 0.31, q[2] + r.pm(0.07)]))
    p.wood.push(stick(g, 0.055, 0.035, 0))
    for (let i = 0; i < 74; i++) { const a = r() * TAU, y = r.range(-0.25, 0.4); p.cards.push(card(r, [r.pm(e), 2.36 + r.range(0, 0.1), r.pm(e)], norm([sin(a), y, cos(a)]), r.range(0.6, 0.9), r() < 0.3 ? 'vine1' : 'vine0', 1.4)) }
    for (let i = 0; i < 16; i++) p.cards.push(card(r, [r.pm(e), 2.4, r.pm(e)], norm([r.pm(0.4), -1, r.pm(0.4)]), r.range(0.4, 0.65), 'vine1', 0))
    return finish(p)
  },
  ivy: (s) => {
    // Hangs on a wall in the plane z = 0, facing +Z, 2.4 m wide.
    const r = random(s * 91), H = r.range(2.3, 3.4), p = base('ivy', H, { stiff: 0 })
    for (let i = 0; i < 26; i++) {
      const y = pow(r(), 0.9) * H * 0.86, w = 1.15 * (1 - 0.6 * pow(y / H, 1.5)), c = card(r, [r.pm(w), y - 0.12, r.range(0.03, 0.12)], norm([r.pm(0.28), 1, r.range(0, 0.13)]), r.range(0.8, 1.15), r.pick(['ivy0', 'ivy1']))
      c.n = norm(add([r.pm(0.25), 0.1, 1], c.d, -(c.d[2] + c.d[1] * 0.1)))
      c.flutter = 0.5
      p.cards.push(c)
    }
    finish(p)
    p.outward = (q) => norm([q[0] * 0.15, 0.25, 1])
    return p
  },
  reeds: (s) => {
    const r = random(s * 17), H = r.range(2.1, 3.1), p = base('reeds', H, { stiff: 1.6 })
    for (let i = 0; i < 15; i++) { const a = r() * TAU, q = sqrt(r()) * 0.85; p.cards.push(upright(r, sin(a) * q, cos(a) * q, H * r.range(0.75, 1.02), 'reed', 0.2, 0.62)) }
    return finish(p)
  },
  broom: (s) => {
    const r = random(s * 29), H = r.range(0.7, 1.25), p = base('broom', H, { stiff: 0.8 })
    for (let i = 0; i < 9; i++) p.cards.push(upright(r, r.pm(0.2), r.pm(0.2), H * r.range(0.75, 1), 'broom', 0.5, 1.15))
    return finish(p)
  },
  // Three metres of a vegetable bed along X.
  cabbages: (s) => {
    const r = random(s * 101), p = base('cabbages', 0.36, { stiff: 0.05 })
    for (let k = 0; k < 6; k++) {
      const x = -1.25 + k * 0.5 + r.pm(0.05), z = r.pm(0.05), size = r.range(0.8, 1.15)
      for (let i = 0; i < 11; i++) { const a = i * 2.4 + r.pm(0.2), t = i / 11, out = 1 - t * 0.8; p.cards.push({ p: [x + sin(a) * 0.02, 0.03 + t * 0.06, z + cos(a) * 0.02], d: norm([sin(a) * out, 0.35 + t * 1.3, cos(a) * out]), n: norm([-sin(a) * (0.4 + t), out, -cos(a) * (0.4 + t)]), w: 0.27 * size, h: 0.29 * size * (1 - t * 0.35), layer: 'cabbage', phase: r(), flutter: 0.1, rows: 1 }) }
    }
    return finish(p)
  },
  leeks: (s) => { const r = random(s * 103), p = base('leeks', 0.55, { stiff: 0.3 }); for (let k = 0; k < 14; k++) p.cards.push(upright(r, -1.4 + k * 0.215, r.pm(0.03), r.range(0.42, 0.58), 'leek', 0.2)); return finish(p) },
  greens: (s) => { const r = random(s * 107), p = base('greens', 0.3, { stiff: 0.1 }); for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) { const c = upright(r, -1.33 + k * 0.333, r.pm(0.04), r.range(0.24, 0.33), 'greens', 0.7, 1.2); p.cards.push(c) } return finish(p) },
  beans: (s) => {
    const r = random(s * 109), p = base('beans', 1.9, { stiff: 0.25 })
    for (let k = 0; k < 6; k++) { const x = -1.25 + k * 0.5; for (const q of [-1, 1]) p.wood.push(stick([[x, -0.1, q * 0.28], [x + r.pm(0.03), 0.9, q * 0.12], [x, 1.95, q * -0.05]], 0.014, 0.011)); for (let i = 0; i < 9; i++) { const y = r.range(0, 1.35), q = r() < 0.5 ? -1 : 1; p.cards.push(card(r, [x + r.pm(0.12), y, q * 0.25 * (1 - y / 1.9)], norm([r.pm(0.5), 1, q * 0.3]), r.range(0.45, 0.65), 'beans', 0.1)) } }
    return finish(p)
  },
  // Clumps of flowers and weeds.
  flowers: (s) => {
    const r = random(s * 113), kinds = ['yellow', 'daisy', 'purple', 'thistle', 'umbel', 'weeds', 'fern', 'yellow'], layer = kinds[(s - 1) % kinds.length], h = { thistle: 1, umbel: 1.15, fern: 0.75, weeds: 0.36 }[layer] ?? 0.55, p = base('flowers', h, { stiff: 0.9 })
    for (let i = 0; i < 6; i++) { const a = i * 2.4, q = 0.12 + 0.13 * i ** 0.7; p.cards.push(upright(r, sin(a) * q, cos(a) * q, h * r.range(0.75, 1.05), layer, 0.35)) }
    return finish(p)
  },
}
