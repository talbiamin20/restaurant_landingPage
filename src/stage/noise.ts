/** Small deterministic value noise: the same burger every visit. */
const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const f = (t: number) => t * t * (3 - 2 * t);

export function noise(x: number, y: number, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const plane = (k: number) =>
    l(
      l(hash(xi, yi, k), hash(xi + 1, yi, k), u),
      l(hash(xi, yi + 1, k), hash(xi + 1, yi + 1, k), u),
      v
    );
  return l(plane(zi), plane(zi + 1), w) * 2 - 1;
}

export function fbm(x: number, y: number, z = 0, octaves = 4) {
  let a = 0.5, s = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * noise(x, y, z);
    x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5;
  }
  return s;
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
