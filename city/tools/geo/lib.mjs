// Small 2-D geometry toolbox for the geodata scripts. Points are [x, z] in world metres.
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
export const len = a => Math.hypot(a[0], a[1]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const length = l => { let s = 0; for (let i = 1; i < l.length; i++) s += dist(l[i - 1], l[i]); return s; };
export const r1 = v => Math.round(v * 10) / 10;
export const r2 = v => Math.round(v * 100) / 100;
export const roundPts = l => l.map(p => [r1(p[0]), r1(p[1])]);
export const DEG = Math.PI / 180;

const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, -0.5..0.5, deterministic. */
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v - .5; }

/** Yaw (see ARCHITECTURE.md) that makes model-local -Z point along a true azimuth in degrees (0 = N, 90 = E). */
export const yawOf = azDeg => { let a = -azDeg * DEG; while (a <= -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a; };
/** Azimuth in degrees of a world direction. */
export const azOf = ([dx, dz]) => ((Math.atan2(dx, -dz) / DEG) % 360 + 360) % 360;
/** Model-local (x, z) to world for a site at (cx, cz) with the given yaw. */
export const toWorld = (cx, cz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return ([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]; };

export function inside(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export const area = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
export const centroid = p => { let a = 0, x = 0, z = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]; a += f; x += (p[j][0] + p[i][0]) * f; z += (p[j][1] + p[i][1]) * f; } return [x / (3 * a), z / (3 * a)]; };
export const bbox = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p) { if (x < a) a = x; if (z < b) b = z; if (x > c) c = x; if (z > d) d = z; } return [a, b, c, d]; };
export function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; let t = l2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
/** Nearest point on a polyline: {d, s (arc length), i, t, p, dir, side}; side > 0 = right of travel. */
export function nearest(line, x, z) {
  let best = { d: 1e9 }, s = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1e-9;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, s: s + L * t, i, t, p: [px, pz], dir: [dx / L, dz / L], side: (x - a[0]) * -dz + (z - a[1]) * dx };
    s += L;
  }
  return best;
}
/** Point and direction at arc length s. */
export function at(line, s) {
  for (let i = 1; i < line.length; i++) { const L = dist(line[i - 1], line[i]); if (s <= L || i === line.length - 1) { const d = sub(line[i], line[i - 1]); return { p: add(line[i - 1], d, L ? s / L : 0), dir: [d[0] / (L || 1), d[1] / (L || 1)], i }; } s -= L; }
}
export function resample(line, step) { const L = length(line), n = Math.max(1, Math.round(L / step)), o = []; for (let k = 0; k <= n; k++) o.push(at(line, L * k / n).p); return o; }
/** Centripetal Catmull-Rom through the points, at most `step` metres between samples. */
export function spline(pts, step = 12, closed = false) {
  const n = pts.length; if (n < 3) return resample(pts, step);
  const P = i => closed ? pts[(i % n + n) % n] : i < 0 ? add(pts[0], sub(pts[0], pts[1])) : i >= n ? add(pts[n - 1], sub(pts[n - 1], pts[n - 2])) : pts[i];
  const o = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = [P(i - 1), P(i), P(i + 1), P(i + 2)], t = [0]; for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.sqrt(dist(p[k - 1], p[k])) + 1e-6);
    const m = Math.max(1, Math.ceil(dist(p[1], p[2]) / step));
    for (let k = 0; k < m; k++) {
      const u = t[1] + (t[2] - t[1]) * k / m, L = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));
      const a1 = L(p[0], p[1], t[0], t[1]), a2 = L(p[1], p[2], t[1], t[2]), a3 = L(p[2], p[3], t[2], t[3]);
      o.push(L(L(a1, a2, t[0], t[2]), L(a2, a3, t[1], t[3]), t[1], t[2]));
    }
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}
/** Offset a polyline to its right (d > 0) or left, dropping points that fall into concave corners. */
export function offset(line, d, step = 10, window = 24) {
  const f = typeof d === 'function' ? d : () => d, L = length(line), n = Math.round(L / step), o = [];
  for (let k = 0; k <= n; k++) {
    const s = L * k / n, a = at(line, Math.max(0, s - window)).p, b = at(line, Math.min(L, s + window)).p, u = sub(b, a), l = len(u) || 1, D = f(s, L);
    const p = add(at(line, s).p, [-u[1] / l, u[0] / l], D);
    if (nearest(line, p[0], p[1]).d > Math.abs(D) * .82) o.push(p);
  }
  return o;
}
export function simplify(l, tol) {
  if (l.length < 3) return l;
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1; const st = [[0, l.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = segDist(l[i][0], l[i][1], l[a], l[b]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return l.filter((_, i) => keep[i]);
}
export function segX(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), q = r[0] * s[1] - r[1] * s[0]; if (Math.abs(q) < 1e-9) return null;
  const w = sub(c, a), t = (w[0] * s[1] - w[1] * s[0]) / q, u = (w[0] * r[1] - w[1] * r[0]) / q;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u, p: add(a, r, t) } : null;
}
/** Self-intersections of a closed ring as [i, j, point]. */
export function selfX(ring) {
  const n = ring.length, o = [];
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue; const a = ring[i], b = ring[(i + 1) % n], c = ring[j], d = ring[(j + 1) % n];
    if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) continue;
    const x = segX(a, b, c, d); if (x) o.push([i, j, x.p]);
  }
  return o;
}
/** Remove the small loops of a ring, keeping the longer part. */
export function untangle(ring) { for (let g = 0; g < 200; g++) { const x = selfX(ring); if (!x.length) return ring; const [i, j, p] = x.sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]))[0]; ring = j - i < ring.length / 2 ? [...ring.slice(0, i + 1), p, ...ring.slice(j + 1)] : [p, ...ring.slice(i + 1, j + 1)]; } return ring; }
export const polyOverlap = (A, B) => { const a = bbox(A), b = bbox(B); if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) return false; for (const p of A) if (inside(B, p[0], p[1])) return true; for (const p of B) if (inside(A, p[0], p[1])) return true; for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (segX(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true; return false; };
export const polyDist = (poly, x, z) => { let d = 1e9; for (let i = 0; i < poly.length; i++) d = Math.min(d, segDist(x, z, poly[i], poly[(i + 1) % poly.length])); return d; };
/** Grow a polygon outward by m metres (mitred). */
export function grow(poly, m) {
  const s = Math.sign(area(poly)), n = poly.length;
  return poly.map((p, i) => { const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], u = sub(p, a), v = sub(b, p), lu = len(u) || 1, lv = len(v) || 1, n1 = [u[1] / lu * s, -u[0] / lu * s], n2 = [v[1] / lv * s, -v[0] / lv * s], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return add(p, add(n1, n2), m / Math.max(.5, k)); });
}
