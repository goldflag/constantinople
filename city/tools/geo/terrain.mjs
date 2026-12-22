// Natural ground of c. AD 1000 from a modern surface model: building removal, ancient-level correction, new shoreline.
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { CACHE, GRID, ZOOM, mercX, mercY, tileRange, toLL } from './config.mjs';
import { bbox, dist, inside, noise, segDist, smooth } from './lib.mjs';

const N8 = GRID.size / 2 + 2, C8 = GRID.cell * 2; // working grid: 8 m
export const cellOf8 = (x, z) => [(x - GRID.x0) / C8, (z - GRID.z0) / C8];

async function demGrid() {
  const { x0, x1, y0, y1 } = tileRange(), W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, h = new Float32Array(W * H), jobs = [];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) jobs.push((async () => {
    const f = `${CACHE}/tiles/${ZOOM}_${tx}_${ty}.png`; if (!existsSync(f)) throw new Error('missing tile, run tools/geo/fetch.mjs: ' + f);
    const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true }), c = info.channels, ox = (tx - x0) * 256, oy = (ty - y0) * 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * c; h[(oy + y) * W + ox + x] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768; }
  })());
  await Promise.all(jobs);
  const g = new Float32Array(N8 * N8);
  const px = new Float64Array(N8), py = new Float64Array(N8);
  for (let i = 0; i < N8; i++) { px[i] = (mercX(toLL(GRID.x0 + i * C8, 0)[0], ZOOM) - x0) * 256 - .5; py[i] = (mercY(toLL(0, GRID.z0 + i * C8)[1], ZOOM) - y0) * 256 - .5; }
  for (let r = 0; r < N8; r++) { const j = py[r] | 0, v = py[r] - j; for (let c = 0; c < N8; c++) { const i = px[c] | 0, u = px[c] - i, k = j * W + i; g[r * N8 + c] = (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + W] * (1 - u) + h[k + W + 1] * u) * v; } }
  return g;
}
function rowsCols(a, n, fn) { // apply a 1-D filter along rows, then columns
  const b = new Float32Array(n), t = new Float32Array(n);
  for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) t[c] = a[r * n + c]; fn(t, b); for (let c = 0; c < n; c++) a[r * n + c] = b[c]; }
  for (let c = 0; c < n; c++) { for (let r = 0; r < n; r++) t[r] = a[r * n + c]; fn(t, b); for (let r = 0; r < n; r++) a[r * n + c] = b[r]; }
}
const extreme = (R, s) => (t, o) => { const n = t.length; for (let i = 0; i < n; i++) { let m = t[i]; for (let k = Math.max(0, i - R), e = Math.min(n - 1, i + R); k <= e; k++) if (t[k] * s > m * s) m = t[k]; o[i] = m; } };
const blur = sigma => { const R = Math.ceil(sigma * 2.6), w = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma))), s = w.reduce((a, b) => a + b); return (t, o) => { const n = t.length; for (let i = 0; i < n; i++) { let v = 0; for (let k = -R; k <= R; k++) v += w[k + R] * t[Math.min(n - 1, Math.max(0, i + k))]; o[i] = v / s; } }; };

// Ground level c. 1000 at places where it is recorded (excavated levels, monuments still standing on their floor) or
// where the opened surface model is clearly off. x, z, metres above sea.
export const LEVELS = [
  ['Hagia Sophia', 0, 0, 33], ['Augustaion', -60, 95, 32.4], ['Hippodrome arena', -422, 330, 31], ['Below the sphendone', -590, 540, 15], ['Hagia Irene', 73, -152, 32], ['Milion', -171, 54, 32.4],
  ['Forum of Constantine', -735, -2, 50.5], ['Forum of Theodosius', -1414, -137, 55], ['Third hill', -1300, -560, 60], ['Third hill, north', -1360, -850, 51], ['Laleli', -1990, -140, 33], ['Forum Bovis', -2424, 8, 9.5], ['Myrelaion', -2045, 6, 27],
  ['Aqueduct saddle', -2080, -835, 35.5], ['Holy Apostles', -2545, -1244, 61], ['Column of Marcian', -2501, -765, 47], ['Forum of Arcadius', -3108, 90, 42], ['Lycus at the wall', -4260, -1770, 40], ['Gate of Charisius', -3728, -2462, 74], ['Gate of St Romanus', -4518, -1449, 60],
  ['Fifth hill', -2440, -2000, 56], ['Palace terrace 26', -262, 460, 26], ['Palace terrace 16', -150, 520, 16], ['Sergius and Bacchus', -659, 645, 5.5], ['Studios', -4326, 1381, 19], ['Golden Gate', -4836, 1727, 13.5], ['Acropolis', 300, -450, 42], ['Blachernae spring', -3158, -3322, 6], ['Kontoskalion', -1340, 420, 4], ['Vlanga', -2400, 190, 3],
];
/** Opened, smoothed and level-corrected ground on the 8 m grid. `fills` = polygons to bridge over (sunken cisterns). */
export async function naturalGround(fills = [], log = () => {}) {
  const g = await demGrid();
  rowsCols(g, N8, extreme(4, -1)); rowsCols(g, N8, extreme(4, 1)); // opening, 72 m window: drops buildings, keeps slopes
  for (const poly of fills) {
    const [a, b, c, d] = bbox(poly), i0 = Math.floor((a - GRID.x0) / C8) - 1, i1 = Math.ceil((c - GRID.x0) / C8) + 1, j0 = Math.floor((b - GRID.z0) / C8) - 1, j1 = Math.ceil((d - GRID.z0) / C8) + 1, cells = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside(poly, GRID.x0 + i * C8, GRID.z0 + j * C8)) cells.push(j * N8 + i);
    for (let it = 0; it < 600; it++) for (const k of cells) g[k] += 1.6 * ((g[k - 1] + g[k + 1] + g[k - N8] + g[k + N8]) / 4 - g[k]);
  }
  rowsCols(g, N8, blur(2.6));
  const S = 420, pts = LEVELS.map(([n, x, z, y]) => { const [i, j] = cellOf8(x, z); const have = bil(g, N8, i, j); log(`  ${n.padEnd(22)} model ${have.toFixed(1).padStart(5)}  target ${y}`); return [x, z, y - have]; });
  for (let j = 0; j < N8; j++) { const z = GRID.z0 + j * C8; for (let i = 0; i < N8; i++) { const x = GRID.x0 + i * C8; let w = .2, v = -.2 * 3; if (x > -6500 && x < 2200 && z > -5000 && z < 3500) for (const [a, b, r] of pts) { const q = ((x - a) ** 2 + (z - b) ** 2) / (2 * S * S); if (q < 9) { const k = Math.exp(-q) / (.15 + q); w += k; v += r * k; } } g[j * N8 + i] += v / w; } }
  return g;
}
export const bil = (g, n, i, j) => { i = Math.max(0, Math.min(n - 1.001, i)); j = Math.max(0, Math.min(n - 1.001, j)); const a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * n + a; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v; };
export const groundAt = g => (x, z) => bil(g, N8, ...cellOf8(x, z));

/** Signed distance to the shoreline on the full grid: positive on land. Exact near the shore, chamfered beyond. */
export function shoreDistance(rings) {
  const { size: n, cell: c, x0, z0 } = GRID, d = new Float32Array(n * n).fill(1e6), land = new Uint8Array(n * n), B = 70;
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], c0 = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - B - x0) / c)), c1 = Math.min(n - 1, Math.floor((Math.max(a[0], b[0]) + B - x0) / c)), r0 = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - B - z0) / c)), r1 = Math.min(n - 1, Math.floor((Math.max(a[1], b[1]) + B - z0) / c));
    if (Math.abs(a[0]) > 8800 && Math.abs(b[0]) > 8800 || a[1] < -8800 && b[1] < -8800) continue;
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) { const e = segDist(x0 + q * c, z0 + r * c, a, b), k = r * n + q; if (e < d[k]) d[k] = e; }
  }
  for (let r = 0; r < n; r++) { const z = z0 + r * c; for (const ring of rings) { const xs = []; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[j], b = ring[i]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); } xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) { const e = Math.min(n - 1, Math.floor((xs[k + 1] - x0) / c)); for (let q = Math.max(0, Math.ceil((xs[k] - x0) / c)); q <= e; q++) land[r * n + q] = 1; } } }
  const D = c, E = c * Math.SQRT2;
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const k = r * n + q; let v = d[k]; if (v <= B - 6) continue; if (q) v = Math.min(v, d[k - 1] + D); if (r) { v = Math.min(v, d[k - n] + D); if (q) v = Math.min(v, d[k - n - 1] + E); if (q < n - 1) v = Math.min(v, d[k - n + 1] + E); } d[k] = v; }
  for (let r = n - 1; r >= 0; r--) for (let q = n - 1; q >= 0; q--) { const k = r * n + q; let v = d[k]; if (v <= B - 6) continue; if (q < n - 1) v = Math.min(v, d[k + 1] + D); if (r < n - 1) { v = Math.min(v, d[k + n] + D); if (q < n - 1) v = Math.min(v, d[k + n + 1] + E); if (q) v = Math.min(v, d[k + n - 1] + E); } d[k] = v; }
  for (let k = 0; k < n * n; k++) if (!land[k]) d[k] = -d[k];
  return d;
}
const ramp = (pts) => d => { for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); } return pts.at(-1)[1]; };
const lowest = ramp([[0, 0], [6, .8], [14, 1.5], [40, 2.1], [120, 2.6], [400, 3.2]]), highest = ramp([[0, .1], [6, 1.2], [15, 2.3], [24, 4.6], [60, 17], [120, 42], [300, 160], [9000, 400]]);
const bed = ramp([[0, 0], [5, -1.1], [10, -1.7], [40, -3.2], [110, -6.5], [300, -13], [800, -24], [2000, -45], [9000, -70]]);

/** Full-resolution terrain: smooth upsampling, shore, sea floor. */
export function fullGround(g, shore) {
  const { size: n, x0, z0, cell } = GRID, h = new Float32Array(n * n), W = [];
  for (const t of [0, .5]) W.push([-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3]);
  const row = Array.from({ length: 4 }, () => new Float32Array(n)); let have = -9;
  const fillRow = (o, j) => { j = Math.max(0, Math.min(N8 - 1, j)); for (let c = 0; c < n; c++) { const i = c >> 1, w = W[c & 1], q = j * N8; o[c] = g[q + Math.max(0, i - 1)] * w[0] + g[q + i] * w[1] + g[q + i + 1] * w[2] + g[q + Math.min(N8 - 1, i + 2)] * w[3]; } };
  for (let r = 0; r < n; r++) {
    const j = r >> 1, w = W[r & 1]; if (j !== have) { for (let k = 0; k < 4; k++) fillRow(row[k], j - 1 + k); have = j; }
    const z = z0 + r * cell;
    for (let c = 0; c < n; c++) {
      const k = r * n + c, d = shore[k];
      if (d <= 0) { h[k] = bed(-d) - (d < -60 ? 2.5 * (.5 + noise((x0 + c * cell) / 130, z / 130)) * Math.min(1, (-d - 60) / 200) : 0); continue; }
      let v = row[0][c] * w[0] + row[1][c] * w[1] + row[2][c] * w[2] + row[3][c] * w[3]; const lo = lowest(d), hi = highest(d);
      v = v < lo + .6 ? lo + .6 * Math.exp(Math.max(-9, (v - lo - .6) / .9)) : v; // soft floor, never quite level
      h[k] = v > hi ? hi : v;
    }
  }
  return h;
}
/** Run fn(k, x, z) for every full-grid cell in the bounding box of a polygon or line, grown by m. */
export function cells(pts, m, fn) { const { size: n, x0, z0, cell } = GRID, [a, b, c, d] = bbox(pts); const c0 = Math.max(0, Math.ceil((a - m - x0) / cell)), c1 = Math.min(n - 1, Math.floor((c + m - x0) / cell)), r0 = Math.max(0, Math.ceil((b - m - z0) / cell)), r1 = Math.min(n - 1, Math.floor((d + m - z0) / cell)); for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) fn(r * n + q, x0 + q * cell, z0 + r * cell); }
export const heightAt = h => (x, z) => bil(h, GRID.size, (x - GRID.x0) / GRID.cell, (z - GRID.z0) / GRID.cell);
export { dist, smooth };
