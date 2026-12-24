import * as THREE from 'three';

/**
 * A cut-out photograph inflated into a solid. The height map is zero at the
 * silhouette, so the front shell and its flattened back meet at the edge and the
 * dish has real thickness when it turns.
 */
export function makeRelief(map: THREE.Texture, heightMap: HTMLImageElement, depth: number) {
  const w = heightMap.naturalWidth, h = heightMap.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(heightMap, 0, 0);
  const px = x.getImageData(0, 0, w, h).data;
  const SX = 80, SY = Math.round((SX * h) / w), H = (2 * h) / w;

  const shell = (side: 1 | -1) => {
    const g = new THREE.PlaneGeometry(2, H, SX, SY);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const a = Math.min(w - 1, Math.round(uv.getX(i) * (w - 1)));
      const b = Math.min(h - 1, Math.round((1 - uv.getY(i)) * (h - 1)));
      const v = px[(b * w + a) * 4] / 255;
      p.setZ(i, side > 0 ? v * depth : -v * depth * 0.45);
    }
    if (side < 0) {
      const idx = g.index!;
      for (let i = 0; i < idx.count; i += 3) {
        const t = idx.getX(i);
        idx.setX(i, idx.getX(i + 2));
        idx.setX(i + 2, t);
      }
    }
    g.computeVertexNormals();
    return g;
  };

  const mat = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.45, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide,
    emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.32, envMapIntensity: 0.5,
  });
  const root = new THREE.Group();
  for (const side of [1, -1] as const) {
    const m = new THREE.Mesh(shell(side), mat);
    m.castShadow = side > 0;
    root.add(m);
  }
  return root;
}
