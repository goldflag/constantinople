"""Hair and beards: a thin cap whose edge sinks into the skin, and over it flat locks (material `hair`, eight locks side by side) that follow the head and hang down."""
import numpy as np
from people_clothes import smooth, norm

def nearest(P, Q, N):
    """Index-free: height of the points P above the surface given by the points Q with normals N, and the normal there."""
    d = ((P[:, None] - Q[None]) ** 2).sum(-1)
    j = np.argpartition(d, 4, 1)[:, :4]
    w = 1 / (np.take_along_axis(d, j, 1) + 1e-7)
    w = (w / w.sum(1, keepdims=True))[..., None]
    n = norm((N[j] * w).sum(1))
    return (((P[:, None] - Q[j]) * N[j]).sum(-1, keepdims=True) * w).sum(1)[:, 0], n

def grow(root, start, length, surface, lift, segments=5, gravity=0.45, flow=None, hug=0.85, light=None, under=None):
    """Middle lines of locks: from the roots along `start`, close over the surface, more and more downwards. under: thickness of the cap at given points; the locks start inside it and come out of it. Returns points (n, segments + 1, 3) and normals."""
    Q, N = surface
    X, D = root.copy(), norm(start)
    ds = (length / segments)[:, None]
    h, n = nearest(X, Q, N)
    first = lift * 0.25 if under is None else under(X) - 0.0012
    line, nor = [X + n * (first - h)[:, None]], [n]
    for i in range(segments):
        t = (i + 1) / segments
        if flow is not None:
            f = flow(X); f = f - n * (f * n).sum(1, keepdims=True)
            D = norm(D + 0.55 * (1 - t) * f)
        g = gravity * (0.35 + t) * (1 if light is None else light(X)[:, None])
        D = norm(D + np.array([0, -1.0, 0]) * g)
        out = (D * n).sum(1, keepdims=True)
        D = norm(D - n * np.minimum(out, 0) * 1.0 - n * np.maximum(out, 0) * hug)
        X = line[-1] + D * ds
        h, n = nearest(X, Q, N)
        want = lift * (0.5 + 0.5 * t) if under is None else under(X) + lift * (0.1 + 0.9 * t)
        X = X + n * (np.maximum(want - h, 0) - hug * 0.6 * np.clip(h - want, 0, 0.02))[:, None]
        D = norm(X - line[-1])
        line.append(X); nor.append(n)
    return np.stack(line, 1), np.stack(nor, 1)

def ribbons(line, nor, width, column, taper=0.55, twist=None):
    """Flat strips over the middle lines. Returns points, normals, triangles and texture coordinates per point."""
    n, m = line.shape[:2]
    d = norm(np.gradient(line, axis=1))
    side = norm(np.cross(nor, d))
    if twist is not None:
        a = twist[:, None, None]
        side = norm(side * np.cos(a) + norm(np.cross(d, side)) * np.sin(a))
    t = np.linspace(0, 1, m)
    w = (width[:, None] * (1 - (1 - taper) * smooth(0.45, 1, t)[None]))[..., None] / 2
    P = np.stack([line - side * w, line + side * w], 2).reshape(-1, 3)
    up = norm(np.cross(d, side)); up = up * np.sign((up * nor).sum(-1, keepdims=True) + 1e-9)
    N = np.repeat(norm(up * 0.15 + nor * 0.85)[:, :, None], 2, 2)
    N = norm(N + np.stack([-side, side], 2) * 0.22).reshape(-1, 3)
    u0, u1 = (column + 0.05) / 8, (column + 0.95) / 8
    uv = np.stack([np.stack([np.repeat(u0[:, None], m, 1), np.repeat(u1[:, None], m, 1)], 2), np.repeat(np.repeat((0.995 - 0.98 * t)[None, :, None], n, 0), 2, 2)], -1).reshape(-1, 2)
    a = (np.arange(n)[:, None] * m + np.arange(m - 1)[None]).ravel() * 2
    tri = np.concatenate([np.stack([a, a + 1, a + 2], 1), np.stack([a + 1, a + 3, a + 2], 1)])
    f = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    bad = (f * N[tri[:, 0]]).sum(1) < 0
    tri[bad] = tri[bad][:, ::-1]
    return P, N, tri, uv

class Head:
    """What the hair needs of a person: the skin of the head and neck and how far a point lies inside the hairline or the beard."""
    def __init__(self, p, line=0.0, temples=0.012, nape=-0.035, bald=0.0):
        self.p, lm, k = p, p.lm, p.k
        self.k, self.lm = k, lm
        q, _ = p.faces(['head'])
        tr, _ = p.faces(['trunk'], lambda P: (P[:, 1] > 1.36 * k) & (np.abs(P[:, 0]) < 0.13 * k))
        self.quads = q
        self.i = np.unique(np.concatenate([q, tr]))
        X = p.P[self.i]
        ear = (np.hypot((X[:, 1] - lm['ear'][1]) / 1.3, X[:, 2] - lm['ear'][2] - 0.006 * k) < 0.027 * k) & (np.abs(X[:, 0]) > 0.062 * k)
        S, N = X.copy(), p.N[self.i].copy()  # hair passes over the ears as if only the side of the head were there
        S[ear, 0] = np.sign(S[ear, 0]) * np.minimum(np.abs(S[ear, 0]), lm['ear'][0] - 0.013 * k if lm['ear'][0] > 0 else 0.066 * k); N[ear] = np.stack([np.sign(S[ear, 0]), np.zeros(ear.sum()), np.zeros(ear.sum())], 1)
        self.S = (S, N)
        self.top = np.array([0, lm['top'][1], (lm['back'][2] * 0.6 + lm['eye'][2] * 0.4)])
        self.args = (line, temples, nape, bald)
    def scalp(self, Q):
        """Metres inside the hairline (negative outside)."""
        lm, k = self.lm, self.k
        line, temples, nape, bald = self.args
        e, ear = lm['eye'], lm['ear']
        front = smooth(ear[2] - 0.026 * k, ear[2] - 0.060 * k, Q[:, 2])
        side = smooth(0.020 * k, 0.058 * k, np.abs(Q[:, 0])) * front
        y = ear[1] - 0.012 * k + (e[1] + (0.066 + line) * k - ear[1] + 0.012 * k) * front + temples * k * side * smooth(0.075 * k, 0.05 * k, np.abs(Q[:, 0]))
        y = y - 0.022 * k * np.exp(-((Q[:, 2] - (ear[2] - 0.032 * k)) / (0.010 * k)) ** 2) * smooth(0.055 * k, 0.066 * k, np.abs(Q[:, 0]))  # sideburns, in front of the ears
        y = np.where(Q[:, 2] > ear[2], np.maximum(y, ear[1] + 0.024 * k - 1.7 * np.maximum(0, Q[:, 2] - ear[2] - 0.006 * k)), y)  # round the back of the ear
        y = np.maximum(y, ear[1] + nape * k)
        d = Q[:, 1] - y
        # The ears stay free.
        d = np.minimum(d, np.hypot((Q[:, 1] - ear[1]) / 1.25, Q[:, 2] - ear[2] - 0.004 * k) - 0.026 * k + 0.05 * k * smooth(0.066 * k, 0.06 * k, np.abs(Q[:, 0])))
        if bald:
            d = np.minimum(d, np.hypot(Q[:, 0], np.maximum(0, Q[:, 2] - self.top[2] - 0.01 * k)) - bald * k)
        return d
    def beard(self, Q, cheek=0.0):
        """Metres inside the beard."""
        lm, k = self.lm, self.k
        chin, nose, ear = lm['chin'], lm['nose'], lm['ear']
        side = np.abs(Q[:, 0])
        top = nose[1] - 0.013 * k + smooth(0.030 * k, 0.064 * k, side) * (ear[1] - nose[1] + 0.004 * k) - (0.012 + cheek) * k * np.exp(-((side - 0.043 * k) / (0.013 * k)) ** 2)
        d = np.minimum(top - Q[:, 1], ear[2] - (0.004 + 0.018 * smooth(ear[1] - 0.045 * k, ear[1] - 0.026 * k, Q[:, 1])) * k - Q[:, 2])
        d = np.minimum(d, 0.004 * k + 0.03 * k * smooth(0.068 * k, 0.045 * k, side))
        d = np.minimum(d, np.where(Q[:, 1] > nose[1] - 0.012 * k, 0.0105 * k - np.abs(Q[:, 2] - ear[2] + 0.0335 * k), 1))  # a narrow strip in front of the ears
        lip = np.hypot(Q[:, 0] / (0.027 * k), (Q[:, 1] - (nose[1] - 0.031 * k)) / (0.0085 * k))
        d = np.minimum(d, (lip - 1) * 0.009 * k)
        return np.minimum(d, Q[:, 1] - (chin[1] - 0.028 * k) - 0.35 * np.maximum(0, Q[:, 2] - chin[2] - 0.03 * k))

def cap(fig, h, d, thick, name, dye='hair', mat='fuzz', col=(255, 255, 255), keep=(1, 1, 1, 1), share=0.25, more=None):
    """Hair as a layer over the skin. d: metres inside its edge for every point of the head; the edge dips under the skin, so its outline is smooth."""
    p, k = h.p, h.k
    q = h.quads[(d[h.quads] > -0.012 * k).all(1)]
    off = -0.0025 * k * smooth(0.002 * k, -0.010 * k, d) + thick * k * smooth(-0.002 * k, 0.022 * k, d) + 0.0006 * k * smooth(-0.004 * k, 0.004 * k, d)
    S = p.P + p.N * off[:, None]
    if more is not None:
        S = S + more
    r = S - (h.top - [0, 0.09 * k, 0])
    a, lat = np.arctan2(r[:, 0], r[:, 2]), np.arctan2(r[:, 1], np.hypot(r[:, 0], r[:, 2]))
    u = a[q]
    u = np.where(u - u[:, :1] > np.pi, u - 2 * np.pi, np.where(u - u[:, :1] < -np.pi, u + 2 * np.pi, u)) * 0.09 * k
    from people_figure import quads_to_tris
    t, u = quads_to_tris(q, np.stack([u, lat[q] * 0.1 * k], -1))
    fig.add(name, S, t, u, p.W, mat, dye, col=col, share=share, keep=keep, shade=False)

def pick(rng, h, d, count, lo=0.0, weight=None, thin=None):
    """Roots spread evenly over the part of the head where d > lo."""
    p = h.p
    t = np.concatenate([h.quads[:, [0, 1, 2]], h.quads[:, [0, 2, 3]]])
    m = d[t].mean(1) > lo
    t = t[m]
    A = np.linalg.norm(np.cross(p.P[t[:, 1]] - p.P[t[:, 0]], p.P[t[:, 2]] - p.P[t[:, 0]]), axis=1)
    if weight is not None:
        A = A * weight(p.P[t].mean(1))
    if thin:  # fewer towards the edge
        A = A * (0.16 + 0.84 * smooth(0, thin, d[t].mean(1)))
    c = np.cumsum(A) / A.sum()
    j = np.minimum(np.searchsorted(c, (np.arange(count) + rng.uniform(0, 1, count)) / count), len(t) - 1)
    a, b = rng.uniform(0, 1, count), rng.uniform(0, 1, count)
    s = a + b > 1
    a, b = np.where(s, 1 - a, a), np.where(s, 1 - b, b)
    return p.P[t[j, 0]] * (1 - a - b)[:, None] + p.P[t[j, 1]] * a[:, None] + p.P[t[j, 2]] * b[:, None]

def clear(h, line):
    """Locks that do not hang over the lobe of an ear or beside it."""
    e, k = h.lm['ear'], h.k; y, z, x = line[..., 1] - e[1], line[..., 2] - e[2], np.abs(line[..., 0])
    return ~((y < -0.012 * k) & (y > -0.052 * k) & (z > -0.029 * k) & (z < 0.028 * k) & (x > 0.055 * k)).any(1)

def tones(rng, n, m, grey=0.0, dark=0.78, vary=0.085):
    """Colours of locks: darker at the root, every lock a little different, some of them greyer."""
    t = np.linspace(0, 1, m)
    tone = np.clip(1 + rng.normal(0, vary, n), 0.75, 1.25)[:, None] * (dark + (1 - dark) * smooth(0, 0.5, t))[None]
    warm = 1 + rng.normal(0, 0.03, n)
    c = np.stack([tone * warm[:, None], tone, tone / warm[:, None]], -1)
    if grey:
        g = (rng.uniform(0, 1, n) < grey)[:, None, None]
        c = np.where(g, c + (0.55 if grey < 0.5 else 0.12), c)
    return np.clip(np.repeat(c[:, :, None], 2, 2).reshape(-1, 3) * 235, 0, 255)

def hair(fig, p, long=0.06, thick=0.006, count=290, style='fringe', line=0.0, temples=0.012, nape=-0.035, bald=0.0, grey=0.0, wave=True, seed=1, dye='hair', width=0.0115, lift=0.0055, only=None):
    """style: 'fringe' (falls forward over the brow), 'down' (what shows under a cap), 'parted' (from the middle to both sides), 'back'."""
    h = Head(p, line, temples, nape, bald)
    k, rng = p.k, np.random.default_rng(seed)
    d = h.scalp(p.P)
    if only is not None:  # hair that shows under a veil
        d = np.minimum(d, only(p.P))
    cap(fig, h, d - 0.007 * k, thick, 'hair', dye=dye, col=(205, 205, 205), keep=(1, 1, 0, 0), share=0.2)
    capped = lambda X: thick * k * smooth(-0.002 * k, 0.022 * k, h.scalp(X) - 0.007 * k)
    cap(fig, h, d, thick + 0.35 * lift + 0.004, 'hair-far', dye=dye, col=(150, 150, 150), keep=(0, 0, 1, 1), share=0.3)
    front = lambda X: smooth(h.lm['ear'][2] - 0.02 * k, h.lm['ear'][2] - 0.07 * k, X[:, 2])
    fore = lambda X: smooth(h.top[2] + 0.045 * k, h.top[2] - 0.010 * k, X[:, 2])  # everything before the crown is combed
    def flow(X):
        r = X - h.top
        v = r * [1, 0.3, 1]
        if style == 'parted':
            v = norm(v) + np.stack([np.sign(X[:, 0]) * 2.6, np.full(len(X), 0.0), np.full(len(X), 1.7)], 1) * fore(X)[:, None]
        if style == 'down':  # under a cap
            v = r * [0.35, 0, 0.35] + [0, -1.0 * k, 0]
        if style == 'back':
            v = norm(v) + np.array([0, 0.3, 2.4]) * fore(X)[:, None]
        return norm(v)
    rim = lambda X: (0.3 if long < 0.12 else 1.0) + 0.7 * smooth(0.034 * k, 0.018 * k, h.scalp(X)) + 1.2 * ((np.abs(X[:, 0]) > 0.052 * k) & (np.abs(X[:, 2] - h.lm['ear'][2]) < 0.045 * k) & (h.scalp(X) < 0.02 * k))  # most of them where the cap ends: the eye sees them at the edge
    def layer(n, w, m, keep, name, grown):
        root = pick(rng, h, d, n, 0.002 * k if style == 'fringe' else 0.0, rim)
        s = norm(flow(root) + rng.normal(0, 0.16, (n, 3)))
        L = long * k * rng.uniform(0.75, 1.15, n) * (1 - (0.25 if style == 'fringe' else 0) * front(root))
        beside = (np.abs(root[:, 0]) > 0.052 * k) & (np.abs(root[:, 2] - h.lm['ear'][2]) < 0.045 * k)
        inside = np.where(beside, 1, smooth(0, 0.016 * k, h.scalp(root))); L *= 0.5 + 0.5 * inside  # short and thin at the hairline
        if long < 0.12:  # nothing hangs over the lobes of the ears
            L = np.where(beside, np.minimum(L, np.maximum(root[:, 1] - h.lm['ear'][1] + 0.012 * k, 0.010 * k)), L)
        a, b = grow(root, s, L, h.S, (lift * rng.uniform(0.2, 0.8, n) + grown) * k, m, 0.42, flow, under=capped, light=None if style in ('fringe', 'down') else lambda X: 1 - 0.94 * fore(X) * smooth(0.080 * k, 0.062 * k, np.abs(X[:, 0])))
        if long < 0.12:
            free = clear(h, a); a, b, inside, n = a[free], b[free], inside[free], int(free.sum())
        P, N, t, uv = ribbons(a, b, w * k * rng.uniform(0.6, 1.2, n) * (0.62 + 0.38 * inside), rng.integers(0, 4, n), 0.72)
        fig.add(name, P, t, uv, head_weights(p, P), 'hair', dye, col=tones(rng, n, m + 1, grey, 0.9, 0.05), nor=N, share=1, keep=keep, shade=False, fix=1)
    layer(count, width, 3 if long < 0.075 else 4, (1, 0, 0, 0), 'locks', 0)
    layer(max(12, count // 4), width * 2.0, 2, (0, 1, 0, 0), 'locks-mid', -0.002)
    return h, d

def head_weights(p, P):
    from people_figure import nearest_weights
    i = np.unique(p.faces(['head'])[0])
    return nearest_weights(P, p.P[i], p.W[i], 4)

def beard(fig, p, h=None, long=0.03, count=250, thick=0.0026, grey=0.0, seed=2, dye='hair', cheek=0.0, width=0.0085, moustache=True, spread_=0.25):
    h = h or Head(p)
    k, rng, lm = p.k, np.random.default_rng(seed), p.lm
    d = h.beard(p.P, cheek)
    low = smooth(lm['nose'][1] - 0.02 * k, lm['chin'][1] + 0.012 * k, p.P[:, 1]) * smooth(0.06 * k, 0.035 * k, np.abs(p.P[:, 0])) * smooth(0.0, 0.018 * k, d)
    more = low[:, None] * np.array([0, -0.45, -0.10]) * long * k
    cap(fig, h, d - 0.012 * k * (1 - 0.7 * low) * (1 - 0.8 * smooth(lm['ear'][1] - 0.045 * k, lm['ear'][1] - 0.030 * k, p.P[:, 1]) * smooth(0.055 * k, 0.062 * k, np.abs(p.P[:, 0]))), thick, 'beard', dye=dye, col=(185, 185, 185), keep=(1, 1, 0, 0), share=0.14, more=more * 0.7)
    cap(fig, h, d, thick + 0.004, 'beard-far', dye=dye, col=(140, 140, 140), keep=(0, 0, 1, 1), share=0.2, more=more * 1.5)
    chinw = lambda X: smooth(lm['nose'][1] - 0.02 * k, lm['chin'][1] + 0.01 * k, X[:, 1]) * smooth(0.066 * k, 0.03 * k, np.abs(X[:, 0]))
    def layer(n, w, m, keep, name):
        root = pick(rng, h, d, n, -0.0015 * k, lambda X: 0.5 + 1.2 * chinw(X) + 2.2 * smooth(lm['ear'][1] - 0.045 * k, lm['ear'][1] - 0.028 * k, X[:, 1]), thin=0.014 * k)
        c = chinw(root)
        s = np.stack([root[:, 0] / (0.06 * k) * spread_, np.full(n, -1.0), -0.12 - 0.16 * c], 1) + rng.normal(0, 0.13, (n, 3))
        burn = smooth(lm['ear'][1] - 0.040 * k, lm['ear'][1] - 0.026 * k, root[:, 1]) * smooth(0.05 * k, 0.06 * k, np.abs(root[:, 0])); inside = smooth(-0.002 * k, 0.012 * k, h.beard(root, cheek))
        s = s * (1 - burn[:, None]) + np.array([0, -1.0, -0.25]) * burn[:, None]  # in front of the ears close to the skin
        L = (k * (0.013 + (long - 0.004) * c) * rng.uniform(0.7, 1.2, n) + 0.004) * (0.55 + 0.45 * inside) * (1 - 0.25 * burn)
        a, b = grow(root, s, L, h.S, k * rng.uniform(0.002, 0.0065, n) * (1 - 0.6 * burn), m, 0.34, hug=0.45)
        free = clear(h, a); a, b, L, c, inside, n = a[free], b[free], L[free], c[free], inside[free], int(free.sum())
        P, N, t, uv = ribbons(a, b, w * k * rng.uniform(0.7, 1.2, n) * (0.7 + 0.45 * c) * (0.6 + 0.4 * inside), rng.integers(4, 8, n))
        fig.add(name, P, t, uv, head_weights(p, P), 'hair', dye, col=tones(rng, n, m + 1, grey, 0.8), nor=N, share=1, keep=keep, shade=False, fix=1)
    layer(count, width, 3, (1, 0, 0, 0), 'beard-locks')
    layer(max(10, count // 5), width * 2.0, 2, (0, 1, 0, 0), 'beard-mid')
    if moustache:
        n = 26
        x = np.linspace(-1, 1, n) + rng.normal(0, 0.03, n)
        i = np.unique(p.faces(['head'])[0])
        y = lm['nose'][1] - 0.0165 * k - 0.006 * k * np.abs(x)
        root = np.stack([x * 0.022 * k, y, np.full(n, lm['nose'][2])], 1)
        F = p.P[i][(p.P[i][:, 2] < lm['ear'][2] - 0.05 * k)]
        root[:, 2] = [F[np.argmin((F[:, 0] - r[0]) ** 2 + (F[:, 1] - r[1]) ** 2)][2] for r in root]
        s = np.stack([np.sign(x) * (0.35 + 0.75 * np.abs(x)), np.full(n, -0.75), np.full(n, -0.12)], 1)
        a, b = grow(root, s, k * (0.0105 + 0.0165 * np.abs(x)) * rng.uniform(0.85, 1.15, n), h.S, k * rng.uniform(0.0012, 0.0026, n), 3, 0.18, hug=0.8)
        P, N, t, uv = ribbons(a, b, np.full(n, 0.0085 * k), rng.integers(4, 8, n))
        fig.add('moustache', P, t, uv, head_weights(p, P), 'hair', dye, col=tones(rng, n, 4, grey, 0.95), nor=N, share=1, keep=(1, 1, 0, 0), shade=False, fix=1)
    return d

def shadow(p, h=None, scalp=None, beard=None, colour=(0.62, 0.56, 0.52), hat=None):
    """Tint of the skin under hair and beard (0-255 per point), so that no pale skin shows between the locks."""
    c = np.ones((len(p.P), 3)); k = p.k
    for d, w in ((scalp, 1.0), (beard, 0.9)):
        if d is not None:
            c *= 1 - (1 - np.array(colour)) * (w * smooth(-0.013 * k, 0.008 * k, d))[:, None]
    if beard is not None:  # the lips between the hairs keep their colour
        n = p.lm['nose']; lips = smooth(1.15, 0.75, np.hypot(p.P[:, 0] / (0.027 * k), (p.P[:, 1] - (n[1] - 0.031 * k)) / (0.0105 * k))) * (p.P[:, 2] < p.lm['ear'][2] - 0.06 * k); c = c * (1 - lips[:, None]) + lips[:, None]
    if hat is not None:  # dim light under the edge of a cap (height above the eyes)
        y = (p.P[:, 1] - p.lm['eye'][1]) / k - hat
        c *= 1 - np.array([0.30, 0.36, 0.40]) * (smooth(-0.020, -0.001, y) * (p.P[:, 1] > p.lm['eye'][1]))[:, None]
    return c * 255
