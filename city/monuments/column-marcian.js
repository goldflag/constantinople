// Column of Marcian, set up by the prefect Tatianus about 450–452 on a small square beside the northern Mese. It still stands.
// Sources: Kollwitz, Oströmische Plastik (1941), 69–76; Müller-Wiener, Bildlexikon (1977), 54–5; Peschlow, "Eine wiedergewonnene byzantinische Ehrensäule" (1986).
// Choices: a bronze emperor on top (the inscription speaks of the statue, its fate is unknown); paving and benches.
import { M } from '../kit/materials.js'
import { PI, TAU } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as S from './forums/sculpt.js'
import { cut } from './forums/latin.js'
import { eagle, one, pavement, podium, podiumCollider, wreathRing } from './forums/monument.js'

export default function build(m) {
  const st = { w: 7.4, n: 3, rise: 0.3, run: 0.42 }, y0 = 0.9, ped = 3.5, w = 2.7
  const nike = S.figure({ dress: 'chiton', wings: true, right: { elbow: [-0.34, 1.2, 0.12], hand: [-0.42, 1.12, 0.32] }, left: { elbow: [0.34, 1.2, 0.12], hand: [0.42, 1.12, 0.32] }, seed: 8 })
  const build = (l) => (g) => {
    podium(g, st.w, st.n, st.rise, st.run, { level: l, tint: 0xe4dac8 })
    g.use(M.marble, 0xe8decc).box(0, y0, 0, w + 0.9, 0.36, w + 0.9, { bevel: l ? 0 : 0.03 }).box(0, y0 + 0.36, 0, w + 0.45, 0.24, w + 0.45, { bevel: l ? 0 : 0.06 }).box(0, y0 + 0.6, 0, w, ped - 1.2, w, { bevel: l ? 0 : 0.02 })
    g.box(0, y0 + ped - 0.6, 0, w + 0.4, 0.26, w + 0.4, { bevel: l ? 0 : 0.06 }).box(0, y0 + ped - 0.34, 0, w + 0.8, 0.34, w + 0.8, { bevel: l ? 0 : 0.04 })
    if (l < 2) for (let k = 0; k < 4; k++) g.at(0, y0 + 0.72, 0, (k * PI) / 2, () => {
      const z = w / 2
      if (k % 2 === 0) { // two Victories holding a wreathed disc
        for (const s of [-1, 1]) g.at(s * 0.78, 0, z + 0.12, s * -0.35, () => S.sculpt(g.use(M.marble, 0xe4d9c6), nike, [-1.05, -0.02, -0.7], [1.05, 2.0, 0.6], l ? 0.08 : 0.042), { scale: [0.72, 0.98, 0.42] })
        g.at(0, 1.05, z + 0.04, 0, () => { g.use(M.marble, 0xe4d9c6).lathe([[0, 0], [0.42, 0], [0.42, 0.06], [0.34, 0.09], [0.32, 0.04], [0, 0.04]].reverse(), { seg: l ? 14 : 32 }) }, { pitch: PI / 2 })
      } else g.at(0, 1.05, z, 0, () => { // cross in a wreath
        g.use(M.marble, 0xe4d9c6).at(0, 0, 0.02, 0, () => { for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; g.ball(Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.02, 0.1, { seg: 7 }) } g.box(0, -0.5, 0.02, 0.16, 1.0, 0.1, { bevel: 0.02 }).box(0, -0.02, 0.02, 0.72, 0.16, 0.1, { bevel: 0.02 }) })
      })
    })
    if (!l) for (const f of [0, PI]) g.at(0, 0, 0, f, () => cut(g, ['PRINCIPIS HANC STATVAM MARCIANI', 'CERNE TORVMQVE'], 0.085, y0 + ped - 0.05, (w + 0.8) / 2 + 0.003, { width: 3.2 }))
    const y1 = y0 + ped, r = 0.78, seg = [56, 24, 10][l]
    g.use(M.marble, 0xe8decc).box(0, y1, 0, 2.15, 0.34, 2.15, { bevel: l ? 0 : 0.03 }).lathe([[1.03, 0.34], [1.09, 0.45], [1.03, 0.58], [0.92, 0.63], [0.9, 0.72], [0.96, 0.8], [0.9, 0.9], [0.82, 0.94]], { y: y1, seg })
    // shaft of two pieces of grey granite
    g.use(M.limestone, 0xb0aaa4, 0.95).lathe([[r * 1.05, 0.94], [r * 1.05, 1.02], [r, 1.12], [r * 0.98, 5.38], [r * 0.95, 5.4], [r * 0.95, 5.42]], { y: y1, seg }).lathe([[r * 0.95, 5.41], [r * 0.98, 5.44], [r * 0.9, 9.5], [r * 0.96, 9.6], [r * 0.96, 9.7]], { y: y1, seg })
    const y2 = y1 + 9.7
    g.at(0, y2, 0, 0, () => P.capital(g, r * 0.92, 1.75, 'corinthian', M.marble, Math.min(l, 1)))
    g.use(M.marble, 0xe8decc).box(0, y2 + 1.75, 0, 1.9, 1.1, 1.9, { bevel: l ? 0 : 0.04 }).box(0, y2 + 2.85, 0, 2.4, 0.26, 2.4, { bevel: l ? 0 : 0.05 })
    if (l < 2) for (let k = 0; k < 4; k++) g.at(0, 0, 0, PI / 4 + (k * PI) / 2, () => g.at(0, y2 + 1.76, 1.18, 0, () => S.sculpt(g.use(M.marble, 0xe4d9c6), eagle, [-0.55, -0.02, -0.25], [0.55, 1.0, 0.35], l ? 0.12 : 0.045), { scale: 1.05 }))
    if (l < 2) wreathRing(g, 0.96, y1 + 0.46, 0.22, 1, M.marble, 0xe8decc)
  }
  one(m, 'column', 0, 0, 0, 0, [[45, build(0)], [200, build(1)], [1e9, build(2)]], { shadow: 1 })
  S.statue(m, 'emperor', S.figure({ dress: 'cuirass', right: { elbow: [-0.38, 1.3, 0.05], hand: [-0.45, 1.6, 0.14] }, left: { elbow: [0.28, 1.16, 0.06], hand: [0.28, 1.12, 0.32] }, globe: 0.08, head: { wreath: true }, seed: 450 }), { tint: 0xd8bc88, cell: 0.026, reach: [30, 80, 260], base: S.spear(-0.45, 0.14, 2.1, 0.015) })
  m.instance('emperor', 0, y0 + ped + 9.7 + 3.11, 0, 0, { scale: 1.45 })
  podiumCollider(m, 0, 0, st.w, st.n, st.rise, st.run)
  m.collide((g) => g.box(0, 0.9, 0, 3.6, 6, 3.6))
  pavement(m, 'paving', [-12.6, -12.6, 12.6, 12.6], 0, { cell: 6.3, mat: M.paving, tint: 0xf0e6d4, line: M.limestone, lineTint: 0xd8cebc, band: 0.5 })
  m.proto('bench', [{ far: 300, build: (g) => g.use(M.marble, 0xe4dac8).box(0, 0.36, 0, 2.6, 0.12, 0.5, { bevel: 0.02 }).box(-1.05, 0, 0, 0.18, 0.36, 0.42).box(1.05, 0, 0, 0.18, 0.36, 0.42) }], { solid: 'box' })
  for (const s of [-1, 1]) for (const z of [-6, 0, 6]) m.instance('bench', s * 10.6, 0, z, PI / 2)
  m.zone('Column of Marcian', [[-13, -13], [13, -13], [13, 13], [-13, 13]], -3, 40)
  m.stop('column', { title: 'Column of Marcian', x: -7, y: 0, z: 8.5, yaw: 0.68, pitch: 0.45, note: 'The prefect Tatianus set up this granite column for the emperor Marcian about 450; it still stands.' })
}
