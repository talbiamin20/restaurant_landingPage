import * as THREE from 'three';
import DATA from './pizza-data.json';
import { clamp, seg, smooth } from '../lib/motion';
import { gridNormals, loadGrid, loadTexture } from './assets';
import { rng } from './noise';

/**
 * The pizza lies in the XY plane facing +z with radius ~1, cut into eight
 * wedges. scripts/food/pizza.py bakes its shape and its surfaces: a flat map for
 * everything inside the rim, an unwrapped one for the crust, and basil that is
 * its own geometry, so each leaf stays with the slice it landed on.
 */
export const SLICES = 8;
const ARC = (Math.PI * 2) / SLICES;
/** Mesh columns round the whole pizza, rows of topping, points round the rim's section. */
const { A, rows: ROWS, crust: LOOP, span: SPAN, leaves: LEAVES } = DATA;
const PER = A / SLICES;
const BASE = 0.05;
/** Strips through the thickness of a cut. */
const THICK = 5;

export async function loadPizza() {
  const [top, topN, orm, crust, crustN, crustR, cut, cutN, basil, topGrid, crustGrid] = await Promise.all([
    loadTexture('/3d/pizza-top.webp'), loadTexture('/3d/pizza-n.webp', 'data'), loadTexture('/3d/pizza-orm.webp', 'data'),
    loadTexture('/3d/crust.webp', 'colour', true), loadTexture('/3d/crust-n.webp', 'data', true), loadTexture('/3d/crust-r.webp', 'data', true),
    loadTexture('/3d/pizza-cut.webp'), loadTexture('/3d/pizza-cut-n.webp', 'data'), loadTexture('/3d/basil.webp'),
    loadGrid('/3d/pizza-top.bin'), loadGrid('/3d/pizza-crust.bin'),
  ]);
  return { top, topN, orm, crust, crustN, crustR, cut, cutN, basil, topGrid, crustGrid };
}
type Assets = Awaited<ReturnType<typeof loadPizza>>;

const buffer = (pos: number[], uv: number[], idx: number[], nor?: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
};

export class Pizza {
  root = new THREE.Group();
  /** Spin lives on its own node so tilt and rotation never fight. */
  spin = new THREE.Group();
  wedges: THREE.Group[] = [];
  private strands: { gap: number; r: number; w: number; snap: number; lift: number; lean: number }[] = [];
  private strandGeo = new THREE.BufferGeometry();
  private strandMesh: THREE.Mesh;

  constructor(a: Assets) {
    // The roughness map already knows oil from meat, so no clearcoat: this fills half the screen.
    const top = new THREE.MeshStandardMaterial({
      map: a.top, normalMap: a.topN, normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: a.orm, aoMap: a.orm, roughness: 0.9,
      envMapIntensity: 1.1, shadowSide: THREE.DoubleSide,
    });
    const crust = new THREE.MeshStandardMaterial({
      map: a.crust, normalMap: a.crustN, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: a.crustR, roughness: 1, shadowSide: THREE.DoubleSide,
    });
    const cut = new THREE.MeshStandardMaterial({ map: a.cut, normalMap: a.cutN, roughness: 0.72, side: THREE.DoubleSide });
    const under = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.9, side: THREE.DoubleSide });

    const T = a.topGrid, TN = gridNormals(T, ROWS + 1, A);
    const C = a.crustGrid, CN = gridNormals(C, LOOP, A);
    // The widest point of the rim's section, where its upper side becomes its lower side.
    const widest = Array.from({ length: A }, (_, j) => {
      let best = 0, r = 0;
      for (let i = 0; i < LOOP; i++) {
        const k = (i * A + j) * 3, q = Math.hypot(C[k], C[k + 1]);
        if (q > r) { r = q; best = i; }
      }
      return best;
    });

    for (let s = 0; s < SLICES; s++) {
      const wedge = new THREE.Group();
      const from = s * PER - PER / 2;
      const col = (j: number) => (from + j + A) % A;

      const patch = (grid: Float32Array, normals: Float32Array, n: number, uvAt: (i: number, j: number, k: number) => [number, number]) => {
        const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
        for (let i = 0; i < n; i++)
          for (let j = 0; j <= PER; j++) {
            const k = (i * A + col(j)) * 3;
            pos.push(grid[k], grid[k + 1], grid[k + 2]);
            nor.push(normals[k], normals[k + 1], normals[k + 2]);
            uv.push(...uvAt(i, j, k));
            if (i < n - 1 && j < PER) {
              const v = i * (PER + 1) + j, w = v + PER + 1;
              idx.push(v, w, v + 1, v + 1, w, w + 1);
            }
          }
        return buffer(pos, uv, idx, nor);
      };
      const topMesh = new THREE.Mesh(patch(T, TN, ROWS + 1, (_i, _j, k) => [0.5 + T[k] / (2 * SPAN), 0.5 + T[k + 1] / (2 * SPAN)]), top);
      const rim = new THREE.Mesh(patch(C, CN, LOOP, (i, j) => [(from + j) / A, 1 - i / (LOOP - 1)]), crust);
      topMesh.castShadow = topMesh.receiveShadow = rim.castShadow = rim.receiveShadow = true;
      wedge.add(topMesh, rim);

      /* the two faces the knife left */
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (const j of [0, PER]) {
        const c = col(j), o = pos.length / 3, w = widest[c];
        const upper: THREE.Vector3[] = [], lower: THREE.Vector3[] = [];
        const inner = Math.hypot(C[(2 * A + c) * 3], C[(2 * A + c) * 3 + 1]);
        for (let i = 0; i <= ROWS; i += 2) {
          const v = new THREE.Vector3().fromArray(T, (i * A + c) * 3);
          if (Math.hypot(v.x, v.y) < inner - 0.004) upper.push(v);
        }
        for (let i = 2; i <= w; i++) upper.push(new THREE.Vector3().fromArray(C, (i * A + c) * 3));
        for (const u of upper) {
          // Straight down to the board, or to the rim's own underside once we are past it.
          const r = Math.hypot(u.x, u.y);
          let z = 0;
          for (let i = w; i < LOOP - 1; i++) {
            const k = (i * A + c) * 3, m = k + A * 3;
            const r0 = Math.hypot(C[k], C[k + 1]), r1 = Math.hypot(C[m], C[m + 1]);
            if (r <= r0 && r >= r1) z = THREE.MathUtils.lerp(C[k + 2], C[m + 2], (r0 - r) / Math.max(1e-5, r0 - r1));
          }
          lower.push(new THREE.Vector3(u.x, u.y, Math.min(z, u.z)));
        }
        const p = new THREE.Vector3();
        upper.forEach((u, i) => {
          for (let t = 0; t <= THICK; t++) {
            p.lerpVectors(lower[i], u, t / THICK);
            pos.push(p.x, p.y, p.z);
            uv.push(Math.hypot(p.x, p.y) / 0.94, t / THICK);
            if (i && t) {
              const q = o + i * (THICK + 1) + t;
              if (j) idx.push(q, q - 1, q - THICK - 1, q - 1, q - THICK - 2, q - THICK - 1);
              else idx.push(q, q - THICK - 1, q - 1, q - 1, q - THICK - 1, q - THICK - 2);
            }
          }
        });
      }
      const faces = new THREE.Mesh(buffer(pos, uv, idx), cut);
      faces.receiveShadow = true;
      wedge.add(faces, new THREE.Mesh(new THREE.CircleGeometry(0.78, 12, s * ARC - ARC / 2, ARC), under));
      this.wedges.push(wedge);
      this.spin.add(wedge);
    }
    this.addBasil(a.basil, T);
    this.strandMesh = this.addStrands();
    this.root.add(this.spin);
  }

  /** How high the toppings stand around a point: the tallest thing within a crumb of it. */
  private surface(T: Float32Array, x: number, y: number) {
    let best = 9, z = BASE, peak = 0;
    const j0 = Math.round((Math.atan2(y, x) / (Math.PI * 2)) * A);
    for (let i = 0; i <= ROWS; i++)
      for (let d = -5; d <= 5; d++) {
        const k = (i * A + ((j0 + d + A) % A)) * 3, e = (T[k] - x) ** 2 + (T[k + 1] - y) ** 2;
        if (e < best) { best = e; z = T[k + 2]; }
        if (e < 0.0003) peak = Math.max(peak, T[k + 2]);
      }
    return Math.max(z, peak);
  }

  private addBasil(map: THREE.Texture, T: Float32Array) {
    // Thin enough for the light to come through, waxy enough to shine.
    const mat = new THREE.MeshPhysicalMaterial({
      map, bumpMap: map, bumpScale: 2.2, roughness: 0.5, side: THREE.DoubleSide, clearcoat: 0.35, clearcoatRoughness: 0.35,
      emissiveMap: map, emissive: 0x9fd048, emissiveIntensity: 0.12, envMapIntensity: 0.8,
    });
    const ACROSS = 10;
    LEAVES.forEach((f, n) => {
      const r = rng(90 + n);
      const [ax, ay] = f.a, dx = f.b[0] - ax, dy = f.b[1] - ay, L = Math.hypot(dx, dy);
      const nx = -dy / L, ny = dx / L, N = f.l.length - 1;
      const centre = n > 5;
      const lift = centre ? 0.032 + (n === 8 ? 0.012 : 0) + r() * 0.006 : 0.012, curl = 0.02 + r() * 0.03, tw = (r() - 0.5) * 0.04;
      const W = ACROSS + 1, xs: number[] = [], ys: number[] = [], floor: number[] = [];
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= ACROSS; j++) {
          const t = i / N, s = 1 - (2 * j) / ACROSS, e = (s > 0 ? f.l[i] : f.r[i]) * s;
          xs.push(ax + dx * t + nx * e);
          ys.push(ay + dy * t + ny * e);
          floor.push(this.surface(T, xs[xs.length - 1], ys[ys.length - 1]));
        }
      // It drapes: follow what lies beneath, smoothed the way a stiff leaf would be, and never cut through it.
      const rest = floor.reduce((q, z) => q + z, 0) / floor.length;
      let sheet = floor.map((z) => Math.max(z, rest));
      for (let k = 0; k < 6; k++)
        sheet = sheet.map((z, v) => {
          const i = Math.floor(v / W), j = v % W;
          const at = (p: number, q: number) => sheet[clamp(p, 0, N) * W + clamp(q, 0, ACROSS)];
          return Math.max(floor[v], z * 0.4 + 0.15 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)));
        });
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= ACROSS; j++) {
          const t = i / N, s = 1 - (2 * j) / ACROSS, v = i * W + j;
          // Halves fold up from the midrib, the blade blisters between veins, the tip curls.
          const belly = Math.sin(Math.PI * t);
          const z = sheet[v] + lift + 0.024 * Math.abs(s) ** 1.3 * belly - 0.02 * Math.abs(s) ** 3 * belly
            + 0.0035 * Math.sin(t * 24 + Math.abs(s) * 5) * Math.abs(s) * belly + curl * (t - 0.5) ** 2 * 1.4 + tw * s * t;
          pos.push(xs[v], ys[v], Math.max(z, floor[v] + 0.009));
          uv.push(((n % 5) + 0.012 + 0.976 * t) / 5, 1 - (Math.floor(n / 5) + 0.015 + (0.97 * j) / ACROSS) / 2);
          if (i < N && j < ACROSS) idx.push(v, v + 1, v + W, v + 1, v + W + 1, v + W);
        }
      const m = new THREE.Mesh(buffer(pos, uv, idx), mat);
      m.castShadow = m.receiveShadow = true;
      this.wedges[f.wedge].add(m);
    });
  }

  /** Cheese, bridging each cut. */
  private addStrands() {
    const r = rng(21);
    for (let gap = 0; gap < SLICES; gap++)
      for (let k = 0; k < PULLS; k++) {
        // They come in clumps, a few ropes among many threads.
        const rope = k % 4 === 0;
        this.strands.push({
          gap, r: 0.17 + ((Math.floor(k / 4) + r() * 0.8) / (PULLS / 4)) * 0.5, w: rope ? 0.016 + r() * 0.012 : 0.004 + r() * 0.007,
          snap: (rope ? 0.34 : 0.16) + r() * 0.3, lift: r() * 0.05, lean: (r() - 0.5) * 0.05,
        });
      }
    const V = this.strands.length * (SN + 1) * SR;
    for (const name of ['position', 'normal'])
      this.strandGeo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const si: number[] = [];
    this.strands.forEach((_, s) => {
      const o = s * (SN + 1) * SR;
      for (let i = 0; i < SN; i++)
        for (let j = 0; j < SR; j++) {
          const a = o + i * SR + j, b = o + i * SR + ((j + 1) % SR);
          si.push(a, b, a + SR, b, b + SR, a + SR);
        }
    });
    this.strandGeo.setIndex(si);
    const mesh = new THREE.Mesh(
      this.strandGeo,
      new THREE.MeshStandardMaterial({ color: 0xffedc4, roughness: 0.28, side: THREE.DoubleSide, emissive: 0xffc878, emissiveIntensity: 0.2 })
    );
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.spin.add(mesh);
    return mesh;
  }

  /** Pull the wedges apart. `amount(i)` is how far wedge i has travelled out, in radii. */
  open(amount: (i: number) => number) {
    this.wedges.forEach((w, i) => {
      const e = amount(i);
      w.position.set(Math.cos(i * ARC) * e, Math.sin(i * ARC) * e, 0);
      w.rotation.set(0, 0, 0);
      w.scale.setScalar(1);
    });
  }

  /** Re-hang the cheese between wherever the wedges are now. */
  updateStrands(active: boolean) {
    this.strandMesh.visible = active;
    if (!active) return;
    const pos = this.strandGeo.attributes.position as THREE.BufferAttribute;
    const nor = this.strandGeo.attributes.normal as THREE.BufferAttribute;
    let v = 0;
    this.strands.forEach((s) => {
      const t = (s.gap + 0.5) * ARC;
      const A0 = this.wedges[s.gap].position, B0 = this.wedges[(s.gap + 1) % SLICES].position;
      const px = Math.cos(t) * s.r, py = Math.sin(t) * s.r, z = BASE + 0.004 + s.lift * 0.3;
      const lx = Math.cos(t) * s.lean, ly = Math.sin(t) * s.lean;
      const ax = px + A0.x, ay = py + A0.y, bx = px + B0.x + lx, by = py + B0.y + ly;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
      const nx = len > 1e-5 ? -dy / len : 0, ny = len > 1e-5 ? dx / len : 0;
      // After it snaps, each half shrinks back to the slice it belongs to.
      const broken = seg(len, s.snap, s.snap * 1.9) * 0.5;
      const thin = 1 / (1 + len * 3.2);
      for (let i = 0; i <= SN; i++) {
        const k = i / SN;
        const flare = 1 + 2.8 * Math.pow(Math.abs(2 * k - 1), 9);
        const alive = broken > 0 ? smooth(seg(Math.abs(k - 0.5), broken * 0.98, broken + 0.14)) : 1;
        const rad = len < 0.004 || broken >= 0.5 ? 0 : s.w * thin * flare * alive * clamp(len * 14);
        const sag = Math.sin(k * Math.PI) * Math.min(0.12, len * 0.22);
        // The roots spread wide, so they sit low: into the cheese, not up through the basil.
        const cx = ax + dx * k, cy = ay + dy * k, cz = z - sag * 0.6 + s.lift * Math.sin(k * Math.PI) - Math.max(0, rad - 0.01);
        for (let j = 0; j < SR; j++) {
          const a = (j / SR) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          pos.setXYZ(v, cx + nx * ca * rad, cy + ny * ca * rad - sag * 0.35, cz + sa * rad);
          nor.setXYZ(v, nx * ca, ny * ca, sa);
          v++;
        }
      }
    });
    pos.needsUpdate = nor.needsUpdate = true;
  }
}
const SN = 18;
const SR = 7;
const PULLS = 12;
