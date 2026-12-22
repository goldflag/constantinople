// The pieces of the Theodosian lines as instanced segments of 11 m: inner wall, outer wall, moat scarp with its breastwork,
// counterscarp with its kerb. Every kind has several versions with different repairs; chain() strings them along the Run.
import { M } from '../../kit/materials.js'
import { PI, random } from '../../kit/geom.js'
import { STONE, bandRows, face, weather } from './masonry.js'
import { LEN, seamless, segments } from './single.js'

const R1 = { mat: M.rubble, tint: 0xefe6d8 }, R2 = { mat: M.rubble, tint: 0xe0d8c9 }, BR = { mat: M.brick, tint: 0xd9c9b8 }, NEW = { mat: M.ashlar, tint: 0xfffaee }, OLD = { mat: M.ashlar, tint: 0xd9d0c2 }
const p = (x0, x1, y0, y1, o) => ({ x0, x1, y0, y1, ...o })
/** A repair with an uneven outline: a main field with steps above and below. */
const q = (x0, x1, y0, y1, o) => { const w = x1 - x0, h = y1 - y0; return [p(x0, x1, y0 + h * 0.3, y1 - h * 0.25, o), p(x0 + w * 0.22, x1 - w * 0.1, y1 - h * 0.25, y1, o), p(x0 + w * 0.08, x1 - w * 0.34, y0, y0 + h * 0.3, o)] }
const X = LEN / 2

export function bays(m) {
  segments(m, 'iw', {
    h: 12.2, t: 2.4, deep: 0.7, deepIn: 3, plinth: true, batter: 0.004, far: [70, 330, 1200], looks: [
      { back: [p(-2, 2.8, -11, -6.4, R1)] },
      { patches: [...q(-4.6, 0.8, -5.2, 0.2, BR), p(2.6, 4.6, -11.6, -9.4, OLD)] },
      { patches: [...q(-1.6, 4.6, -10.8, -6.4, R1)], back: [p(-4.4, -0.6, -4, 0, BR)] },
      { patches: [p(1.2, 4.4, -3.4, 0.2, R2), p(-4.2, -1.9, -8.8, -6.4, NEW)] },
      { patches: [...q(-4.7, 3.9, -12, -8.8, OLD)], back: [p(0.4, 4.6, -12, -8.8, R2)] },
      { patches: [...q(-3.4, 1.4, -7.6, -2.6, NEW)] },
    ],
  })
  segments(m, 'ow', {
    h: 7, t: 1.4, deep: 2, back: false, batter: 0.008, rows: { first: 0.75 }, deck: [M.paving, 0xcfc5b3], far: [60, 280, 1000], looks: [
      {}, { patches: [...q(-4.5, -0.4, -6.4, -2.4, R1)] }, { patches: [p(1.2, 3.4, -2.6, -0.4, BR), p(-3.8, -2, -6.8, -5, OLD)] }, { patches: [...q(-1.8, 2.9, -6, -2.8, R2)] },
    ],
  })
  scarp(m)
  counterscarp(m)
}
function levels(m, name, count, build, far, sky) {
  for (let i = 0; i < count; i++) m.proto(name + i, [...far.map((f, L) => ({ far: f, build: (g) => build(g, L, i) })), { build: sky }], { shadow: 1 })
}
/** Origin on the lip of the moat at the level of the outer terrace. */
function scarp(m) {
  const T = 0.6, H = 1.0, B = 0.05, foot = -7.6, n = 6
  const rows = [...bandRows(foot, -1.2, { top: -0.4, first: 0.7, mat: M.rubble, tint: 0xeee6d8, stone: 1.9 }), { a: -1.2, b: H, mat: M.ashlar, tint: STONE, out: 0, uv: [0, 1.1, 0.1, 1] }]
  const map = (x, y, o) => [x, y, o - B * y]
  levels(m, 'sc', 3, (g, L, i) => {
    const rnd = random(i + 61), cols = [2.75, 11, 99][L], patches = [[], [...q(-4.2, -0.6, -6.4, -2.8, { mat: M.ashlar, tint: 0xd9d0c2 })], [...q(0.8, 4.4, -5, -1.6, R2)]][i]
    face(g, { x0: -X, x1: X, rows, map, patches: L < 2 ? patches : [], cols, ledge: !L, u0: i * 3.1, tone: L < 2 ? seamless(weather({ foot: -6.6, top: 0.9, seed: 22 + i, damp: 1.5 })) : null })
    g.at(0, 0, -T, PI, () => face(g, { x0: -X, x1: X, rows: [{ a: -0.4, b: H, mat: M.ashlar, tint: STONE, out: 0, uv: [0, 1.1, 0.1, 1] }], cols, ledge: false, tone: L < 2 ? seamless(weather({ foot: 0, top: 4, seed: 21 + i })) : null }))
    g.use(M.limestone, 0xd9d0bf).quad([-X, H, -B], [X, H, -B], [X, H, -T], [-X, H, -T])
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (LEN / n), h = 0.76 + rnd() * 0.08
      g.use(M.ashlar, STONE, 0.92 + rnd() * 0.12).box(x, H - 0.05, -0.31, 1.16, h, 0.5, { bevel: L ? 0 : 0.025, skip: 'bottom' })
      if (L < 2) g.use(M.limestone, 0xdcd4c3).box(x, H - 0.05 + h, -0.31, 1.26, 0.11, 0.6, { bevel: L ? 0 : 0.03 })
    }
  }, [60, 280, 1000], (g) => {
    g.use(M.rubble, 0xdccfba).quad([-X, foot, 0.36], [X, foot, 0.36], [X, H + 0.45, 0], [-X, H + 0.45, 0])
    g.use(M.ashlar, 0xd9c9b4).quad([X, 0, -T], [-X, 0, -T], [-X, H + 0.45, 0], [X, H + 0.45, 0])
  })
}
/** Origin on the outer lip of the moat at the level of the path; the wall looks towards −Z. */
function counterscarp(m) {
  const foot = -6.4, rows = [...bandRows(foot, -0.3, { top: 0, first: 0.6, mat: M.rubble, tint: 0xe9e0d0, brick: 0, stone: 2.2 }), { a: -0.3, b: 0.42, mat: M.ashlar, tint: 0xe6ddcd, out: 0.05 }]
  levels(m, 'cs', 2, (g, L, i) => {
    const cols = [2.75, 11, 99][L]
    g.at(0, 0, 0, PI, () => face(g, { x0: -X, x1: X, rows, map: (x, y, o) => [x, y, o - 0.05 * y], cols, ledge: !L, u0: i * 2.3, tone: L < 2 ? seamless(weather({ foot: -4.6, top: 0.5, seed: 23 + i, damp: 1.5 })) : null }))
    g.use(M.limestone, 0xd6ccba).quad([-X, 0.42, 0.5], [X, 0.42, 0.5], [X, 0.42, -0.05], [-X, 0.42, -0.05])
    g.use(M.ashlar, 0xe0d7c6).quad([-X, -0.4, 0.5], [X, -0.4, 0.5], [X, 0.42, 0.5], [-X, 0.42, 0.5])
  }, [60, 280, 1000], (g) => {
    g.use(M.rubble, 0xdccfba).quad([X, foot, -0.3], [-X, foot, -0.3], [-X, 0.42, 0], [X, 0.42, 0])
    g.use(M.limestone, 0xd6ccba).quad([-X, 0.42, 0.5], [X, 0.42, 0.5], [X, 0.42, 0], [-X, 0.42, 0])
  })
}
