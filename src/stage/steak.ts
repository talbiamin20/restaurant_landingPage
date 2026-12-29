import * as THREE from 'three';
import { gridNormals, loadGrid, loadTexture } from './assets';
import { rng } from './noise';

/**
 * The ribeye: a solid cut with grill marks pressed into it, half-melted herb
 * butter and a sprig of rosemary. Shape and surfaces come from scripts/food/steak.py.
 * z is up and half its width is 1, until the last group stands it up for the camera.
 */
const A = 384, ROWS = 72, LOOP = 30, TOP = 0.32;
const SPAN_X = 1.08, SPAN_Y = 0.81;
/** The baked grids hold -1.2..1.2. */
const GRID = 1.2;
/** Lying flat, tipped this far towards you. */
const LEAN = 0.66;

const mesh = (pos: ArrayLike<number>, uv: number[] | null, idx: number[], nor?: Float32Array) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
};

/** A wrapped grid of rows x A points; the first column is repeated so the texture can close. */
function wrapped(p: Float32Array, rows: number, uvAt: (i: number, j: number, k: number) => [number, number]) {
  const n = gridNormals(p, rows, A), W = A + 1;
  const pos = new Float32Array(rows * W * 3), nor = new Float32Array(rows * W * 3), uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j <= A; j++) {
      const k = (i * A + (j % A)) * 3, o = (i * W + j) * 3;
      for (let c = 0; c < 3; c++) { pos[o + c] = p[k + c]; nor[o + c] = n[k + c]; }
      uv.push(...uvAt(i, j, k));
      if (i < rows - 1 && j < A) {
        const v = i * W + j, w = v + W;
        idx.push(v, w, v + 1, v + 1, w, w + 1);
      }
    }
  return mesh(pos, uv, idx, nor);
}

function butterPat(map: THREE.Texture) {
  const R = 0.225, H = 0.125, N = 72, r = rng(4);
  const wob = [r() * 6, r() * 6, r() * 6];
  // Sharp enough to have been sliced, soft enough to be going.
  const prof: [number, number][] = [[0, H], [0.5, H], [0.82, H - 0.001], [0.93, H - 0.007], [0.985, H - 0.022], [1, H - 0.045], [1.005, 0.06], [1.03, 0.03], [1.1, 0.008], [1.24, -0.006], [1.34, -0.02]];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  prof.forEach(([q, z], i) => {
    for (let j = 0; j <= N; j++) {
      const t = (j / N) * Math.PI * 2;
      const melt = Math.max(0, q - 1) * (1.2 + 1.1 * Math.sin(t * 3 + wob[0]) + 0.7 * Math.sin(t * 5 + wob[1]));
      const rr = R * (Math.min(q, 1.005) + melt) * (1 + 0.018 * Math.sin(t * 2 + wob[2]) + 0.008 * Math.sin(t * 7));
      const x = Math.cos(t) * rr, y = Math.sin(t) * rr;
      pos.push(x, y, z + 0.004 * Math.sin(x * 19) * Math.cos(y * 17) * (q < 0.95 ? 1 : 0));
      // Round the side the pattern carries on down instead of stretching.
      const e = q * R + (H - z) * 0.9;
      uv.push(0.5 + (Math.cos(t) * e) / 0.84, 0.5 + (Math.sin(t) * e) / 0.84);
      if (i < prof.length - 1 && j < N) {
        const v = i * (N + 1) + j, w = v + N + 1;
        idx.push(v, w, v + 1, v + 1, w, w + 1);
      }
    }
  });
  const m = new THREE.Mesh(mesh(pos, uv, idx), new THREE.MeshPhysicalMaterial({
    map, bumpMap: map, bumpScale: 0.8, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.2, emissiveMap: map, emissive: 0xffe9a0, emissiveIntensity: 0.1,
  }));
  m.position.set(0.06, 0.1, TOP + 0.012);
  m.rotation.set(0.04, 0.05, 0.4);
  return m;
}

function rosemary() {
  const r = rng(12);
  const stem = new THREE.CatmullRomCurve3([
    [-0.62, -0.05, TOP + 0.045], [-0.38, 0.1, TOP + 0.06], [-0.12, 0.27, TOP + 0.09], [0.14, 0.4, TOP + 0.15], [0.36, 0.46, TOP + 0.24],
  ].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new THREE.Color(), up = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3(), tan = new THREE.Vector3();
  const WOOD = new THREE.Color('#8a7446'), YOUNG = new THREE.Color('#7f9a4c');

  /* the stem */
  const SN = 40, SR = 8;
  for (let i = 0; i <= SN; i++) {
    const t = i / SN;
    stem.getPointAt(t, P); stem.getTangentAt(t, tan);
    side.crossVectors(up, tan).normalize(); lift.crossVectors(tan, side);
    const rad = 0.0125 * (1 - 0.6 * t) * (1 + 0.12 * Math.sin(i * 2.1));
    for (let j = 0; j < SR; j++) {
      const a = (j / SR) * Math.PI * 2;
      pos.push(P.x + (side.x * Math.cos(a) + lift.x * Math.sin(a)) * rad, P.y + (side.y * Math.cos(a) + lift.y * Math.sin(a)) * rad, P.z + (side.z * Math.cos(a) + lift.z * Math.sin(a)) * rad);
      c.copy(WOOD).lerp(YOUNG, t).multiplyScalar(0.85 + r() * 0.3);
      col.push(c.r, c.g, c.b);
      if (i < SN) {
        const v = i * SR + j, w = i * SR + ((j + 1) % SR);
        idx.push(v, w, v + SR, w, w + SR, v + SR);
      }
    }
  }
  /* the needles: narrow blades with rolled edges and a pale groove, in whorls */
  const LEAF = new THREE.Color('#3f6424'), LIGHT = new THREE.Color('#86a552'), dir = new THREE.Vector3(), wide = new THREE.Vector3(), face = new THREE.Vector3();
  const COUNT = 128, NN = 9, ACROSS = [-1, -0.62, 0, 0.62, 1];
  for (let k = 0; k < COUNT; k++) {
    const t = 0.12 + 0.88 * Math.pow(k / (COUNT - 1), 0.95);
    stem.getPointAt(Math.min(1, t), P); stem.getTangentAt(Math.min(1, t), tan);
    side.crossVectors(up, tan).normalize(); lift.crossVectors(tan, side);
    const a = k * 2.4 + r() * 0.5, open = 0.62 + r() * 0.45 - 0.35 * t;
    const len = (0.13 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) + r() * 0.05) * (t > 0.95 ? 0.75 : 1);
    const out = new THREE.Vector3().addScaledVector(side, Math.cos(a)).addScaledVector(lift, Math.sin(a) * 0.8 + 0.18).normalize();
    dir.copy(tan).multiplyScalar(Math.cos(open)).addScaledVector(out, Math.sin(open)).normalize();
    wide.crossVectors(dir, tan).normalize(); face.crossVectors(wide, dir).normalize();
    const w0 = 0.0105 + r() * 0.004, bend = (r() - 0.25) * 0.16, tone = 0.8 + r() * 0.45, mix = r() * 0.35, o = pos.length / 3;
    for (let i = 0; i <= NN; i++) {
      const s = i / NN, w = w0 * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.1 + 0.89 * s)), 0.5);
      for (const u of ACROSS) {
        const roll = (-0.5 * u * u + (u === 0 ? -0.16 : 0)) * w;
        const b = bend * s * s * len * 2;
        const z = P.z + dir.z * len * s + wide.z * u * w + face.z * (roll + b);
        // Nothing sinks into the meat.
        pos.push(P.x + dir.x * len * s + wide.x * u * w + face.x * (roll + b), P.y + dir.y * len * s + wide.y * u * w + face.y * (roll + b), Math.max(TOP + 0.03, z));
        c.copy(LEAF).lerp(LIGHT, mix + (u === 0 ? 0.35 : 0) + 0.2 * s).multiplyScalar(tone * (0.65 + 0.35 * Math.min(1, s * 3)));
        col.push(c.r, c.g, c.b);
      }
      if (i < NN) for (let j = 0; j < 4; j++) {
        const v = o + i * 5 + j;
        idx.push(v, v + 1, v + 5, v + 1, v + 6, v + 5);
      }
    }
  }
  const g = mesh(pos, null, idx);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
}

/** Flaky salt and cracked pepper, dropped where a hand would drop them. */
function seasoning(height: (x: number, y: number) => number) {
  const r = rng(77), out: THREE.InstancedMesh[] = [];
  const o = new THREE.Object3D();
  const kinds: [number, THREE.BufferGeometry, THREE.Material][] = [
    [70, new THREE.BoxGeometry(1, 0.8, 0.35), new THREE.MeshPhysicalMaterial({ color: 0xfff8ee, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.85 })],
    [150, new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.8, flatShading: true })],
  ];
  for (const [n, geo, mat] of kinds) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) {
      const t = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.74, x = Math.cos(t) * q * 1.12, y = Math.sin(t) * q * 0.86;
      o.position.set(x, y, height(x, y) + 0.004);
      o.rotation.set(r() * 0.8, r() * 0.8, r() * 6);
      o.scale.setScalar(0.007 + r() ** 2 * 0.013);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    out.push(m);
  }
  return out;
}

export async function loadSteak() {
  const [top, topN, orm, side, sideN, butter, topGrid, sideGrid] = await Promise.all([
    loadTexture('/3d/steak-top.webp'), loadTexture('/3d/steak-n.webp', 'data'), loadTexture('/3d/steak-orm.webp', 'data'),
    loadTexture('/3d/steak-side.webp', 'colour', true), loadTexture('/3d/steak-side-n.webp', 'data', true), loadTexture('/3d/butter.webp'),
    loadGrid('/3d/steak-top.bin'), loadGrid('/3d/steak-side.bin'),
  ]);
  return { top, topN, orm, side, sideN, butter, topGrid: topGrid.map((v) => v * GRID), sideGrid: sideGrid.map((v) => v * GRID) };
}

export class Steak {
  root = new THREE.Group();
  /** Turns the steak on its own axis, as if on a plate. */
  turn = new THREE.Group();

  constructor(a: Awaited<ReturnType<typeof loadSteak>>) {
    const T = a.topGrid, S = a.sideGrid;
    const top = new THREE.MeshPhysicalMaterial({
      map: a.top, normalMap: a.topN, normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: a.orm, aoMap: a.orm, roughness: 1,
      // Rendered fat and butter over the sear.
      clearcoat: 0.6, clearcoatRoughness: 0.26, clearcoatNormalMap: a.topN, clearcoatNormalScale: new THREE.Vector2(1, 1), shadowSide: THREE.DoubleSide,
    });
    const side = new THREE.MeshPhysicalMaterial({
      map: a.side, normalMap: a.sideN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.3, shadowSide: THREE.DoubleSide,
    });
    const body = [
      new THREE.Mesh(wrapped(T, ROWS + 1, (_i, _j, k) => [0.5 + T[k] / (2 * SPAN_X), 0.5 + T[k + 1] / (2 * SPAN_Y)]), top),
      new THREE.Mesh(wrapped(S, LOOP, (i, j) => [j / A, 1 - i / (LOOP - 1)]), side),
    ];
    const under = new THREE.Shape(Array.from({ length: A / 4 }, (_, j) => {
      const k = ((LOOP - 1) * A + j * 4) * 3;
      return new THREE.Vector2(S[k], S[k + 1]);
    }));
    const base = new THREE.Mesh(new THREE.ShapeGeometry(under), new THREE.MeshStandardMaterial({ color: 0x3a1f14, roughness: 0.6, side: THREE.DoubleSide }));
    base.position.z = 0.002;

    const height = (x: number, y: number) => {
      const j0 = Math.round((Math.atan2(y, x) / (Math.PI * 2)) * A);
      let best = 9, z = TOP;
      for (let i = 0; i <= ROWS; i++) {
        const k = (i * A + ((j0 + A) % A)) * 3, e = (T[k] - x) ** 2 + (T[k + 1] - y) ** 2;
        if (e < best) { best = e; z = T[k + 2]; }
      }
      return z;
    };
    const dressing = [butterPat(a.butter), rosemary()];
    [...body, ...dressing].forEach((m) => (m.castShadow = m.receiveShadow = true));
    this.turn.add(...body, base, ...dressing, ...seasoning(height));
    this.turn.position.z = -TOP / 2;
    const stand = new THREE.Group();
    stand.rotation.x = -Math.PI / 2 + LEAN;
    stand.add(this.turn);
    this.root.add(stand);
  }
}
