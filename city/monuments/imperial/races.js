// Pictures of famous charioteers, as they hung in the Kathisma: the epigrams of the Planudean Anthology (380–387) describe painted
// portraits of Porphyrius, Faustinus, Constantinus, Uranius and Julianus there. The composition, a chariot seen from the front with its
// horses turned to both sides, follows the silk with a quadriga in Aachen, woven in Constantinople; the details are conjecture.
import { PI, cos, sin } from '../../kit/geom.js'
import * as I from '../palace/icons.js'
import { mixHex, shade } from '../palace/lib.js'

const TAU = 2 * PI
export const DRIVERS = [
  { name: 'ΠΟΡΦΥΡΙΟΣ', tunic: 0x2f5a94, hair: 0x4a2f20 }, { name: 'ΦΑΥΣΤΙΝΟΣ', tunic: 0x3f7a4c, hair: 0xb8b0a0, old: true }, { name: 'ΚΩΝΣΤΑΝΤΙΝΟΣ', tunic: 0x3f7a4c, hair: 0x5a3a26, beard: 0x5a3a26 },
  { name: 'ΟΥΡΑΝΙΟΣ', tunic: 0x3f7a4c, hair: 0x33221a }, { name: 'ΙΟΥΛΙΑΝΟΣ', tunic: 0xa8322a, hair: 0x6b4a30, beard: 0x6b4a30 }, { name: 'ΚΑΛΛΙΟΠΑΣ', tunic: 0x2f5a94, hair: 0x4a2f20 },
]
/** Driver on his car with four horses, about 3.1 wide and 1.75 high for a man of one unit; ground at y = 0. */
export function quadriga(s, { tunic = 0x2f5a94, name = '', hair = 0x4a2f20, beard = 0, old = false } = {}) {
  const coats = [0x8c4a2c, 0xd8cdb8, 0x6a4030, 0xb0763f]
  for (const k of [-1, 1]) {
    s.at(k * 0.94, 0.07, 0.8, () => I.beasts.horse(s, { coat: coats[k < 0 ? 0 : 1], mane: k < 0 ? 0x2c1c16 : 0x8d7f6a }), { flip: k < 0 })
    s.at(k * 0.66, 0.0, 0.86, () => I.beasts.horse(s, { coat: coats[k < 0 ? 2 : 3], mane: 0x33221a }), { flip: k < 0 })
  }
  s.outlined(() => {
    // wheels seen almost edge-on, and the body of the car
    for (const k of [-1, 1]) {
      s.ellipse(0x4a2016, k * 0.27, 0.2, 0.062, 0.2, 0, 26).ellipse(0xb8863c, k * 0.27, 0.2, 0.05, 0.182, 0, 26).ellipse(0x3a2018, k * 0.275, 0.2, 0.034, 0.15, 0, 24)
      for (const a of [0.4, 1.3, 2.2]) s.line(0xb8863c, 0.014, [[k * 0.275 + 0.03 * cos(a), 0.2 + 0.15 * sin(a)], [k * 0.275 - 0.03 * cos(a), 0.2 - 0.15 * sin(a)]])
      s.ellipse(0xe8c070, k * 0.285, 0.2, 0.024, 0.036, 0, 12)
    }
    s.limb(0x5a3420, [[-0.27, 0.2, 0.03], [0.27, 0.2, 0.03]], { curve: false })
    s.mass(0x7a2a24, [[-0.22, 0.17], [0.22, 0.17], [0.245, 0.4], [0.2, 0.62], [0, 0.66], [-0.2, 0.62], [-0.245, 0.4]], 0.012)
    s.limb(0x4a2016, [[-0.215, 0.61, 0.045], [0, 0.655, 0.045], [0.215, 0.61, 0.045]]).limb(I.LIGHT, [[-0.21, 0.612, 0.03], [0, 0.656, 0.03], [0.21, 0.612, 0.03]]).limb(I.LIGHT, [[-0.215, 0.19, 0.025], [0.215, 0.19, 0.025]], { curve: false })
    s.ellipse(I.DIM, 0, 0.4, 0.115, 0.125, 0, 24).ellipse(0x24396e, 0, 0.4, 0.095, 0.105, 0, 22)
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; s.fill(I.LIGHT, [[0.02 * cos(a - 0.7), 0.4 + 0.022 * sin(a - 0.7)], [0.02 * cos(a + 0.7), 0.4 + 0.022 * sin(a + 0.7)], [0.085 * cos(a), 0.4 + 0.095 * sin(a)]]) }
  }, { w: 0.01 })
  // reins run from the belt to the bits
  for (const k of [-1, 1]) for (const [x, y] of [[k * 1.28, 0.775], [k * 1.52, 0.79]]) s.line(0x4a2016, 0.016, [[k * 0.13, 0.86], [k * 0.7, 1.06], [x, y]]).line(0xb5574a, 0.007, [[k * 0.13, 0.86], [k * 0.7, 1.06], [x, y]])
  s.outlined(() => {
    s.mass(tunic, [[-0.05, 1.24], [0.05, 1.24], [0.14, 1.19], [0.135, 1.02], [0.115, 0.82], [0.135, 0.64], [-0.135, 0.64], [-0.115, 0.82], [-0.135, 1.02], [-0.14, 1.19]], 0.011)
    s.line(mixHex(tunic, 0xffffff, 0.55), 0.007, [[-0.05, 0.8], [-0.06, 0.66]], [[0.03, 0.8], [0.035, 0.66]]).line(shade(tunic, 0.45), 0.008, [[-0.01, 0.8], [-0.01, 0.66]], [[0.07, 0.8], [0.085, 0.66]], [[-0.085, 0.8], [-0.1, 0.66]])
    // straps laced round the chest
    for (let i = 0; i < 6; i++) { const y = 0.84 + i * 0.042; s.limb(0x3a2018, [[-0.118, y + 0.008, 0.024], [0, y - 0.008, 0.024], [0.118, y + 0.008, 0.024]]).limb(i % 2 ? 0xc08a58 : 0x9a6640, [[-0.116, y + 0.008, 0.014], [0, y - 0.008, 0.014], [0.116, y + 0.008, 0.014]]) }
    s.ellipse(0x4a2016, 0, 1.13, 0.028, 0.028, 0, 14).ellipse(I.LIGHT, 0, 1.13, 0.021, 0.021, 0, 14)
    for (const k of [-1, 1]) {
      s.limb(shade(tunic, 0.5), [[k * 0.12, 1.18, 0.085], [k * 0.22, 1.08, 0.08], [k * 0.265, 1.02, 0.066]]).limb(tunic, [[k * 0.12, 1.18, 0.066], [k * 0.22, 1.082, 0.06], [k * 0.262, 1.026, 0.048]]).limb(I.LIGHT, [[k * 0.236, 1.0, 0.014], [k * 0.29, 1.045, 0.014]], { curve: false })
      const e = k < 0 ? [[-0.265, 1.02, 0.056], [-0.36, 1.1, 0.044], [-0.37, 1.24, 0.034]] : [[0.265, 1.02, 0.056], [0.345, 0.98, 0.044], [0.375, 1.06, 0.034]]
      s.limb(0x9a6a48, e).limb(0xe2b48c, e.map(([x, y, w]) => [x - w * 0.08, y, w * 0.72])).limb(0xb5814f, e.slice(1).map(([x, y, w]) => [x, y, w * 0.9]), { curve: false }).limb(0x8a5a36, [e[1], e[2]].map(([x, y, w]) => [x, y, w * 0.4]), { curve: false })
    }
    // palm branch in the left hand
    s.limb(0x3a4a22, [[0.375, 0.96, 0.014], [0.42, 1.25, 0.012], [0.5, 1.52, 0.006]])
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 0.395 + t * 0.09, y = 1.12 + t * 0.36; for (const q of [-1, 1]) s.limb(q > 0 ? 0x6f8f3c : 0x4f7030, [[x, y, 0.014], [x + q * 0.055 + 0.02, y + 0.075, 0.005]], { curve: false }) }
    s.ellipse(0x9a6a48, 0.378, 1.085, 0.03, 0.032, 0, 12).ellipse(0xe2b48c, 0.376, 1.087, 0.023, 0.025, 0, 12).ellipse(0x9a6a48, -0.37, 1.265, 0.03, 0.034, 0, 12).ellipse(0xe2b48c, -0.372, 1.267, 0.023, 0.027, 0, 12)
    // wreath in the right hand
    for (let i = 0; i < 15; i++) { const a = -PI / 2 + ((i + 0.5) * TAU) / 15; s.ellipse(i % 2 ? 0x5f8a3c : 0x3f6a2c, -0.37 + 0.085 * cos(a), 1.385 + 0.085 * sin(a), 0.03, 0.015, a + PI / 2 + 0.35, 10) }
    s.ellipse(0xb03a34, -0.37, 1.47, 0.017, 0.017, 0, 10)
    s.at(0, 0, 1, () => I.face(s, 0, 1.355, 0.17, { hair, beard, old, crown: true }))
    // leather racing cap
    s.blob(0x3a2018, [[-0.08, 1.375], [0, 1.405], [0.08, 1.375], [0.085, 1.43], [0.05, 1.475], [0, 1.488], [-0.05, 1.475], [-0.085, 1.43]], 4).blob(0x9a6640, [[-0.071, 1.39], [0, 1.418], [0.071, 1.39], [0.075, 1.43], [0.043, 1.466], [0, 1.477], [-0.043, 1.466], [-0.075, 1.43]], 4).line(0xd0a070, 0.01, [[-0.05, 1.42], [-0.036, 1.452], [0, 1.464]]).line(0x3a2018, 0.007, [[0, 1.415], [0, 1.477]], [[-0.04, 1.405], [-0.026, 1.47]], [[0.04, 1.405], [0.026, 1.47]])
  }, { w: 0.009 })
  if (name) s.text(0x5a1c18, name, -name.length * 0.062, 1.66, 0.13, 0.02)
}
