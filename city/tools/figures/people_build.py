"""Builds the dressed people:  python3.13 people_build.py <work folder> [id …]
The work folder holds the two compiled tools (people-cloth, people-shade) and gets one <id>.raw per figure for people.mjs."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import people_body as B, people_clothes as C, people_hair as HR, people_rigs as RG
from people_figure import *
from people_dress import *

class Kit:
    def __init__(self, work):
        self.work, self.cloth, self.shade = work, work + '/people-cloth', work + '/people-shade'
        self.base = B.read_base(); self.weights = B.base_weights(self.base); self.rigs = RG.rigs(self.base)
    def person(self, shape, face=None, rig='human'):
        s = dict(shape)
        for n, w in {**CALM, **(face or {})}.items():
            for m in ([n.replace('*', q) for q in 'lr'] if '*' in n else [n]):
                s[m] = s.get(m, 0) + w
        return Person(self.base, self.weights, self.rigs[rig], s, rig)

# ---------------------------------------------------------------- colours (multiply the grey cloth): undyed wool, walnut, madder, weld, woad, mixed greens
SKIN = ['#fffaf4', '#f6ece2', '#eaddd0', '#dbccbd', '#c8b8a8', '#b4a496']
DARK_SKIN = ['#988b7f', '#a99a8c', '#7f7369']
FAIR_SKIN = ['#ffffff', '#fff8f2', '#f9f1ea']
HAIR = ['#5a4433', '#463528', '#6e533d', '#3b2e25', '#86684b', '#524037']
GREY = ['#c9c2b6', '#e4ded2', '#aaa196', '#f0ebe0']
BLOND = ['#cfa973', '#b28a55', '#dfc08d', '#a5713f']
WOOLS = ['#b9a88a', '#8c7454', '#6d5338', '#a4553c', '#8a3b2c', '#c0a052', '#71804e', '#4f6478', '#7c8790', '#9b8a6d', '#5b4a38', '#d3c6ab']
POOR = ['#a3947a', '#84705a', '#6f5e4a', '#8d8472', '#5e5244', '#97815f']
FINE = ['#8a2f2a', '#2f4a66', '#5d6b34', '#b08a34', '#7a4038', '#355a50', '#a34a2c', '#ded3bc']
BLACK = ['#2c2825', '#221f1e', '#37302a', '#2a2a2c']
LEATHER = ['#6b4a30', '#4c3524', '#8a6643', '#3b2a1f']
LINEN = ['#e8dfca', '#d6c9ac', '#c9bda2', '#efe8d8']

# ---------------------------------------------------------------- faces
# Everybody: shoulders that nobody trains, corners of the mouth and outer lids as in a neutral face (those of the base mesh hang).
CALM = {'armslegs/*-upperarm-shoulder-muscle-decr': 0.8, 'mouth/mouth-angles-up': 0.5, 'eyes/*-eye-eyefold-angle-down': 0.7, 'eyes/*-eye-corner1-up': 0.5, 'eyebrows/eyebrows-angle-down': 0.15}
FACE = {
    'greek': {'nose/nose-hump-incr': 0.5, 'nose/nose-scale-depth-incr': 0.3, 'head/head-oval': 0.5, 'cheek/*-cheek-volume-decr': 0.4, 'eyebrows/eyebrows-trans-forward': 0.4, 'mouth/mouth-lowerlip-volume-incr': 0.3},
    'stout': {'head/head-square': 0.55, 'head/head-fat-incr': 0.6, 'nose/nose-width3-incr': 0.6, 'nose/nose-volume-incr': 0.5, 'neck/neck-double-incr': 0.5, 'eyes/*-eye-bag-incr': 0.6, 'chin/chin-width-incr': 0.4},
    'lean': {'head/head-rectangular': 0.5, 'head/head-fat-decr': 0.5, 'cheek/*-cheek-bones-incr': 0.6, 'cheek/*-cheek-volume-decr': 0.8, 'nose/nose-scale-vert-incr': 0.4, 'nose/nose-width2-decr': 0.4, 'chin/chin-prominent-incr': 0.4},
    'armenian': {'nose/nose-hump-incr': 1.0, 'nose/nose-scale-depth-incr': 0.7, 'nose/nose-point-down': 0.5, 'head/head-back-scale-depth-decr': 0.4, 'eyebrows/eyebrows-trans-down': 0.4, 'eyes/*-eye-eyefold-down': 0.4, 'mouth/mouth-scale-horiz-incr': 0.3},
    'slav': {'head/head-round': 0.6, 'nose/nose-curve-concave': 0.5, 'nose/nose-scale-vert-decr': 0.3, 'cheek/*-cheek-bones-incr': 0.5, 'nose/nose-point-up': 0.3, 'eyes/*-eye-height2-decr': 0.3},
    'norse': {'head/head-rectangular': 0.5, 'chin/chin-width-incr': 0.5, 'chin/chin-prominent-incr': 0.5, 'forehead/forehead-trans-forward': 0.3, 'nose/nose-scale-vert-incr': 0.4, 'eyebrows/eyebrows-trans-forward': 0.6, 'eyes/*-eye-push1-in': 0.4},
    'egyptian': {'mouth/mouth-lowerlip-volume-incr': 0.6, 'nose/nose-width3-incr': 0.5, 'nose/nose-hump-decr': 0.3, 'head/head-oval': 0.4, 'eyes/*-eye-scale-incr': 0.3, 'cheek/*-cheek-volume-decr': 0.3},
    'aged': {'nose/nose-hump-incr': 0.6, 'nose/nose-volume-incr': 0.4, 'eyes/*-eye-bag-incr': 0.8, 'cheek/*-cheek-volume-decr': 0.9, 'mouth/mouth-laugh-lines-in': 0.7, 'ears/*-ear-scale-incr': 0.5, 'head/head-fat-decr': 0.5},
    'scholar': {'head/head-diamond': 0.4, 'forehead/forehead-scale-vert-incr': 0.5, 'nose/nose-scale-vert-incr': 0.6, 'nose/nose-width2-decr': 0.5, 'cheek/*-cheek-volume-decr': 0.6, 'eyes/*-eye-bag-incr': 0.4},
    'w-oval': {'head/head-oval': 0.6, 'nose/nose-hump-incr': 0.25, 'eyes/*-eye-scale-incr': 0.2, 'mouth/mouth-scale-horiz-incr': 0.2},
    'w-round': {'head/head-round': 0.6, 'cheek/*-cheek-volume-incr': 0.5, 'nose/nose-scale-vert-decr': 0.3, 'nose/nose-point-width-incr': 0.4, 'chin/chin-height-decr': 0.3},
    'w-strong': {'head/head-rectangular': 0.4, 'nose/nose-hump-incr': 0.6, 'nose/nose-scale-depth-incr': 0.5, 'chin/chin-prominent-incr': 0.4, 'cheek/*-cheek-bones-incr': 0.4, 'eyebrows/eyebrows-trans-down': 0.2},
    'w-aged': {'cheek/*-cheek-volume-decr': 0.8, 'eyes/*-eye-bag-incr': 0.7, 'mouth/mouth-laugh-lines-in': 0.7, 'nose/nose-point-down': 0.4, 'neck/neck-double-incr': 0.4},
}
TIGHT = [(0, 0.43), (0.2, 0.352), (0.5, 0.30), (0.75, 0.265), (0.93, 0.215), (1, 0.20)]
WIDE = [(0, 0.45), (0.3, 0.42), (0.6, 0.48), (1, 0.60)]
BELL = [(0, 0.45), (0.3, 0.43), (0.6, 0.52), (0.85, 0.72), (1, 0.84)]

# ---------------------------------------------------------------- building blocks
def head_of(fig, p, skin, hair=None, beard=None, wrist=0.05, neck=1.35, grey=0.0, seed=1, leg=None, feet=False, hat=None, light=0.2):
    """Skin with shaded roots, hair, beard (the eyebrows are part of the skin picture). hair, beard: arguments of people_hair or None."""
    h = HR.Head(p, **{a: v for a, v in (hair or {}).items() if a in ('line', 'temples', 'nape', 'bald')})
    ds = h.scalp(p.P) if hair is not None else None
    db = h.beard(p.P, (beard or {}).get('cheek', 0)) if beard is not None else None
    light = max(light, 0.72 if grey > 0.45 else 0)  # skin under fair hair stays fair
    colour = np.array((0.60, 0.54, 0.50)) * (1 - light) + light * np.array((0.88, 0.86, 0.84))
    p.skin(fig, skin, neck=neck, wrist=wrist, leg=leg, feet=feet, tint=HR.shadow(p, h, ds, db, colour, hat))
    if hair is not None:
        HR.hair(fig, p, seed=seed, grey=grey, **hair)
    if beard is not None:
        HR.beard(fig, p, seed=seed + 50, grey=grey, **beard)
    if getattr(fig, 'lost', None):
        fig.drop(('hand',), fig.lost)
    fig.hide(('head',), ('tunic', 'cuirass', 'cloak', 'phelonion'), fig.tool, reach=0.05, cone=0.8, keep=0.9)
    return h

def gown(fig, p, kit, seed=1, wide=False, mat='wool', dye='main', trims=None, seconds=2.6, stiff=2.2, share=1.6, col=(255, 255, 255), close=0.2, deep=0.05, **cut):
    c = C.tunic(p.body, seed=seed, **{'step': 0.0118, **cut})
    D = c.settle(p.body, c.drape(p.body, kit.cloth, seconds=seconds, stiff=stiff), close, 1.35, deep); print('  ', c.log)
    W = cloth_weights(p, c, D, wide); D = clear_legs(p, c, D, W)
    W = add_tunic(fig, p, c, D, mat, dye, wide=wide, trims=trims, share=share, col=col, W=W)
    return c, D, W

class face_hole:
    """The opening of a veil round the face: from above the brow to under the chin."""
    def __init__(self, p, wide=0.064, up=0.046, down=0.046):
        lm, k = p.lm, p.k
        y1, y0 = lm['eye'][1] + up * k, lm['chin'][1] - down * k + 0.02 * k
        self.c, self.h, self.w, self.z = (y1 + y0) / 2, (y1 - y0) / 2, wide * k, lm['ear'][2] - 0.008
    def far(self, P):
        return ((np.abs(P[:, 0]) / self.w) ** 2.4 + (np.abs(P[:, 1] - self.c) / self.h) ** 2.4) ** (1 / 2.4)
    def __call__(self, P):
        return (P[:, 2] < self.z) & (self.far(P) < 1)
    def snap(self, P):
        s = 1 / np.maximum(self.far(P), 0.3); near = (P[:, 2] < self.z) & (np.abs(s - 1) < 0.4); s = np.where(near, s, 1)
        return np.stack([P[:, 0] * s, self.c + (P[:, 1] - self.c) * s, P[:, 2]], 1)

def veil(fig, p, kit, under, hem, mat='wool', dye='cloak', share=1.2, seed=5, seconds=2.6, col=(255, 255, 255), border=None, stiff=2.0, hole=None, margin=0.014):
    """Maphorion: over the head, round the neck and down over shoulders and arms."""
    c = C.bell(p.body, under=under[0], start=p.lm['top'][1] + 0.014, hem=hem, hole=face_hole(p, **(hole or {})), seed=seed, margin=margin, step=0.0128)
    c.attr.setdefault('tight', []).append((c.hole_edge, np.full(len(c.hole_edge), 0.015)))
    D = c.drape(p.body, kit.cloth, under=under, seconds=seconds, gap=0.005, lthick=0.004, stiff=stiff); D = c.off_head(p.body, c.lay(p.body, c.calm(D), under)); print('  ', c.log)
    add_sheet(fig, p, c, D, mat, dye, name='veil', share=share, col=col, border=border)
    print('   hidden:', fig.hide(('tunic', 'under', 'head', 'hair', 'locks', 'belt', 'clavus', 'cap', 'roundel'), ('veil',), kit.shade, spare=face_hole(p, **{**dict(wide=0.070, up=0.052, down=0.060), **{a: v + 0.007 for a, v in (hole or {}).items()}}), arms=True))
    return c, D

def with_armour(fig, under):
    """What a cloak lies on: the garment and the armour over it."""
    P, T = [under[0]], [under[1]]
    for q in fig.parts:
        if q['name'].startswith('cuirass'):
            used, tri = np.unique(q['tri'], return_inverse=True); T.append(tri.reshape(-1, 3) + sum(map(len, P))); P.append(q['P'][used])
    return np.concatenate(P), np.concatenate(T)

PINS = {'steel': (0.0145, 'steel', 'none', (196, 186, 170)), 'iron': (0.0125, 'steel', 'none', (104, 92, 80)), 'bronze': (0.014, 'gold', 'none', (150, 128, 112))}  # dark brooches of plain people: size, material, dye, colour
def mantle(fig, p, kit, under, hem=0.42, mat='wool', dye='cloak', share=1.0, seed=7, seconds=2.6, col=(255, 255, 255), border=None, pin='gold', stiff=2.6, a0=18, a1=248, start=1.475):
    """Cloak pinned on the right shoulder: covers back and left arm, open at the right side. a0, a1: where its two edges hang at the hem (degrees from the front to the left)."""
    k = p.k
    c = C.bell(p.body, under=under[0], start=start * k, hem=hem, cols=150, head=False, close=(-66, 286, a0, a1), seed=seed, arms='L', margin=0.012, step=0.0128, flare=0.35)
    top = c.sheet[0]
    c.attr.setdefault('inv', []).append((top, np.zeros(len(top))))
    D = c.drape(p.body, kit.cloth, under=under, seconds=seconds, gap=0.005, lthick=0.004, stiff=stiff); D = c.lay(p.body, c.calm(D), under); print('  ', c.log)
    add_sheet(fig, p, c, D, mat, dye, name='cloak', share=share, col=col, border=border)
    fig.sink(('tunic', 'clavus', 'roundel', 'cuirass', 'pteruges'), ('cloak',), kit.shade, top=(0.90 * k, k))
    print('   hidden:', fig.hide(('tunic', 'belt', 'clavus', 'roundel', 'cuirass', 'pteruges', 'under', 'hand'), ('cloak',), kit.shade, spare=lambda P: P[:, 1] > (start - 0.035) * k, arms=True)); fig.collar(('tunic',), 'cloak', (start - 0.04) * k, 0.032 * k, lambda P: (P[:, 0] > 0.04 * k) & (P[:, 2] < 0.035 * k)); fig.hide(('cuirass',), ('cloak',), kit.shade, keep=0.6)
    fig.lost = ['upperarmL', 'forearmL', 'twistL', 'handL', 'fingersL', 'fingertipsL', 'thumbL', 'sleeveL']; fig.drop(('tunic', 'clavus', 'roundel', 'cuirass'), fig.lost)  # the left arm stays under the cloak (its hand: head_of)
    if pin:
        m = (D[c.sheet[2, 0]] + D[c.sheet[2, -1]]) / 2  # on the front of the shoulder, flat on the cloth
        B, N = p.body.P[p.body.trunk], p.N[p.used][p.body.trunk]; j = np.argsort(((B - m) ** 2).sum(1))[:8]; n = norm(N[j].mean(0)); near = D[((D - m) ** 2).sum(1) < 0.024 ** 2]
        fibula(fig, p, m + n * (max([0, *((near - m) @ n)]) + 0.002), n, *(PINS.get(pin) or (0.017, pin)))
    return c, D

def under_hat(p, y0):
    """Only hair whose roots lie below the edge of a cap (y0 above the eyes)."""
    return lambda P: p.lm['eye'][1] + (y0 + 0.002) * p.k - P[:, 1]

# What one does with the left arm under a cloak
CLOAKED = ['walk', 'walk-old', 'walk-brisk', 'walk-staff', 'stand', 'stand-2', 'talk', 'listen', 'cross-self', 'look-up', 'guard', 'sit-bench', 'ride']

def info(roles, dyes, rig='human', height=1.7, radius=0.35, scale=(0.95, 1.05), clips=None, **more):
    return dict(rig=rig, kind='person', roles=roles, height=height, radius=radius, scale=list(scale), clips=clips, dyes=dyes, **more)

# ---------------------------------------------------------------- the people
MEN = {}
def figure(f):
    MEN[f.__name__.replace('_', '-')] = f
    return f

@figure
def man(kit):
    p = kit.person(B.macro(1, 33, 0.45, 0.46, 0.5), FACE['greek'])
    fig = Figure(p.body, 1); fig.soil = soiled(0.45, 0.35, seed=1)
    p.hose(fig, 'wool', 'second', low=0.105, high=0.58); p.shoes(fig, 0.13)
    c, D, W = gown(fig, p, kit, seed=3, hem=0.49, hem_width=1.8, chest=1.10, belt=0.985, blouse=0.017, sleeve=TIGHT, trims={'neck': (3, 'linen', 'second', (235, 225, 205)), 'hem': (4, 'linen', 'second', (235, 225, 205)), 'cuff': (4, 'linen', 'second', (235, 225, 205))})
    strap(fig, p, c, D, W)
    head_of(fig, p, 'skinMan', dict(long=0.045), dict(long=0.03), seed=1)
    return fig, info(['man', 'seller', 'craftsman'], dict(skin=SKIN, hair=HAIR, main=WOOLS, second=['#cdbf9f', '#8c7454', '#a4553c', '#5b4a38', '#4f6478'], leather=LEATHER))

@figure
def woman(kit):
    p = kit.person(B.macro(0, 28, 0.45, 0.5, 0.5), FACE['w-oval'])
    fig = Figure(p.body, 2); fig.soil = soiled(0.05, 0.4, seed=2)
    p.shoes(fig, 0.10, share=0.15)
    c, D, W = gown(fig, p, kit, seed=4, wide=True, hem=0.07, hem_width=2.5, chest=1.08, belt=1.03, blouse=0.02, sleeve=BELL, sleeve_end=-0.02, step=0.0125)
    head_of(fig, p, 'skinWoman', None, None, wrist=0.27, seed=2)
    veil(fig, p, kit, (D, c.tris()), lambda d: 0.96 + 0.10 * np.cos(np.radians(d)))
    return fig, info(['woman', 'woman-poor'], dict(skin=SKIN, hair=HAIR, main=WOOLS, cloak=['#7a3b30', '#5a4a3c', '#3e4a58', '#8c7454', '#6a2f33', '#a08c68', '#4d5138', '#cfc3a8'], leather=LEATHER), radius=0.38, scale=(0.90, 0.96))

@figure
def man_stout(kit):
    """Shopkeeper or master craftsman: heavy, in a longer tunic with a cloth girdle."""
    p = kit.person(B.macro(1, 47, 0.5, 0.86, 0.45), FACE['stout'])
    fig = Figure(p.body, 11); fig.soil = soiled(0.35, 0.35, seed=11)
    p.hose(fig, 'wool', 'second', low=0.085, high=0.5); p.shoes(fig, 0.11)
    c, D, W = gown(fig, p, kit, seed=12, hem=0.36, hem_width=2.0, chest=1.26, belt=0.96, blouse=0.012, sleeve=[(0, 0.49), (0.2, 0.42), (0.5, 0.35), (0.75, 0.30), (0.93, 0.235), (1, 0.215)], trims={'neck': (3, 'linen', 'second', (225, 215, 195)), 'cuff': (3, 'linen', 'second', (225, 215, 195))})
    strap(fig, p, c, D, W, width=0.045, mat='linen', dye='cloak', tail=0.24)
    head_of(fig, p, 'skinMan', dict(long=0.032, style='back', temples=0.024, line=0.010, bald=0.0), dict(long=0.022), seed=12, grey=0.25)
    return fig, info(['man', 'seller', 'craftsman'], dict(skin=SKIN, hair=HAIR + GREY[2:3], main=WOOLS + FINE[:4], second=['#cdbf9f', '#5b4a38', '#7c8790', '#8c7454'], cloak=['#8a3b2c', '#c0a052', '#4f6478', '#3b2f26'], leather=LEATHER), radius=0.4, scale=(0.94, 1.02))

@figure
def craftsman(kit):
    """Apron, sleeves pushed up, cap."""
    p = kit.person(B.macro(1, 38, 0.66, 0.45, 0.5), FACE['lean'])
    fig = Figure(p.body, 21); fig.soil = soiled(0.45, 0.5, 0.25, seed=21)
    p.hose(fig, 'homespun', 'second', low=0.095, high=0.62); p.shoes(fig, 0.12)
    c, D, W = gown(fig, p, kit, seed=22, mat='homespun', hem=0.54, hem_width=1.7, chest=1.10, belt=0.985, blouse=0.016, sleeve=[(0, 0.45), (0.2, 0.38), (0.5, 0.33), (0.75, 0.315), (1, 0.33)], sleeve_end=-0.17)
    apron(fig, p, c, D, W); print('   hidden:', fig.hide(('tunic',), ('apron',), kit.shade, reach=0.03, cone=0.8))
    strap(fig, p, c, D, W, width=0.022, gap=0.011)
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.052), long=0.04), dict(long=0.018, count=220), wrist=0.24, seed=22, hat=0.052)
    headwear(fig, p, 0.052, [(1.0, -0.004), (1.03, 0.02)] + [(r * 1.03, 0.02 + h) for r, h in DOME(0.075, 5, 2.4)[1:]], 'wool', 'cloak')
    return fig, info(['craftsman', 'seller', 'man-poor'], dict(skin=SKIN[2:], hair=HAIR, main=POOR + WOOLS[:4], second=POOR, cloak=['#5b4a38', '#8a3b2c', '#4f6478', '#8d8472'], leather=LEATHER))

@figure
def porter(kit):
    """Short tunic girded with a rope, bare legs, bare or shod feet."""
    p = kit.person(B.macro(1, 29, 0.74, 0.42, 0.45, race=(0.5, 0.05, 0.45)), FACE['egyptian'])
    fig = Figure(p.body, 31); fig.soil = soiled(0.5, 0.5, 0.35, seed=31)
    p.shoes(fig, 0.085, share=0.2)
    c, D, W = gown(fig, p, kit, seed=32, mat='homespun', hem=0.60, hem_width=1.6, chest=1.12, belt=0.97, blouse=0.02, sleeve=[(0, 0.46), (0.3, 0.42), (0.6, 0.40), (1, 0.42)], sleeve_end=-0.26)
    patches(fig, c, D, W, np.random.default_rng(33), 4, k=p.k)
    strap(fig, p, c, D, W, width=0.016, mat='straw', dye='none', tail=0.12)
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.05), long=0.018, count=230, width=0.012, lift=0.004), dict(long=0.012, count=190), wrist=0.32, leg=0.68, seed=32, hat=0.05)
    headwear(fig, p, 0.050, [(1.0, -0.006), (1.06, 0.004), (1.07, 0.018), (1.02, 0.028)] + [(r * 1.0, 0.028 + h) for r, h in DOME(0.055, 5, 2.2)[1:]], 'linen', 'cloak')
    return fig, info(['porter', 'water-carrier', 'man-poor', 'sailor'], dict(skin=SKIN[3:] + DARK_SKIN, hair=HAIR, main=POOR, second=POOR + ['#8a3b2c'], cloak=LINEN + ['#8a3b2c'], leather=LEATHER), scale=(0.94, 1.03))

@figure
def farmer(kit):
    """Countryman: hooded shoulder cape, tunic, leg wrappings."""
    p = kit.person(B.macro(1, 41, 0.6, 0.42, 0.5), FACE['slav'])
    fig = Figure(p.body, 41); fig.soil = soiled(0.4, 0.65, 0.3, seed=41)
    p.hose(fig, 'homespun', 'second', low=0.10, high=0.62, grow=0.005); p.shoes(fig, 0.10)
    c, D, W = gown(fig, p, kit, seed=42, mat='homespun', hem=0.52, hem_width=1.7, chest=1.14, belt=0.98, blouse=0.018, sleeve=TIGHT)
    strap(fig, p, c, D, W, width=0.024)
    patches(fig, c, D, W, np.random.default_rng(43), 3, k=p.k)
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.052), long=0.05, count=190, style='down'), dict(long=0.045), seed=42, hat=0.052)
    # Straw hat: shallow crown on the skull, soft brim of nine centimetres, pushed back a little
    headwear(fig, p, 0.052, [(1.86, -0.020), (1.62, -0.012), (1.32, -0.005), (1.08, 0.0), (1.05, 0.010), (1.03, 0.036), (0.94, 0.056), (0.70, 0.070), (0.36, 0.076), (0.02, 0.077)], 'wicker', 'none', wobble=0.011, tilt=0.012, n=32, share=0.24, seed=44, col=(255, 236, 190))
    return fig, info(['farmer', 'sailor', 'man-poor', 'man'], dict(skin=SKIN[1:], hair=HAIR + BLOND[1:2], main=POOR + WOOLS[1:3], second=POOR, cloak=['#5b4a38', '#6d5338', '#8a3b2c', '#8d8472'], leather=LEATHER))

@figure
def beggar(kit):
    """Old, thin, in rags."""
    p = kit.person(B.macro(1, 66, 0.3, 0.25, 0.45), FACE['aged'])
    fig = Figure(p.body, 51); fig.soil = soiled(0.3, 0.75, 0.55, seed=51)
    c, D, W = gown(fig, p, kit, seed=52, mat='homespun', wide=True, hem=0.40, hem_width=1.8, chest=1.12, belt=0.98, blouse=0.02, sleeve=WIDE, sleeve_end=-0.10)
    patches(fig, c, D, W, np.random.default_rng(53), 9, k=p.k)
    strap(fig, p, c, D, W, width=0.016, mat='straw', dye='none', tail=0.10)
    head_of(fig, p, 'skinOld', dict(long=0.085, count=300, temples=0.02, line=0.012, bald=0.052), dict(long=0.075, count=300), wrist=0.22, leg=0.55, feet=True, seed=52, grey=0.75)
    return fig, info(['beggar', 'old-man'], dict(skin=SKIN[2:], hair=GREY, main=POOR, second=POOR, leather=LEATHER), scale=(0.92, 1.0))

@figure
def old_man(kit):
    """Long tunic and mantle, stick in hand (the staff is a separate thing)."""
    p = kit.person(B.macro(1, 72, 0.35, 0.5, 0.45), FACE['aged'])
    fig = Figure(p.body, 61); fig.soil = soiled(0.1, 0.4, seed=61)
    p.shoes(fig, 0.11, share=0.15)
    c, D, W = gown(fig, p, kit, seed=62, hem=0.10, hem_width=2.1, chest=1.14, belt=0.98, blouse=0.014, sleeve=TIGHT, trims={'neck': (3, 'linen', 'second', (230, 220, 200)), 'cuff': (3, 'linen', 'second', (230, 220, 200))}, step=0.0122)
    strap(fig, p, c, D, W, width=0.028)
    mantle(fig, p, kit, (D, c.tris()), hem=0.42, seed=63, pin='steel')
    head_of(fig, p, 'skinOld', dict(long=0.055, style='back', temples=0.03, line=0.016, bald=0.045), dict(long=0.07, count=300), seed=62, grey=0.85)
    return fig, info(['old-man', 'man'], dict(skin=SKIN[:4], hair=GREY, main=WOOLS, second=LINEN + WOOLS[4:6], cloak=['#5b4a38', '#6d5338', '#4f6478', '#8a3b2c', '#71804e'], leather=LEATHER), scale=(0.93, 1.0), clips=CLOAKED)

@figure
def man_rich(kit):
    """Skaramangion of figured silk to the ankles, borders, mantle with a fibula on the right shoulder."""
    p = kit.person(B.macro(1, 44, 0.45, 0.62, 0.55), FACE['armenian'])
    fig = Figure(p.body, 71); fig.soil = soiled(0.05, 0.12, 0.0, seed=71)
    p.shoes(fig, 0.12, share=0.15)
    br = (5, 'braid', 'none', (255, 255, 255))
    c, D, W = gown(fig, p, kit, seed=72, mat='silkRoundels', hem=0.13, hem_width=2.3, chest=1.18, belt=0.985, blouse=0.01, sleeve=TIGHT, trims={'neck': (3, 'braid', 'none', (255, 255, 255)), 'hem': br, 'cuff': (5, 'braid', 'none', (255, 255, 255)), 'arm': (4, 'braid', 'none', (255, 255, 255))}, stiff=1.6, step=0.0122)
    strap(fig, p, c, D, W, width=0.034, mat='gold', dye='none', tail=0.20)
    mantle(fig, p, kit, (D, c.tris()), hem=0.30, seed=73, border=(4, 'braid', 'none', (255, 255, 255)), stiff=1.8)
    head_of(fig, p, 'skinMan', dict(long=0.06, count=300, style='parted'), dict(long=0.032, count=280), seed=72, grey=0.12)
    return fig, info(['man-rich', 'official'], dict(skin=SKIN[:4], hair=HAIR + GREY[2:3], main=FINE, cloak=['#5a2a28', '#26384e', '#3f4a2a', '#4a3a2c', '#7c2f24'], leather=['#7a2620', '#3b2a1f', '#b08a34']), radius=0.42, clips=CLOAKED)

@figure
def official(kit):
    """Man of the palace: white tunic with clavi, chlamys with a tablion, tall soft cap."""
    p = kit.person(B.macro(1, 36, 0.4, 0.45, 0.6), FACE['scholar'])
    fig = Figure(p.body, 81); fig.soil = soiled(0.05, 0.08, 0.0, seed=81)
    p.shoes(fig, 0.12, share=0.15)
    c, D, W = gown(fig, p, kit, seed=82, mat='silkLeaves', hem=0.12, hem_width=2.1, chest=1.12, belt=0.985, blouse=0.01, sleeve=TIGHT, trims={'neck': (3, 'braid', 'none', (255, 255, 255)), 'cuff': (5, 'braid', 'none', (255, 255, 255)), 'hem': (4, 'braid', 'none', (255, 255, 255))}, stiff=1.6, step=0.0122)
    clavi(fig, c, D, W, k=p.k, step=0.0122)
    strap(fig, p, c, D, W, width=0.030, mat='gold', dye='none', tail=0)
    c2, D2 = mantle(fig, p, kit, (D, c.tris()), hem=0.16, mat='silkLeaves', seed=83, border=(3, 'braid', 'none', (255, 255, 255)), stiff=1.6, a0=8)
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.06), long=0.05, count=220, style='down'), dict(long=0.014, count=250), seed=82, hat=0.06)
    headwear(fig, p, 0.06, [(0.97, 0.004), (1.02, -0.003), (1.05, 0.004), (1.05, 0.03), (1.08, 0.075), (1.06, 0.10), (0.9, 0.118), (0.5, 0.124), (0.02, 0.126)], 'silkLeaves', 'coat')
    return fig, info(['official', 'man-rich'], dict(skin=SKIN[:3], hair=HAIR, main=['#efe8d8', '#ded3bc', '#c9b27a'], cloak=['#7c2f24', '#2f4a66', '#355a50', '#4a3a2c'], coat=['#8a2f2a', '#efe8d8', '#b08a34'], leather=['#3b2a1f', '#7a2620']), radius=0.4, clips=CLOAKED)

def habit(kit, seed, face, years, hair, beard, grey, weight=0.45, cape=0.62):
    """Monk's habit: tunic, leather belt, short mantle; cap of the monks."""
    p = kit.person(B.macro(1, years, 0.42, weight, 0.5), face)
    fig = Figure(p.body, seed); fig.soil = soiled(0.08, 0.5, 0.15, seed=seed)
    p.shoes(fig, 0.11, share=0.15)
    c, D, W = gown(fig, p, kit, seed=seed + 1, mat='homespun', wide=True, hem=0.09, hem_width=2.2, chest=1.16, belt=0.98, blouse=0.018, sleeve=WIDE, step=0.0124)
    strap(fig, p, c, D, W, width=0.038)
    return p, fig, c, D, W

@figure
def monk(kit):
    p, fig, c, D, W = habit(kit, 91, FACE['aged'], 61, None, None, 0.8)
    head_of(fig, p, 'skinOld', dict(only=under_hat(p, 0.046), long=0.085, count=230, style='down'), dict(long=0.10, count=330), wrist=0.27, seed=92, hat=0.046, grey=0.7)
    headwear(fig, p, 0.046, [(1.04, -0.006), (1.05, 0.02), (1.0, 0.055), (0.84, 0.088), (0.56, 0.112), (0.28, 0.124), (0.02, 0.128)], 'wool', 'main', back=0.12)
    return fig, info(['monk'], dict(skin=SKIN[:4], hair=GREY + HAIR[:1], main=BLACK, leather=['#3a2a1e', '#4c3524']), scale=(0.94, 1.03), radius=0.38)

@figure
def monk_young(kit):
    p, fig, c, D, W = habit(kit, 95, FACE['slav'], 27, None, None, 0.0, 0.4)
    c2 = mantle(fig, p, kit, (D, c.tris()), hem=0.50, mat='homespun', dye='cloak', seed=96, pin='iron')
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.05), long=0.07, count=230, style='down'), dict(long=0.02, count=220), wrist=0.27, seed=96, hat=0.05)
    headwear(fig, p, 0.05, [(1.03, -0.004), (1.04, 0.025), (1.03, 0.05), (0.92, 0.064), (0.55, 0.070), (0.02, 0.072)], 'wool', 'main')
    return fig, info(['monk'], dict(skin=SKIN[:4], hair=HAIR + BLOND[1:2], main=BLACK, cloak=BLACK + ['#3d3129'], leather=['#3a2a1e', '#4c3524']), scale=(0.95, 1.05), radius=0.4, clips=CLOAKED)

@figure
def priest(kit, hands=False):
    """White sticharion and a bell-shaped phelonion over it."""
    p = kit.person(B.macro(1, 55, 0.42, 0.6, 0.5), FACE['scholar'])
    fig = Figure(p.body, 101); fig.soil = soiled(0.03, 0.2, 0.0, seed=101)
    p.shoes(fig, 0.11, share=0.15)
    c, D, W = gown(fig, p, kit, seed=102, mat='linen', hem=0.07, hem_width=2.2, chest=1.16, belt=0.99, blouse=0.01, sleeve=TIGHT, trims={'hem': (4, 'linen', 'second', (255, 255, 255)), 'cuff': (6, 'braid', 'none', (255, 255, 255))}, step=0.0124)
    k = p.k
    b = C.bell(p.body, under=D, start=1.47 * k, hem=lambda d: 0.50 + 0.30 * np.maximum(0, np.cos(np.radians(d))) ** 2, head=False, cols=170, seed=103, margin=0.012, step=0.013, flare=0.25)
    b.attr.setdefault('inv', []).append((b.sheet[0], np.zeros(len(b.sheet[0]))))
    D2 = b.drape(p.body, kit.cloth, under=(D, c.tris()), seconds=2.6, gap=0.005, lthick=0.004, stiff=2.2); D2 = b.lay(p.body, b.calm(D2), (D, c.tris())); print('  ', b.log)
    add_sheet(fig, p, b, D2, 'wool', 'cloak', name='phelonion', border=(3, 'braid', 'none', (255, 255, 255)))
    fig.sink(('tunic',), ('phelonion',), kit.shade, top=(0.90 * k, k))
    print('   hidden:', fig.hide(('tunic',), ('phelonion',), kit.shade, spare=lambda P: P[:, 1] > 1.435 * k))
    if not hands:
        fig.lost = [a + s for s in 'LR' for a in ('upperarm', 'forearm', 'twist', 'hand', 'fingers', 'fingertips', 'thumb', 'sleeve')]; fig.drop(('tunic',), fig.lost)  # both arms stay under it
    head_of(fig, p, 'skinOld', dict(long=0.075, count=340, style='back', temples=0.010, line=-0.002), dict(long=0.085, count=320), seed=102, grey=0.5)
    return fig, info(['priest'], dict(skin=SKIN[:4], hair=GREY + HAIR[:2], main=['#efe8d8', '#ded3bc'], second=['#8a2f2a', '#2f4a66', '#b08a34'], cloak=['#7c2f24', '#d3c6ab', '#2f4a66', '#8c6a34', '#4a5a34'], leather=['#3b2a1f']), radius=0.42,
                     clips=['stand', 'pray', 'kneel'] if hands else ['walk', 'walk-old', 'walk-brisk', 'stand', 'stand-2', 'listen', 'look-up', 'sit-bench', 'ride'])

@figure
def priest_prayer(kit):
    """The same priest with his hands free: for prayers and blessings, not for walking."""
    return priest(kit, hands=True)

@figure
def soldier(kit):
    """Foot soldier: padded coat, corselet of small plates, iron helmet, boots."""
    p = kit.person(B.macro(1, 31, 0.68, 0.48, 0.55), FACE['armenian'])
    fig = Figure(p.body, 111); fig.soil = soiled(0.35, 0.4, 0.15, seed=111)
    p.hose(fig, 'wool', 'second', low=0.2, high=0.6); p.shoes(fig, 0.34, loose=0.007)
    c, D, W = gown(fig, p, kit, seed=112, mat='quilt', hem=0.50, hem_width=1.75, chest=1.17, belt=0.985, blouse=0.004, sleeve=[(0, 0.47), (0.2, 0.41), (0.5, 0.345), (0.75, 0.30), (0.93, 0.25), (1, 0.235)], stiff=6)
    cuirass(fig, p, c, D, W); print('   hidden:', fig.hide(('tunic',), ('cuirass',), kit.shade, reach=0.03, cone=0.8))
    strap(fig, p, c, D, W, width=0.03, gap=0.014)
    head_of(fig, p, 'skinMan', dict(only=under_hat(p, 0.04), long=0.03, count=120), dict(long=0.02, count=250), seed=112, hat=0.04)
    headwear(fig, p, 0.040, [(1.09, -0.004), (1.10, 0.012), (1.08, 0.014), (1.05, 0.05), (0.93, 0.095), (0.70, 0.135), (0.42, 0.165), (0.16, 0.185), (0.05, 0.20), (0.02, 0.215)], 'steel', 'none', margin=0.010)
    return fig, info(['soldier'], dict(skin=SKIN[1:], hair=HAIR, main=['#a08c68', '#8a3b2c', '#6d5338', '#c9b27a'], second=['#5b4a38', '#8a3b2c', '#7c8790'], leather=LEATHER), radius=0.42, scale=(0.98, 1.06))

@figure
def varangian(kit):
    """Northerner of the guard: tall, fair, long hair and beard, red tunic, mail-like corselet, cloak."""
    p = kit.person(B.macro(1, 34, 0.74, 0.55, 0.8, race=(1, 0, 0)), FACE['norse'])
    fig = Figure(p.body, 121); fig.soil = soiled(0.35, 0.3, 0.05, seed=121)
    p.hose(fig, 'wool', 'second', low=0.2, high=0.6); p.shoes(fig, 0.30, loose=0.006)
    c, D, W = gown(fig, p, kit, seed=122, hem=0.47, hem_width=2.1, chest=1.20, belt=0.985, blouse=0.012, sleeve=[(0, 0.48), (0.2, 0.41), (0.5, 0.34), (0.75, 0.28), (0.93, 0.225), (1, 0.21)], trims={'hem': (4, 'braid', 'none', (255, 255, 255)), 'cuff': (4, 'braid', 'none', (255, 255, 255))})
    cuirass(fig, p, c, D, W, hem=0.84, sleeve=0.3, skirt=False); print('   hidden:', fig.hide(('tunic',), ('cuirass',), kit.shade, reach=0.03, cone=0.8))
    strap(fig, p, c, D, W, width=0.032, gap=0.013)
    mantle(fig, p, kit, with_armour(fig, (D, c.tris())), hem=0.44, seed=123, pin='gold')
    head_of(fig, p, 'skinMan', dict(long=0.17, count=400, style='back', lift=0.005, line=0.002, temples=0.006, width=0.014), dict(long=0.045, count=320), seed=122, light=0.65)
    return fig, info(['guard-varangian'], dict(skin=FAIR_SKIN, hair=BLOND, main=['#8a2f2a', '#7c2a24', '#a34a2c'], second=['#5b4a38', '#2f4a66', '#8c7454'], cloak=['#7c2f24', '#26384e', '#5b4a38'], leather=LEATHER), radius=0.45, scale=(1.04, 1.10), clips=CLOAKED)

@figure
def woman_young(kit):
    """Girl or young wife: hair in a kerchief tied at the back, girded gown, bright."""
    p = kit.person(B.macro(0, 21, 0.45, 0.42, 0.5), FACE['w-round'])
    fig = Figure(p.body, 131); fig.soil = soiled(0.05, 0.35, seed=131)
    p.shoes(fig, 0.10, share=0.15)
    c, D, W = gown(fig, p, kit, seed=132, wide=True, hem=0.09, hem_width=2.3, chest=1.02, belt=1.04, blouse=0.016, sleeve=WIDE, trims={'neck': (3, 'linen', 'second', (240, 230, 215)), 'hem': (4, 'linen', 'second', (240, 230, 215)), 'cuff': (4, 'linen', 'second', (240, 230, 215))}, step=0.0122)
    strap(fig, p, c, D, W, width=0.028, mat='linen', dye='cloak', tail=0.28)
    head_of(fig, p, 'skinWoman', dict(long=0.05, count=120, style='parted', width=0.010, lift=0.001, thick=0.001, only=lambda P: p.lm['ear'][2] - 0.045 - P[:, 2]), None, wrist=0.27, seed=132)
    veil(fig, p, kit, (D, c.tris()), lambda d: 1.30 + 0.10 * np.cos(np.radians(d)), mat='linen', hole=dict(wide=0.072, up=0.062, down=0.125), seed=133)
    return fig, info(['woman', 'woman-poor'], dict(skin=SKIN[:4], hair=HAIR, main=WOOLS + ['#8a2f2a', '#5d6b34'], second=['#c0a052', '#8a3b2c', '#d6c9ac', '#4f6478'], cloak=LINEN + ['#c0a052', '#a4553c', '#7c8790'], leather=LEATHER), radius=0.38, scale=(0.89, 0.95))

@figure
def woman_rich(kit):
    """Silk gown with very wide sleeves, borders and roundels, light veil with a woven edge."""
    p = kit.person(B.macro(0, 36, 0.42, 0.62, 0.55), FACE['w-strong'])
    fig = Figure(p.body, 141); fig.soil = soiled(0.03, 0.1, 0.0, seed=141)
    p.shoes(fig, 0.09, share=0.12)
    br = lambda n: (n, 'braid', 'none', (255, 255, 255))
    c, D, W = gown(fig, p, kit, seed=142, mat='silkLeaves', wide=True, hem=0.085, hem_width=2.6, chest=1.10, belt=1.02, blouse=0.008, sleeve=[(0, 0.46), (0.3, 0.46), (0.6, 0.62), (0.85, 0.95), (1, 1.12)], sleeve_end=-0.03, trims={'hem': br(5), 'cuff': br(4), 'neck': br(4)}, stiff=1.6, step=0.0125)
    strap(fig, p, c, D, W, width=0.034, mat='braid', dye='none', tail=0)
    head_of(fig, p, 'skinWoman', None, None, wrist=0.27, seed=142)
    veil(fig, p, kit, (D, c.tris()), lambda d: 1.02 + 0.13 * np.cos(np.radians(d)), mat='linen', border=(3, 'braid', 'none', (255, 255, 255)), seed=143)
    return fig, info(['woman-rich'], dict(skin=SKIN[:3], hair=HAIR, main=FINE, cloak=['#efe8d8', '#c9b27a', '#8a2f2a', '#2f4a66', '#e8dfca'], leather=['#7a2620', '#3b2a1f']), radius=0.42, scale=(0.91, 0.97))

@figure
def old_woman(kit):
    p = kit.person(B.macro(0, 70, 0.35, 0.6, 0.4), FACE['w-aged'])
    fig = Figure(p.body, 151); fig.soil = soiled(0.05, 0.45, 0.15, seed=151)
    p.shoes(fig, 0.10, share=0.12)
    c, D, W = gown(fig, p, kit, seed=152, wide=True, mat='homespun', hem=0.08, hem_width=2.3, chest=1.16, belt=0.99, blouse=0.018, sleeve=WIDE, step=0.0125)
    head_of(fig, p, 'skinOldWoman', None, None, wrist=0.27, seed=152, grey=0.7)
    veil(fig, p, kit, (D, c.tris()), lambda d: 0.80 + 0.12 * np.cos(np.radians(d)), seed=153)
    return fig, info(['old-woman', 'woman-poor'], dict(skin=SKIN[:4], hair=GREY, main=POOR + WOOLS[4:8], cloak=['#3a3230', '#4a4038', '#5a4a3c', '#3e4a58', '#6a2f33'], leather=LEATHER), radius=0.4, scale=(0.86, 0.92))

@figure
def nun(kit):
    p = kit.person(B.macro(0, 45, 0.4, 0.5, 0.5), FACE['w-oval'])
    fig = Figure(p.body, 161); fig.soil = soiled(0.05, 0.35, 0.05, seed=161)
    p.shoes(fig, 0.10, share=0.12)
    c, D, W = gown(fig, p, kit, seed=162, wide=True, hem=0.085, hem_width=2.3, chest=1.12, belt=1.0, blouse=0.016, sleeve=WIDE, step=0.0125)
    head_of(fig, p, 'skinWoman', None, None, wrist=0.27, seed=162)
    veil(fig, p, kit, (D, c.tris()), lambda d: 0.70 + 0.10 * np.cos(np.radians(d)), hole=dict(wide=0.060, up=0.036, down=0.030), seed=163)
    return fig, info(['nun'], dict(skin=SKIN[:4], hair=HAIR, main=BLACK, cloak=BLACK, leather=['#2a211a']), radius=0.4, scale=(0.90, 0.96))

@figure
def child_boy(kit):
    p = kit.person(B.macro(1, 8, 0.5, 0.42, 0.5), {'head/head-round': 0.3}, rig='child')
    fig = Figure(p.body, 171); fig.soil = soiled(0.25, 0.5, 0.2, seed=171)
    k = p.k
    c, D, W = gown(fig, p, kit, seed=172, hem=0.35, hem_width=1.95, chest=1.12, belt=0.68, blouse=0.02, sleeve=[(0, 0.46), (0.2, 0.40), (0.5, 0.35), (0.75, 0.31), (0.93, 0.27), (1, 0.255)], step=0.0145, trims={'hem': (3, 'linen', 'second', (235, 225, 205))})
    strap(fig, p, c, D, W, width=0.02, tail=0.12)
    head_of(fig, p, 'skinChild', dict(long=0.05, count=300, width=0.011), None, neck=1.31 * k, leg=0.42, feet=True, seed=172)
    return fig, info(['child-boy'], dict(skin=SKIN[:4], hair=HAIR + BLOND[1:2], main=WOOLS, second=LINEN + WOOLS[3:6], leather=LEATHER), rig='child', height=1.2, radius=0.28, scale=(0.86, 1.14))

@figure
def child_girl(kit):
    p = kit.person(B.macro(0, 8, 0.5, 0.42, 0.5), {'head/head-oval': 0.2, 'eyes/*-eye-scale-incr': 0.2}, rig='child')
    fig = Figure(p.body, 181); fig.soil = soiled(0.05, 0.45, 0.1, seed=181)
    k = p.k
    p.shoes(fig, 0.09, share=0.12)
    c, D, W = gown(fig, p, kit, seed=182, wide=True, hem=0.10, hem_width=2.6, chest=1.12, belt=0.73, blouse=0.02, sleeve=[(0, 0.46), (0.3, 0.42), (0.6, 0.44), (1, 0.50)], step=0.0150, trims={'hem': (3, 'linen', 'second', (235, 225, 205)), 'cuff': (3, 'linen', 'second', (235, 225, 205))})
    strap(fig, p, c, D, W, width=0.02, mat='linen', dye='second', tail=0.16)
    head_of(fig, p, 'skinChild', dict(long=0.21, count=340, style='parted', width=0.012, lift=0.004), None, neck=1.31 * k, wrist=0.10, seed=182)
    return fig, info(['child-girl'], dict(skin=SKIN[:4], hair=HAIR + BLOND[1:2], main=WOOLS + FINE[:1], second=LINEN + WOOLS[3:6], leather=LEATHER), rig='child', height=1.2, radius=0.28, scale=(0.84, 1.12))

FIGURES = MEN
if __name__ == '__main__':
    work = os.path.abspath(sys.argv[1])
    if '--list' in sys.argv:
        print(' '.join(FIGURES)); sys.exit()
    ids = sys.argv[2:] or list(FIGURES)
    kit = Kit(work)
    for i in ids:
        t = time.time()
        Figure.tool = kit.shade
        fig, head = FIGURES[i](kit)
        bad = fig.facing()
        if bad:
            print('INSIDE OUT:', i, bad)
        n, m = fig.write(f'{work}/{i}.raw', kit.shade, id=i, **head)
        print(f'{i}: {n} points, {m} triangles, {time.time() - t:.1f} s', flush=True)
