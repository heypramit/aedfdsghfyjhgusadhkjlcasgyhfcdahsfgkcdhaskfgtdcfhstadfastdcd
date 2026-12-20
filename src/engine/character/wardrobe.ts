import * as T from 'three';
import type { CharacterConfig } from '../../types/game';
import { worn } from '../../data/character';
import {
  batch,
  box,
  contour,
  fabric,
  group,
  line,
  material,
  mesh,
  oval,
  shape,
  surface,
  tau,
  tint,
  type Mat,
  type Point,
  type Section,
} from './shapes';
import { bags, wrist } from './accessories';

export type Flex = (sway: number, drag: number, stride: number, pose: number, dt: number) => void;

// Keep the neckline / waistband pinned. Blend displacement smoothly from
// the seam to the free edge, always sampling the unmodified rest shape.
export function flexible(m: T.Mesh, hem: number, pin: number, amount: number): Flex {
  m.userData.flex = true;
  const p = m.geometry.getAttribute('position') as T.BufferAttribute;
  const rest = p.array.slice(),
    weights = new Float32Array(p.count);
  const active: number[] = [];
  for (let i = 0; i < p.count; i++) {
    weights[i] = 1 - T.MathUtils.smoothstep(p.getY(i), hem, pin);
    if (weights[i] > 0) active.push(i);
  }
  return (sway, drag) => {
    if (!active.length) return;
    for (const i of active) {
      const k = weights[i],
        x = rest[3 * i],
        y = rest[3 * i + 1],
        z = rest[3 * i + 2];
      const side = Math.sin(x * 15);
      const wind = amount * (drag + sway * 0.26 * Math.sin(28 * x + 11 * y));
      p.setXYZ(i, x + k * amount * sway, y + k * (Math.abs(wind) * 0.24 + side * sway * 0.15), z - k * wind);
    }
    p.needsUpdate = true;
  };
}

// A closed grid of coupled springs supports the denser pleats. Node motion
// propagates down the fabric from the pinned waist, with the legs pushing
// outwards on each stride and gravity restoring the hanging shape.
const columns = 32,
  rows = 10,
  detail = 3;
function drape(
  panel: T.Mesh,
  hem: number,
  stiffness: number,
  legs: { leg: T.Group; knee: T.Group }[],
  hip: number,
): Flex {
  // Approximate each leg by overlapping spheres from hip to shin. These
  // follow the animated joints, including knee lift between foot strikes.
  const colliders = legs.flatMap(() => Array.from({ length: 16 }, () => new T.Vector4()));
  function fitLegs() {
    let k = 0;
    for (const { leg, knee } of legs) {
      const thigh = leg.rotation.x,
        shin = thigh + knee.rotation.x;
      const y = leg.position.y,
        z = leg.position.z,
        x = leg.position.x;
      for (let j = 0; j < 16; j++) {
        const upper = (Math.min(8, j) * 0.389) / 8,
          lower = (Math.max(0, j - 8) * 0.374) / 8;
        const radius = j < 8 ? Math.max(0.115, hip * 0.62) - j * 0.0047 : 0.084 - 0.002 * (j - 8);
        colliders[k++].set(
          x,
          y - upper * Math.cos(thigh) - lower * Math.cos(shin),
          z - upper * Math.sin(thigh) - lower * Math.sin(shin),
          radius,
        );
      }
    }
  }
  function limit(x: number, y: number, z: number, front: boolean) {
    let result = z;
    for (const c of colliders) {
      const dx = c.x - x,
        dy = c.y - y;
      if (Math.abs(dy) > c.w || Math.abs(dx) > c.w) continue;
      const r = c.w * c.w - dy * dy - dx * dx;
      if (r <= 0) continue;
      const width = Math.sqrt(r);
      result = front ? Math.max(result, c.z + width) : Math.min(result, c.z - width);
    }
    return result;
  }
  panel.userData.flex = true;
  const attr = panel.geometry.getAttribute('position') as T.BufferAttribute;
  const rest = attr.array.slice();
  const corrections = new Float32Array(attr.count);
  const smooth = new Float32Array(attr.count);
  const count = columns * (rows + 1);
  const displacement = new Float32Array(count),
    velocity = new Float32Array(count);
  const boundary = new Float32Array(count);
  const index = (i: number, j: number) => j * columns + ((i + columns) % columns);
  const lerp = T.MathUtils.lerp;
  return (sway, drag, stride, pose, dt) => {
    const steps = Math.max(1, Math.ceil(dt * 120)),
      h = dt / steps;
    for (let j = 0; j < rows; j++) {
      const y = lerp(hem, 1.004, j / rows);
      for (let i = 0; i < columns; i++) {
        const a = (i / columns - 0.5) * tau;
        const side = Math.sin(a),
          front = Math.cos(a);
        const reach = (0.88 - y) * stride * Math.sign(side);
        const knee = Math.max(0, reach * front);
        boundary[index(i, j)] =
          Math.min(0.104, Math.max(0, knee * 0.46 - 0.023)) * Math.min(1, Math.abs(side) * 4);
      }
    }
    // Semi-implicit integration with a unilateral constraint at each knee.
    for (let step = 0; step < steps; step++) {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const k = index(i, j),
            x = displacement[k],
            free = 1 - j / rows;
          const laplacian =
            displacement[index(i - 1, j)] +
            displacement[index(i + 1, j)] +
            displacement[index(i, Math.max(0, j - 1))] +
            displacement[index(i, j + 1)] -
            4 * x;
          const ripple = (sway * Math.sin(i * 1.77) + drag * Math.cos(i * 1.42)) * 0.4 * free;
          const force = stiffness * laplacian + 100 * (ripple - x) - 13 * velocity[k];
          velocity[k] += h * force;
        }
      for (let k = 0; k < columns * rows; k++) {
        const x = displacement[k] + h * velocity[k];
        if (x < boundary[k]) velocity[k] = Math.max(0, velocity[k]);
        displacement[k] = Math.max(boundary[k], x);
      }
    }
    fitLegs();
    for (let j = 0; j <= rows * detail; j++)
      for (let i = 0; i <= columns * detail; i++) {
        const p = j * (columns * detail + 1) + i,
          u = i / detail,
          v = j / detail;
        const a = Math.floor(u),
          b = Math.min(rows - 1, Math.floor(v));
        const sample = (row: number) => lerp(displacement[index(a, row)], displacement[index(a + 1, row)], u - a);
        const push = lerp(sample(b), sample(b + 1), v - b);
        const x = rest[p * 3],
          y = rest[p * 3 + 1],
          z = rest[p * 3 + 2];
        const weight = 1 - T.MathUtils.smoothstep(y, hem, 0.965);
        const lift = Math.max(0, 0.88 - y) * pose;
        const side = x / Math.max(0.16, Math.hypot(x, z));
        const spread = Math.abs(stride) * Math.max(0, 0.9 - y);
        const extension = push + 0.073 * spread;
        const dx = x + weight * (sway + side * extension * 0.22);
        const dy = y + weight * (extension * 0.26 + side * sway * 0.15) + lift * (z > 0 ? 1.3 : 0.68);
        const dz =
          z +
          weight * (Math.tanh(z * 16) * extension - drag + side * stride * (0.91 - y) * 0.19) +
          lift * (z > 0 ? 1.15 : 0.62);
        attr.setXYZ(p, dx, dy, dz);
        corrections[p] = limit(dx, dy, dz, z > 0) - dz;
      }
    // Spread a contact over neighbouring folds, preserving the minimum
    // clearance at the impact point and the stitched edge at the waist.
    const n = columns * detail,
      d = rows * detail;
    for (let pass = 0; pass < 6; pass++) {
      for (let j = 0; j < d; j++)
        for (let i = 0; i <= n; i++) {
          const k = j * (n + 1) + i;
          const sum =
            corrections[i === 0 ? k + n - 1 : k - 1] +
            corrections[i === n ? k - n + 1 : k + 1] +
            corrections[j === 0 ? k : k - n - 1] +
            corrections[k + n + 1];
          smooth[k] =
            rest[3 * k + 2] > 0 ? Math.max(corrections[k], sum * 0.245) : Math.min(corrections[k], sum * 0.245);
        }
      corrections.set(smooth);
    }
    for (let i = 0; i < attr.count; i++) attr.setZ(i, attr.getZ(i) + corrections[i]);
    attr.needsUpdate = true;
    panel.geometry.computeVertexNormals();
  };
}

export function outfit(
  rig: T.Group,
  body: T.Group,
  c: CharacterConfig,
  skin: Mat,
  metal: Mat,
  leather: Mat,
  flex: Flex[],
) {
  const female = c.frame === 'Feminine',
    male = c.frame === 'Masculine';
  const style = c.topStyle,
    is = (...names: string[]) => names.includes(style);
  const dress = is('Dress'),
    shortSleeves = is('Polo', 'T-Shirt', 'Blouse', 'Dress', 'Wrap top');
  const crowd = !!rig.userData.crowd;
  const lapel = is('Overshirt', 'Jacket', 'Cardigan', 'Coat', 'Suit', 'Blazer', 'Vest');
  const collar = is('Overshirt', 'Polo', 'Shirt', 'Suit', 'Blazer', 'Coat');
  const skirt = dress || ['Pleated skirt', 'Midi skirt'].includes(c.bottomStyle ?? '');
  const fit = c.fit === 'Relaxed' ? 1.09 : c.fit === 'Tailored' ? 0.96 : 1;
  // Shoulder span, hip width, waist ease and sleeve thickness are independent.
  const [shoulders, pelvis, middle, bulk] = {
    Slim: [0.92, 0.92, 0.91, 0.87],
    Average: [1, 1, 1, 1],
    Athletic: [1.1, 1.01, 0.94, 1.13],
    Broad: [1.15, 1.1, 1.04, 1.12],
    Stocky: [1.065, 1.16, 1.1, 1.14],
    Full: [1.09, 1.22, 1.15, 1.16],
  }[c.bodyBuild ?? 'Average'];
  const w =
    (female ? 0.19 : male ? 0.224 : 0.204) *
    shoulders *
    T.MathUtils.clamp((c.shoulderWidth ?? 100) / 100, 0.89, 1.15);
  const hip = (female ? 0.184 : male ? 0.179 : 0.173) * pelvis;
  const waist =
    hip *
    (female ? 0.84 : male ? 1.015 : 0.97) *
    fit *
    middle *
    T.MathUtils.clamp((c.waistWidth ?? 100) / 100, 0.88, 1.14);
  const d = (female ? 0.134 : 0.133) * fit;
  const cutFabric = (color: string, pattern: CharacterConfig['topPattern'], accent?: string) =>
    crowd ? material(color, 0.9) : fabric(color, pattern, accent);
  const accent = c.accentColor ?? '#f1dfbd';
  const cloth = cutFabric(c.topColor, c.topPattern, accent),
    rib = material(tint(c.topColor, 0.76), 0.9);
  const pants = cutFabric(c.bottomColor, c.bottomStyle === 'Jeans' || !c.bottomStyle ? 'Denim' : 'Plain');
  const hem = material(tint(c.bottomColor, 0.7)),
    inset = material(accent, 0.81);
  const shoes = material(c.shoeColor, 0.48),
    sole = material(tint(c.shoeColor, 0.56), 0.83);
  const boot = c.shoeStyle === 'Boots' || c.shoeStyle === 'High tops',
    flats = c.shoeStyle === 'Ballet flats';
  const casual = !c.shoeStyle || ['Trainers', 'High tops'].includes(c.shoeStyle);
  const hemY = is('Coat') ? 0.758 : dress ? 0.99 : skirt ? 0.976 : 0.875;
  const poof = is('Puffer') ? 1.11 : is('Bomber') ? 1.06 : 1;
  const profile: Section[] = [
    [hemY, hip * (dress ? 1 : 1.12) * Math.max(1, fit), (dress ? 0.142 : 0.155) * Math.max(1, fit)],
    [hemY + 0.017, hip * (dress ? 1 : 1.12) * Math.max(1, fit), (dress ? 0.142 : 0.155) * Math.max(1, fit)],
    [hemY + 0.048, hip * (dress ? 0.97 : 1.1) * Math.max(1, fit), (dress ? 0.139 : 0.149) * Math.max(1, fit)],
    [1.056, waist * 1.02, 0.119 * fit * middle],
    [1.091, waist, 0.12 * fit * middle],
    [1.15, (waist + w * fit * 0.93) * 0.51, d * 0.93 * Math.sqrt(middle)],
    [1.21, w * 0.93 * fit, d, 0.006],
    [1.264, w * 0.98 * fit, d, 0.011],
    [1.336, w * 1.05, d * 0.9, 0.004],
    [1.379, w, 0.099],
    [1.407, w * 0.67, 0.084],
    [1.426, 0.069, 0.071],
    [1.43, 0.01, 0.01],
  ];
  const torso = mesh(
    body,
    surface(crowd ? 14 : 64, crowd ? 12 : 48, (u, t) => {
      const [y, r, depth, z] = contour(profile, t),
        a = (u - 0.5) * tau;
      const puff = is('Puffer') ? 0.045 * Math.sin(y * 77) : 0;
      const fold = 0.018 * Math.cos(12 * a + y * 8) + 0.008 * Math.sin(19 * a - y * 11) + puff;
      return [r * Math.sin(a) * (poof + fold), y, depth * Math.cos(a) * (poof + fold) + z];
    }),
    cloth,
  );
  torso.name = 'Torso';
  if (!crowd) flex.push(flexible(torso, hemY, 1.134, is('Coat') ? 0.57 : 0.18));
  shape(body, skin, [
    [1.355, 0.083, 0.079],
    [1.437, 0.061, 0.062],
    [1.556, 0.064, 0.069],
    [1.603, 0.075, 0.07],
  ]);
  if (lapel || is('Wrap top')) {
    const triangle = surface(
      12,
      18,
      (u, t) => {
        const x = (u - 0.5) * t * 0.205,
          y = 1.117 + t * 0.295;
        return [x, y, d + 0.025 - 0.053 * t ** 4 - 0.9 * x * x];
      },
      false,
    );
    const under = mesh(body, triangle, inset);
    under.material.side = T.DoubleSide;
    for (const s of [-1, 1]) {
      line(
        body,
        rib,
        [
          [0.091 * s, 1.401, 0.093],
          [0.08 * s, 1.343, d + 0.018],
          [0.047 * s, 1.226, d + 0.029],
          [0, 1.113, d + 0.027],
          [0.003 * s, 0.985, 0.14],
        ],
        is('Cardigan') ? 0.014 : 0.009,
      );
    }
    if (is('Suit')) {
      line(
        body,
        leather,
        [
          [0, 1.394, d - 0.008],
          [0, 1.32, d + 0.023],
          [0, 1.14, d + 0.033],
        ],
        0.019,
      );
    }
    if (is('Wrap top'))
      line(
        body,
        rib,
        [
          [0.106, 1.389, 0.093],
          [0, 1.242, d + 0.035],
          [-waist * 0.84, 1.083, 0.08],
        ],
        0.012,
      );
  }
  if (collar) {
    for (const s of [-1, 1]) {
      const v = box(body, is('Shirt', 'Polo') ? rib : inset, 0.061 * s, 1.369, 0.12, 0.058, 0.093, 0.013, 0.006);
      v.rotation.set(-0.58, 0.19 * s, 0.38 * s);
    }
  }
  if (is('Shirt', 'Polo', 'Blouse', 'Cardigan', 'Coat', 'Suit', 'Vest', 'Blazer')) {
    for (let i = 0; i < (is('Polo') ? 2 : lapel ? 3 : 6); i++) {
      const y = (lapel ? 1.112 : 1.342) - i * 0.071;
      oval(body, metal, 0.004, y, lapel ? d + 0.021 : y > 1.18 ? d + 0.018 : 0.136, 0.008, 0.008, 0.005);
    }
  }
  if (is('Bomber', 'Puffer', 'Jacket', 'Coat')) {
    line(
      body,
      metal,
      [
        [0, lapel ? 1.117 : 1.416, lapel ? d + 0.026 : 0.087],
        [0, lapel ? 1.05 : 1.264, d * poof + 0.02],
        [0, Math.max(hemY + 0.05, 1), 0.138 * poof],
      ],
      0.003,
    );
    for (const s of [-1, 1])
      line(
        body,
        rib,
        [
          [0.086 * s, 1.067, 0.117],
          [0.152 * s, 0.976, 0.09],
        ],
        0.009,
      );
  }
  if (is('Henley')) {
    box(body, rib, 0, 1.288, d + 0.01, 0.038, 0.151, 0.013);
    for (let i = 0; i < 3; i++) oval(body, inset, 0, 1.329 - i * 0.044, d + 0.021, 0.008, 0.008, 0.004);
  }
  if (is('Bomber')) {
    shape(body, rib, [
      [hemY - 0.003, hip * 1.2, 0.168],
      [hemY + 0.042, hip * 1.2, 0.168],
    ]);
    for (const s of [-1, 1])
      line(
        body,
        inset,
        [
          [s * 0.11, 1.385, 0.08],
          [s * 0.192, 1.366, 0.074],
          [s * w, 1.33, 0.07],
        ],
        0.009,
      );
  }
  if (is('Overshirt')) {
    for (const s of [-1, 1]) {
      box(body, rib, 0.118 * s, 1.224, d - 0.009, 0.094, 0.093, 0.021, 0.009);
      box(body, cloth, 0.118 * s, 1.265, d + 0.004, 0.106, 0.035, 0.017, 0.006);
      oval(body, metal, 0.118 * s, 1.261, d + 0.016, 0.006, 0.006, 0.004);
    }
  }
  if (is('Henley', 'Bomber', 'Turtleneck', 'Jumper', 'T-Shirt', 'Hoodie')) {
    const high = is('Turtleneck');
    shape(
      body,
      rib,
      [
        [1.392, 0.106, 0.096],
        [1.413, 0.097, 0.093],
        [high ? 1.497 : 1.43, 0.079, 0.078],
        [high ? 1.5 : 1.431, 0.059, 0.064],
      ],
      0.017,
    );
  }
  if (is('Hoodie')) {
    oval(body, cloth, 0, 1.34, -0.128, 0.187, 0.15, 0.091);
    box(body, cloth, 0, 1.022, 0.114, 0.217, 0.112, 0.049, 0.02);
    for (const s of [-1, 1]) {
      line(
        body,
        inset,
        [
          [s * 0.059, 1.413, 0.066],
          [s * 0.061, 1.328, d + 0.011],
          [s * 0.048, 1.205, d + 0.024],
        ],
        0.004,
      );
      box(body, metal, s * 0.048, 1.202, d + 0.024, 0.01, 0.023, 0.01);
    }
  }
  if (worn(c).includes('Scarf')) {
    const knit = cutFabric(c.accessoryColor ?? '#764444', 'Rib knit');
    shape(
      body,
      knit,
      [
        [1.359, 0.118, 0.12],
        [1.394, 0.148, 0.135],
        [1.428, 0.129, 0.124],
        [1.464, 0.127, 0.119],
        [1.473, 0.075, 0.072],
      ],
      0.026,
    );
    const tail = mesh(
      body,
      surface(crowd ? 6 : 16, crowd ? 5 : 22, (u, t) => {
        const a = u * tau;
        return [
          0.08 - 0.04 * t + 0.043 * Math.sin(a),
          1.008 + 0.389 * t,
          0.183 + 0.014 * Math.cos(a) - 0.062 * t ** 8,
        ];
      }),
      knit,
    );
    if (!crowd) flex.push(flexible(tail, 1.008, 1.361, 0.36));
  }
  bags(body, c, metal, leather, w * fit, d * poof);
  const joints = [];
  for (const s of [-1, 1]) {
    const arm = group(body, s * Math.max(w, waist * 0.95), 1.341, 0),
      elbow = group(arm, 0, -0.278, 0);
    const r = (female ? 0.064 : 0.07) * bulk * fit * poof;
    const forearmRadius = shortSleeves ? Math.min(0.068, r * 0.83) : r;
    const sleeve = is('Vest') ? inset : cloth;
    shape(
      arm,
      sleeve,
      [
        [shortSleeves ? -0.152 : -0.292, r * 0.79, r * 0.83],
        [shortSleeves ? -0.134 : -0.257, r * 0.82, r * 0.89],
        [-0.124, r * 0.98, r * 1.04],
        [-0.049, r * 1.12, r * 1.21],
        [0.013, r, r * 1.07],
        [0.046, r * 0.75, r * 0.81],
        [0.064, r * 0.36, r * 0.39],
        [0.066, 0.001, 0.001],
      ],
      0.027,
    );
    if (shortSleeves)
      shape(arm, skin, [
        [-0.301, forearmRadius * 0.66, forearmRadius * 0.74],
        [-0.268, forearmRadius * 0.74, forearmRadius * 0.79],
        [-0.127, r * 0.76, r * 0.79],
      ]);
    oval(
      elbow,
      shortSleeves ? skin : sleeve,
      0,
      0,
      0,
      forearmRadius * 0.72,
      forearmRadius * 0.8,
      forearmRadius * 0.76,
    );
    shape(
      elbow,
      shortSleeves ? skin : sleeve,
      [
        [-0.26, 0.035, 0.037],
        [-0.209, 0.041, 0.043],
        [-0.118, forearmRadius * 0.762, forearmRadius * 0.8],
        [-0.044, forearmRadius * 0.81, forearmRadius * 0.83],
        [0.021, forearmRadius * 0.73, forearmRadius * 0.78],
      ],
      shortSleeves ? 0 : 0.02,
    );
    if (!shortSleeves)
      shape(elbow, rib, [
        [-0.242, 0.044, 0.045],
        [-0.205, 0.046, 0.048],
      ]);
    if (crowd) oval(elbow, skin, 0, -0.311, 0, 0.043, 0.077, 0.047);
    else wrist(elbow, s, c, metal, leather, skin);
    const leg = group(rig, s * hip * 0.492, 0.86, 0),
      knee = group(leg, 0, -0.389, 0);
    const shorts = c.bottomStyle === 'Shorts' || skirt,
      wide = c.bottomStyle === 'Wide leg';
    const radius = hip * 0.51,
      legMat = skirt ? skin : pants;
    oval(leg, legMat, 0, -0.004, 0, radius, 0.116, 0.112);
    const trouser = shape(
      leg,
      legMat,
      [
        [-0.402, 0.061, 0.065],
        [-0.346, 0.065, 0.073],
        [-0.203, radius * 0.91, 0.091],
        [-0.133, radius, 0.099],
        [-0.032, radius, 0.114],
        [0.058, radius * 0.95, 0.104],
      ],
      0.012,
    );
    if (!skirt && shorts)
      shape(leg, skin, [
        [-0.407, 0.059, 0.061],
        [-0.349, 0.062, 0.068],
        [-0.23, 0.073, 0.078],
      ]);
    if (shorts && !skirt) {
      trouser.geometry.scale(1, 0.69, 1);
    }
    if (c.bottomStyle === 'Cargos' && !skirt) {
      box(leg, pants, s * 0.078, -0.217, 0, 0.056, 0.148, 0.136, 0.018);
      box(leg, hem, s * 0.106, -0.18, 0, 0.012, 0.035, 0.146);
    }
    const lower = shorts ? skin : pants;
    oval(knee, lower, 0, 0, 0, 0.062, 0.068, 0.067);
    const end = shorts ? 0.039 : wide ? 0.083 : 0.054;
    shape(
      knee,
      lower,
      [
        [-0.381, end, end],
        [-0.339, end, 0.007 + end],
        [-0.325, end * 1.03, 0.008 + end],
        [-0.228, wide ? 0.077 : 0.053, wide ? 0.082 : 0.06, -0.009],
        [-0.127, wide ? 0.072 : 0.064, 0.073, -0.01],
        [-0.071, 0.065, 0.071],
        [0.019, 0.061, 0.066],
      ],
      shorts ? 0 : 0.02,
    );
    if (!shorts) {
      line(
        knee,
        hem,
        [
          [s * 0.062, 0, 0],
          [s * 0.066, -0.145, 0],
          [s * end, -0.365, 0],
        ],
        0.0024,
      );
    }
    const foot = group(knee, 0, -0.374, 0);
    foot.scale.set(1.16, 1, 1.08);
    // Separate heel, tapered toe box, welt, tongue and laces.
    const outline = (mat: Mat, levels: Section[]) => {
      mesh(
        foot,
        surface(crowd ? 10 : 40, levels.length - 1, (u, t) => {
          const [y, rx, rz, z] = contour(levels, t),
            a = (u - 0.5) * tau;
          const toe = Math.cos(a);
          const round = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.75);
          return [
            rx * round(Math.sin(a)) * (1 + toe * 0.1),
            y + 0.009 * Math.max(0, toe) ** 4,
            z + rz * round(toe),
          ];
        }),
        mat,
      );
    };
    outline(casual ? inset : sole, [
      [-0.096, 0.002, 0.002, 0.042],
      [-0.095, 0.06, 0.119, 0.041],
      [-0.091, 0.065, 0.125, 0.041],
      [-0.074, 0.066, 0.126, 0.041],
      [-0.07, 0.062, 0.12, 0.041],
    ]);
    outline(shoes, [
      [-0.072, 0.064, 0.124, 0.041],
      [-0.058, 0.065, 0.124, 0.041],
      [-0.044, 0.064, 0.117, 0.036],
      [-0.034, 0.061, 0.102, 0.025],
      [-0.021, 0.058, 0.077, 0.002],
      [0.003, 0.056, 0.067, -0.006],
      [boot ? 0.105 : flats ? 0.005 : 0.026, 0.058, 0.063, -0.006],
      [boot ? 0.113 : flats ? 0.006 : 0.032, 0.047, 0.048, -0.005],
    ]);
    if (flats) oval(foot, skin, 0, 0.002, -0.004, 0.048, 0.021, 0.056);
    if (boot)
      shape(foot, sole, [
        [0.089, 0.061, 0.066, -0.005],
        [0.108, 0.063, 0.068, -0.005],
        [0.119, 0.056, 0.061, -0.005],
      ]);
    if (casual && !crowd) {
      for (let k = 0; k < 5; k++) {
        const y = 0.018 - k * 0.012,
          z = 0.055 + k * 0.013;
        line(
          foot,
          inset,
          [
            [-0.033, y, z],
            [0, y + 0.005, z + 0.009],
            [0.033, y, z],
          ],
          0.0032,
        );
      }
      line(
        foot,
        sole,
        [
          [0.061 * s, -0.019, -0.038],
          [0.063 * s, -0.048, 0.035],
          [0.062 * s, -0.047, 0.098],
        ],
        0.004,
      );
    } else if (!boot) {
      line(
        foot,
        sole,
        [
          [-0.05, -0.023, 0.064],
          [0, -0.018, 0.087],
          [0.05, -0.023, 0.064],
        ],
        0.005,
      );
    }
    for (const obj of [arm, elbow, leg, knee, foot]) batch(obj);
    joints.push({ s, arm, elbow, leg, knee, foot });
  }
  if (skirt) {
    const y = c.bottomStyle === 'Midi skirt' ? 0.285 : dress ? 0.492 : 0.559;
    const pleats = c.bottomStyle === 'Pleated skirt';
    const panel = mesh(
      rig,
      surface(crowd ? 20 : columns * detail, crowd ? 8 : rows * detail, (u, t) => {
        const a = (u - 0.5) * tau;
        const r =
          hip * 1.04 +
          0.128 * (1 - t) ** 1.52 +
          (pleats ? 0.016 : 0.008) * Math.cos(a * (pleats ? 24 : 12)) * (1 - 0.78 * t);
        return [Math.sin(a) * r, y + (1.004 - y) * t, Math.cos(a) * r * 0.78];
      }),
      dress ? cloth : pants,
    );
    panel.name = 'Skirt';
    panel.material.side = T.DoubleSide;
    if (!crowd) flex.push(drape(panel, y, pleats ? 168 : dress ? 94 : 128, joints, hip));
  } else {
    shape(rig, pants, [
      [0.854, hip * 0.85, 0.05],
      [0.876, hip * 0.94, 0.088],
      [0.921, hip, 0.122],
      [0.99, hip * 0.92, 0.12],
    ]);
  }
  batch(body);
  return joints;
}
