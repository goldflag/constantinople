"""Heads, hands, feet and legs: which parts of the body stay visible, their place in the skin layout, eyes."""
import numpy as np
import people_body as B

# Layout of a skin picture (0-1, v upwards): source rectangle in MakeHuman's layout -> place in ours. Same for all five skins.
ATLAS = {
    'head': ((0.641, 0.149, 0.994, 0.818), (0.006, 0.006, 0.536, 0.994)),
    'handR': ((0.361, 0.012, 0.554, 0.197), (0.548, 0.770, 0.768, 0.990)),
    'handL': ((0.570, 0.011, 0.763, 0.196), (0.774, 0.770, 0.994, 0.990)),
    'footR': ((0.023, 0.010, 0.191, 0.169), (0.548, 0.545, 0.768, 0.764)),
    'footL': ((0.198, 0.010, 0.366, 0.169), (0.774, 0.545, 0.994, 0.764)),
    'trunk': ((0.009, 0.138, 0.752, 0.974), (0.548, 0.150, 0.894, 0.539)),
    'mouth': ((0.758, 0.012, 0.924, 0.136), (0.900, 0.470, 0.994, 0.539)),
}
EYE = (0.548, 0.006, 0.688, 0.146)  # round picture of the front of an eye

def islands(b):
    """Name of the piece of the layout for every face of the body, '' for the insides of the eye sockets and all helpers."""
    s = np.nonzero(b.grp == b.groups['body'])[0]
    par = np.arange(len(b.vt))
    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    for q in b.ft[s]:
        r = find(q[0])
        for t in q[1:]:
            par[find(t)] = r
    root = np.array([find(q[0]) for q in b.ft[s]])
    name = np.full(len(b.f), '', object)
    for r in np.unique(root):
        m = s[root == r]
        uv = b.vt[b.ft[m]].reshape(-1, 2)
        c = np.concatenate([uv.min(0), uv.max(0)])
        for k, (q, _) in ATLAS.items():
            if np.abs(c - q).max() < 0.004:
                name[m] = k
    return name

def atlas_uv(b, name):
    """Corner texture coordinates of every face in our layout."""
    uv = b.vt[b.ft].copy()
    for k, (r, q) in ATLAS.items():
        m = name == k
        uv[m] = (uv[m] - [r[0], r[1]]) / [r[2] - r[0], r[3] - r[1]] * [q[2] - q[0], q[3] - q[1]] + [q[0], q[1]]
    return uv

def eyes(b, P, W, rows=6, cols=14):
    """Front halves of the eyeballs with their texture coordinates in the round eye picture. Returns lists of point arrays."""
    out = []
    for s in 'lr':
        i = np.unique(b.f[b.grp == b.groups[f'helper-{s}-eye']])
        c = (P[i].max(0) + P[i].min(0)) / 2
        r = np.linalg.norm(P[i] - c, axis=1).max() * 0.985
        pts, uv, tri = [c + [0, 0, -r * 1.04]], [[0.5, 0.5]], []
        for j in range(1, rows + 1):
            a = np.radians(82) * (j / rows)
            for k in range(cols):
                t = 2 * np.pi * k / cols
                d = np.array([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), -np.cos(a)])
                bulge = 1.04 - 0.04 * min(1, (a / np.radians(28)) ** 2)  # the cornea
                pts.append(c + d * r * bulge)
                q = 0.5 * (j / rows)
                uv.append([0.5 + q * np.cos(t), 0.5 + q * np.sin(t)])
        for k in range(cols):
            tri.append([0, 1 + (k + 1) % cols, 1 + k])
            for j in range(rows - 1):
                a0, a1, b0, b1 = 1 + j * cols + k, 1 + j * cols + (k + 1) % cols, 1 + (j + 1) * cols + k, 1 + (j + 1) * cols + (k + 1) % cols
                tri += [[a0, a1, b0], [a1, b1, b0]]
        pts, uv, tri = np.array(pts), np.array(uv), np.array(tri)
        n = np.cross(pts[tri[0][1]] - pts[tri[0][0]], pts[tri[0][2]] - pts[tri[0][0]])
        if n @ [0, 0, -1] < 0:
            tri = tri[:, ::-1]
        uv = uv * [EYE[2] - EYE[0], EYE[3] - EYE[1]] + [EYE[0], EYE[1]]
        out.append((pts, uv, tri, c, r))
    return out

def landmarks(b, P):
    """A few points of the head used to place hair, beards, caps and veils."""
    body = np.unique(b.f[b.grp == b.groups['body']])
    J = {k: P[i].mean(0) for k, i in b.joints.items()}
    h = P[body]
    top = h[h[:, 1].argmax()]
    eye = (J['joint-l-eye'] if 'joint-l-eye' in J else None)
    e = [(P[np.unique(b.f[b.grp == b.groups[f'helper-{s}-eye']])].mean(0)) for s in 'lr']
    eye = (e[0] + e[1]) / 2
    head = h[(h[:, 1] > eye[1] - 0.12) & (np.abs(h[:, 0]) < 0.11)]
    side = head[np.abs(head[:, 1] - eye[1]) < 0.045]  # not the shoulders, which are close to the ears of a child
    ear = side[np.abs(side[:, 0]).argmax()]
    mid = head[np.abs(head[:, 0]) < 0.006]
    nose = mid[(mid[:, 1] < eye[1]) & (mid[:, 1] > eye[1] - 0.07)]
    nose = nose[nose[:, 2].argmin()]
    chin = mid[(mid[:, 1] < nose[1] - 0.03) & (mid[:, 1] > nose[1] - 0.10)]
    chin = chin[np.lexsort((chin[:, 2],))[0]]
    back = head[(np.abs(head[:, 1] - eye[1]) < 0.03)]
    back = back[back[:, 2].argmax()]
    return dict(top=top, eye=eye, ear=np.array([abs(ear[0]), ear[1], ear[2]]), nose=nose, chin=chin, back=back)
