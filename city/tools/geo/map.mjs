// Review image: node tools/geo/map.mjs [x0 z0 x1 z1 pxPerMetre out.png] ; reads only the published files.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { CACHE } from './config.mjs';
const P = f => new URL('../../' + f, import.meta.url), J = f => JSON.parse(readFileSync(P(f)));
const geo = J('data/geo.json'), sites = J('data/sites.json'), M = J('public/data/height.json'), b = readFileSync(P('public/data/height.bin')), h = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const a = process.argv.slice(2), [x0, z0, x1, z1, s] = a.length >= 5 ? a.map(Number) : [-5300, -3700, 800, 2400, .5], out = a[5] || a[0 + (a.length === 1 ? 0 : 9)] || CACHE + '/../map.png';
const W = Math.round((x1 - x0) * s), H = Math.round((z1 - z0) * s), px = Buffer.alloc(W * H * 3);
const hs = (x, z) => { const i = Math.max(0, Math.min(M.size - 2, (x - M.x0) / M.cell)), j = Math.max(0, Math.min(M.size - 2, (z - M.z0) / M.cell)), p = i | 0, q = j | 0, u = i - p, v = j - q, k = q * M.size + p; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + M.size] * (1 - u) + h[k + M.size + 1] * u) * v; };
const e = Math.max(4, 1 / s);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const X = x0 + (x + .5) / s, Z = z0 + (y + .5) / s, v = hs(X, Z), gx = (hs(X + e, Z) - hs(X - e, Z)) / (2 * e), gz = (hs(X, Z + e) - hs(X, Z - e)) / (2 * e);
  let c; if (v < 0) { const d = Math.min(1, -v / 25); c = [150 - 70 * d, 190 - 60 * d, 205 - 35 * d]; } else { const t = Math.min(1, v / 85), l = Math.max(.35, Math.min(1.25, .92 + (gx + gz) * 1.5)); c = [222 - 30 * t, 218 - 60 * t, 190 - 80 * t].map(q => q * l); const ct = Math.max(1, e / 4) * .5; if (Math.floor(v / 10) !== Math.floor(hs(X + 1 / s, Z) / 10) || Math.floor(v / 10) !== Math.floor(hs(X, Z + 1 / s) / 10)) c = c.map(q => q * .78 * ct ** 0); }
  const k = (y * W + x) * 3; for (let q = 0; q < 3; q++) px[k + q] = Math.max(0, Math.min(255, c[q]));
}
const pt = p => `${((p[0] - x0) * s).toFixed(1)},${((p[1] - z0) * s).toFixed(1)}`, esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const line = (l, c, w, x = '') => `<path d="M${l.map(pt).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`, poly = (l, f, c, w = 1, o = .5) => `<path d="M${l.map(pt).join('L')}Z" fill="${f}" fill-opacity="${o}" stroke="${c}" stroke-width="${w}"/>`;
const fs = Math.max(9, Math.min(15, 11 * s ** .3 * 1.2)), text = (p, t, c, f = fs) => { const [x, y] = pt(p).split(','); return `<text x="${+x + 5}" y="${+y + 3}" font-size="${f}" fill="${c}" stroke="#fff" stroke-width="2.6" paint-order="stroke">${esc(t)}</text>`; };
let g = '';
if (process.env.DISTRICTS) for (const d of geo.districts) g += poly(d.poly, { dense: '#c33', urban: '#e84', suburban: '#dc6', garden: '#6b4', field: '#bd8', palace: '#96c', monastic: '#59c' }[d.kind], '#333', .6, .35);
for (const r of geo.rivers) g += line(r.points, '#3a7ac0', 1.6);
for (const c of geo.coast) g += poly(c.ring, 'none', '#123c78', 1.2);
for (const q of geo.harbours) g += poly(q.poly, '#28f', '#28f', .8, .15);
for (const st of geo.streets) g += line(st.points, st.kind === 'mese' ? '#a02020' : st.kind === 'major' ? '#c86414' : '#7a5230', Math.max(st.kind === 'minor' ? .9 : 1.6, st.width * s * .8), 'stroke-linecap="round" stroke-opacity=".85"');
if (s >= .9) for (const st of geo.streets) for (const p of [st.points[0], st.points.at(-1)]) g += `<circle cx="${pt(p).split(',')[0]}" cy="${pt(p).split(',')[1]}" r="2.4" fill="#fff" stroke="#000"/>`;
const w = geo.walls; for (const l of [w.land.inner, w.land.outer, w.land.blachernae.line, w.land.blachernae.leo, ...Object.values(w.sea).map(q => q.line), w.galata]) g += line(l, '#111', Math.max(1.4, 4 * s)); g += line(w.land.moat, '#2060a0', Math.max(1, 14 * s), 'stroke-opacity=".4"') + line(w.constantinian, '#555', 2, 'stroke-dasharray="7 5"') + line(w.chain, '#000', 1, 'stroke-dasharray="2 3"');
for (const t of [...w.land.towers, ...w.land.outerTowers, ...w.land.blachernae.towers, ...Object.values(w.sea).flatMap(q => q.towers)]) { const [x, y] = pt([t.x, t.z]).split(','), r = Math.max(1.2, 5 * s); g += t.kind === 'square' ? `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" transform="rotate(${-t.yaw * 180 / Math.PI} ${x} ${y})" fill="#111"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="#111"/>`; }
g += line(geo.aqueduct, '#063', Math.max(2, 6 * s));
for (const q of sites) g += poly(q.footprint, { surviving: '#7a1fa0', probable: '#a060c0', conjectural: '#d8a8e8' }[q.confidence], '#401060', 1, .75);
if (!process.env.NOLABEL) { for (const q of [...w.land.gates, ...w.land.blachernae.gates, ...Object.values(w.sea).flatMap(z => z.gates)]) g += text([q.x, q.z], q.name.replace(/ \(.*/, ''), '#063', fs * .85); for (const q of sites) g += text([q.x, q.z], q.minor ? q.name.replace(/ \(.*/, '') : q.name.replace(/ \(.*/, ''), '#401060', q.minor ? fs * .8 : fs); }
if (process.env.STREETS) for (const st of geo.streets) g += text(st.points[st.points.length >> 1], st.name, '#803000', fs * .8);
const gr = s > .8 ? 100 : s > .3 ? 500 : 1000; for (let x = Math.ceil(x0 / gr) * gr; x < x1; x += gr) g += `<text x="${(x - x0) * s}" y="10" font-size="10">${x}</text><path d="M${pt([x, z0])}L${pt([x, z1])}" stroke="#000" stroke-width=".3" opacity=".35"/>`; for (let z = Math.ceil(z0 / gr) * gr; z < z1; z += gr) g += `<text x="0" y="${(z - z0) * s}" font-size="10">${z}</text><path d="M${pt([x0, z])}L${pt([x1, z])}" stroke="#000" stroke-width=".3" opacity=".35"/>`;
await sharp(px, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica">${g}</svg>`) }]).png().toFile(out);
console.log(out, W + 'x' + H);
