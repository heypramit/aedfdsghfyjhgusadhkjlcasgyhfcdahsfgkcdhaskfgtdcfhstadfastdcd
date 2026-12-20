import * as T from 'three';
import type { CharacterConfig } from '../../types/game';
import { worn } from '../../data/character';
import {
  group,
  line,
  material,
  mesh,
  oval,
  ring,
  surface,
  tau,
  tint,
  batch,
  type Mat,
  type Point,
  type Section,
} from './shapes';

const bell = (x: number, y: number) => Math.exp(-x * x - y * y);
const shapes = {
  Oval: [1, 1],
  Round: [1.12, 0.94],
  Angular: [1.07, 1.03],
  Heart: [0.89, 0.97],
  Square: [1.17, 1.02],
  Long: [0.96, 1.1],
};
// The head, eyes and grooming share a profile. A flatter front and rounded
// cheeks make the expression readable even at the town camera's scale.
export function face(parent: T.Group, c: CharacterConfig, skin: Mat, gold: Mat, distant: boolean, crowd = false) {
  const male = c.frame === 'Masculine',
    female = c.frame === 'Feminine';
  const [width, length] = shapes[c.faceShape ?? 'Oval'];
  const jaw = width * (male ? 1.04 : female ? 0.96 : 1);
  const square = c.faceShape === 'Square' || c.faceShape === 'Angular';
  const profile: Section[] = [
    [-0.144, 0.008, 0.009, 0.028],
    [-0.139, 0.047 * jaw, 0.058, 0.03],
    [-0.124, (square ? 0.083 : 0.074) * jaw, 0.086, 0.019],
    [-0.103, 0.091 * jaw, 0.102, 0.012],
    [-0.078, 0.105 * (0.34 + 0.66 * jaw), 0.114, 0.006],
    [-0.046, 0.119 * (0.8 + 0.2 * jaw), 0.122, 0.001],
    [-0.009, 0.124, 0.125, -0.001],
    [0.035, 0.125, 0.13, -0.005],
    [0.067, 0.122, 0.129, -0.009],
    [0.103, 0.113, 0.116, -0.013],
    [0.136, 0.09, 0.09, -0.013],
    [0.157, 0.056, 0.058, -0.014],
    [0.169, 0.001, 0.001, -0.014],
  ];
  for (const row of profile) if (row[0] < 0) row[0] *= length;
  function section(y: number) {
    const i = Math.max(
      1,
      profile.findIndex((row) => row[0] >= y),
    );
    const a = profile[i - 1],
      b = profile[i],
      t = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    return [T.MathUtils.lerp(a[1], b[1], t), T.MathUtils.lerp(a[2], b[2], t), T.MathUtils.lerp(a[3]!, b[3]!, t)];
  }
  const front = (x: number, y: number) => {
    const [w, d, z] = section(y);
    return z + d * Math.max(0, 1 - (x / w) ** 2) ** 0.4;
  };
  const skinTone = new T.Color(c.skinColor);
  const blush = skinTone.clone().lerp(new T.Color('#cd593b'), 0.6).multiplyScalar(0.95);
  const beardColor = c.beardColor ?? c.hairColor;
  const beardTone = new T.Color(beardColor);
  const colors: number[] = [];
  const geo = surface(crowd ? 24 : distant ? 40 : 64, crowd ? 16 : distant ? 30 : 50, (u, t) => {
    const angle = (u - 0.5) * tau,
      y = T.MathUtils.lerp(profile[0][0], 0.169, t);
    const [w, d, z] = section(y),
      x = Math.sin(angle) * w,
      f = Math.cos(angle);
    const cheek = f > 0 ? bell((Math.abs(x) - 0.078) / 0.029, (y + 0.045) / 0.016) : 0;
    const stubble =
      c.facialHair === 'Stubble' ? T.MathUtils.smoothstep(-y + 0.055 * (x / 0.116) ** 2, 0.086, 0.101) : 0;
    colors.push(
      ...skinTone
        .clone()
        .lerp(blush, cheek * (female ? 0.69 : 0.45))
        .lerp(beardTone, stubble * 0.39)
        .toArray(),
    );
    return [x, y, z + d * Math.sign(f) * Math.abs(f) ** 0.8];
  });
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const complexion = material('#ffffff', 0.9);
  complexion.vertexColors = true;
  mesh(parent, geo, complexion);
  const dark = material('#241d21', 0.6),
    white = material('#fff8e7'),
    sparkle = material('#fffefa', 0.4);
  const iris = material(c.eyeColor ?? '#583c2e', 0.53);
  const brow = material(tint(c.hairColor, 0.62), 0.88),
    beard = material(beardColor, 0.87);
  const ear = material(tint(c.skinColor, 0.78)),
    shadow = material(tint(c.skinColor, 0.4));
  const lip = material(c.lipColor ?? (female ? '#ae5050' : '#8b493d'));
  const smile = material(tint(c.lipColor ?? '#843b33', 0.49));
  const eyes: T.Group[] = [];
  const hoops = worn(c).includes('Hoops');
  const size = (c.eyeSize ?? 100) / 100;
  const nose = (c.noseSize ?? 100) / 100;
  oval(parent, skin, 0, -0.043, front(0, -0.043) - 0.001, 0.0155 * nose, 0.012 * nose, 0.014 * nose);
  for (const s of [-1, 1]) {
    oval(parent, skin, s * 0.123, -0.024, -0.002, 0.019, 0.029, 0.019);
    oval(parent, ear, s * 0.132, -0.025, 0.009, 0.009, 0.017, 0.009);
    if (hoops) {
      oval(parent, gold, s * 0.13, -0.046, 0.009, 0.006, 0.006, 0.006);
      ring(parent, gold, s * 0.131, -0.064, 0.012, 0.017, 0.0028).rotation.y = s * 0.7;
    }
    const x = 0.051 * s,
      y = -0.01;
    const eye = group(parent, x, y, front(x, y) + 0.001);
    eye.rotation.y = s * 0.33;
    eye.scale.x = size;
    eyes.push(eye);
    const openness = c.expression === 'Cheerful' ? 0.85 : c.expression === 'Focused' ? 0.88 : 1;
    const h = 0.021 * size * openness;
    oval(eye, white, 0, 0, 0, 0.0215, h, 0.005);
    oval(eye, dark, -s * 0.001, 0.001, 0.003, 0.017, h * 1.03, 0.005);
    oval(eye, iris, -s * 0.001, 0, 0.006, 0.014, h * 0.85, 0.004);
    oval(eye, dark, -s * 0.001, 0.002, 0.009, 0.0103, h * 0.72, 0.0026);
    oval(eye, sparkle, -0.005, 0.009, 0.0113, 0.0049, 0.0049, 0.0017);
    if (!distant) oval(eye, sparkle, 0.006, -0.007, 0.0106, 0.0019, 0.0019, 0.001);
    if (female || c.eyeliner) {
      line(
        eye,
        dark,
        [
          [-0.014 * s, h * 0.56, 0.005],
          [0.003 * s, h, 0.004],
          [0.018 * s, h * 0.48, 0.003],
          [0.025 * s, h * 0.68, 0],
        ],
        c.eyeliner ? 0.0031 : 0.0019,
      );
    }
    const arch = c.browStyle === 'Straight' ? 0 : c.browStyle === 'Arched' ? 0.011 : 0.006;
    const thick = c.browStyle === 'Full' ? 0.007 : male ? 0.0055 : 0.004;
    const browPoints: Point[] = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6,
        bx = (0.026 + 0.054 * t) * s;
      const by =
        0.028 + Math.sin(Math.PI * t) * arch + (c.expression === 'Focused' ? 0.016 * (t - 0.5) : -0.004 * t);
      return [bx, by, front(bx, by) + 0.002];
    });
    line(parent, brow, browPoints, thick);
    if (c.freckles)
      for (let k = 0; k < 7; k++) {
        const fx = (0.049 + 0.007 * k) * s,
          fy = -0.044 + 0.006 * Math.sin(k * 2.3 + s);
        oval(parent, shadow, fx, fy, front(fx, fy) + 0.0005, 0.002, 0.0017, 0.001);
      }
    batch(eye);
  }
  const grin =
    c.expression === 'Cheerful'
      ? 0.014
      : c.expression === 'Friendly' || !c.expression
        ? 0.009
        : c.expression === 'Cool'
          ? 0.005
          : 0.001;
  const mouth: Point[] = Array.from({ length: 11 }, (_, i) => {
    const t = i * 0.2 - 1,
      x = t * (c.expression === 'Cheerful' ? 0.036 : 0.03);
    const y = -0.081 * length + grin * t * t + (c.expression === 'Cool' ? 0.005 * t : 0);
    return [x, y, front(x, y) + 0.0025];
  });
  if (c.lipColor || female)
    line(
      parent,
      lip,
      mouth.slice(1, -1).map(([x, y, z]) => [x, y - 0.002, z - 0.001]),
      0.0048,
    );
  line(parent, smile, mouth, c.expression === 'Cheerful' ? 0.0044 : 0.0032);

  // Follow the jaw around the cheeks. Keep a small opening around the lips.
  const style = c.facialHair;
  const full = style === 'Full beard',
    boxed = style === 'Boxed beard',
    goatee = style === 'Goatee';
  if (full || boxed || goatee || style === 'Chin strap') {
    const depth = full ? 0.019 : goatee ? 0.013 : boxed ? 0.009 : 0.005;
    const beardGeo = surface(
      crowd ? 20 : 44,
      crowd ? 9 : 19,
      (u, t) => {
        const a = (u - 0.5) * (goatee ? 0.97 : Math.PI),
          f = Math.cos(a),
          edge = Math.abs(u - 0.5) * 2;
        const top =
          style === 'Chin strap'
            ? -0.125 + 0.101 * edge ** 2
            : goatee
              ? -0.096 + 0.018 * edge
              : -0.098 + 0.083 * edge ** 1.5;
        const y = T.MathUtils.lerp(-0.144, top, t) * length;
        const [w, d, z] = section(y);
        const pad = depth * (0.22 + 0.78 * Math.sin(Math.PI * t ** 0.65)) * (goatee ? 1 - edge ** 3 : 1);
        const chin = depth * (1 - t) * (1 - 0.55 * edge * edge);
        return [Math.sin(a) * (w + pad * 0.62), y - chin, z + d * Math.max(0, f) ** 0.8 + pad];
      },
      false,
    );
    beard.side = T.DoubleSide;
    mesh(parent, beardGeo, beard);
  }
  if (full || boxed || goatee || style === 'Moustache' || style === 'Handlebar') {
    for (const s of [-1, 1]) {
      const curl = style === 'Handlebar';
      const pts: Point[] = [
        [0, -0.062, 0.128],
        [s * 0.015, -0.061, 0.128],
        [s * 0.029, -0.065, 0.123],
        [s * 0.04, curl ? -0.063 : -0.071, 0.116],
      ];
      if (curl) pts.push([s * 0.05, -0.054, 0.116], [s * 0.046, -0.05, 0.117]);
      line(parent, beard, pts, curl ? 0.0075 : boxed ? 0.0055 : 0.0066);
    }
  }
  if (c.glasses !== 'None') {
    const frame = material('#342b2b', 0.36, 0.25);
    for (const s of [-1, 1]) {
      const point = (n: number) => Math.sign(n) * Math.abs(n) ** (c.glasses === 'Round' ? 1 : 0.58);
      const outline: Point[] = Array.from({ length: 32 }, (_, i) => {
        const a = (tau * i) / 32;
        return [
          0.052 * s + 0.043 * point(Math.sin(a)),
          -0.008 + 0.035 * point(Math.cos(a)),
          0.143 - 0.009 * s * Math.sin(a),
        ];
      });
      line(parent, frame, outline, 0.004, true);
      if (c.glasses === 'Sunglasses') {
        const lens = material('#322e37', 0.22, 0.23);
        lens.side = T.DoubleSide;
        mesh(
          parent,
          surface(32, 2, (u, t) => {
            const [x, y, z] = outline[Math.round(u * 32) % 32];
            return [
              T.MathUtils.lerp(0.052 * s, x, t),
              T.MathUtils.lerp(-0.008, y, t),
              T.MathUtils.lerp(0.143, z, t),
            ];
          }),
          lens,
        );
      }
      line(
        parent,
        frame,
        [
          [0.095 * s, -0.008, 0.134],
          [0.123 * s, 0.007, 0.073],
          [0.13 * s, 0.005, -0.018],
        ],
        0.003,
      );
    }
    line(
      parent,
      frame,
      [
        [-0.011, -0.006, 0.143],
        [0, -0.002, 0.146],
        [0.011, -0.006, 0.143],
      ],
      0.003,
    );
  }
  return eyes;
}
