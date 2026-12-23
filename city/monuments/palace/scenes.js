// Floor mosaic of the great peristyle: hunts, animals and country life on a white ground, after the excavated parts (Brett 1947,
// Talbot Rice 1958, Trilling 1989, Jobst, Erdal and Gurtner 1997). Every panel is 8 × 6.4 m, seen from the court side (local +Z).
import { M } from '../../kit/materials.js'
import { TAU, cos, sin } from '../../kit/geom.js'
import * as I from './icons.js'
import { floorMap } from './pictures.js'

const B = I.beasts, W = 8, D = 6.4
const put = (s, x, y, k, fn, flip) => s.at(x, y, k, () => fn(s), { flip })
const ground = (s, x0, x1, y) => { for (let i = 0; i < 3; i++) { const l = (x1 - x0) / 3, a = x0 + i * l + 0.25, b = a + l * 0.72, q = y - 0.02 - (i % 2) * 0.07; s.limb(i % 2 ? 0xb8a878 : 0x9aa07a, [[a, q, 0.008], [(a + b) / 2, q - 0.015, 0.045], [b, q, 0.008]]) } }
const panels = [
  // An elephant and a lion locked together, two hunters with spears against a tiger.
  (s) => { ground(s, -3.4, 0.2, 3.35); put(s, -2.4, 3.4, 1.75, B.elephant); put(s, -0.8, 3.4, 1.35, B.lion, true); ground(s, 0.6, 3.7, 3.7); put(s, 2.3, 3.75, 1.3, (q) => B.lion(q, { coat: 0xcf9a4a, mane: 0xcf9a4a })); put(s, 3.4, 3.7, 1.7, (q) => I.hunter(q, { weapon: 'spear', shield: true }), true)
    ground(s, -3.6, -0.4, 0.55); put(s, -3.0, 0.6, 1.5, (q) => I.tree(q, { kind: 0 })); put(s, -1.5, 0.6, 1.3, B.goat); ground(s, 0.6, 3.6, 0.5); put(s, 1.6, 0.55, 1.2, B.hound); put(s, 2.9, 0.55, 1.3, (q) => B.stag(q)) },
  // A rider with hounds after a boar.
  (s) => { ground(s, -3.6, 0.4, 3.4); put(s, -2.2, 3.45, 1.7, (q) => B.rider(q)); put(s, -0.5, 3.45, 1.0, B.hound); ground(s, 0.9, 3.7, 3.5); put(s, 2.0, 3.55, 1.5, B.boar, true); put(s, 3.3, 3.5, 1.9, (q) => I.tree(q, { kind: 1 }))
    ground(s, -3.4, -0.6, 0.6); put(s, -2.6, 0.65, 1.6, (q) => I.hunter(q, { tunic: 0xa3483a, weapon: 'spear' })); put(s, -1.0, 0.65, 1.4, B.bear, true); ground(s, 0.6, 3.6, 0.7); put(s, 1.3, 0.75, 1.0, B.goose); put(s, 2.1, 0.75, 0.9, B.goose, true); put(s, 3.2, 0.75, 1.3, (q) => I.hunter(q, { tunic: 0xd9b45a, weapon: 'staff' })) },
  // A griffin with its prey, mares at pasture.
  (s) => { ground(s, -3.5, -0.2, 3.5); put(s, -1.9, 3.55, 1.6, B.griffin); put(s, -3.2, 3.5, 1.9, (q) => I.tree(q, { kind: 0 })); ground(s, 0.4, 3.7, 3.4); put(s, 1.4, 3.45, 1.5, (q) => B.horse(q, { coat: 0xb98a5a })); put(s, 2.9, 3.45, 1.2, (q) => B.horse(q, { coat: 0x7a4a30 }), true)
    ground(s, -3.6, 0.3, 0.6); put(s, -2.7, 0.65, 1.4, B.stag); put(s, -1.0, 0.65, 1.3, B.lion, true); ground(s, 0.9, 3.6, 0.55); put(s, 1.7, 0.6, 1.2, B.goat); put(s, 3.0, 0.6, 1.2, (q) => B.goat(q, { coat: 0xb79a74 }), true) },
  // A shepherd with his flock, a bear at an apple tree, a hound on a stag.
  (s) => { ground(s, -3.6, -0.4, 3.4); put(s, -3.1, 3.45, 1.6, (q) => I.hunter(q, { tunic: 0x7a8f5a, weapon: 'staff' })); put(s, -2.0, 3.45, 1.1, B.goat); put(s, -0.9, 3.45, 1.0, (q) => B.goat(q, { coat: 0xd0bfa0 }), true); ground(s, 0.6, 3.6, 3.5); put(s, 1.6, 3.55, 1.4, B.bear); put(s, 3.0, 3.5, 2.1, (q) => I.tree(q, { kind: 1 }))
    ground(s, -3.4, 0.2, 0.55); put(s, -2.6, 0.6, 1.2, B.hound); put(s, -0.9, 0.6, 1.5, (q) => B.stag(q)); ground(s, 0.9, 3.7, 0.6); put(s, 1.9, 0.65, 1.7, (q) => B.rider(q, { tunic: 0x9c3f3a, coat: 0x8a5a3a })); put(s, 3.4, 0.65, 0.9, B.boar) },
]
const sheets = panels.map((f) => { const s = new I.Sheet(); f(s); return s })
const thin = (s, min) => { const q = new I.Sheet(); q.layers = s.layers.filter(({ pts }) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return Math.max(...x) - Math.min(...x) > min && Math.max(...y) - Math.min(...y) > min * 0.6 }); return q }

/** Registers the four panels and a border strip of acanthus scrolls (4 m) as prototypes hunt-0…3 and scroll. */
export function floorPanels(m) {
  const opt = { step: 9, lift: 0.004, per: 0.00025, tol: 0.0025 }
  sheets.forEach((s, i) => m.proto('hunt-' + i, [
    { far: 26, build: (g) => I.lay(g, s, floorMap(0, 0, D / 2), opt) },
    { far: 90, build: (g) => I.lay(g, thin(s, 0.22), floorMap(0, 0, D / 2), { ...opt, tol: 0.007 }) },
  ], { shadow: false }))
  const v = new I.Sheet()
  v.rect(0x5a3a34, -2, -0.55, 2, -0.47).rect(0x5a3a34, -2, 0.47, 2, 0.55).rect(0x2f4a44, -2, -0.42, 2, 0.42)
  I.vine(v, -2, 2, 0, 0.36, { stem: 0xb9a45c, leaf: 0x8fae6a, fruit: 0xb0483a, w: 0.05 })
  for (const x of [-1, 1]) { v.ellipse(0xe0c68a, x, 0, 0.27, 0.3, 0, 18); I.face(v, x, 0.02, 0.44, { hair: 0x6f7a3a, beard: x > 0 ? 0x6f7a3a : 0 }) }
  m.proto('scroll', [
    { far: 24, build: (g) => I.lay(g, v, floorMap(0, 0, 0), opt) },
    { far: 110, build: (g) => { g.use(M.mosaic, 0x5a3a34).quad([-2, 0.004, 0.55], [2, 0.004, 0.55], [2, 0.004, -0.55], [-2, 0.004, -0.55]); g.use(M.mosaic, 0x4a5f50).quad([-2, 0.006, 0.42], [2, 0.006, 0.42], [2, 0.006, -0.42], [-2, 0.006, -0.42]) } },
  ], { shadow: false })
  return { W, D }
}
export { TAU, cos, sin }
