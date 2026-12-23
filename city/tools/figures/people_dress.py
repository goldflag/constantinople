"""Things sewn on, put over or put on the head: borders, patches, aprons, mantles, veils, caps, armour."""
import numpy as np
import people_clothes as C
from people_clothes import smooth, norm
from people_figure import *
from people_figure import nearest_weights, spread

def sample(G, D, r, c, wrap=False):
    """Points of a draped cloth at the fractional rows r and columns c of its index grid G."""
    n, m = G.shape
    r = np.clip(r, 0, n - 1.001); c = np.mod(c, m) if wrap else np.clip(c, 0, m - 1.001)
    i, j = r.astype(int), c.astype(int)
    a, b = (r - i)[..., None], (c - j)[..., None]
    j2 = (j + 1) % m if wrap else np.minimum(j + 1, m - 1); i2 = np.minimum(i + 1, n - 1)
    return D[G[i, j]] * (1 - a) * (1 - b) + D[G[i, j2]] * (1 - a) * b + D[G[i2, j]] * a * (1 - b) + D[G[i2, j2]] * a * b

def sewn(fig, cloth, D, W, G, rows, cols, mat, dye, name, col=(255, 255, 255), lift=0.0035, wrap=False, uv=None, keep=(1, 1, 0, 0), step=0.0115, share=0.25):
    """A piece of cloth sewn on: rows, cols: 2-D arrays of fractional rows and columns in G. uv: metres, same shape."""
    n, m = rows.shape
    P, w = sample(G, D, rows, cols, wrap), sample(G, W, rows, cols, wrap)
    I = np.arange(n * m).reshape(n, m)
    q = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
    uv = np.stack([cols * step, -rows * step], -1) if uv is None else uv
    P, w, U = P.reshape(-1, 3), w.reshape(-1, W.shape[1]), uv.reshape(-1, 2)
    t, u = quads_to_tris(q, U[q])
    N = normals(P, t)
    Nc = normals(D, cloth.tris())
    near = sample(G, Nc, rows, cols, wrap).reshape(-1, 3)
    if (N * near).sum() < 0:
        t, u, N = t[:, ::-1], u[:, ::-1], -N
    P = P + norm(near) * lift
    fig.add(name, P, t, u, w, mat, dye, col=col, nor=norm(N + near), share=1 if not keep[2] else share, keep=keep, **({} if keep[2] else {'fix': 1}))

def front_grid(c):
    """Yoke and trunk in one grid down the front: rows from the neck to the hem, columns from the left to the right side."""
    nf = int(np.sum(np.isin(c.trunk[0], c.yoke[-1])) // 2)
    return np.concatenate([c.yoke[:, :nf], c.trunk[1:, :nf]]), nf

def clavi(fig, c, D, W, mat='braid', dye='none', at=0.085, width=0.036, k=1.0, col=(255, 255, 255), until=None, step=0.0115):
    """Two woven bands over the shoulders down the front."""
    G, nf = front_grid(c)
    s = step * k
    rows = np.arange(3, len(G) if until is None else int(until / s), 2.0)
    for q in (-1, 1):
        mid = (nf - 1) / 2 + q * at / s * (1 - 0.35 * smooth(len(c.yoke), 0, rows))
        cc = np.stack([mid - width / s / 2, mid, mid + width / s / 2], 1)
        rr = np.repeat(rows[:, None], 3, 1)
        uv = np.stack([rr * s, np.broadcast_to([0.0, 0.02, 0.04], rr.shape)], -1) if mat == 'braid' else None
        sewn(fig, c, D, W, G, rr, cc, mat, dye, 'clavus', col=col, uv=uv, step=s)

def disc(fig, c, D, W, G, r, cc, radius, mat, dye, name='roundel', k=1.0, col=(255, 255, 255), wrap=False, step=0.0115, ring='braid', square=False, rng=None):
    """Round (or square) piece on breast, thigh or sleeve; with `ring` a border of that material."""
    s = step * k
    a = np.linspace(0, 2 * np.pi, 21)
    def polar(r0, r1, n):
        q = np.linspace(r0, r1, n)[:, None]
        f = 1 / np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))) ** (0.92 if square else 0)
        if rng is not None:
            f = f * (1 + 0.05 * np.sin(3 * a + rng.uniform(0, 6)) + 0.03 * np.sin(5 * a + rng.uniform(0, 6)))
        return r + q * f * np.sin(a) / s, cc + q * f * np.cos(a) / s, q, f
    r1, c1, q, f = polar(0.001, radius * (0.72 if ring else 1), 4)
    sewn(fig, c, D, W, G, r1, c1, mat, dye, name, col=col, wrap=wrap, step=s)
    if ring:
        r2, c2, q, f = polar(radius * 0.7, radius, 2)
        uv = np.stack([np.broadcast_to(a * radius * 0.85, r2.shape), np.broadcast_to(np.array([[0.0], [0.04]]), r2.shape)], -1)
        sewn(fig, c, D, W, G, r2, c2, ring, 'none', name + '-ring', wrap=wrap, uv=uv if ring == 'braid' else None, step=s, lift=0.0042)

def patches(fig, c, D, W, rng, count, mat='homespun', dye='second', k=1.0, step=0.0115):
    """Mends of the poor."""
    for _ in range(count):
        G, r = c.trunk, rng.uniform(0.35, 0.92) * len(c.trunk)
        t = rng.integers(170, 255)
        disc(fig, c, D, W, G, r, rng.uniform(0, G.shape[1]), rng.uniform(0.03, 0.055) * k, mat, dye, 'patch', k, col=(t, t, t), wrap=True, step=step, ring=None, square=True, rng=rng)

def apron(fig, p, c, D, W, mat='leather', dye='leather', top=0.09, bottom=0.62, half=0.23, bib=0.13, step=0.0115, col=(255, 255, 255)):
    """Apron over the front of a tunic, with a bib and a neck strap. top, bottom: rows as shares of the front."""
    G, nf = front_grid(c)
    k, s = p.k, step * p.k
    nb = c.trunk[:, 0].tolist().index(c.belt[0][0]) + len(c.yoke) - 1 if c.belt else int(len(G) * 0.45)
    r0, r1 = int(len(G) * top), int(len(G) * bottom) if bottom < 1 else len(G) - 1
    rows = np.unique(np.concatenate([np.arange(r0, nb, 2.0), np.arange(nb, r1, 1.7)]))
    w = np.where(rows < nb - 3, bib, bib + (half - bib) * smooth(nb - 3, nb + 2, rows))
    x = np.linspace(-1, 1, 15)
    cc = (nf - 1) / 2 + x[None] * np.minimum(w[:, None] / s, (nf - 1) / 2 - 0.5)
    sewn(fig, c, D, W, G, np.repeat(rows[:, None], 15, 1), cc, mat, dye, 'apron', col=col, lift=0.0065, step=s, keep=(1, 1, 1, 1))
    for q in (-1, 1):
        rr = np.arange(0, r0 + 2, 1.5)
        m = (nf - 1) / 2 + q * (bib - 0.012) / s * (0.62 + 0.38 * rr / max(1, r0))
        sewn(fig, c, D, W, G, np.repeat(rr[:, None], 2, 1), np.stack([m - 0.011 / s, m + 0.011 / s], 1), mat, dye, 'apron-strap', col=col, lift=0.0055, step=s)

def cuirass(fig, p, c, D, W, mat='lamellar', dye='none', hem=0.80, col=(255, 255, 255), lift=0.009, sleeve=0.36, step=0.0115, skirt=True):
    """Armour over a padded coat: the trunk of the garment covered with plates, a short flap over each upper arm and leather strips below."""
    k, s = p.k, step * p.k
    T, Y = c.trunk, c.yoke
    ys = D[T].mean(1)[:, 1]
    r1 = int(np.argmin(np.abs(ys - hem * k)))
    N = normals(D, c.tris())
    # Trunk, all round
    M = T.shape[1]
    rows = np.arange(0, r1 + 1, 2.0); cc = np.linspace(0, M, 57)
    R, K = np.meshgrid(rows, cc, indexing='ij')
    girth = np.linalg.norm(np.diff(D[T[len(T) // 6]], axis=0), axis=1).sum() / M
    sewn(fig, c, D, W, T, R, K, mat, dye, 'cuirass', share=0.6, col=col, lift=lift, wrap=True, uv=np.stack([np.round(M * girth / 0.24) * 0.24 * K / M, -R * s], -1), keep=(1, 1, 1, 1))
    # Yoke: from under the neck to the armholes
    ny = len(Y)
    rows = np.arange(4, ny - 0.5, 2.0); cc = np.linspace(0, Y.shape[1], 61)
    R, K = np.meshgrid(np.append(rows, ny - 1), cc, indexing='ij')
    sewn(fig, c, D, W, Y, R, K, mat, dye, 'cuirass-top', share=0.5, col=col, lift=lift, wrap=True, uv=np.stack([np.round(Y.shape[1] * s / 0.24) * 0.24 * K / Y.shape[1], -R * s], -1), keep=(1, 1, 1, 1))
    # Flaps over the upper arms, strips over the hips
    for q in 'LR':
        S = c.sleeve[q]
        rows = np.linspace(0, len(S) * sleeve, 7); cc = np.linspace(0, S.shape[1], 21)
        R, K = np.meshgrid(rows, cc, indexing='ij')
        sewn(fig, c, D, W, S, R, K, mat, dye, 'cuirass-arm', col=col, lift=lift + 0.002, wrap=True, uv=np.stack([0.48 * K / S.shape[1], -R * s], -1), keep=(1, 1, 1, 0))
    if skirt:
        n = 26
        for i in range(n):
            c0, c1 = M * (i + 0.06) / n, M * (i + 0.94) / n
            R, K = np.meshgrid(np.linspace(r1 - 2, r1 + 0.13 * k / s, 4), np.array([c0, c1]), indexing='ij')
            sewn(fig, c, D, W, T, R, K, 'leather', 'leather', 'pteruges', lift=lift * 0.8 + 0.002 * (i % 2), wrap=True, step=s, keep=(1, 1, 0, 0))

def headwear(fig, p, y0, profile, mat, dye, name='hat', margin=0.006, tilt=0.0, col=(255, 255, 255), n=28, share=0.2, back=0.0, keep=(1, 1, 1, 1), round_=0.1, wobble=0.0, seed=4):
    """A cap or helmet turned round the outline of the head. y0: height of its edge above the eyes; profile: [(size 0-1 of the edge outline, height above the edge)] up to the crown.
    tilt: metres the edge lies lower at the back."""
    k, lm = p.k, p.lm
    H = np.unique(p.faces(['head'])[0])
    P = p.P[H]
    y = lm['eye'][1] + y0 * k
    band = P[np.abs(P[:, 1] - y) < 0.02 * k]
    band = band[np.abs(band[:, 0]) < lm['ear'][0] - 0.004 * k] if len(band) else P
    o = C.outline(C.hull2(band[:, [0, 2]]), margin * k, 200, round_=round_)
    c0 = o.mean(0)
    ring = C.at_fraction(o, np.linspace(0, 1, n, endpoint=False)) - c0
    pts, uv, m = [], [], len(profile)
    L = np.linalg.norm(np.diff(np.concatenate([ring, ring[:1]]), axis=0), axis=1); s = np.concatenate([[0], np.cumsum(L)])
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, 4); a = np.arctan2(ring[:, 0], -ring[:, 1])
    uneven = np.sin(2 * a + ph[0]) + 0.6 * np.sin(3 * a + ph[1]) + 0.35 * np.sin(5 * a + ph[2])
    v = 0
    for j, (r, h) in enumerate(profile):
        if j:
            v += np.hypot((r - profile[j - 1][0]) * 0.09, h - profile[j - 1][1]) * k
        # never inside the skull
        yy = y + h * k
        if yy < P[:, 1].max() - 0.004 * k and h > 0.012:
            b2 = P[np.abs(P[:, 1] - yy) < 0.009 * k][:, [0, 2]]; b2 = b2[np.abs(b2[:, 0]) < lm['ear'][0] - 0.004 * k]
            if len(b2) > 6:
                dirs = norm(ring); sh = np.array([0, back * k * (h / max(profile[-1][1], 1e-6)) ** 2])
                need = ((b2 - c0 - sh) @ dirs.T).max(0) + 0.009 * k
                r = np.maximum(r, need / np.linalg.norm(ring, axis=1))[:, None]
                pts.append(np.stack([c0[0] + ring[:, 0] * r[:, 0], np.full(n, yy), c0[1] + ring[:, 1] * r[:, 0] + sh[1]], 1)); uv.append(np.stack([s, np.full(n + 1, v)], 1))
                continue
        drop = -tilt * k * smooth(-0.06 * k, 0.09 * k, ring[:, 1]) * max(0, 1 - h / 0.08)
        pts.append(np.stack([c0[0] + ring[:, 0] * r, y + h * k + drop + wobble * k * uneven * np.clip(r - 1.0, 0, 1), c0[1] + ring[:, 1] * r + back * k * (h / max(profile[-1][1], 1e-6)) ** 2], 1))
        uv.append(np.stack([s, np.full(n + 1, v)], 1))
    P2 = np.concatenate(pts)
    q, u = [], []
    for j in range(m - 1):
        for i in range(n):
            i2 = (i + 1) % n
            q.append([j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i])
            u.append([uv[j][i], uv[j][i + 1], uv[j + 1][i + 1], uv[j + 1][i]])
    t, u = quads_to_tris(np.array(q), np.array(u))
    f = np.cross(P2[t[:, 1]] - P2[t[:, 0]], P2[t[:, 2]] - P2[t[:, 0]])
    out = P2[t].mean(1) - [c0[0], y + 0.02, c0[1]]
    if (f * out).sum() < 0:
        t, u = t[:, ::-1], u[:, ::-1]
    W = np.zeros((len(P2), 48)); W[:, IX['head']] = 1
    N = normals(P2, t)
    fig.add(name, P2, t, u, W, mat, dye, col=col, nor=N, share=share, keep=keep)
    return y

DOME = lambda h, n=6, p=2.0: [(max(0.02, (1 - (i / n) ** p) ** (1 / p)), h * i / n) for i in range(n + 1)]
CONE = lambda h, bow=0.25, n=6: [(max(0.02, 1 - (i / n) + bow * np.sin(np.pi * i / n)), h * i / n) for i in range(n + 1)]

def fibula(fig, p, at, normal, size=0.02, mat='gold', dye='none', col=(255, 255, 255)):
    """Round brooch."""
    n = 14; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    z = norm(np.asarray(normal, float)); x = norm(np.cross([0, 1.0, 0], z)); y = np.cross(z, x)
    P = np.concatenate([[at + z * 0.0042]] + [at + (x * np.cos(a)[:, None] + y * np.sin(a)[:, None]) * size * r + z * h for r, h in ((0.42, 0.0045), (0.5, 0.0024), (0.90, 0.003), (1.0, -0.002))])
    t = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    for j in range(3):
        for i in range(n):
            a0, a1, b0, b1 = 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n
            t += [[a0, b0, a1], [a1, b0, b1]]
    t = np.array(t)
    f = np.cross(P[t[0, 1]] - P[t[0, 0]], P[t[0, 2]] - P[t[0, 0]])
    if f @ z < 0:
        t = t[:, ::-1]
    W = nearest_weights(P, p.body.P[p.body.trunk], p.body.W[p.body.trunk], 6)
    fig.add('fibula', P, t, P[:, :2], W, mat, dye, col=col, share=1, keep=(1, 1, 0, 0), fix=1)
