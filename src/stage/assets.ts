import * as THREE from 'three';

const loader = new THREE.TextureLoader();

/** `data` maps (normals, roughness) must not be treated as colour. */
export async function loadTexture(url: string, kind: 'colour' | 'data' = 'colour', wrap = false) {
  const t = await loader.loadAsync(url);
  if (kind === 'colour') t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Vertex data baked by scripts/food, as 16-bit integers covering -1..1. */
export async function loadGrid(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const ints = new Int16Array(await r.arrayBuffer());
  return Float32Array.from(ints, (v) => v / 32767);
}

/**
 * Smooth normals for a rows x cols grid of points whose columns wrap round.
 * Worked out on the whole dish before it is cut, so no seam shows along a cut.
 */
export function gridNormals(p: Float32Array, rows: number, cols: number) {
  const n = new Float32Array(p.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const at = (i: number, j: number) => (Math.min(rows - 1, Math.max(0, i)) * cols + ((j + cols) % cols)) * 3;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const u = at(i - 1, j), d = at(i + 1, j), l = at(i, j - 1), r = at(i, j + 1);
      a.set(p[d] - p[u], p[d + 1] - p[u + 1], p[d + 2] - p[u + 2]);
      b.set(p[r] - p[l], p[r + 1] - p[l + 1], p[r + 2] - p[l + 2]);
      a.cross(b);
      if (a.lengthSq() < 1e-14) a.set(0, 0, 1);
      a.normalize().toArray(n, at(i, j));
    }
  return n;
}
