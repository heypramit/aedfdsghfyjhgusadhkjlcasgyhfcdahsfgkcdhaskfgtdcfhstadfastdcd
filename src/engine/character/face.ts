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
export function face(parent: T.Group, c: CharacterConfig, skin: Mat, gold: Mat, distant: boolean) {
  const female = c.frame === 'Feminine',
    male = c.frame === 'Masculine';
  const jaw =
    { Oval: 1, Round: 1.11, Angular: 1.17, Heart: 0.9 }[c.faceShape ?? 'Oval'] * (female ? 0.94 : male ? 1.06 : 1);
  const profile: Section[] = [
    [-0.151, 0.003, 0.004, 0.055],
    [-0.147, 0.032, 0.047, 0.045],
    [-0.134, 0.058 * jaw, 0.074, 0.03],
    [-0.114, 0.079 * jaw, 0.093, 0.014],
    [-0.084, 0.1 * jaw, 0.108, 0.003],
    [-0.055, 0.1115, 0.116, 0],
    [-0.026, 0.12, 0.122, 0],
    [0, 0.123, 0.123, -0.002],
    [0.034, 0.124, 0.13, -0.005],
    [0.067, 0.122, 0.13, -0.01],
    [0.103, 0.115, 0.118, -0.013],
    [0.135, 0.092, 0.091, -0.014],
    [0.158, 0.057, 0.059, -0.015],
    [0.17, 0.002, 0.002, -0.015],
  ];
  const nose = (c.noseSize ?? 100) / 100;
  const beardTone = new T.Color(c.hairColor);
  const cross = (y: number) => {
    const b = Math.max(
        1,
        profile.findIndex((row) => row[0] >= y),
      ),
      lo = profile[b - 1],
      hi = profile[b];
    const k = (y - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3].map((i) => {
      const prev = profile[Math.max(0, b - 2)],
        next = profile[Math.min(profile.length - 1, b + 1)];
      const a = ((hi[i]! - prev[i]!) * (hi[0] - lo[0])) / (hi[0] - prev[0]);
      const d = ((next[i]! - lo[i]!) * (hi[0] - lo[0])) / (next[0] - lo[0]);
      return T.MathUtils.lerp(lo[i]!, hi[i]!, k * k * (3 - 2 * k)) + k * (1 - k) * (a * (1 - k) - d * k);
    });
  };
  function depth(x: number, y: number) {
    const a = Math.abs(x);
    return (
      0.014 * bell(x / (nose * 0.015), (y + 0.014) / 0.041) +
      0.021 * nose * bell(x / (nose * 0.017), (y + 0.043) / 0.015) +
      0.009 * bell((a - 0.014 * nose) / 0.009, (y + 0.049) / 0.008) -
      0.006 * bell((a - 0.05) / 0.032, (y - 0.001) / 0.018) +
      0.004 * bell((a - 0.062) / 0.036, (y + 0.031) / 0.024) +
      0.005 * bell(x / 0.036, (y + 0.082) / 0.013) +
      0.004 * bell(x / 0.028, (y + 0.124) / 0.015)
    );
  }
  const front = (x: number, y: number) => {
    const [w, d, z] = cross(y);
    return z + d * Math.sqrt(Math.max(0, 1 - (x * x) / (w * w))) + depth(x, y);
  };
  // Give the nose, cheekbones, eye sockets and chin a continuous skin surface.
  const colors: number[] = [],
    skinTone = new T.Color(c.skinColor),
    blush = new T.Color('#c05446');
  const geo = surface(distant ? 48 : 96, distant ? 40 : 80, (u, t) => {
    const angle = (u - 0.5) * tau,
      y = -0.151 + t * 0.321,
      [w, d, z] = cross(y);
    const x = Math.sin(angle) * w,
      f = Math.cos(angle) > 0 ? 1 : 0;
    const cheek = bell((Math.abs(x) - 0.068) / 0.031, (y + 0.038) / 0.026) * f;
    const shade =
      0.1 * bell((Math.abs(x) - 0.049) / 0.038, (y - 0.008) / 0.026) * f +
      0.2 * bell(x / 0.024, (y + 0.055) / 0.005) * f;
    const beard = c.facialHair === 'Stubble' || c.facialHair === 'Full beard';
    const beardWeight = beard
      ? T.MathUtils.smoothstep(-y + 0.066 * Math.pow(Math.abs(x) / 0.115, 2), 0.086, 0.109)
      : 0;
    colors.push(
      ...skinTone
        .clone()
        .lerp(blush, (female ? 0.21 : 0.1) * cheek)
        .multiplyScalar(1 - shade)
        .lerp(beardTone, beardWeight * (c.facialHair === 'Stubble' ? 0.38 : 0.97))
        .toArray(),
    );
    return [x, y, z + d * Math.cos(angle) + depth(x, y) * f];
  });
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const complexion = material('#ffffff', 0.78);
  complexion.vertexColors = true;
  mesh(parent, geo, complexion);
  const iris = material(c.eyeColor ?? '#392b26', 0.34),
    dark = material('#201820'),
    white = material('#fff7e9');
  const hair = material(tint(c.hairColor, 0.65)),
    shadow = material(tint(c.skinColor, 0.42)),
    ear = material(tint(c.skinColor, 0.74));
  const lip =
    c.lipColor ??
    '#' +
      skinTone
        .clone()
        .lerp(new T.Color('#a23443'), female ? 0.65 : 0.43)
        .getHexString();
  const eyes: T.Group[] = [];
  const hoops = worn(c).includes('Hoops');
  for (const s of [-1, 1]) {
    oval(parent, skin, s * 0.122, -0.023, -0.005, 0.018, 0.034, 0.018);
    oval(parent, ear, s * 0.132, -0.022, 0.007, 0.008, 0.022, 0.009);
    if (hoops) {
      oval(parent, gold, s * 0.131, -0.05, 0.01, 0.006, 0.006, 0.006);
      ring(parent, gold, s * 0.132, -0.075, 0.012, 0.024, 0.0026).rotation.y = s * 0.7;
    }
    const ex = 0.047 * s,
      eye = group(parent, ex, 0.001, front(ex, 0) + 0.001);
    eye.rotation.y = s * 0.36;
    const scale = ((c.eyeSize ?? 100) / 100) * (female ? 1.04 : 0.96);
    eye.scale.set(scale, 1, scale);
    eyes.push(eye);
    const open = 0.87 * (c.expression === 'Cheerful' ? 0.83 : c.expression === 'Focused' ? 0.88 : 1) * scale;
    const arc = (p: number, high: boolean): Point => [
      p * 0.028,
      (1 - p * p) * (high ? 0.014 : -0.01) * open + s * p * 0.0015,
      0.005 * (1 - p * p),
    ];
    const points = (high: boolean) => Array.from({ length: 11 }, (_, i) => arc(i * 0.2 - 1, high));
    mesh(
      eye,
      surface(
        22,
        6,
        (u, t) => {
          const p = u * 2 - 1,
            [x, y, z] = arc(p, true);
          return [x, T.MathUtils.lerp(arc(p, false)[1], y, t), z + 0.0015 * Math.sin(t * Math.PI) * (1 - p * p)];
        },
        false,
      ),
      white,
    );
    oval(eye, dark, -0.004 * s, 0.001, 0.0059, 0.012, 0.0117 * open, 0.002);
    oval(eye, iris, -0.004 * s, 0.001, 0.0069, 0.0103, 0.0104 * open, 0.002);
    oval(eye, dark, -0.004 * s, 0.001, 0.0087, 0.0059, 0.0066 * open, 0.0013);
    oval(eye, white, -0.0035 - 0.004 * s, 0.005, 0.0101, 0.0026, 0.0026, 0.001);
    line(eye, dark, points(true), c.eyeliner ? 0.0025 : female ? 0.0018 : 0.00125);
    line(eye, ear, points(false), 0.00085);
    if (c.eyeliner || female)
      line(
        eye,
        dark,
        [
          [0.02 * s, 0.008, 0.003],
          [0.027 * s, 0.004, 0.001],
          [0.033 * s, 0.007, -0.002],
        ],
        0.0015,
      );
    const brow = c.browStyle ?? (female ? 'Arched' : 'Soft');
    const thick = brow === 'Full' ? 0.0055 : male ? 0.0047 : 0.0032;
    const browGeo = surface(
      20,
      4,
      (u, t) => {
        const x = (0.018 + 0.071 * u) * s;
        const y =
          0.032 +
          (brow === 'Straight' ? 0 : Math.sin(u * Math.PI) * (brow === 'Arched' ? 0.011 : 0.007)) +
          (c.expression === 'Focused' ? 0.014 * (u - 0.6) : -0.004 * u) +
          (t - 0.5) * thick * 2 * (1 - u ** 3) * (0.28 + 0.72 * Math.min(1, u * 7));
        return [x, y, front(x, y) + 0.001];
      },
      false,
    );
    hair.side = T.DoubleSide;
    mesh(parent, browGeo, hair);
    if (c.freckles)
      for (let k = 0; k < 19; k++) {
        const x = (0.012 + 0.004 * k) * s,
          y = -0.032 + 0.009 * Math.sin(k * 2.2 + s) + 0.006 * Math.cos(k * 11);
        oval(parent, shadow, x, y, front(x, y), 0.0013, 0.0011, 0.001);
      }
    const nx = 0.012 * nose * s;
    oval(parent, shadow, nx, -0.052, front(nx, -0.052), 0.004, 0.00165, 0.0015);
    if (['Moustache', 'Full beard'].includes(c.facialHair)) {
      line(
        parent,
        hair,
        [
          [0, -0.067, 0.12],
          [0.016 * s, -0.066, 0.118],
          [0.033 * s, -0.071, 0.11],
          [0.043 * s, -0.081, 0.101],
        ],
        0.006,
      );
    }
    batch(eye);
  }
  const smile =
    c.expression === 'Cheerful' ? 0.011 : c.expression === 'Cool' ? 0.002 : c.expression === 'Focused' ? 0 : 0.006;
  for (const upper of [true, false]) {
    const mat = material(tint(lip, upper ? 0.82 : 1.04), 0.46);
    mesh(
      parent,
      surface(
        32,
        5,
        (u, t) => {
          const p = u * 2 - 1,
            x = p * 0.033;
          const h = (1 - p * p) * (female ? 1 : 0.78);
          const y =
            -0.084 +
            smile * p * p +
            h * (upper ? t * (0.006 + 0.003 * Math.sin(Math.abs(p) * 6)) : (t - 1) * 0.009);
          return [x, y, front(x, y) + 0.001 + h * (0.002 + 0.002 * Math.sin(t * Math.PI))];
        },
        false,
      ),
      mat,
    );
  }
  if (c.glasses !== 'None') {
    const frame = material('#32262a', 0.3, 0.35);
    for (const s of [-1, 1]) {
      const squircle = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), c.glasses === 'Round' ? 1 : 0.58);
      const outline: Point[] = Array.from({ length: 40 }, (_, i) => {
        const a = (tau * i) / 40;
        return [
          0.053 * s + 0.044 * squircle(Math.sin(a)),
          0.032 * squircle(Math.cos(a)),
          0.14 - 0.009 * s * Math.sin(a),
        ];
      });
      line(parent, frame, outline, 0.003, true);
      if (c.glasses === 'Sunglasses') {
        const lens = material('#312e38', 0.16, 0.26);
        lens.side = T.DoubleSide;
        mesh(
          parent,
          surface(40, 2, (u, t) => {
            const [x, y, z] = outline[Math.round(u * 40) % 40];
            return [T.MathUtils.lerp(0.053 * s, x, t), y * t, T.MathUtils.lerp(0.14, z, t)];
          }),
          lens,
        );
      }
      line(
        parent,
        frame,
        [
          [0.097 * s, 0, 0.13],
          [0.123 * s, 0.007, 0.073],
          [0.13 * s, 0.005, -0.018],
        ],
        0.0026,
      );
    }
    line(
      parent,
      frame,
      [
        [-0.01, 0.005, 0.142],
        [0, 0.008, 0.145],
        [0.01, 0.005, 0.142],
      ],
      0.002,
    );
  }
  return eyes;
}
