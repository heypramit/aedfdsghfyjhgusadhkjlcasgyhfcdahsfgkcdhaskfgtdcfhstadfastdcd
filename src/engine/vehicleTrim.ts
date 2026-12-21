import * as T from 'three';
import { group, box, batch, material, mesh, line } from './character/shapes';

let alloy: T.MeshStandardMaterial | undefined;
export function alloyFace() {
  if (alloy) return alloy;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const c = canvas.getContext('2d')!;
  c.translate(80, 80);
  function disc(r: number, tint: string) {
    c.fillStyle = tint;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
  }
  disc(80, '#13181c');
  disc(73, '#b1b4b1');
  disc(68, '#262b31');
  disc(57, '#4b5358');
  for (let i = 0; i < 10; i++) {
    c.rotate(Math.PI / 5);
    c.fillStyle = i % 2 ? '#bec5c8' : '#e7eeef';
    c.beginPath();
    c.moveTo(-6, 11);
    c.lineTo(-10, 69);
    c.lineTo(-1, 69);
    c.lineTo(7, 11);
    c.fill();
  }
  disc(24, '#aaaeb0');
  disc(14, '#222832');
  disc(9, '#aab6bb');
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * 0.4);
    c.fillStyle = '#363633';
    c.fillRect(-2, 16, 5, 5);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return (alloy = new T.MeshStandardMaterial({ map: texture, metalness: 0.45, roughness: 0.37 }));
}

export function bikeTrim(parent: T.Group) {
  const g = group(parent),
    brown = material('#835530'),
    steel = material('#b5c0c0', 0.3, 0.58),
    rubber = material('#293035');
  for (let i = 0; i < 4; i++) box(g, brown, 0, 0.806 + i * 0.069, 0.64, 0.37, 0.014, 0.29);
  box(g, brown, 0, 1.019, 0.64, 0.342, 0.017, 0.265);
  for (let j = -3; j <= 3; j++) box(g, brown, j * 0.05, 0.91, 0.782, 0.012, 0.216, 0.009);
  for (const sign of [-1, 1]) {
    mesh(g, new T.TorusGeometry(0.383, 0.024, 6, 18, 2.16), steel, 0, 0.35, sign * 0.58).rotation.set(
      0.48,
      Math.PI / 2,
      0,
    );
    line(
      g,
      rubber,
      [
        [sign * 0.23, 1.018, 0.43],
        [sign * 0.21, 0.9, 0.4],
        [0, 0.83, 0.33],
        [0, 0.5, 0.58],
      ],
      0.009,
    );
    box(g, rubber, sign * 0.237, 1.025, 0.43, 0.15, 0.049, 0.055);
    box(g, steel, sign * 0.069, 0.743, -0.646, 0.022, 0.024, 0.54);
    line(
      g,
      steel,
      [
        [sign * 0.056, 0.35, -0.58],
        [sign * 0.07, 0.708, -0.86],
        [sign * 0.069, 0.742, -0.646],
      ],
      0.014,
    );
  }
  box(g, material('#da412f'), 0, 0.718, -0.9, 0.127, 0.056, 0.05);
  batch(g);
}

export function bodyTrim(parent: T.Group, w: number, len: number, y: number) {
  const g = group(parent),
    ink = material('#292d30'),
    silver = material('#c6ced4', 0.29, 0.54),
    amber = material('#ff9e28');
  for (const sign of [-1, 1]) {
    const x = sign * (w / 2 + 0.005);
    box(g, silver, x, y - 0.284, 0, 0.023, 0.032, len - 0.52);
    for (const offset of [-0.84, 0.18]) {
      box(g, ink, x, y, offset - 0.11, 0.013, 0.516, 0.012);
      box(g, silver, x, y + 0.153, offset, 0.042, 0.05, 0.192, 0.017);
    }
    box(g, amber, sign * 0.856, y + 0.04, len / 2 + 0.047, 0.061, 0.145, 0.044);
    box(g, silver, sign * 0.66, y + 0.136, len / 2 + 0.068, 0.36, 0.027, 0.027);
    box(g, ink, sign * 0.725, 0.455, len / 2 + 0.153, 0.347, 0.13, 0.026);
    box(g, silver, sign * 0.725, 0.455, len / 2 + 0.167, 0.15, 0.053, 0.013);
  }
  for (const z of [-1, 1]) box(g, silver, 0, 0.354, z * (len / 2 + 0.154), w - 0.055, 0.032, 0.034);
  batch(g);
}
