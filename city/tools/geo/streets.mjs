// Street network c. AD 1000. The Mese, its two branches and the gate roads follow the literature (Mango 1985, Berger 2000,
// Mueller-Wiener 1977); the smaller streets are routed over the ancient terrain between attested gates, churches,
// harbours and forums, so their exact course is conjecture. Block-level lanes are generated elsewhere.
import { add, at, bbox, dist, grow, inside, length, nearest, noise, r1, segX, simplify, spline } from './lib.mjs';

/** Hand-drawn thoroughfares: [name, kind, width, porticoed, points]. Breaks fall on the edges of the forums. */
export const MAIN = [
  ['Mese (Milion to Forum of Constantine)', 'mese', 25, true, [[-182, 50], [-330, 27], [-480, 13], [-600, 4], [-669, 0]]],
  ['Mese (Forum of Constantine to Forum of Theodosius)', 'mese', 25, true, [[-801, -4], [-960, -20], [-1085, -44], [-1220, -82], [-1331, -106]]],
  ['Mese (Forum of Theodosius to Philadelphion)', 'mese', 25, true, [[-1497, -101], [-1640, -112], [-1780, -136], [-1874, -152]]],
  ['Mese, south branch (Philadelphion to Forum Bovis)', 'mese', 25, true, [[-1937, -156], [-2040, -118], [-2130, -92], [-2260, -56], [-2372, -4]]],
  ['Mese, south branch (Forum Bovis to Forum of Arcadius)', 'mese', 25, true, [[-2476, 16], [-2600, 18], [-2740, 32], [-2890, 54], [-3062, 82]]],
  ['Mese, south branch (Forum of Arcadius to the Old Golden Gate)', 'mese', 25, true, [[-3153, 99], [-3290, 165], [-3420, 245], [-3560, 338], [-3655, 420]]],
  ['Mese, south branch (Exokionion and Sigma to the Golden Gate)', 'mese', 22, true, [[-3655, 420], [-3765, 492], [-3885, 575], [-3995, 690], [-4105, 835], [-4212, 1010], [-4325, 1195], [-4452, 1385], [-4600, 1550], [-4730, 1668], [-4798, 1715], [-4836, 1727]]],
  ['Mese, north branch (Philadelphion to the Holy Apostles)', 'mese', 22, true, [[-1917, -196], [-1965, -300], [-2045, -440], [-2135, -590], [-2215, -694], [-2330, -782], [-2440, -905], [-2560, -1045], [-2672, -1172]]],
  ['Mese, north branch (Holy Apostles to the Gate of Charisius)', 'mese', 22, true, [[-2672, -1172], [-2800, -1332], [-2950, -1500], [-3100, -1645], [-3250, -1812], [-3400, -1995], [-3550, -2198], [-3650, -2352], [-3728, -2462]]],
  ['Makros Embolos', 'major', 16, true, [[-1085, -44], [-1052, -180], [-1022, -340], [-1000, -520], [-982, -700], [-968, -860], [-936, -990], [-900, -1080]]],
  ['Portico of Maurianos, southern part', 'major', 14, true, [[-1085, -44], [-1078, 90], [-1050, 220], [-975, 350], [-915, 430]]],
];
const G = name => ({ gate: name });
/** Routed streets: [name, kind, width, stops]. A stop is a point or a gate. */
export const ROUTES = [
  ['Road to the Gate of St Romanus', 'major', 11, [[-2476, 16], [-2900, -290], [-3480, -720], [-4050, -1120], G('Gate of St Romanus')]],
  ['Road to the Gate of Pege', 'major', 10, [[-3655, 420], [-4060, 372], [-4520, 300], G('Gate of Pege (Selymbria Gate)')]],
  ['Road to the Gate of Rhegion', 'major', 10, [[-3153, 99], [-3560, 10], [-3960, -330], [-4420, -500], G('Gate of Rhegion (Rhousion)')]],
  ['Road to the Gate of Xylokerkos', 'major', 9, [[-4105, 835], [-4520, 860], G('Gate of Xylokerkos (Second Military Gate)')]],
  ['Coast road (St Aemilianus to Studios)', 'major', 9, [[-2476, 16], [-2790, 330], G('Gate of St Aemilianus'), [-3500, 640], G('Gate of Psamathia'), [-4150, 1400], [-4452, 1385]]],
  ['Shore road of the Golden Horn', 'major', 9, [G('Gate of the Neorion (Horaia)'), G('Gate of the Perama'), G('Gate of St John de Cornibus'), G('Gate of the Drungarios'), [-1310, -1240], G('Gate of the Plateia'), [-1660, -1590], G('Gate eis Pegas'), G('Gate of St Theodosia (Dexiokrates)'), G('Gate of the Petrion'), G('Phanarion Gate'), [-2700, -2480], G('Basilike Gate'), G('Kynegos Gate'), G('Koiliomene Gate (Blachernae)')]],
  ['Street of the Strategion', 'major', 10, [[-182, 50], [-282, -90], [-300, -300], [-330, -560], G('Gate of the Neorion (Horaia)')]],
  ['Street of the Acropolis', 'major', 9, [[-124, 16], [-117, -20], [-106, -70], [-104, -120], [80, -270], [220, -420], [330, -560], [440, -730], G('Gate of St Barbara')]],
  ['Street of the Hodegetria', 'major', 8, [[-98, -103], [-33, -88], [-11, -75.5], [28, -44], [58, -23.5], [87, -9], [210, 0], [390, 40], G('Gate of the Hodegetria')]],
  ['Road from the Philadelphion to the Plateia', 'major', 10, [[-2045, -440], [-1960, -740], [-1850, -1020], [-1700, -1260], G('Gate of the Plateia')]],
  ['Road from the Forum of Theodosius to the Drungarios Gate', 'major', 9, [[-1414, -209], [-1500, -420], [-1540, -650], [-1400, -980], G('Gate of the Drungarios')]],
  ['Street of the Kontoskalion', 'major', 9, [[-1220, -82], [-1260, 120], G('Gate of Kontoskalion')]],
  ['Street of the Amastrianon', 'major', 9, [[-2130, -92], [-2190, 130], G('Belisarius Gate (Harbour of Eleutherios)')]],
  ['Road of Blachernae', 'major', 10, [[-3400, -1995], [-3395, -2330], [-3330, -2580], [-3240, -2900], [-3190, -3140], [-3210, -3400], G('Gate of Blachernae')]],
  ['Road from the Holy Apostles to the Petrion', 'major', 9, [[-2672, -1172], [-2690, -1420], [-2660, -1740], [-2640, -2060], [-2500, -2260], G('Phanarion Gate')]],
  ['Street west of the Hippodrome', 'major', 9, [[-480, 13], [-520, 180], [-590, 350], [-684, 520], [-706, 640], [-732, 684], G('Iron Gate of the Harbour of Sophia')]],
  ['Street of the Exokionion', 'major', 8, [[-3655, 420], [-3530, 150], [-3560, 10], [-3440, -260], [-3290, -560], [-3140, -940], [-2950, -1200], [-2800, -1332]]],
  // --- smaller streets ---
  ['Street along the land walls, south', 'minor', 6, [[-4798, 1715], [-4900, 1330], G('Gate of Xylokerkos (Second Military Gate)'), [-4900, 600], G('Gate of Pege (Selymbria Gate)'), [-4788, 0], [-4800, -300], G('Gate of Rhegion (Rhousion)')]],
  ['Street along the land walls, north', 'minor', 6, [G('Gate of Rhegion (Rhousion)'), [-4700, -1040], G('Gate of St Romanus'), [-4190, -1790], G('Fifth Military Gate (Pempton)'), G('Gate of Charisius (Adrianople Gate)'), [-3360, -2690]]],
  ['Lycus valley street', 'minor', 6, [[-2476, 16], [-2530, -190], [-2620, -370], [-2850, -590], [-3010, -655], [-3300, -930], [-3650, -1330], [-3900, -1760], G('Fifth Military Gate (Pempton)')]],
  ['Street of Lips', 'minor', 6, [[-2990, -690], [-2870, -930], [-2672, -1172]]],
  ['Street of Marcian', 'minor', 6, [[-2424, -46], [-2440, -330], [-2480, -600], [-2470, -790], [-2440, -905]]],
  ['Street of the Constantinianai', 'minor', 6, [[-2440, -905], [-2300, -1080], [-2230, -1330], [-2120, -1640], [-1900, -1850], G('Gate eis Pegas')]],
  ['Street of St Isaiah', 'minor', 5, [[-1850, -1020], [-1960, -1330], [-2140, -1590], [-2080, -1880], G('Gate of St Theodosia (Dexiokrates)')]],
  ['Street of Aspar', 'minor', 6, [[-2660, -1740], [-2380, -1790], [-2220, -2040], G('Gate of the Petrion')]],
  ['Street of the Pammakaristos hill', 'minor', 6, [[-3400, -1995], [-3080, -2210], [-2790, -2230], [-2560, -2360], G('Phanarion Gate')]],
  ['Street of St John in Petra', 'minor', 5, [[-3080, -2210], [-3110, -2520], [-2990, -2760], G('Basilike Gate')]],
  ['Street of the Kynegion', 'minor', 5, [[-3240, -2900], [-3040, -3050], G('Kynegos Gate')]],
  ['Street of the Blachernae church', 'minor', 6, [[-3210, -3400], [-3080, -3365], G('Koiliomene Gate (Blachernae)')]],
  ['Street of Chora', 'minor', 5, [[-3330, -2580], [-3520, -2520], G('Gate of Charisius (Adrianople Gate)')]],
  ['Street of the Deuteron', 'minor', 6, [[-3250, -1812], [-3560, -1600], [-3900, -1360], [-4050, -1120]]],
  ['Street of St Anna', 'minor', 5, [[-4050, -1120], [-4200, -880], [-4420, -500], [-4500, -200], [-4520, 300]]],
  ['Street of Mokios', 'minor', 6, [[-3560, 10], [-3720, 60], [-4000, 80], [-4500, -200]]],
  ['Street of Dalmatos', 'minor', 5, [[-4520, 300], [-4470, 560], [-4520, 860], [-4600, 1180], [-4600, 1550]]],
  ['Street of St Andrew', 'minor', 5, [[-4060, 372], [-4200, 520], [-4345, 700], [-4212, 1010]]],
  ['Street of Gastria', 'minor', 5, [[-3765, 492], [-3740, 680], [-3820, 850], G('Gate of Psamathia')]],
  ['Street of Karpos and Papylos', 'minor', 5, [[-4105, 835], [-4080, 990], G('Gate of Psamathia')]],
  ['Street of Studios', 'minor', 6, [[-4325, 1195], [-4270, 1400], G('Gate of St John Studios')]],
  ['Street of St Diomedes', 'minor', 5, [[-4600, 1550], [-4610, 1760], [-4760, 1930], G('Gate of Christ (first postern)')]],
  ['Street of the Rhabdos', 'minor', 5, [[-3108, 134], [-3090, 340], G('Gate of St Aemilianus')]],
  ['Street of the Xerolophos', 'minor', 5, [[-3420, 245], [-3370, 470], [-3290, 642]]],
  ['Street of the Heptaskalon', 'minor', 6, [G('Belisarius Gate (Harbour of Eleutherios)'), [-1960, 360], [-1700, 420], G('Gate of Kontoskalion'), [-1130, 500], [-1010, 390], [-915, 430]]],
  ['Street of St Akakios', 'minor', 5, [[-1850, -150], [-1820, 100], [-1840, 380]]],
  ['Street of the Artopoleia', 'minor', 6, [[-1400, -66], [-1470, 120], [-1560, 440]]],
  ['Street of the Forty Martyrs', 'minor', 5, [[-1050, 220], [-1260, 190], [-1450, 150], [-1830, 110], [-2190, 130], [-2424, 60]]],
  ['Street of the Capitol', 'minor', 6, [[-1905, -200], [-1720, -330], [-1500, -420]]],
  ['Street of the Kyriotissa', 'minor', 5, [[-1720, -330], [-1750, -570], [-1600, -640], [-1540, -650]]],
  ['Street of Vefa', 'minor', 5, [[-1540, -650], [-1720, -790], [-1850, -1020]]],
  ['Street of St Laurence', 'minor', 5, [[-1700, -1260], [-1790, -1480], G('Gate eis Pegas')]],
  ['Street of the Third Hill', 'minor', 5, [[-1540, -650], [-1250, -720], [-976, -760]]],
  ['Street of the Porticoes of Domninos', 'minor', 6, [[-1022, -340], [-830, -330], [-560, -350], [-300, -300]]],
  ['Street of St Anastasia', 'minor', 6, [[-735, -70], [-770, -330], [-800, -560], [-720, -760], G('Gate of the Perama')]],
  ['Street of Eugenius', 'minor', 6, [[-330, -560], [-130, -640], G('Gate of Eugenius')]],
  ['Street of the Prosphorion', 'minor', 5, [G('Gate of the Neorion (Horaia)'), [-230, -700], [-130, -640], [90, -700], [330, -560]]],
  ['Street of the Chalkoprateia', 'minor', 6, [[-282, -90], [-200, -210], [-104, -120]]],
  ['Street of the Basilike', 'minor', 5, [[-330, 27], [-330, -100], [-420, -340]]],
  ['Street of the Mangana', 'minor', 6, [[80, -270], [330, -230], [480, -190], G('Gate of the Mangana')]],
  ['Street of the eastern shore', 'minor', 5, [G('Gate of the Mangana'), G('Gate of St Lazarus'), G('Gate of the Hodegetria'), G('Gate of Michael Protovestiarios'), G('Gate of the Stables (Ahirkapi)')]],
  ['Street of the Stables', 'minor', 6, [[210, 0], [190, 210], [190, 380], G('Gate of the Stables (Ahirkapi)')]],
  ['Street of the Forum Senate', 'minor', 5, [[-735, 66], [-790, 220], [-800, 380]]],
  ['Street of Philoxenos', 'minor', 5, [[-600, 4], [-590, 180], [-760, 300], [-975, 350]]],
  ['Street of Sergius and Bacchus', 'minor', 5, [[-590, 560], [-560, 660], G('Gate of the Lion (Porta Leonis)')]],
];
export const OUTSIDE = [
  ['Via Egnatia', 'major', 9, [G('Golden Gate'), [-5100, 1800], [-5400, 1990], [-5900, 2360], [-6150, 2560]]],
  ['Road to Pege', 'major', 8, [G('Gate of Pege (Selymbria Gate)'), [-5150, 270], [-5380, 250], [-6000, 380], [-6150, 420]]],
  ['Road to Rhegion', 'minor', 7, [G('Gate of Rhegion (Rhousion)'), [-5200, -640], [-6150, -700]]],
  ['Road from the Gate of St Romanus', 'major', 8, [G('Gate of St Romanus'), [-4780, -1620], [-5400, -1950], [-6150, -2350]]],
  ['Road to Adrianople', 'major', 9, [G('Gate of Charisius (Adrianople Gate)'), [-3900, -2580], [-4400, -2900], [-5200, -3200], [-6150, -3500]]],
  ['Road to the Kosmidion', 'major', 8, [G('Gate of Blachernae'), [-3400, -3560], [-3640, -3900], [-3960, -4230], [-4100, -4500]]],
  ['Shore street of Sykai', 'minor', 6, [[-900, -1680], [-640, -1590], [-330, -1560], [-140, -1680], [10, -1880]]],
  ['Hill street of Sykai', 'minor', 5, [[-500, -1560], [-480, -1850], [-420, -2300], [-300, -2900]]],
];

export function buildStreets({ gates, walls, blocked, squares, city, ground, coast }) {
  const C = 10, X0 = -6300, Z0 = -4700, NX = 710, NZ = 720, idx = (i, j) => j * NX + i, n = NX * NZ;
  const wall = new Uint8Array(n), near = new Uint8Array(n), on = new Uint8Array(n), hard = new Uint8Array(n), H = new Float32Array(n);
  const xy = k => [X0 + (k % NX) * C, Z0 + ((k / NX) | 0) * C], cell = ([x, z]) => idx(Math.round((x - X0) / C), Math.round((z - Z0) / C));
  const land = new Uint8Array(n), within = new Uint8Array(n);
  for (let j = 0; j < NZ; j++) { const z = Z0 + j * C; for (const [m, r] of [...coast.map(r => [land, r]), [within, city]]) { const xs = []; for (let a = 0, b = r.length - 1; a < r.length; b = a++) if ((r[a][1] > z) !== (r[b][1] > z)) xs.push(r[b][0] + (r[a][0] - r[b][0]) * (z - r[b][1]) / (r[a][1] - r[b][1])); xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - X0) / C)); i <= Math.min(NX - 1, (xs[k + 1] - X0) / C); i++) m[idx(i, j)] = 1; } }
  for (let k = 0; k < n; k++) { const [x, z] = xy(k); H[k] = ground(x, z); if (!land[k]) hard[k] = 1; }
  for (const poly of blocked) { const g = grow(poly, 7), [a, b, c, d] = bbox(g); for (let x = Math.ceil((a - X0) / C); x <= (c - X0) / C; x++) for (let z = Math.ceil((b - Z0) / C); z <= (d - Z0) / C; z++) if (x >= 0 && z >= 0 && x < NX && z < NZ && inside(g, X0 + x * C, Z0 + z * C)) hard[idx(x, z)] = 1; }
  for (const l of walls) { const L = length(l); for (let s = 0; s < L; s += 4) { const { p, dir } = at(l, s); if (gates.some(g => dist([g.x, g.z], p) < 11)) continue; for (const o of [-11, -5, 0, 5, 11]) { const k = cell(add(p, [-dir[1], dir[0]], o)); if (k >= 0 && k < n) wall[k] = 1; } } }
  const streets = [], mark = s => { const w = s.width / 2; for (let d = 0, L = length(s.points); d <= L; d += 6) { const { p, dir } = at(s.points, d); for (let o = -46; o <= 46; o += 6) { const q = add(p, [-dir[1], dir[0]], o), i = Math.round((q[0] - X0) / C), j = Math.round((q[1] - Z0) / C); if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; if (Math.abs(o) <= Math.max(5, w - 3)) on[idx(i, j)] = 1; else near[idx(i, j)] = 1; } } };
  const push = (name, kind, width, porticoed, points) => { const s = { name, width, kind, porticoed, points }; streets.push(s); mark(s); return s; };
  for (const [name, kind, w, p, pts] of MAIN) push(name, kind, w, p, spline(pts, 14));

  const NB = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if ((a || b) && !(Math.abs(a) === 2 && Math.abs(b) === 2) && !(a === 0 && Math.abs(b) === 2) && !(b === 0 && Math.abs(a) === 2)) NB.push([a, b, Math.hypot(a, b) * C]);
  const dist0 = new Float64Array(n), from = new Int32Array(n), heap = [], hk = [];
  const up = (k, f) => { let i = heap.length; heap.push(k); hk.push(f); while (i) { const p = (i - 1) >> 1; if (hk[p] <= f) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = k; hk[i] = f; };
  const pop = () => { const k = heap[0], lk = heap.pop(), lf = hk.pop(), m = heap.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hk[c + 1] < hk[c]) c++; if (hk[c] >= lf) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = lk; hk[i] = lf; } return k; };
  function route(A, B, extra) {
    dist0.fill(Infinity); heap.length = hk.length = 0; const a = cell(A), b = cell(B), [bx, bz] = xy(b); dist0[a] = 0; from[a] = -1; up(a, 0);
    const free = k => dist(xy(k), A) < 26 || dist(xy(k), B) < 26;
    while (heap.length) {
      const k = pop(); if (k === b) break; const d = dist0[k], i = k % NX, j = (k / NX) | 0;
      for (const [u, v, l] of NB) {
        const x = i + u, y = j + v; if (x < 0 || y < 0 || x >= NX || y >= NZ) continue; const q = idx(x, y); if ((hard[q] || !extra && !within[q]) && !free(q) || wall[q] && (extra || !free(q))) continue;
        if (l > 15 && (hard[idx(i + (u >> 1), j + (v >> 1))] && !free(q) || (extra || !free(q)) && (wall[idx(i + Math.trunc(u / 2), j + Math.trunc(v / 2))] || wall[idx(i + Math.sign(u), j + Math.sign(v))]))) continue;
        const grade = Math.abs(H[q] - H[k]) / l; let c = l * (1 + 6.5 * grade + Math.min(.5, Math.max(0, grade - .12) * 3) + .4 * (noise(x / 9, y / 9) + .5)); if (on[q]) c *= .62; else if (near[q]) c *= 1.55;
        if (d + c < dist0[q] - 1e-6) { dist0[q] = d + c; from[q] = k; up(q, d + c + .62 * Math.hypot(X0 + x * C - bx, Z0 + y * C - bz)); }
      }
    }
    if (dist0[b] === Infinity) return null; const o = []; for (let k = b; k >= 0; k = from[k]) o.push(xy(k)); o.reverse(); o[0] = A; o[o.length - 1] = B; return o;
  }
  /** Nearest existing street point; returns a vertex shared with that street. */
  const snap = (p, r) => { let best = null; for (const s of streets) { const q = nearest(s.points, p[0], p[1]); if (q.d < r && (!best || q.d < best.q.d)) best = { q, s }; } if (!best) return null; const { q, s } = best, a = s.points[q.i - 1], b = s.points[q.i]; if (dist(a, q.p) < 3) return a; if (dist(b, q.p) < 3) return b; const v = [r1(q.p[0]), r1(q.p[1])]; s.points.splice(q.i, 0, v); return v; };
  const missing = [];
  for (const [name, kind, w, stops, extra] of [...ROUTES, ...OUTSIDE.map(r => [...r, true])]) {
    const pts = stops.map(s => { if (!s.gate) return s; const g = gates.find(g => g.name === s.gate); if (!g) throw new Error('no gate ' + s.gate); return [g.x, g.z]; });
    let path = [];
    for (let i = 1; i < pts.length; i++) { const r = route(pts[i - 1], pts[i], extra); if (!r) { missing.push(`${name}: ${pts[i - 1]} to ${pts[i]}`); path = []; continue; } path.push(...r.slice(path.length ? 1 : 0)); }
    // Cut the runs that already follow an existing street.
    const hit = path.map(p => { let d = 1e9; for (const s of streets) { const b = nearest(s.points, p[0], p[1]); d = Math.min(d, b.d - Math.max(4, s.width / 2 - 5)); } return d < 4; });
    let i = 0; while (i < path.length) {
      if (hit[i]) { i++; continue; } let j = i; while (j + 1 < path.length && !hit[j + 1]) j++;
      let run = path.slice(i, j + 1); const a = i > 0 ? path[i - 1] : null, b = j + 1 < path.length ? path[j + 1] : null;
      if (length(run) > 45 || (!a && !b)) {
        const s0 = snap(a || run[0], a ? 40 : 14), s1 = snap(b || run.at(-1), b ? 40 : 14);
        const lim = 16; if (s0) while (run.length > 1 && dist(run[0], s0) < lim) run.shift(); if (s1) while (run.length > 1 && dist(run.at(-1), s1) < lim) run.pop();
        run = [...(s0 ? [s0] : []), ...run, ...(s1 ? [s1] : [])];
        if (run.length > 1 && !(s0 && s1 && dist(s0, s1) < 30)) { const l = spline(simplify(run, 7), 14); if (s0) l[0] = s0; if (s1) l[l.length - 1] = s1; push(name, kind, w, false, l); }
      }
      i = j + 1;
    }
  }
  if (missing.length) console.warn('unroutable:', missing);
  // Streets stop exactly at the edge of the forum squares.
  for (const s of streets) for (const sq of squares) {
    const cut = P => { let k = 0; while (k < P.length && inside(sq, ...P[k])) k++; if (!k || k >= P.length) return P; for (let i = 0; i < sq.length; i++) { const x = segX(P[k - 1], P[k], sq[i], sq[(i + 1) % sq.length]); if (x) return [[r1(x.p[0]), r1(x.p[1])], ...P.slice(k)]; } return P.slice(k); };
    s.points = cut(cut(s.points).reverse()).reverse();
  }
  // Any crossing left becomes a shared vertex.
  let joined = 0;
  for (let a = 0; a < streets.length; a++) for (let b = a + 1; b < streets.length; b++) {
    const P = streets[a].points, Q = streets[b].points;
    for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) {
      if (P[i - 1] === Q[j - 1] || P[i - 1] === Q[j] || P[i] === Q[j - 1] || P[i] === Q[j]) continue; const x = segX(P[i - 1], P[i], Q[j - 1], Q[j]); if (!x) continue;
      const v = [r1(x.p[0]), r1(x.p[1])]; const put = (L, k) => { for (const m of [k - 1, k]) if (dist(L[m], v) < 1.5 && m > 0 && m < L.length - 1) { L[m] = v; return; } L.splice(k, 0, v); }; put(P, i); put(Q, j); joined++;
    }
  }
  squareGates({ streets, gates, walls, city });
  return { streets: streets.map(s => ({ ...s, points: s.points.map(p => [r1(p[0]), r1(p[1])]).filter((p, i, l) => !i || dist(p, l[i - 1]) > .15) })), joined, missing };
}

/**
 * Leads the streets squarely through the gates. Runs after the routing, so that it changes nothing else: streets that only pass a gate
 * stay 12 m inside the wall, streets that end at a gate reach it along its axis, roads outside keep to the axis until they are past the
 * moat bridge. Porticoed streets and vertices shared with other streets stay where they are.
 */
const INSIDE = 12, PAST = 78;
function squareGates({ streets, gates, walls, city }) {
  const shared = new Map(); for (const s of streets) for (const p of s.points) shared.set(p, (shared.get(p) || 0) + 1);
  const lines = walls.filter((_, i) => i !== 1);
  for (const g of gates.filter(g => g.name && !/Golden Gate|Boukoleon|Gate of Blachernae/.test(g.name))) {
    const c = [g.x, g.z]; let best = null;
    for (const l of lines) { let base = 0; for (let i = 1; i < l.length; i++) { const q = nearest([l[i - 1], l[i]], ...c); if (!best || q.d < best.d) best = { d: q.d, l, s: base + dist(l[i - 1], q.p) }; base += dist(l[i - 1], l[i]); } }
    const L = length(best.l), R = best.l === lines[0] ? 26 : 5, a = at(best.l, Math.max(0, best.s - R)).p, b = at(best.l, Math.min(L, best.s + R)).p, k = dist(a, b) || 1; let n = [(b[1] - a[1]) / k, (a[0] - b[0]) / k];
    if (inside(city, ...add(c, n, 6))) n = [-n[0], -n[1]];
    const t = [n[1], -n[0]], loc = p => { const u = [p[0] - c[0], p[1] - c[1]]; return [u[0] * t[0] + u[1] * t[1], u[0] * n[0] + u[1] * n[1]]; }, put = (x, d) => [c[0] + t[0] * x + n[0] * d, c[1] + t[1] * x + n[1] * d];
    // A porticoed street on the axis already has a vertex to meet at.
    const main = streets.filter(s => s.porticoed).flatMap(s => s.points).find(p => { const [x, d] = loc(p); return Math.abs(x) < 1.5 && d < -9 && d > -20; }), axis = main || put(0, -INSIDE);
    for (const s of streets) {
      if (s.porticoed) continue; const P = s.points, i = P.findIndex(p => dist(p, c) < 3); if (i < 0) continue;
      const near = p => { const [x, d] = loc(p); return Math.abs(x) < 28 && d > -INSIDE && d < 6; };
      if (i > 0 && i < P.length - 1) { // passes
        P[i] = axis; if (shared.get(P[i - 1]) > 1 && near(P[i - 1]) || shared.get(P[i + 1]) > 1 && near(P[i + 1])) P.splice(i, 1);
        for (let j = Math.max(1, i - 4); j < Math.min(P.length - 1, i + 5); j++) if (P[j] !== axis && shared.get(P[j]) === 1 && near(P[j])) P[j] = put(loc(P[j])[0], -INSIDE);
        continue;
      }
      const end = i > 0; if (end) P.reverse();
      if (loc(P[1])[1] > 0) { while (P.length > 3 && loc(P[1])[1] < PAST + 10 && shared.get(P[1]) === 1) P.splice(1, 1); P.splice(1, 0, put(0, PAST)); } // leads out
      else {
        const [x, d] = loc(P[1]);
        if (Math.abs(x / d) > .2 && shared.get(P[1]) === 1) { while (P.length > 2 && near(P[1]) && shared.get(P[1]) === 1) P.splice(1, 1); if (P[1] !== axis) { const [u, v] = loc(P[1]); if (shared.get(P[1]) === 1 && P.length > 2 && Math.hypot(u, v + INSIDE) < 9) P[1] = axis; else P.splice(1, 0, axis); } }
        if (main && P[1] === main && !/^Makros/.test(s.name)) P.shift(); // the porticoed street goes the last stretch
      }
      if (end) P.reverse();
    }
    // Streets along the wall that begin beside the gate
    for (const s of streets) if (!s.porticoed && /along the land walls/.test(s.name)) for (let j = 1; j < s.points.length - 1; j++) if (shared.get(s.points[j]) === 1 && near2(loc(s.points[j]))) s.points[j] = put(loc(s.points[j])[0], -INSIDE);
  }
  // Golden Gate: the middle arch was kept for triumphs, so the Mese ends before the arch beside it, and the Via Egnatia starts there.
  const mese = streets.find(s => /to the Golden Gate\)/.test(s.name)), out = streets.find(s => s.name === 'Via Egnatia'), k = mese.points.findIndex(p => dist(p, [-4798, 1715]) < 1), start = [-4816, 1730.6], arch = [-4827.5, 1734.2];
  mese.points = [...mese.points.slice(0, k + 1), start];
  const far = [-4912.4, 1750.8]; let j = 1; while (dist(out.points[j], arch) < dist(far, arch) + 10) j++;
  out.points = [start, arch, [-4834.4, 1736.3], [-4841.8, 1730], [-4845.1, 1729.8], far, ...out.points.slice(j)];
}
const near2 = ([x, d]) => Math.abs(x) < 28 && d > -INSIDE && d < 6;
