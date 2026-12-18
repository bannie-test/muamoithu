// Expectant Mary statue: a procedurally built three.js model with a speaking mouth.
//
//   import { MaryStatue } from './mary-statue.js';
//   const mary = new MaryStatue(document.getElementById('stage'));
//   mary.speak('Peace be with you.');          // browser text-to-speech
//   mary.playAudio('voice.mp3');               // or a recorded voice file
//
// Everything is built from code (no external model file), so the page stays light.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MaryVoice } from './mary-voice.js';
import { loadStatueModel } from './mary-glb.js';

// ---------------------------------------------------------------- palette ---
const COLORS = {
  robe: 0x9cb8cc,
  mantle: 0xebe0c6,
  skin: 0xeec0a0,
  hair: 0x5b3a26,
  lips: 0xc8776f,
  sash: 0xd88a98,
  dove: 0xf5f3ee,
  beak: 0xe0953a,
  rock: 0x67625b,
  iris: 0x6a4a30,
  brow: 0x5a3a28,
  gold: 0xc9a45a,
  mouth: 0x4a1d1c,
  teeth: 0xf1ebe0,
};

// ---------------------------------------------------------------- helpers ---
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const gauss = (x, mu, s) => Math.exp(-(((x - mu) / s) ** 2));

// Small deterministic value noise, so the model looks the same on every load.
function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const h = (i, j) => hash(i * 57.0 + j * 131.0 + 7.0);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return mix(mix(h(xi, yi), h(xi + 1, yi), u), mix(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

// Catmull-Rom interpolation through rows of numbers: keys[i] = [a, b, c, ...].
function sampleKeys(keys, t) {
  const n = keys.length - 1;
  const f = clamp(t) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const s = f - i;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)];
  return k1.map((_, c) => {
    const p0 = k0[c], p1 = k1[c], p2 = k2[c], p3 = k3[c];
    return 0.5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s * s * s);
  });
}

// Piecewise-linear lookup in [[x, y], ...] sorted by x.
function lerpTable(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      return mix(y0, y1, smooth(0, 1, (x - x0) / (x1 - x0)));
    }
  }
  return table[table.length - 1][1];
}

// Builds a (nu x nv) surface from fn(u, v, outVec3). colorFn(u, v, pos, outColor) is optional.
function gridGeometry(nu, nv, fn, { colorFn = null, wrapU = false } = {}) {
  const count = (nu + 1) * (nv + 1);
  const pos = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const col = colorFn ? new Float32Array(count * 3) : null;
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  let k = 0;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      fn(u, v, p);
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      uvs[k * 2] = u; uvs[k * 2 + 1] = 1 - v;
      if (colorFn) {
        c.setRGB(1, 1, 1);
        colorFn(u, v, p, c);
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
      k++;
    }
  }
  const index = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, d = cc + 1;
      index.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  if (wrapU) weldSeamNormals(geo, nu, nv);
  return geo;
}

function weldSeamNormals(geo, nu, nv) {
  const n = geo.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const i0 = j * (nu + 1), i1 = i0 + nu;
    a.fromBufferAttribute(n, i0); b.fromBufferAttribute(n, i1);
    a.add(b).normalize();
    n.setXYZ(i0, a.x, a.y, a.z); n.setXYZ(i1, a.x, a.y, a.z);
  }
  n.needsUpdate = true;
}

// Sweeps a ring along a curve. radius(t) -> [rNormal, rBinormal]; offset(t, outVec3) shifts the ring centre.
function sweepGeometry(curve, steps, radial, radius, { offset = null, colorFn = null, upHint = new THREE.Vector3(0, 1, 0) } = {}) {
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3();
  return gridGeometry(radial, steps, (u, v, out) => {
    curve.getPointAt(v, P);
    curve.getTangentAt(v, T);
    // stable frame: binormal from a fixed up hint
    N.crossVectors(T, upHint);
    if (N.lengthSq() < 1e-6) N.set(1, 0, 0);
    N.normalize();
    B.crossVectors(N, T).normalize();
    const [rn, rb] = radius(v);
    const a = u * Math.PI * 2;
    out.copy(P).addScaledVector(N, Math.cos(a) * rn).addScaledVector(B, Math.sin(a) * rb);
    if (offset) { offset(v, O); out.add(O); }
  }, { colorFn, wrapU: true });
}

function ellipsoid(rx, ry, rz, ws = 24, hs = 16) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  return g;
}

// Orients obj so local +Z points along `forward` and local +Y is as close to `up` as possible.
function orient(obj, position, forward, up) {
  const z = forward.clone().normalize();
  const x = new THREE.Vector3().crossVectors(up, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  obj.quaternion.setFromRotationMatrix(m);
  obj.position.copy(position);
  return obj;
}

// --------------------------------------------------------------- materials ---
function paintMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.0,
    vertexColors: !!opts.vertexColors,
    side: opts.side ?? THREE.FrontSide,
    envMapIntensity: 0.55,
    ...opts.extra,
  });
}

// ================================================================== model ===
// Units: metres-ish; the statue stands about 1.6 tall on its base. Mary faces +Z,
// so her right hand side is -X (viewer's left).

const HEAD = { y: 1.49, z: 0.012, a: 0.068, b: 0.098, c: 0.082 };

// Camera presets: look direction, point looked at, and how much of the statue must fit (height, width).
const VIEWS = {
  face: { dir: new THREE.Vector3(0.05, 0.08, 1).normalize(), target: new THREE.Vector3(0, 1.475, 0), height: 0.27, width: 0.22 },
  bust: { dir: new THREE.Vector3(0.06, 0.08, 1).normalize(), target: new THREE.Vector3(0, 1.31, 0), height: 0.66, width: 0.5 },
  full: { dir: new THREE.Vector3(0.13, 0.05, 1).normalize(), target: new THREE.Vector3(0, 0.81, 0), height: 1.78, width: 0.62 },
};

// Robe (blue gown) radius as a function of height, before the belly is added.
const ROBE_PROFILE = [
  // y,     r,     depth scale (z / x)
  [1.368, 0.044, 0.96],
  [1.362, 0.070, 0.9],
  [1.352, 0.112, 0.74],
  [1.328, 0.150, 0.64],
  [1.290, 0.168, 0.62],
  [1.200, 0.155, 0.66],
  [1.100, 0.142, 0.70],
  [0.990, 0.134, 0.74],
  [0.860, 0.140, 0.76],
  [0.700, 0.150, 0.78],
  [0.450, 0.166, 0.80],
  [0.250, 0.186, 0.82],
  [0.120, 0.203, 0.84],
  [0.078, 0.208, 0.85],
];

function bellyAmount(y) {
  // big rounded belly from just under the sash, cloth falling from it towards the hem
  const peak = 0.092 * gauss(y, 0.875, y > 0.875 ? 0.085 : 0.13);
  const drape = y < 0.875 ? 0.045 * smooth(0.12, 0.8, y) : 0;
  const bust = 0.018 * gauss(y, 1.14, 0.05);
  return Math.max(peak, drape) + bust;
}

function robeFolds(theta, y) {
  // vertical pleats that get deeper towards the hem; gathered under the sash
  const below = smooth(1.0, 0.1, y);
  const phase = 0.6 * noise2(theta * 2.0, y * 1.5);
  const f = Math.sin(theta * 15 + phase * 6.0) * 0.6 + Math.sin(theta * 7 + 1.3 + y * 2.0) * 0.4;
  const gather = 0.003 * gauss(y, 0.99, 0.05);
  return (f * (0.0035 + 0.011 * below) + gather * Math.sin(theta * 40)) * (1 - 0.85 * gauss(y, 0.985, 0.018));
}

function robePoint(theta, y, out, extra = 0, folds = true) {
  const t = (ROBE_PROFILE[0][0] - y) / (ROBE_PROFILE[0][0] - ROBE_PROFILE[ROBE_PROFILE.length - 1][0]);
  const [, r0, dz] = sampleKeys(ROBE_PROFILE, t);
  const front = Math.max(0, Math.cos(theta));
  let r = r0 + (folds ? robeFolds(theta, y) * smooth(1.33, 1.2, y) : 0) + extra;
  r -= 0.007 * gauss(y, 0.985, 0.012); // sash cinch
  const x = r * Math.sin(theta);
  let z = r * Math.cos(theta) * dz;
  z += bellyAmount(y) * Math.pow(front, 1.7);
  out.set(x, y, z);
  return out;
}

function buildRobe(mat) {
  const yTop = ROBE_PROFILE[0][0], yBot = ROBE_PROFILE[ROBE_PROFILE.length - 1][0];
  const geo = gridGeometry(160, 150, (u, v, out) => {
    const theta = Math.PI + u * Math.PI * 2; // seam at the back
    const y = mix(yTop, yBot, v);
    robePoint(theta, y, out);
  }, {
    wrapU: true,
    colorFn: (u, v, p, c) => {
      const theta = Math.PI + u * Math.PI * 2;
      const y = p.y;
      const fold = robeFolds(theta, y) / 0.0145;
      const shade = 1 - 0.18 * clamp(-fold) * smooth(1.05, 0.3, y) - 0.08 * gauss(y, 0.99, 0.02);
      const grime = 0.94 + 0.06 * noise2(u * 40, v * 60);
      const hem = 1 - 0.12 * smooth(0.16, 0.08, y);
      c.setScalar(shade * grime * hem);
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function buildSash(mat) {
  const pts = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < 64; i++) {
    const theta = (i / 64) * Math.PI * 2;
    robePoint(theta, 0.984, p, 0.006, false);
    pts.push(p.clone());
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = sweepGeometry(curve, 128, 12, () => [0.0045, 0.0125], { upHint: new THREE.Vector3(0, 1, 0) });
  const group = new THREE.Group();
  const band = new THREE.Mesh(geo, mat);
  band.castShadow = true;
  group.add(band);

  // soft knot on her left side
  robePoint(1.0, 0.984, p, 0.02);
  const knot = new THREE.Group();
  knot.position.copy(p);
  knot.lookAt(p.clone().multiplyScalar(2).setY(p.y));
  const ball = new THREE.Mesh(ellipsoid(0.026, 0.021, 0.02, 20, 14), mat);
  const fold = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.008, 10, 24), mat);
  fold.position.set(0.012, -0.004, 0.004);
  fold.rotation.set(0.3, 0.6, 0.4);
  fold.scale.set(1.1, 0.8, 1);
  const tail = new THREE.Mesh(ellipsoid(0.01, 0.022, 0.007, 12, 10), mat);
  tail.position.set(-0.008, -0.024, 0.004);
  tail.rotation.z = 0.3;
  knot.add(ball, fold, tail);
  knot.traverse(o => { if (o.isMesh) o.castShadow = true; });
  group.add(knot);
  return group;
}

// Neckline trim
function buildNeckline(mat) {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const dip = 0.012 * Math.max(0, Math.cos(a)) ** 2;
    pts.push(new THREE.Vector3(Math.sin(a) * 0.05, 1.365 - dip, Math.cos(a) * 0.047 + 0.002));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.0022, 6, true), mat);
}

// ----------------------------------------------------------------- mantle ---
// Rows from the crown of the veil down to the hem of the cloak.
// [y, rx, rz, zCentre, halfOpening(rad), foldAmp]
function mantleKeys() {
  const keys = [];
  const H = { x: 0.088, y: 0.118, z: 0.104 };
  const phis = [0.0, 0.3, 0.55, 0.8, 1.05, 1.3, 1.55, 1.8, 2.05];
  const opens = [0.0, 0.0, 0.0, 0.4, 0.9, 1.12, 1.18, 1.16, 1.08];
  phis.forEach((phi, i) => {
    keys.push([
      HEAD.y + 0.006 + H.y * Math.cos(phi),
      H.x * Math.sin(phi) + 0.0005,
      H.z * Math.sin(phi) + 0.0005,
      HEAD.z - 0.006,
      opens[i],
      0.0,
    ]);
  });
  keys.push(
    [1.400, 0.090, 0.092, 0.000, 0.82, 0.002],
    [1.355, 0.138, 0.112, -0.004, 0.58, 0.004],
    [1.300, 0.212, 0.152, -0.008, 0.50, 0.007],
    [1.200, 0.236, 0.166, -0.014, 0.62, 0.010],
    [1.060, 0.244, 0.168, -0.020, 0.98, 0.013],
    [0.900, 0.242, 0.170, -0.022, 1.28, 0.016],
    [0.740, 0.242, 0.176, -0.024, 1.36, 0.019],
    [0.500, 0.246, 0.182, -0.026, 1.40, 0.022],
    [0.300, 0.250, 0.188, -0.028, 1.43, 0.024],
    [0.150, 0.254, 0.192, -0.030, 1.46, 0.024],
  );
  return keys;
}

function buildMantle(mat, edgeMat, liningMat) {
  const keys = mantleKeys();
  const NU = 150, NV = 190;
  const fold = (theta, v, amp) => {
    const n = noise2(theta * 1.7, v * 3.0);
    return amp * (Math.sin(theta * 9 + n * 5.0) * 0.7 + Math.sin(theta * 4 + 2.0 + v * 4.0) * 0.5);
  };
  const point = (u, v, out) => {
    const [y, rx, rz, zc, open, amp] = sampleKeys(keys, v);
    const theta = open + u * (Math.PI * 2 - 2 * open);
    // the cloak edges curl slightly inward at the front
    const edge = Math.min(u, 1 - u);
    const curl = 1 - 0.06 * smooth(0.06, 0.0, edge) * smooth(1.33, 1.2, y);
    const f = fold(theta, v, amp);
    out.set((rx + f) * curl * Math.sin(theta), y, zc + (rz + f) * curl * Math.cos(theta));
    return out;
  };
  const geo = gridGeometry(NU, NV, point, {
    colorFn: (u, v, p, c) => {
      const [, , , , open, amp] = sampleKeys(keys, v);
      const theta = open + u * (Math.PI * 2 - 2 * open);
      const f = amp > 0 ? fold(theta, v, amp) / (amp * 1.2) : 0;
      const crease = 1 - 0.22 * clamp(-f);
      const antique = 0.9 + 0.1 * noise2(u * 30, v * 50) - 0.05 * noise2(u * 90, v * 140);
      const edge = Math.min(u, 1 - u);
      const edgeShade = 1 - 0.12 * smooth(0.03, 0.0, edge);
      c.setRGB(crease * antique * edgeShade, crease * antique * edgeShade * 0.985, crease * antique * edgeShade * 0.95);
    },
  });
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  const lining = new THREE.Mesh(geo, liningMat);
  lining.receiveShadow = true;
  group.add(mesh, lining);

  // rolled hems along the two front edges and the bottom
  const tmp = new THREE.Vector3();
  const edgeCurve = (u0) => {
    const pts = [];
    for (let j = 6; j <= 60; j++) pts.push(point(u0, j / 60, tmp).clone());
    return new THREE.CatmullRomCurve3(pts);
  };
  const bottom = [];
  for (let i = 0; i <= 80; i++) bottom.push(point(i / 80, 1, tmp).clone());
  for (const curve of [edgeCurve(0), edgeCurve(1), new THREE.CatmullRomCurve3(bottom)]) {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 220, 0.0045, 8, false), edgeMat);
    tube.castShadow = true;
    group.add(tube);
  }
  return group;
}

// ------------------------------------------------------------------- head ---
function buildHeadGeometry() {
  const geo = new THREE.SphereGeometry(1, 160, 128);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const colors = new Float32Array(pos.count * 3);
  const skin = new THREE.Color(COLORS.skin);
  const blush = new THREE.Color(0xe39b8c);
  const shadow = new THREE.Color(0xc89276);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let { x, y, z } = v;
    // jaw and chin taper
    if (y < 0) {
      const t = Math.pow(-y, 1.5);
      x *= 1 - 0.34 * t;
      z *= 1 - 0.12 * t * (z > 0 ? 1 : 0.4);
    }
    // fuller cranium at the back, flatter face at the front
    if (z < 0) z *= 1.1 + 0.05 * Math.max(0, y);
    else z *= 0.96;
    // cheekbones
    z += 0.05 * gauss(Math.abs(x), 0.55, 0.18) * gauss(y, -0.1, 0.18) * (z > 0 ? 1 : 0);
    // eye sockets and brow
    const eye = gauss(Math.abs(x), 0.4, 0.16) * gauss(y, 0.05, 0.12);
    z -= 0.08 * eye * (z > 0 ? 1 : 0);
    z += 0.025 * gauss(y, 0.22, 0.08) * gauss(x, 0, 0.6) * (z > 0 ? 1 : 0);
    // chin
    z += 0.04 * gauss(y, -0.82, 0.1) * gauss(x, 0, 0.25) * (z > 0 ? 1 : 0);
    // nose: a ridge from the brow to a soft rounded tip, with small wings
    if (z > 0) {
      const t = clamp((0.02 - y) / 0.42);
      const h = (0.012 + 0.13 * Math.pow(t, 1.7)) * smooth(-0.5, -0.4, y);
      z += 0.035 * gauss(x, 0, 0.075) * gauss(y, -0.37, 0.06);
      const w = 0.055 + 0.06 * t;
      z += h * Math.exp(-((x / w) ** 2));
      z += 0.035 * gauss(Math.abs(x), 0.1, 0.045) * gauss(y, -0.39, 0.045);
      // philtrum and the dip above the chin
      z -= 0.012 * gauss(y, -0.66, 0.06) * gauss(x, 0, 0.18);
    }
    pos.setXYZ(i, x * HEAD.a, y * HEAD.b, z * HEAD.c);

    c.copy(skin);
    const cheek = gauss(Math.abs(x), 0.48, 0.17) * gauss(y, -0.28, 0.15) * (z > 0 ? 1 : 0);
    c.lerp(blush, 0.55 * cheek);
    c.lerp(shadow, 0.35 * eye * (z > 0 ? 1 : 0));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Bends a small feature so it hugs the curve of the face.
function curveAround(geo, radius) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getX(i) ** 2) / (2 * radius));
  geo.computeVertexNormals();
  return geo;
}

function buildHair(mat) {
  // phiMax: how far down the hair reaches at each angle around the head (0 = front)
  const reach = [[0, 0.72], [0.3, 0.78], [0.62, 1.15], [0.95, 2.2], [1.5, 2.75], [Math.PI, 2.85]];
  const geo = gridGeometry(240, 80, (u, v, out) => {
    const theta = -Math.PI + u * Math.PI * 2;
    const phiMax = lerpTable(reach, Math.abs(theta));
    const phi = v * phiMax;
    let x = Math.sin(phi) * Math.sin(theta), y = Math.cos(phi), z = Math.sin(phi) * Math.cos(theta);
    if (z < 0) z *= 1.1;
    const flare = 1 + 0.12 * smooth(1.6, 2.8, phi) + 0.025 * Math.sin(theta * 22) * smooth(1.2, 2.4, phi);
    // centre part: hair swept to the sides from a parting
    const part = 1 + 0.03 * smooth(0.1, 0.0, Math.abs(Math.sin(theta)) * Math.sin(phi) * 3.0) * (z > 0 ? 0 : 0);
    out.set(x * HEAD.a * 1.07 * flare * part, y * HEAD.b * 1.045 + (phi > 1.6 ? -0.01 * (phi - 1.6) : 0), z * HEAD.c * 1.07 * flare);
    return out;
  }, {
    wrapU: true,
    colorFn: (u, v, p, c) => {
      const theta = -Math.PI + u * Math.PI * 2;
      const strands = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(theta * 60 + noise2(u * 10, v * 5) * 4));
      const parting = 1 - 0.45 * gauss(theta, 0, 0.05) * smooth(0.5, 0.1, v);
      c.setScalar(strands * parting);
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function buildHead(mats) {
  const head = new THREE.Group();
  const geo = buildHeadGeometry();
  const skin = new THREE.Mesh(geo, mats.face);
  skin.castShadow = true;
  head.add(skin);
  head.add(buildHair(mats.hair));

  // Locate the face surface by casting rays from the front.
  const ray = new THREE.Raycaster();
  skin.updateMatrixWorld(true);
  const surfaceZ = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(skin, false)[0];
    return hit ? hit.point.z : HEAD.c;
  };

  // --- eyes (downcast, gentle gaze) ---
  const eyes = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.0255, ey = 0.004;
    const g = new THREE.Group();
    g.position.set(ex, ey, surfaceZ(ex, ey) - 0.0042);
    g.rotation.set(0.14, s * 0.14, s * -0.05);
    const white = new THREE.Mesh(ellipsoid(0.0122, 0.0062, 0.0062, 24, 14), mats.eyeWhite);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0054, 28), mats.iris);
    iris.position.set(0, -0.0006, 0.00625);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 16), mats.pupil);
    pupil.position.set(0, -0.0006, 0.0063);
    // heavy upper lid gives the gentle, downcast look of the statue
    const lidGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4);
    lidGeo.scale(0.0128, 0.0068, 0.0068);
    const lidCap = new THREE.Mesh(lidGeo, mats.skin);
    lidCap.position.y = -0.0006;
    const lidPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (i / 14);
      lidPts.push(new THREE.Vector3(Math.cos(a) * 0.0124, Math.sin(a) * 0.0036 + 0.0012, 0.0054 + Math.sin(a) * 0.0008));
    }
    const lid = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidPts), 20, 0.0008, 5), mats.brow);
    const crease = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidPts.map(v => v.clone().multiply(new THREE.Vector3(1.04, 1.3, 1.05)).add(new THREE.Vector3(0, 0.0028, -0.0004)))), 20, 0.0006, 5), mats.crease);
    g.add(white, iris, pupil, lidCap, lid, crease);
    head.add(g);
    eyes.push(g);

    // eyebrow
    const bPts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const bx = s * mix(0.01, 0.045, t);
      const by = 0.025 + 0.005 * Math.sin(Math.PI * (t * 0.85 + 0.1)) - 0.004 * t;
      bPts.push(new THREE.Vector3(bx, by, surfaceZ(bx, by) + 0.0006));
    }
    const brow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bPts), 24, 0.0008, 5), mats.brow);
    brow.scale.set(1, 1, 1);
    head.add(brow);
  }

  // nostrils: two tiny shadows under the sculpted nose tip
  for (const sx of [-1, 1]) {
    const nx = sx * 0.0058, ny = -0.0425;
    const n = new THREE.Mesh(ellipsoid(0.0026, 0.0012, 0.002, 10, 6), mats.nostril);
    n.position.set(nx, ny, surfaceZ(nx, ny) - 0.0006);
    n.rotation.x = 0.5;
    head.add(n);
  }

  // --- mouth ---
  const MY = -0.0565;
  const mouthZ = surfaceZ(0, MY);
  const mouth = new THREE.Group();
  mouth.position.set(0, MY, mouthZ);
  const R = 0.06;

  const interior = new THREE.Mesh(curveAround(ellipsoid(0.0112, 0.0072, 0.0024, 24, 12), R), mats.mouth);
  interior.position.set(0, -0.0015, 0.0012);
  const teethTop = new THREE.Mesh(curveAround(new THREE.BoxGeometry(0.012, 0.0028, 0.0012, 8, 1, 1), R), mats.teeth);
  teethTop.position.set(0, 0.0002, 0.0026);
  const upperLip = new THREE.Mesh(curveAround(cupidLip(), R), mats.lips);
  upperLip.position.set(0, 0.0028, 0.0012);
  const lowerLip = new THREE.Mesh(curveAround(ellipsoid(0.0115, 0.0042, 0.0052, 24, 12), R), mats.lips);
  lowerLip.position.set(0, -0.0036, 0.001);
  mouth.add(interior, teethTop, upperLip, lowerLip);
  head.add(mouth);

  return {
    head, skin, eyes, mouth, interior, teethTop, upperLip, lowerLip, MY,
    basePositions: geo.attributes.position.array.slice(),
  };
}

// Upper lip with a soft cupid's bow.
function cupidLip() {
  const g = ellipsoid(0.0128, 0.0032, 0.0048, 28, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    if (y > 0) p.setY(i, y * (1 + 0.5 * gauss(Math.abs(x), 0.004, 0.003) - 0.5 * gauss(x, 0, 0.002)));
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------- arms ---
function buildSleeve(points, mat, cuffRadius, hemMat, hang = 0.02) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = sweepGeometry(curve, 60, 28, (t) => {
    const r = mix(0.04, cuffRadius, Math.pow(t, 1.8));
    return [r, r * mix(0.95, 0.72, t)];
  }, {
    // bell sleeves: the wide cuff hangs below the wrist
    offset: (t, o) => o.set(0, -hang * Math.pow(t, 2.2), 0),
    colorFn: (u, v, p, c) => {
      const f = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 5 + v * 3);
      c.setScalar(0.88 + 0.12 * f);
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  // rolled hem around the cuff opening
  const pos = geo.attributes.position, radial = 28, last = 60 * (radial + 1);
  const ring = [];
  for (let i = 0; i < radial; i++) ring.push(new THREE.Vector3().fromBufferAttribute(pos, last + i));
  const hem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 64, 0.0042, 8, true), hemMat);
  hem.castShadow = true;
  mesh.add(hem);
  return { mesh, curve };
}

// A hand: wrist at the origin, palm in local XZ, fingers point +Z, back of the hand faces +Y.
function buildHand(mat, { curl = 0.6, thumbSide = 1, spread = 0.05, thumbOpen = 0.6, scale = 1.55 } = {}) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(ellipsoid(0.0175, 0.0062, 0.021, 22, 14), mat);
  palm.position.z = 0.019;
  const heel = new THREE.Mesh(ellipsoid(0.013, 0.0068, 0.012, 16, 12), mat);
  heel.position.set(0.004 * thumbSide, -0.001, 0.006);
  hand.add(palm, heel);
  const fingers = [
    { x: -0.0118, len: 0.024 },
    { x: -0.0040, len: 0.030 },
    { x: 0.0040, len: 0.029 },
    { x: 0.0116, len: 0.023 },
  ];
  fingers.forEach((f, i) => {
    let parent = new THREE.Group();
    parent.position.set(f.x * -thumbSide, 0, 0.036);
    parent.rotation.y = (i - 1.5) * spread * thumbSide;
    hand.add(parent);
    const lens = [0.42, 0.33, 0.25].map(k => f.len * k);
    const radii = [0.0043, 0.0039, 0.0035];
    lens.forEach((len, k) => {
      const joint = new THREE.Group();
      joint.rotation.x = curl * (k === 0 ? 0.35 : 0.65);
      joint.add(capsuleZ(radii[k], len, mat));
      parent.add(joint);
      const next = new THREE.Group();
      next.position.z = len;
      joint.add(next);
      parent = next;
    });
  });
  // thumb on the side given by thumbSide
  let tp = new THREE.Group();
  tp.position.set(0.013 * thumbSide, -0.003, 0.012);
  tp.rotation.set(0.35, thumbSide * thumbOpen, 0);
  hand.add(tp);
  [[0.0058, 0.016], [0.0048, 0.012]].forEach(([r, len], k) => {
    const j = new THREE.Group();
    j.rotation.set(k ? 0.25 : 0, k ? thumbSide * -0.35 : 0, 0);
    j.add(capsuleZ(r, len, mat));
    tp.add(j);
    const n = new THREE.Group();
    n.position.z = len;
    j.add(n);
    tp = n;
  });
  hand.scale.setScalar(scale);
  hand.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return hand;
}

function capsuleZ(r, len, mat) {
  const g = new THREE.CapsuleGeometry(r, len, 4, 10);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, len / 2);
  return new THREE.Mesh(g, mat);
}

// ------------------------------------------------------------------- dove ---
function buildDove(mats) {
  const dove = new THREE.Group();
  const body = new THREE.Mesh(ellipsoid(0.019, 0.017, 0.034, 24, 16), mats.dove);
  body.rotation.x = -0.35;
  const breast = new THREE.Mesh(ellipsoid(0.017, 0.017, 0.018, 18, 14), mats.dove);
  breast.position.set(0, 0.004, 0.016);
  const head = new THREE.Mesh(ellipsoid(0.0115, 0.0118, 0.0128, 18, 14), mats.dove);
  head.position.set(0, 0.024, 0.026);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.0032, 0.01, 10), mats.beak);
  beak.rotation.x = Math.PI / 2 + 0.25;
  beak.position.set(0, 0.021, 0.042);
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 8), mats.pupil);
    e.position.set(s * 0.0088, 0.027, 0.031);
    return e;
  });
  dove.add(body, breast, head, beak, ...eyes);

  // wings raised in a "V", with scalloped flight feathers
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.012);
    shape.bezierCurveTo(0.02, 0.026, 0.045, 0.03, 0.066, 0.024);
    const feathers = 7;
    for (let i = 0; i < feathers; i++) {
      const t0 = i / feathers, t1 = (i + 1) / feathers;
      const x0 = mix(0.066, 0.004, t0), x1 = mix(0.066, 0.004, t1);
      const y0 = mix(0.024, -0.03, Math.pow(t0, 0.7)), y1 = mix(0.024, -0.03, Math.pow(t1, 0.7));
      shape.quadraticCurveTo((x0 + x1) / 2 + 0.004, Math.min(y0, y1) - 0.006, x1, y1);
    }
    shape.lineTo(0, 0.012);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 6 });
    const wing = new THREE.Mesh(g, mats.dove);
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.012, 0.01, 0.0);
    // rotate the wing plane so span points out and up
    wing.rotation.set(-Math.PI / 2, 0, 0);
    if (s < 0) wing.scale.x = -1;
    pivot.add(wing);
    pivot.rotation.set(0.25, 0, s * 1.05);
    dove.add(pivot);
  }
  // tail fan
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.006, 0);
  tailShape.lineTo(-0.014, -0.03);
  tailShape.quadraticCurveTo(0, -0.036, 0.014, -0.03);
  tailShape.lineTo(0.006, 0);
  const tail = new THREE.Mesh(new THREE.ExtrudeGeometry(tailShape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 }), mats.dove);
  tail.rotation.x = Math.PI / 2 - 0.35;
  tail.position.set(0, -0.006, -0.026);
  dove.add(tail);
  dove.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return dove;
}

// ------------------------------------------------------------- feet, base ---
function buildFoot(mat, side) {
  const foot = new THREE.Group();
  const top = new THREE.Mesh(ellipsoid(0.024, 0.014, 0.046, 18, 12), mat);
  top.position.set(0, 0.006, 0);
  foot.add(top);
  const toes = [0.009, 0.0062, 0.0056, 0.005, 0.0045];
  toes.forEach((r, i) => {
    const t = new THREE.Mesh(ellipsoid(r, r * 0.85, r * 1.25, 10, 8), mat);
    const x = (i * 0.0092 - 0.0052) * -side;
    t.position.set(x, 0.002 - i * 0.0006, 0.044 - i * i * 0.0011);
    foot.add(t);
  });
  foot.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return foot;
}

function buildBase(mat) {
  const geo = new THREE.CylinderGeometry(1, 1.04, 1, 72, 6, false);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(x, z);
    const rr = Math.hypot(x, z);
    const lump = 1 + 0.08 * (noise2(a * 2.2, 1.3) - 0.5) + 0.05 * Math.sin(a * 3 + 1.0);
    x *= lump; z *= lump;
    let yy = (y + 0.5) * 0.068;
    if (y > 0.49) yy += 0.012 * (noise2(x * 4 + 3, z * 4) - 0.4) * rr;
    p.setXYZ(i, x * 0.235, yy, z * 0.2 + 0.012);
    const shade = 0.75 + 0.35 * noise2(a * 6, y * 4 + rr * 3) - (y < -0.49 ? 0.2 : 0);
    colors.set([shade, shade * 0.98, shade * 0.95], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ============================================================== the class ===
export class MaryStatue {
  /**
   * @param {HTMLElement} container  element the canvas fills
   * @param {object} [options]
   * @param {'bust'|'full'} [options.view='bust']  initial camera framing
   * @param {boolean} [options.controls=true]      allow orbit/zoom with mouse or touch
   * @param {boolean} [options.transparent=true]   transparent canvas (page background shows through)
   * @param {string}  [options.model]              URL of a painted .glb statue; omit for the built-in procedural statue
   */
  constructor(container, options = {}) {
    this.container = container;
    this.options = { view: 'bust', controls: true, transparent: true, model: null, ...options };
    this.voice = new MaryVoice();
    this._manualMouth = null;
    this._mouth = 0;
    this._blinkTimer = 2 + Math.random() * 3;
    this._blink = 0;
    this._clock = new THREE.Clock();
    this._time = 0;

    this._initRenderer();
    this._buildModel();
    this.setView(this.options.view, true);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    if ('ResizeObserver' in window) {
      this._ro = new ResizeObserver(this._onResize);
      this._ro.observe(container);
    }
    this.resize();
    this.renderer.setAnimationLoop(() => this._tick());
  }

  // ----- public API -----
  /** Speak text with the browser's built-in voice. Resolves when finished. */
  speak(text, opts) { return this.voice.speak(text, opts); }
  /** Play a recorded voice (URL, Blob or File); the mouth follows its loudness. */
  playAudio(src) { return this.voice.playAudio(src); }
  /** Stop speaking. */
  stop() { this.voice.stop(); }
  /** Drive the mouth yourself (0 = closed, 1 = wide). Pass null to give control back to the voice. */
  setMouthOpen(v) { this._manualMouth = v == null ? null : clamp(v); }

  /** Move the camera to a preset: 'face', 'bust' or 'full'. */
  setView(name, instant = false) {
    this._view = VIEWS[name] ? name : 'bust';
    this._userMoved = false;
    const { pos, target } = this._viewPose(this._view);
    this._viewTo = { pos, target, t: instant ? 1 : 0 };
    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
    }
  }

  // Camera distance that fits the view's framing into the free part of the canvas.
  _viewPose(name) {
    const v = VIEWS[name];
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    const { right = 0, bottom = 0 } = this._insets || {};
    const vw = Math.max(1, w - right), vh = Math.max(1, h - bottom);
    const fullH = h + bottom;
    const visible = Math.max(v.height * fullH / vh, v.width * fullH / vw);
    const dist = visible / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    return { pos: v.target.clone().addScaledVector(v.dir, dist), target: v.target.clone() };
  }

  /**
   * Keep the statue centred in the part of the canvas not covered by your own UI.
   * @param {number} right  pixels covered on the right edge
   * @param {number} bottom pixels covered on the bottom edge
   */
  setFrameInsets(right = 0, bottom = 0) {
    this._insets = { right, bottom };
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const { right = 0, bottom = 0 } = this._insets || {};
    const vw = Math.max(1, w - right), vh = Math.max(1, h - bottom);
    this.camera.aspect = (w + right) / (h + bottom);
    if (right || bottom) this.camera.setViewOffset(w + right, h + bottom, right, bottom, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    // re-fit the preset view unless the visitor has moved the camera themselves
    if (this._view && !this._userMoved) {
      const { pos, target } = this._viewPose(this._view);
      this._viewTo = { pos, target, t: 1 };
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
    }
  }

  dispose() {
    this.voice.stop();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    this._ro?.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ----- internals -----
  _initRenderer() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: this.options.transparent, preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.style.display = 'block';
    r.domElement.style.touchAction = 'none';
    this.container.appendChild(r.domElement);
    this.renderer = r;

    const scene = new THREE.Scene();
    if (!this.options.transparent) scene.background = new THREE.Color(0x8b8b8b);
    const pmrem = new THREE.PMREMGenerator(r);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 50);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.25;
    this.controls.maxDistance = 8;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.enabled = this.options.controls;
    this.controls.addEventListener('start', () => { if (this._viewTo) this._viewTo.t = 1; this._userMoved = true; });

    const hemi = new THREE.HemisphereLight(0xfff6ea, 0x6a6258, 0.9);
    const key = new THREE.DirectionalLight(0xfff1dd, 2.6);
    key.position.set(-1.2, 2.6, 2.0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -0.6; key.shadow.camera.right = 0.6;
    key.shadow.camera.top = 1.8; key.shadow.camera.bottom = -0.2;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 6;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.target.position.set(0, 0.9, 0);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.8);
    fill.position.set(1.8, 1.2, 1.5);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2);
    rim.position.set(0.5, 2.2, -2.2);
    const faceLight = new THREE.PointLight(0xffe8d6, 0.35, 1.2, 2);
    faceLight.position.set(0.1, 1.55, 0.5);
    scene.add(hemi, key, key.target, fill, rim, faceLight);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.2, 64), new THREE.ShadowMaterial({ opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
  }

  _buildModel() {
    if (this.options.model) {
      this.ready = loadStatueModel(this.options.model).then((m) => {
        this.statue = m.group;
        this.scene.add(m.group);
        this.rig = m;
        this.renderer.toneMappingExposure = 0.95;
        return this;
      });
      return;
    }
    this._buildProcedural();
    this.ready = Promise.resolve(this);
  }

  _buildProcedural() {
    const mats = {
      robe: paintMaterial(COLORS.robe, { vertexColors: true, side: THREE.DoubleSide }),
      robePlain: paintMaterial(0x93afc3),
      mantle: paintMaterial(COLORS.mantle, { vertexColors: true, side: THREE.FrontSide }),
      lining: paintMaterial(0xc9bb9c, { vertexColors: true, side: THREE.BackSide }),
      nostril: new THREE.MeshStandardMaterial({ color: 0x8a5a48, roughness: 0.8 }),
      mantleEdge: paintMaterial(0xe2d5b8),
      skin: paintMaterial(COLORS.skin, { extra: { roughness: 0.6 } }),
      face: paintMaterial(0xffffff, { vertexColors: true, extra: { roughness: 0.58 } }),
      hair: paintMaterial(COLORS.hair, { vertexColors: true, side: THREE.DoubleSide, extra: { roughness: 0.7 } }),
      lips: paintMaterial(COLORS.lips, { extra: { roughness: 0.5 } }),
      sash: paintMaterial(COLORS.sash, { extra: { roughness: 0.7 } }),
      dove: paintMaterial(COLORS.dove, { extra: { roughness: 0.75 } }),
      beak: paintMaterial(COLORS.beak),
      rock: paintMaterial(COLORS.rock, { vertexColors: true, extra: { roughness: 0.95 } }),
      eyeWhite: paintMaterial(0xf4efe6, { extra: { roughness: 0.35 } }),
      iris: new THREE.MeshStandardMaterial({ color: COLORS.iris, roughness: 0.3 }),
      pupil: new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.3 }),
      brow: paintMaterial(COLORS.brow),
      crease: paintMaterial(0xc99378),
      gold: new THREE.MeshStandardMaterial({ color: COLORS.gold, roughness: 0.35, metalness: 0.6 }),
      mouth: new THREE.MeshStandardMaterial({ color: COLORS.mouth, roughness: 0.6 }),
      teeth: paintMaterial(COLORS.teeth, { extra: { roughness: 0.4 } }),
    };
    this.mats = mats;

    const statue = new THREE.Group();
    statue.name = 'ExpectantMary';
    this.statue = statue;
    this.scene.add(statue);

    statue.add(buildBase(mats.rock));
    statue.add(buildRobe(mats.robe));
    statue.add(buildSash(mats.sash));
    statue.add(buildNeckline(mats.gold));
    statue.add(buildMantle(mats.mantle, mats.mantleEdge, mats.lining));

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.12, 24), mats.skin);
    neck.position.set(0, 1.405, 0.002);
    neck.rotation.x = 0.08;
    statue.add(neck);

    // head with a gentle tilt towards her right, as in the statue
    const h = buildHead(mats);
    this.face = h;
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 1.405, HEAD.z - 0.004);
    h.head.position.set(0, HEAD.y - 1.405, 0.004);
    this.headPivot.add(h.head);
    this.headRest = new THREE.Euler(0.06, 0.03, 0.06);
    this.headPivot.rotation.copy(this.headRest);
    statue.add(this.headPivot);

    // her right arm (viewer's left) raises the dove to the chest
    const rightArm = buildSleeve([
      new THREE.Vector3(-0.08, 1.245, -0.015),
      new THREE.Vector3(-0.158, 1.17, 0.012),
      new THREE.Vector3(-0.155, 1.08, 0.06),
      new THREE.Vector3(-0.115, 1.115, 0.115),
      new THREE.Vector3(-0.07, 1.145, 0.15),
    ], mats.robe, 0.056, mats.robePlain, 0.04);
    statue.add(rightArm.mesh);
    const rWrist = rightArm.curve.getPointAt(1);
    const rDir = rightArm.curve.getTangentAt(1);
    const rForearm = capsuleZ(0.0135, 0.04, mats.skin);
    orient(rForearm, rWrist.clone().addScaledVector(rDir, -0.03), rDir, new THREE.Vector3(0, 1, 0));
    statue.add(rForearm);
    const rHand = buildHand(mats.skin, { curl: 1.0, thumbSide: 1, thumbOpen: 0.9 });
    orient(rHand, rWrist.clone().addScaledVector(rDir, -0.004), new THREE.Vector3(0.85, 0.35, 0.2), new THREE.Vector3(-0.2, -1, 0.35));
    statue.add(rHand);

    const dove = buildDove(mats);
    dove.position.set(-0.03, 1.185, 0.17);
    dove.rotation.set(0.05, -0.5, 0.08);
    dove.scale.setScalar(1.05);
    statue.add(dove);
    this.dove = dove;

    // her left arm (viewer's right) rests the hand on the belly
    const leftArm = buildSleeve([
      new THREE.Vector3(0.08, 1.245, -0.015),
      new THREE.Vector3(0.17, 1.15, 0.0),
      new THREE.Vector3(0.19, 0.99, 0.03),
      new THREE.Vector3(0.165, 0.895, 0.1),
      new THREE.Vector3(0.13, 0.855, 0.15),
    ], mats.robe, 0.052, mats.robePlain, 0.022);
    statue.add(leftArm.mesh);
    const lWrist = leftArm.curve.getPointAt(1);
    const lDir = leftArm.curve.getTangentAt(1);
    const lForearm = capsuleZ(0.0135, 0.04, mats.skin);
    orient(lForearm, lWrist.clone().addScaledVector(lDir, -0.03), lDir, new THREE.Vector3(0, 1, 0));
    statue.add(lForearm);
    // lay the hand on the belly: wrist at the cuff, fingers towards the middle of the belly
    const lHandAt = lWrist.clone().addScaledVector(lDir, 0.004);
    const bellyMid = new THREE.Vector3();
    robePoint(0.12, 0.835, bellyMid, 0.012, false);
    const lHand = buildHand(mats.skin, { curl: 0.3, thumbSide: -1, spread: 0.05, thumbOpen: 0.45 });
    orient(lHand, lHandAt, bellyMid.clone().sub(lHandAt), new THREE.Vector3(0.55, 0.1, 1));
    statue.add(lHand);

    // bare feet peeking out from the hem
    for (const s of [-1, 1]) {
      const foot = buildFoot(mats.skin, s);
      foot.position.set(s * 0.058, 0.075, 0.148);
      foot.rotation.y = s * 0.18;
      statue.add(foot);
    }

    const rest = this.headRest;
    this.rig = {
      setMouth: (open) => this._applyMouth(open),
      setBlink: (closed) => { for (const e of this.face.eyes) e.scale.y = 1 - closed * 0.92; },
      setHead: (x, y, z) => this.headPivot.rotation.set(rest.x + x, rest.y + y, rest.z + z),
      update: (t) => { this.dove.position.y = 1.185 + 0.0015 * Math.sin(t * 1.3); },
    };
  }

  _applyMouth(open) {
    const f = this.face;
    // jaw: drop the skin of the chin region
    const pos = f.skin.geometry.attributes.position;
    const base = f.basePositions;
    const drop = 0.0078 * open;
    const MYn = f.MY / HEAD.b;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const yn = y / HEAD.b, xn = x / HEAD.a, zn = z / HEAD.c;
      if (yn > MYn + 0.05) { pos.setY(i, y); continue; }
      const w = smooth(MYn + 0.03, MYn - 0.12, yn) * smooth(-0.2, 0.4, zn) * (1 - smooth(0.3, 0.85, Math.abs(xn)));
      pos.setY(i, y - drop * w);
      pos.setZ(i, z - drop * 0.25 * w);
    }
    pos.needsUpdate = true;
    f.skin.geometry.computeVertexNormals();

    f.lowerLip.position.y = -0.0036 - drop * 0.95;
    f.lowerLip.position.z = 0.001 - drop * 0.2;
    const narrow = 1 - 0.12 * open;
    f.lowerLip.scale.set(narrow, 1, 1);
    f.upperLip.scale.set(1 - 0.06 * open, 1, 1);
    f.upperLip.position.y = 0.0028 + 0.0006 * open;
    f.interior.scale.set(narrow, 0.15 + 1.15 * open, 1);
    f.interior.position.y = -0.0012 - drop * 0.5;
    f.teethTop.scale.y = clamp(open * 3);
    f.teethTop.visible = open > 0.08;
  }

  _tick() {
    const dt = Math.min(0.05, this._clock.getDelta());
    this._time += dt;
    const t = this._time;

    // camera transitions between preset views
    if (this._viewTo && this._viewTo.t < 1) {
      this._viewTo.t = Math.min(1, this._viewTo.t + dt * 1.4);
      const k = smooth(0, 1, this._viewTo.t);
      this.camera.position.lerp(this._viewTo.pos, k * 0.25);
      this.controls.target.lerp(this._viewTo.target, k * 0.25);
    }
    this.controls.update();

    // mouth: follow the voice level, opening a little faster than it closes
    // (exponential smoothing, stable at any frame rate)
    const level = clamp(this._manualMouth ?? this.voice.update(dt));
    const speed = level > this._mouth ? 32 : 20;
    this._mouth += (level - this._mouth) * (1 - Math.exp(-dt * speed));
    if (this.rig && Math.abs(this._mouth - (this._lastMouth ?? -1)) > 0.002) {
      this.rig.setMouth(this._mouth);
      this._lastMouth = this._mouth;
    }

    // blinking
    this._blinkTimer -= dt;
    if (this._blinkTimer <= 0) { this._blink = 1; this._blinkTimer = 2.5 + Math.random() * 4; }
    if (this._blink > 0) this._blink = Math.max(0, this._blink - dt * 7);
    this.rig?.setBlink(Math.sin(this._blink * Math.PI));

    // living stillness: breathing sway, small nods while speaking
    const talking = this.voice.speaking ? 1 : 0;
    this._talk = mix(this._talk ?? 0, talking, dt * 3);
    this.rig?.setHead(
      0.012 * Math.sin(t * 0.7) + this._talk * (0.018 * Math.sin(t * 2.3) + 0.01 * Math.sin(t * 5.1)),
      0.02 * Math.sin(t * 0.4) + this._talk * 0.015 * Math.sin(t * 1.7),
      0.008 * Math.sin(t * 0.55),
    );
    this.rig?.update?.(t);

    this.renderer.render(this.scene, this.camera);
  }
}

export { MaryVoice };
