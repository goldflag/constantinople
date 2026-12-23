// Cast bronze doors of the public buildings. The scan M.bronze is mottled like camouflage once it covers a whole leaf; polished door bronze is even in
// tone, so these leaves use the calm scan of worn gilding, tinted to bronze, dark in the sunk fields and bright where hands touch.
import { M } from '../../kit/materials.js'
import { PI, TAU, clamp, cos, lerp, max, min, sin, smooth } from '../../kit/geom.js'
import { repaint } from './cistern-skin.js'

/** Tints of M.gilt that read as bronze: sunk field, frame, relief and edges. For P.doors pass { mat: M.gilt, tint: BRONZE.frame }. */
export const BRONZE = { deep: 0x68502f, frame: 0x937247, high: 0xbd9a64 }

/**
 * Two closed leaves w × h, foot on y = 0, front at z = 0…0.1 towards +Z. rows of framed fields; scene(leaf, row, x, y, w, h, z) draws a relief into a field,
 * otherwise a boss with a rosette stands in it.
 */
export function leaves(g, w, h, { rows = 5, level = 0, scene = null } = {}) {
  const from = g.b.pos.length / 3, L = w / 2 - 0.012, sw = clamp(L * 0.13, 0.07, 0.2), rail = sw * 0.9, ph = (h - rail) / rows, fine = level === 0
  for (const s of [-1, 1]) {
    const x = (s * w) / 4
    g.use(M.gilt, BRONZE.deep).box(x, 0, -0.06, L, h, 0.12, { skip: 'bottom' })
    if (level > 1) continue
    g.use(M.gilt, BRONZE.frame)
    for (const k of [-1, 1]) g.box(x + (k * (L - sw)) / 2, 0, 0.03, sw, h, 0.06, { bevel: fine ? 0.008 : 0, skip: 'back' })
    for (let i = 0; i <= rows; i++) g.box(x, i * ph, 0.028, L - 2 * sw, rail, 0.056, { bevel: fine ? 0.008 : 0, skip: 'back left right' })
    for (let i = 0; i < rows; i++) {
      const y = i * ph + rail, H = ph - rail, W = L - 2 * sw, e = min(W, H) * 0.07
      if (fine) { // bead round the field
        g.use(M.gilt, BRONZE.high)
        for (const [a, b, c, d] of [[-W / 2 + e, y + e, W / 2 - e, y + e], [W / 2 - e, y + e, W / 2 - e, y + H - e], [W / 2 - e, y + H - e, -W / 2 + e, y + H - e], [-W / 2 + e, y + H - e, -W / 2 + e, y + e]]) g.tube([[x + a, b, 0.004], [x + c, d, 0.004]], 0.013, { seg: 5, caps: false })
      }
      if (scene && fine) scene(s, i, x, y + e * 1.6, W - e * 3, H - e * 3.2, 0)
      else {
        const r = min(W, H) * 0.2, cy = y + H / 2
        g.use(M.gilt, BRONZE.high).at(x, cy, 0, 0, () => g.lathe([[r * 1.25, 0], [r * 1.2, 0.016], [r * 0.95, 0.02], [r * 0.8, 0.012], [r * 0.62, 0.05], [r * 0.3, 0.085], [0, 0.092]], { seg: fine ? 20 : 8 }), { pitch: PI / 2 })
        if (fine) for (let k = 0; k < 10; k++) { const a = (k * TAU) / 10; g.ball(x + r * 1.08 * cos(a), cy + r * 1.08 * sin(a), 0.02, r * 0.13, { seg: 6 }) }
      }
    }
    if (!fine) continue
    // nails where rails and stiles cross, ring handles with their round plates
    g.use(M.gilt, BRONZE.high)
    for (let i = 0; i <= rows; i++) for (const k of [-1, 1]) g.ball(x + (k * (L - sw)) / 2, i * ph + rail / 2, 0.06, sw * 0.17, { seg: 8, rows: 5 })
    const hx = s * (sw * 0.5 + 0.012), hy = clamp(h * 0.3, 1.05, 1.4), R = clamp(L * 0.07, 0.06, 0.1)
    g.at(hx, hy, 0.06, 0, () => { g.at(0, 0, 0, 0, () => g.lathe([[R * 0.9, 0], [R * 0.8, 0.014], [R * 0.45, 0.02], [R * 0.32, 0.05], [0, 0.058]], { seg: 14 }), { pitch: PI / 2 }); g.tube(Array.from({ length: 14 }, (_, i) => [R * sin((i / 14) * TAU), -R * 0.95 + R * cos((i / 14) * TAU), 0.045]), 0.011, { seg: 6, closed: true }) })
  }
  // tone by height and depth: rain and dust dull the foot and the top, hands keep the middle bright; the sunk fields go greenish brown
  const { pos } = g.b
  let y0 = 1e9
  for (let i = from; i < pos.length / 3; i++) y0 = min(y0, pos[i * 3 + 1])
  repaint(g, from, (x, y) => { const t = y - y0, k = lerp(0.72, 1, smooth(0, 0.9, t)) * lerp(1, 0.8, smooth(2.2, max(2.3, h), t)); return [k, k * lerp(1.06, 1, k), k * lerp(1.1, 1, k), 1] })
  return g
}
