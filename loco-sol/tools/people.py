"""Turns a pack of still, arms-out characters into the game's people: assets/people.bin and assets/people.webp.
Only needed when the characters change; the game itself never runs this.

  pip install numpy scipy pillow xatlas meshoptimizer
  python people.py <raw folder> <texture folder> <assets folder>

The raw folder comes from fbx.mjs: NN.pos, NN.nor and NN.uv (plain 32-bit floats, three corners per triangle, metres, facing +z).
For each one: drop what nobody can see, simplify the shape, lay out a new texture with extra room for the face, copy
the colours over, lower the arms, and tie every point to one or two of the joints listed in src/world/body.js.
"""
import json, struct, sys
import numpy as np, xatlas, meshoptimizer as mo
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

NEAR, FAR, TILE, SMALL, COLS = 3000, 850, 448, 224, 5
TILT, TORSO, HEAD, ARM, FORE, LEG, SHIN = 0, 1, 2, 3, 5, 7, 9  # left-hand ones; the right-hand one comes next
SHOULDER, ELBOW, WRIST = 1.4, 0.30, 0.545                       # where the game's joints are
DROP = 0.045                                                    # shoulders sink this much when the arms come down
WIDE = {"09": 0.21, "10": 0.225, "12": 0.23}                    # shoulder joints this far out at most; 0.195 for the rest
HEM = {"03": 0.80, "05": 0.76, "06": 0.70, "09": 0.78, "14": 0.60}  # coats and skirts hang over both legs down to here
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def sample(P, N, U, img, n, rng):
    """Points spread evenly over the surface, each with its normal and colour. At least one per triangle."""
    area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1)
    t = np.concatenate([np.arange(len(P)), rng.choice(len(P), n, p=area / area.sum())])
    r = np.sqrt(rng.random(len(t))); s = rng.random(len(t)); b = np.stack([1 - r, r * (1 - s), r * s], 1)
    mix = lambda A: np.einsum("ij,ijk->ik", b, A[t])
    uv = mix(U); h, w, _ = img.shape
    return t, mix(P), unit(mix(N)), img[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]

def seen(p, dirs=72, cell=0.004):
    """Which points can be seen from outside, looking from all around."""
    ok = np.zeros(len(p), bool); g = np.pi * (3 - 5 ** 0.5)
    for i in range(dirs):
        y = 1 - 2 * (i + 0.5) / dirs; r = (1 - y * y) ** 0.5; d = np.array([np.cos(g * i) * r, y, np.sin(g * i) * r])
        u = unit(np.cross(d, [0.3, 1, 0.2])); v = np.cross(d, u); z = p @ d
        k = ((p @ u) / cell).astype(int) * 4096 + ((p @ v) / cell).astype(int); k -= k.min()
        top = np.full(k.max() + 1, -9.0); np.maximum.at(top, k, z); ok |= z > top[k] - 0.01
    return ok

def weld(P):
    _, first, back = np.unique(np.round(P.reshape(-1, 3), 4), axis=0, return_index=True, return_inverse=True)
    f = back.reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return P.reshape(-1, 3)[first], f

def swell(v, k):
    """The head, blown up: it then keeps more of its shape and gets more of the texture."""
    o = v.copy(); m = (1 + (k - 1) * step(1.44, 1.52, v[:, 1]))[:, None]; c = np.array([0, 1.48, 0]); return c + (o - c) * m

def simplify(v, f, tris):
    f = f.astype(np.uint32); out = np.zeros(f.size, np.uint32)
    n = mo.simplify(out, f.ravel(), swell(v, 1.7).astype(np.float32), target_index_count=tris * 3, target_error=1.0, options=mo.SIMPLIFY_PRUNE)
    f = out[:n].reshape(-1, 3); used, f = np.unique(f, return_inverse=True); return v[used], f.reshape(-1, 3)

def bake(v, f, tree, colour, size, k, out):
    """A fresh layout, and the picture for it, drawn at twice the size and shrunk."""
    a = xatlas.Atlas(); a.add_mesh(swell(v, k).astype(np.float32), f.astype(np.uint32))
    c = xatlas.ChartOptions(); c.max_iterations = 2; c.max_cost = 5; p = xatlas.PackOptions(); p.padding = 3 if size > 300 else 2; p.bruteForce = True
    p.resolution = 0; a.generate(c, p)  # one page, as big as it likes; then smaller until it fits
    while max(a.width, a.height) > size: p.texels_per_unit = a.texels_per_unit * min(0.985, size / max(a.width, a.height)); a.generate(c, p)
    back, f2, uv = a[0]; uv = uv * [a.width / size, a.height / size]
    S = size * 2; pos = np.zeros((S, S, 3), np.float32); nor = np.zeros((S, S, 3), np.float32); hit = np.zeros((S, S), bool)
    w = v[back]; fn = unit(np.cross(w[f2[:, 1]] - w[f2[:, 0]], w[f2[:, 2]] - w[f2[:, 0]]))
    for t, q in zip(f2, fn):
        T = uv[t] * S; lo = np.maximum(np.floor(T.min(0) - 1).astype(int), 0); hi = np.minimum(np.ceil(T.max(0) + 1).astype(int), S - 1)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); e1, e2 = T[1] - T[0], T[2] - T[0]; d = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(d) < 1e-9: continue
        px, py = x + 0.5 - T[0, 0], y + 0.5 - T[0, 1]; b = (px * e2[1] - py * e2[0]) / d; g = (py * e1[0] - px * e1[1]) / d
        m = (b > -0.02) & (g > -0.02) & (b + g < 1.02); X, Y = x[m], y[m]; B, G = b[m][:, None], g[m][:, None]
        pos[Y, X] = w[t[0]] * (1 - B - G) + w[t[1]] * B + w[t[2]] * G; nor[Y, X] = q; hit[Y, X] = True
    # Looked up from a little outside, so a hem wins over what's under it
    _, i = tree.query(np.concatenate([pos[hit] + nor[hit] * out, nor[hit] * 0.03], 1), k=3); img = np.zeros((S, S, 3)); img[hit] = (colour[i] ** 2.2).mean(1)
    near = distance_transform_edt(~hit, return_distances=False, return_indices=True); img = img[near[0], near[1]]
    img = img.reshape(size, 2, size, 2, 3).mean((1, 3)) ** (1 / 2.2)
    return back, f2, uv, img

def rig(v, sx, hx, tip, hem):
    """Lowers the arms and says which joints move each point: first joint, second joint, share of the second."""
    side = (v[:, 0] > 0).astype(int); x, y, z = np.abs(v[:, 0]), v[:, 1].copy(), v[:, 2].copy(); y -= DROP * step(0.06, sx - 0.01, x) * step(1.1, 1.32, y) * np.where(x > 0.1, 1, 1 - step(1.5, 1.56, y)); own = y > SHOULDER - 0.24
    lift = step(SHOULDER - 0.24, SHOULDER - 0.13, y); w = step(sx - 0.055, sx + 0.05, x) * np.where(x > sx + 0.09, 1, lift) * own * (1 - step(1.45, 1.52, y) * (x < sx + 0.05))
    a = w * np.pi / 2; rx, ry = x - sx, y - SHOULDER; ox, oy = rx * np.cos(a) + ry * np.sin(a), ry * np.cos(a) - rx * np.sin(a)
    wrist = tip - 0.19; elbow = wrist * 0.53; t = np.maximum(-oy, 0); full = w > 0.5
    length = np.where(t < elbow, t * ELBOW / elbow, np.where(t < wrist, ELBOW + (t - elbow) * (WRIST - ELBOW) / (wrist - elbow), WRIST + (t - wrist)))
    oy = np.where(full & (oy < 0), -length, oy)
    # Fingers curl round, as if holding something
    k = WRIST + 0.085; over = np.where(full, np.maximum(length - k, 0), 0); bend = over * 13; r = 1 / 13
    oy = np.where(over > 0, -(k + r * np.sin(bend)) + 0 * ox, oy); ox = np.where(over > 0, ox * np.cos(bend) - r * (1 - np.cos(bend)), ox)
    out = np.stack([np.where(side, 1, -1) * (sx + ox), SHOULDER + oy, z], 1)
    first, second, share = np.full(len(v), TILT), np.full(len(v), TORSO), step(0.9, 1.04, y)
    m = y > 1.3; first[m], second[m], share[m] = TORSO, HEAD, (step(1.45, 1.535, y) * (x < 0.16))[m]
    m = (y < 0.97) & ~(w > 0); reach = step(0.97, 0.84, y); mid = np.where(y > hem, step(0, 0.1, x), 1)
    first[m], second[m], share[m] = TILT, (LEG + side)[m], (reach * mid)[m]
    m = y < min(0.56, hem); first[m], second[m], share[m] = (LEG + side)[m], (SHIN + side)[m], step(0.52, 0.36, y)[m]
    m = w > 0.01; first[m], second[m], share[m] = TORSO, (ARM + side)[m], w[m]
    m = full & (length > 0.2); first[m], second[m], share[m] = (ARM + side)[m], (FORE + side)[m], step(0.245, 0.355, length)[m]
    return out, first, second, share

def one(job):
    raw, tex, name = job; rng = np.random.default_rng(int(name)); get = lambda e, k: np.fromfile(Path(raw) / f"{name}.{e}", np.float32).reshape(-1, 3, k).astype(float)
    P, N, U = get("pos", 3), get("nor", 3), get("uv", 2); img = np.asarray(Image.open(Path(tex) / f"NPC {name}.png").convert("RGB")) / 255
    lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); P = P - [(lo[0] + hi[0]) / 2, lo[1], 0]
    q = P.reshape(-1, 3); arm = (np.abs(q[:, 0]) > 0.42) & (np.abs(q[:, 0]) < 0.6); P = P * (SHOULDER + DROP) / ((q[arm, 1].min() + q[arm, 1].max()) / 2)
    q = P.reshape(-1, 3); P[..., 2] -= np.median(q[(q[:, 1] > 1.0) & (q[:, 1] < 1.3) & (np.abs(q[:, 0]) < 0.12), 2])
    P = P * [-1, 1, -1]; N = N * [-1, 1, -1]  # face the way the game does
    t, p, n, c = sample(P, N, U, img, 400000, rng); ok = seen(p); keep = np.bincount(t, ok, len(P)) > 0; gone = 1 - keep.mean()
    v, f = weld(P[keep]); m = ok; p, n, c = p[m], n[m], c[m]; tree = cKDTree(np.concatenate([p, n * 0.03], 1)); skin = cKDTree(p)
    # The shoulder joint sits just inside the armpit: the nearest column of the body with nothing hanging below the sleeve
    col = (np.abs(p[:, 0]) / 0.01).astype(int); low = np.full(200, 9.0); torso = p[:, 1] > 1.12; np.minimum.at(low, col[torso], p[torso, 1]); pit = next(i for i in range(10, 60) if (low[i:i + 4] > SHOULDER + DROP - 0.22).all()) * 0.01
    sx = float(np.clip(pit + 0.005, 0.155, WIDE.get(name, 0.195))); leg = (p[:, 1] > 0.3) & (p[:, 1] < 0.5); hx = float(np.clip(np.median(np.abs(p[leg, 0])), 0.085, 0.14)); tip = float(np.abs(p[:, 0]).max() - sx)
    lods = []
    for tris, size, k, out in [(NEAR, TILE, 2.3, 0.008), (FAR, SMALL, 2, 0.02)]:
        a, b = simplify(v, f, tris); back, idx, uv, pic = bake(a, b, tree, c, size, k, out)
        _, i = skin.query(a, k=12); nn = unit((n[i] * (np.einsum("ijk,ik->ij", n[i], n[i[:, 0]]) > 0)[..., None]).sum(1))
        flat, first, second, share = rig(a, sx, hx, tip, HEM.get(name, 0.84))
        arm = np.where((first == TORSO) & (second >= ARM) & (second < LEG), share, (first >= ARM) & (first < LEG)) * np.pi / 2 * np.sign(a[:, 0])
        nn = np.stack([nn[:, 0] * np.cos(arm) + nn[:, 1] * np.sin(arm), nn[:, 1] * np.cos(arm) - nn[:, 0] * np.sin(arm), nn[:, 2]], 1)
        lods.append((flat[back], nn[back], first[back], second[back], share[back], uv, idx, pic))
    print(name, "hidden", round(gone, 2), "sx", round(sx, 3), "hx", round(hx, 3), "tip", round(tip, 2), "tris", [len(l[6]) for l in lods], "points", [len(l[0]) for l in lods], flush=True)
    return name, sx, hx, lods

if __name__ == "__main__":
    raw, tex, out = sys.argv[1:4]; names = sorted(x.stem for x in Path(raw).glob("*.pos"))
    with ProcessPoolExecutor(4) as pool: people = list(pool.map(one, [(raw, tex, n) for n in names]))
    rows = -(-len(people) // COLS); W, H = COLS * TILE, rows * TILE + -(-len(people) * SMALL // (COLS * TILE)) * SMALL
    sheet = np.zeros((H, W, 3)); head, body = [], b""
    for i, (name, sx, hx, lods) in enumerate(people):
        info = {"sx": round(sx, 4), "hx": round(hx, 4), "lods": []}
        for (v, n, a, b, w, uv, f, pic), (s, x, y) in zip(lods, [(TILE, i % COLS * TILE, i // COLS * TILE), (SMALL, i * SMALL % W, rows * TILE + i * SMALL // W * SMALL)]):
            sheet[y:y + s, x:x + s] = pic; uv = (uv * s + [x, y]) / [W, H]
            rec = np.zeros(len(v), [("p", "<i2", 3), ("n", "i1", 3), ("r", "u1", 3), ("u", "<u2", 2)])
            rec["p"] = np.round(v * 10000); rec["n"] = np.round(n * 127); rec["r"] = np.stack([a, b, np.round(w * 255)], 1); rec["u"] = np.round(uv * 65535)
            info["lods"].append([len(v), f.size]); body += rec.tobytes() + f.astype("<u2").tobytes(); body += b"\0" * (-len(body) % 4)
        head.append(info)
    h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    Path(out, "people.bin").write_bytes(struct.pack("<I", len(h)) + h + body)
    Image.fromarray((np.clip(sheet, 0, 1) * 255).round().astype(np.uint8)).save(Path(out, "people.webp"), quality=86, method=6)
