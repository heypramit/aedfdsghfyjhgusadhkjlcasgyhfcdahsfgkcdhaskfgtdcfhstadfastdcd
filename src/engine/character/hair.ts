import * as T from 'three';
import type { CharacterConfig } from '../../types/game';
import { worn } from '../../data/character';
import { batch, group, line, material, mesh, oval, surface, tau, v, type Mat, type Point } from './shapes';

export function hair(parent: T.Group, c: CharacterConfig, metal: Mat, distant: boolean) {
  const cut = c.hairStyle,
    locks = group(parent);
  if (cut === 'Bald') return locks;
  const is = (...names: string[]) => names.includes(cut);
  const curly = is('Afro', 'Curly'),
    bob = is('Bob', 'French bob', 'Lob');
  const loose = bob || is('Long', 'Long layers', 'Waves', 'Ringlets');
  const tied = is('Bun', 'Double buns', 'Ponytail', 'High pony', 'Braided pony', 'Twin braids');
  const tucked = worn(c).includes('Headphones'),
    pack = worn(c).includes('Backpack');
  const hat = c.hatStyle !== 'None',
    vol = (c.hairVolume ?? 100) / 100;
  const puff = hat ? 0.65 : vol,
    highlight = (c.highlights ?? 16) / 100;
  const color = new T.Color(c.hairColor),
    materialHair = material('#ffffff', 0.49);
  materialHair.vertexColors = true;
  if (typeof document !== 'undefined') {
    // Fine fibres run along the growth direction in each lock's own UV space.
    const tex = document.createElement('canvas');
    tex.width = 256;
    tex.height = 256;
    const ctx = tex.getContext('2d')!;
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 285; i++) {
      const a = i * 2.731,
        x = i % 256;
      ctx.strokeStyle = i % 3 === 0 ? '#ffffffc0' : 'rgba(45,27,21,' + (0.19 + 0.13 * Math.cos(i * 2)) + ')';
      ctx.lineWidth = 0.55 + Math.abs(Math.cos(a));
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 3 * Math.cos(a), 94, x + 2 * Math.sin(i), 142, x, 256);
      ctx.stroke();
    }
    const map = new T.CanvasTexture(tex);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    materialHair.map = materialHair.bumpMap = map;
    materialHair.bumpScale = 0.002;
  }
  const base = material(c.hairColor, 0.54);
  const nape = is('Fade', 'Crop', 'Short') ? -0.047 : -0.107;
  const side = is('Fade', 'Crop') ? 0.051 : 0.016;
  // Each lock follows a curved centre line. Parallel transport keeps its
  // elliptical section from flipping as the tangent turns across the crown.
  let seed = 1;
  function lock(points: Point[], width: number, depth: number, taper = 0.85, thin = false) {
    const path = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    const sides = thin ? 6 : distant ? 7 : 14;
    const rows = thin
      ? distant
        ? 8
        : 12
      : distant
        ? Math.max(9, points.length)
        : Math.max(14, points.length * 3);
    const colors: number[] = [];
    const id = seed++,
      tone = 0.86 + 0.15 * Math.sin(id * 3.17);
    const centres = Array.from({ length: rows + 1 }, (_, i) => path.getPoint(i / rows));
    let normal = v(1, 0, 0);
    const frames = centres.map((p, i) => {
      const tangent = centres[Math.min(rows, i + 1)]
        .clone()
        .sub(centres[Math.max(0, i - 1)])
        .normalize();
      if (Math.abs(normal.dot(tangent)) > 0.99) normal = v(0, 0, 1);
      const b = tangent.clone().cross(normal).normalize();
      normal = b.clone().cross(tangent).normalize();
      return { p, n: normal, b };
    });
    const geo = surface(sides, rows, (u, t) => {
      const { p, n, b } = frames[Math.round(t * rows)];
      const a = u * tau;
      const r = (0.63 + 0.37 * Math.sin(Math.PI * Math.pow(t, 0.63))) * (1 - taper * t ** 4);
      const gloss = Math.pow(Math.max(0, Math.cos(3 * a + id + t * 0.62)), 6);
      const light =
        (tone + 0.095 * Math.sin(a * 5 + id) + gloss * highlight * 1.6) * (0.78 + 0.26 * Math.sin(t * 2.6));
      const strand = color
        .clone()
        .multiplyScalar(light * 1.34)
        .lerp(new T.Color('#ebbc8f'), highlight * gloss * 0.13);
      colors.push(...strand.toArray());
      const q = p
        .clone()
        .addScaledVector(n, Math.cos(a) * width * r)
        .addScaledVector(b, Math.sin(a) * depth * r);
      return [q.x, q.y, q.z];
    });
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    mesh(locks, geo, materialHair);
  }
  const part = is('Side parting', 'Pixie', 'Lob', 'Long layers', 'Pompadour') ? -0.042 : 0;
  const fringe = is('Crop', 'French bob');
  // Sweep the entire hairline up into one continuous part. The crown
  // follows an ellipsoid, avoiding a seam between scalp and fringe.
  const crownColors: number[] = [];
  const crown = surface(distant ? 80 : 192, distant ? 14 : 32, (u, t) => {
    const a = (u - 0.5) * tau,
      f = Math.cos(a),
      s = Math.sin(a);
    const fringeHeight = fringe ? 0.067 : is('Fade', 'Short') ? 0.098 : 0.088;
    const h =
      side +
      (f > 0 ? (fringeHeight - side) * Math.sin(f * 1.57) : (-nape + side) * f) -
      0.009 * Math.exp(-28 * s * s) -
      0.018 * Math.exp(-65 * (f - 0.21) ** 2);
    const b = Math.asin((h - 0.016) / 0.177);
    const rootX = (part * (0.8 + 0.2 * f)) / 0.14,
      rootZ = f * 0.686;
    const rootY = Math.sqrt(1 - rootX ** 2 - rootZ ** 2);
    const q = v(s * Math.cos(b), Math.sin(b), f * Math.cos(b))
      .lerp(v(rootX, rootY, rootZ), t)
      .normalize();
    const waves = Math.sin(23 * a + 0.6 * Math.sin(4 * t + a) + 0.78 * Math.sin(7 * a));
    const lift = Math.sin(Math.PI * t) ** 0.6;
    const ridge = lift * (0.004 * waves + 0.0015 * Math.sin(52 * a - 3 * t));
    const rise =
      (is('Pompadour') ? 0.061 : is('Fade', 'Short', 'Crop') ? 0.006 : is('Curtains', 'Pixie') ? 0.032 : 0.019) *
      puff;
    const body = 1 + rise * (0.8 + 0.2 * f) * lift * 4 + ridge * 6;
    const tone = (1.23 + waves * (0.1 + 0.23 * highlight) + 0.09 * Math.cos(41 * a)) * (1 - 0.23 * t ** 18);
    const dye = color
      .clone()
      .multiplyScalar(tone)
      .lerp(new T.Color('#ebbc8f'), highlight * (waves + 1) * 0.017);
    crownColors.push(...dye.toArray());
    return [
      q.x * (0.13 + 0.006 * puff) * body,
      0.016 + q.y * (0.167 + 0.01 * puff) * body,
      -0.012 + q.z * (0.144 + 0.004 * puff) * body,
    ];
  });
  crown.setAttribute('color', new T.Float32BufferAttribute(crownColors, 3));
  const uv = crown.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 7);
  if (materialHair.map) materialHair.map.wrapS = T.RepeatWrapping;
  materialHair.side = T.DoubleSide;
  mesh(locks, crown, materialHair);
  if (!curly || hat) {
    for (const s of [-1, 1]) {
      if ((loose && !fringe) || is('Pixie', 'Curtains', 'Side parting', 'Pompadour')) {
        for (let j = 0; j < 8; j++) {
          const d = j * 0.005;
          const end = loose ? (bob ? -0.117 : -0.206) - j * 0.008 : -0.018 - j * 0.007;
          const flick = is('Waves', 'Long layers', 'Ringlets') ? 0.016 : 0;
          const asym = part ? -0.007 * s : 0.003 * s;
          const pts: Point[] = [
            [part + s * 0.001, 0.118 + d, 0.09 - d],
            [part * 0.65 + s * 0.047, 0.115 + d * 0.85 + asym, 0.119 - d * 0.67],
            [s * (0.097 + d * 0.56), 0.087 + d * 0.7 + asym, 0.101 - d * 0.81],
            [s * (0.121 + d * 0.66), 0.029, 0.068 - d * 0.78],
            [s * (0.131 + d * 0.6 + flick), end * 0.44, 0.059 - d * 0.68],
            [s * (0.129 + d * 0.48 - flick * 0.5), end * 0.75, 0.071 - d * 0.9],
            [s * (0.117 + d * 0.53), end, 0.106 - d],
          ];
          if (!loose) {
            pts[2] = [s * (0.088 + d * 0.36), 0.084 + d * 0.7 + asym, 0.092 - d * 0.81];
            pts[3] = [s * (0.115 + d * 0.33), 0.043, 0.055 - d * 0.75];
            pts.splice(4, 3, [s * 0.125, 0.024, 0.032], [s * 0.123, end * 0.38, 0.012]);
          }
          lock(pts, (0.007 + j * 0.0005) * vol, 0.0085, 0.995);
          if (!distant && j % 2 === 0)
            lock(
              pts.map(([x, y, z]) => [x - s * 0.005, y + 0.002, z + 0.009]),
              0.0017,
              0.0016,
              0.99,
              true,
            );
        }
      }
    }
  }
  if (fringe)
    for (let i = -9; i <= 9; i++) {
      const x = i * 0.011,
        end = (cut === 'French bob' ? 0.056 : 0.074) - 0.013 * (i / 9) ** 2 + 0.003 * Math.sin(i * 4);
      lock(
        [
          [x * 0.66, 0.146, 0.069],
          [x * 0.91, 0.116, 0.111 - 2 * x * x],
          [x, 0.087, 0.135 - 2.7 * x * x],
          [x + 0.003, end, 0.131 - 3 * x * x],
        ],
        0.012,
        0.012,
        0.48,
      );
    }
  if (curly) {
    const afro = cut === 'Afro',
      amount = afro ? 7 : 5;
    for (let row = 0; row < amount; row++) {
      const count = 24 - row * 3;
      for (let i = 0; i < count; i++) {
        const a = ((i + row * 0.5) * tau) / count,
          f = Math.cos(a);
        const phi = T.MathUtils.lerp(-0.09 + 0.45 * f, 1.48, row / (amount - 1));
        const r = 0.13 * Math.cos(phi),
          x = r * Math.sin(a),
          z = -0.014 + r * f;
        const y = 0.026 + 0.166 * Math.sin(phi),
          w = (afro ? 0.048 : 0.031) * puff * (0.97 + 0.13 * Math.sin(i * 43 + row));
        const loop: Point[] = Array.from({ length: 8 }, (_, j) => {
          const b = (tau * j) / 6;
          return [
            x + w * (0.7 * Math.cos(b) + 0.4 * Math.sin(a)),
            y + w * (0.6 * Math.sin(b) + 0.3),
            z + w * (0.32 * Math.sin(b) + f * 0.45),
          ];
        });
        lock(loop, w * 0.69, w * 0.71, 0.55, true);
      }
    }
  }
  if (loose) {
    const length =
      cut === 'French bob' ? 0.134 : cut === 'Bob' ? 0.177 : cut === 'Lob' ? 0.262 : cut === 'Long' ? 0.54 : 0.434;
    const curl = cut === 'Ringlets' ? 0.018 : cut === 'Waves' ? 0.016 : cut === 'Long layers' ? 0.007 : 0;
    // The front locks fall over the shoulders, with the rest behind the neck.
    for (let i = 0; i <= 32; i++) {
      const a = 1.23 + (i * (tau - 2.46)) / 32,
        s = Math.sin(a),
        f = Math.cos(a);
      const front = i < 4 || i > 28;
      const end =
        length *
        (0.96 - 0.12 * s * s + 0.038 * Math.sin(i * 4) + (cut === 'Long layers' ? -0.13 * Math.sin(i * 2) : 0));
      const path: Point[] = [
        [0.068 * s, 0.124, -0.012 + 0.086 * f],
        [0.112 * s, 0.075, -0.014 + 0.124 * f],
      ];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12,
          y = 0.035 - (end + 0.035) * t;
        const shoulder = T.MathUtils.smoothstep(-y, 0.085, 0.228);
        const a2 = t * (cut === 'Ringlets' ? 20 : 8) + i * 0.6;
        const radius = (tucked ? 0.122 : 0.13) + 0.011 * vol + 0.008 * Math.sin(t * Math.PI * 1.4);
        const x = s * (radius - 0.009 * shoulder) + curl * Math.sin(a2) * Math.sqrt(t);
        const back = pack ? 0.242 : c.topStyle === 'Hoodie' ? 0.19 : 0.146;
        const z = T.MathUtils.lerp(
          -0.017 + (radius + 0.007) * f,
          front ? 0.164 + 0.008 * Math.sin(i) : -back - 0.026 * Math.abs(f),
          shoulder,
        );
        path.push([x, y, z + curl * Math.cos(a2) * t]);
      }
      lock(path, 0.023 * vol, 0.022 * vol, bob ? 0.6 : 0.98);
      if (!distant && i % 2 === 0)
        lock(
          path.map(([x, y, z]) => [x + s * 0.018, y - 0.005, z + 0.017 * f]),
          0.003,
          0.003,
          0.98,
          true,
        );
    }
  }
  if (is('Bun', 'Double buns')) {
    for (const s of cut === 'Bun' ? [0] : [-1, 1]) {
      const x = s * 0.115,
        y = hat ? 0.023 : 0.14,
        z = hat ? -0.154 : -0.097;
      oval(locks, base, x, y, z, 0.071 * vol, 0.069 * vol, 0.066 * vol);
      for (let i = 0; i < 9; i++)
        lock(
          Array.from({ length: 10 }, (_, j) => {
            const a = j * 0.7 + i * 0.6,
              r = 0.066 * vol * Math.sin(((i + 1) * Math.PI) / 10);
            return [x + r * Math.sin(a), y + (0.014 * (i - 4) + 0.013 * Math.cos(a)) * vol, z + r * Math.cos(a)];
          }),
          0.017,
          0.017,
          0.7,
          true,
        );
    }
  }
  if (is('High pony', 'Ponytail', 'Braided pony', 'Twin braids')) {
    const twin = cut === 'Twin braids',
      braid = twin || cut === 'Braided pony';
    for (const s of twin ? [-1, 1] : [0]) {
      const y = !hat && cut === 'High pony' ? 0.117 : twin ? -0.031 : 0.022;
      const origin: Point = [s * 0.119, y, twin ? -0.028 : -0.146];
      oval(locks, metal, ...origin, 0.046, 0.041, 0.041);
      const count = braid ? 3 : 11;
      for (let i = 0; i < count; i++) {
        const path: Point[] = Array.from({ length: 33 }, (_, j) => {
          const t = j / 32,
            a = (i * tau) / count + (braid ? t * 21 : t * 3);
          const factor = Math.sin(Math.PI * t) ** 0.6,
            r = (braid ? 0.016 : 0.034) * vol * (0.47 + 0.53 * factor);
          const x = origin[0] + s * 0.041 * factor + Math.cos(a) * r;
          const h = y - (twin ? 0.362 : 0.51) * t + (braid ? 0 : 0.083 * Math.sin(Math.min(1, t * 2.5) * Math.PI));
          const z = twin
            ? -0.028 + 0.2 * T.MathUtils.smoothstep(t, 0, 0.6)
            : -0.146 - 0.115 * Math.min(1, t * 4) - 0.035 * factor;
          return [x, h, z + Math.sin(a * (braid ? 2 : 1)) * r * 0.88];
        });
        lock(path, braid ? 0.015 : 0.02, braid ? 0.015 : 0.021, 0.96);
      }
    }
  }
  batch(locks);
  return locks;
}
