// Does a stop lie behind walls that are drawn from outside only, for example within a tower without rooms?
// node tools/behind.mjs [x,y,z …]     from every stop, or from points in the world: the share of 48 sight lines that first meet the back of a surface.
// Good places have up to about 15 %; more than 30 % is a fault.
import { world, ids, open, toWorld } from './scene.mjs'
const points = process.argv.slice(2).map((a) => a.split(',').map(Number)), which = ids(), W = await world(which), T = W.THREE, inv = new T.Matrix4(), ray = new T.Ray(), res = []
const look = (E, name) => {
  let back = 0, hit = 0
  const near = W.objects.filter((o) => o.min[0] < E[0] + 40 && o.max[0] > E[0] - 40 && o.min[2] < E[2] + 40 && o.max[2] > E[2] - 40)
  for (let k = 0; k < 48; k++) {
    const a = (k * Math.PI) / 8 + (k >> 4) * 0.13, up = [0, 0.35, 0.8][k >> 4], d = new T.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), -Math.cos(a) * Math.cos(up)); let best = 40, side = 0
    for (const o of near) {
      const mesh = W.ready(o.mesh); o.inv ??= inv.set(...o.m, 0, 0, 0, 1).invert().clone()
      ray.origin.set(...E).applyMatrix4(o.inv); const e = new T.Vector3(E[0] + d.x, E[1] + d.y, E[2] + d.z).applyMatrix4(o.inv), unit = e.distanceTo(ray.origin); ray.direction.copy(e).sub(ray.origin).normalize()
      const h = mesh.bvh.raycastFirst(ray, T.DoubleSide, 0, best * unit); if (!h) continue
      best = h.distance / unit; const det = o.m[0] * (o.m[5] * o.m[10] - o.m[6] * o.m[9]) - o.m[1] * (o.m[4] * o.m[10] - o.m[6] * o.m[8]) + o.m[2] * (o.m[4] * o.m[9] - o.m[5] * o.m[8])
      const [A, B, C] = [0, 1, 2].map((c) => new T.Vector3().fromArray(o.mesh.pos, o.mesh.idx[h.faceIndex * 3 + c] * 3)); side = Math.sign(B.sub(A).cross(C.sub(A)).dot(ray.direction)) * Math.sign(det)
    }
    if (side) { hit++; if (side > 0) back++ }
  }
  res.push([back / 48, hit, name])
}
for (const p of points) look([p[0], p[1] + 1.64, p[2]], p.join(', '))
if (!points.length)
  for (const id of which) {
    const f = open(id), w = toWorld(f.site)
    for (const [i, s] of (f.head.stops ?? []).entries()) { const q = w(s.x, s.y, s.z); look([q[0], q[1] + 1.64, q[2]], `${id} ${i} ${s.title}`) }
  }
res.sort((a, b) => b[0] - a[0])
const bad = res.filter((r) => r[0] > 0.3)
for (const r of bad.length ? bad : res.slice(0, 3)) console.log(`${bad.length ? 'PROBLEM ' : ''}${(r[0] * 100).toFixed(0)} % backs of walls, ${r[1]} of 48 sight lines meet something: ${r[2]}`)
console.log(`${res.length} places, ${bad.length} behind walls`)
if (bad.length) process.exitCode = 1
