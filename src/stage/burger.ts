import * as THREE from 'three';
import { clamp, lerp, seg, smooth } from '../lib/motion';
import { fbm, noise, rng } from './noise';

/**
 * The Double, modelled part by part: y is up, the bun's radius is 1. Each layer
 * carries where it rests in the finished stack and how far it lifts when the
 * burger is taken apart.
 */
export type Layer = { node: THREE.Group; rest: number; apart: number; label: string };

const col = (hex: string) => new THREE.Color(hex);
const mixC = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, clamp(t));

/** Lathe a closed profile, then let `shape` push and paint every vertex. */
function turned(
  profile: [number, number][],
  segs: number,
  shape: (p: THREE.Vector3, k: number, t: number) => THREE.Color
) {
  const n = profile.length, pos: number[] = [], colr: number[] = [], uv: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= segs; j++) {
      const t = (j / segs) * Math.PI * 2;
      p.set(Math.cos(t) * profile[i][0], profile[i][1], Math.sin(t) * profile[i][0]);
      const c = shape(p, i / (n - 1), t);
      pos.push(p.x, p.y, p.z);
      colr.push(c.r, c.g, c.b);
      uv.push((j / segs) * 4, i / (n - 1));
    }
  const W = segs + 1;
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * W + j;
      idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The seam column exists twice; give both copies the same normal.
  const nn = g.attributes.normal;
  for (let i = 0; i < n; i++) nn.setXYZ(i * W + segs, nn.getX(i * W), nn.getY(i * W), nn.getZ(i * W));
  return g;
}

/** Points along a superellipse edge: bottom centre, round the rim, top centre. */
function puck(radius: number, y0: number, y1: number, round: number, rim = 22, flat = 12): [number, number][] {
  const pts: [number, number][] = [];
  const mid = (y0 + y1) / 2, h = (y1 - y0) / 2;
  for (let i = 0; i < flat; i++) pts.push([(radius - round) * (i / flat) + 0.0001, y0]);
  for (let i = 0; i <= rim; i++) {
    const a = -Math.PI / 2 + (i / rim) * Math.PI;
    pts.push([radius - round + Math.pow(Math.cos(a), 0.75) * round, mid + Math.sin(a) * h]);
  }
  for (let i = flat - 1; i >= 0; i--) pts.push([(radius - round) * (i / flat) + 0.0001, y1]);
  return pts;
}

function grainTexture(scale: number, contrast: number, seed: number) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const d = x.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const u = (i % S) / S, v = Math.floor(i / S) / S;
    // Wrap both axes on circles so the tile has no seam.
    const a = u * Math.PI * 2, b = v * Math.PI * 2;
    const n = fbm(Math.cos(a) * scale + seed, Math.sin(a) * scale + Math.cos(b) * scale, Math.sin(b) * scale, 4);
    const k = clamp(0.5 + n * contrast) * 255;
    d.data.set([k, k, k, 255], i * 4);
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function tomatoTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!, r = rng(5);
  x.translate(S / 2, S / 2);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, S / 2);
  g.addColorStop(0, '#e8705a'); g.addColorStop(0.3, '#e2452f'); g.addColorStop(0.86, '#d42a1b'); g.addColorStop(1, '#b5150f');
  x.fillStyle = g; x.fillRect(-S / 2, -S / 2, S, S);
  for (let k = 0; k < 6; k++) {
    x.save();
    x.rotate((k / 6) * Math.PI * 2 + 0.2 + r() * 0.16);
    const w = 0.36 + r() * 0.08;
    x.beginPath();
    x.moveTo(S * 0.11, 0);
    x.bezierCurveTo(S * 0.17, -S * w * 0.34, S * 0.34, -S * w * 0.52, S * 0.4, -S * w * 0.16);
    x.quadraticCurveTo(S * 0.425, 0, S * 0.4, S * w * 0.16);
    x.bezierCurveTo(S * 0.34, S * w * 0.52, S * 0.17, S * w * 0.34, S * 0.11, 0);
    const jg = x.createRadialGradient(S * 0.28, 0, 4, S * 0.28, 0, S * 0.18);
    jg.addColorStop(0, '#d9561f'); jg.addColorStop(1, '#a81408');
    x.fillStyle = jg; x.fill();
    x.lineWidth = 5; x.strokeStyle = 'rgba(255,150,120,.5)'; x.stroke();
    for (let s = 0; s < 13; s++) {
      const px = S * (0.18 + r() * 0.2), py = (r() - 0.5) * S * w * 0.5;
      x.save(); x.translate(px, py); x.rotate(Math.atan2(py, px) + (r() - 0.5));
      x.fillStyle = 'rgba(120,20,6,.35)'; x.beginPath(); x.ellipse(1, 2, 9, 5.4, 0, 0, 7); x.fill();
      x.fillStyle = '#f5cf86'; x.beginPath(); x.ellipse(0, 0, 7, 3.8, 0, 0, 7); x.fill();
      x.restore();
    }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Burger {
  root = new THREE.Group();
  layers: Layer[] = [];

  constructor() {
    const fine = grainTexture(9, 1.1, 3);
    const rough = grainTexture(16, 1.5, 9);

    const crust = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35, bumpMap: fine, bumpScale: 0.6 });
    const GOLD = col('#d98a35'), DEEP = col('#a85418'), PALE = col('#f0c884'), CRUMB = col('#f7dfae'), TOAST = col('#c98a45');

    /* heel */
    const heel = turned(puck(0.98, 0, 0.3, 0.17), 96, (p, k, t) => {
      const top = k > 0.62, r = Math.hypot(p.x, p.z);
      p.y += 0.012 * fbm(p.x * 3, p.z * 3, 4);
      if (top) return mixC(CRUMB, TOAST, seg(r, 0.62, 0.9) * 0.8 + 0.35 * fbm(p.x * 9, p.z * 9, 1));
      return mixC(PALE, GOLD, 1 - seg(p.y, 0.05, 0.28) + 0.2 * noise(t * 3, p.y * 9));
    });
    this.add('Toasted heel', 0, 0, new THREE.Mesh(heel, crust));

    /* lettuce: a sheet whose hem has more cloth than it has room for */
    const leaf = (seed: number, lift: number) => {
      const A = 210, R = 20, pos: number[] = [], c: number[] = [], idx: number[] = [];
      for (let i = 0; i <= R; i++)
        for (let j = 0; j <= A; j++) {
          const t = (j / A) * Math.PI * 2, q = i / R, ct = Math.cos(t), st = Math.sin(t);
          const hem = Math.pow(q, 3.4);
          const wob = noise(ct * 2 + seed, st * 2, 5);
          const R0 = 1.12 + 0.09 * wob;
          const ruf = Math.sin(t * 17 + wob * 5 + seed) * 0.6 + Math.sin(t * 31 + wob * 9) * 0.32 + noise(ct * 14, st * 14, q * 3 + seed) * 0.35;
          const r = q * R0 + hem * 0.05 * Math.cos(t * 17 + wob * 5 + seed);
          pos.push(ct * r, lift + hem * (0.085 * ruf - 0.05) + 0.012 * noise(ct * r * 7, st * r * 7, seed), st * r);
          const vein = Math.abs(noise(ct * 9 + seed, st * 9, q * 1.4));
          const k = mixC(mixC(col('#cfe08a'), col('#74ae2c'), seg(q, 0.55, 0.88)), col('#3f8a1c'), seg(q, 0.86, 1) * 0.8);
          k.lerp(col('#dcecA0'), (1 - seg(vein, 0, 0.1)) * 0.3);
          c.push(k.r, k.g, k.b);
          if (i < R && j < A) {
            const a = i * (A + 1) + j;
            idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1);
          }
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const green = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4, emissive: 0x2c5c08, emissiveIntensity: 0.3 });
    this.add('Lettuce', 0.32, 1, new THREE.Mesh(leaf(1, 0), green), new THREE.Mesh(leaf(7.3, 0.035).rotateY(0.7), green));

    /* patties */
    const meat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, bumpMap: rough, bumpScale: 2.4 });
    const patty = (seed: number) => {
      const g = turned(puck(1.02, 0, 0.25, 0.13, 20, 15), 140, (p, _k, t) => {
        const r = Math.hypot(p.x, p.z);
        const edge = seg(r, 0.55, 1);
        const lump = fbm(p.x * 4.2 + seed, p.y * 5, p.z * 4.2, 4);
        const crag = Math.abs(noise(p.x * 11 + seed, p.y * 12, p.z * 11));
        const grow = 1 + edge * (0.07 * lump + 0.05 * noise(Math.cos(t) * 2.2 + seed, Math.sin(t) * 2.2, 3) - 0.03 * crag);
        p.x *= grow; p.z *= grow;
        p.y += (p.y > 0.12 ? 1 : -1) * (0.035 * lump - 0.022 * crag) * (r < 0.02 ? 0 : 1);
        const base = mixC(col('#4a2413'), col('#8d5030'), 0.45 + lump * 1.5);
        return mixC(base, col('#1f0d07'), seg(0.32 - crag, 0.12, 0.34) * 0.75);
      });
      return new THREE.Mesh(g, meat);
    };
    this.add('Patty one', 0.36, 2, patty(2));

    /* cheese: a square slice draped over a round patty */
    const N = 36, half = 1.02, cp: number[] = [], ci: number[] = [];
    const drape = (x: number, z: number) => {
      const r = Math.hypot(x, z), over = Math.max(0, r - 0.98);
      const corner = Math.pow(Math.abs(x * z) / (half * half), 3);
      return -(over * 0.7 + over * over * 0.9) - corner * 0.05 + 0.008 * noise(x * 4, z * 4, 8);
    };
    for (const s of [1, 0])
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= N; j++) {
          // Pull the corners in a touch so the square looks melted rather than cut.
          const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1;
          const m = 1 - 0.1 * Math.pow(Math.abs(u * v), 4);
          const x = u * half * m, z = v * half * m;
          const lip = 1 - Math.pow(Math.max(Math.abs(u), Math.abs(v)), 14);
          const fold = 1 - 0.12 * seg(Math.hypot(x, z), 1.05, 1.42);
          cp.push(x * fold, drape(x, z) + (s ? 0.045 * Math.sqrt(Math.max(0, lip)) : 0), z * fold);
          if (i < N && j < N) {
            const o = s ? 0 : (N + 1) * (N + 1), a = o + i * (N + 1) + j, b = a + N + 1;
            if (s) ci.push(a, a + 1, b, a + 1, b + 1, b);
            else ci.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    cg.setIndex(ci);
    cg.computeVertexNormals();
    const cheese = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xffb01f, roughness: 0.28, emissive: 0xd06a00, emissiveIntensity: 0.16 }));
    cheese.rotation.y = 0.55;
    this.add('The one slice', 0.6, 3, cheese);

    this.add('Patty two', 0.64, 4, patty(9));

    /* tomato */
    const tomTop = new THREE.MeshPhysicalMaterial({ map: tomatoTexture(), emissive: 0x8a1408, emissiveIntensity: 0.25, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
    const tomSkin = new THREE.MeshPhysicalMaterial({ color: 0xc4180f, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
    const tomatoes = [[-0.36, 0.2, 0.55], [0.4, 0.14, 0.53], [0.02, -0.42, 0.56]].map(([x, z, r], i) => {
      const g = new THREE.CylinderGeometry(r, r * 0.985, 0.11, 56, 1);
      const m = new THREE.Mesh(g, [tomSkin, tomTop, tomTop]);
      m.position.set(x, 0.05 + i * 0.022, z);
      m.rotation.set((i - 1) * 0.045, i * 1.3, 0.03 * (i - 1));
      return m;
    });
    this.add('Tomato', 0.88, 5, ...tomatoes);

    /* red onion */
    const onionMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, emissive: 0x5a2a4a, emissiveIntensity: 0.12 });
    const ring = (R: number) => {
      const g = new THREE.TorusGeometry(R, 0.05, 12, 72);
      g.rotateX(Math.PI / 2);
      const p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), t = Math.atan2(z, x);
        const k = mixC(col('#f6e6f0'), col('#8d2466'), smooth(seg(r, R - 0.012, R + 0.046)));
        c.set([k.r, k.g, k.b], i * 3);
        const wob = 1 + 0.045 * Math.sin(t * 2 + R * 9) + 0.02 * Math.sin(t * 5);
        p.setXYZ(i, x * wob, p.getY(i) * 0.9 + 0.02 * Math.sin(t * 3 + R * 20), z * wob);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.computeVertexNormals();
      return new THREE.Mesh(g, onionMat);
    };
    const rings = [[0.62, -0.2, 0.08], [0.46, -0.22, 0.1], [0.3, -0.2, 0.06], [0.55, 0.32, -0.12], [0.38, 0.33, -0.1]].map(([R, x, z], i) => {
      const m = ring(R);
      m.position.set(x, 0.05 + (i > 2 ? 0.07 : 0), z);
      m.rotation.z = i > 2 ? -0.05 : 0.04;
      return m;
    });
    this.add('Red onion', 1.0, 6, ...rings);

    /* crown */
    const prof: [number, number][] = [];
    for (let i = 0; i < 14; i++) prof.push([0.9 * (i / 14) + 0.0001, 0.0]);
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * (Math.PI / 2);
      prof.push([0.9 + Math.cos(a) * 0.13, 0.12 + Math.sin(a) * 0.12]);
    }
    for (let i = 1; i <= 44; i++) {
      const a = (i / 44) * (Math.PI / 2);
      prof.push([1.03 * Math.pow(Math.cos(a), 0.82) + 0.0001, 0.12 + 0.6 * Math.pow(Math.sin(a), 0.92)]);
    }
    const crown = turned(prof, 96, (p, k, t) => {
      const r = Math.hypot(p.x, p.z);
      if (k < 0.2) return mixC(CRUMB, TOAST, seg(r, 0.6, 0.88) * 0.9 + 0.35 * fbm(p.x * 9, p.z * 9, 2));
      const s = 1 + 0.018 * fbm(p.x * 2, p.y * 2, p.z * 2);
      p.x *= s; p.z *= s; p.y *= 1 + 0.02 * fbm(p.x * 2.4 + 5, p.z * 2.4);
      const up = seg(p.y, 0.05, 0.62);
      const c = mixC(PALE, GOLD, smooth(seg(up, 0, 0.32)) + 0.12 * noise(t * 4, p.y * 6));
      return mixC(c, DEEP, smooth(seg(up, 0.3, 1)) * 0.72 + 0.22 * fbm(p.x * 3, p.y * 3, p.z * 3));
    });
    const crownMesh = new THREE.Mesh(crown, crust);

    const seedGeo = new THREE.SphereGeometry(1, 7, 5);
    seedGeo.scale(0.021, 0.011, 0.034);
    const sp = seedGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setX(i, sp.getX(i) * lerp(1.25, 0.5, seg(sp.getZ(i), -0.034, 0.034)));
    seedGeo.computeVertexNormals();
    const seeds = new THREE.InstancedMesh(seedGeo, new THREE.MeshStandardMaterial({ roughness: 0.4 }), 210);
    const r = rng(77), P = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), Nn = new THREE.Vector3(), one = new THREE.Vector3();
    const cpos = crown.attributes.position, cnor = crown.attributes.normal, M = new THREE.Matrix4();
    // Seeds sit on the dome's own surface points, thinning out towards the sides.
    for (let i = 0; i < 210; i++) {
      const row = prof.length - 2 - Math.floor(Math.pow(r(), 0.85) * 33);
      const spread = Math.min(1, prof[row][0] * 1.1);
      if (r() > spread) { i--; continue; }
      const v = row * 97 + Math.floor(r() * 96);
      P.fromBufferAttribute(cpos, v);
      Nn.fromBufferAttribute(cnor, v);
      Q.setFromUnitVectors(UP, Nn).multiply(T.setFromAxisAngle(UP, r() * 6.28));
      seeds.setMatrixAt(i, M.compose(P.addScaledVector(Nn, 0.004), Q, one.setScalar(0.82 + r() * 0.4)));
      seeds.setColorAt(i, mixC(col('#fff0cc'), col('#e9bf7c'), r()));
    }
    this.add('Sesame crown', 1.1, 7, crownMesh, seeds);
  }

  private add(label: string, rest: number, apart: number, ...meshes: THREE.Object3D[]) {
    const node = new THREE.Group();
    for (const m of meshes) {
      m.traverse((o) => {
        o.castShadow = o.receiveShadow = true;
      });
      node.add(m);
    }
    node.position.y = rest;
    this.root.add(node);
    this.layers.push({ node, rest, apart, label });
  }

  /** Middle of the finished stack, so callers can centre it. */
  static MID = 0.9;

  /** `lift(i)` is extra height for layer i, `squash` flattens the closed burger. */
  pose(lift: (i: number) => number, squash = 0) {
    const sy = 1 - squash, sx = 1 + squash * 0.42;
    this.layers.forEach((l, i) => {
      l.node.position.y = l.rest * sy + lift(i);
      l.node.scale.set(sx, sy, sx);
    });
  }
}
