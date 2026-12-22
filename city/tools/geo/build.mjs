// node tools/geo/build.mjs : writes data/geo.json, data/sites.json, public/data/height.{bin,json}. Deterministic.
// Needs the cache of tools/geo/fetch.mjs. See the headers of walls, coast, sites, streets and terrain.mjs for the evidence.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CACHE, GRID, toXZ } from './config.mjs';
import { area, at, bbox, dist, grow, inside, length, nearest, polyDist, r1, r2, roundPts, simplify, smooth, spline, yawOf } from './lib.mjs';
import { buildWalls } from './walls.mjs';
import { CHAIN, HARBOURS, RIVERS, buildCoast } from './coast.mjs';
import { PUBLIC, SITES, footprint, hip } from './sites.mjs';
import { buildStreets } from './streets.mjs';
import { DISTRICTS } from './districts.mjs';
import { cells, fullGround, groundAt, heightAt, naturalGround, shoreDistance } from './terrain.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), T0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a);
const verbose = process.argv.includes('-v');

const walls = buildWalls(), coast = buildCoast(), landRings = coast.filter(c => c.kind !== 'mole').map(c => c.ring);
const foot = new Map(SITES.map(s => [s.id, footprint(s)]));
const g = await naturalGround(SITES.filter(s => s.pit).map(s => grow(foot.get(s.id), 45)), verbose ? console.log : undefined), ground = groundAt(g);
const shore = shoreDistance(landRings), h = fullGround(g, shore), H = heightAt(h);
log('ground');

// ---- silted west part of the Harbour of Theodosius: a low wet flat, not a terrace ----
{ const silt = DISTRICTS.find(d => d.name.startsWith('Silted')).poly; cells(silt, 90, (k, x, z) => { if (shore[k] <= 0) return; const d = inside(silt, x, z) ? 0 : polyDist(silt, x, z), w = 1 - smooth(Math.min(1, d / 90)), v = Math.min(h[k], Math.min(1.3, .16 * shore[k]) + Math.min(1.1, .009 * shore[k])); h[k] += (v - h[k]) * w; }); }
// ---- the Lycus: bed never climbs downstream ----
for (const r of RIVERS) { const L = length(r.points), m = Math.ceil(L / 8), y = []; let low = 1e9; for (let i = 0; i <= m; i++) { const { p, dir } = at(r.points, L * i / m); let v = H(p[0], p[1]); for (const o of [-24, -12, 12, 24]) v = Math.min(v, H(p[0] - dir[1] * o, p[1] + dir[0] * o) + .4); low = Math.min(low, v - .9); y.push(Math.max(low, .15)); }
  cells(r.points, 40, (k, x, z) => { if (shore[k] < 3) return; const q = nearest(r.points, x, z); if (q.d > 40) return; const v = y[Math.min(m, Math.round(q.s / L * m))], w = r.width / 2, t = q.d < w ? v : v + (q.d - w) * .16; if (t < h[k]) h[k] = t; }); r.bed = r.points.map(p => r2(y[Math.round(nearest(r.points, ...p).s / L * m)])); }

// ---- streets ----
// Everything inside the land and sea walls.
const seg = Object.values(walls.sea).map(s => s.line);
const city = [...walls.land.inner, ...walls.land.blachernae.line, ...[...seg.at(-1)].reverse(), ...[...seg[3]].reverse(), ...[...seg[2]].reverse(), ...[...seg[1]].reverse(), ...[...seg[0]].reverse()];
const allGates = [...walls.land.gates, ...walls.land.blachernae.gates, ...Object.values(walls.sea).flatMap(s => s.gates)];
const lines = [walls.land.inner, walls.land.outer, walls.land.blachernae.line, ...Object.values(walls.sea).map(s => s.line)];
const outerGates = walls.land.gates.map(q => { const n = nearest(walls.land.outer, q.x, q.z); return { x: n.p[0], z: n.p[1] }; });
const { streets, joined, missing } = buildStreets({ gates: [...allGates, ...outerGates], walls: lines, blocked: SITES.filter(s => !s.underground && s.id !== 'golden-gate').map(s => foot.get(s.id)), squares: SITES.filter(s => /^(forum-|philadelphion)/.test(s.id)).map(s => foot.get(s.id)), city, ground: H, coast: landRings });
log('streets', streets.length, 'crossings joined', joined);

// ---- grade the streets: level across, smooth along ----
const n2 = GRID.size * GRID.size, sumW = new Float32Array(n2), sumY = new Float32Array(n2), best = new Float32Array(n2);
for (const s of streets) {
  const L = length(s.points), step = 6, m = Math.max(2, Math.ceil(L / step)), y = new Float64Array(m + 1); for (let k = 0; k <= m; k++) { const p = at(s.points, L * k / m).p; y[k] = H(p[0], p[1]); }
  const R = 7, yy = y.map((_, k) => { let a = 0, w = 0; for (let q = -R; q <= R; q++) { const i = k + q; if (i < 0 || i > m) continue; const c = 1 - Math.abs(q) / (R + 1); a += y[i] * c; w += c; } return a / w; });
  const half = s.width / 2 + 1, B = s.kind === 'mese' ? 14 : 9, P = s.points; let base = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = dist(a, b) || 1e-6, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    cells([a, b], half + B, (k, x, z) => {
      const t = Math.max(0, Math.min(l, (x - a[0]) * dx + (z - a[1]) * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d > half + B || shore[k] < 6) return;
      const w = d <= half ? 1 : 1 - smooth((d - half) / B), u = (base + t) / L * m, q = Math.min(m - 1, u | 0), v = yy[q] + (yy[q + 1] - yy[q]) * (u - q), W = w ** 3 / (1.02 - w); sumW[k] += W; sumY[k] += W * v;
      if (w > best[k]) best[k] = w;
    });
    base += l;
  }
}
for (let k = 0; k < n2; k++) if (sumW[k]) h[k] += (sumY[k] / sumW[k] - h[k]) * best[k];
log('street grading');

// ---- site levels and pads ----
const mean = poly => { let a = 0, c = 0; cells(poly, 0, (k, x, z) => { if (inside(poly, x, z)) { a += h[k]; c++; } }); return c ? a / c : H(...poly[0]); };
const sites = [], pads = [];
for (const s of SITES) {
  const f = foot.get(s.id), around = mean(grow(f, 4)), y = r2(s.y ?? around + (s.dy ?? .3)); let pad = null, extra = {};
  if (s.underground) extra = { floorY: r2(y - 11) };
  else if (s.pit) { const rim = r2(around); extra = { rimY: rim }; pad = { poly: roundPts(f), y: r2(rim - s.pit), blend: 2.5 }; }
  else pad = { poly: roundPts(grow(f, s.margin ?? 4)), y: r2(y - .12), blend: s.blend ?? 8 };
  if (pad) pads.push(pad);
  const { id, name, x, z, az, note, src, conf, column, arch, obelisks, parts, minor } = s;
  sites.push({ id, name, x: r1(x), z: r1(z), yaw: Math.round(yawOf(az) * 1e4) / 1e4, azimuth: r1(((az % 360) + 360) % 360), y: s.pit ? pad.y : y, ...extra, footprint: f, pad, confidence: { s: 'surviving', p: 'probable', g: 'conjectural' }[conf], ...(minor && { minor }), ...(column && { column }), ...(arch && { arch }), ...(obelisks && { obelisks }), ...(parts && { parts }), note, sources: src });
}
{ // blend all pads at once so that neighbours meet cleanly; inside a pad its own level is exact
  const W = new Float32Array(n2), Y = new Float32Array(n2), A = new Float32Array(n2).fill(1), own = new Map();
  for (const p of pads) cells(p.poly, p.blend, (k, x, z) => {
    if (inside(p.poly, x, z)) { own.set(k, p.y); return; }
    const d = polyDist(p.poly, x, z); if (d >= p.blend || shore[k] < 1.5) return; const w = 1 - smooth(d / p.blend), q = w ** 2 / (1.01 - w); W[k] += q; Y[k] += q * p.y; A[k] *= 1 - w;
  });
  for (let k = 0; k < n2; k++) if (W[k]) h[k] += (Y[k] / W[k] - h[k]) * (1 - A[k]);
  for (const [k, y] of own) h[k] = y;
}
// ---- moles ----
for (const c of coast) if (c.kind === 'mole') cells(c.ring, 8, (k, x, z) => { const d = polyDist(c.ring, x, z), v = inside(c.ring, x, z) ? 1.7 : 1.7 - 1.15 * d; if (v > h[k] && shore[k] < 4) h[k] = v; });
log('pads');

// ---- fortification ground (moat, terraces): supplied by the walls builder, always the last change to the grid ----
const aqueduct = roundPts(spline([[-2482, -1118], [-2334, -1015], [-2201, -924], [-2071, -834], [-1958, -757], [-1848, -674], [-1762, -612], [-1672, -548]], 20));
{
  const strip = (a, b) => roundPts([...a, ...[...b].reverse()]), mid = (l, f) => at(l, length(l) * f);
  const off = (l, d) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], q = dist(a, b); return [p[0] - (b[1] - a[1]) / q * d, p[1] + (b[0] - a[0]) / q * d]; });
  const q = mid(aqueduct, .5), a = dist(aqueduct[0], aqueduct.at(-1)), yaw = -Math.atan2(aqueduct.at(-1)[1] - aqueduct[0][1], aqueduct.at(-1)[0] - aqueduct[0][0]);
  sites.push({ id: 'aqueduct-valens', name: 'Aqueduct of Valens', x: r1(q.p[0]), z: r1(q.p[1]), yaw: Math.round(yaw * 1e4) / 1e4, y: r2(H(q.p[0], q.p[1])), topY: 63.5, length: r1(a), footprint: strip(off(aqueduct, -4), off(aqueduct, 4)), pad: null, confidence: 'surviving', note: 'Channel level about 63.5 m; two storeys of arches over the saddle between the third and fourth hills. Local +X runs along it to the east. Centreline in geo.aqueduct; streets pass beneath it.', sources: ['OpenStreetMap', 'Dalman 1933', 'Crow, Bardill & Bayliss 2008'] });
  const g = walls.land.gates.find(g => /Romanus/.test(g.name));
  sites.push({ id: 'land-walls', name: 'Theodosian Land Walls', world: true, x: 0, z: 0, yaw: 0, y: 0, label: [g.x, g.z], footprint: strip(off(simplify(walls.land.inner, 2), 6), simplify(walls.land.moat, 2).map(p => p)), pad: null, confidence: 'surviving', note: 'Built in world coordinates (world: true); label is the Gate of St Romanus. The footprint is the whole strip from the inner wall to the moat; lines, towers and gates are in geo.walls.land.', sources: ['OpenStreetMap', 'Meyer-Plath & Schneider 1943', 'Van Millingen 1899'] });
}
const FORUMS = ['strategion', 'augustaion', 'forum-constantine', 'forum-theodosius', 'philadelphion', 'forum-bovis', 'forum-arcadius'];
const geo = {
  meta: {
    frame: 'metres, +X east, +Z south, origin Hagia Sophia dome (41.00855 N, 28.98005 E)', date: 'c. AD 1000',
    yaw: 'Sites: local -Z = apse/back, +Z = entrance/front. Towers and gates: local +Z looks outward (field or sea side); x,z lies on the wall line.',
    walls: 'Lines are wall centrelines, inner/outer/moat all run south to north (outside on the left), sea walls run with the sea on the right. Inner to outer 19 m, inner to moat centre 48.5 m, moat about 19 m wide.',
    districts: 'First polygon that contains a point wins; the last one covers the whole walled city and only fills gaps.', rivers: 'bed = height of the stream bed at each point.',
    streets: 'Street ends and crossings share identical vertices. width includes porticoes. Forum squares interrupt the Mese. maxGrade = steepest 30 m (above about 0.16 expect steps).', attribution: 'Contains information from OpenStreetMap, (c) OpenStreetMap contributors, ODbL 1.0',
  },
  coast, walls: { ...walls, chain: CHAIN }, streets, aqueduct,
  harbours: HARBOURS.map(q => ({ ...q, poly: roundPts(q.poly) })),
  cisterns: ['cistern-aspar', 'cistern-aetius', 'cistern-mokios', 'basilica-cistern', 'philoxenos-cistern', 'theodosius-cistern'].map(id => ({ id, name: SITES.find(s => s.id === id).name, open: !!SITES.find(s => s.id === id).pit, poly: foot.get(id) })),
  forums: FORUMS.map(id => ({ id, name: SITES.find(s => s.id === id).name, poly: foot.get(id) })),
  rivers: RIVERS, districts: [...DISTRICTS, { name: 'Within the city walls', kind: 'urban', density: .5, poly: roundPts(simplify(city, 3)) }],
};
// ---- checks ----
const bad = [], warn = (c, m) => { if (c) bad.push(m); };
const { polyOverlap, selfX, segX } = await import('./lib.mjs');
for (const c of coast) warn(selfX(c.ring).length, 'coast ring crosses itself: ' + c.name);
const L0 = length(walls.land.inner); warn(L0 < 5550 || L0 > 6100, 'Theodosian wall length ' + L0);
for (const s of sites) { warn(s.footprint.some(p => !landRings.some(r => inside(r, ...p))), 'in the sea: ' + s.id); warn(s.y < .5 && !s.rimY && !s.world, 'low: ' + s.id + ' ' + s.y); if (s.pad && !s.rimY) { const a = mean(s.pad.poly); warn(Math.abs(a - s.pad.y) > .3, `pad not flat: ${s.id} ${a}`); } }
const LINEAR = /^(aqueduct-valens|land-walls)$/, solid = sites.filter(s => !LINEAR.test(s.id));
for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) if (!(LINEAR.test(sites[j].id) && /^(golden-gate|marble-tower|land-walls)$/.test(sites[i].id))) warn(polyOverlap(sites[i].footprint, sites[j].footprint), `footprints overlap: ${sites[i].id} ${sites[j].id}`);
for (const s of streets) for (const q of solid) { if (q.floorY !== undefined || q.id === 'golden-gate') continue; const square = /^(forum-|philadelphion|milion)/.test(q.id); let m = 1e9; for (let d = 0, L = length(s.points); d <= L; d += 3) { const p = at(s.points, d).p; m = Math.min(m, inside(q.footprint, ...p) ? -polyDist(q.footprint, ...p) : polyDist(q.footprint, ...p)); } warn(m < (square ? -.5 : s.width / 2), `street in ${q.id}: ${s.name} ${r1(m)}`); }
let kinks = 0; for (const s of streets) for (let i = 1; i < s.points.length - 1; i++) { const [a, b, c] = s.points.slice(i - 1, i + 2), u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], q = (u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v); if (q < .2 && !allGates.some(g => dist([g.x, g.z], b) < 15)) { kinks++; if (verbose) console.log('kink', s.name, b); } }
warn(kinks > 0, 'sharp street bends: ' + kinks);
const steep = streets.map(s => { let g = 0; const L = length(s.points); for (let d = 0; d + 30 <= L; d += 10) g = Math.max(g, Math.abs(H(...at(s.points, d + 30).p) - H(...at(s.points, d).p)) / 30); s.maxGrade = r2(g); return s; }).filter(s => s.maxGrade > .2); log('steepest streets', steep.sort((a, b) => b.maxGrade - a.maxGrade).slice(0, 12).map(s => `${s.name} ${s.maxGrade}`).join('; '));
for (const s of streets) warn(s.points.some(p => !landRings.some(r => inside(r, ...p))), 'street in the sea: ' + s.name);
warn(missing.length, 'unroutable streets ' + missing.length);

{ const q = sites.find(s => s.id === 'hagia-sophia'), dir = [-Math.sin(q.yaw), -Math.cos(q.yaw)]; warn(!(dir[0] > .8 && dir[1] > .5), 'Hagia Sophia apse direction ' + dir); log('Hagia Sophia: yaw', q.yaw, 'apse (local -Z) looks to', dir.map(r2), 'azimuth', q.azimuth, 'pad', q.pad.y); }
for (const s of sites) if (s.pad && !s.rimY) { const n = ground(s.x, s.z); if (verbose && Math.abs(s.pad.y - n) > 3) console.log(`pad ${s.id} ${s.pad.y} natural ${r1(n)}`); }
mkdirSync(ROOT + 'data', { recursive: true }); mkdirSync(ROOT + 'public/data', { recursive: true });
writeFileSync(ROOT + 'data/geo.json', JSON.stringify(geo));
writeFileSync(ROOT + 'data/sites.json', '[\n' + sites.map(s => JSON.stringify({ ...s, ...PUBLIC[s.id] })).join(',\n') + '\n]\n');
const hook = ROOT + 'monuments/walls/ground.js';
if (existsSync(hook)) { const { shapeGround } = await import(hook); if (shapeGround) { await shapeGround(geo, { ...GRID, h }); log('walls ground hook applied'); } }
else log('no monuments/walls/ground.js yet, moat not shaped');
writeFileSync(ROOT + 'public/data/height.bin', Buffer.from(h.buffer, h.byteOffset, h.byteLength));
writeFileSync(ROOT + 'public/data/height.json', JSON.stringify({ size: GRID.size, cell: GRID.cell, x0: GRID.x0, z0: GRID.z0 }) + '\n');
log('written;', 'streets km', r1(streets.reduce((a, s) => a + length(s.points), 0) / 1000), 'land wall m', Math.round(L0), 'sites', sites.length);
console.log(bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'all checks passed');
