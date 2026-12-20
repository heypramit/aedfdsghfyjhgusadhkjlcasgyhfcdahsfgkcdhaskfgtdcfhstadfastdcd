import * as T from 'three';
import { STREET_NPC_ROSTER } from '../../data/worldData';
import { streetLook } from '../../data/residents';
import { Avatar, type Motion } from './avatar';
import { batch, box, group, material, mesh, oval } from './shapes';

// The same neighbours, scale and lower-detail models used on the street.
// This little stretch of pavement sits behind the editable player.
export function townPreview() {
  const root = new T.Group(),
    street = group(root);
  const stone = material('#b0a996'),
    dark = material('#40514a'),
    trim = material('#e3d6bc');
  box(street, stone, 0, -0.106, -0.25, 3.36, 0.17, 1.98, 0.045);
  const slabs = ['#d2cbb9', '#cac6b9', '#d4cebd'].map((colour) => material(colour));
  for (let i = -3; i <= 3; i++) {
    for (let j = -2; j <= 1; j++) {
      box(street, slabs[(i + 7 + j * 2) % 3], i * 0.478, -0.021, j * 0.49, 0.469, 0.042, 0.482, 0.008);
    }
    box(street, trim, i * 0.478, -0.07, 0.756, 0.47, 0.135, 0.069, 0.01);
  }
  const pot = material('#b4694d'),
    leaf = material('#517557'),
    green = material('#729453');
  for (const side of [-1, 1]) {
    box(street, pot, side * 1.13, 0.147, -0.939, 0.92, 0.31, 0.41, 0.03);
    for (let k = 0; k < 4; k++) {
      const ball = mesh(
        street,
        new T.DodecahedronGeometry(0.234),
        k % 2 ? leaf : green,
        side * (0.82 + k * 0.197),
        0.4 + Math.sin(k) * 0.04,
        -0.94,
      );
      ball.rotation.z = k;
    }
  }
  const x = -1.424,
    z = -0.88;
  box(street, dark, x, 1.01, z, 0.063, 2.02, 0.063);
  box(street, dark, x, 0.243, z, 0.14, 0.486, 0.14);
  box(street, dark, x, 1.959, z, 0.254, 0.045, 0.254);
  const glass = material('#f8db91');
  glass.emissive.set('#eab75d');
  glass.emissiveIntensity = 0.58;
  box(street, glass, x, 2.121, z, 0.202, 0.296, 0.202);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(street, dark, x + a * 0.098, 2.121, z + b * 0.098, 0.021, 0.301, 0.021);
  mesh(street, new T.ConeGeometry(0.239, 0.175, 4), dark, x, 2.352, z).rotation.y = Math.PI * 0.25;
  oval(street, dark, x, 2.457, z, 0.034, 0.047, 0.034);
  const shadows = material('#9e9a89');
  for (const side of [-1, 0, 1]) oval(street, shadows, side * 1.02, 0.002, side ? -0.305 : 0, 0.274, 0.004, 0.166);
  batch(street);
  const neighbours = ['npc_amara', 'npc_samir'].map((id, i) => {
    const side = i ? 1 : -1;
    const cfg = streetLook(STREET_NPC_ROSTER.find((person) => person.id === id)!);
    const person = new Avatar(cfg, true, true);
    person.rotation.y = -side * 0.3;
    person.startAt(i * 1.89 + 0.65);
    person.position.set(side * 1.02, 0, -0.305);
    root.add(person);
    return person;
  });
  return {
    root,
    animate(dt: number, motion: Motion) {
      for (const person of neighbours) person.animate(dt, motion, person.rotation.y);
    },
  };
}
