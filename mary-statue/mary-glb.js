// Loads the painted statue model (GLB) and rigs its face so it can speak.
//
// The mesh is a single piece with colours painted per vertex. On top of that:
//  - eyes, brows, lips and blush are drawn on a canvas and projected onto the face,
//  - the jaw is lowered in the vertex shader, and the stretched gap between the lips
//    is drawn as the open mouth (with a hint of teeth),
//  - the eyes blink by redrawing the canvas, and the head can nod a little.
//
// Positions below are in the model's own units (it stands from y = -1.0 to y = 0.96, facing +Z).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FACE = {
  origin: new THREE.Vector3(0.012, 0.785, 0.13), // middle of the face
  size: new THREE.Vector2(0.16, 0.2),           // area covered by the face paint
  eyes: { dy: 0.037, dx: 0.03, w: 0.0115, h: 0.0052 },
  brows: { dy: 0.058 },
  mouth: { x: 0.008, y: 0.741, halfWidth: 0.0175 },
  jawDrop: 0.0095,                               // how far the chin drops at full openness
  neckPivot: new THREE.Vector3(0.01, 0.64, 0.0),
};

const MODEL_HEIGHT = 1.6; // scene units, to match the camera presets

export async function loadStatueModel(url, { onProgress } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url, onProgress);
  const mesh = gltf.scene.getObjectByProperty('isMesh', true);
  if (!mesh) throw new Error('No mesh found in ' + url);
  const geo = mesh.geometry;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  geo.computeBoundingBox();
  const bb = geo.boundingBox;

  // face paint canvas
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  drawFace(canvas, 0);

  const uniforms = {
    uFaceMap: { value: tex },
    uFaceOrigin: { value: FACE.origin },
    uFaceSize: { value: FACE.size },
    uMouth: { value: new THREE.Vector3(FACE.mouth.x, FACE.mouth.y, FACE.mouth.halfWidth) },
    uJaw: { value: 0 },
    uHead: { value: new THREE.Vector3() },
    uPivot: { value: FACE.neckPivot },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: !!geo.attributes.color,
    color: geo.attributes.color ? 0xffffff : 0xd9d2c4,
    roughness: 0.72,
    metalness: 0,
    envMapIntensity: 0.55,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uMouth; uniform float uJaw; uniform vec3 uHead; uniform vec3 uPivot;
        varying vec3 vRest; varying vec3 vPos; varying vec3 vONormal;
        mat3 headRot() {
          vec3 c = cos(uHead), s = sin(uHead);
          mat3 rx = mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
          mat3 ry = mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y);
          mat3 rz = mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);
          return ry * rx * rz;
        }
        float headWeight(vec3 p) { return smoothstep(0.6, 0.72, p.y); }
        float jawWeight(vec3 p) {
          float below = smoothstep(uMouth.y + 0.0006, uMouth.y - 0.0028, p.y);
          float chin = smoothstep(0.684, 0.7, p.y);
          float side = 1.0 - smoothstep(0.026, 0.05, abs(p.x - uMouth.x));
          float front = smoothstep(0.075, 0.098, p.z);
          return below * chin * side * front;
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vONormal = objectNormal;
        objectNormal = mix(objectNormal, headRot() * objectNormal, headWeight(position));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = position;
        float wj = jawWeight(position);
        transformed.y -= uJaw * wj;
        transformed.z -= uJaw * 0.25 * wj;
        vPos = transformed;
        transformed = mix(transformed, uPivot + headRot() * (transformed - uPivot), headWeight(position));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uFaceMap; uniform vec3 uFaceOrigin; uniform vec2 uFaceSize;
        uniform vec3 uMouth; uniform float uJaw;
        varying vec3 vRest; varying vec3 vPos; varying vec3 vONormal;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // painted face (follows the skin, so the lower lip moves with the jaw)
          vec2 fuv = (vRest.xy - uFaceOrigin.xy) / uFaceSize + 0.5;
          if (all(greaterThan(fuv, vec2(0.0))) && all(lessThan(fuv, vec2(1.0))) && vRest.z > 0.075) {
            vec4 paint = texture2D(uFaceMap, fuv);
            float facing = smoothstep(0.1, 0.45, normalize(vONormal).z);
            diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb, paint.a * facing);
          }
          // open mouth: the skin stretched between the lips when the jaw drops
          float dx = (vPos.x - uMouth.x) / uMouth.z;
          float e = 1.0 - dx * dx;
          if (uJaw > 0.0002 && e > 0.0 && vRest.z > 0.09) {
            float depth = uJaw * (0.25 + 0.75 * sqrt(e));
            float gap = uMouth.y - vPos.y;
            if (gap > 0.0 && gap < depth) {
              float k = gap / depth;
              vec3 inside = mix(vec3(0.035, 0.008, 0.01), vec3(0.13, 0.03, 0.035), smoothstep(0.45, 1.0, k));
              // upper teeth just under the top lip
              float teeth = (1.0 - smoothstep(0.0012, 0.0022, gap)) * smoothstep(0.0025, 0.004, uJaw) * smoothstep(0.0, 0.25, e);
              diffuseColor.rgb = mix(inside, vec3(0.62, 0.58, 0.52), teeth);
            }
          }
        }`);
  };
  mesh.material = mat;
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // stand the model on y = 0 at the same height as the procedural statue
  const scale = MODEL_HEIGHT / (bb.max.y - bb.min.y);
  const group = new THREE.Group();
  group.name = 'ExpectantMaryModel';
  gltf.scene.position.set(0, -bb.min.y, 0);
  const holder = new THREE.Group();
  holder.scale.setScalar(scale);
  holder.add(gltf.scene);
  group.add(holder);

  let blinkDrawn = 0;
  return {
    group,
    /** the face's position in scene units (for camera framing) */
    faceY: (FACE.origin.y - bb.min.y) * scale,
    setMouth(open) {
      uniforms.uJaw.value = FACE.jawDrop * open;
    },
    setBlink(closed) {
      const state = closed > 0.5 ? 1 : 0;
      if (state !== blinkDrawn) { blinkDrawn = state; drawFace(canvas, state); tex.needsUpdate = true; }
    },
    setHead(x, y, z) {
      uniforms.uHead.value.set(x, y, z);
    },
  };
}

// ---------------------------------------------------------------- face art ---
// Draws eyes, brows, lips and blush in face coordinates (model units around FACE.origin).
function drawFace(canvas, eyesClosed) {
  const c = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const P = (dx, dy) => [(dx / FACE.size.x + 0.5) * W, (0.5 - dy / FACE.size.y) * H];
  const U = W / FACE.size.x; // pixels per model unit
  c.clearRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // blush
  for (const s of [-1, 1]) {
    const [x, y] = P(s * 0.036, -0.012);
    const g = c.createRadialGradient(x, y, 0, x, y, 0.024 * U);
    g.addColorStop(0, 'rgba(226,140,130,0.38)');
    g.addColorStop(1, 'rgba(226,140,130,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, 0.024 * U, 0, Math.PI * 2); c.fill();
  }

  // eyes
  const E = FACE.eyes;
  for (const s of [-1, 1]) {
    const [cx, cy] = P(s * E.dx, E.dy);
    const w = E.w * U, h = E.h * U;
    // soft lid shadow
    const g = c.createRadialGradient(cx, cy - h * 0.6, 0, cx, cy - h * 0.6, w * 1.6);
    g.addColorStop(0, 'rgba(150,95,75,0.32)');
    g.addColorStop(1, 'rgba(150,95,75,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(cx, cy - h * 0.6, w * 1.6, h * 2.4, 0, 0, Math.PI * 2); c.fill();

    if (eyesClosed) {
      c.strokeStyle = 'rgba(70,40,28,0.95)';
      c.lineWidth = 0.0013 * U;
      c.beginPath(); c.moveTo(cx - w, cy); c.quadraticCurveTo(cx, cy + h * 0.7, cx + w, cy); c.stroke();
      continue;
    }
    // almond white
    c.save();
    c.beginPath();
    c.moveTo(cx - w, cy);
    c.quadraticCurveTo(cx - w * 0.2, cy - h * 1.35, cx + w, cy - h * 0.1);
    c.quadraticCurveTo(cx + w * 0.1, cy + h * 1.0, cx - w, cy);
    c.closePath();
    c.fillStyle = '#f1ebe2';
    c.fill();
    c.clip();
    // iris and pupil, gaze gently down
    const ix = cx + s * -0.0008 * U, iy = cy + h * 0.12;
    c.fillStyle = '#6b4a2f';
    c.beginPath(); c.arc(ix, iy, h * 0.95, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a3020';
    c.beginPath(); c.arc(ix, iy, h * 0.95, 0, Math.PI * 2); c.lineWidth = h * 0.18; c.strokeStyle = '#3c271a'; c.stroke();
    c.fillStyle = '#1b120c';
    c.beginPath(); c.arc(ix, iy, h * 0.42, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.arc(ix - h * 0.3, iy - h * 0.35, h * 0.16, 0, Math.PI * 2); c.fill();
    c.restore();
    // upper lash line and crease
    c.strokeStyle = '#3e271b';
    c.lineWidth = 0.0012 * U;
    c.beginPath();
    c.moveTo(cx - w * 1.05, cy + h * 0.05);
    c.quadraticCurveTo(cx - w * 0.2, cy - h * 1.45, cx + w * 1.08, cy - h * 0.15);
    c.stroke();
    c.strokeStyle = 'rgba(150,95,72,0.6)';
    c.lineWidth = 0.0007 * U;
    c.beginPath();
    c.moveTo(cx - w * 0.85, cy - h * 0.9);
    c.quadraticCurveTo(cx - w * 0.1, cy - h * 2.3, cx + w * 0.95, cy - h * 1.0);
    c.stroke();
  }

  // eyebrows
  c.strokeStyle = 'rgba(92,60,40,0.9)';
  for (const s of [-1, 1]) {
    c.lineWidth = 0.0016 * U;
    const a = P(s * 0.012, FACE.brows.dy - 0.002), m = P(s * 0.03, FACE.brows.dy + 0.004), b = P(s * 0.047, FACE.brows.dy - 0.004);
    c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); c.stroke();
  }

  // lips (closed); the open mouth is drawn by the shader between them
  const M = FACE.mouth;
  const mx = M.x - FACE.origin.x, my = M.y - FACE.origin.y, hw = M.halfWidth;
  const [lx, ly] = P(mx - hw, my), [rx, ry] = P(mx + hw, my);
  const [tx, ty] = P(mx, my + 0.0045), [bx, by] = P(mx, my - 0.0058);
  const [px1, py1] = P(mx - 0.0045, my + 0.0055), [px2, py2] = P(mx + 0.0045, my + 0.0055);
  c.fillStyle = '#c4756d';
  c.beginPath(); // upper lip with a soft cupid's bow
  c.moveTo(lx, ly);
  c.quadraticCurveTo(px1 - 0.006 * U, py1, px1, py1);
  c.quadraticCurveTo(tx, ty + 0.001 * U, px2, py2);
  c.quadraticCurveTo(px2 + 0.006 * U, py2, rx, ry);
  c.quadraticCurveTo(tx, ly + 0.0008 * U, lx, ly);
  c.fill();
  c.fillStyle = '#cf827a';
  c.beginPath(); // fuller lower lip
  c.moveTo(lx + 0.001 * U, ly);
  c.quadraticCurveTo(tx, ly + 0.0008 * U, rx - 0.001 * U, ry);
  c.quadraticCurveTo(bx + 0.012 * U, by, bx, by);
  c.quadraticCurveTo(bx - 0.012 * U, by, lx + 0.001 * U, ly);
  c.fill();
  c.strokeStyle = 'rgba(110,45,42,0.85)'; // line between the lips
  c.lineWidth = 0.0007 * U;
  c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(tx, ly + 0.0011 * U, rx, ry); c.stroke();
}
