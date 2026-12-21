import * as T from 'three';
import { batch, box, group, material, mesh, oval, ring } from './character/shapes';

// Everything beyond the window moves in world space, so the pillars, hedges,
// boats and headland pass at different apparent speeds in the cabin camera.
export function coastScenery(parent: T.Group) {
  const g = group(parent);
  g.userData.crowd = true;
  const cream = material('#fff6da'),
    slate = material('#4b6169'),
    wood = material('#694e3d'),
    leaf = material('#578244'),
    pine = material('#254e40'),
    grass = material('#80a952'),
    dark = material('#26383b'),
    green = material('#417776'),
    gold = material('#f6bb54'),
    surf = material('#94ddd8');
  const clay = material('#ac5738');
  for (let i = 0; i < 29; i++) {
    const x = i * 16 - 42;
    oval(g, green, x, -1, 73 + 5 * Math.cos(i), 28, 7 + 3 * Math.sin(i * 0.7), 11);
    oval(g, i % 3 === 0 ? grass : leaf, x + 7, -1, 59 + 3 * Math.cos(i * 6.7), 14, 4 + 3 * Math.cos(i * 0.87), 7);
    for (let j = 0; j < 3; j++)
      oval(g, cream, x + j * 3, 9 + 2 * Math.sin(i * 2.1) + Math.sin(j * 2), 51, 3.8, 1.25, 3);
    if (x < 112) {
      box(g, slate, x, 0, 30, 3.2, 0.7, 1.15);
      box(g, cream, x, 0.32, 30, 3.7, 0.2, 1.4);
      box(g, wood, x, 2.1, 30, 0.08, 4, 0.08);
      const sail = new T.Shape();
      sail.moveTo(0.13, 0.65);
      sail.lineTo(1.9, 0.65);
      sail.lineTo(0.13, 4);
      sail.closePath();
      mesh(g, new T.ExtrudeGeometry(sail, { depth: 0.04, bevelEnabled: false }), i % 2 ? cream : gold, x, 0, 30);
      for (let j = 0; j < 14; j++)
        box(g, surf, x + j, 0.025, 22 + (j % 6) * 3, 1.2 + 0.6 * Math.cos(j), 0.035, 0.12);
    } else {
      oval(g, grass, x, -0.7, 32, 19, 2 + Math.sin(i), 12);
      for (let j = 0; j < 5; j++) {
        box(g, wood, x + 3 * j, 2, 26, 0.25, 3.5, 0.25);
        mesh(
          g,
          new T.ConeGeometry(1.9, 5 + Math.cos(j * 2), 8),
          j % 2 ? pine : leaf,
          x + 3 * j,
          4 + Math.cos(i + j),
          26,
        );
      }
      box(g, cream, x, 1.7, 17, 5, 3.4, 4);
      for (const side of [-1, 1]) {
        box(g, clay, x, 4.05, 17 + side * 1.04, 5.5, 0.24, 2.68).rotation.x = side * 0.62;
        box(g, slate, x + side * 1.4, 1.8, 14.98, 0.8, 1.25, 0.08);
        box(g, cream, x + side * 1.4, 1.8, 14.91, 0.065, 1.25, 0.05);
      }
      box(g, wood, x, 0.93, 14.98, 0.93, 1.9, 0.09);
      box(g, clay, x - 1.6, 4.95, 17, 0.56, 1.5, 0.54);
    }
    if (Math.abs(x - 325) > 6) {
      box(g, wood, x, 2.6, 5.2, 0.13, 5.2, 0.13);
      box(g, dark, x, 4.82, 5.2, 0.18, 0.14, 1.8);
      for (const side of [-1, 1]) box(g, dark, x + 8, 5.02, 5.2 + side * 0.7, 16, 0.028, 0.03);
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = -20 + i * 5.2;
    if (i % 5 === 2) continue;
    box(g, cream, x, 0.95, 9.79, 1.08, 1.9, 0.06);
    box(g, green, x, 0.93, 9.75, 0.85, 1.8, 0.06);
    box(g, cream, x, 1.4, 9.7, 0.56, 0.48, 0.04);
    box(g, gold, x + 0.26, 0.84, 9.66, 0.08, 0.1, 0.05);
    box(g, cream, x, 2.49, 9.62, 3.6, 0.18, 0.4);
  }
  for (let i = 0; i < 148; i++) {
    const x = i * 2.8 - 20;
    if (Math.abs(x - 325) < 5 || (x > 119 && x < 225)) continue;
    oval(g, i % 2 ? leaf : grass, x, 0.28, 6, 1.68, 0.47 + 0.29 * Math.sin(i * 1.8), 1.18);
  }
  for (let x = 234; x < 296; x += 5) {
    for (const s of [-1, 1]) {
      box(g, slate, x, 2.8, s * 3.95, 0.42, 6, 0.4);
      box(g, gold, x, 2.7, s * 3.71, 0.4, 1.2, 0.1);
    }
  }
  for (let x = -20; x < 389; x += 0.83) box(g, wood, x, 0.25, 0, 0.26, 0.06, 2.88);
  g.userData.crowd = false;
  batch(g);
}

export function carriageTrim(g: T.Group) {
  const wood = material('#895d3c'),
    cream = material('#fff1cc'),
    leather = material('#154947'),
    steel = material('#37494a'),
    teal = material('#26837b');
  for (const sign of [-1, 1]) {
    const x = sign * 1.48;
    box(g, leather, x, 1.22, 0.43, 0.28, 1.62, 1.55, 0.12);
    box(g, teal, x, 1.96, 0.43, 0.31, 0.39, 1.59, 0.12);
    box(g, cream, x - sign * 0.145, 1.91, 0.5, 0.042, 0.42, 0.72);
    box(g, wood, x - sign * 0.29, 1.26, 0.43, 0.14, 0.105, 1.54, 0.035);
    box(g, steel, sign * 1.91, 2, 1.32, 0.082, 1.89, 0.075);
    box(g, steel, 0, 1.99 + sign * 0.864, 1.32, 11, 0.088, 0.076);
    box(g, wood, 0, 1.99 + sign * 0.985, 1.28, 11, 0.136, 0.14);
  }
  box(g, cream, 0, 3.72, 1.46, 11, 1.21, 0.26);
  box(g, wood, 0, 1.085, 0.52, 1.88, 0.105, 1.58, 0.05);
  ring(g, cream, 0.59, 1.31, 0.39, 0.068, 0.02);
  mesh(g, new T.CylinderGeometry(0.13, 0.1, 0.32, 20), cream, 0.445, 1.295, 0.39);
  mesh(g, new T.CylinderGeometry(0.115, 0.115, 0.01, 20), wood, 0.445, 1.46, 0.39);
  box(g, teal, -0.39, 1.19, 0.38, 0.45, 0.066, 0.61).rotation.y = 0.25;
  box(g, cream, -0.39, 1.19, 0.38, 0.439, 0.048, 0.62).rotation.y = 0.25;
}
