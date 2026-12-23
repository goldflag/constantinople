"""Garments: a mesh laid loosely round the body in its rest pose, cut to given widths, then draped by people-cloth.cpp.

A tunic is knitted from the neck down: rows round the neck and shoulders divide below the armpits into the trunk and two sleeves.
Cut after preserved tunics and pictures of about 850-1050 (Kohag and Manazan tunics; Vat. gr. 1613, Paris gr. 510, Skylitzes): straight sides,
gores below the belt, long sleeves tight at the wrist; women's and monks' sleeves are wide.
"""
import os, subprocess, tempfile
import numpy as np
import people_raw as raw

norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
ARMS = [7, 8, 9, 10, 11, 12, 13, 14]  # bone numbers of the left arm (clavicle excluded where it matters)

class Body:
    """A body in rest pose: points, triangles, weights and the joints of the rig."""
    def __init__(self, P, tri, W, H, T, tall):
        self.P, self.tri, self.W, self.H, self.T, self.tall = P, tri, W, H, T, tall
        self.k = tall / 1.7
        arm = {}
        for s, a in (('L', 8), ('R', 16)):
            arm[s] = W[:, a:a + 7].sum(1)
        self.arm = arm
        self.trunk = (arm['L'] < 0.5) & (arm['R'] < 0.5)
        self.head = W[:, 4:7].sum(1)  # neck, head and jaw
        self.sets = {}
    def normals(self):
        n, t = np.zeros_like(self.P), self.tri; np.add.at(n, t.ravel(), np.repeat(np.cross(self.P[t[:, 1]] - self.P[t[:, 0]], self.P[t[:, 2]] - self.P[t[:, 0]]), 3, 0)); return norm(n)
    def slice(self, p0, n, mask):
        """Points where the triangles whose three corners fulfil `mask` cross a plane."""
        key = mask.tobytes()
        if key not in self.sets:
            self.sets[key] = self.tri[mask[self.tri].all(1)]
        t = self.sets[key]
        d = (self.P - p0) @ n
        t = t[np.ptp(np.sign(d[t]), axis=1) > 0]
        out = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            i, j = t[:, a], t[:, b]
            c = d[i] * d[j] < 0
            i, j = i[c], j[c]
            f = d[i] / (d[i] - d[j])
            out.append(self.P[i] + (self.P[j] - self.P[i]) * f[:, None])
        return np.concatenate(out)

def hull2(p):
    """Convex hull, counter-clockwise."""
    p = np.unique(np.round(p, 5), axis=0)
    p = p[np.lexsort((p[:, 1], p[:, 0]))]
    def half(q):
        h = []
        for a in q:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (a[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (a[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(a)
        return h
    a, b = half(p), half(p[::-1])
    return np.array(a[:-1] + b[:-1])

def support(h, ang):
    """Distance of the hull's outline from its centre c along each direction: the hull rounded off a little."""
    c = (h.max(0) + h.min(0)) / 2
    d = np.stack([np.cos(ang), np.sin(ang)], 1)
    a, b = h - c, np.roll(h, -1, 0) - c
    e = b - a
    r = np.zeros(len(ang))
    for i in range(len(h)):
        den = d[:, 0] * e[i, 1] - d[:, 1] * e[i, 0]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (a[i, 0] * e[i, 1] - a[i, 1] * e[i, 0]) / den
            u = (a[i, 0] * d[:, 1] - a[i, 1] * d[:, 0]) / den
        ok = (np.abs(den) > 1e-12) & (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
        r = np.where(ok, np.maximum(r, np.where(ok, t, 0)), r)
    return c, r

def outline(h, margin, n=360, round_=0.0):
    """Hull moved outwards by `margin` as a dense closed curve (n points, starting at -z = front, going towards +x)."""
    ang = np.linspace(0, 2 * np.pi, n, endpoint=False) - np.pi / 2
    c, r = support(h, ang)
    k = np.exp(-np.linspace(-3, 3, 25) ** 2)
    k /= k.sum()
    r = np.convolve(np.concatenate([r[-12:], r, r[:12]]), k, 'valid')
    r = r + margin
    if round_:
        r = r * (1 - round_) + r.mean() * round_
    return c + np.stack([np.cos(ang), np.sin(ang)], 1) * r[:, None]

def length(c, closed=True):
    d = np.diff(np.concatenate([c, c[:1]]) if closed else c, axis=0)
    return np.linalg.norm(d, axis=1)

def at_fraction(c, f):
    """Points of a closed curve at the given fractions of its length."""
    q = np.concatenate([c, c[:1]])
    s = np.concatenate([[0], np.cumsum(length(c))])
    s /= s[-1]
    f = np.mod(f, 1)
    return np.stack([np.interp(f, s, q[:, k]) for k in range(q.shape[1])], 1)

class Cloth:
    def __init__(self):
        self.P, self.quads, self.uv, self.panel = [], [], [], []
        self.links = {}
        self.n = 0
        self.attr = {}
    def add(self, P, **attr):
        P = np.asarray(P, float).reshape(-1, 3)
        i = np.arange(self.n, self.n + len(P))
        self.P.append(P)
        self.n += len(P)
        for k, v in attr.items():
            self.attr.setdefault(k, []).append((i, np.broadcast_to(v, len(P)).copy()))
        return i
    def get(self, name, default):
        a = np.full(self.n, default, float)
        for i, v in self.attr.get(name, []):
            a[i] = v
        return a
    def grid(self, I, U, V, panel, wrap=False, flip=False):
        """Quads over the index grid I (rows x columns); U, V: metres, same shape (one more column when it wraps)."""
        if wrap:
            I = np.concatenate([I, I[:, :1]], 1)
        a, b, c, d = I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]
        q = np.stack([a, b, c, d], -1).reshape(-1, 4)
        uv = np.stack([np.stack([U[:-1, :-1], V[:-1, :-1]], -1), np.stack([U[:-1, 1:], V[:-1, 1:]], -1), np.stack([U[1:, 1:], V[1:, 1:]], -1), np.stack([U[1:, :-1], V[1:, :-1]], -1)], 2).reshape(-1, 4, 2)
        if flip:
            q, uv = q[:, ::-1], uv[:, ::-1]
        ok = np.array([len(set(x)) == 4 for x in q.tolist()])
        self.quads.append(q[ok]); self.uv.append(uv[ok]); self.panel.append(np.full(ok.sum(), panel))
    def link(self, a, b, kind, ease=1.0):
        """Links between the points a and b, rest length = present distance x ease. kinds: warp, weft, shear, bend."""
        a, b = np.ravel(a), np.ravel(b)
        e = np.broadcast_to(ease, a.shape) if np.ndim(ease) == 0 else np.ravel(ease)
        self.links.setdefault(kind, []).append((a, b, e))
    def grid_links(self, I, wrap, down=1.0, across=1.0):
        J = np.concatenate([I, I[:, :2]], 1) if wrap else I
        m = I.shape[1] if wrap else I.shape[1] - 1
        A = np.broadcast_to(across, I.shape[0])
        D = np.broadcast_to(down, I.shape[0] - 1)
        c = np.arange(m)
        rep = lambda e, n: np.repeat(np.asarray(e)[:, None], n, 1)
        self.link(J[:, :m], J[:, 1:m + 1], 'weft', rep(A, m))
        self.link(I[:-1], I[1:], 'warp', rep(D, I.shape[1]))
        mid = (A[:-1] + A[1:] + 2 * D) / 4
        self.link(J[:-1, :m], J[1:, 1:m + 1], 'shear', rep(mid, m)); self.link(J[:-1, 1:m + 1], J[1:, :m], 'shear', rep(mid, m))
        m2 = I.shape[1] if wrap else I.shape[1] - 2
        self.link(J[:, :m2], J[:, 2:m2 + 2], 'bend', rep(A, m2))
        self.link(I[:-2], I[2:], 'bend', rep((D[:-1] + D[1:]) / 2, I.shape[1]))
    def settle(self, body, D, close=0.45, folds=1.15, deep=0.0):
        """Lets a skirt fall: the bell under the belt closes to `close` of its distance from the body, the folds stay; `deep`: how far the cloth may lie inside the outline of the skirt bones at both sides."""
        k, part, D = body.k, self.get('part', 1).astype(int), D.copy()
        top = (self.belt[1] if self.belt else 1.0 * k) - 0.01 * k
        i = np.where((part == 1) & (D[:, 1] < top))[0]
        c = np.array([0.0, body.H['hips'][2]]); q = D[i][:, [0, 2]] - c
        r, a, y = np.linalg.norm(q, axis=1), np.arctan2(q[:, 1], q[:, 0]), D[i, 1]
        ys = np.arange(y.min() - 0.02, top + 0.03, 0.025); ga = np.linspace(-np.pi, np.pi, 72, endpoint=False); dirs = np.stack([np.cos(ga), np.sin(ga)], 1)
        legs = body.trunk
        B = np.array([radial(hull2(body.slice(np.array([0, max(v, 0.03), 0]), np.array([0, 1.0, 0]), legs)[:, [0, 2]]) - c, dirs) for v in ys])
        # Nor inside the skirt bones: they keep clear of the legs in every clip, and the cloth goes with them.
        names = ('F', 'FL', 'L', 'BL', 'BR', 'R', 'FR'); H, T = body.H, body.T
        for j, v in enumerate(ys):
            pts = np.array([[np.interp(-v, [-H['skirt' + n_][1], -T['skirt' + n_][1], -T['skirt' + n_ + '2'][1]], [H['skirt' + n_][q_], T['skirt' + n_][q_], T['skirt' + n_ + '2'][q_]]) for q_ in (0, 2)] for n_ in names])
            B[j] = np.maximum(B[j], radial(hull2(pts) - c, dirs) - (0.014 + deep * float(smooth(top - 0.12 * k, top - 0.45 * k, v)) * smooth(0.35, 0.85, np.abs(dirs[:, 0]))) * k)
        s = 1 + (self._fall(r, a, y, ys, B, close, folds, 0.016 * k, 0.008 * k) - 1) * smooth(top, top - 0.16 * k, y)
        D[i, 0], D[i, 2] = c[0] + q[:, 0] * s, c[1] + q[:, 1] * s
        rim = self.yoke[:14].ravel(); ease = np.repeat(smooth(14, 5, np.arange(min(14, len(self.yoke)))), self.yoke.shape[1]); near = np.where((body.P[:, 1] > body.H['upperarmL'][1] - 0.12 * k) & (body.P[:, 1] < body.H['head'][1] + 0.03 * k) & (np.abs(body.P[:, 0]) < 0.22 * k))[0]; bn = body.normals()
        for times in (30, 8):  # a neckline without teeth that stays above the skin
            even(D, self.yoke[:6], k, times)
            for _ in range(2):
                h, n = over(D[rim], body.P[near], bn[near]); D[rim] += n * (ease * np.where(h > -0.04, np.maximum(0.0065 * k - h, 0), 0))[:, None]
        return D
    def lay(self, body, D, under, close=0.35, folds=1.1, gap=0.0065, only=None):
        """Lets a cloak or veil lie down: on the shoulders it rests on what is worn under it (points, triangles), below them it falls from the outermost point instead of standing off like a tent."""
        k, D, U, ut = body.k, D.copy(), under[0], under[1]
        fn = np.cross(U[ut[:, 1]] - U[ut[:, 0]], U[ut[:, 2]] - U[ut[:, 0]]); un = np.stack([np.bincount(ut.ravel(), np.repeat(fn[:, c], 3), minlength=len(U)) for c in range(3)], 1); un = norm(un)
        I, S = self.sheet, body.H['upperarmL'][1]
        q = np.concatenate(self.quads); alive = np.zeros(len(D), bool); alive[np.unique(q)] = True
        e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); e = e[e[:, 0] != e[:, 1]]; e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(D)), 1)[:, None]
        spread = lambda X: np.stack([np.bincount(e[:, 0], X[e[:, 1], c], minlength=len(D)) for c in range(X.shape[1])], 1) / deg
        def height(P):
            m = (np.abs(U[:, 1] - S) < 0.30 * k); return over(P, U[m], un[m])
        # The fall below the shoulders, the way skirts settle
        c = np.array([0.0, body.H['chest'][2]]); x = D[:, [0, 2]] - c; r, a, y = np.linalg.norm(x, axis=1), np.arctan2(x[:, 1], x[:, 0]), D[:, 1]
        top = S + 0.02 * k; low = np.where(alive & (y < top))[0]
        ys = np.arange(y[alive].min() - 0.02, top + 0.03, 0.025); ga = np.linspace(-np.pi, np.pi, 72, endpoint=False); dirs = np.stack([np.cos(ga), np.sin(ga)], 1)
        B = []
        for v in ys:
            pts = np.concatenate([body.slice(np.array([0, max(v, 0.03), 0]), np.array([0, 1.0, 0]), body.trunk | ~body.trunk)[:, [0, 2]], U[np.abs(U[:, 1] - v) < 0.013][:, [0, 2]]]); B.append(radial(hull2(pts) - c, dirs))
        B = np.array(B)
        for j in range(len(ys) - 2, -1, -1):  # below the widest place cloth hangs, it does not follow the waist
            B[j] = np.maximum(B[j], B[j + 1] - 0.10 * 0.025)
        s = self._fall(r[low], a[low], y[low], ys, B, close, folds, gap + 0.008 * k, 0.003 * k)
        f = smooth(top, S - 0.10 * k, y[low]); s = 1 + (s - 1) * f; D[low, 0], D[low, 2] = c[0] + x[low, 0] * s, c[1] + x[low, 1] * s
        # The rest on the shoulders
        for turn in range(3):
            i = np.where(alive & (D[:, 1] > S - 0.20 * k) & (np.abs(D[:, 0]) > 0.035 * k) & (D[:, 1] < body.H['head'][1] + 0.01 * k))[0]
            h, n = height(D[i]); w = smooth(0.045 * k, 0.085 * k, np.abs(D[i, 0])) * smooth(S - 0.20 * k, S - 0.04 * k, D[i, 1]) * smooth(-0.1, 0.45, n[:, 1] + 1.1 * np.maximum(0, np.abs(D[i, 0]) - 0.13 * k) / (0.08 * k) * np.abs(n[:, 0]))
            w = w * smooth(0.10, 0.05, h); move = np.zeros((len(D), 3)); move[i] = -n * (np.maximum(h - gap, 0) * w * 0.94)[:, None]
            if only is not None:
                move *= only(D)[:, None]
            for _ in range(5):
                move = 0.5 * move + 0.5 * spread(move)
            still = self.get('inv', 1) == 0; move[still] *= 0.6; D = D + move
        if D[I[0], 1].mean() < body.H['head'][1] + 0.02 * k:  # a neckline: an even line, no teeth
            near = np.where((body.P[:, 1] > S - 0.02 * k) & (body.P[:, 1] < body.H['head'][1] + 0.03 * k) & (np.abs(body.P[:, 0]) < 0.14 * k))[0]; bn = body.normals(); rim = np.unique(I[:9])
            # The first rings of a bell lie inside the neck: the edge moves to where the cloth comes out of it.
            m = 14; col = D[I[:m]]; h = over(col.reshape(-1, 3), body.P[near], bn[near])[0].reshape(m, -1); step = np.linalg.norm(np.diff(col, axis=0), axis=2); s = np.concatenate([np.zeros((1, step.shape[1])), np.cumsum(step, 0)])
            first = np.array([next((s[r - 1, j] + (s[r, j] - s[r - 1, j]) * np.clip((0.008 * k - h[r - 1, j]) / max(h[r, j] - h[r - 1, j], 1e-6), 0, 1) if r else 0.0 for r in range(m) if h[r, j] >= 0.008 * k), s[m // 2, j]) for j in range(s.shape[1])])
            for _ in range(20):
                first = 0.5 * first + 0.25 * (np.roll(first, 1) + np.roll(first, -1))
            for j in range(s.shape[1]):
                to = first[j] + (s[-1, j] - first[j]) * np.linspace(0, 1, m)
                for c_ in range(3):
                    D[I[:m, j], c_] = np.interp(to, s[:, j], col[:, j, c_])
            a, b = D[I[2, 0]].copy(), D[I[2, -1]].copy()
            if 0.01 * k < np.linalg.norm(a - b) < 0.14 * k:  # two edges held together by a pin
                w = smooth(9, 1, np.arange(12))[:, None] * smooth(16, 0, np.arange(17))[None]
                D[I[:12, :17]] += ((a + b) / 2 - a) * 0.95 * w[..., None]; D[I[:12, -17:]] += ((a + b) / 2 - b) * 0.95 * w[:, ::-1, None]
            for times in (20, 10, 5):
                even(D, I[:4], k, times); h, n = over(D[rim], body.P[near], bn[near]); D[rim] += n * (smooth(0.135 * k, 0.09 * k, np.abs(D[rim, 0])) * np.where(h > -0.05, np.maximum(0.008 * k - h, 0), 0))[:, None]
        for _ in range(2):  # nowhere inside
            i = np.where(alive & (D[:, 1] > S - 0.25 * k) & (D[:, 1] < body.H['head'][1]))[0]; h, n = height(D[i]); D[i] += n * np.where(h > -0.03, np.maximum(gap * 0.8 - h, 0), 0)[:, None]
        return D
    def off_head(self, body, D, gap=0.0075):
        """Keeps a veil outside the head: ears, jaw and neck."""
        k, D = body.k, D.copy(); m = np.where((body.head > 0.3) & (body.P[:, 1] > body.H['neck'][1] - 0.02 * k))[0]; bn = body.normals()
        q = np.concatenate(self.quads); e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); deg = np.maximum(np.bincount(e[:, 0], minlength=len(D)), 1); alive = np.zeros(len(D), bool); alive[np.unique(q)] = True
        for _ in range(4):
            i = np.where(alive & (D[:, 1] > body.H['neck'][1] - 0.01 * k))[0]; h, n = over(D[i], body.P[m], bn[m]); move = np.zeros((len(D), 3)); move[i] = n * np.where(h > -0.045 * k, np.maximum(gap * k - h, 0), 0)[:, None]
            soft = 0.5 * move + 0.5 * np.stack([np.bincount(e[:, 0], move[e[:, 1], c], minlength=len(D)) for c in range(3)], 1) / deg[:, None]
            D += np.where((np.linalg.norm(move, axis=1) > np.linalg.norm(soft, axis=1))[:, None], move, soft)
        return D
    def _fall(self, r, a, y, ys, B, close, folds, gap, inward):
        """Factor by which points at the distance r from the axis move, so that the mean of the cloth comes nearer to the outline B (heights ys, 72 directions) and the folds stay."""
        M = np.zeros((len(ys), 72)); n = M.copy()
        yi, ai = np.clip(np.rint((y - ys[0]) / 0.025).astype(int), 0, len(ys) - 1), np.rint((a + np.pi) / (2 * np.pi) * 72).astype(int) % 72
        np.add.at(M, (yi, ai), r); np.add.at(n, (yi, ai), 1)
        w = np.exp(-(np.arange(-8, 9) / 4.0) ** 2)
        ring = lambda X: sum(np.roll(X, s, 1) * w[s + 8] for s in range(-8, 9))
        tall = lambda X: X * 0.5 + (np.concatenate([X[:1], X[:-1]]) + np.concatenate([X[1:], X[-1:]])) * 0.25
        M, n = tall(tall(ring(M))), tall(tall(ring(n))); M = M / np.maximum(n, 1e-6)
        def at(X):  # bilinear
            fy = np.clip((y - ys[0]) / 0.025, 0, len(ys) - 1.001); fa = (a + np.pi) / (2 * np.pi) * 72; y0, a0 = fy.astype(int), np.floor(fa).astype(int); ty, ta = fy - y0, fa - a0
            return (X[y0, a0 % 72] * (1 - ta) + X[y0, (a0 + 1) % 72] * ta) * (1 - ty) + (X[y0 + 1, a0 % 72] * (1 - ta) + X[y0 + 1, (a0 + 1) % 72] * ta) * ty
        m, b = at(M), at(B) + gap
        want = np.maximum(b + np.maximum(m - b, 0) * close + (r - m) * folds, b - inward)
        return np.minimum(want, np.maximum(r, b)) / np.maximum(r, 1e-6)  # never wider than it was
    def calm(self, D, times=3):
        """Takes the finest ripples (every second point of a row) out of a draped sheet; the folds stay."""
        I, D = self.sheet, D.copy()
        for _ in range(times):
            S = D[I]
            a, b = (np.roll(S, 1, 1), np.roll(S, -1, 1)) if self.closed else (np.concatenate([S[:, :1], S[:, :-1]], 1), np.concatenate([S[:, 1:], S[:, -1:]], 1))
            N = S * 0.5 + (a + b) * 0.25
            if not self.closed:
                N[:, 0], N[:, -1] = S[:, 0], S[:, -1]
            if hasattr(self, 'dead'):  # not across the opening for the face
                still = self.dead[I]; still = still | np.roll(still, 1, 1) | np.roll(still, -1, 1); N = np.where(still[..., None], S, N)
            f = smooth(0.16, 0.4, np.linspace(0, 1, len(I)))[:, None, None]  # it lies close on head and shoulders: nothing to take there
            D[I] = S * (1 - f) + N * f
        return D
    def drape(self, body, tool, under=None, stiff=1.0, seconds=2.5, jitter=0.0015, seed=1, friction=0.35, gap=0.005, self_r=0.0035, **num):
        """Lets the garment fall. Returns the draped points and keeps them in self.D."""
        P = np.concatenate(self.P)
        soft = {'warp': 0, 'weft': 0, 'shear': 3e-7, 'bend': 2.2e-6 / stiff}
        a = np.concatenate([x[0] for v in self.links.values() for x in v])
        b = np.concatenate([x[1] for v in self.links.values() for x in v])
        e = np.concatenate([x[2] for v in self.links.values() for x in v])
        s = np.concatenate([np.full(len(x[0]), soft[k]) for k, v in self.links.items() for x in v])
        o = np.concatenate([np.full(len(x[0]), -1 if k == 'bend' else 0) for k, v in self.links.items() for x in v])
        d = np.linalg.norm(P[a] - P[b], axis=1)
        ok = (a != b) & (d > 1e-5)
        a, b, e, s, o, d = (x[ok] for x in (a, b, e, s, o, d))
        rng = np.random.default_rng(seed)
        Q = P + rng.normal(0, jitter, P.shape) * (self.get('inv', 1) > 0)[:, None]
        near = np.full(self.n, 1.0)
        np.minimum.at(near, a, d * e); np.minimum.at(near, b, d * e)
        pin = np.concatenate([P])
        for i, v in self.attr.get('pin', []):
            pin[i.astype(int)] = v
        items = dict(body=body.P.astype('f4'), tri=body.tri.astype('i4'), layer=np.zeros(0, 'f4'), ltri=np.zeros(0, 'i4'), pos=Q.astype('f4'), inv=self.get('inv', 1).astype('f4'),
                     gap=self.get('gap', gap).astype('f4'), tight=self.get('tight', 9).astype('f4'), self=np.minimum(self.get('self', self_r), near * 0.42).astype('f4'),
                     ci=np.stack([a, b], 1).astype('i4'), rest=(d * e).astype('f4'), soft=s.astype('f4'), only=o.astype('i4'), pin=self.goal(P).astype('f4'), seconds=seconds, friction=friction, **num)
        if under is not None:
            items['layer'], items['ltri'] = under[0].astype('f4'), under[1].astype('i4')
        with tempfile.TemporaryDirectory() as t:
            raw.write(t + '/a', **items)
            r = subprocess.run([tool, t + '/a', t + '/b'], capture_output=True, text=True)
            if r.returncode:
                raise RuntimeError(r.stderr)
            self.log = r.stdout.strip()
            import struct
            f = open(t + '/b', 'rb').read()
            n = struct.unpack('<I', f[:4])[0]
            self.D = np.frombuffer(f, '<f4', offset=4 + n).reshape(-1, 3).astype(float)
        return self.D
    def goal(self, P):
        g = P.copy()
        for i, v in getattr(self, 'goals', []):
            g[i] = v
        return g
    def tris(self):
        q = np.concatenate(self.quads)
        return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

def even(D, rows, k, times=14):
    """Smooths the first rows of cloth at a neckline along their length (changes D)."""
    for j, r in enumerate(rows):
        X = D[r]; closed = np.linalg.norm(X[0] - X[-1]) < 0.03 * k; Y = X.copy()
        for _ in range(times):
            Y = 0.5 * Y + 0.25 * (np.roll(Y, 1, 0) + np.roll(Y, -1, 0)) if closed else np.concatenate([Y[:1], 0.5 * Y[1:-1] + 0.25 * (Y[:-2] + Y[2:]), Y[-1:]])
        D[r] = X + (Y - X) * (1 - 0.8 * j / len(rows))

def over(P, Q, N, chunk=600):
    """Height of the points P above a surface given by points Q with normals N, and the normal there."""
    H, M = [], []
    for i in range(0, len(P), chunk):
        p = P[i:i + chunk]; d = ((p[:, None] - Q[None]) ** 2).sum(-1); j = np.argpartition(d, 4, 1)[:, :4]
        w = 1 / (np.take_along_axis(d, j, 1) + 1e-7); w = (w / w.sum(1, keepdims=True))[..., None]
        H.append((((p[:, None] - Q[j]) * N[j]).sum(-1, keepdims=True) * w).sum(1)[:, 0]); M.append(norm((N[j] * w).sum(1)))
    return np.concatenate(H), np.concatenate(M)

def ray_hits(body, O, D, mask):
    """Farthest hit of each ray O + t D with the triangles that have a corner in `mask`."""
    t = body.tri[mask[body.tri].any(1)]
    A, E1, E2 = body.P[t[:, 0]], body.P[t[:, 1]] - body.P[t[:, 0]], body.P[t[:, 2]] - body.P[t[:, 0]]
    best = np.zeros(len(O))
    for i in range(0, len(O), 256):
        o, d = O[i:i + 256, None], D[i:i + 256, None]
        h = np.cross(d, E2[None]); a = (E1[None] * h).sum(-1)
        with np.errstate(divide='ignore', invalid='ignore'):
            f = 1 / a; s = o - A[None]; u = f * (s * h).sum(-1); q = np.cross(s, E1[None]); v = f * (d * q).sum(-1); r = f * (E2[None] * q).sum(-1)
        ok = (np.abs(a) > 1e-12) & (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0002) & (r > 1e-4)
        best[i:i + 256] = np.where(ok, r, 0).max(1)
    return best

def tunic(body, hem=0.50, hem_width=1.95, chest=1.22, waist=None, belt=0.98, neck=0.0, sleeve=None, sleeve_end=0.0, blouse=0.05, step=0.0115, seed=1, gather=1.0, neck_open=0.006, margin=0.006):
    """hem: height of the hem above the ground; widths are the round of the cloth in metres; belt: height of the belt or None.
    sleeve: list of (fraction of the arm, round of the sleeve); sleeve_end: metres before (-) or beyond (+) the wrist. blouse: cloth hanging over the belt."""
    k, H, T = body.k, body.H, body.T
    rng = np.random.default_rng(seed)
    sleeve = sleeve or [(0, 0.47), (0.25, 0.41), (0.5, 0.345), (0.75, 0.29), (0.93, 0.225), (1, 0.205)]
    c = Cloth()
    h = step * k
    S, E, W = {}, {}, {}
    for s in 'LR':
        S[s], E[s], W[s] = H['upperarm' + s], H['forearm' + s], T['twist' + s]
    # Armpit: the lowest height at which the arm still hangs together with the trunk.
    trunk, armR = body.trunk, body.arm['R'] >= 0.35
    y_sep = S['R'][1] - 0.115 * k
    zc = 0.0
    up = np.array([0, 1.0, 0])
    flat = lambda q: q[:, [0, 2]]
    def ring(y, mask):
        return flat(body.slice(np.array([0, y, 0]), up, mask))
    Th = ring(y_sep, trunk)
    Ah = {s: ring(y_sep, body.arm[s] >= 0.5) for s in 'LR'}
    # Curves on the trunk and arms at the height where they part
    tr = outline(hull2(Th), 0)
    zc = tr[:, 1].mean()
    grow = max(0.004, (chest * k - length(tr).sum()) / (2 * np.pi))
    tr = outline(hull2(Th), grow)
    w = 0.062 * k
    xg = {}
    for s, q in (('R', 1), ('L', -1)):
        xg[s] = q * ((np.abs(tr[:, 0]).max() + np.abs(Ah[s][:, 0]).min()) / 2 if np.abs(Ah[s][:, 0]).min() > np.abs(Th[:, 0]).max() else (np.abs(Ah[s][:, 0]).min() + np.abs(Th[:, 0]).max()) / 2)
    n = lambda L: max(3, int(round(L / h)))
    front = tr[(tr[:, 1] < zc - w * 0.75) & (np.abs(tr[:, 0]) < abs(xg['R']) - 0.004)]
    front = front[np.argsort(front[:, 0])]
    back = tr[(tr[:, 1] > zc + w * 0.75) & (np.abs(tr[:, 0]) < abs(xg['R']) - 0.004)]
    back = back[np.argsort(-back[:, 0])]
    corner = {('R', 'f'): [xg['R'], zc - w], ('R', 'b'): [xg['R'], zc + w], ('L', 'f'): [xg['L'], zc - w], ('L', 'b'): [xg['L'], zc + w]}
    path = lambda pts, m: at_open(np.array(pts), np.linspace(0, 1, m))
    front = np.concatenate([[corner['L', 'f']], front, [corner['R', 'f']]])
    back = np.concatenate([[corner['R', 'b']], back, [corner['L', 'b']]])
    nf = n(chest * k * 0.42)
    front, back = path(front, nf), path(back, nf)
    arcs = {}
    na = n(0.33 * k)
    for s, q in (('R', 1), ('L', -1)):
        a = outline(hull2(Ah[s]), 0.010 * k)
        ac = a.mean(0)
        keep = ~((np.abs(a[:, 1] - zc) < w * 0.9) & (q * (a[:, 0] - ac[0]) < 0))
        a = a[keep]
        o = np.argsort(np.mod(np.arctan2(a[:, 1] - ac[1], q * (a[:, 0] - ac[0])) + np.pi, 2 * np.pi))  # front -> outside -> back
        a = np.concatenate([[corner[s, 'f']], a[o], [corner[s, 'b']]])
        arcs[s] = path(a, na)
    # Yoke ring, clockwise seen from above starting at the left front corner: front, right arm, back, left arm (reversed)
    ringpts = np.concatenate([front, arcs['R'][1:-1], back, arcs['L'][::-1][1:-1]])
    N = len(ringpts)
    iF = np.arange(nf); iA = nf + np.arange(na - 2); iB = nf + na - 2 + np.arange(nf); iL = 2 * nf + na - 2 + np.arange(na - 2)
    # Neck line
    nc = np.array([0, H['neck'][1] - 0.004 * k + neck, H['neck'][2] + 0.008 * k])
    tilt = 0.42
    nn = norm(np.array([0, 1.0, -tilt]))
    nk = body.slice(nc, nn, trunk)
    nk = nk[np.abs(nk[:, 0]) < 0.12 * k]
    nk2 = outline(hull2(np.stack([nk[:, 0], nk[:, 2]], 1)), 0.004 + neck_open)
    cx = (ringpts - [0, zc]) / [np.abs(ringpts[:, 0]).max(), np.abs(ringpts[:, 1] - zc).max()]
    ang = np.arctan2(cx[:, 1] * 1.0, cx[:, 0])
    c0, r0 = support(nk2, ang)
    NL = c0 + np.stack([np.cos(ang), np.sin(ang)], 1) * r0[:, None]
    neckline = np.stack([NL[:, 0], nc[1] + tilt * (NL[:, 1] - nc[2]), NL[:, 1]], 1)
    O = np.stack([ringpts[:, 0], np.full(N, y_sep), ringpts[:, 1]], 1)
    C0 = np.stack([np.clip(O[:, 0] * 0.72, -0.135 * k, 0.135 * k), np.full(N, y_sep - 0.012), np.full(N, zc) + (O[:, 2] - zc) * 0.15], 1)
    m = 34
    prof = []
    for t in np.linspace(0, 1, m):
        d = norm(norm(neckline - C0) * (1 - t) + norm(O - C0) * t)
        r = ray_hits(body, C0, d, body.head < (0.9 if t < 0.25 else 0.5)) + margin + 0.004
        arm_col = np.zeros(N, bool); arm_col[iA] = arm_col[iL] = True
        r = r + np.where(arm_col, 0.005 * k, max(0, grow - margin - 0.004)) * smooth(0.25, 1, t)
        prof.append(C0 + d * r[:, None])
    prof = np.array(prof)
    prof[0], prof[-1] = neckline, O
    for _ in range(6):  # smooth down the columns and round the rows
        prof[1:-1] = prof[1:-1] * 0.5 + (prof[:-2] + prof[2:]) * 0.25
        prof[1:-1] = prof[1:-1] * 0.6 + (np.roll(prof[1:-1], 1, 1) + np.roll(prof[1:-1], -1, 1)) * 0.2
    L = np.linalg.norm(np.diff(prof, axis=0), axis=2).sum(0).mean()
    ny = n(L)
    Y = np.stack([at_open(prof[:, i], np.linspace(0, 1, ny)) for i in range(N)], 1)
    rows = [c.add(Y[j], part=0, row=j) for j in range(ny)]
    IY = np.array(rows)
    c.attr.setdefault('tight', []).append((IY[:3].ravel(), np.full(3 * N, 0.010 + neck_open)))
    c.attr.setdefault('self', []).append((IY[:max(3, ny // 2)].ravel(), np.zeros(IY[:max(3, ny // 2)].size)))
    # Trunk: front, right gusset, back, left gusset
    g = max(3, n(2 * w) - 1)
    def gusset(s):
        a, b = corner[s, 'f'], corner[s, 'b']
        z = np.linspace(a[1], b[1], g + 2)[1:-1]
        return np.stack([np.full(g, xg[s]), np.full(g, y_sep - 0.0), z], 1)
    gR, gL = c.add(gusset('R'), part=1, row=0), c.add(gusset('L')[::-1], part=1, row=0)
    first = np.concatenate([IY[-1][iF], gR, IY[-1][iB], gL])
    M = len(first)
    P0 = np.concatenate(c.P)
    f2 = flat(P0[first])
    seg = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([f2, f2[:1]]), axis=0), axis=1))])
    f0 = seg[:-1] / seg[-1]
    # Rows of the trunk
    waist_y = (belt if belt else 1.0 * k + 0.0)
    ys, y = [], y_sep
    while y > hem + h * 0.5:
        y -= h
        ys.append(y)
    ys = np.array(ys); ys = y_sep + (ys - y_sep) * (y_sep - hem) / (y_sep - ys[-1])
    legs = trunk
    start = np.angle(np.exp(1j * 0))
    phase = rng.uniform(0, 6.28, 40)
    trunk_rows = [first]
    widths = []
    f_uniform = np.linspace(0, 1, M, endpoint=False)
    # The front corner of the first row belongs at the place where the dense curves (starting in front) have the same point.
    lead = -(nf - 1) / 2 / M
    beltrow = None
    for j, y in enumerate(ys):
        hu = hull2(ring(y, legs))
        base = outline(hu, 0)
        if belt and y < belt:
            want = chest * k * gather + (hem_width * k - chest * k * gather) * ((belt - y) / (belt - hem)) ** 0.8
        elif belt is None and y < y_sep:
            want = chest * k + (hem_width * k - chest * k) * smooth(y_sep, hem, y) ** 0.9
        else:
            want = chest * k * (1 + (gather - 1) * smooth(y_sep, belt, y))
        mg = max(0.004, (want - length(base).sum()) / (2 * np.pi))
        o = outline(hu, mg, round_=0.25 * smooth(belt or 1.0, hem, y))
        t = smooth(0, 9, j)
        a = f0 * (1 - t) + (f_uniform + 0) * t
        q = at_fraction(o, a + lead * (1 - t) + lead * t)
        cen = q.mean(0)
        th = np.arctan2(q[:, 1] - cen[1], q[:, 0] - cen[0])
        amp = 0.006 + 0.012 * smooth(1.05 * k, hem, y)
        wob = sum(np.sin(th * nn_ + phase[nn_] + y * (phase[nn_ + 8] - 3) * 0.7) / np.sqrt(len(range(7, 23))) for nn_ in range(7, 23))
        q = q + norm(q - cen) * (amp * wob)[:, None]
        if j == 0:
            q = q * 0.5 + f2 * 0.5
        i = c.add(np.stack([q[:, 0], np.full(M, y), q[:, 1]], 1), part=1, row=j + 1)
        widths.append(length(q).sum())
        trunk_rows.append(i)
        if belt and beltrow is None and y <= belt:
            beltrow = len(trunk_rows) - 1
    IT = np.array(trunk_rows)
    down = np.ones(len(IT) - 1)
    if belt:
        down[:beltrow] = 1 + blouse * k / (y_sep - belt)
        c.goals = []
        for r in range(beltrow - 1, beltrow + 2):
            y = belt - (r - beltrow) * 0.008 * k
            o = outline(hull2(ring(y, legs)), 0.008)
            q = at_fraction(o, np.linspace(0, 1, M, endpoint=False) + lead)
            zig = 0.0035 * np.where(np.arange(M) % 4 < 2, 1, -1)
            q = q + norm(q - q.mean(0)) * zig[:, None]
            c.goals.append((IT[r], np.stack([q[:, 0], np.full(M, y), q[:, 1]], 1)))
            c.attr.setdefault('inv', []).append((IT[r], np.zeros(M)))
    c.belt = (IT[beltrow], belt) if belt else None
    # Sleeves
    IS = {}
    for s, q in (('R', 1), ('L', -1)):
        arc = np.concatenate([[IY[-1][iF[-1] if s == 'R' else iF[0]]], IY[-1][iA if s == 'R' else iL[::-1]], [IY[-1][iB[0] if s == 'R' else iB[-1]]]])
        gus = gR[::-1] if s == 'R' else gL  # from back to front
        ringI = np.concatenate([arc, gus])
        Ms = len(ringI)
        end = W[s] + norm(W[s] - E[s]) * sleeve_end * k
        axis_pts = np.array([S[s] + (E[s] - S[s]) * f for f in np.linspace((S[s][1] - y_sep) / (S[s][1] - E[s][1]) * 1.0, 1, 12)] + [E[s] + (end - E[s]) * f for f in np.linspace(0, 1, 14)[1:]])
        La = length(axis_pts, False).sum()
        nr = n(La)
        ax = at_open(axis_pts, np.linspace(0, 1, nr + 1))
        for _ in range(6):
            ax[1:-1] = ax[1:-1] * 0.5 + (ax[:-2] + ax[2:]) * 0.25
        tan = norm(np.gradient(ax, axis=0))
        amask = body.arm[s] > 0.4
        amask = amask & (body.W[:, (11 if s == 'L' else 19) + 1:(14 if s == 'L' else 22) + 1].sum(1) < 0.3)
        rows = [ringI]
        fx, fy = [x[0] for x in sleeve], [x[1] for x in sleeve]
        ang0 = None
        for j in range(1, nr + 1):
            t = j / nr
            b = smooth(0, 0.22, t)
            nrm = norm(-up * (1 - b) + tan[j] * b)
            X = norm(np.cross(np.array([0, 0, 1.0]), nrm))  # sideways
            Z = np.cross(nrm, X)
            pts = body.slice(ax[j], nrm, amask)
            want = np.interp(t, fx, fy) * k
            if len(pts) > 6:
                h2 = np.stack([(pts - ax[j]) @ X, (pts - ax[j]) @ Z], 1)
                far = np.linalg.norm(h2, axis=1) < 0.13 * k
                h2 = hull2(h2[far])
            else:
                h2 = last
            last = h2
            o = outline(h2, 0)
            mg = max(0.004, (want - length(o).sum()) / (2 * np.pi))
            o = outline(h2, mg, round_=0.5)
            # Wide sleeves hang down: shift the opening towards the back of the arm.
            if want > 0.5 * k:
                o = o + np.array([0, 0.45 * mg * smooth(0.35, 1, t)])
            if ang0 is None:
                p = np.concatenate(c.P)[ringI] - ax[0]
                X0 = norm(np.cross(np.array([0, 0, 1.0]), -up)); Z0 = np.cross(-up, X0)
                p2 = np.stack([p @ X0, p @ Z0], 1)
                sgn = np.sign(np.cross(p2[0], p2[5]))
                q0 = outline(h2, 0.01)
                fr = np.arctan2(p2[:, 1], p2[:, 0])
                dense = np.arctan2(q0[:, 1] - 0, q0[:, 0] - 0)
                # fractions of the outline that point the same way as the corners of the first row
                cum = np.concatenate([[0], np.cumsum(length(q0))[:-1]]) / length(q0).sum()
                g0 = np.array([cum[np.argmin(np.abs(np.angle(np.exp(1j * (dense - a)))))] for a in fr])
                g0 = np.unwrap(g0 * 2 * np.pi) / 2 / np.pi
                ang0 = g0
                dirn = np.sign(ang0[-1] - ang0[0])
                gu = ang0[0] + dirn * np.arange(Ms) / Ms
                gu = gu + (ang0 - gu).mean()
            tt = smooth(0, 0.3, t)
            q2 = at_fraction(o, ang0 * (1 - tt) + gu * tt)
            bl = 1 - smooth(0, 0.2, t)
            q2 = q2 * (1 - bl) + p2 * bl
            i = c.add(ax[j] + q2[:, :1] * X + q2[:, 1:] * Z, part=2 if s == 'R' else 3, row=j)
            rows.append(i)
        IS[s] = np.array(rows)
        if fy[-1] < 0.26:  # tight at the wrist
            c.attr.setdefault('tight', []).append((IS[s][-3:].ravel(), np.full(3 * Ms, 0.007)))
            long = 0.985 + 0.085 * smooth(0.5, 0.95, np.arange(nr) / nr)
        else:
            long = np.full(nr, 1.03)
        c.grid_links(IS[s], True, down=long)
        ds = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ax, axis=0), axis=1) * long)])
        rnd = np.interp(np.arange(nr + 1) / nr, fx, fy).max() * k
        U = np.broadcast_to(np.linspace(0, round(max(rnd, 0.25) / 0.25) * 0.25, Ms + 1), (nr + 1, Ms + 1))
        V = -np.repeat(ds[:, None], Ms + 1, 1)
        c.grid(IS[s], U, V, 2 if s == 'R' else 3, wrap=True)
        A = np.concatenate(c.P); q = c.quads[-1]; mid = A[q].mean(1); nq = np.cross(A[q[:, 2]] - A[q[:, 0]], A[q[:, 3]] - A[q[:, 1]])
        ctr = ax[np.abs(mid[:, None] - ax[None]).sum(-1).argmin(1)]
        if (nq * (mid - ctr)).sum() < 0:  # outside out
            c.quads[-1], c.uv[-1] = q[:, ::-1], c.uv[-1][:, ::-1]
        c.sleeve = getattr(c, 'sleeve', {}); c.sleeve[s] = IS[s]
    # Links and faces of yoke and trunk
    ease_y = np.ones(ny)
    c.grid_links(IY, True, down=0.99, across=ease_y)
    c.grid_links(IT, True, down=down)
    # Bending across the place where they part
    c.link(IY[-2][iF], IT[1][:nf], 'bend'); c.link(IY[-2][iB], IT[1][nf + g:2 * nf + g], 'bend')
    mround = round(np.max([chest, hem_width]) * k / 0.5) * 0.5
    UT = np.broadcast_to(np.linspace(0, mround, M + 1), (len(IT), M + 1))
    dT = np.concatenate([[0], np.cumsum(np.concatenate([[h], -np.diff(ys)]) * down)])
    c.grid(IT, UT, -np.repeat(dT[:, None], M + 1, 1), 1, wrap=True)
    dY = np.linspace(L, 0, ny)
    ucol = np.linspace(0, round(N * h / 0.5) * 0.5, N + 1)
    c.grid(IY, np.broadcast_to(ucol, (ny, N + 1)), np.repeat(dY[:, None], N + 1, 1), 0, wrap=True)
    c.yoke, c.trunk = IY, IT
    c.yoke = IY
    c.edges = {'neck': IY[0], 'hem': IT[-1], 'cuffR': IS['R'][-1], 'cuffL': IS['L'][-1]}
    c.hem = hem
    return c

def at_open(c, f):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    s /= s[-1]
    return np.stack([np.interp(f, s, c[:, k]) for k in range(c.shape[1])], 1)

def bell(body, under=None, start=1.72, hem=1.0, a0=0.0, a1=360.0, cols=170, step=0.0125, margin=0.012, head=True, spread_=0.0, wave=0.008, seed=1, hole=None, neck_at=None, flare=0.0, arms=True, close=None):
    """A mantle that hangs from the head or the neck: rings from the top down, each as wide as everything above it. a0, a1: from where to where it goes round (degrees from the front
    towards the left hand), closed for a full turn. hem: height, or a function of the angle in degrees. hole(x, y, z): True where the cloth is cut away (the face)."""
    k = body.k
    c = Cloth()
    closed = a1 - a0 >= 359.9
    deg = np.linspace(a0, a1, cols, endpoint=not closed)
    ang = np.radians(deg)
    dirs = np.stack([-np.sin(ang), -np.cos(ang)], 1)
    hands = body.W[:, [11, 12, 13, 14, 19, 20, 21, 22]].sum(1) > 0.4
    mask = ~hands
    if not head:
        mask = mask & (body.head < 0.5)
    if not arms:
        mask = mask & body.trunk
    elif arms in ('L', 'R'):  # only this arm is under it
        mask = mask & (body.arm['R' if arms == 'L' else 'L'] < 0.5)
    extra = None if under is None else under
    hem_f = hem if callable(hem) else (lambda d: np.full(len(d), hem))
    low = hem_f(deg)
    ys = np.arange(start, low.min() - 0.02, -0.008)
    cz = body.H['neck'][2] + 0.0
    top_z = body.P[body.P[:, 1].argmax(), 2] if head else cz
    prof, r = [], np.zeros(cols)
    for y in ys:
        pts = body.slice(np.array([0, y, 0]), np.array([0, 1.0, 0]), mask)[:, [0, 2]]
        if extra is not None:
            e = extra[np.abs(extra[:, 1] - y) < 0.012][:, [0, 2]]
            pts = np.concatenate([pts, e if arms is True else e[(e[:, 0] < 0.2 * k) | (arms == 'R')] if arms else e[np.abs(e[:, 0]) < 0.2 * k]])
        cen = np.array([0, cz if y < body.H['head'][1] else mix_(cz, top_z, smooth(body.H['head'][1], body.H['head'][1] + 0.1 * k, y))])
        if len(pts) > 8:
            h = hull2(pts) - cen
            r = np.maximum(r, (h @ dirs.T).max(0) * 0.35 + 0.65 * radial(h, dirs) + margin)
        r = r + flare * 0.008
        prof.append(cen + dirs * r[:, None])
    prof = np.stack([np.array(prof)[:, :, 0], np.repeat(ys[:, None], cols, 1), np.array(prof)[:, :, 1]], 2)
    # Down the columns with even steps, from the crown or the neck line to the hem
    rows = None
    cl = []
    for i in range(cols):
        q = prof[:, i][prof[:, i, 1] >= low[i] - 1e-6]
        if head:
            q = np.concatenate([[[0, start + 0.004, top_z]], q[np.linalg.norm(q[:, [0, 2]] - [0, top_z], axis=1) > 0.012]])
        cl.append(q)
    L = np.array([np.linalg.norm(np.diff(q, axis=0), axis=1).sum() for q in cl])
    nr = int(round(np.median(L) / (step * k)))
    Y = np.stack([at_open(q, np.linspace(0.03 if head else 0, 1, nr + 1)) for q in cl], 1)
    if close is not None:  # (a0, a1) at the top, a0, a1 at the hem: the cloth is one piece whose two edges are pinned together
        full = np.concatenate([Y, Y[:, :1]], 1); fd = np.append(deg, 360.0)
        for j in range(nr + 1):
            t = smooth(0.0, 0.42, j / nr)
            want = np.mod(np.linspace(close[0] + (close[2] - close[0]) * t, close[1] + (close[3] - close[1]) * t, cols) - deg[0], 360) + deg[0]
            Y[j] = np.stack([np.interp(want, fd, full[j, :, c_]) for c_ in range(3)], 1)
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.28, 40)
    if close is not None:
        closed = False
    wob = sum(np.sin(ang * n + ph[n]) for n in range(5, 19)) / 3.7
    amp = wave * smooth(0.15, 1, np.linspace(0, 1, nr + 1))
    out = np.stack([dirs[:, 0], np.zeros(cols), dirs[:, 1]], 1)
    Y = Y + out[None] * (amp[:, None] * wob[None])[..., None]
    I = np.array([c.add(Y[j], part=0, row=j, col=np.arange(cols)) for j in range(nr + 1)])
    c.grid_links(I, closed)
    if head:  # the crown is one point
        t = c.add([[0, start + 0.004, top_z]], part=0, row=0)
        c.link(np.repeat(t, cols), I[0], 'warp')
    m = I.shape[1] + (1 if closed else 0)
    du = np.linalg.norm(np.diff(np.concatenate([Y[-1], Y[-1][:1]]) if closed else Y[-1], axis=0), axis=1)
    u = np.concatenate([[0], np.cumsum(du)])[:m]
    u = u * max(1, round(u[-1] / 0.5)) * 0.5 / u[-1]
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Y, axis=0), axis=2).mean(1))])
    c.grid(I, np.broadcast_to(u, (nr + 1, m)), -np.repeat(v[:, None], m, 1), 0, wrap=closed)
    A = np.concatenate(c.P); q = c.quads[0]; nq = np.cross(A[q[:, 2]] - A[q[:, 0]], A[q[:, 3]] - A[q[:, 1]]); mid = A[q].mean(1) - [0, 0, cz]
    inside_out = (nq[:, [0, 2]] * mid[:, [0, 2]]).sum() < 0
    if inside_out:
        c.quads[0], c.uv[0] = q[:, ::-1], c.uv[0][:, ::-1]
    if head:
        cols2 = np.arange(cols)
        q = np.stack([np.full(cols, t[0]), I[0][(cols2 + 1) % cols], I[0][cols2], I[0][cols2]], 1)
        up = np.cross(A[q[0, 1]] - A[q[0, 0]], A[q[0, 2]] - A[q[0, 0]])[1] > 0
        c.quads.append(q[:, [0, 1, 2, 2]] if up else q[:, [0, 2, 1, 1]]); c.uv.append(np.zeros((cols, 4, 2)) + 0.1); c.panel.append(np.zeros(cols, int))
    if hole is not None:
        P = np.concatenate(c.P)
        cut = hole(P)
        q = np.concatenate(c.quads)
        gone = cut[q].any(1)
        edge = np.unique(q[~gone][np.isin(q[~gone], np.unique(q[gone]))])
        c.quads, c.uv, c.panel = [q[~gone]], [np.concatenate(c.uv)[~gone]], [np.concatenate(c.panel)[~gone]]
        dead = np.setdiff1d(np.arange(c.n), np.unique(q[~gone]))
        isdead = np.zeros(c.n, bool); isdead[dead] = True
        for kind in c.links:
            c.links[kind] = [tuple(x[~(isdead[a] | isdead[b])] for x in (a, b, e)) for a, b, e in c.links[kind]]
        c.attr.setdefault('inv', []).append((dead, np.zeros(len(dead))))
        c.attr.setdefault('self', []).append((dead, np.zeros(len(dead))))
        c.dead, c.hole_edge = isdead, edge
        if hasattr(hole, 'snap'):  # the cut follows the curve, not the squares of the cloth
            Q = np.concatenate(c.P); Q[edge] = hole.snap(Q[edge]); on = np.zeros(c.n, bool); on[edge] = True
            at = np.cumsum([0] + [len(x) for x in c.P]); c.P = [Q[i:j] for i, j in zip(at[:-1], at[1:])]
            for kind in c.links:
                c.links[kind] = [(a, b, np.where(on[a] | on[b], np.linalg.norm(Q[a] - Q[b], axis=1), e)) for a, b, e in c.links[kind]]
    c.sheet, c.closed = I, closed
    return c

mix_ = lambda a, b, t: a + (b - a) * t
def radial(h, dirs):
    """Distance from the origin to the outline of a convex polygon along each direction (0 if the origin lies outside)."""
    a, b = h, np.roll(h, -1, 0)
    e = b - a
    r = np.zeros(len(dirs))
    for i in range(len(h)):
        den = dirs[:, 0] * e[i, 1] - dirs[:, 1] * e[i, 0]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (a[i, 0] * e[i, 1] - a[i, 1] * e[i, 0]) / den
            u = (a[i, 0] * dirs[:, 1] - a[i, 1] * dirs[:, 0]) / den
        ok = (np.abs(den) > 1e-12) & (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
        r = np.where(ok, np.maximum(r, np.where(ok, t, 0)), r)
    return r
