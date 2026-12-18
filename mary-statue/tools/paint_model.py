"""Paint the Hunyuan3D statue mesh with vertex colours that follow the reference photos."""
# Usage (from the mary-statue folder):  python3 tools/paint_model.py models/mary.glb models/mary-painted.glb
# Needs Python 3 with numpy. Region shapes below are measured on this particular model.
import numpy as np, json, struct, sys

# ---- GLB reading
def load(path):
    d = open(path, 'rb').read()
    l, _ = struct.unpack('<II', d[12:20]); j = json.loads(d[20:20+l])
    off = 20 + l; bl, _ = struct.unpack('<II', d[off:off+8]); buf = d[off+8:off+8+bl]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        dt = {5125: np.uint32, 5123: np.uint16, 5126: np.float32}[a['componentType']]
        n = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        return np.frombuffer(buf, dt, a['count'] * n, o).reshape(-1, n) if n > 1 else np.frombuffer(buf, dt, a['count'], o)
    p = j['meshes'][0]['primitives'][0]
    return acc(p['attributes']['POSITION']).astype(np.float64), acc(p['indices']).reshape(-1, 3).astype(np.int64)

# ---- depth rasteriser
def zbuffer(P2, depth, F, W, H):
    """P2: (n,2) pixel coords, depth: (n,) larger = closer. Returns zbuf (H,W) and triangle-id buffer."""
    zb = np.full((H, W), -np.inf); tid = np.full((H, W), -1, np.int64)
    tri = P2[F]; dz = depth[F]
    for t in range(len(F)):
        (x0,y0),(x1,y1),(x2,y2) = tri[t]
        xmin = max(int(np.floor(min(x0,x1,x2))),0); xmax = min(int(np.ceil(max(x0,x1,x2))),W-1)
        ymin = max(int(np.floor(min(y0,y1,y2))),0); ymax = min(int(np.ceil(max(y0,y1,y2))),H-1)
        if xmin > xmax or ymin > ymax: continue
        xs, ys = np.meshgrid(np.arange(xmin, xmax+1) + 0.5, np.arange(ymin, ymax+1) + 0.5)
        den = (y1-y2)*(x0-x2) + (x2-x1)*(y0-y2)
        if abs(den) < 1e-12: continue
        a = ((y1-y2)*(xs-x2) + (x2-x1)*(ys-y2)) / den
        b = ((y2-y0)*(xs-x2) + (x0-x2)*(ys-y2)) / den
        c = 1 - a - b
        inside = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not inside.any(): continue
        z = a*dz[t,0] + b*dz[t,1] + c*dz[t,2]
        sub = zb[ymin:ymax+1, xmin:xmax+1]; st = tid[ymin:ymax+1, xmin:xmax+1]
        upd = inside & (z > sub)
        sub[upd] = z[upd]; st[upd] = t
    return zb, tid


SRC = sys.argv[1] if len(sys.argv) > 1 else 'models/mary.glb'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'models/mary-painted.glb'
V, F = load(SRC)

# ---- 1. midpoint subdivision (each triangle -> 4) for finer colour boundaries
def subdivide(V, F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    uniq, inv = np.unique(e, axis=0, return_inverse=True)
    inv = inv.ravel()
    mid = (V[uniq[:, 0]] + V[uniq[:, 1]]) / 2
    base = len(V)
    m01, m12, m20 = (base + inv[:len(F)], base + inv[len(F):2 * len(F)], base + inv[2 * len(F):])
    a, b, c = F[:, 0], F[:, 1], F[:, 2]
    F2 = np.concatenate([np.stack([a, m01, m20], 1), np.stack([m01, b, m12], 1),
                         np.stack([m20, m12, c], 1), np.stack([m01, m12, m20], 1)])
    return np.concatenate([V, mid]), F2
V, F = subdivide(V, F)
n = len(V)

def vertex_normals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
N = vertex_normals(V, F)

# neighbour averaging (used for smoothing labels and for cavity shading)
I = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]])
J = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
deg = np.bincount(I, minlength=n).astype(float)
def smooth(A, it=1):
    A = A.astype(float)
    for _ in range(it):
        S = np.zeros_like(A); np.add.at(S, I, A[J]); A = 0.5 * A + 0.5 * S / deg.reshape(-1, *([1] * (A.ndim - 1)))
    return A

# ---- 2. visibility from the front and the sides (depth test)
S = 700
def visible(h, d):
    P2 = np.stack([(h + 0.4) * S, (1.0 - V[:, 1]) * S], 1)
    zb, _ = zbuffer(P2, d, F, int(0.8 * S), int(2.02 * S))
    px = np.clip(P2[:, 0].astype(int), 0, zb.shape[1] - 1); py = np.clip(P2[:, 1].astype(int), 0, zb.shape[0] - 1)
    # compare against the nearest surface in a small neighbourhood
    best = zb[py, px]
    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
        best = np.maximum(best, zb[np.clip(py + dy, 0, zb.shape[0] - 1), np.clip(px + dx, 0, zb.shape[1] - 1)])
    return d >= best - 0.012
x, y, z = V[:, 0], V[:, 1], V[:, 2]
front = visible(x, z)
print('front-visible', front.mean())

def inpoly(px, py, poly):
    poly = np.asarray(poly); inside = np.zeros(len(px), bool)
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % len(poly)]
        cond = ((y1 > py) != (y2 > py)) & (px < (x2 - x1) * (py - y1) / (y2 - y1 + 1e-12) + x1)
        inside ^= cond
    return inside

# ---- 3. region labels
LABELS = ['mantle', 'robe', 'skin', 'hair', 'sash', 'dove', 'stone', 'beak']
lab = np.zeros(n, int)  # default mantle

robe_front = [(-0.13, 0.645), (-0.06, 0.66), (0.0, 0.655), (0.06, 0.66), (0.12, 0.645), (0.14, 0.58),
              (0.17, 0.5), (0.22, 0.45), (0.29, 0.41), (0.315, 0.26), (0.295, 0.09), (0.215, 0.0), (0.2, -0.3),
              (0.2, -0.6), (0.195, -0.92), (-0.205, -0.92), (-0.205, -0.5), (-0.2, 0.0),
              (-0.205, 0.16), (-0.26, 0.17), (-0.31, 0.22), (-0.32, 0.35), (-0.28, 0.43),
              (-0.175, 0.46), (-0.145, 0.56)]
in_front_robe = inpoly(x, y, robe_front)
lab[front & in_front_robe] = 1
# sides: the gown shows in front of the mantle edges; sleeves are gown too
sleeve_band = (y > 0.03) & (y < 0.43) & (np.abs(x) < 0.33) & (z > 0.08)
side_limit = np.where(y > 0.47, 0.12, np.where(y > 0.03, 0.17, 0.16))
side_robe = ~front & (z > 0.03) & (y < 0.6) & (y > -0.92) & ((np.abs(x) < side_limit) | sleeve_band)
lab[side_robe & (N[:, 2] > -0.3)] = 1

# head: face, hair framing the face, neck
face = (((x / 0.07) ** 2 + ((y - 0.785) / 0.098) ** 2) < 1) & (z > 0.045) & (y < 0.875)
hair_zone = (((x / 0.108) ** 2 + ((y - 0.77) / 0.13) ** 2) < 1) & (y < 0.885) & (z > -0.03) & ~face & front
neck = (np.abs(x) < 0.062) & (y > 0.636) & (y < 0.72) & (z > 0.0) & front
lab[hair_zone] = 3
lab[face | neck] = 2

# right hand under the dove, left hand on the belly
r_hand = (x > -0.205) & (x < -0.035) & (y > 0.352) & (y < 0.445) & (z > 0.1)
l_hand = (x > -0.135) & (x < 0.035) & (y > 0.055) & (y < 0.205) & (z > 0.192)
lab[r_hand | l_hand] = 2

# dove and its wing against the chest
dove = (x > -0.2) & (x < -0.002) & (y > 0.44) & (y < 0.585) & (z > np.where(x < -0.11, 0.075, 0.108)) & front
lab[dove] = 5

# sash under the bust and its knot on her left
sash_mid = 0.448 - 0.12 * np.clip(x + 0.05, 0, None)  # dips slightly towards the knot
sash = (np.abs(y - sash_mid) < 0.016) & (x > -0.13) & (x < 0.11) & (z > 0.0) & ~dove & (lab == 1)
knot = (((x - 0.135) / 0.052) ** 2 + ((y - 0.372) / 0.065) ** 2 < 1) & (z > 0.09) & front
lab[sash | knot] = 4

# rock base
lab[y < -0.895] = 6

# ---- 4. colours
PAL = {
    'mantle': (226, 212, 184), 'robe': (126, 158, 184), 'skin': (232, 186, 154), 'hair': (88, 56, 36),
    'sash': (200, 118, 132), 'dove': (240, 238, 232), 'stone': (88, 83, 76), 'beak': (220, 150, 70),
}
pal = np.array([PAL[k] for k in LABELS], float) / 255
onehot = np.eye(len(LABELS))[lab]
onehot = smooth(onehot, 2)               # soften the borders between regions
C = onehot @ pal

# cavity shading: darker in folds and creases, like antique-finished resin
Nn = smooth(N, 3); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
Pm = smooth(V, 4)
cav = np.einsum('ij,ij->i', V - Pm, Nn)  # negative in creases
cav = np.clip(-cav / 0.004, 0, 1)
C *= (1 - 0.4 * cav)[:, None]
# a light, warm antique wash on the mantle and a gentle noise everywhere
rng = np.random.default_rng(7)
noise = smooth(rng.normal(0, 1, n), 2)
C *= (1 + 0.035 * noise)[:, None]
C = np.clip(C, 0, 1) ** 2.2   # glTF vertex colours are linear

# ---- 5. write GLB (positions, normals, colours, indices)
def write_glb(path, V, N, C, F):
    V = V.astype(np.float32); N = N.astype(np.float32)
    Cb = np.concatenate([(C * 255).round().astype(np.uint8), np.full((len(C), 1), 255, np.uint8)], 1)
    Fi = F.astype(np.uint32)
    blobs = [Fi.tobytes(), V.tobytes(), N.tobytes(), Cb.tobytes()]
    views, off = [], 0
    for b in blobs:
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}); off += (len(b) + 3) // 4 * 4
    views[0]['target'] = 34963
    for v in views[1:]: v['target'] = 34962
    gltf = {
        'asset': {'version': '2.0', 'generator': 'mary-statue paint.py'},
        'scene': 0, 'scenes': [{'nodes': [0]}],
        'nodes': [{'name': 'ExpectantMary', 'mesh': 0}],
        'materials': [{'name': 'painted', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.72}}],
        'meshes': [{'name': 'ExpectantMary', 'primitives': [{'attributes': {'POSITION': 1, 'NORMAL': 2, 'COLOR_0': 3}, 'indices': 0, 'material': 0}]}],
        'buffers': [{'byteLength': off}], 'bufferViews': views,
        'accessors': [
            {'bufferView': 0, 'componentType': 5125, 'count': Fi.size, 'type': 'SCALAR'},
            {'bufferView': 1, 'componentType': 5126, 'count': len(V), 'type': 'VEC3', 'min': V.min(0).tolist(), 'max': V.max(0).tolist()},
            {'bufferView': 2, 'componentType': 5126, 'count': len(V), 'type': 'VEC3'},
            {'bufferView': 3, 'componentType': 5121, 'normalized': True, 'count': len(V), 'type': 'VEC4'},
        ],
    }
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    bin_ = b''.join(b + b'\0' * ((4 - len(b) % 4) % 4) for b in blobs)
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_))
    out += struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_
    open(path, 'wb').write(out)
write_glb(OUT, V, N, C, F)
print('verts', n, 'tris', len(F), {k: int((lab == i).sum()) for i, k in enumerate(LABELS)})
