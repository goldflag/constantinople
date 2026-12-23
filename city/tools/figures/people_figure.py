"""Puts a dressed person together: visible skin, hair, clothes and shoes as parts with texture coordinates, tint, dye slot and bone weights."""
import json, os, subprocess, tempfile, struct
import numpy as np
import people_body as B, people_clothes as C, people_heads as HD, people_raw as raw
from people_clothes import smooth, norm

MAT = {n: i for i, n in enumerate('skinMan skinOld skinWoman skinOldWoman skinChild hair fuzz wool linen homespun silkRoundels silkLeaves braid leather quilt lamellar steel wicker wood clay straw fleece gold plain'.split())}
DYE = dict(none=0, skin=1, hair=2, main=3, second=4, cloak=5, leather=6, coat=7)
IX = B.IX

def normals(P, tri):
    n = np.zeros_like(P)
    f = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    for c in range(3):
        np.add.at(n, tri[:, c], f)
    return norm(n)

def quads_to_tris(q, uv):
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    u = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]])
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    return t[ok], u[ok]

CLOTHS = {'wool', 'linen', 'homespun', 'silkRoundels', 'silkLeaves', 'braid', 'quilt', 'leather'}

def soiled(hem=0.5, amount=0.5, all_=0.12, seed=1, reach=0.28):
    """Dust and mud: more towards the ground and the hem, in clouds. Returns a function of points."""
    r = np.random.default_rng(seed); K = r.normal(0, 1, (10, 3)) * np.array([[9.0]] * 5 + [[26.0]] * 5); F = r.uniform(0, 6.28, 10)
    def f(P):
        n = np.sin(P @ K.T + F) @ np.array([0.3] * 5 + [0.17] * 5)
        a = amount * smooth(hem + reach, hem, P[:, 1] + 0.05 * n) * (0.75 + 0.3 * n) + all_ * smooth(0.1, 0.9, n)
        a = np.clip(a, 0, 0.8)[:, None]
        return (1 - a) + a * np.array([0.56, 0.47, 0.37])
    return f

class Figure:
    def __init__(self, body, seed=1):
        self.body, self.parts, self.rng, self.soil = body, [], np.random.default_rng(seed), None
    def add(self, name, P, tri, uvc, W, mat, dye='none', col=(255, 255, 255), nor=None, share=1.0, shade=True, keep=(1, 1, 1, 1), **more):
        """uvc: texture coordinates per corner (t, 3, 2) or per point (n, 2). col: one colour or one per point (0-255). share: how many triangles it should get."""
        tri = np.asarray(tri)
        if len(tri) == 0:
            return
        nor = normals(P, tri) if nor is None else nor
        if np.ndim(uvc) == 2:
            uvc = np.asarray(uvc)[tri]
        key = np.concatenate([tri.reshape(-1, 1).astype(float), np.round(uvc.reshape(-1, 2), 5)], 1)
        u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        v = u[:, 0].astype(int)
        col = np.broadcast_to(np.asarray(col, float), (len(P), 3))
        if self.soil is not None and mat in CLOTHS:
            col = col * self.soil(P)
        self.parts.append(dict(name=name, P=P[v], N=nor[v], uv=u[:, 1:], tri=inv.reshape(-1, 3), W=W[v], mat=MAT[mat], dye=DYE[dye] if isinstance(dye, str) else dye, col=col[v].copy(), share=share, shade=shade, keep=list(keep), more=more))
    def hide(self, inner, outer, tool, reach=0.16, cone=0.62, keep=0.88, spare=None, arms=False):
        """Takes away what lies under other garments: triangles of the parts `inner` (names begin like this) that the parts `outer` cover in a wide cone. arms: sleeves stay whole, because arms come out from under a veil or cloak."""
        out = [p for p in self.parts if p['name'].startswith(tuple(outer)) and '-in' not in p['name']]
        base = np.concatenate([p['P'] for p in out]); at = np.cumsum([0] + [len(p['P']) for p in out])
        tri = np.concatenate([p['tri'] + a for p, a in zip(out, at)])
        gone = 0
        for p in self.parts:
            if not p['name'].startswith(tuple(inner)) or any(p is o for o in out):
                continue
            N = -p['N'] if '-in' in p['name'] else p['N']
            with tempfile.TemporaryDirectory() as t:
                n = len(p['P'])
                raw.write(t + '/a', pos=np.concatenate([p['P'], base]).astype('f4'), nor=np.concatenate([N, np.zeros_like(base)]).astype('f4'), tri=(tri + n).astype('i4'), reach=reach, rays=40, cone=cone)
                subprocess.run([tool, t + '/a', t + '/b'], check=True)
                f = open(t + '/b', 'rb').read()
            c = np.frombuffer(f, '<f4', offset=4 + struct.unpack('<I', f[:4])[0])[:n]
            m = (c[p['tri']] >= keep).all(1)
            if spare is not None and p["name"].startswith(("head", "tunic")):
                m &= ~spare(p['P'][p['tri']].mean(1))
            if arms and p['name'].startswith('tunic'):
                m &= p['W'][:, [IX[a + s] for s in 'LR' for a in ('forearm', 'twist', 'hand', 'sleeve')]].sum(1)[p['tri']].mean(1) < 0.25
            gone += int(m.sum()); p['tri'] = p['tri'][~m]
        self.parts = [p for p in self.parts if len(p['tri'])]
        return gone

    def sink(self, inner, outer, tool, depth=0.022, reach=0.09, rings=5, top=(0.90, 1.0)):
        """Draws garments in where another one lies over them, so that no fold of theirs comes through it. Parts cut from the same cloth move together.
        Only the skirts (up to the height `top`): higher up the body itself is under them."""
        out = [p for p in self.parts if p['name'].startswith(tuple(outer))]
        base = np.concatenate([p['P'] for p in out]); at = np.cumsum([0] + [len(p['P']) for p in out])
        tri = np.concatenate([p['tri'] + a for p, a in zip(out, at)])
        cloths = {}
        for p in self.parts:
            if p['name'].startswith(tuple(inner)) and not any(p is o for o in out):
                cloths.setdefault((len(p['P']), round(float(p['P'].sum()), 6)), []).append(p)
        for ps in cloths.values():
            P, N, n = ps[0]['P'], ps[0]['N'], len(ps[0]['P']); t = np.concatenate([p['tri'] for p in ps])
            with tempfile.TemporaryDirectory() as d:  # seen from 3 cm further in: what already pokes out counts as covered too
                raw.write(d + '/a', pos=np.concatenate([P - N * 0.03, base]).astype('f4'), nor=np.concatenate([N, np.zeros_like(base)]).astype('f4'), tri=(tri + n).astype('i4'), reach=reach, rays=24, cone=0.8)
                subprocess.run([tool, d + '/a', d + '/b'], check=True)
                f = open(d + '/b', 'rb').read()
            c = smooth(0.35, 0.8, np.frombuffer(f, '<f4', offset=4 + struct.unpack('<I', f[:4])[0])[:n].astype(float))
            e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
            for _ in range(rings):
                m = c.copy(); np.maximum.at(m, e[:, 0], c[e[:, 1]]); c = m
            deg = np.maximum(np.bincount(e[:, 0], minlength=n), 1)
            for _ in range(rings):
                c = 0.5 * c + 0.5 * np.bincount(e[:, 0], c[e[:, 1]], minlength=n) / deg
            new = P - N * (depth * c * (1 - smooth(*top, P[:, 1])))[:, None]
            for p in ps:
                p['P'] = new

    def collar(self, names, outer, above, reach, spare):
        """Takes away the neck of a garment that ends at the same height as the neck of a cloak over it. spare(points): where the cloak is open."""
        Q = np.concatenate([p['P'] for p in self.parts if p['name'].startswith(outer)]); Q = Q[Q[:, 1] > above - 2 * reach]
        for p in self.parts:
            if p['name'].startswith(tuple(names)):
                c = p['P'][p['tri']].mean(1); i = np.where((c[:, 1] > above) & ~spare(c))[0]
                if len(i):
                    near = np.array([((Q - x) ** 2).sum(1).min() < reach * reach for x in c[i]]); keep = np.ones(len(c), bool); keep[i[near]] = False; p['tri'] = p['tri'][keep]
        self.parts = [p for p in self.parts if len(p['tri'])]
    def drop(self, names, bones):
        """Takes away the triangles of some parts that hang on these bones."""
        b = [IX[n] for n in bones]
        for p in self.parts:
            if p['name'].startswith(tuple(names)):
                p['tri'] = p['tri'][~(p['W'][:, b].sum(1) > 0.5)[p['tri']].any(1)]
        self.parts = [p for p in self.parts if len(p['tri'])]
    def facing(self):
        """Names of garments that lie inside out: their normals point towards the middle of the body."""
        bad = []
        for p in self.parts:
            if not p['name'].startswith(('tunic', 'cloak', 'veil', 'phelonion', 'cuirass', 'apron', 'belt', 'hat', 'hair', 'beard', 'head', 'hose', 'shoes')) or p['name'].endswith(('locks', 'end', 'mid', 'strap', 'in')):
                continue
            t, P = p['tri'], p['P']; n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); mid = P[t].mean(1)
            # against the nearest bone line of the body: trunk for most, arms and legs where the weights say so
            b = p['W'][t[:, 0]].argmax(1); H = np.array([self.body.H[k] for k in IX]); T = np.array([self.body.T[k] for k in IX])
            limb = np.isin(b, [IX[a + s] for s in 'LR' for a in ('upperarm', 'forearm', 'twist', 'thigh', 'shin', 'foot')])
            h = np.where(limb[:, None], H[b], [0, 0, H[IX['chest']][2]]); a = np.where(limb[:, None], T[b] - H[b], [0, 1.0, 0]); a = norm(a)
            r = mid - h; r = r - (r * a).sum(1, keepdims=True) * a
            if (n * norm(r)).sum() < 0:
                bad.append(p['name'])
        return bad
    def write(self, path, tool, reach=0.10, **head):
        """Shades the folds and writes everything for people.mjs."""
        off, P, N, T, info = 0, [], [], [], []
        for p in self.parts:
            P.append(p['P']); N.append(p['N']); T.append(p['tri'] + off)
            info.append(dict(name=p['name'], v=[off, off + len(p['P'])], share=p['share'], keep=p['keep'], **p['more']))
            off += len(p['P'])
        P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T)
        with tempfile.TemporaryDirectory() as t:
            raw.write(t + '/a', pos=P.astype('f4'), nor=N.astype('f4'), tri=T.astype('i4'), reach=reach, rays=48)
            subprocess.run([tool, t + '/a', t + '/b'], check=True)
            f = open(t + '/b', 'rb').read()
            ao = np.frombuffer(f, '<f4', offset=4 + struct.unpack('<I', f[:4])[0]).astype(float)
        e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])  # no single dark points: a fold is dark along its length
        ao = np.maximum(ao, np.bincount(e[:, 0], ao[e[:, 1]], minlength=off) / np.maximum(np.bincount(e[:, 0], minlength=off), 1) - 0.12)
        col = np.concatenate([p['col'] for p in self.parts])
        sh = np.concatenate([np.full(len(p['P']), 1.0 if p['shade'] else 0.0) for p in self.parts])
        k = 1 - sh * 0.62 * (1 - np.clip(ao * 1.12, 0, 1)) ** 0.9
        col = np.clip(col * k[:, None], 0, 255)
        W = np.concatenate([p['W'] for p in self.parts])
        o = np.argsort(-W, 1)[:, :4]
        at = np.concatenate([[0], np.cumsum([len(p['tri']) for p in self.parts])]) * 3
        for i, x in enumerate(info):
            x['i'] = [int(at[i]), int(at[i + 1])]
        cat = lambda k: np.concatenate([np.full(len(p['P']), p[k]) for p in self.parts])
        raw.write(path, pos=P, nor=N, uv=np.concatenate([p['uv'] for p in self.parts]), mat=cat('mat').astype(np.uint8), dye=cat('dye').astype(np.uint8), col=np.round(col).astype(np.uint8),
                  bone=o.astype(np.uint8), weight=np.take_along_axis(W, o, 1), idx=T, parts=info, **head)
        return len(P), len(T)

# ---------------------------------------------------------------- bodies
class Person:
    """One shaped body in the rest pose of a rig, with everything needed to dress it."""
    def __init__(self, base, weights, rig, shape, rigname='human'):
        self.b, self.rigname = base, rigname
        self.P, self.H, self.T, self.scale = B.pose(base, B.shape(base, shape), weights, (rig['H'], rig['T']))
        self.W, self.tall, self.k = weights, rig['tall'], rig['tall'] / 1.7
        # Lips closed: some faces of the base come with an open mouth. 520 and 523 are the middle of the upper and of the lower lip where they touch.
        o, w = self.H['jaw'], weights[:, IX['jaw']]
        gap = self.P[520, 1] - self.P[523, 1] - 0.0002
        t = np.clip(gap / (w[523] * (o[2] - self.P[523, 2])), 0, 0.3) * w
        y, z = self.P[:, 1] - o[1], self.P[:, 2] - o[2]
        self.P[:, 1], self.P[:, 2] = o[1] + y * np.cos(t) - z * np.sin(t), o[2] + y * np.sin(t) + z * np.cos(t)
        self.names = HD.islands(base)
        self.uv = HD.atlas_uv(base, self.names)
        s = base.grp == base.groups['body']
        self.tri = quads_to_tris(base.f[s], self.uv[s])[0]
        self.N = normals(self.P, quads_to_tris(base.f, self.uv)[0])
        self.lm = HD.landmarks(base, self.P)
        used = np.unique(self.tri)
        remap = np.full(len(self.P), -1); remap[used] = np.arange(len(used))
        self.body = C.Body(self.P[used], remap[self.tri], weights[used], self.H, self.T, self.tall)
        self.used = used
    def faces(self, names, where=None):
        m = np.isin(self.names, names)
        if where is not None:
            m &= where(self.P)[self.b.f].any(1)
        return self.b.f[m], self.uv[m]
    def skin(self, fig, mat, neck, wrist, leg=None, feet=False, share=(1.0, 0.36, 0.3), tint=(255, 255, 255)):
        """Visible skin: head down to `neck` (height), hands up to `wrist` (metres above the wrist joint), legs below `leg`."""
        q, uv = self.faces(['head'])
        tr, tuv = self.faces(['trunk'], lambda P: (P[:, 1] > neck) & (np.abs(P[:, 0]) < 0.16 * self.k))
        q, uv = np.concatenate([q, tr]), np.concatenate([uv, tuv])
        t, u = quads_to_tris(q, uv)
        fig.add('head', self.P, t, u, self.W, mat, 'skin', col=tint, nor=self.N, share=share[0], weld=1)
        m, mu = self.faces(['mouth'])
        t, u = quads_to_tris(m, mu)
        fig.add('mouth', self.P, t, u, self.W, mat, 'skin', col=(150, 60, 55), nor=self.N, share=0.02, keep=(1, 0, 0, 0))
        for s in 'RL':
            wj, e = self.T['twist' + s], self.H['forearm' + s]
            d = norm(e - wj)
            q, uv = self.faces(['hand' + s])
            tr, tuv = self.faces(['trunk'], lambda P: (((P - wj) @ d) < wrist) & (np.linalg.norm(P - wj, axis=1) < wrist + 0.09 * self.k) & (self.W[:, [IX[a + s] for a in ('upperarm', 'forearm', 'twist', 'hand')]].sum(1) > 0.6))
            t, u = quads_to_tris(np.concatenate([q, tr]), np.concatenate([uv, tuv]))
            deep = (self.P - wj) @ d; axis = wj + deep[:, None] * d; near = (np.linalg.norm(self.P - axis, axis=1) < 0.09 * self.k) & (deep < 0.32 * self.k)
            P = np.where(near[:, None], axis + (self.P - axis) * (1 - 0.15 * smooth(0.035 * self.k, 0.075 * self.k, deep))[:, None], self.P)  # a little thinner in the sleeve, so that nothing comes through it
            fig.add('hand' + s, P, t, u, self.W, mat, 'skin', nor=self.N, share=share[1] / 2)
        if feet:
            for s in 'RL':
                q, uv = self.faces(['foot' + s])
                t, u = quads_to_tris(q, uv)
                fig.add('foot' + s, self.P, t, u, self.W, mat, 'skin', nor=self.N, share=share[2] / 2)
        if leg:
            q, uv = self.faces(['trunk'], lambda P: P[:, 1] < leg)
            t, u = quads_to_tris(q, uv)
            fig.add('legs', self.P, t, u, self.W, mat, 'skin', nor=self.N, share=0.2, keep=(1, 1, 1, 1))
        for i, (p, uv, t, c, r) in enumerate(HD.eyes(self.b, self.P, self.W)):
            W = np.zeros((len(p), 48)); W[:, IX['head']] = 1
            fig.add('eye' + 'LR'[i], p, t, uv, W, mat, 'none', share=0.05, shade=False, keep=(1, 0.35, 0, 0), col=(205, 200, 195))
    def tights(self, where, grow):
        """The smooth cover of legs and feet of the base mesh, moved outwards."""
        q = self.b.f[self.b.grp == self.b.groups['helper-tights']]
        P = self.P.copy()
        t = quads_to_tris(q, np.zeros((len(q), 4, 2)))[0]
        n = normals(P, t)
        P = P + n * (grow(P) if callable(grow) else grow)[..., None] if callable(grow) else P + n * grow
        keep = where(self.P)[q].all(1)
        return P, q[keep], n
    def hose(self, fig, mat='wool', dye='second', low=0.05, high=0.62, col=(255, 255, 255), grow=0.003, wrap=False):
        """Tight cloth legs."""
        g = lambda P: grow - 0.012 * smooth(high * self.k - 0.05, high * self.k, P[:, 1])
        P, q, n = self.tights(lambda P: (P[:, 1] < high * self.k) & (P[:, 1] > low * self.k) & (np.abs(P[:, 0]) < 0.25 * self.k), g)
        uv = self.leg_uv(P, q)
        t, u = quads_to_tris(q, uv)
        fig.add('hose', P, t, u, self.W, mat, dye, col=col, share=0.34)
    def leg_uv(self, P, q):
        """Round the leg and up."""
        side = np.where(P[:, 0] > 0, 1, -1)
        cx = np.where(side > 0, self.H['shinR'][0], self.H['shinL'][0])
        cz = np.interp(P[:, 1], [0.05, 0.5], [self.H['footR'][2], self.H['shinR'][2]])
        a = np.arctan2((P[:, 0] - cx) * side, P[:, 2] - cz) / (2 * np.pi)  # seam at the back
        u = a[q]
        u = np.where(u - u[:, :1] > 0.5, u - 1, np.where(u - u[:, :1] < -0.5, u + 1, u))
        return np.stack([u * 0.36 * self.k, P[q][:, :, 1]], -1)
    def shoes(self, fig, top=0.13, mat='leather', dye='leather', col=(255, 255, 255), thick=0.004, share=0.3, loose=0.0):
        """Turnshoes or low boots of soft leather with a thin flat sole."""
        k = self.k
        P, q, n = self.tights(lambda P: P[:, 1] < top * k + 0.02, lambda P: thick + loose * smooth(0.07 * k, top * k, P[:, 1]))
        P[:, 1] = np.where((n[:, 1] < -0.35) & (P[:, 1] < 0.022), 0.0, np.maximum(P[:, 1], 0.0005))
        t = quads_to_tris(q, np.zeros((len(q), 4, 2)))[0]
        # A little rim where the shoe ends
        e = np.sort(np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]), 1)
        uq, cnt = np.unique(e, axis=0, return_counts=True)
        rim = np.unique(uq[cnt == 1])
        P[rim] += n[rim] * 0.0015
        uv = np.stack([P[q][:, :, 2] + P[q][:, :, 0] * 0.3, P[q][:, :, 1]], -1)
        t, u = quads_to_tris(q, uv)
        shade = np.where(P[:, 1:2] < 0.004, 0.55, 1.0) * np.asarray(col, float)
        fig.add('shoes', P, t, u, self.W, mat, dye, col=shade, share=share)

# ---------------------------------------------------------------- weights of clothes
def nearest_weights(P, Q, W, k=5):
    out = np.zeros((len(P), W.shape[1]))
    for i in range(0, len(P), 1500):
        d = ((P[i:i + 1500, None] - Q[None]) ** 2).sum(-1)
        j = np.argpartition(d, k, 1)[:, :k]
        w = 1 / (np.take_along_axis(d, j, 1) + 1e-6)
        out[i:i + 1500] = (W[j] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)
    return out

def spread(W, tri, times=6, hold=None):
    """Evens weights out along the cloth."""
    e = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0)
    cnt = np.zeros(len(W)); np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
    for _ in range(times):
        S = np.zeros_like(W); np.add.at(S, e[:, 0], W[e[:, 1]]); np.add.at(S, e[:, 1], W[e[:, 0]])
        N = 0.5 * W + 0.5 * S / np.maximum(cnt, 1)[:, None]
        W = N if hold is None else np.where(hold[:, None], W, N)
    return W

def skirt_weights(P, H, T, k, full=None):
    """Weights of cloth hanging from the hips on the skirt bones. full: how much it follows them at each height (default: from the hips down)."""
    c = H['hips']
    a = np.degrees(np.arctan2(-(P[:, 0] - c[0]) / 1.12, -(P[:, 2] - c[2]))) % 360
    deg = [d for _, d in B.SKIRT] + [360]
    W = np.zeros((len(P), 48))
    top, knee = H['skirtF'][1], T['skirtF'][1]
    f = smooth(top + 0.02 * k, top - 0.17 * k, P[:, 1]) if full is None else full
    low = smooth(knee + 0.08 * k, knee - 0.09 * k, P[:, 1])
    for i in range(7):
        j = (i + 1) % 7
        m = (a >= deg[i]) & (a < deg[i + 1])
        t = smooth(0, 1, (a[m] - deg[i]) / (deg[i + 1] - deg[i]))
        for n, w in ((B.SKIRT[i][0], 1 - t), (B.SKIRT[j][0], t)):
            W[m, IX['skirt' + n]] += w * (1 - low[m]); W[m, IX['skirt' + n + '2']] += w * low[m]
    return W, f

def cloth_weights(person, cloth, D, wide=False):
    """Weights of a draped tunic."""
    b, k, H, T = person.body, person.k, person.H, person.T
    rest = np.concatenate(cloth.P)
    part = cloth.get('part', 1).astype(int)
    W = np.zeros((len(D), 48))
    hands = b.W[:, [IX[n + s] for s in 'LR' for n in ('hand', 'fingers', 'fingertips', 'thumb')]].sum(1) > 0.4
    head = b.head > 0.6
    arms = b.arm['L'] + b.arm['R']
    sets = {0: ~hands & ~head, 1: (arms < 0.5) & ~head, 2: (b.arm['R'] > 0.4) & ~hands, 3: (b.arm['L'] > 0.4) & ~hands}
    for p, m in sets.items():
        i = part == p
        if i.any():
            w = b.W.copy()
            if p == 1:  # no leg weights above: the skirt bones take over
                w[:, [IX['thighL'], IX['thighR'], IX['shinL'], IX['shinR']]] = 0
                w[w.sum(1) < 1e-6, IX['hips']] = 1
                w /= w.sum(1, keepdims=True)
            W[i] = nearest_weights(D[i], b.P[m], w[m])
    S, f = skirt_weights(D, H, T, k)
    f = np.where(part == 1, f, 0)
    W = W * (1 - f[:, None]) + S * f[:, None]
    if wide:
        for s, p in (('R', 2), ('L', 3)):
            i = part == p
            el, wr = H['forearm' + s], T['twist' + s]
            ax = norm(wr - el)
            rel = D[i] - el
            t = rel @ ax
            off = rel - t[:, None] * ax
            hangs = smooth(0.05 * k, 0.24 * k, t) * smooth(0.02 * k, 0.11 * k, off[:, 2] + 0.35 * np.linalg.norm(off, axis=1))
            W[i] *= (1 - 0.85 * hangs)[:, None]; W[i, IX['sleeve' + s]] += 0.85 * hangs
    W = spread(W, cloth.tris(), 8)
    return W / W.sum(1, keepdims=True)

def add_tunic(fig, person, cloth, D, mat, dye, name='tunic', share=1.6, col=(255, 255, 255), wide=False, trims=None, lining=0.22, W=None, thick=0.0022):
    """Outer side and woven bands (the city draws both faces of cloth). trims: { 'hem': (rows, material, dye), 'cuff': …, 'neck': … }"""
    q, uv, pn = np.concatenate(cloth.quads), np.concatenate(cloth.uv), np.concatenate(cloth.panel)
    W = cloth_weights(person, cloth, D, wide) if W is None else W
    tri = cloth.tris()
    n = normals(D, tri)
    row = cloth.get('row', 0).astype(int)
    last = {p: row[cloth.get('part', 1).astype(int) == p].max() for p in np.unique(cloth.get('part', 1).astype(int))}
    qr = row[q].min(1); qR = row[q].max(1)
    band = np.zeros(len(q), int)
    names = [None]
    for where, (rows, m, d, c) in (trims or {}).items():
        names.append((where, m, d, c))
        if where == 'neck': sel = (pn == 0) & (qr < rows)
        elif where == 'hem': sel = (pn == 1) & (qR > last[1] - rows)
        elif where == 'cuff': sel = np.isin(pn, [2, 3]) & (qR > np.where(pn == 2, last.get(2, 0), last.get(3, 0)) - rows)
        elif where == 'arm': sel = np.isin(pn, [2, 3]) & (qr >= 1) & (qr < 1 + rows)
        band[sel] = len(names) - 1
    for i in range(len(names)):
        m = band == i
        if not m.any():
            continue
        t, u = quads_to_tris(q[m], uv[m])
        if i == 0:
            fig.add(name, D, t, u, W, mat, dye, col=col, nor=n, share=share)
        else:
            where, bm, bd, bc = names[i]
            v = u.copy()
            v[..., 1] -= v[..., 1].min()
            fig.add(name + '-' + where, D, t, v if bm == 'braid' else u, W, bm, bd, col=bc, nor=n, share=share * 0.12)
    return W

def clip_poses(rig, names, step=4):
    """Skin matrices of some clips of a finished rig (every `step`th frame), or None if there is no rig yet."""
    f = next((q for q in (os.path.join(os.environ.get('FIGURE_RIGS', ''), f'rig-{rig}.bin'), os.path.join(os.path.dirname(__file__), '../../public/models/figures', f'rig-{rig}.bin')) if os.path.isfile(q)), None)
    if f is None:
        return None
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); m = len(h['bones'])
    return np.concatenate([np.frombuffer(b, '<f4', c['frames'] * m * 12, 4 + n + c['at']).reshape(-1, m, 3, 4)[::step] for c in h['clips'] if c['name'] in names]).astype(float)

def clear_legs(person, cloth, D, W, clips=('walk', 'walk-brisk', 'walk-old', 'walk-staff', 'walk-push'), gap=0.007, times=3, most=0.045):
    """Widens a skirt where legs would come through it in a walking clip, and the back of its hem where a heel would (in front the feet come out under the hem). `most` in metres; everywhere else it stays as it is."""
    k, part = person.k, cloth.get('part', 1).astype(int); M = clip_poses(person.rigname, clips, 5)
    s = np.where((part == 1) & (D[:, 1] < 0.80 * k))[0]
    if M is None or not len(s):
        return D
    B = person.body; bones = lambda *n: B.W[:, [IX[a + q] for q in 'LR' for a in n]].sum(1); low = D[s, 1].min()
    foot = np.where((B.P[:, 1] < 0.15 * k) & (bones('shin', 'foot', 'toes') > 0.5))[0][::2] if low < 0.25 * k else np.zeros(0, int)
    leg = np.where((B.P[:, 1] >= 0.15 * k) & (B.P[:, 1] > low - 0.05 * k) & (B.P[:, 1] < 0.80 * k) & (bones('thigh', 'shin') > 0.5))[0]; leg = leg[::max(1, len(leg) // 420)]
    f = np.concatenate([leg, foot]); F0 = np.concatenate([B.P[f] + person.N[person.used][f] * 0.006 * k, np.ones((len(f), 1))], 1); Fp = np.einsum('ij,njkl,il->nik', B.W[f], M, F0)
    tri = cloth.tris(); e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(D)), 1)
    D, c0, log = D.copy(), np.array([0.0, person.H['hips'][2]]), []; back, done = smooth(-0.01 * k, 0.05 * k, D[s, 2] - c0[1]), np.zeros(len(D)); allow = np.concatenate([np.ones((len(s), len(leg)), 'f4'), np.repeat(back[:, None], len(foot), 1).astype('f4')], 1)
    for _ in range(times):
        Cp = np.einsum('ij,njkl,il->nik', W[s], M, np.concatenate([D[s], np.ones((len(s), 1))], 1)); need = np.zeros(len(s))
        for C_, F_ in zip(Cp.astype('f4'), Fp.astype('f4')):
            c = C_[:, [0, 2]].mean(0); q, r = C_[:, [0, 2]] - c, F_[:, [0, 2]] - c; ra, rb = np.linalg.norm(q, axis=1), np.linalg.norm(r, axis=1); u = q / np.maximum(ra, 1e-6)[:, None]
            v = r / np.maximum(rb, 1e-6)[:, None]; side = np.clip(2 - 2 * (u @ v.T), 0, 4) * rb[None] ** 2; up = (C_[:, 1][:, None] - F_[:, 1][None]) ** 2
            w = np.exp(-(side / (0.030 * k) ** 2 + up / (0.035 * k) ** 2)); t = np.clip((w - 0.15) / 0.45, 0, 1); need = np.maximum(need, ((rb[None] + gap * k - ra[:, None]) * t * allow).max(1))
        log.append(need.max()); g = np.zeros(len(D)); g[s] = np.clip(need, 0, most * k)
        for _ in range(3):
            m = g.copy(); np.maximum.at(m, e[:, 0], g[e[:, 1]]); g = m
        for _ in range(12):
            g = 0.5 * g + 0.5 * np.bincount(e[:, 0], g[e[:, 1]], minlength=len(D)) / deg
        g = np.minimum(done + g, most * k) - done; done += g; x = D[:, [0, 2]] - c0; x = x / np.maximum(np.linalg.norm(x, axis=1), 1e-6)[:, None]; D[:, 0] += x[:, 0] * g; D[:, 2] += x[:, 1] * g
    print('   legs in the skirt:', ', '.join(f'{v * 1000:.0f}' for v in log), 'mm'); return D

def strap(fig, person, cloth, D, cw, width=0.03, mat='leather', dye='leather', col=(255, 255, 255), gap=0.004, tail=0.17, share=0.18, buckle=True, name='belt', height=None):
    """A belt over the gathers, following the cloth."""
    k = person.k
    y0 = cloth.belt[1] if height is None else height
    part = cloth.get('part', 1).astype(int)
    m = (part == 1) & (np.abs(D[:, 1] - y0) < width * 0.75)
    ring = D[m][:, [0, 2]]; c0 = (ring.max(0) + ring.min(0)) / 2; ra, rr = np.arctan2(ring[:, 1] - c0[1], ring[:, 0] - c0[0]), np.linalg.norm(ring - c0, axis=1)
    ga = np.linspace(0, 2 * np.pi, 160, endpoint=False) - np.pi / 2
    near = np.abs(np.angle(np.exp(1j * (ga[:, None] - ra[None])))) < 0.16
    g = np.where(near, rr[None], 0).max(1); w_ = np.exp(-np.linspace(-2, 2, 17) ** 2); g = np.convolve(np.concatenate([g[-8:], g, g[:8]]), w_ / w_.sum(), 'valid') + gap
    o = c0 + np.stack([np.cos(ga), np.sin(ga)], 1) * g[:, None]
    n = 48
    c = C.at_fraction(o, np.linspace(0, 1, n, endpoint=False))
    drop = 0.012 * np.cos(np.linspace(0, 2 * np.pi, n, endpoint=False)) * -k  # a little lower in front
    out = norm(c - c.mean(0))
    prof = [(-0.0035, -0.5), (0.0, -0.46), (0.0012, 0.0), (0.0, 0.46), (-0.0035, 0.5)]
    P, uv = [], []
    s = np.concatenate([[0], np.cumsum(C.length(c))])
    for d, h_ in prof:
        q = c + out * d
        P.append(np.stack([q[:, 0], y0 + drop + h_ * width, q[:, 1]], 1)); uv.append(h_)
    P = np.concatenate(P)
    m_ = len(prof)
    quads, qu = [], []
    for j in range(m_ - 1):
        for i in range(n):
            i2 = (i + 1) % n
            quads.append([j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i])
            qu.append([[s[i], uv[j] * width], [s[i + 1], uv[j] * width], [s[i + 1], uv[j + 1] * width], [s[i], uv[j + 1] * width]])
    t, u = quads_to_tris(np.array(quads), np.array(qu))
    f = np.cross(P[t[0, 1]] - P[t[0, 0]], P[t[0, 2]] - P[t[0, 0]])
    if f @ [P[t[0, 0], 0] - c[:, 0].mean(), 0, P[t[0, 0], 2] - c[:, 1].mean()] < 0:
        t, u = t[:, ::-1], u[:, ::-1]
    W = nearest_weights(P, D[m], cw[m], 8)
    fig.add(name, P, t, u, W, mat, dye, col=col, share=share)
    if tail:
        i = 2
        p0, d = np.array([c[i, 0], y0 + drop[i], c[i, 1]]), np.array([out[i, 0], 0, out[i, 1]])
        side = np.array([-d[2], 0, d[0]]); m2 = 7
        ln = np.linspace(0, tail * k, m2)
        P = np.concatenate([[p0 + d * (0.004 + 0.012 * np.sin(x / tail / k * 2.2)) + side * (w * width * 0.42 + 0.01 * x / tail) - [0, x, 0] for x in ln] for w in (-1, 1)])
        q = np.array([[i, i + 1, i + 1 + m2, i + m2] for i in range(m2 - 1)])
        uvq = np.array([[[0, -ln[i]], [0, -ln[i + 1]], [width, -ln[i + 1]], [width, -ln[i]]] for i in range(m2 - 1)])
        t, u = quads_to_tris(q, uvq)
        f = np.cross(P[t[0, 1]] - P[t[0, 0]], P[t[0, 2]] - P[t[0, 0]])
        if f @ d < 0:
            t, u = t[:, ::-1], u[:, ::-1]
        S, _ = skirt_weights(P, person.H, person.T, k)
        fall = (np.tile(ln, 2) / (tail * k))[:, None]
        Wh = nearest_weights(P, D[m], cw[m], 8)
        ff = smooth(0, 0.8, fall[:, 0])[:, None]
        fig.add(name + '-end', P, t, u, Wh * (1 - ff) + S * ff, mat, dye, col=col, share=0.03, keep=(1, 0.5, 0, 0))

def sheet_weights(person, D, dead=None, loosen=0.55, rows=None, robe=True):
    """Weights of a mantle or veil: like the body under it, arms count less, below the hips the skirt bones take over."""
    b, k = person.body, person.k
    hands = b.W[:, [IX[n + s] for s in 'LR' for n in ('hand', 'fingers', 'fingertips', 'thumb', 'twist')]].sum(1) > 0.3
    w = b.W.copy()
    arm = [IX[n + s] for s in 'LR' for n in ('upperarm', 'forearm', 'twist')]
    a = w[:, arm].sum(1) * loosen
    w[:, arm] *= 1 - loosen
    w[:, IX['chest']] += a
    w[:, [IX[n + s] for n in ('thigh', 'shin', 'foot', 'toes') for s in 'LR']] = 0
    w[:, IX['jaw']] = 0
    s = w.sum(1); w[s < 1e-6, IX['hips']] = 1
    w /= w.sum(1, keepdims=True)
    W = nearest_weights(D, b.P[~hands], w[~hands], 6)
    S, f = skirt_weights(D, person.H, person.T, k)
    return W * (1 - f[:, None]) + S * f[:, None]

def add_sheet(fig, person, cloth, D, mat, dye, name='cloak', share=1.0, col=(255, 255, 255), W=None, border=None):
    """A mantle: one layer (the city draws both faces of cloth). border: (rows, material, dye, colour) of a woven edge."""
    q, uv = np.concatenate(cloth.quads), np.concatenate(cloth.uv)
    t, u = quads_to_tris(q, uv)
    n = normals(D, t)
    W = spread(sheet_weights(person, D), t, 90) if W is None else W
    row = cloth.get('row', 0)
    if border:
        rows, bm, bd, bc = border
        b = row[t].max(1) > row.max() - rows
        v = u[b].copy(); v[..., 1] = (row[t[b]] - (row.max() - rows)) / rows * 0.04
        fig.add(name + '-border', D, t[b], v if bm == 'braid' else u[b], W, bm, bd, col=bc, nor=n, share=share * 0.15)
        fig.add(name, D, t[~b], u[~b], W, mat, dye, col=col, nor=n, share=share)
    else:
        fig.add(name, D, t, u, W, mat, dye, col=col, nor=n, share=share)
