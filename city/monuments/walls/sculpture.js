// Figures for the reliefs of the Golden Gate propylon, and the bronze elephants on its arch. The figures are public-domain
// scans posed for the scenes (forums/figures.js); rocks and trees are added here.
import { M } from '../../kit/materials.js'
import { cos, max, sin, sqrt } from '../../kit/geom.js'
import { draw, relief } from '../forums/figures.js'
import { noise1, noise2 } from '../forums/masonry.js'

/**
 * The twelve panels, from the descriptions of travellers (Manuel Chrysoloras, Gyllius 1544, Sir Thomas Roe's agents 1625):
 * labours of Hercules, Prometheus, Selene and Endymion, Pegasus with nymphs, Satyrs. Which one hung where is only partly known.
 */
export const panels = [
  // the lion of Nemea
  (g, F) => { F('r-strike', -0.52, 0.02, { yaw: 0.95 }); F('r-lion', 0.5, 0.02, { yaw: -1.25, k: 1.05, tilt: -0.3 }) },
  // Prometheus on the rock, and Hercules who frees him
  (g, F) => { crag(g, -0.72, 0, 0.95, 0.75, 4); F('r-recline', -0.38, 0.3, { yaw: 1.2, k: 0.76 }); F('r-lead', 0.72, 0.02, { yaw: -0.7, flip: true, k: 0.75 }) },
  // Pegasus and the nymphs
  (g, F) => { F('r-wing', 0.02, 0.98, { k: 0.72, deep: 0.8, sink: -0.1 }); F('r-horse', 0.02, 0.02, { yaw: 1.42, k: 0.66 }); F('lady', -0.88, 0.02, { yaw: 0.6, k: 0.72 }); F('r-nymph', 0.92, 0.02, { yaw: -0.35, k: 0.72 }) },
  // Selene comes to the sleeping Endymion
  (g, F) => { crag(g, 0.7, 0, 1.0, 0.62, 7); F('r-recline', 0.42, 0.24, { yaw: -1.2, flip: true, k: 0.76, tilt: 0.12 }); F('lady', -0.62, 0.02, { yaw: 0.75, k: 0.78 }) },
  // the apples of the Hesperides
  (g, F) => { appleTree(g, 0.1, 0.02, 1.5); F('r-rest', -0.66, 0.02, { yaw: 0.25, sink: 0 }); F('r-nymph', 0.74, 0.02, { yaw: -0.5, flip: true, k: 0.8 }) },
  // the wrestlers
  (g, F) => { F('r-wrestle', -0.4, 0.02, { yaw: 1.3, k: 0.86 }); F('r-wrestle', 0.42, 0.02, { yaw: -1.35, flip: true, k: 0.86, sink: 0.09 }) },
  // Hercules leads the hound of Hades
  (g, F) => { F('r-lead', -0.5, 0.02, { yaw: 0.5, k: 0.77 }); F('r-dog', 0.5, 0.02, { yaw: 1.1, k: 0.95 }); g.tube([[-0.2, 0.86, 0.12], [0.1, 0.78, 0.13], [0.42, 0.82, 0.12]], 0.014, { seg: 5 }) },
  // a Satyr's wife with her child
  (g, F) => { F('r-satyress', 0.08, 0.02, { k: 1.56, deep: 0.62, sink: 0.018 }) },
  // the bull of Crete
  (g, F) => { F('r-bull', 0.3, 0.02, { k: 1.18, deep: 0.36, sink: 0.07 }); F('r-wrestle', -0.56, 0.02, { yaw: 1.0, k: 0.92 }) },
  // three nymphs
  (g, F) => { F('muse', -0.72, 0.02, { yaw: 0.2, k: 0.8 }); F('lady', 0.08, 0.02, { yaw: -0.3, k: 0.79 }); F('muse', 0.78, 0.02, { yaw: -0.2, flip: true, k: 0.8 }) },
  // the giant brought down
  (g, F) => { F('r-kneel', 0.52, 0.02, { yaw: -0.85, k: 0.84 }); F('r-strike', -0.55, 0.02, { yaw: 0.8, k: 0.72 }) },
  // the horses of Diomedes
  (g, F) => { F('r-horse', 0.34, 0.02, { yaw: -1.42, k: 0.68 }); F('r-strike', -0.68, 0.02, { yaw: 0.9, k: 0.7 }) },
]
/** Rocky ground the figures stand on: a low rounded strip over the whole width of the field, its front face towards the viewer. */
const ledge = (g, seed, w = 2.34) => g.surf(30, 6, (u, v) => { const x = (u - 0.5) * w, n = noise2(x * 3.1 + seed * 5, v * 1.7, 3) - 0.5, h = 0.052 + 0.03 * (noise1(x * 2.3 + seed * 3, 5) - 0.5), a = (1 - v) * 1.571; return [x, h * cos(a), (0.1 + 0.03 * noise1(x * 3.7 + seed, 8)) * sin(a) ** 0.8 * (1 + 0.25 * n)] })
/** Rock face of the relief: a rough swelling with ledges, its foot at (x, y). */
function crag(g, x, y, w, h, seed) {
  const f = (u, v) => { const a = (u - 0.5) * 2, n = 0.5 + 0.5 * sin(u * 9 + seed + 2 * sin(v * 7)) * cos(v * 8 + seed * 2), e = sqrt(max(0, 1 - a * a)) * sqrt(max(0, 1 - v ** 3)); return [x + a * w * 0.62 * (1 + 0.14 * sin(v * 9 + seed)), y + v * h * (0.9 + 0.12 * sin(u * 13 + seed)), 0.02 + e * (0.1 + 0.07 * n + 0.025 * sin(u * 27) * sin(v * 23 + seed))] }
  g.surf(22, 16, f)
}
function appleTree(g, x, y, h) {
  g.tube([[x, y, 0.01], [x + 0.05, y + 0.3 * h, 0.03], [x - 0.03, y + 0.55 * h, 0.03], [x + 0.03, y + 0.75 * h, 0.02]], 0.05, { seg: 8, end: 0.028 })
  for (const [a, b] of [[-0.42, 0.72], [0.44, 0.76], [-0.2, 0.92], [0.22, 0.95]]) g.tube([[x, y + 0.5 * h, 0.03], [x + a * 0.5, y + (b - 0.08) * h, 0.04], [x + a, y + b * h, 0.02]], 0.026, { seg: 6, end: 0.012 })
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.13 + 0.44 * sqrt(i / 46), px = x + cos(a) * r, py = y + (0.82 + sin(a) * r * 0.36) * h, t = a + 0.6; g.at(px, py, 0.03 + 0.02 * sin(i * 5), 0, () => g.ball(0, 0, 0, 0.072, { seg: 6, sy: 0.4 }), { roll: t }); if (i % 6 === 2) g.ball(px + 0.05, py - 0.05, 0.05, 0.036, { seg: 8 }) }
}
/** Framed marble panel w × h with figure relief, lower left corner at the origin, face towards +Z. */
export function panel(g, w, h, i, L) {
  const f = 0.11
  g.use(M.marble, 0xe9e2d5, 0.97).box(w / 2, 0, 0, w, h, 0.12, { bevel: L ? 0 : 0.02, skip: 'back' })
  if (L > 1) return
  g.use(M.marble, 0xf4efe5)
  for (const [x, y, a, b] of [[w / 2, 0, w, f], [w / 2, h - f, w, f], [f / 2, f, f, h - 2 * f], [w - f / 2, f, f, h - 2 * f]]) g.box(x, y, 0.09, a, b, 0.1, { bevel: L ? 0 : 0.018, skip: 'back' })
  g.use(M.marble, 0xdcd2c0, 0.86, 0.75).quad([f, f, 0.066], [w - f, f, 0.066], [w - f, h - f, 0.066], [f, h - f, 0.066])
  g.use(M.marble, 0xeee3d1, 0.98)
  if (!L) g.at(w / 2, f, 0.066, 0, () => ledge(g, i * 1.7))
  g.at(w / 2, f, 0.068, 0, () => panels[i % 12](L ? new Proxy(g, { get: (t, k) => (k === 'tube' || k === 'ball' || k === 'surf' ? () => t : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }) : g, (name, x, y, o = {}) => relief(g, name, x, y, { k: 0.78, ...o, level: L ? 2 : name.startsWith('r-') ? 0 : 1 })))
}

/** Bronze elephant about 3.2 m tall with ivory tusks and gilded harness, feet on y = 0, looking towards +Z. */
export function elephant(g, L = 0) {
  draw(g.use(M.bronze, 0xb59a72, 1.02), 'elephant', L)
  if (L < 3) draw(g.use(M.marble, 0xf3ead6), 'elephant-ivory', L)
  if (L < 3) draw(g.use(M.gilt, 0xf2dca0), 'elephant-gilt', L)
}
