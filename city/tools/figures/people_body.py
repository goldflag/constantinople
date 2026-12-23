"""Bodies of people from the MakeHuman base mesh (assets CC0 1.0, see data/credits.md), brought into the rest pose of our rig.

Frame of the output: metres, +Y up, the person faces -Z, the left hand is at -X (kit/figure.js).
Runs with Blender's Python (numpy only): /Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13 -I
"""
import json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('FIGURE_SRC', os.path.join(HERE, '../../.cache/figures'))

# ---------------------------------------------------------------- base mesh
class Base:
    pass

def read_base():
    b = Base()
    v, vt, faces, ft, grp = [], [], [], [], []
    groups, cur = {}, None
    for line in open(os.path.join(SRC, 'base.obj')):
        s = line.split()
        if not s:
            continue
        if s[0] == 'v':
            v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt':
            vt.append([float(x) for x in s[1:3]])
        elif s[0] == 'g':
            cur = groups.setdefault(s[1], len(groups))
        elif s[0] == 'f':
            q = [p.split('/') for p in s[1:]]
            i = [int(p[0]) - 1 for p in q]
            t = [int(p[1]) - 1 for p in q]
            if len(i) == 3:
                i.append(i[0]); t.append(t[0])
            faces.append(i); ft.append(t); grp.append(cur)
    b.v = np.array(v) * 0.1
    b.vt = np.array(vt)
    b.f = np.array(faces)
    b.ft = np.array(ft)
    b.grp = np.array(grp)
    b.groups = groups
    sk = json.load(open(os.path.join(SRC, 'default.mhskel')))
    b.joints = {k: np.array(j) for k, j in sk['joints'].items()}
    b.mhbones = {k: (o['head'], o['tail'], o['parent']) for k, o in sk['bones'].items()}
    b.mhweights = json.load(open(os.path.join(SRC, 'default_weights.mhw')))['weights']
    return b

_targets = {}
def target(path):
    if path not in _targets:
        i, d = [], []
        with open(os.path.join(SRC, 'targets', path + '.target')) as fh:
            for line in fh:
                if line[0] == '#':
                    continue
                s = line.split()
                if len(s) == 4:
                    i.append(int(s[0])); d.append([float(x) for x in s[1:]])
        _targets[path] = (np.array(i, int), np.array(d).reshape(-1, 3) * 0.1)
    return _targets[path]

def macro(gender, years, muscle=0.5, weight=0.5, height=0.5, proportions=0.6, race=(0.7, 0.2, 0.1)):
    """Weights of the macro targets, the way MakeHuman defines them. gender 0 = woman, 1 = man; race = caucasian, asian, african."""
    age = (years - 1) / 48 if years < 25 else 0.5 + (years - 25) / 130
    if age < 0.5:
        young = max(0, (age - 0.1875) * 3.2)
        ages = {'baby': max(0, 1 - age * 5.333), 'young': young, 'child': max(0, min(1, 5.333 * age) - young)}
    else:
        old = age * 2 - 1
        ages = {'old': old, 'young': 1 - old}
    genders = {'female': 1 - gender, 'male': gender}
    three = lambda n, x: {'max' + n: max(0, x * 2 - 1), 'min' + n: max(0, 1 - x * 2), 'average' + n: 1 - abs(x * 2 - 1)}
    muscles, weights = three('muscle', muscle), three('weight', weight)
    out = {}
    def add(name, w):
        if w > 1e-4:
            out[name] = out.get(name, 0) + w
    for g, wg in genders.items():
        for a, wa in ages.items():
            if wg * wa < 1e-4:
                continue
            for r, wr in zip(('caucasian', 'asian', 'african'), race):
                add(f'macrodetails/{r}-{g}-{a}', wg * wa * wr)
            for m, wm in muscles.items():
                for h, ww in weights.items():
                    w = wg * wa * wm * ww
                    add(f'macrodetails/universal-{g}-{a}-{m}-{h}', w)
                    for n, wh in (('maxheight', max(0, height * 2 - 1)), ('minheight', max(0, 1 - height * 2))):
                        add(f'macrodetails/height/{g}-{a}-{m}-{h}-{n}', w * wh)
                    if a != 'baby':
                        for n, wh in (('idealproportions', max(0, proportions * 2 - 1)), ('uncommonproportions', max(0, 1 - proportions * 2))):
                            add(f'macrodetails/proportions/{g}-{a}-{m}-{h}-{n}', w * wh)
    return out

def shape(b, targets):
    v = b.v.copy()
    for name, w in targets.items():
        i, d = target(name)
        v[i] += d * w
    return relax_hands(b, v)

# ---------------------------------------------------------------- our bones
SKIRT = [('F', 0), ('FL', 48), ('L', 98), ('BL', 152), ('BR', 208), ('R', 262), ('FR', 312)]  # degrees from the front towards the left
def bone_list():
    L = [('hips', None), ('spine', 'hips'), ('spine2', 'spine'), ('chest', 'spine2'), ('neck', 'chest'), ('head', 'neck'), ('jaw', 'head')]
    for s in 'LR':
        L += [('clavicle' + s, 'chest'), ('upperarm' + s, 'clavicle' + s), ('forearm' + s, 'upperarm' + s), ('twist' + s, 'forearm' + s), ('hand' + s, 'twist' + s),
              ('fingers' + s, 'hand' + s), ('fingertips' + s, 'fingers' + s), ('thumb' + s, 'hand' + s)]
    for s in 'LR':
        L += [('thigh' + s, 'hips'), ('shin' + s, 'thigh' + s), ('foot' + s, 'shin' + s), ('toes' + s, 'foot' + s)]
    for n, _ in SKIRT:
        L += [('skirt' + n, 'hips'), ('skirt' + n + '2', 'skirt' + n)]
    L += [('sleeveL', 'twistL'), ('sleeveR', 'twistR'), ('prop', 'handR')]
    return L
BONES = bone_list()
NAMES = [n for n, _ in BONES]
IX = {n: i for i, n in enumerate(NAMES)}
PARENT = [-1 if p is None else IX[p] for _, p in BONES]
assert len(BONES) == 48

def weight_map(b):
    m = {}
    def under(n, top):
        while n:
            if n == top:
                return True
            n = b.mhbones[n][2]
        return False
    for n in b.mhbones:
        s = n[-1] if n.endswith(('.L', '.R')) else ''
        k = n[:-2] if s else n
        if k in ('root', 'pelvis'): t = 'hips'
        elif k in ('spine05', 'spine04'): t = 'spine'
        elif k in ('spine03', 'spine02'): t = 'spine2'
        elif k in ('spine01', 'breast'): t = 'chest'
        elif k in ('neck01', 'neck02', 'neck03'): t = 'neck'
        elif k in ('clavicle', 'shoulder01'): t = 'clavicle' + s
        elif k.startswith('upperarm'): t = 'upperarm' + s
        elif k == 'lowerarm01': t = 'forearm' + s
        elif k == 'lowerarm02': t = 'twist' + s
        elif k == 'wrist' or k.startswith('metacarpal'): t = 'hand' + s
        elif k.startswith('finger1'): t = 'thumb' + s
        elif k.startswith('finger'): t = ('fingers' if k.endswith('-1') else 'fingertips') + s
        elif k.startswith('upperleg'): t = 'thigh' + s
        elif k.startswith('lowerleg'): t = 'shin' + s
        elif k == 'foot': t = 'foot' + s
        elif k.startswith('toe'): t = 'toes' + s
        elif under(n, 'jaw'): t = 'jaw'
        else: t = 'head'
        m[n] = IX[t]
    return m

def base_weights(b):
    w = np.zeros((len(b.v), 48))
    m = weight_map(b)
    for n, lst in b.mhweights.items():
        a = np.array(lst)
        np.add.at(w, (a[:, 0].astype(int), m[n]), a[:, 1])
    s = w.sum(1, keepdims=True)
    w[s[:, 0] == 0, IX['head']] = 1
    return w / w.sum(1, keepdims=True)

# ---------------------------------------------------------------- posing into the rest pose
def relax_hands(b, v):
    """Closes the spread fingers of MakeHuman's pose and lets them curl the way a hanging hand does. Works in MakeHuman's own frame."""
    v = v.copy()
    J = {k: v[i].mean(0) for k, i in b.joints.items()}
    for s, k in (('L', 1), ('R', -1)):
        h, t = lambda n: J[f'{n}.{s}____head'], lambda n: J[f'{n}.{s}____tail']
        wrist = h('wrist')
        side = norm(h('finger2-1') - h('finger5-1'))
        ahead = norm((h('finger3-1') + h('finger4-1')) / 2 - wrist)
        side = norm(side - ahead * (side @ ahead))
        palm = np.cross(ahead, side) * k  # out of the palm
        if palm @ (t('finger3-3') - h('finger3-1')) < 0:
            palm = -palm
        for f, fan, curl in ((2, 3, (4, 14, 8)), (3, 0.5, (9, 17, 10)), (4, -1.5, (13, 20, 11)), (5, -4, (16, 22, 12))):
            root = h(f'finger{f}-1')
            d = norm(t(f'finger{f}-1') - root)
            flat = norm(d - palm * (d @ palm))
            want = norm(ahead * np.cos(np.radians(fan)) + side * np.sin(np.radians(fan)))
            M, o = minrot(flat, want), root
            chain = []
            for j in (1, 2, 3):
                p = h(f'finger{f}-{j}')
                # Curl about the axis across the finger: bends the finger tip towards the palm.
                axis = np.cross(want, palm)
                C = axisrot(axis, curl[j - 1])
                q = o + M @ (p - root) if j == 1 else chain[-1][0] @ p + chain[-1][1]
                A = C @ (chain[-1][0] if chain else M)
                chain.append((A, q - A @ p))
            # Blend by the weights of the three finger bones, the rest stays with the hand.
            new = np.zeros_like(v); tot = np.zeros(len(v))
            for j, (A, off) in enumerate(chain, 1):
                a = np.array(b.mhweights[f'finger{f}-{j}.{s}']); i = a[:, 0].astype(int)
                new[i] += a[:, [1]] * (v[i] @ A.T + off); tot[i] += a[:, 1]
            for j, (A, off) in enumerate(chain, 1):  # joint cubes move with their bones
                for end in ('head', 'tail'):
                    i = b.joints[f'finger{f}-{j}.{s}____{end}']
                    if j == 1 and end == 'head':
                        continue
                    new[i] = v[i] @ A.T + off; tot[i] = 1
            sel = tot > 0
            v[sel] = v[sel] * (1 - tot[sel, None]) + new[sel]
        # The thumb lies closer to the index finger.
        root = h('finger1-2'); d = norm(t('finger1-3') - root)
        M = minrot(d, norm(d * 0.6 + ahead * 0.5 + palm * 0.12))
        i = np.concatenate([np.array(b.mhweights[f'finger1-{j}.{s}']) for j in (2, 3)])
        w = np.zeros(len(v)); np.add.at(w, i[:, 0].astype(int), i[:, 1])
        for key in ('finger1-2.%s____tail' % s, 'finger1-3.%s____head' % s, 'finger1-3.%s____tail' % s):
            w[b.joints[key]] = 1
        sel = w > 0
        v[sel] += w[sel, None] * ((v[sel] - root) @ M.T + root - v[sel])
    return v

TURN = np.array([-1.0, 1.0, -1.0])  # MakeHuman faces +Z, we face -Z
def norm(v):
    return v / np.linalg.norm(v)
def minrot(a, b):
    a, b = norm(a), norm(b)
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)
def axisrot(axis, deg):
    x, y, z = norm(np.array(axis, float))
    a = np.radians(deg)
    c, s, C = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[x*x*C + c, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, y*y*C + c, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, z*z*C + c]])

def mh_joints(b, v):
    """Joint positions of our bones in a shaped body, our frame: name -> (head, tail)."""
    J = {k: v[i].mean(0) * TURN for k, i in b.joints.items()}
    h, t = lambda n: J[n + '____head'], lambda n: J[n + '____tail']
    o = {}
    hip = (h('upperleg01.L') + h('upperleg01.R')) / 2
    o['hips'] = (hip, h('spine04'))
    o['spine'] = (h('spine04'), h('spine03')); o['spine2'] = (h('spine03'), h('spine01')); o['chest'] = (h('spine01'), h('neck01'))
    o['neck'] = (h('neck01'), h('head')); o['head'] = (h('head'), t('head')); o['jaw'] = (h('jaw'), t('jaw'))
    for s in 'LR':
        S = '.' + s
        mid = (h('lowerarm01' + S) + h('wrist' + S)) / 2
        o['clavicle' + s] = (h('clavicle' + S), h('upperarm01' + S))
        o['upperarm' + s] = (h('upperarm01' + S), h('lowerarm01' + S))
        o['forearm' + s] = (h('lowerarm01' + S), mid)
        o['twist' + s] = (mid, h('wrist' + S))
        k = (h('finger2-1' + S) + h('finger3-1' + S) + h('finger4-1' + S) + h('finger5-1' + S)) / 4
        k2 = (h('finger2-2' + S) + h('finger3-2' + S) + h('finger4-2' + S) + h('finger5-2' + S)) / 4
        k3 = (t('finger2-3' + S) + t('finger3-3' + S) + t('finger4-3' + S) + t('finger5-3' + S)) / 4
        o['hand' + s] = (h('wrist' + S), k); o['fingers' + s] = (k, k2); o['fingertips' + s] = (k2, k3)
        o['thumb' + s] = (h('finger1-2' + S), t('finger1-3' + S))
        o['thigh' + s] = (h('upperleg01' + S), h('lowerleg01' + S)); o['shin' + s] = (h('lowerleg01' + S), h('foot' + S))
        o['foot' + s] = (h('foot' + S), (h('toe1-1' + S) * 2 + h('toe3-1' + S) + h('toe4-1' + S)) / 4); o['toes' + s] = (o['foot' + s][1], (t('toe1-2' + S) + t('toe3-3' + S)) / 2)
    return o

ORDER = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head', 'jaw'] + [n + s for s in 'LR' for n in ('clavicle', 'upperarm', 'forearm', 'twist', 'hand', 'fingers', 'fingertips', 'thumb', 'thigh', 'shin', 'foot', 'toes')]

def rest_dirs(J):
    """Directions of the bones in our rest pose: standing at ease, arms hanging a little away from the body."""
    d = {}
    for n in ORDER:
        d[n] = norm(J[n][1] - J[n][0])
    for s, k in (('L', -1), ('R', 1)):
        d['clavicle' + s] = norm(J['clavicle' + s][1] - J['clavicle' + s][0] + np.array([0, -0.006, 0]))
        d['upperarm' + s] = norm(np.array([k * np.sin(np.radians(23)), -np.cos(np.radians(23)), 0.03]))
        d['forearm' + s] = norm(np.array([k * np.sin(np.radians(13)), -np.cos(np.radians(13)), -0.24]))
        d['twist' + s] = d['forearm' + s]
        d['hand' + s] = norm(np.array([k * np.sin(np.radians(7)), -np.cos(np.radians(7)), -0.20]))
        t = J['thigh' + s][1] - J['thigh' + s][0]
        d['thigh' + s] = norm(np.array([-k * 0.012, -1, t[2] / -t[1]]))
        t = J['shin' + s][1] - J['shin' + s][0]
        d['shin' + s] = norm(np.array([-k * 0.03, -1, t[2] / -t[1]]))
    return d

def rest_frames(J, dirs):
    """World rotation of every bone from MakeHuman's pose to ours."""
    R, turn = {}, {}
    par = dict(BONES)
    for n in ORDER:
        P = R[par[n]] if par[n] else np.eye(3)
        s = n[-1]
        k = -1 if s == 'L' else 1
        if n in ('hips', 'spine', 'spine2', 'chest', 'neck', 'head', 'jaw'):
            R[n] = np.eye(3)
        elif n[:-1] in ('foot', 'toes'):
            foot = J['foot' + s][1] - J['foot' + s][0]
            yaw = np.degrees(np.arctan2(foot[0], -foot[2]))
            R[n] = axisrot((0, 1, 0), yaw - k * 9)  # toes point 9 degrees outwards
        elif n[:-1] in ('fingers', 'fingertips', 'thumb'):
            H = R['hand' + s]
            R[n] = H  # curled already by relax_hands()
        else:
            R[n] = minrot(P @ (J[n][1] - J[n][0]), dirs[n]) @ P
            if n[:-1] == 'forearm':
                # Turn the palm towards the thigh, the index finger forwards and a little inwards. Half of the turn happens in the lower forearm.
                u, now = dirs['hand' + s], R[n] @ HAND_SIDE[s]
                want = np.array([-k * np.sin(np.radians(28)), 0, -np.cos(np.radians(28))])
                flat = lambda q: norm(q - u * (q @ u))
                now, want = flat(now), flat(want)
                turn[s] = np.degrees(np.arctan2(np.cross(now, want) @ u, now @ want))
            if n[:-1] == 'twist':
                R[n] = axisrot(dirs[n], turn[s] * 0.5) @ R[n]
            if n[:-1] == 'hand':
                R[n] = axisrot(dirs[n], turn[s] * 0.5) @ R[n]
    return R
HAND_SIDE = {}

def make_rig(b, v):
    """Bone heads and tails of a rig in rest pose, from a reference body."""
    J = mh_joints(b, v)
    set_hand_side(b, v)
    dirs = rest_dirs(J)
    R = rest_frames(J, dirs)
    par = dict(BONES)
    H = {'hips': J['hips'][0].copy()}
    T = {}
    for n in ORDER:
        if n != 'hips':
            p = par[n]
            H[n] = H[p] + R[p] @ (J[n][0] - J[p][0])
        T[n] = H[n] + R[n] @ (J[n][1] - J[n][0])
    H['hips'][0] = 0
    # Put the soles on the ground.
    return J, R, H, T

def set_hand_side(b, v):
    """Unit vector across the palm from the little finger to the index finger, in MakeHuman's pose."""
    J = {k: v[i].mean(0) * TURN for k, i in b.joints.items()}
    for s in 'LR':
        HAND_SIDE[s] = norm(J[f'finger2-1.{s}____head'] - J[f'finger5-1.{s}____head'])

def pose(b, v, w, rig=None):
    """Bring a shaped body into the rest pose. With `rig` (H, T of another body) its joints land exactly on those of the rig."""
    J, R, H, T = make_rig(b, v)
    P = v * TURN
    out = np.zeros_like(P)
    par = dict(BONES)
    if rig is None:
        for n in ORDER:
            out += w[:, [IX[n]]] * ((P - J[n][0]) @ R[n].T + H[n])
        return out, H, T, 1.0
    RH, RT = rig
    # One scale for the thickness of everything, and stretching along each limb so that its joints fit.
    size = lambda h, t: sum(np.linalg.norm(t[n] - h[n]) for n in ('thighL', 'shinL', 'spine', 'spine2', 'chest', 'neck'))
    s = size(RH, RT) / size(H, T)
    for n in ORDER:
        d0, d1 = T[n] - H[n], RT[n] - RH[n]
        long = n in ('spine', 'spine2', 'chest', 'neck') or n[:-1] in ('upperarm', 'forearm', 'twist', 'thigh', 'shin')
        A = s * R[n]
        if long:
            u = norm(d0)
            k = np.linalg.norm(d1) / np.linalg.norm(d0) / s
            A = minrot(d0, d1) @ (np.eye(3) + (k - 1) * np.outer(u, u)) @ A
        out += w[:, [IX[n]]] * ((P - J[n][0]) @ A.T + RH[n])
    return out, RH, RT, s

def add_extra_bones(H, T, tall):
    """Skirt, sleeve and prop bones. The skirt bones hang from a ring round the hips."""
    H, T = dict(H), dict(T)
    k = tall / 1.70
    c = H['hips']
    knee, ankle = H['shinL'][1], H['footL'][1]
    top = c[1] + 0.02 * k
    for n, deg in SKIRT:
        a = np.radians(deg)
        d = np.array([-np.sin(a), 0, -np.cos(a)])
        r = lambda x: np.array([d[0] * x * 1.12, 0, d[2] * x])
        base = np.array([c[0], 0, c[2]])
        H['skirt' + n] = base + r(0.115 * k) + [0, top, 0]
        T['skirt' + n] = base + r(0.185 * k) + [0, knee, 0]
        H['skirt' + n + '2'] = T['skirt' + n].copy()
        T['skirt' + n + '2'] = base + r(0.225 * k) + [0, ankle, 0]
    for s in 'LR':
        H['sleeve' + s] = T['twist' + s] * 0.6 + H['twist' + s] * 0.4
        T['sleeve' + s] = H['sleeve' + s] + np.array([0, -0.25 * k, 0])
    grip = T['handR'] * 0.75 + H['handR'] * 0.25
    H['prop'] = grip
    T['prop'] = grip + np.array([0, -0.3 * k, 0])
    return H, T

if __name__ == '__main__':
    import sys
    b = read_base()
    w = base_weights(b)
    v = shape(b, macro(1, 32, 0.6, 0.5, 0.5))
    J = mh_joints(b, v)
    for n in ORDER:
        print(n, np.round(J[n][0], 3), np.round(J[n][1], 3))
    body = np.unique(b.f[b.grp == b.groups['body']])
    print('tall', v[body, 1].max() - v[body, 1].min(), v[body, 1].min())
    set_hand_side(b, v); print(HAND_SIDE)
