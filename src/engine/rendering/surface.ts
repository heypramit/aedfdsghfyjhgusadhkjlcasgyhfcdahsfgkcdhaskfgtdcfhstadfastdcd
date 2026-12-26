import * as T from 'three';

const mix = T.MathUtils.lerp;
function lattice(x: number, y: number) {
  let a = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
// Periodic gradient interpolation keeps all octaves seamless at texture edges.
export function field(u: number, v: number, period: number) {
  const x = u * period,
    y = v * period,
    ix = Math.floor(x),
    iy = Math.floor(y);
  const wrap = (n: number) => ((n % period) + period) % period;
  const s = (t: number) => t * t * (3 - 2 * t);
  const col = (j: number) => mix(lattice(wrap(ix), wrap(j)), lattice(wrap(ix + 1), wrap(j)), s(x - ix));
  return mix(col(iy), col(iy + 1), s(y - iy));
}
export function fbm(u: number, v: number) {
  return (
    0.52 * field(u, v, 4) +
    0.26 * field(u, v, 8) +
    0.13 * field(u, v, 16) +
    0.065 * field(u, v, 32) +
    0.025 * field(u, v, 64)
  );
}
export function rollingGround() {
  const geo = new T.PlaneGeometry(430, 410, 215, 205);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = -pos.getY(i);
    // Keep the playable street grid beneath its walkable surfaces.
    const verge = T.MathUtils.smoothstep(Math.max(Math.abs(x) - 119, z - 105, -z - 70), 0, 42);
    pos.setZ(i, verge * (fbm(x / 140, z / 140) * 18 - 3.4) - 0.018);
  }
  geo.computeVertexNormals();
  return geo;
}

export function texture(data: Uint8Array, size: number) {
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
type Kind = 'masonry' | 'turf' | 'road' | 'water';
export function surfaceMaps(kind: Kind, size = 256) {
  const h = new Float32Array(size * size);
  const normal = new Uint8Array(h.length * 4),
    packed = new Uint8Array(h.length * 4);
  for (let i = 0; i < h.length; i++) {
    const x = i % size,
      y = Math.floor(i / size),
      u = x / size,
      v = y / size;
    const grain = lattice(x, y);
    const noise = fbm(u, v);
    const mortar = (x + ((Math.floor(((size - 1 - y) * 16) / size) % 2) * size) / 16) % (size / 8);
    const seam =
      kind === 'masonry' &&
      (mortar < size / 256 ||
        mortar >= size / 8 - size / 256 ||
        y % (size / 16) < size / 256 ||
        y % (size / 16) >= size / 16 - size / 256);
    h[i] = seam
      ? 0.05
      : kind === 'water'
        ? noise * 0.65 + 0.35 * field(u + 0.12, v, 17)
        : 0.34 + 0.48 * noise + 0.18 * grain;
  }
  const sample = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const strength = kind === 'masonry' ? 1.08 : kind === 'water' ? 5.4 : 1.45;
  for (let i = 0; i < h.length; i++) {
    const x = i % size,
      y = Math.floor(i / size),
      p = 4 * i;
    const dx = strength * (sample(x - 1, y) - sample(x + 1, y));
    const dy = strength * (sample(x, y - 1) - sample(x, y + 1));
    const s = 127 / Math.hypot(dx, dy, 1);
    normal.set([128 + dx * s, 128 + dy * s, 128 + s, 255], p);
    // RGB: cavity occlusion, surface roughness and height detail.
    packed.set([148 + 107 * Math.min(1, h[i] * 1.65), 130 + 123 * h[i], 255 * h[i], 255], p);
  }
  return { normal: texture(normal, size), packed: texture(packed, size) };
}

export class Surfaces {
  private cache = new Map<string, ReturnType<typeof surfaceMaps>>();
  apply(m: T.MeshStandardMaterial, kind: Kind, scaleX: number, scaleY: number) {
    const id = kind + '-' + scaleX + '-' + scaleY;
    let pair = this.cache.get(id);
    if (!pair) {
      pair = surfaceMaps(kind);
      pair.normal.repeat.set(scaleX, scaleY);
      pair.packed.repeat.copy(pair.normal.repeat);
      this.cache.set(id, pair);
    }
    m.normalMap = pair.normal;
    m.normalScale.setScalar(kind === 'masonry' ? 0.64 : kind === 'road' ? 0.39 : 0.49);
    m.aoMap = m.roughnessMap = pair.packed;
    m.aoMapIntensity = 0.73;
    if (kind === 'turf') {
      m.displacementMap = pair.packed;
      m.displacementScale = 0.046;
      m.displacementBias = -0.03;
    }
  }
  dispose() {
    for (const { normal, packed } of this.cache.values()) {
      normal.dispose();
      packed.dispose();
    }
    this.cache.clear();
  }
}
