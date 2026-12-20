import * as T from 'three';
import { worn } from '../../data/character';
import type { CharacterConfig } from '../../types/game';
import { box, line, material, oval, ring, shape, tau, tint, type Mat, type Point } from './shapes';

export function headwear(head: T.Group, c: CharacterConfig, metal: Mat, leather: Mat) {
  const hat = c.hatStyle,
    extras = worn(c);
  const trim = material('#e9e2d4'),
    pad = material('#231e21', 0.91);
  if (extras.includes('Headphones')) {
    const arc = (r: number): Point[] =>
      Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16 - 0.5) * Math.PI;
        return [Math.sin(a) * r, Math.cos(a) * (r + (hat === 'None' ? 0.046 : 0.067)), 0.006];
      });
    line(head, leather, arc(0.162), 0.013);
    line(head, pad, arc(0.153).slice(3, -3), 0.011);
    line(
      head,
      metal,
      arc(0.165).map(([x, y]) => [x, y, 0.016]),
      0.0023,
    );
    for (const s of [-1, 1]) {
      const x = 0.167 * s;
      box(head, metal, x, 0.018, 0.005, 0.009, 0.055, 0.016, 0.004);
      oval(head, pad, 0.147 * s, -0.019, 0.003, 0.024, 0.057, 0.047);
      oval(head, leather, 0.171 * s, -0.019, 0.003, 0.022, 0.052, 0.043);
      ring(head, metal, 0.185 * s, -0.019, 0.003, 0.035, 0.0024).rotation.y = Math.PI / 2;
      oval(head, leather, 0.19 * s, -0.019, 0.003, 0.009, 0.034, 0.034);
      for (let j = -2; j <= 2; j++)
        box(head, metal, 0.2 * s, -0.019, j * 0.005 + 0.003, 0.002, 0.021 - 0.006 * Math.abs(j), 0.0018);
    }
  }
  if (extras.includes('Hair clips') && c.hairStyle !== 'Bald') {
    for (let i = 0; i < 2; i++) {
      const clip = box(head, metal, -0.106, 0.05 - i * 0.014, 0.113, 0.057, 0.006, 0.007, 0.003);
      clip.rotation.set(0.24, 0.63, 0.46);
    }
  }
  if (hat === 'None') return;
  const fabric = material(c.hatColor, 0.86),
    edge = material(tint(c.hatColor, 0.75));
  if (hat === 'Santa hat') {
    shape(head, fabric, [
      [0.066, 0.156, 0.165],
      [0.17, 0.125, 0.125],
      [0.231, 0.064, 0.069, -0.016],
      [0.258, 0.007, 0.007, -0.02],
    ]);
    oval(head, trim, 0, 0.26, -0.02, 0.042, 0.042, 0.042);
  } else {
    const beret = hat === 'Beret',
      beanie = hat === 'Beanie';
    const crown = oval(
      head,
      fabric,
      beret ? -0.019 : 0,
      0.118,
      -0.005,
      beret ? 0.185 : 0.163,
      beanie ? 0.127 : 0.102,
      0.176,
    );
    crown.rotation.z = beret ? 0.21 : 0;
    if (hat === 'Sun hat') oval(head, fabric, 0, 0.079, 0, 0.261, 0.013, 0.264);
    if (hat === 'Flat cap' || hat === 'Cap')
      oval(head, edge, 0, 0.085, 0.128, 0.136, 0.013, hat === 'Cap' ? 0.14 : 0.082);
    if (hat === 'Cap' || beanie) oval(head, fabric, 0, beanie ? 0.242 : 0.22, 0, 0.016, 0.011, 0.016);
  }
  shape(
    head,
    hat === 'Santa hat' ? trim : edge,
    [
      [0.053, 0.151, 0.156],
      [0.058, 0.163, 0.17],
      [0.092, 0.168, 0.176],
      [0.097, 0.154, 0.165],
    ],
    hat === 'Beanie' ? 0.009 : 0,
    60,
  );
}

export function wrist(hand: T.Group, s: number, c: CharacterConfig, metal: Mat, leather: Mat, skin: Mat) {
  const extras = worn(c);
  oval(hand, skin, 0, -0.303, 0, 0.037, 0.058, 0.044);
  oval(hand, skin, -0.015 * s, -0.304, 0.035, 0.02, 0.039, 0.019).rotation.x = -0.42;
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.017;
    oval(hand, skin, 0, -0.356, z, 0.021, 0.042 - 0.006 * Math.abs(i - 2), 0.0097).rotation.z = -s * 0.13;
    if (i === 1 && extras.includes('Rings'))
      ring(hand, metal, 0, -0.353, z, 0.021, 0.0028).rotation.x = Math.PI / 2;
  }
  if (s === 1 && extras.includes('Watch')) {
    const band = ring(hand, leather, 0, -0.254, 0, 0.041, 0.009);
    band.rotation.x = Math.PI / 2;
    band.scale.z = 1.9;
    const dial = material('#14272c', 0.26),
      hands = material('#fdf6dc');
    oval(hand, metal, 0.042, -0.254, 0.005, 0.009, 0.03, 0.03);
    oval(hand, dial, 0.049, -0.254, 0.005, 0.005, 0.026, 0.026);
    ring(hand, metal, 0.052, -0.254, 0.005, 0.026, 0.0022).rotation.y = 1.57;
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      oval(hand, hands, 0.054, -0.254 + 0.022 * Math.cos(a), 0.005 + 0.022 * Math.sin(a), 0.0014, 0.0014, 0.0014);
    }
    line(
      hand,
      hands,
      [
        [0.055, -0.248, -0.007],
        [0.055, -0.254, 0.005],
        [0.055, -0.239, 0.017],
      ],
      0.0015,
    );
    oval(hand, metal, 0.043, -0.254, 0.036, 0.004, 0.005, 0.004);
  }
  if (s === -1 && extras.includes('Bracelet')) {
    for (let i = 0; i < 18; i++)
      oval(
        hand,
        i % 3 ? metal : leather,
        0.043 * Math.sin((i * tau) / 18),
        -0.257,
        0.043 * Math.cos((i * tau) / 18),
        0.007,
        0.007,
        0.007,
      );
  }
}

export function bags(body: T.Group, c: CharacterConfig, metal: Mat, leather: Mat, w: number, d: number) {
  const extras = worn(c),
    canvas = material(tint(c.accessoryColor ?? '#493838', 1.4), 0.86);
  const thread = material(tint(c.accessoryColor ?? '#493838', 2.6));
  if (extras.includes('Backpack')) {
    const z = -d - 0.085;
    box(body, leather, 0, 1.204, z, 0.341, 0.439, 0.195, 0.068);
    box(body, canvas, 0, 1.119, z - 0.094, 0.289, 0.197, 0.099, 0.045);
    box(body, leather, 0, 1.166, z - 0.142, 0.262, 0.027, 0.01);
    line(
      body,
      metal,
      [
        [-0.125, 1.174, z - 0.148],
        [0, 1.174, z - 0.148],
        [0.125, 1.174, z - 0.148],
      ],
      0.002,
    );
    box(body, metal, 0.096, 1.154, z - 0.153, 0.013, 0.039, 0.005);
    box(body, leather, 0, 1.319, z - 0.099, 0.075, 0.048, 0.008);
    line(
      body,
      leather,
      [
        [-0.048, 1.395, z],
        [0, 1.464, z],
        [0.048, 1.395, z],
      ],
      0.012,
    );
    line(
      body,
      thread,
      [
        [-0.169, 1.133, z - 0.024],
        [-0.155, 1.36, z - 0.024],
        [0, 1.418, z - 0.024],
        [0.155, 1.36, z - 0.024],
        [0.169, 1.133, z - 0.024],
      ],
      0.003,
    );
    for (const s of [-1, 1]) {
      const pts: Point[] = [
        [0.107 * s, 1.376, z],
        [0.137 * s, 1.423, -0.02],
        [w * 0.71 * s, 1.367, d * 0.8],
        [w * 0.7 * s, 1.234, d * 0.92],
        [w * 0.9 * s, 1.124, d * 0.57],
        [w * s, 1.088, -0.064],
        [0.128 * s, 1.047, z],
      ];
      line(body, leather, pts, 0.023);
      line(
        body,
        thread,
        pts.map(([x, y, z]) => [x + s * 0.009, y + 0.009, z + 0.017]),
        0.0025,
      );
      box(body, metal, w * 0.71 * s, 1.232, d * 0.92 + 0.02, 0.047, 0.021, 0.009);
      box(body, canvas, 0.169 * s, 1.116, z, 0.047, 0.167, 0.122, 0.022);
    }
  }
  if (extras.includes('Satchel')) {
    const x = -w * 0.98;
    line(
      body,
      leather,
      [
        [x, 1, -0.05],
        [0.108, 1.389, -d],
        [0.121, 1.422, 0],
        [0.086, 1.362, d],
        [0, 1.256, d + 0.028],
        [x, 1.001, d],
      ],
      0.014,
    );
    box(body, canvas, x, 0.921, d * 0.84, 0.184, 0.183, 0.087, 0.029);
    box(body, leather, x, 0.966, d * 0.84 + 0.044, 0.186, 0.087, 0.022, 0.013);
    box(body, metal, x, 0.925, d * 0.84 + 0.056, 0.031, 0.028, 0.014);
  }
  if (extras.includes('Necklace')) {
    const z = d + 0.033;
    line(
      body,
      metal,
      [
        [-0.074, 1.435, 0],
        [-0.081, 1.376, d * 0.88],
        [0, 1.219, z],
        [0.081, 1.376, d * 0.88],
        [0.074, 1.435, 0],
      ],
      0.003,
    );
    oval(body, metal, 0, 1.208, z, 0.014, 0.018, 0.006);
  }
}
