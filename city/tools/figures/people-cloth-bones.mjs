// Movement of what hangs: the skirt (seven chains of two bones round the legs), the open ends of wide sleeves and things carried in the hand.
// A coarse cloth of fourteen points swings round the legs of a clip and is run until it repeats; the bones follow it.
import { add, sub, dot, cross, len, norm, mix3, app, mul, mulT, minrot, turn, clamp, at as place, Ry, rad, atan2, hypot, abs, max, min, I3, axis } from './people-pose.mjs'

export const CHAINS = ['F', 'FL', 'L', 'BL', 'BR', 'R', 'FR']
const STEPS = 8

/** How far the point q has to go along the unit vector u until no part of the capsule a–b lies further out (0 if none does). Fades in over the outer third of the radius. */
function beyond(q, u, a, b, ra, rb) {
  const flat = (p) => { const v = sub(p, q), h = dot(v, u); return [add(v, u, -h), h] }, [pa, ha] = flat(a), [pb, hb] = flat(b), d = sub(pb, pa), t = clamp(-dot(pa, d) / (dot(d, d) || 1e-9)); let far = 0
  for (const k of [t, clamp(t - 0.15), clamp(t + 0.15), 0, 1]) { const r = ra + (rb - ra) * k, m = len(add(pa, d, k)); if (m < r) far = max(far, (ha + (hb - ha) * k + Math.sqrt(r * r - m * m)) * min(1, (r - m) / (0.33 * r))) }
  return max(0, far)
}
/** Pushes the point q (moved in place) out of the capsule a–b with radii ra, rb. Returns the depth. */
function capsule(q, a, b, ra, rb, share = 1) {
  const d = sub(b, a), t = clamp(dot(sub(q, a), d) / dot(d, d)), c = add(a, d, t), r = ra + (rb - ra) * t, v = sub(q, c), l = len(v)
  if (l >= r) return 0
  const n = l > 1e-5 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, -1], k = (r - l) * share
  q[0] += n[0] * k; q[1] += n[1] * k; q[2] += n[2] * k
  return r - l
}

/**
 * poses: one solved pose per frame. o: { fps, loop, speed (air), boxes: [{ min, max }], ground: 0, stiff } → adds the bones skirt*, sleeve* and prop to every pose.
 */
export function hang(rig, poses, o) {
  const { H, T, k: S } = rig, n = poses.length, dt = 1 / o.fps / STEPS, N = CHAINS.length
  const up = CHAINS.map((c) => H['skirt' + c]), mid = CHAINS.map((c) => T['skirt' + c]), low = CHAINS.map((c) => T['skirt' + c + '2'])
  const l1 = up.map((p, i) => len(sub(mid[i], p))), l2 = mid.map((p, i) => len(sub(low[i], p)))
  const ring = (r) => r.map((p, i) => len(sub(r[(i + 1) % N], p))), g1 = ring(mid), g2 = ring(low)
  // The skirt is a tube round both legs: its rest shape turns with the mean direction of the thighs and, below the knee, of the shins. `out` of a chain is its way outwards.
  const radial = up.map((p, i) => { const v = sub(mid[i], H.hips); return norm([v[0], 0, v[2]]) }), DOWN = [0, -1, 0]
  const state = (f) => {
    const q = poses[f], w = {}, h = q.R.hips, along = (a, b, more) => { const v = ['L', 'R'].map((s) => norm(sub(q.P[b + s], q.P[a + s]))); return norm(add(add(v[0], v[1]), DOWN, more)) }
    const d = app(h, DOWN), R1 = mul(minrot(d, along('thigh', 'shin', 0.25)), h), R2 = mul(minrot(d, along('shin', 'foot', 0.5)), h)
    w.A = up.map((p) => place(rig, q, 'hips', p)); w.M = mid.map((p, i) => add(w.A[i], app(R1, sub(p, up[i])))); w.L = low.map((p, i) => add(w.M[i], app(R2, sub(p, mid[i]))))
    w.uA = radial.map((u) => app(R1, u)); w.uL = radial.map((u) => app(R2, u)); w.uM = w.uA.map((u, i) => norm(add(u, w.uL[i])))
    w.legs = ['L', 'R'].map((s) => [q.P['thigh' + s], q.P['shin' + s], q.P['foot' + s], place(rig, q, 'foot' + s, add(H['foot' + s], [0, -0.035 * S, 0.045 * S]))]) // the last one is the heel
    w.seat = ['L', 'R'].map((s) => place(rig, q, 'hips', add(H['thigh' + s], [0, 0.0, 0.055 * S])))
    return w
  }
  const W = poses.map((_, i) => state(i)), blend = (a, b, t) => ({ A: a.A.map((p, i) => mix3(p, b.A[i], t)), M: a.M.map((p, i) => mix3(p, b.M[i], t)), L: a.L.map((p, i) => mix3(p, b.L[i], t)), legs: a.legs.map((l, s) => l.map((p, i) => mix3(p, b.legs[s][i], t))), seat: a.seat.map((p, i) => mix3(p, b.seat[i], t)), uA: a.uA.map((p, i) => norm(mix3(p, b.uA[i], t))), uM: a.uM.map((p, i) => norm(mix3(p, b.uM[i], t))), uL: a.uL.map((p, i) => norm(mix3(p, b.uL[i], t))) })
  let P = W[0].M.map((p) => [...p]), Q = W[0].L.map((p) => [...p]), vP = P.map(() => [0, 0, 0]), vQ = Q.map(() => [0, 0, 0])
  const cl = S * (o.close ?? 1), r1 = 0.104 * cl, r2 = 0.09 * cl, r3 = 0.072 * cl, r4 = 0.062 * cl, stiff = o.stiff ?? 0.012
  const push = (q, u, w) => { let d = 0; for (const [a, b, c, h] of w.legs) d = max(d, beyond(q, u, a, b, r1, r2), beyond(q, u, b, c, r2, r3), beyond(q, u, c, h, r3, r4)); return d }
  const out = (q, u, w) => {
    const d = push(q, u, w) * 0.5; for (let c = 0; c < 3; c++) q[c] += u[c] * d
    for (const a of w.seat) capsule(q, a, add(a, [0, 0.01, 0]), 0.105 * S, 0.105 * S)
    for (const b of o.boxes ?? []) if (q[0] > b.min[0] && q[0] < b.max[0] && q[1] > b.min[1] && q[1] < b.max[1] && q[2] > b.min[2] && q[2] < b.max[2]) {
      const up = b.max[1] - q[1], front = q[2] - b.min[2]
      if (up <= front * 1.5) q[1] += up; else q[2] -= front
    }
    const g = (o.ground ?? 0) + 0.012; if (q[1] < g) q[1] = g
  }
  // Points between two of the free ones feel the legs too and pass the push on.
  const between = (a, b, ua, ub, w, t, ka = 1, kb = 1) => { const q = mix3(a, b, t), s = [...q]; out(q, norm(mix3(ua, ub, t)), w); const d = sub(q, s), m = (1 - t) ** 2 * ka + t * t * kb || 1; for (let c = 0; c < 3; c++) { a[c] += (d[c] * (1 - t) * ka) / m; b[c] += (d[c] * t * kb) / m } }
  // The same for points inside a panel of the lower skirt (a lifted heel meets the cloth there, above the hem and between two chains).
  const INNER = [0.3, 0.5, 0.7, 0.85].flatMap((s) => [0, 0.2, 0.4, 0.6, 0.8].map((t) => [s, t]))
  const panel = (p, r, w, i, s, t) => { const j = (i + 1) % N; return [mix3(mix3(p[i], p[j], t), mix3(r[i], r[j], t), s), norm(mix3(mix3(w.uM[i], w.uM[j], t), mix3(w.uL[i], w.uL[j], t), s))] }
  const inside = (p, r, w, i, s, t) => {
    const j = (i + 1) % N, [q, u] = panel(p, r, w, i, s, t), d = push(q, u, w) * 0.7; if (!d) return
    const g = [[p[i], (1 - s) * (1 - t)], [p[j], (1 - s) * t], [r[i], s * (1 - t)], [r[j], s * t]], m = g.reduce((a, x) => a + x[1] * x[1], 0)
    for (const [x, k] of g) for (let c = 0; c < 3; c++) x[c] += (u[c] * d * k) / m
  }
  const link = (a, b, l, ka, kb, slack = 0) => { const d = sub(b, a), D = len(d) || 1e-6, e = D > l ? D - l : D < l * (1 - slack) ? D - l * (1 - slack) : 0; if (!e) return; const s = e / D / (ka + kb); for (let c = 0; c < 3; c++) { a[c] += d[c] * s * ka; b[c] -= d[c] * s * kb } }
  const loops = o.loop === false ? 1 : max(3, Math.ceil((4 * o.fps) / n)), settle = o.loop === false ? 60 : 0, save = []
  for (let f = -settle; f < loops * n; f++) {
    const a = W[f < 0 ? 0 : f % n], b = W[f < 0 ? 0 : o.loop === false ? min(f + 1, n - 1) : (f + 1) % n]
    if (f >= (loops - 1) * n) save.push({ P: P.map((p) => [...p]), Q: Q.map((p) => [...p]) })
    for (let s = 0; s < STEPS; s++) {
      const w = blend(a, b, (s + 1) / STEPS), P0 = P.map((p) => [...p]), Q0 = Q.map((p) => [...p])
      const drag = Math.exp(-(o.drag ?? 5) * dt), air = [0, 0, (o.speed ?? 0) * 0.35]
      for (const [X, V] of [[P, vP], [Q, vQ]]) for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { V[i][c] = air[c] + (V[i][c] - air[c]) * drag - (c === 1 ? 9.81 * dt : 0); X[i][c] += V[i][c] * dt }
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < N; i++) {
          // The cut of the skirt pulls gently towards its rest shape.
          for (let c = 0; c < 3; c += 2) { P[i][c] += (w.M[i][c] - P[i][c]) * stiff; Q[i][c] += (w.L[i][c] - w.M[i][c] + P[i][c] - Q[i][c]) * stiff * 0.7 }
          link(w.A[i], P[i], l1[i], 0, 1, 0.02); link(P[i], Q[i], l2[i], 1, 1, 0.02)
        }
        for (let i = 0; i < N; i++) { const j = (i + 1) % N; link(P[i], P[j], g1[i] * (o.full ?? 1.25), 1, 1, 0.8); link(Q[i], Q[j], g2[i] * (o.full ?? 1.25) * 1.05, 1, 1, 0.8) }
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N
          for (const t of [0.45, 0.75]) between([...w.A[i]], P[i], w.uA[i], w.uM[i], w, t, 0, 1)
          out(P[i], w.uM[i], w); between(P[i], Q[i], w.uM[i], w.uL[i], w, 0.4); between(P[i], Q[i], w.uM[i], w.uL[i], w, 0.75); out(Q[i], w.uL[i], w)
          for (const t of [0.25, 0.5, 0.75]) { between(P[i], P[j], w.uM[i], w.uM[j], w, t); between(Q[i], Q[j], w.uL[i], w.uL[j], w, t) }
        }
      }
      for (const [X, X0, V] of [[P, P0, vP], [Q, Q0, vQ]]) for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) V[i][c] = clamp((X[i][c] - X0[i][c]) / dt, -4, 4)
    }
  }
  // The springs pull the cloth back a little after every push. A last pass per frame, without them, lays it over the legs; only the lengths of the chains hold.
  save.forEach(({ P: p, Q: r }, f) => {
    const w = W[f]
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; out(p[i], w.uM[i], w); between(p[i], r[i], w.uM[i], w.uL[i], w, 0.6); out(r[i], w.uL[i], w); for (const t of [0.2, 0.4, 0.6, 0.8]) { between(p[i], p[j], w.uM[i], w.uM[j], w, t); between(r[i], r[j], w.uL[i], w.uL[j], w, t) } for (const [s, t] of INNER) inside(p, r, w, i, s, t) }
      for (let i = 0; i < N; i++) { link(w.A[i], p[i], l1[i], 0, 1, 0.02); link(p[i], r[i], l2[i], 0.3, 1, 0.02) }
    }
  })
  // Bones along the chains
  poses.forEach((q, f) => {
    const { P: p, Q: r } = save[f], w = W[f]
    CHAINS.forEach((c, i) => {
      const h = q.R.hips, a = app(h, sub(mid[i], up[i])), d = sub(p[i], w.A[i]), R1 = mul(minrot(a, d), h), a2 = app(h, sub(low[i], mid[i])), R2 = mul(minrot(a2, sub(r[i], p[i])), h)
      q.R['skirt' + c] = R1; q.P['skirt' + c] = w.A[i]; q.R['skirt' + c + '2'] = R2; q.P['skirt' + c + '2'] = add(w.A[i], app(R1, sub(mid[i], up[i])))
    })
  })
  sleeves(rig, poses, o)
  // How far a leg still stands out of the skirt, for the checks: on a net of points between the chains, down to the knee and to the ankle.
  let deep = 0, hem = 0
  for (let f = 0; f < n; f++) { const { P: p, Q: r } = save[f], w = W[f]; for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) { const j = (i + 1) % N, t = k / 5, um = norm(mix3(w.uM[i], w.uM[j], t)), ul = norm(mix3(w.uL[i], w.uL[j], t)); deep = max(deep, push(mix3(p[i], p[j], t), um, w)); hem = max(hem, push(mix3(r[i], r[j], t), ul, w)) } }
  for (let f = 0; f < n; f++) for (let i = 0; i < N; i++) for (const [s, t] of INNER) hem = max(hem, push(...panel(save[f].P, save[f].Q, W[f], i, s, t), W[f]))
  deep = [deep, hem]
  return deep
}

function sleeves(rig, poses, o) {
  const n = poses.length
  for (const s of ['L', 'R']) {
    const b = 'sleeve' + s, root = poses.map((q) => place(rig, q, 'twist' + s, rig.H[b])), L = 0.2 * rig.k
    // A pendulum at the forearm; the bone keeps the yaw of the forearm and hangs down.
    let p = add(root[0], [0, -L, 0]), v = [0, 0, 0]
    const loops = o.loop === false ? 1 : max(2, Math.ceil((3 * o.fps) / n)), dt = 1 / o.fps / 4
    for (let f = 0; f < loops * n; f++) {
      const a = root[f % n], c = root[o.loop === false ? min(f + 1, n - 1) : (f + 1) % n]
      const i = f - (loops - 1) * n
      if (i >= 0) {
        const q = poses[i], m = q.R['twist' + s], d = norm(sub(p, a)), rest = [0, -1, 0]
        const hinge = app(m, [1, 0, 0]), yaw = atan2(-hinge[2], hinge[0]) / rad, down = mul(minrot(rest, d), Ry(yaw))
        q.R[b] = down; q.P[b] = a
      }
      for (let k = 0; k < 4; k++) {
        const w = mix3(a, c, (k + 1) / 4), p0 = p
        v = v.map((x, i) => x * Math.exp(-7 * dt) - (i === 1 ? 9.81 * dt : 0)); p = add(p, v, dt)
        p = add(w, norm(sub(p, w)), L); v = sub(p, p0).map((x) => x / dt)
      }
    }
  }
}
