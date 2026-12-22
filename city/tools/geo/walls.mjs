// City walls c. AD 1000. Land walls: line traced from the surviving fabric in OpenStreetMap (ODbL), every tower found
// there is kept, gaps are filled at the usual spacing. Sea walls: surviving stretches from OpenStreetMap, the rest read
// from C. Stolpe's 1:10,000 survey of 1855-63 (public domain), warped to 50 control points. Gate names after
// van Millingen 1899, Janin 1964, Mueller-Wiener 1977 and Asutay-Effenberger 2007.
import { at, azOf, length, nearest, offset, simplify, spline, yawOf, dist, r1, r2, roundPts } from './lib.mjs';

// ---- Theodosian walls, south (Marmara) to north (later Tekfur Saray) ----
const INNER = [[-5036, 2202], [-5033, 2169], [-5031, 2124], [-4990, 2005], [-4947, 1959], [-4889, 1890], [-4853, 1847], [-4834, 1822], [-4821, 1755], [-4837, 1691], [-4852, 1641], [-4872, 1593], [-4898, 1538], [-4910, 1467], [-4928, 1341], [-4938, 1274], [-4949, 1212], [-4972, 1103], [-4986, 1044], [-5000, 985], [-5001, 950], [-4997, 902], [-4994, 850], [-4983, 807], [-4960, 695], [-4939, 600], [-4926, 524], [-4910, 413], [-4900, 342], [-4893, 294], [-4891, 255], [-4881, 211], [-4868, 148], [-4859, 95], [-4854, 58],
  // the Sigma, the S-shaped re-entrant north of the Third Military Gate
  [-4832, 38], [-4821, 4], [-4820, -44], [-4833, -78],
  [-4834, -206], [-4829, -276], [-4841, -365], [-4868, -470], [-4880, -527], [-4873, -600], [-4870, -631], [-4850, -772], [-4831, -835], [-4804, -908], [-4779, -980], [-4746, -1042], [-4675, -1182], [-4642, -1251], [-4616, -1302], [-4586, -1357], [-4547, -1408], [-4515, -1452], [-4432, -1551], [-4379, -1610], [-4347, -1653], [-4280, -1735], [-4223, -1803], [-4146, -1908], [-4040, -2047], [-3990, -2093], [-3920, -2177], [-3866, -2235], [-3830, -2284], [-3794, -2326], [-3764, -2387], [-3735, -2445], [-3715, -2490], [-3686, -2531], [-3530, -2637], [-3390, -2729], [-3362, -2748]];
// Blachernae. Manuel I's outer wall (1143-80) did not exist yet: north of the Theodosian end the line is the older wall
// behind it, down to the surviving wall of Heraclius (627) and the outer bastion of Leo V (813).
const BLACH = [[-3362, -2748], [-3338, -2800], [-3331, -2884], [-3303, -2990], [-3288, -3100], [-3292, -3200], [-3312, -3275], [-3302, -3321], [-3268, -3362], [-3244, -3390], [-3221, -3461], [-3183, -3472], [-3151, -3471]];
const LEO = [[-3255, -3386], [-3278, -3395], [-3262, -3429], [-3247, -3468], [-3240, -3486], [-3193, -3480]];

// [name, x, z, kind]
const LAND_GATES = [
  ['Gate of Christ (first postern)', -4990, 2005, 'postern'], ['Golden Gate', -4836, 1727, 'triumphal'], ['Small Golden Gate (Yedikule)', -4858, 1626, 'main'],
  ['Gate of Xylokerkos (Second Military Gate)', -5001, 967, 'main'], ['Gate of Pege (Selymbria Gate)', -4892, 275, 'main'], ['Third Military Gate', -4854, 58, 'military'],
  ['Gate of Rhegion (Rhousion)', -4872, -614, 'main'], ['Fourth Military Gate', -4746, -1042, 'military'], ['Gate of St Romanus', -4518, -1449, 'main'],
  ['Fifth Military Gate (Pempton)', -4016, -2069, 'military'], ['Gate of Charisius (Adrianople Gate)', -3728, -2462, 'main'], ['Kerkoporta', -3376, -2738, 'postern'],
];
const BLACH_GATES = [['Gate of Kaligaria (older line)', -3288, -3110, 'postern'], ['Gyrolimne Gate', -3307, -3300, 'postern'], ['Gate of Blachernae', -3233, -3424, 'main']];

// OpenStreetMap towers of the inner wall: x, z, 's' square / 'p' polygonal.
const OSM_TOWERS = [[-5038, 2182, 'p'], [-5031, 2124, 'p'], [-4990, 2005, 'p'], [-4947, 1959, 's'], [-4910, 1916, 'p'], [-4851, 1644, 'p'], [-4898, 1538, 'p'], [-4910, 1467, 's'], [-4919, 1403, 'p'], [-4929, 1337, 's'], [-4939, 1272, 'p'], [-4948, 1216, 's'], [-4959, 1156, 's'], [-4972, 1098, 's'], [-4988, 1040, 's'], [-4997, 906, 's'], [-4994, 854, 's'], [-4982, 802, 's'], [-4971, 746, 's'], [-4959, 693, 's'], [-4948, 641, 's'], [-4937, 590, 's'], [-4926, 528, 's'], [-4908, 406, 's'], [-4900, 345, 's'], [-4879, 208, 's'], [-4867, 141, 's'], [-4835, -80, 's'], [-4833, -214, 's'], [-4829, -276, 's'], [-4869, -473, 's'], [-4849, -775, 'p'], [-4831, -834, 's'], [-4804, -907, 's'], [-4777, -982, 'p'], [-4745, -1042, 's'], [-4678, -1186, 's'], [-4644, -1246, 's'], [-4616, -1302, 's'], [-4588, -1361, 'p'], [-4547, -1408, 's'], [-4433, -1555, 's'], [-4347, -1653, 's'], [-4146, -1908, 's'], [-3814, -2306, 's'], [-3764, -2388, 'p'], [-3693, -2530, 'p'], [-3643, -2571, 's'], [-3588, -2607, 's'], [-3534, -2643, 's'], [-3480, -2680, 's'], [-3429, -2713, 's']];

// ---- Sea walls: Marmara from the Marble Tower round to the tower of Eugenius, always with the sea on the right ----
export const M1 = [[-5030, 2200], [-5002, 2206], [-4968, 2208], [-4905, 2206], [-4845, 2186], [-4775, 2130], [-4705, 2062], [-4645, 2008], [-4601, 1971], [-4590, 1942], [-4566, 1908], [-4562, 1884], [-4531, 1857], [-4484, 1830], [-4450, 1813], [-4437, 1784], [-4404, 1754], [-4383, 1733], [-4366, 1684], [-4313, 1601], [-4282, 1572], [-4250, 1529], [-4164, 1485], [-4118, 1452], [-4094, 1405], [-4047, 1310], [-4018, 1224], [-3999, 1150], [-4000, 1088], [-3985, 1055], [-3925, 1010], [-3850, 955], [-3770, 902], [-3700, 852], [-3640, 814], [-3590, 800], [-3535, 797], [-3505, 772], [-3482, 735], [-3427, 684], [-3395, 676], [-3300, 667], [-3200, 645], [-3100, 622], [-3020, 598], [-2975, 587]];
export const M2 = [[-2975, 587], [-2930, 604], [-2870, 616], [-2765, 628], [-2680, 633], [-2596, 632], [-2574, 590], [-2560, 525], [-2530, 480], [-2480, 435], [-2440, 398], [-2408, 362]];
export const M3 = [[-2262, 385], [-2225, 402], [-2160, 395], [-2080, 393], [-1994, 406], [-1888, 435], [-1770, 482], [-1653, 523], [-1594, 553], [-1548, 572], [-1530, 530], [-1510, 474], [-1440, 448], [-1340, 446], [-1250, 460], [-1217, 495], [-1206, 555], [-1180, 592], [-1075, 618], [-985, 643], [-910, 660], [-872, 668]];
export const M4 = [[-759, 702], [-732, 711], [-690, 716], [-600, 720], [-510, 714], [-470, 708], [-395, 688], [-361, 672], [-300, 680], [-258, 687], [-190, 688], [-110, 686], [-27, 676], [24, 652], [48, 630], [95, 585], [147, 546], [170, 510], [190, 492], [225, 445], [265, 390], [320, 355], [370, 322], [425, 283], [461, 243], [499, 153], [519, 80], [536, 0], [558, -55], [577, -95], [603, -145], [620, -205], [626, -300], [632, -363], [637, -428], [625, -478], [606, -520], [597, -560], [600, -610], [600, -645], [588, -672], [578, -698], [573, -760], [563, -830], [533, -888], [480, -930], [410, -948], [330, -935], [240, -905], [162, -880], [100, -864]];
// Golden Horn, from the tower of Eugenius westwards to Blachernae.
export const G1 = [[100, -864], [40, -848], [-40, -838], [-130, -836], [-215, -845], [-262, -850], [-277, -825], [-290, -782], [-335, -757], [-388, -766], [-424, -802], [-440, -842], [-470, -868], [-520, -890], [-610, -945], [-690, -990], [-780, -1030], [-900, -1080], [-1000, -1118], [-1090, -1152], [-1200, -1222], [-1330, -1288], [-1440, -1372], [-1540, -1468], [-1620, -1598], [-1700, -1750], [-1745, -1850], [-1800, -1962], [-1905, -2090], [-1985, -2172], [-2060, -2190], [-2140, -2197], [-2230, -2210], [-2330, -2272], [-2385, -2345], [-2470, -2385], [-2580, -2445], [-2680, -2552], [-2760, -2655], [-2810, -2765], [-2835, -2900], [-2845, -2990], [-2862, -3100], [-2895, -3200], [-2940, -3310], [-3000, -3395], [-3070, -3445], [-3151, -3471]];

const SEA_GATES = [
  ['Gate of St John Studios', -4250, 1529], ['Gate of Psamathia', -3994, 1078], ['Gate of St Aemilianus', -2984, 589], ['Belisarius Gate (Harbour of Eleutherios)', -2222, 402],
  ['Gate of Kontoskalion', -1340, 446], ['Iron Gate of the Harbour of Sophia', -752, 705], ['Gate of the Lion (Porta Leonis)', -470, 708], ['Gate of the Boukoleon', -318, 677],
  ['Gate of the Stables (Ahirkapi)', 180, 501], ['Gate of Michael Protovestiarios', 400, 301], ['Gate of the Hodegetria', 507, 125], ['Gate of St Lazarus', 545, -22], ['Gate of the Mangana', 623, -250], ['Gate of St Barbara', 548, -860],
  ['Gate of Eugenius', 20, -845], ['Gate of the Neorion (Horaia)', -436, -832], ['Gate of the Perama', -690, -990], ['Gate of St John de Cornibus', -900, -1080], ['Gate of the Drungarios', -1090, -1152], ['Gate of the Plateia', -1540, -1468],
  ['Gate eis Pegas', -1798, -1958], ['Gate of St Theodosia (Dexiokrates)', -1985, -2172], ['Gate of the Petrion', -2230, -2210], ['Phanarion Gate', -2385, -2345], ['Basilike Gate', -2842, -2962], ['Kynegos Gate', -2872, -3130], ['Koiliomene Gate (Blachernae)', -2965, -3345], ['Xyloporta', -3118, -3460],
];

// Wall of Constantine I (328). Course approximate: only the old Golden Gate (Isa Kapi) is fixed on the ground.
const CONSTANTINE = [[-3560, 790], [-3605, 690], [-3640, 560], [-3655, 420], [-3605, 240], [-3525, 30], [-3435, -220], [-3345, -480], [-3262, -700], [-3140, -900], [-3010, -1130], [-2880, -1330], [-2740, -1500], [-2560, -1650], [-2430, -1780], [-2345, -1950], [-2250, -2060], [-2150, -2180]];
const GALATA = [[-960, -1760], [-930, -1850], [-840, -1880], [-700, -1850], [-560, -1800], [-430, -1760], [-330, -1690], [-262, -1580], [-287, -1520], [-420, -1530], [-580, -1540], [-700, -1552], [-800, -1590], [-885, -1660], [-960, -1760]];

/** yaw so that model-local +Z (the front) looks along `out`. */
const frontYaw = out => r2(yawOf(azOf([-out[0], -out[1]])));
/** Towers and gates sit exactly on the line; `sideSign` +1 = outside is on the right of travel. */
function place(line, x, z, sign) { const n = nearest(line, x, z); return { x: r1(n.p[0]), z: r1(n.p[1]), yaw: frontYaw([-n.dir[1] * sign, n.dir[0] * sign]), s: n.s }; }
const gate = (line, sign) => ([name, x, z, kind = 'gate']) => { const p = place(line, x, z, sign); return { name, x: p.x, z: p.z, yaw: p.yaw, kind, s: p.s }; };
const strip = ({ s, ...o }) => o;

function seaTowers(line, gates, step, shapes) {
  const L = length(line), n = Math.round(L / step), o = [];
  for (let k = 0; k <= n; k++) { const s = Math.min(L - .5, Math.max(.5, L * k / n)); if (gates.some(g => Math.abs(g.s - s) < 11)) continue; const a = at(line, s), p = place(line, a.p[0], a.p[1], 1); o.push({ x: p.x, z: p.z, yaw: p.yaw, kind: shapes[k % shapes.length] }); }
  return o;
}

export function buildWalls() {
  // Rounded to 0.1 m first, so that everything placed on the lines lies on the published ones.
  const inner = roundPts(simplify(spline(INNER, 14), .35));
  const outer = roundPts(simplify(offset(inner, -19, 12, 26), .35)), moat = roundPts(simplify(offset(inner, -48.5, 16, 45), .35));
  const gates = LAND_GATES.map(gate(inner, -1));
  // Inner towers: keep the mapped ones, fill the gaps at about 55 m, stay clear of the gates.
  const known = OSM_TOWERS.map(([x, z, k]) => ({ s: nearest(inner, x, z).s, k })).sort((a, b) => a.s - b.s), L = length(inner);
  const golden = gates.find(g => g.name === 'Golden Gate').s, S = [];
  const anchors = [{ s: 4, k: 'p' }, ...known.filter(t => t.s > 24), { s: L - 4, k: 's' }];
  anchors.forEach((t, i) => { if (i) { const p = anchors[i - 1], n = Math.round((t.s - p.s) / 55); for (let j = 1; j < n; j++) S.push({ s: p.s + (t.s - p.s) * j / n }); } S.push(t); });
  let since = 0;
  const towers = S.sort((a, b) => a.s - b.s).filter(t => Math.abs(t.s - golden) > 34).map(t => {
    const g = gates.find(g => Math.abs(g.s - t.s) < 12); if (g) t.s = g.s + (t.s < g.s ? -13 : 13);
    const k = t.k ?? (since >= 4 ? 'p' : 's'); since = k === 'p' ? 0 : since + 1; return { s: t.s, k };
  });
  let poly = 0;
  const innerTowers = towers.map(t => { const a = at(inner, t.s), p = place(inner, a.p[0], a.p[1], -1); return { x: p.x, z: p.z, yaw: p.yaw, kind: t.k === 's' ? 'square' : poly++ % 3 === 2 ? 'hexagonal' : 'octagonal', wall: 'inner' }; });
  // Outer towers stand between the inner ones, square and U-shaped by turns.
  const outerTowers = [];
  for (let i = 1; i < towers.length; i++) { if (towers[i].s - towers[i - 1].s < 36) continue; const a = at(inner, (towers[i].s + towers[i - 1].s) / 2), g = gates.some(g => Math.abs(g.s - (towers[i].s + towers[i - 1].s) / 2) < 12); if (g) continue; const p = place(outer, a.p[0], a.p[1], -1); outerTowers.push({ x: p.x, z: p.z, yaw: p.yaw, kind: i % 2 ? 'square' : 'round', wall: 'outer' }); }
  const blach = roundPts(simplify(spline(BLACH, 12), .3)), bGates = BLACH_GATES.map(gate(blach, -1));
  const bT = seaTowers([...blach].reverse(), bGates.map(g => ({ s: length(blach) - g.s })), 42, ['square', 'square', 'octagonal']).reverse().map(t => ({ ...t, wall: 'blachernae' }));
  const sea = {}, all = [];
  for (const [id, line, step] of [['marmaraWest', M1, 48], ['theodosianMole', M2, 60], ['marmaraCentre', M3, 48], ['marmaraEast', M4, 47], ['goldenHorn', G1, 52]]) {
    const l = roundPts(simplify(spline(line, 12), .4)), gs = SEA_GATES.filter(([, x, z]) => nearest(l, x, z).d < 14).map(gate(l, 1)).filter(g => !all.some(a => a.name === g.name)); all.push(...gs);
    sea[id] = { line: l, towers: seaTowers(l, gs, step, ['square', 'square', 'square', 'polygonal']), gates: gs.map(strip) };
  }
  if (all.length !== SEA_GATES.length) throw new Error('sea gates lost: ' + SEA_GATES.filter(g => !all.some(a => a.name === g[0])).map(g => g[0]));
  return {
    land: { inner, outer, moat, towers: innerTowers, outerTowers, gates: gates.map(strip), blachernae: { line: blach, leo: LEO, towers: bT, gates: bGates.map(strip) } },
    sea, constantinian: roundPts(simplify(spline(CONSTANTINE, 20), .5)), galata: GALATA,
  };
}
