import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterConfig } from '../../types/game';

export type Point = [number, number, number];
export type Mat = T.MeshStandardMaterial;
export type Section = [height: number, halfWidth: number, halfDepth: number, frontOffset?: number];
export const tau = Math.PI * 2;
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function material(color: string, roughness = 0.66, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
export function tint(color: string, value: number) {
  return '#' + new T.Color(color).multiplyScalar(value).getHexString();
}
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.userData.crowd = parent.userData.crowd;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function oval(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
) {
  const size = Math.max(rx, ry, rz);
  const segments = parent.userData.crowd ? (size < 0.04 ? 6 : 9) : size < 0.007 ? 8 : size < 0.034 ? 12 : 20;
  const m = mesh(parent, new T.SphereGeometry(1, segments, Math.ceil(segments * 0.7)), mat, x, y, z);
  m.scale.set(rx, ry, rz);
  return m;
}
export function box(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.01,
) {
  return mesh(
    parent,
    parent.userData.crowd ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r < 0.02 ? 1 : 2, r),
    mat,
    x,
    y,
    z,
  );
}
export function ring(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  width: number,
) {
  return mesh(
    parent,
    new T.TorusGeometry(r, width, parent.userData.crowd ? 4 : 8, parent.userData.crowd ? 12 : 40),
    mat,
    x,
    y,
    z,
  );
}
export function line(parent: T.Object3D, mat: T.Material, coords: Point[], radius: number, closed = false) {
  const curve = new T.CatmullRomCurve3(
    coords.map((p) => v(...p)),
    closed,
  );
  return mesh(
    parent,
    new T.TubeGeometry(
      curve,
      parent.userData.crowd ? Math.max(4, coords.length) : Math.max(10, coords.length * 4),
      radius,
      parent.userData.crowd ? 4 : 6,
      closed,
    ),
    mat,
  );
}

// An indexed, seam-welded normal field with independent UVs for fabric and hair.
export function surface(n: number, rows: number, sample: (u: number, t: number) => Point, wrap = true) {
  const g = new T.BufferGeometry();
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        t = j / rows;
      pos.push(...sample(u, t));
      uv.push(u, t);
      if (i < n && j < rows) {
        const a = j * (n + 1) + i,
          b = a + n + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (wrap) {
    const norm = g.attributes.normal;
    for (let j = 0; j <= rows; j++) {
      const a = j * (n + 1),
        b = a + n;
      const m = v(0, 0, 0)
        .fromBufferAttribute(norm, a)
        .add(v(0, 0, 0).fromBufferAttribute(norm, b))
        .normalize();
      norm.setXYZ(a, m.x, m.y, m.z);
      norm.setXYZ(b, m.x, m.y, m.z);
    }
  }
  return g;
}
export function contour(profile: Section[], t: number) {
  const step = t * (profile.length - 1),
    i = Math.min(Math.floor(step), profile.length - 2),
    p = step - i;
  const f = (k: number) => T.MathUtils.lerp(profile[i][k] ?? 0, profile[i + 1][k] ?? 0, p);
  return [f(0), f(1), f(2), f(3)];
}
export function shape(parent: T.Object3D, mat: T.Material, profile: Section[], folds = 0, n = 32) {
  return mesh(
    parent,
    surface(parent.userData.crowd ? 10 : n, profile.length - 1, (u, t) => {
      const [y, w, d, z] = contour(profile, t);
      const a = (u - 0.5) * tau,
        fold = 1 + folds * (Math.cos(a * 10 + t * 2) + 0.45 * Math.sin(a * 16 - t));
      return [Math.sin(a) * w * fold, y, z + Math.cos(a) * d * fold];
    }),
    mat,
  );
}

// Collapse the fixed parts of a group by material. Only moving joints and
// deformable fabric stay independent, even for hundreds of hair strands.
export function batch(parent: T.Group) {
  if (parent.userData.crowd) return;
  const byMat = new Map<T.Material, T.Mesh[]>();
  for (const c of parent.children) {
    if (!(c instanceof T.Mesh) || c.userData.flex || Array.isArray(c.material)) continue;
    const list = byMat.get(c.material) ?? [];
    list.push(c);
    byMat.set(c.material, list);
  }
  for (const [mat, items] of byMat) {
    if (items.length < 2) continue;
    const geometries = items.map((m) => {
      m.updateMatrix();
      const g = m.geometry;
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      return g.applyMatrix4(m.matrix);
    });
    const merged = mergeGeometries(geometries);
    if (!merged) throw new Error('Incompatible shapes for avatar batch');
    mesh(parent, merged, mat);
    for (const item of items) {
      parent.remove(item);
      item.geometry.dispose();
    }
  }
}
export function disposeCharacter(root: T.Group) {
  const mats = new Set<T.Material>(),
    maps = new Set<T.Texture>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.dispose();
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      mats.add(mat);
      if (mat.map) maps.add(mat.map);
      if (mat.bumpMap) maps.add(mat.bumpMap);
    }
  });
  mats.forEach((m) => m.dispose());
  maps.forEach((t) => t.dispose());
}

export function fabric(base: string, pattern: CharacterConfig['topPattern'], accent = '#ebe2cd') {
  const mat = material(base, 0.88);
  if (typeof document === 'undefined') return mat;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = accent;
  for (let i = 0; i < 256; i += 32) {
    if (pattern === 'Stripes') ctx.fillRect(0, i, 256, 8);
    if (pattern === 'Rib knit') {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = '#160d1236';
        ctx.fillRect(i + 8 * j, 0, 2, 256);
        ctx.fillStyle = '#ffffff2f';
        ctx.fillRect(i + 8 * j + 2, 0, 2, 256);
      }
    }
    if (pattern === 'Tartan') {
      ctx.fillStyle = i % 64 ? '#150e1c42' : accent + '72';
      ctx.fillRect(i, 0, 12, 256);
      ctx.fillRect(0, i, 256, 12);
      ctx.fillStyle = accent;
      ctx.fillRect(i + 18, 0, 1.7, 256);
      ctx.fillRect(0, i + 18, 256, 1.7);
    }
    for (let j = 0; j < 256; j += 32) {
      const x = j + (i % 64 ? 22 : 10),
        y = i + 12;
      if (pattern === 'Polka dots' || pattern === 'Floral') {
        const petals = pattern === 'Polka dots' ? 0 : 5;
        for (let k = 0; k < petals; k++) {
          const a = (k * tau) / petals;
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.ellipse(x + 5 * Math.sin(a), y + 5 * Math.cos(a), 2.6, 4, -a, 0, tau);
          ctx.fill();
        }
        ctx.fillStyle = petals ? '#e5ae54' : accent;
        ctx.beginPath();
        ctx.arc(x, y, petals ? 2.5 : 4.4, 0, tau);
        ctx.fill();
      }
      if (pattern === 'Herringbone') {
        ctx.strokeStyle = accent + '64';
        ctx.lineWidth = 2;
        for (let k = -8; k < 32; k += 5.33) {
          ctx.beginPath();
          ctx.moveTo(j, i + k);
          ctx.lineTo(j + 16, i + k + 8);
          ctx.lineTo(j + 32, i + k);
          ctx.stroke();
        }
      }
    }
  }
  const pixels = ctx.getImageData(0, 0, 256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256,
      y = i >> 8;
    const fibre =
      ((x + y * 3) % 5 === 0 ? 7 : -2) +
      Math.sin(i * 55.37) * 5 +
      (pattern === 'Denim' ? Math.cos((x + y) * Math.PI * 0.5) * 12 : 0);
    for (let c = 0; c < 3; c++) pixels.data[4 * i + c] += fibre;
  }
  ctx.putImageData(pixels, 0, 0);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.set(2, 1);
  mat.color.set('#ffffff');
  mat.map = mat.bumpMap = t;
  mat.bumpScale = 0.003;
  return mat;
}

// Colour the low-detail meshes once, then combine all fixed parts of each
// joint into a single draw. Eyes and articulated limbs keep their own pivots.
export function packResident(root: T.Group) {
  const paint = material('#ffffff', 0.88);
  paint.vertexColors = true;
  paint.side = T.DoubleSide;
  const groups: T.Group[] = [];
  root.traverse((o) => {
    if (o instanceof T.Group) groups.push(o);
  });
  const materials = new Set<Mat>();
  for (const joint of groups) {
    const pieces = joint.children.filter((o): o is T.Mesh<T.BufferGeometry, Mat> => o instanceof T.Mesh);
    if (!pieces.length) continue;
    for (const piece of pieces) {
      const geo = piece.geometry;
      const mat = piece.material;
      materials.add(mat);
      if (!geo.attributes.color) {
        const colors = new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
        for (let i = 0; i < colors.count; i++) colors.setXYZ(i, mat.color.r, mat.color.g, mat.color.b);
        geo.setAttribute('color', colors);
      }
      piece.updateMatrix();
      geo.applyMatrix4(piece.matrix);
      geo.deleteAttribute('uv');
      if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    }
    const merged = mergeGeometries(pieces.map((o) => o.geometry));
    if (!merged) throw new Error('Cannot combine town resident geometry');
    for (const piece of pieces) {
      joint.remove(piece);
      piece.geometry.dispose();
    }
    mesh(joint, merged, paint);
  }
  materials.forEach((m) => m.dispose());
}
