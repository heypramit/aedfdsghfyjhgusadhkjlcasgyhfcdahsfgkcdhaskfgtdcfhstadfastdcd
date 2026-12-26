import * as T from 'three';
import { seeded } from '../townSurfaces';
import { fbm, texture } from './surface';

type Limb = { start: T.Vector3; end: T.Vector3; radius: number };
// Recursive forks are batched into one instanced draw for the entire town.
export function forks(x: number, z: number, pine: boolean, random: () => number) {
  const result: Limb[] = [];
  function grow(start: T.Vector3, heading: number, length: number, lift: number, radius: number, depth: number) {
    const end = start.clone().add(new T.Vector3(Math.cos(heading) * length, lift, Math.sin(heading) * length));
    result.push({ start, end, radius });
    if (depth > 0)
      for (const side of [-1, 1])
        grow(end, heading + side * (0.39 + 0.45 * random()), length * 0.61, lift * 0.7, radius * 0.65, depth - 1);
  }
  for (let j = 0; j < 5; j++) {
    grow(
      new T.Vector3(x, 1.16 + j * 0.16, z),
      j * 2.4 + random() * 0.6,
      0.49 + random() * 0.27,
      pine ? 0.35 : 0.68,
      0.095,
      2,
    );
  }
  return result;
}

// Small cutout tufts and individual leaf sprays. Fringes use coverage testing
// instead of transparent sorting, including in the shadow pass.
function silhouette(leaves: boolean) {
  const size = 64,
    mask = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) / size - 0.5,
        y = (j + 0.5) / size;
      let edge = 0;
      for (let k = -3; k <= 3; k++) {
        const t = y / (0.75 + 0.23 * Math.cos(4 * k));
        if (t >= 1) continue;
        const d = Math.abs(x - k * (leaves ? 0.131 : 0.078) * (0.34 + 0.66 * t) - 0.038 * t * t);
        const width = leaves ? 0.078 * Math.sin(t * Math.PI) ** 0.67 : 0.059 * (1 - t);
        edge = Math.max(edge, width - d);
      }
      mask.set([255, Math.min(255, Math.round(edge * 20000)), 255, 255], (j * size + i) * 4);
    }
  return texture(mask, size);
}

export function grove(root: T.Group, spots: [number, number][], bark: T.MeshStandardMaterial) {
  const rng = seeded(81),
    up = new T.Vector3(0, 1, 0),
    o = new T.Object3D();
  const branches = spots.flatMap(([x, z], i) => forks(x, z, !!(i % 2), rng));
  const wood = new T.InstancedMesh(new T.CylinderGeometry(0.51, 1, 1, 5), bark, branches.length);
  branches.forEach(({ start, end, radius }, i) => {
    const d = end.clone().sub(start);
    o.position.lerpVectors(start, end, 0.5);
    o.scale.set(radius, d.length(), radius);
    o.quaternion.setFromUnitVectors(up, d.normalize());
    o.updateMatrix();
    wood.setMatrixAt(i, o.matrix);
  });
  wood.castShadow = wood.receiveShadow = true;
  root.add(wood);
  const time = { value: 0 },
    gust = { value: 1 };
  function sprays(count: number, leaves: boolean) {
    const mat = new T.MeshStandardMaterial({
      alphaMap: silhouette(leaves),
      alphaTest: 0.43,
      side: T.DoubleSide,
      roughness: 0.91,
    });
    mat.userData.translucentLeaf = true;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.breezeTime = time;
      shader.uniforms.breezePower = gust;
      shader.vertexShader =
        'uniform float breezeTime,breezePower;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 origin=instanceMatrix[3].xyz;
        float wave=sin(breezeTime*1.8+origin.x*.81+origin.z*.57)+.38*sin(breezeTime*3.5+origin.z);
        transformed.x+=wave*breezePower*.088*uv.y*uv.y;
     `,
        );
    };
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 1, 2).translate(0, 0.5, 0), mat, count);
    mesh.receiveShadow = true;
    mesh.castShadow = leaves;
    root.add(mesh);
    return mesh;
  }
  const leaves = sprays(spots.length * 112, true);
  const bushes = sprays(12500, false);
  const tint = new T.Color();
  function place(
    mesh: typeof leaves,
    i: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    tilt: number,
    c: number,
  ) {
    o.position.set(x, y, z);
    o.rotation.set(tilt, yaw, 0, 'YXZ');
    o.scale.set(w, h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, tint.setScalar(c));
  }
  let k = 0;
  spots.forEach(([x, z], idx) => {
    const pine = idx % 2 === 1;
    for (let i = 0; i < 112; i++) {
      const angle = i * 2.39996 + rng() * 0.34,
        t = rng(),
        span = pine ? 1.46 * (1 - t) + 0.28 : 0.65 + 1.05 * Math.sin(t * 3.14);
      const radius = span * (0.62 + 0.48 * rng());
      place(
        leaves,
        k++,
        x + radius * Math.cos(angle),
        1.86 + (pine ? 3.15 : 2.56) * t,
        z + radius * Math.sin(angle),
        0.31 + rng() * 0.37,
        0.24 + rng() * 0.29,
        angle + rng() * 1.8,
        rng() * 1.12,
        0.59 + 0.75 * t + rng() * 0.34,
      );
    }
  });
  let n = 0;
  // Scatter along both towpaths, the park boundary and the pond. Leave the
  // central footpaths, bridge approaches and the bench landing open.
  function tuft(x: number, z: number, y: number) {
    const r = fbm(x * 0.12, z * 0.12);
    if (r < 0.28 || n >= bushes.instanceMatrix.count) return;
    place(
      bushes,
      n++,
      x,
      y,
      z,
      0.17 + rng() * 0.19,
      0.055 + r * r * 0.37,
      rng() * 6.28,
      0.1 + rng() * 0.41,
      0.61 + rng() * 0.84,
    );
  }
  for (let i = 0; i < 6900; i++) {
    const x = rng() * 182 - 91;
    if (Math.min(Math.abs(x), Math.abs(x + 28), Math.abs(x - 28)) < 4.4) continue;
    tuft(x, 64 + (i % 2 ? 1 : -1) * (4.28 + rng() * 0.26), -0.005);
  }
  for (let i = 0; i < 3800; i++) {
    const z = 5.64 + rng() * 16.58,
      x = -23.4 + rng() * 18.65;
    if (
      Math.abs(x + 14) > 1.6 &&
      Math.abs(z - 14) > 1.5 &&
      Math.hypot(x + 14, z - 14) > 3.36 &&
      Math.hypot(x + 19.2, z - 18.8) > 3.24
    )
      tuft(x, z, 0.135);
  }
  for (let i = 0; i < 820; i++) {
    const a = rng() * 5.22 + 0.53,
      r = 3.13 + rng() * 0.44;
    tuft(-19.2 + Math.cos(a) * r, 18.8 + Math.sin(a) * r, 0.14);
  }
  for (const [x, z] of spots.slice(3, 7))
    for (let i = 0; i < 220; i++) tuft(x + rng() * 2.18 - 1.09, z + rng() * 2.08 - 1.04, 0.14);
  bushes.count = n;
  return {
    animate(t: number, season: string, weather: string, quality: string) {
      const low = quality === 'Low';
      leaves.visible = bushes.visible = !low;
      bushes.count = quality === 'Medium' ? Math.floor(n * 0.65) : n;
      time.value = t;
      gust.value = weather === 'Stormy' ? 2.25 : weather === 'Rainy' ? 1.42 : 0.78;
      leaves.material.color.set(
        season === 'Autumn'
          ? '#d98737'
          : season === 'Spring'
            ? '#eaa697'
            : season === 'Winter'
              ? '#48724e'
              : '#5e943a',
      );
      bushes.material.color.set(weather === 'Snowy' ? '#d5e1da' : season === 'Autumn' ? '#b49950' : '#739541');
    },
    dispose() {
      for (const m of [leaves, bushes]) {
        m.material.alphaMap?.dispose();
        m.material.dispose();
      }
      for (const m of [wood, leaves, bushes]) {
        m.geometry.dispose();
        m.dispose();
      }
    },
  };
}

// Mixed herbaceous beds, marginal reeds and submerged stones share a
// single instanced geometry. Most details are only a few pixels across
// at street zoom, so build open petals instead of adding more textures.
export function flowerGarden(root: T.Group) {
  const rng = seeded(5723),
    o = new T.Object3D(),
    tint = new T.Color();
  const flowers = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.89 }),
    1660,
  );
  let n = 0;
  function dot(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw: number,
    tilt: number,
    colour: string,
  ) {
    o.position.set(x, y, z);
    o.rotation.set(tilt, yaw, 0, 'YXZ');
    o.scale.set(w, h, d);
    o.updateMatrix();
    flowers.setMatrixAt(n, o.matrix);
    flowers.setColorAt(n++, tint.set(colour).multiplyScalar(0.76 + 0.43 * rng()));
  }
  const palette = ['#cf4e53', '#ffb735', '#ad739f', '#fff2cf', '#e07973'];
  function flower(x: number, y: number, z: number, c: number) {
    const offset = rng() * Math.PI;
    for (let i = 0; i < 4; i++) {
      const a = offset + i * 1.61;
      dot(x + 0.08 * Math.sin(a), y + 0.053, z + 0.08 * Math.cos(a), 0.074, 0.043, 0.172, a, -0.45, '#467332');
    }
    const cy = y + 0.11 + 0.09 * rng();
    dot(x, (cy + y) * 0.5, z, 0.017, (cy - y) * 0.56, 0.017, 0, 0, '#536c2c');
    for (let i = 0; i < 6; i++) {
      const a = offset + (i * Math.PI) / 3;
      dot(x + 0.067 * Math.sin(a), cy, z + 0.067 * Math.cos(a), 0.055, 0.048, 0.089, a, -0.42, palette[c % 5]);
    }
    dot(x, cy + 0.044, z, 0.056, 0.043, 0.056, 0, 0, '#f1aa25');
  }
  for (let i = 0; i < 31; i++) {
    const a = (i * Math.PI * 2) / 31,
      r = 1.57 + rng() * 0.28;
    flower(-14 + Math.cos(a) * r, 0.268, 14 + Math.sin(a) * r, Math.floor(i / 3));
  }
  for (const [x, z] of [
    [-18.2, 11.1],
    [-9.8, 11.1],
    [-9.8, 16.8],
  ]) {
    for (let row = -1; row <= 1; row++)
      for (let col = -3; col <= 3; col++)
        flower(x + col * 0.28 + rng() * 0.07, 0.44, z + 0.25 * row + rng() * 0.08, Math.abs(col + Math.round(x)));
  }
  for (let i = 0; i < 240; i++) {
    const a = rng() * Math.PI * 2,
      r = rng() ** 0.34 * 2.91;
    const x = -19.2 + Math.cos(a) * r,
      z = 18.8 + Math.sin(a) * r;
    dot(
      x,
      0.172,
      z,
      0.03 + rng() * 0.104,
      0.016 + rng() * 0.046,
      0.06 + rng() * 0.086,
      a,
      0,
      i % 2 ? '#8a9479' : '#407173',
    );
  }
  for (let j = 0; j < 12; j++) {
    const a = 0.51 + j * 0.45;
    for (let i = 0; i < 10; i++) {
      const dir = a + rng() * 0.19,
        r = 2.82 + 0.13 * rng(),
        height = 0.16 + 0.48 * rng();
      const x = -19.2 + Math.cos(dir) * r,
        z = 18.8 + Math.sin(dir) * r;
      dot(
        x,
        0.27 + height * 0.47,
        z,
        0.032,
        height * 0.61,
        0.025,
        dir,
        rng() * 0.8 - 0.4,
        i % 2 ? '#638338' : '#4a681e',
      );
    }
  }
  for (let i = 0; i < 118; i++) {
    const a = rng() * 6.283,
      r = rng() ** 0.5 * 0.79;
    const x = -19.65 + Math.sin(a) * r,
      z = 18.55 + Math.cos(a) * r;
    dot(x, 0.43, z, 0.12, 0.05 + 0.21 * rng(), 0.089, a, 0.51, i % 2 ? '#73943b' : '#507e38');
  }
  flowers.count = n;
  flowers.receiveShadow = flowers.castShadow = true;
  root.add(flowers);
  return flowers;
}
