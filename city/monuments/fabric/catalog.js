// The ordinary buildings of the city, c. AD 1000.
//
// Evidence: the building laws of Zeno (Cod. Just. 8.10.12: height limits, 10 ft between balconies facing each other across a
// lane, timber balconies only above 15 ft) and their restatement in the Book of the Eparch and Harmenopoulos; excavated
// houses at Pergamon, Corinth and Cherson (rubble and brick with timber lacing, courtyards, shops on the street side);
// Tzetzes on a tenement of several storeys; pan-and-cover tiles, brick dentil cornices and recessed brick from standing
// 9th–11th c. buildings. Surface colours follow surviving lime washes; proportions are inferred.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, hypot, lerp, max, min, round, sin } from '../../kit/geom.js'
import * as F from './parts.js'
import { block, house, skins } from './house.js'

const f = (h, front = '', o = {}) => ({ h, front, ...o })
const GX = { kind: 'gx' }, GZ = { kind: 'gz' }, HIP = { kind: 'hip' }, SHED = { kind: 'shed' }, FLAT = { kind: 'flat' }
const BOTH = [true, true], LEFT = [true, false], RIGHT = [false, true], FREE = [false, false]
const row = (name, w, d, floors, roof = GX, o = {}) => ({ name, kind: 'row', w, d, floors, roof, party: BOTH, side: 'worn', ...o })
const specs = []
const add = (...l) => specs.push(...l)

// ------------------------------------------------------------------ rows between party walls

add(
  row('row-01', 6.2, 9.4, [f(3.1, 'D w'), f(2.7, 'w w')], GX, { skin: 'limeold' }),
  row('row-02', 5.4, 9.0, [f(3.0, 'i D'), f(2.6, 'W . W', { jut: 0.45 })], GX, { skin: 'lime' }),
  row('row-03', 7.4, 10.2, [f(3.2, 'A i i', { skin: 'bands', side: 'bands' }), f(2.8, 'a a a', { skin: 'brick', side: 'brick' })], GX, { cornice: 'dentil', weight: 0.8 }),
  row('row-04', 6.0, 9.6, [f(3.2, 'S D', { skin: 'rubble' }), f(2.7, 'w w'), f(2.4, 'w l', { jut: 0.4 })], GX, { skin: 'limeold' }),
  row('row-05', 5.0, 8.6, [f(3.0, 'd i'), f(2.6, 'E')], GX, { skin: 'limestone' }),
  row('row-06', 8.0, 10.5, [f(3.2, 'i D . w'), f(2.8, 'w B w')], GX, { skin: 'lime', weight: 1 }),
  row('row-07', 6.8, 9.8, [f(3.1, 'D T'), f(2.7, 'c c c')], GX, { skin: 'worn', weight: 1 }),
  row('row-08', 5.8, 9.0, [f(3.0, 'i D', { skin: 'rubble', laces: [0.95, 2.35] }), f(2.6, 'w w', { skin: 'rubble', laces: [0.85] })], GX, { weight: 0.8 }),
  row('row-09', 7.0, 10.0, [f(3.2, 'w A w', { skin: 'limestone' }), f(2.7, 'l l l', { jut: 0.55, struts: true, skin: 'fresh' })], GX, { weight: 1 }),
  row('row-10', 6.4, 9.2, [f(3.1, 'D . i'), f(2.7, 'w w w'), f(2.5, 'r r')], GX, { skin: 'limeold' }),
  row('row-11', 5.2, 8.8, [f(3.0, 'T'), f(2.6, 'w w', { jut: 0.4 }), f(2.4, 'w w', { jut: 0.3 })], GX, { skin: 'lime', weight: 0.8 }),
  row('row-12', 9.0, 10.8, [f(3.3, 'S S D', { skin: 'bands', side: 'rubble' }), f(2.8, 'W W W W', { skin: 'lime' })], GX, { weight: 0.6 }),
  row('row-13', 6.6, 9.6, [f(3.1, 'w D'), f(2.7, 'a a a', { skin: 'brick', side: 'brick' })], GX, { skin: 'brick', cornice: 'dentil', weight: 0.7 }),
  row('row-14', 7.6, 9.4, [f(2.9, 'd w w'), f(2.5, 'E w')], GX, { skin: 'limeold' }),
  row('row-15', 5.6, 9.0, [f(3.0, 'H i'), f(2.6, 'w w')], { kind: 'shed', pitch: 0.26 }, { skin: 'limestone', weight: 0.8 }),
  row('row-16', 6.2, 9.8, [f(3.1, 'i D'), f(2.7, 'W W', { jut: 0.5 })], { kind: 'flat', parapet: 0.85 }, { skin: 'lime', weight: 0.8, extra: terraceLife }),
  row('row-17', 7.2, 10.0, [f(3.2, 'D i i', { skin: 'rubble' }), f(2.7, 'w . w', { skin: 'limeold' }), f(2.6, 'r r r', { jut: 0.45, skin: 'planks' })], GX, { weight: 0.7 }),
  row('row-18', 8.4, 10.6, [f(3.3, 'G i w'), f(2.8, 'w w w'), f(2.5, 'w B')], GX, { skin: 'limestone', weight: 0.7 }),
  row('row-19', 4.6, 8.4, [f(2.9, 'D'), f(2.6, 'w', { jut: 0.35 })], { kind: 'gz', pitch: 0.42 }, { skin: 'limeold', weight: 0.8 }),
  row('row-20', 6.0, 9.2, [f(3.0, 'D i', { skin: 'worn' }), f(2.6, 'c w', { skin: 'worn' })], GX, { extra: smoke(1.4) }),
  row('row-21', 7.8, 9.8, [f(2.9, 'i D w'), f(2.6, 'w l l w', { jut: 0.45, struts: true })], GX, { skin: 'lime' }),
  row('row-22', 5.6, 9.4, [f(3.0, 'S'), f(2.7, 'B'), f(2.4, 'w w')], GX, { skin: 'limeold', weight: 0.8 }),
  row('row-23', 6.8, 8.8, [f(2.9, '. D i')], GX, { skin: 'limestone', weight: 0.7, zones: ['dense', 'urban', 'suburban'] }),
  row('row-24', 8.8, 9.6, [f(2.9, 'd i . w'), f(2.4, 'w')], { kind: 'shed', pitch: 0.3 }, { skin: 'worn', weight: 0.6 }),
)

// ------------------------------------------------------------------ corner and free-standing houses

add(
  { name: 'corner-01', kind: 'corner', w: 7.4, d: 9.6, party: LEFT, side: 'worn', skin: 'limeold', roof: { kind: 'gx' }, floors: [f(3.1, 'D w', { right: 'w . i' }), f(2.7, 'w w', { right: 'w w w' })] },
  { name: 'corner-02', kind: 'corner', w: 7.0, d: 10, party: RIGHT, side: 'worn', skin: 'lime', roof: { kind: 'gx' }, floors: [f(3.1, 'S D', { left: 'T . i' }), f(2.7, 'w w w', { jut: 0.45, left: 'w w w' }), f(2.4, 'w . w', { left: 'w . w' })] },
  { name: 'corner-03', kind: 'corner', w: 8.2, d: 9.2, party: LEFT, skin: 'brick', cornice: 'dentil', roof: { kind: 'gx' }, floors: [f(3.3, 'A i', { skin: 'bands', right: 'i . i' }), f(2.8, 'a a a', { right: 'a a a' })], weight: 0.7 },
  { name: 'free-01', kind: 'free', w: 9.2, d: 8.6, party: FREE, skin: 'limeold', roof: HIP, floors: [f(3.0, 'w D w', { left: 'i . w', right: 'w . d' }), f(2.6, 'w w w', { left: 'w w', right: 'w w' })], zones: ['urban', 'suburban', 'monastic'] },
  { name: 'free-02', kind: 'free', w: 8.0, d: 7.6, party: FREE, skin: 'limestone', roof: HIP, floors: [f(2.9, 'D . w', { left: 'w', right: 'i i' }), f(2.6, 'w B', { left: 'w w', right: 'w' })], zones: ['urban', 'suburban', 'garden'] },
  { name: 'free-03', kind: 'free', w: 10.4, d: 8.8, party: FREE, skin: 'lime', roof: HIP, floors: [f(3.1, 'i A w w', { skin: 'rubble', laces: [2.4], left: 'i . i', right: 'w w' }), f(2.8, 'W W W W', { jut: 0.45, left: 'W W W', right: 'W . W' })], zones: ['urban', 'suburban'], weight: 0.8 },
  { name: 'free-04', kind: 'free', w: 7.6, d: 9.8, party: FREE, skin: 'worn', roof: { kind: 'gz' }, floors: [f(2.9, 'd w', { left: 'w . w', right: 'i i' }), f(2.5, 'w w', { left: 'w w', right: '. w' })], zones: ['urban', 'suburban', 'garden'] },
  { name: 'free-05', kind: 'free', w: 8.8, d: 7.2, party: FREE, skin: 'limeold', roof: GX, floors: [f(2.8, 'w D i')], zones: ['suburban', 'garden', 'field', 'monastic'], extra: smoke(-2.6) },
  { name: 'stairs-01', kind: 'free', w: 8.4, d: 8.2, party: FREE, skin: 'limestone', roof: HIP, floors: [f(2.9, 'd i .', { right: '' }), f(2.6, 'w w .', { left: 'w w' })], extra: outerStair(8.4, 2.9), zones: ['urban', 'suburban', 'garden'] },
)

// ------------------------------------------------------------------ workshops

add(
  row('shop-01', 6.4, 9.4, [f(3.3, 'S S'), f(2.7, 'w w w')], GX, { kind: 'shop', skin: 'limeold', zones: ['dense', 'main'] }),
  row('shop-02', 8.6, 9.8, [f(3.4, 'S D S', { skin: 'bands' }), f(2.8, 'W W W', { jut: 0.4 })], GX, { kind: 'shop', skin: 'lime', zones: ['dense', 'main'] }),
  row('shop-03', 5.0, 8.6, [f(3.2, 'S'), f(2.6, 'r r')], GX, { kind: 'shop', skin: 'worn', zones: ['dense', 'main'] }),
  row('shop-04', 7.6, 10, [f(3.3, 'T S'), f(2.7, 'w w w'), f(2.5, 'l l', { jut: 0.4 })], GX, { kind: 'shop', skin: 'limeold', zones: ['dense', 'main'] }),
  row('shop-05', 10.2, 9.0, [f(3.2, 'S T S D')], { kind: 'shed', pitch: 0.28 }, { kind: 'shop', skin: 'rubble', zones: ['dense', 'main', 'harbour'] }),
  row('shop-06', 6.0, 9.2, [f(3.3, 'S d', { skin: 'brick' }), f(2.8, 'b')], GX, { kind: 'shop', skin: 'brick', cornice: 'dentil', zones: ['dense', 'main'] }),
)

// ------------------------------------------------------------------ tenements of four and five storeys

add(
  { name: 'tenement-01', kind: 'tenement', w: 11, d: 11.4, party: FREE, side: 'limeold', skin: 'limeold', roof: GX, floors: [f(3.5, 'S A S', { skin: 'bands' }), f(2.9, 'w w w w', { band: 1 }), f(2.8, 'w w w w'), f(2.6, 'w w w w', { jut: 0.35 })], zones: ['dense', 'main'] },
  { name: 'tenement-02', kind: 'tenement', w: 9.4, d: 11, party: FREE, side: 'brick', skin: 'brick', cornice: 'dentil', roof: HIP, floors: [f(3.5, 'A i i', { skin: 'bands' }), f(2.9, 'a a a', { band: 1 }), f(2.8, 'a a a', { band: 1 }), f(2.7, 'a a a')], zones: ['dense', 'main'] },
  { name: 'tenement-03', kind: 'tenement', w: 12.4, d: 12, party: FREE, side: 'worn', skin: 'limestone', roof: GX, floors: [f(3.5, 'S S D S', { skin: 'rubble' }), f(2.8, 'w w w w w'), f(2.7, 'w B w w'), f(2.6, 'w w w w w'), f(2.5, 'r w r w r', { jut: 0.4, skin: 'fresh' })], zones: ['dense'], weight: 0.6 },
  { name: 'tenement-04', kind: 'tenement', w: 8.6, d: 11.2, party: FREE, side: 'worn', skin: 'worn', roof: GX, floors: [f(3.3, 'T D'), f(2.8, 'w w w'), f(2.7, 'w w w'), f(2.5, 'E w')], zones: ['dense'] },
  { name: 'tenement-05', kind: 'tenement', w: 10.2, d: 11, party: FREE, side: 'limeold', skin: 'lime', roof: { kind: 'flat', parapet: 0.9 }, floors: [f(3.4, 'D S i'), f(2.8, 'W W W'), f(2.7, 'W B W'), f(2.6, 'W W W')], extra: terraceLife, zones: ['dense'] },
)

// ------------------------------------------------------------------ houses round a court

const court = (name, W, D, o) => {
  // Wall with a gate on the street, one or two ranges round a yard.
  const H = 2.7
  return { kind: 'court', name, w: W, d: D, zones: ['urban', 'suburban', 'monastic', 'dense'], weight: 0.8, ...o, extra: (g, l, s, c) => yard(g, l, s, W, D, H, o.gate ?? -W / 4, o.open0 ?? [-W / 2, W / 2], c, o) }
}
add(
  court('court-01', 13.5, 15, { skin: 'limeold', gate: -4, open0: [-6.75, 2.2], blocks: [
    { x: 0, z: -7.4, w: 13.5, d: 7.6, party: FREE, roof: GX, floors: [f(3.0, 'w D i w'), f(2.6, 'w B w', {})] },
    { x: 4.5, z: 0, w: 4.5, d: 7.4, party: FREE, roof: { kind: 'gz' }, floors: [f(2.9, 'i', { left: 'd w' })] }] }),
  court('court-02', 14, 13, { skin: 'limestone', gate: 1.2, open0: [-2.2, 7], blocks: [
    { x: -4.6, z: 0, w: 4.8, d: 13, party: FREE, roof: { kind: 'gz' }, floors: [f(3.0, 'i i', { right: 'd w . w' }), f(2.6, 'w w', { right: 'w w w' })] },
    { x: 2.4, z: -8, w: 9.2, d: 5, party: FREE, roof: { kind: 'shed' }, floors: [f(2.8, 'd w w')] }] }),
  court('court-03', 17, 16, { skin: 'lime', gate: -2, open0: [-3.7, 8.5], blocks: [
    { x: -6, z: 0, w: 5, d: 16, party: FREE, roof: { kind: 'gz' }, floors: [f(3.1, 'i', { right: 'w D w i' }), f(2.7, 'W', { right: 'W W W W' })] },
    { x: 2.5, z: -9.5, w: 12, d: 6.5, party: FREE, roof: GX, floors: [f(3.1, 'A w w i'), f(2.7, 'b . B')] }], weight: 0.5, paved: true }),
)

// ------------------------------------------------------------------ mansions

add(
  { name: 'mansion-01', kind: 'mansion', w: 18, d: 13, party: FREE, skin: 'brick', cornice: 'dentil', roof: HIP, zones: ['urban', 'dense', 'palace'], weight: 0.12,
    floors: [f(4.0, 'g g A g g', { skin: 'bands', band: 1, left: 'i i i', right: 'i i i' }), f(3.8, 'g b b b g', { left: 'g g g', right: 'g g g' })], extra: (g, l, s) => loggia(g, l, 7.6, 3.75, 2.6) },
  { name: 'mansion-02', kind: 'mansion', w: 22, d: 18, skin: 'lime', cornice: 'dentil', zones: ['urban', 'palace'], weight: 0.1, open0: true, blocks: [
    { x: 0, z: -7, w: 22, d: 11, party: FREE, roof: HIP, floors: [f(3.8, 'g g A g g', { skin: 'bands', band: 1 }), f(3.4, 'g b . b g')] },
    { x: -8.2, z: 0, w: 5.6, d: 7.02, party: FREE, roof: { kind: 'gz' }, floors: [f(3.8, 'g', { skin: 'bands', right: 'd w' }), f(2.8, 'b', { right: 'a a' })] },
    { x: 8.2, z: 0, w: 5.6, d: 7.02, party: FREE, roof: { kind: 'gz' }, floors: [f(3.8, 'g', { skin: 'bands', left: 'w d' }), f(2.8, 'b', { left: 'a a' })] }],
    extra: (g, l, s, c) => yard(g, l, s, 10.8, 7, 3, 0, [-5.4, 5.4], c, { paved: true, wide: true, shift: 0 }) },
  { name: 'mansion-03', kind: 'mansion', w: 15, d: 12, skin: 'limestone', cornice: 'dentil', zones: ['urban', 'suburban', 'palace'], weight: 0.2, blocks: [
    { x: -2, z: 0, w: 11, d: 12, party: FREE, roof: HIP, floors: [f(3.6, 'i A i', { skin: 'bands', band: 1 }), f(3.2, 'b b b'), f(2.6, 'a a a a')] },
    { x: 5.5, z: -3, w: 4.2, d: 7, party: LEFT, roof: { kind: 'flat', parapet: 0.9 }, floors: [f(3.4, 'd', { right: 'g g' })] }] },
)

// ------------------------------------------------------------------ great houses, placed by tools/layout/estates.mjs

add(
  // The hall of an aristocratic oikos: state rooms upstairs behind a columned porch, a tower at each end
  { name: 'oikos-01', kind: 'oikos', w: 30, d: 15, skin: 'lime', cornice: 'dentil', zones: ['estate'], blocks: [
    { x: 0, z: -2.5, w: 19.04, d: 12, party: BOTH, roof: GX, floors: [f(4.2, 'g g . A . g g', { skin: 'bands', band: 1, back: 'g . d . g' }), f(4.0, 'g g b b b g g', { back: 'g g g g' })] },
    { x: -12.2, z: 0, w: 5.6, d: 13, party: FREE, roof: HIP, floors: [f(4.2, 'g', { skin: 'bands', left: 'i i i', right: '' }), f(4.0, 'b', { left: 'g . g', right: '' }), f(3.0, 'a a', { left: 'a a a a', right: 'a a' })] },
    { x: 12.2, z: 0, w: 5.6, d: 13, party: FREE, roof: HIP, floors: [f(4.2, 'g', { skin: 'bands', right: 'i i i', left: '' }), f(4.0, 'b', { right: 'g . g', left: '' }), f(3.0, 'a a', { right: 'a a a a', left: 'a a' })] }],
    extra: (g, l) => g.at(0, 0, -2.5, 0, () => loggia(g, l, 9.4, 4.15, 2.5)) },
  // An older hall of brick and stone, with an apse at the back
  { name: 'oikos-02', kind: 'oikos', w: 24, d: 14, skin: 'bands', cornice: 'dentil', zones: ['estate'], blocks: [
    { x: 0, z: 0, w: 14, d: 12, party: FREE, roof: { kind: 'gz', pitch: 0.42 }, floors: [f(5.2, 'g . A . g', { left: 'g . g', right: 'g . g', back: '' }), f(3.8, 'g g g', { skin: 'brick', left: 'g g g', right: 'g g g', back: '' })] },
    { x: -9.4, z: -2, w: 5.2, d: 9, party: RIGHT, roof: { kind: 'shed', pitch: 0.3 }, floors: [f(3.6, 'd i', { left: 'i i' })] },
    { x: 9.4, z: -2, w: 5.2, d: 9, party: LEFT, roof: { kind: 'shed', pitch: 0.3 }, floors: [f(3.6, 'i d', { right: 'i i' })] }],
    extra: (g, l) => apse(g, l, 0, -12, 3.2, 6.6, M.bands) },
)

// ------------------------------------------------------------------ yards, trades, stores

add(
  { name: 'store-01', kind: 'warehouse', w: 11, d: 20, party: FREE, skin: 'rubble', roof: { kind: 'gz', pitch: 0.36 }, floors: [f(4.6, 'P', { laces: [2.9], left: 'o o o o', right: 'o o o o', back: 'o o' })], zones: ['harbour'], weight: 1 },
  { name: 'store-02', kind: 'warehouse', w: 15, d: 13, party: FREE, skin: 'bands', cornice: 'dentil', roof: GX, floors: [f(4.4, 'G G', { left: 'i . i', right: 'i . i' }), f(2.8, 'i i i i')], zones: ['harbour'], weight: 0.8 },
  { name: 'store-03', kind: 'warehouse', w: 9, d: 16, party: FREE, skin: 'limestone', roof: { kind: 'gz', pitch: 0.4 }, floors: [f(3.6, 'P i', { left: 'i i i', right: 'i . i' }), f(2.8, 'c c', { left: 'w . w', right: 'w w w' })], zones: ['harbour'], weight: 1 },
  // One of the public granaries by the quays
  { name: 'granary-01', kind: 'warehouse', w: 36, d: 12, party: FREE, skin: 'bands', cornice: 'dentil', roof: { kind: 'gx', pitch: 0.42 }, floors: [f(4.6, 'G . i . G . i . G', { left: 'i i', right: 'i i', back: 'i . i . i . i . i' }), f(3.0, 'o o o o o o o o', { back: 'o o o o o o o o' })], zones: ['harbour'], weight: 0.35 },
  { name: 'bakehouse-01', kind: 'bakery', w: 8.4, d: 10, party: LEFT, side: 'worn', skin: 'limeold', roof: GX, floors: [f(3.3, 'S D', { right: 'P' }), f(2.4, 'w . w')], zones: ['dense', 'urban'], weight: 0.35,
    extra: (g, l) => F.chimney(g, l, -2.6, 7.2, -7, { h: 2.6, w: 1.1 }) },
  { name: 'shed-01', kind: 'shed', w: 4.4, d: 3.4, party: FREE, skin: 'planks', roof: { kind: 'shed', pitch: 0.24 }, floors: [f(2.2, 'd', { back: '', left: '', right: '' })], zones: ['yard'], foot: [M.rubble, 0xe9dccb] },
  { name: 'shed-02', kind: 'shed', w: 6.2, d: 3.8, party: FREE, skin: 'rubble', roof: { kind: 'shed', pitch: 0.24 }, floors: [f(2.4, 'P i', { back: '', left: '', right: '' })], zones: ['yard'] },
  { name: 'shed-03', kind: 'shed', w: 5.2, d: 3.4, zones: ['yard'], blocks: [], extra: openShed(5.2, 3.4), boxes: [{ x: 0, z: -3.1, w: 5.2, d: 0.3, h: 2.4 }] },
)

// ------------------------------------------------------------------ outskirts

add(
  { name: 'farm-01', kind: 'farm', w: 15, d: 7, skin: 'limestone', zones: ['suburban', 'garden', 'field'], blocks: [
    { x: -2.5, z: 0, w: 10, d: 7, party: FREE, roof: GX, floors: [f(2.8, 'w D i', { back: 'd . w' }), f(2.4, 'w w')] },
    { x: 5, z: -0.6, w: 5, d: 5.8, party: LEFT, roof: { kind: 'shed', pitch: 0.3 }, floors: [f(2.4, 'P', { skin: 'rubble' })] }] },
  { name: 'farm-02', kind: 'farm', w: 12, d: 6.4, party: FREE, skin: 'rubble', roof: GX, floors: [f(2.7, 'w d . P', { laces: [2.3], back: 'o . w' })], zones: ['suburban', 'garden', 'field'], extra: smoke(-3.4) },
  { name: 'farm-03', kind: 'farm', w: 9, d: 6.4, party: FREE, skin: 'limeold', roof: { kind: 'gx', pitch: 0.42 }, floors: [f(2.7, 'i d w'), f(2.2, 'w . w')], extra: outerStair(9, 2.7), zones: ['suburban', 'garden', 'field'] },
  { name: 'barn-01', kind: 'barn', w: 14, d: 7.4, party: FREE, skin: 'rubble', roof: { kind: 'gx', pitch: 0.46 }, floors: [f(3.4, 'o P o', { laces: [2.7], back: 'o o o', left: 'o', right: 'o' })], zones: ['garden', 'field'], weight: 0.5 },
  { name: 'cells-01', kind: 'cells', w: 24, d: 6.6, party: FREE, skin: 'limestone', roof: GX, floors: [f(2.9, 'd i d i d i d i d i', { back: 'o o o o o o' }), f(2.6, 'w w w w w w w w', { back: 'w w w w w w w' })], zones: ['monastic'], extra: gallery(24, 2.9) },
  { name: 'cells-02', kind: 'cells', w: 18, d: 6.4, party: FREE, skin: 'lime', roof: GX, floors: [f(3.0, 'd i d i d i d', { back: 'o o o o' })], zones: ['monastic'] },
  { name: 'refectory-01', kind: 'cells', w: 21, d: 8.6, party: FREE, skin: 'bands', cornice: 'dentil', roof: { kind: 'gx', pitch: 0.42 }, floors: [f(5, 'A g g g g g', { back: 'g g g g g' })], zones: ['monastic'], weight: 0.4 },
)

// ------------------------------------------------------------------ small baths and parish churches

add(
  { name: 'bath-01', kind: 'bath', w: 12, d: 15, zones: ['dense', 'urban'], weight: 0.3, skin: 'bands', blocks: [
    { x: 0, z: 0, w: 12, d: 6, party: FREE, cornice: 'dentil', roof: { kind: 'gx', pitch: 0.36 }, floors: [f(3.8, 'g A g', { skin: 'bands' })] },
    { x: 0, z: -5.98, w: 12, d: 9, party: FREE, roof: { kind: 'flat', parapet: 0.12 }, floors: [f(3.4, '', { back: '. d', left: 'o . o', right: 'o . o' })] }],
    extra: (g, l) => {
      for (const [x, z, r] of [[-2.9, -10.4, 2.3], [2.9, -8.6, 1.7], [2.9, -12.4, 1.7]]) lowDome(g, l, x, 3.5, z, r)
      F.chimney(g, l, -5.2, 3.9, -14, { h: 3.1, w: 0.8 })
    } },
  { name: 'bath-02', kind: 'bath', w: 9, d: 12, zones: ['dense', 'urban', 'harbour'], weight: 0.3, skin: 'limestone', blocks: [
    { x: 0, z: 0, w: 9, d: 12, party: FREE, roof: { kind: 'flat', parapet: 0.14 }, floors: [f(3.5, 'i A i', { left: 'o o o', right: 'o . o', back: 'd . o' })] }],
    extra: (g, l) => {
      lowDome(g, l, 0, 3.6, -3.6, 2.7)
      for (const x of [-2.2, 2.2]) lowDome(g, l, x, 3.6, -9, 1.7)
    } },
  // A large public bath: hall, two hot rooms under domes, furnace yard
  { name: 'bath-03', kind: 'bath', w: 22, d: 20, zones: ['dense', 'urban'], weight: 0.5, skin: 'bands', blocks: [
    { x: 0, z: 0, w: 22, d: 7, party: FREE, cornice: 'dentil', roof: { kind: 'gx', pitch: 0.36 }, floors: [f(5.4, 'g g A g g', { skin: 'bands' })] },
    { x: 0, z: -6.98, w: 20, d: 13, party: FREE, roof: { kind: 'flat', parapet: 0.12 }, floors: [f(4.6, '', { back: 'd . o . o', left: 'o . o . o', right: 'o . o . o' })] }],
    extra: (g, l) => {
      for (const [x, z, r] of [[-5, -13.2, 3.7], [4.6, -10.8, 2.5], [4.6, -16.6, 2.3], [8.4, -13.6, 1.1]]) lowDome(g, l, x, 4.7, z, r)
      F.chimney(g, l, -8.6, 4.6, -18.6, { h: 4.2, w: 1 })
    } },
  { name: 'church-01', kind: 'church', w: 9.4, d: 15, zones: ['parish'], weight: 1, blocks: [], extra: church(9.4, 13, 1), boxes: [{ x: 0, z: -7, w: 9.4, d: 14, h: 7 }], sag: 0 },
  { name: 'church-02', kind: 'church', w: 7.6, d: 13.5, zones: ['parish'], weight: 1, blocks: [], extra: chapel(7.6, 11.5), boxes: [{ x: 0, z: -6.4, w: 7.6, d: 12.8, h: 6 }], sag: 0 },
  { name: 'church-03', kind: 'church', w: 13, d: 18, zones: ['parish'], weight: 0.5, blocks: [], extra: church(13, 16, 1.35), boxes: [{ x: 0, z: -8.6, w: 13, d: 17.2, h: 9 }], sag: 0 },
)

export const catalog = () => specs.map(house)

// ------------------------------------------------------------------ extras

function smoke(x) {
  return (g, l, s, c) => F.chimney(g, l, x, c.eave + 0.75, -c.blocks[0].d * 0.68, { h: 0.95 })
}
/** Washing, pots, a reed-covered pergola on a flat roof. */
function terraceLife(g, level, s, c) {
  const b = c.blocks[0], y = c.eave, w = b.w, z1 = b.jut, z0 = -b.d
  if (level > 2) return
  const px = -w / 2 + 0.5, L = w * 0.55, pz = z0 + 0.6, D = b.d * 0.42
  g.use(M.reed, 0xd9c493)
  g.quad([px, y + 2.28, pz + D], [px + L, y + 2.2, pz + D], [px + L, y + 2.25, pz], [px, y + 2.3, pz]).quad([px, y + 2.28, pz], [px + L, y + 2.23, pz], [px + L, y + 2.18, pz + D], [px, y + 2.26, pz + D])
  for (const a of [0, 1]) for (const e of [0, 1]) g.use(M.timber, F.BEAM[0]), F.beam(g, [px + 0.1 + a * (L - 0.2), y, pz + 0.1 + e * (D - 0.2)], [px + 0.1 + a * (L - 0.2), y + 2.2, pz + 0.1 + e * (D - 0.2)], 0.09, 0.09)
  if (level > 1) return
  if (!level) for (let i = 0; i <= 4; i++) F.beam(g, [px - 0.15, y + 2.17, pz + 0.1 + (i / 4) * (D - 0.2)], [px + L + 0.15, y + 2.13, pz + 0.1 + (i / 4) * (D - 0.2)], 0.07, 0.07)
  // Washing line
  const za = z1 - 1.1, h = 1.75
  g.use(M.timber, F.BEAM[2])
  for (const q of [-1, 1]) F.beam(g, [q * (w / 2 - 0.5), y, za], [q * (w / 2 - 0.5), y + h, za], 0.06, 0.06)
  const line = (u) => y + h - 0.02 - 0.16 * (1 - (2 * u - 1) ** 2), n = 4
  for (let i = 0; i < n; i++) {
    const u = 0.12 + (i / n) * 0.8, cw = 0.55 + g.rand() * 0.5
    F.hanging(g, level, lerp(-w / 2 + 0.5, w / 2 - 0.5, u) + 0.2, line(u), za, cw, 0.7 + g.rand() * 0.4, [0xe9e1cf, 0xb9674f, 0xdcd2b8, 0x7288a0, 0xe9e1cf][(i + round(s.cloth % 5)) % 5])
  }
  if (!level) {
    g.use(M.reed, 0xb9a57c).tube(Array.from({ length: 9 }, (_, i) => [lerp(-w / 2 + 0.5, w / 2 - 0.5, i / 8), line(i / 8), za]), 0.008, { seg: 3 })
    for (let i = 0; i < 5; i++) F.pot(g, 0, lerp(-w / 2 + 0.5, w / 2 - 0.5, g.rand()), y, z1 - 0.42, 0.14 + g.rand() * 0.09)
  }
}
/** Stone stair up the right-hand end of the front to a door on the upper floor. */
function outerStair(w, H) {
  return (g, level, s) => {
    const n = round(H / 0.19), rise = H / n, run = 0.25, L = n * run, sw = 0.95, x1 = w / 2 - 1.0, z = 0.48
    if (level > 2) return
    // Runs along the facade from the left, rising to the right.
    if (level) {
      g.use(M.rubble, 0xefe2d1)
      g.poly([[x1 - L, 0, sw], [x1, 0, sw], [x1, H, sw]])
      g.quad([x1 - L, 0, sw], [x1, H, sw], [x1, H, 0], [x1 - L, 0, 0])
      g.box(x1 + 0.5, -3, z, 1.0, H + 3, sw, { skip: 'bottom back' })
    } else {
      g.use(M.limestone, 0xe0d4c0)
      for (let i = 0; i < n; i++) g.box(x1 - L + (i + 0.5) * run, i * rise - 0.02, z, run + 0.03, rise + 0.02, sw, { bevel: 0.012, skip: 'bottom back' })
      const p = [[x1 - L, 0]]
      g.use(M.rubble, 0xefe2d1)
      for (let i = 0; i < n; i++) p.push([x1 - L + i * run, (i + 1) * rise - 0.05], [x1 - L + (i + 1) * run, (i + 1) * rise - 0.05])
      g.shape([...p, [x1, 0]], [], (a, b) => [a, b, sw - 0.012])
      g.box(x1 + 0.5, -3, z, 1.0, H + 2.96, sw, { skip: 'bottom back' })
      g.use(M.limestone, 0xe0d4c0).box(x1 + 0.5, H - 0.04, z, 1.04, 0.07, sw + 0.04, { bevel: 0.015 })
      g.use(M.timber, s.wood)
      for (let i = 0; i <= 4; i++) F.beam(g, [x1 - L * (1 - i / 4), H * (i / 4), sw - 0.06], [x1 - L * (1 - i / 4), H * (i / 4) + 0.95, sw - 0.06], 0.06, 0.06)
      F.beam(g, [x1 - L, 0.93, sw - 0.06], [x1, H + 0.93, sw - 0.06], 0.06, 0.07)
      F.beam(g, [x1, H + 0.93, sw - 0.06], [x1 + 1, H + 0.93, sw - 0.06], 0.06, 0.07)
      F.beam(g, [x1 + 0.95, H, sw - 0.06], [x1 + 0.95, H + 0.95, sw - 0.06], 0.06, 0.06)
    }
    F.doorFill(g, level, { x: x1 + 0.45, y: H + 0.03, w: 0.85, h: 1.85, v: 0.5 }, { tint: s.door, style: 'timber', step: 0 })
    g.use(M.rubble, 0xf0e4d4).box(x1 - L / 2, -3, z, L, 3, sw, { skip: 'top bottom back' })
  }
}
/** Street wall with a gate, paving, a well, a vine on poles. */
export function yard(g, level, s, W, D, H, gx, [a, b], c, { paved = false, wide = false } = {}) {
  const t = 0.42, w = wide ? 2.4 : 1.5, q = level < 2
  if (level > 2) return g.use(M.plasterWorn).box((a + b) / 2, -3, -t / 2, b - a, H + 3, t, { skip: 'bottom' })
  g.at(a, 0, 0, () => {
    const o = { x: gx - a, y: 0, w, h: 2.0, arch: wide ? 0.5 : 0.35, back: !q, v: 0.4 }
    const skin = { ...skins.limeold, seed: 3 }
    F.facade(g, level, b - a, 0, H, [{ ...o, back: q ? false : o.back, deep: t }], skin, { reveal: 0.2 })
    F.doorFill(g, level, o, { tint: s.door, step: 0.1, swing: c.swing ?? null })
    g.use(M.rubble, 0xf0e4d4).quad([0, -3, 0.03], [b - a, -3, 0.03], [b - a, 0, 0.03], [0, 0, 0.03])
    g.use(M.plasterWorn)
    // Inner face, with the gateway left free
    const L = b - a, piece = (u0, u1, y0) => u1 - u0 > 0.01 && g.quad([u1, y0, -t], [u0, y0, -t], [u0, H, -t], [u1, H, -t])
    if (q) piece(0, o.x - w / 2, -0.4), piece(o.x + w / 2, L, -0.4), piece(o.x - w / 2, o.x + w / 2, o.h + (w / 2) * o.arch)
    else piece(0, L, -0.4)
    for (const [x, r] of [[0, -PI / 2], [b - a, PI / 2]]) g.at(x, 0, r < 0 ? -t : 0, r, () => g.quad([0, -3, 0], [t, -3, 0], [t, H, 0], [0, H, 0]))
    // Tiled coping
    if (level < 2) {
      F.pantiles(g, [-0.02, H, 0.16], [b - a + 0.02, H, 0.16], [b - a + 0.02, H + 0.17, -t / 2], [-0.02, H + 0.17, -t / 2], { level, course: 0.36, eave: true })
      F.pantiles(g, [b - a + 0.02, H, -t - 0.16], [-0.02, H, -t - 0.16], [-0.02, H + 0.17, -t / 2], [b - a + 0.02, H + 0.17, -t / 2], { level, course: 0.36, eave: true })
    } else g.use(M.rooftile, F.TILE).quad([0, H, 0.16], [b - a, H, 0.16], [b - a, H + 0.15, -t], [0, H + 0.15, -t])
  })
  const main = c.blocks[0], z0 = c.blocks.length > 1 ? min(...c.blocks.map((k) => (k.z ?? 0) || -1e9).map((v) => (v < -1e8 ? 0 : v))) : -D
  g.use(paved ? M.paving : M.dirt, 0xe6d8c4).quad([a, 0.03, 0], [b, 0.03, 0], [b, 0.03, z0], [a, 0.03, z0])
  if (!q) return
  if (!wide) {
    // Vine on poles along the house
    const y = 2.35, x0 = a + 0.8, x1 = min(b - 0.6, a + 5), za = z0 + 0.3, zb = z0 + 2.7
    g.use(M.timber, F.BEAM[0])
    for (const x of [x0, x1]) F.beam(g, [x, 0, zb], [x, y, zb], 0.09, 0.09)
    F.beam(g, [x0 - 0.3, y + 0.03, zb], [x1 + 0.3, y + 0.03, zb], 0.09, 0.1)
    if (!level) for (let i = 0; i <= 5; i++) F.beam(g, [lerp(x0, x1, i / 5), y + 0.1, za], [lerp(x0, x1, i / 5), y + 0.1, zb + 0.3], 0.05, 0.05)
    g.use(M.reed, 0xc6b688).quad([x0, y + 0.14, zb + 0.2], [x1, y + 0.14, zb + 0.2], [x1, y + 0.16, za], [x0, y + 0.16, za]).quad([x0, y + 0.13, za], [x1, y + 0.13, za], [x1, y + 0.13, zb + 0.2], [x0, y + 0.13, zb + 0.2])
  }
  const wx = lerp(a, b, wide ? 0.5 : 0.7), wz = z0 * (wide ? 0.5 : 0.45)
  wellhead(g, level, wx, 0, wz)
  if (!level) for (let i = 0; i < 6; i++) F.pot(g, 0, lerp(a + 0.4, b - 0.4, g.rand()), 0.03, i % 2 ? -t - 0.35 : z0 + 0.4, 0.15 + g.rand() * 0.1)
}
export function wellhead(g, level, x, y, z) {
  g.at(x, y, z, () => {
    const seg = level ? 8 : 20
    g.use(M.limestone, 0xe2d6c3)
    g.lathe([[0.66, -0.5], [0.66, 0.1], [0.56, 0.12], [0.54, 0.78], [0.6, 0.8], [0.6, 0.92], [0.42, 0.92], [0.42, 0.3]], { seg, crease: 0.4 })
    F.inside(g).lathe([[0.42, 0.3], [0, 0.3]], { seg })
    g.use(M.timber, F.BEAM[1])
    for (const s of [-1, 1]) F.beam(g, [s * 0.68, 0, 0], [s * 0.68, 2.05, 0], 0.12, 0.12)
    F.beam(g, [-0.85, 2.05, 0], [0.85, 2.05, 0], 0.11, 0.12)
    if (level) return
    g.at(-0.72, 1.35, 0, 0, () => g.cyl(0, 0, 0, 0.07, 1.44, { seg: 8 }), { roll: -PI / 2 })
    g.use(M.reed, 0xc2ad82).tube([[0.05, 1.3, 0.07], [0.05, 0.95, 0.08]], 0.012, { seg: 4 })
    g.use(M.planks, F.WOOD[1]).lathe([[0, 0], [0.11, 0], [0.14, 0.26], [0.125, 0.26], [0.1, 0.02]], { x: 0.05, y: 0.68, z: 0.08, seg: 10 })
  })
}
function loggia(g, level, w, h, d) {
  // Columned porch before the door, with a balcony above
  const X = w / 2
  if (level > 2) return g.use(M.marble, 0xeae0cf).box(0, 0, d / 2, w, h + 0.5, d, { skip: 'back bottom' })
  g.use(M.limestone, 0xe6dac7).box(0, -3, d / 2, w + 0.5, 3.1, d + 0.4, { skip: 'bottom back', bevel: level ? 0 : 0.03 })
  const n = 4, sp = (w - 0.7) / (n - 1), r = 0.17, sh = h - 1.15 - 0.9
  for (let i = 0; i < n; i++) g.at(-X + 0.35 + i * sp, 0.1, d - 0.25, () => {
    g.use(M.marble, 0xefe7d8)
    if (level > 1) return g.box(0, 0, 0, 0.34, sh + 0.7, 0.34, { skip: 'bottom top' })
    g.box(0, 0, 0, 0.5, 0.12, 0.5, { bevel: level ? 0 : 0.015 }).lathe([[0.22, 0.12], [0.22, 0.2], [r, 0.26], [r * 0.88, 0.26 + sh]], { seg: level ? 8 : 18 })
    g.lathe([[r * 0.9, 0], [r * 1.05, 0.05], [r * 1.5, 0.28]], { y: 0.26 + sh, seg: level ? 8 : 18 }).box(0, 0.54 + sh, 0, 0.56, 0.16, 0.5, { bevel: level ? 0 : 0.015 })
  })
  const sy = 0.1 + 0.7 + sh, ar = (sp - 0.36) / 2, o = Array.from({ length: n - 1 }, (_, i) => ({ x: 0.35 + (i + 0.5) * sp, y: sy, w: ar * 2, h: 0.001, arch: 1, back: false, open: false }))
  g.at(-X, 0, d, () => {
    if (level > 1) return g.use(M.brick).box(w / 2, sy, -0.25, w, h - sy, 0.5)
    // Arcade wall with round arches
    const seg = level ? 6 : 12, p = [[0, h], [0, sy]]
    for (const q of o) for (let i = 0; i <= seg; i++) p.push([q.x - ar * cos((PI * i) / seg), sy + ar * sin((PI * i) / seg)])
    p.push([w, sy], [w, h])
    g.use(M.brick, 0xf3dfd0).shape(p, [], (a, b) => [a, b, 0]).shape(p, [], (a, b) => [a, b, -0.45], true)
    for (const q of o) g.surf(seg, 1, (u, v) => [q.x - ar * cos(PI * u), sy + ar * sin(PI * u), -0.45 * v])
    if (!level) for (const q of o) g.arch(q.x, sy, 0, ar, 0.2, 0.05, { seg: 14, soffit: false })
  })
  g.use(M.brick, 0xf3dfd0)
  for (const s of [-1, 1]) g.quad(...(s > 0 ? [[X, sy + ar, d], [X, sy + ar, 0], [X, h, 0], [X, h, d]] : [[-X, sy + ar, 0], [-X, sy + ar, d], [-X, h, d], [-X, h, 0]]))
  g.use(M.marble, 0xece2d1).box(0, h, d / 2 + 0.05, w + 0.3, 0.16, d + 0.3, { bevel: level ? 0 : 0.02, skip: 'back' })
  if (level > 1) return
  for (const [ax, az, bx, bz] of [[-X, d + 0.05, X, d + 0.05], [X, d + 0.05, X, 0], [-X, 0, -X, d + 0.05]]) {
    const L = hypot(bx - ax, bz - az)
    g.at((ax + bx) / 2, h + 0.16, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), () => {
      g.box(0, 0, 0, L, 0.1, 0.16).box(0, 0.86, 0, L + 0.1, 0.12, 0.2, { bevel: level ? 0 : 0.015 })
      const k = level ? 1 : round(L / 1.5)
      for (let i = 0; i <= k; i++) g.box(-L / 2 + (i * L) / k, 0.1, 0, 0.16, 0.78, 0.16)
      for (let i = 0; i < k; i++) g.with(M.carved, 0xf0e7d8, () => g.box(-L / 2 + ((i + 0.5) * L) / k, 0.1, 0, L / k - 0.16, 0.76, 0.07))
    })
  }
}
function openShed(w, d) {
  // Lean-to on poles against a wall: firewood, hay, tools
  return (g, level) => {
    g.use(M.rubble, 0xefe2d2).box(0, -2, -d + 0.15, w, 4.6, 0.3, { skip: 'bottom' })
    F.pantiles(g, [-w / 2 - 0.2, 2.15, 0.25], [w / 2 + 0.2, 2.15, 0.25], [w / 2 + 0.2, 2.8, -d], [-w / 2 - 0.2, 2.8, -d], { level, top: true })
    if (level > 1) return
    F.eaves(g, -w / 2 - 0.2, w / 2 + 0.2, 2.75, -d + 0.1, d + 0.1, 0.62, level)
    g.use(M.timber, F.BEAM[0])
    for (let i = 0; i < 3; i++) F.beam(g, [(i - 1) * (w / 2 - 0.1), -1.5, -0.05], [(i - 1) * (w / 2 - 0.1), 2.1, -0.05], 0.13, 0.13)
    F.beam(g, [-w / 2 - 0.1, 2.08, -0.05], [w / 2 + 0.1, 2.08, -0.05], 0.12, 0.14)
    if (!level) for (let i = 0; i < 40; i++) {
      const k = i % 10, y = 0.08 + Math.floor(i / 10) * 0.14
      g.use(M.timber, F.BEAM[i % 4], 0.8 + g.rand() * 0.3).at(-w / 2 + 0.5 + k * 0.15, y, -d + 0.35, 0, () => g.cyl(0, 0, 0, 0.066, 0.8 + g.rand() * 0.15, { seg: 6 }), { pitch: PI / 2 })
    }
  }
}
/** Timber gallery along the upper floor of a range of cells. */
function gallery(w, y) {
  return (g, level) => F.balcony(g, level, 0, y, w - 0.6, 1.25, { rail: 'bars', roof: 2.3, struts: false, pots: true, cloth: 0xd9cfb6 }) && (level < 2 && Array.from({ length: 8 }, (_, i) => (g.use(M.timber, F.BEAM[1]), F.beam(g, [lerp(-w / 2 + 0.5, w / 2 - 0.5, i / 7), -2.4, 1.15], [lerp(-w / 2 + 0.5, w / 2 - 0.5, i / 7), y - 0.18, 1.15], 0.15, 0.15))))
}
function lowDome(g, level, x, y, z, r) {
  const seg = [28, 14, 8, 6][level], low = level > 1
  g.use(M.brick, 0xf3e0d2).lathe([[r + 0.12, 0], [r + 0.12, 0.45]], { x, y, z, seg })
  g.use(M.lead, 0xe9e4dc).lathe(low ? [[r + 0.2, 0.45], [r * 0.7, 0.45 + r * 0.5], [0, 0.45 + r * 0.72]] : Array.from({ length: 9 }, (_, i) => [(r + 0.2) * cos((i / 8) * PI * 0.5), 0.45 + r * 0.72 * sin((i / 8) * PI * 0.5)]), { x, y, z, seg, crease: 1 })
  if (level) return
  // Glass bull's-eyes that light the hot rooms
  for (const [n, e] of [[6, 0.55], [8, 0.95], [1, PI / 2]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + e
    g.use(M.window, 0xd8e6d8).ball(x + (r + 0.14) * cos(e) * sin(a), y + 0.47 + r * 0.72 * sin(e), z + (r + 0.14) * cos(e) * cos(a), 0.13, { seg: 8 })
  }
}

// ------------------------------------------------------------------ parish churches (entrance on the street, apse behind)

function drum(g, level, x, y, z, r, h) {
  const n = 8, seg = level > 1 ? 8 : 16
  g.at(x, y, z, PI / 8, () => {
    // Octagonal drum with a window in each face, tiled cap with scalloped eaves
    for (let i = 0; i < n; i++) g.at(0, 0, 0, (i * PI) / 4, () => {
      const L = 2 * r * Math.tan(PI / 8), o = { x: L / 2, y: 0.55, w: L * 0.42, h: h - 1.25, arch: 1, v: 0.5 }
      g.at(-L / 2, 0, r, () => {
        F.facade(g, level, L, 0, h, level > 1 ? [] : [o], { mat: M.brick, tint: 0xf6e4d8 }, { reveal: 0.25 })
        if (level < 2) F.windowFill(g, level, o, { kind: 'glass', brick: 0.12, frame: 'none', sill: false })
        else F.windowFill(g, 2, o, { kind: 'bare' })
        if (!level) for (const s of [0, L]) g.use(M.marble, 0xece2d1).cyl(s, 0.2, 0.02, 0.06, h - 0.5, { seg: 6, cap: false })
      })
      if (level < 2) g.at(-L / 2, 0, r, () => F.dentil(g, 0, L, h - 0.27, level))
    })
    const R = r / cos(PI / 8) + 0.28
    if (level) g.use(M.rooftile, F.TILE).lathe([[R, h - 0.02], [R * 0.72, h + r * 0.42], [R * 0.3, h + r * 0.7], [0, h + r * 0.78]], { seg: 8, start: PI / 8, crease: 1 })
    else for (let i = 0; i < n; i++) g.at(0, 0, 0, (i * PI) / 4, () => {
      const q = R * cos(PI / 8), k = R * sin(PI / 8), m = 0.62
      F.pantiles(g, [-k, h, q], [k, h, q], [k * m, h + r * 0.45, q * m], [-k * m, h + r * 0.45, q * m], { level, pitch: 0.26 })
      F.pantiles(g, [-k * m, h + r * 0.45, q * m], [k * m, h + r * 0.45, q * m], [0, h + r * 0.78, 0], [0, h + r * 0.78, 0], { level, pitch: 0.26, eave: false })
      F.ridge(g, [k, h + 0.05, q], [k * m, h + r * 0.45 + 0.07, q * m], level, 0.09)
      F.ridge(g, [k * m, h + r * 0.45 + 0.07, q * m], [0, h + r * 0.78 + 0.05, 0], level, 0.09)
    })
    if (level < 3) {
      const t = h + r * 0.78
      g.use(M.iron, 0x9a8a7a).box(0, t, 0, 0.06, 1.1, 0.06, { skip: 'bottom' })
      if (level < 2) g.box(0, t + 0.66, 0, 0.5, 0.06, 0.05)
    }
  })
}
function apse(g, level, x, z, r, h, brick) {
  const seg = [12, 6, 4, 3][level]
  // Three-sided or round apse at the back
  g.use(brick, 0xf6e6da).lathe([[r, -3], [r, h]], { x, z, seg, start: PI / 2, sweep: PI })
  g.use(M.rooftile, F.TILE).lathe([[r + 0.25, h - 0.05], [0, h + r * 0.62]], { x, z, seg, start: PI / 2, sweep: PI })
  if (level > 1) return
  g.at(x, 0, z - r, PI, () => F.windowFill(g, level, { x: 0, y: 2, w: 0.5, h: 1.3, arch: 1, v: 0.4 }, { kind: 'glass', brick: 0.14, frame: 'none', sill: false }))
}
/** Cross-in-square church with a dome on a drum. */
function church(W, D, k) {
  return (g, level, s) => {
    const nl = 3.2 * k, H = 4.6 * k, arm = 6.6 * k, c = W / 2.9, zc = -nl - (D - nl) / 2, skin = 'bands'
    const st = { ...s, frame: 'stone' }
    const mk = (b) => house({ name: 'c' + W + b.x + b.z + b.w, kind: 'part', blocks: [b], lean: 0, sag: 0 }).lods[level].build(g)
    // Narthex, body with low corner bays, raised arms of the cross
    mk({ x: 0, z: 0, w: W, d: nl, skin, roof: { kind: 'shed', pitch: 0.3 }, floors: [f(3.5 * k, 'g A g', { back: '', left: 'g', right: 'g' })] })
    mk({ x: 0, z: -nl + 0.02, w: W, d: D - nl, skin, cornice: 'dentil', roof: { kind: 'hip', pitch: 0.3 }, floors: [f(H, '', { back: '', left: 'g . g', right: 'g . g' })] })
    mk({ x: 0, z: -nl + 0.02, w: c, d: D - nl, skin: 'brick', cornice: 'dentil', roof: { kind: 'gz', pitch: 0.5 }, floors: [f(arm, 'o', { front: '', back: '', left: '', right: '' })] })
    g.at(-W / 2 - 0.03, 0, zc, -PI / 2, () => mk({ x: 0, z: 0, w: c, d: W + 0.06, skin: 'brick', cornice: 'dentil', roof: { kind: 'gz', pitch: 0.5 }, floors: [f(arm, 'g g', { back: 'g g', left: '', right: '' })] }))
    drum(g, level, 0, arm + 0.2, zc, c * 0.5, 2.7 * k)
    apse(g, level, 0, -D, c * 0.52, arm * 0.8, M.bands)
    for (const q of [-1, 1]) apse(g, level, q * (W / 2 - c * 0.36), -D, c * 0.3, H * 0.8, M.bands)
  }
}
/** Single nave with a wooden roof, or barrel vault under tiles, and a little bell-less gable. */
function chapel(W, D) {
  return (g, level, s) => {
    house({ name: 'chapel' + W, kind: 'part', lean: 0, sag: 0.05, blocks: [{ x: 0, z: 0, w: W, d: D, skin: 'limestone', cornice: 'dentil', roof: { kind: 'gz', pitch: 0.5 }, floors: [f(5, 'g A g', { back: '', left: 'g g g', right: 'g . g' })] }] }).lods[level].build(g)
    apse(g, level, 0, -D, W * 0.27, 3.9, M.rubble)
    if (level < 3) g.use(M.iron, 0x9a8a7a).box(0, 5 + W * 0.25, 0.1, 0.06, 1, 0.06).box(0, 5.6 + W * 0.25, 0.1, 0.44, 0.06, 0.05)
  }
}
