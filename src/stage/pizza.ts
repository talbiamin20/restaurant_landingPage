import * as THREE from 'three';
import RADII from './pizza-radii.json';
import { clamp, seg, smooth } from '../lib/motion';
import { fbm, rng } from './noise';

/**
 * The pizza lies in the XY plane facing +z with radius ~1, cut into eight
 * wedges. Every wedge is the real photograph draped over a raised crust, so it
 * holds up from any angle the page looks at it from.
 */
export const SLICES = 8;
const ARC = (Math.PI * 2) / SLICES;
const NR = 34;
const NA = 14;
const BASE = 0.05;

const radiusAt = (t: number) => {
  const k = ((((t / (Math.PI * 2)) % 1) + 1) % 1) * RADII.length;
  const i = Math.floor(k);
  const a = RADII[i % RADII.length], b = RADII[(i + 1) % RADII.length];
  return a + (b - a) * (k - i);
};

function crumbTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#b8321a'); g.addColorStop(0.16, '#d9542a'); g.addColorStop(0.24, '#f3dcae');
  g.addColorStop(0.8, '#ecca92'); g.addColorStop(1, '#a8672f');
  x.fillStyle = g; x.fillRect(0, 0, 512, 64);
  // Towards the rim it is all bread, no sauce.
  const e = x.createLinearGradient(400, 0, 440, 0);
  e.addColorStop(0, 'rgba(243,220,174,0)'); e.addColorStop(1, 'rgba(243,220,174,1)');
  x.fillStyle = e; x.fillRect(400, 0, 112, 58);
  const r = rng(8);
  for (let i = 0; i < 260; i++) {
    const px = r() * 512, big = px > 420 ? 2.2 : 1;
    x.fillStyle = r() > 0.4 ? 'rgba(178,120,62,.35)' : 'rgba(255,246,220,.6)';
    x.beginPath();
    x.ellipse(px, 18 + r() * 38, (1 + r() * 3) * big, (0.8 + r() * 1.6) * big, 0, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Pizza {
  root = new THREE.Group();
  /** Spin lives on its own node so tilt and rotation never fight. */
  spin = new THREE.Group();
  wedges: THREE.Group[] = [];
  private strands: { gap: number; r: number; w: number; snap: number; lift: number }[] = [];
  private strandGeo = new THREE.BufferGeometry();
  private strandMesh: THREE.Mesh;

  constructor(map: THREE.Texture) {
    // A low-res copy of the photo doubles as relief: pale cheese sits proud of dark sauce.
    const c = document.createElement('canvas');
    c.width = c.height = 200;
    const cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.drawImage(map.image as CanvasImageSource, 0, 0, 200, 200);
    const px = cx.getImageData(0, 0, 200, 200).data;
    const lum = (u: number, v: number) => {
      const i = (Math.floor(clamp(v, 0, 0.999) * 200) * 200 + Math.floor(clamp(u, 0, 0.999) * 200)) * 4;
      return (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    };
    const height = (x: number, y: number, q: number) => {
      const crust = Math.sin(clamp((q - 0.8) / 0.2) * Math.PI) ** 0.7;
      const topping = (1 - smooth(seg(q, 0.76, 0.84))) * (0.02 + 0.045 * lum(0.5 + x / 2, 0.5 - y / 2));
      return BASE + topping + 0.105 * crust + 0.012 * fbm(x * 7, y * 7, 2) * (q > 0.8 ? 1 : 0.4);
    };

    const top = new THREE.MeshStandardMaterial({
      map, roughness: 0.46, shadowSide: THREE.DoubleSide,
      emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.2, envMapIntensity: 0.55,
    });
    const cut = new THREE.MeshStandardMaterial({ map: crumbTexture(), roughness: 0.85, side: THREE.DoubleSide });
    const under = new THREE.MeshStandardMaterial({ color: 0x8f5f34, roughness: 0.9, side: THREE.DoubleSide });

    for (let s = 0; s < SLICES; s++) {
      const wedge = new THREE.Group();
      const mid = s * ARC;
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      const push = (x: number, y: number, z: number) => {
        pos.push(x, y, z);
        uv.push(0.5 + x / 2, 0.5 + y / 2);
      };
      // The rows bunch up near the rim, where the crust needs the curvature.
      const rows = Array.from({ length: NR + 1 }, (_, i) => 1 - Math.pow(1 - i / NR, 1.5));
      for (const q of rows) {
        for (let a = 0; a <= NA; a++) {
          const t = mid + (a / NA - 0.5) * ARC;
          const R = radiusAt(t) * q;
          const x = Math.cos(t) * R, y = Math.sin(t) * R;
          push(x, y, height(x, y, q));
        }
      }
      // One more ring straight down to the board closes the outside of the crust.
      for (let a = 0; a <= NA; a++) {
        const t = mid + (a / NA - 0.5) * ARC;
        const R = radiusAt(t) * 0.985;
        push(Math.cos(t) * R, Math.sin(t) * R, 0);
      }
      const W = NA + 1;
      for (let i = 0; i <= NR; i++)
        for (let a = 0; a < NA; a++) {
          const k = i * W + a;
          idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const topMesh = new THREE.Mesh(g, top);
      topMesh.castShadow = topMesh.receiveShadow = true;
      wedge.add(topMesh);

      const cp: number[] = [], cu: number[] = [], ci: number[] = [];
      for (const side of [-0.5, 0.5]) {
        const t = mid + side * ARC, o = cp.length / 3;
        rows.forEach((q, i) => {
          const R = radiusAt(t) * q, x = Math.cos(t) * R, y = Math.sin(t) * R;
          cp.push(x, y, height(x, y, q), x, y, 0);
          cu.push(q, 1, q, 0);
          if (i) ci.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1);
        });
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
      cg.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2));
      cg.setIndex(ci);
      cg.computeVertexNormals();
      wedge.add(new THREE.Mesh(cg, cut));

      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.92, NA, mid - ARC / 2, ARC), under);
      wedge.add(bottom);
      this.wedges.push(wedge);
      this.spin.add(wedge);
    }

    /* Cheese strands, bridging each cut. */
    const r = rng(21);
    for (let gap = 0; gap < SLICES; gap++)
      for (let k = 0; k < 6; k++)
        this.strands.push({
          gap, r: 0.2 + r() * 0.52, w: 0.009 + r() * 0.017, snap: 0.2 + r() * 0.42, lift: r() * 0.05,
        });
    const V = this.strands.length * (SN + 1) * SR;
    this.strandGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.strandGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const si: number[] = [];
    this.strands.forEach((_, s) => {
      const o = s * (SN + 1) * SR;
      for (let i = 0; i < SN; i++)
        for (let j = 0; j < SR; j++) {
          const a = o + i * SR + j, b = o + i * SR + ((j + 1) % SR);
          si.push(a, a + SR, b, b, a + SR, b + SR);
        }
    });
    this.strandGeo.setIndex(si);
    this.strandMesh = new THREE.Mesh(
      this.strandGeo,
      new THREE.MeshStandardMaterial({ color: 0xffe2a4, roughness: 0.3, side: THREE.DoubleSide, emissive: 0xc98a3a, emissiveIntensity: 0.18 })
    );
    this.strandMesh.frustumCulled = false;
    this.strandMesh.castShadow = true;
    this.spin.add(this.strandMesh);
    this.root.add(this.spin);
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
      const A = this.wedges[s.gap].position, B = this.wedges[(s.gap + 1) % SLICES].position;
      const px = Math.cos(t) * s.r, py = Math.sin(t) * s.r, z = BASE + 0.01 + s.lift * 0.4;
      const ax = px + A.x, ay = py + A.y, bx = px + B.x, by = py + B.y;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
      const nx = len > 1e-5 ? -dy / len : 0, ny = len > 1e-5 ? dx / len : 0;
      // After it snaps, each half shrinks back to the slice it belongs to.
      const broken = seg(len, s.snap, s.snap * 1.9) * 0.5;
      const thin = 1 / (1 + len * 3.2);
      for (let i = 0; i <= SN; i++) {
        const k = i / SN;
        const flare = 1 + 2.6 * Math.pow(Math.abs(2 * k - 1), 7);
        const alive = broken > 0 ? smooth(seg(Math.abs(k - 0.5), broken * 0.98, broken + 0.14)) : 1;
        const rad = len < 0.004 || broken >= 0.5 ? 0 : s.w * thin * flare * alive;
        const sag = Math.sin(k * Math.PI) * Math.min(0.12, len * 0.22);
        const cx = ax + dx * k, cy = ay + dy * k, cz = z - sag * 0.6 + s.lift;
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
const SN = 14;
const SR = 6;
