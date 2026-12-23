"""Rest-pose skeletons: writes <out>/rig-human.json and rig-child.json for tools/figures/people-clips.mjs.  python3.13 -I people_rigs.py <out>"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import people_body as B

SOLE = 0.005  # thickness of a sole: bare feet stand this much above y = 0
REFERENCE = {
    'human': dict(tall=1.70, gender=0.85, years=33, muscle=0.58, weight=0.48, height=0.5),
    'child': dict(tall=1.20, gender=0.6, years=7.5, muscle=0.5, weight=0.42, height=0.5),
}
def rigs(b=None):
    b = b or B.read_base()
    body = np.unique(b.f[b.grp == b.groups['body']])
    w = B.base_weights(b)
    out = {}
    for name, r in REFERENCE.items():
        v = B.shape(b, B.macro(r['gender'], r['years'], r['muscle'], r['weight'], r['height']))
        v *= r['tall'] / np.ptp(v[body, 1])
        J, R, H, T = B.make_rig(b, v)
        p = B.pose(b, v, w)[0]
        up = SOLE - p[body, 1].min()
        for d in (H, T):
            for n in d:
                d[n] = d[n] + np.array([0, up, 0])
        p[:, 1] += up
        # Left and right exactly alike.
        for n in list(H):
            if n.endswith('L'):
                m = n[:-1] + 'R'
                for d in (H, T):
                    a = (d[n] * [-1, 1, 1] + d[m]) / 2
                    d[m], d[n] = a, a * [-1, 1, 1]
            elif not n.endswith('R'):
                H[n][0] = T[n][0] = 0
        side = {s: R['hand' + s] @ B.HAND_SIDE[s] for s in 'LR'}
        side = {'R': (side['R'] + side['L'] * [-1, 1, 1]) / 2}
        side['L'] = side['R'] * [-1, 1, 1]
        H, T = B.add_extra_bones(H, T, r['tall'])
        foot = p[body][w[body][:, B.IX['footR']] + w[body][:, B.IX['toesR']] > 0.95]
        low = foot[foot[:, 1] < up + 0.02 + foot[:, 1].min()]
        out[name] = dict(tall=r['tall'], H=H, T=T, side=side, heel=[float(np.median(foot[:, 0])), 0, float(foot[:, 2].max())], tip=[float(np.median(foot[:, 0])), 0, float(foot[:, 2].min())])
    return out

if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for name, r in rigs().items():
        L = lambda v: [round(float(x), 5) for x in v]
        o = dict(name=name, tall=r['tall'], heel=L(r['heel']), tip=L(r['tip']), side={s: L(v) for s, v in r['side'].items()},
                 bones=[dict(name=n, parent=p, head=L(r['H'][n]), tail=L(r['T'][n])) for (n, _), p in zip(B.BONES, B.PARENT)])
        json.dump(o, open(os.path.join(sys.argv[1], f'rig-{name}.json'), 'w'), indent=0)
        for x in o['bones']:
            print(name, x['name'], x['head'], x['tail'])
        print(o['heel'], o['tip'], o['side'])
