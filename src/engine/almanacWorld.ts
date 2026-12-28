import * as T from 'three';
import type { GameState } from '../types/game';
import { streetLook } from '../data/residents';
import { STREET_NPC_ROSTER } from '../data/worldData';
import { festival, storm } from '../state/almanac';
import { Avatar } from './character/avatar';
import { box, mesh, oval, group, line, material, batch, disposeCharacter } from './character/shapes';
import { createSimpleSignTexture } from './kindlewickBuilders';
import { pet } from './neighbourhood';

export function writingDesk(room: T.Group) {
  const desk = group(room, -1.56, 0, 3.54);
  const oak = material('#814a30'),
    trim = material('#532f21'),
    brass = material('#e4aa47', 0.29, 0.68),
    paper = material('#f7e3b9');
  for (const x of [-0.52, 0.52]) for (const z of [-0.24, 0.24]) box(desk, trim, x, 0.39, z, 0.08, 0.78, 0.08);
  box(desk, oak, 0, 0.75, 0, 1.25, 0.085, 0.66, 0.024);
  box(desk, oak, 0, 0.63, 0, 1.12, 0.18, 0.54);
  box(desk, brass, 0, 0.64, -0.295, 0.13, 0.03, 0.04);
  box(desk, material('#245950'), 0, 0.814, 0, 0.62, 0.04, 0.39);
  for (const x of [-0.143, 0.143]) {
    box(desk, paper, x, 0.845, 0, 0.268, 0.025, 0.35);
    for (let j = 0; j < 6; j++) box(desk, trim, x, 0.859, j * 0.04 - 0.1, j === 5 ? 0.1 : 0.2, 0.002, 0.008);
  }
  mesh(desk, new T.TorusGeometry(0.046, 0.011, 6, 18), brass, 0.45, 0.81, 0.11).rotation.x = Math.PI / 2;
  box(desk, brass, 0.45, 0.81, -0.023, 0.023, 0.02, 0.19);
  box(desk, brass, 0.433, 0.81, -0.106, 0.06, 0.02, 0.022);
  batch(desk);
}
function lanterns(parent: T.Group) {
  const fest = group(parent),
    wire = material('#4f392a'),
    silk = ['#ffb444', '#e85132', '#ffd78c'].map((c) => {
      const m = material(c);
      m.emissive.set(c);
      m.emissiveIntensity = 1.16;
      return m;
    });
  function strand(x: number, z: number, x2: number, z2: number, h: number) {
    const count = Math.ceil(Math.hypot(x2 - x, z2 - z) / 2);
    const cord: [number, number, number][] = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        px = x + u * (x2 - x),
        py = h - 0.76 * Math.sin(u * Math.PI),
        pz = z + u * (z2 - z);
      cord.push([px, py, pz]);
      if (i === 0 || i === count) {
        box(fest, wire, px, py / 2, pz, 0.07, py, 0.07);
        continue;
      }
      oval(fest, silk[i % 3], px, py - 0.27, pz, 0.205, 0.268, 0.205);
      for (const dy of [-0.02, -0.52]) box(fest, wire, px, py + dy, pz, 0.18, 0.054, 0.18);
      box(fest, silk[0], px, py - 0.62, pz, 0.033, 0.16, 0.033);
    }
    line(fest, wire, cord, 0.016);
  }
  for (const x of [-9, 6, 20, 34, 48]) strand(x, -5.2, x, 5.2, 5.85);
  strand(-26, 12, -11, 12, 4.7);
  strand(-26, 12, -26, 25, 4.7);
  strand(51, -30.7, 64, -30.7, 5);
  strand(36, -36, 49, -36, 5);
  batch(fest);
  return fest;
}
export function almanacWorld(parent: T.Group) {
  const root = group(parent),
    fest = lanterns(root);
  function sign(text: string, x: number, y: number, z: number, rot: number, color = '#225345') {
    const m = new T.MeshBasicMaterial({ map: createSimpleSignTexture(text, color, '#fff2c4', 512, 108) });
    const board = mesh(root, new T.PlaneGeometry(2.25, 0.48), m, x, y, z);
    board.rotation.y = rot;
    return board;
  }
  sign('HOPKINS CAFÉ', 16, 2.25, 5.95, Math.PI);
  sign('SCRAN DINER', 16.6, 2.25, -5.94, 0, '#813a2e');
  const finds = sign('FINDS  •  NIGHT MARKET', -19.2, 2.29, 38, 0, '#824633');
  const lease = sign('ALDER & STONE', -75.72, 2.36, 41, Math.PI / 2, '#434759');
  const board = sign('COUNCIL', 55, 1.59, -30, 0, '#71362d');
  const wood = material('#563529');
  box(root, wood, 55, 1.59, -30.065, 2.38, 0.62, 0.108);
  for (const x of [54.04, 55.96]) box(root, wood, x, 0.79, -30.06, 0.11, 1.58, 0.11);
  const glowing = material('#ffda7c');
  glowing.emissive.set('#ffb64b');
  box(root, wood, -33.86, 2.5, 16.36, 0.54, 0.06, 0.27);
  oval(root, glowing, -33.67, 2.3, 16.36, 0.14, 0.2, 0.14);
  const dog = pet(false, '#aa713d'),
    cat = pet(true, '#de853f');
  root.add(dog.root, cat.root);
  dog.root.position.set(-15.8, 0.17, 20.5);
  cat.root.position.set(-18, 0.17, 38);
  function person(i: number, color: string, x: number, z: number) {
    const actor = new Avatar(
      {
        ...streetLook(STREET_NPC_ROSTER[i]),
        ...(i === 2
          ? { name: 'Arthur', hairColor: '#c2b6a4' }
          : i === 4
            ? { name: 'Mr Vance', hairColor: '#443d36' }
            : {}),
        topStyle: 'Coat',
        topColor: color,
      },
      true,
      true,
    );
    actor.position.set(x, 0.16, z);
    root.add(actor);
    return actor;
  }
  const arthur = person(2, '#1c464c', 41, -35.9),
    vance = person(4, '#535666', -32.65, 16.25);
  const commuters = [
    person(1, '#9c452e', 24.1, -33.6),
    person(3, '#527b65', 25.15, -32.8),
    person(5, '#af7841', 4.5, 4.8),
  ];
  let pressure = -1;
  return {
    animate(s: GameState, t: number, dt: number) {
      const a = s.almanac;
      root.visible = !!a && s.scene === 'outdoors';
      if (!a || !root.visible) return;
      if (pressure !== a.pressure) {
        pressure = a.pressure;
        const face = board.material as T.MeshBasicMaterial;
        face.map?.dispose();
        face.map = createSimpleSignTexture(
          'BUYOUT PRESSURE  ' + pressure + '%',
          pressure >= 50 ? '#883d2d' : '#205451',
          '#fff4dd',
          512,
          108,
        );
      }
      fest.visible = festival(s);
      finds.visible = s.day >= 27 && s.hour >= 18;
      lease.visible = a.verdict === 'survivor' && !a.reclaimed;
      glowing.emissiveIntensity = storm(s)
        ? 1.4 + 0.95 * Math.sin(t * 14) + 0.44 * Math.cos(t * 33)
        : s.hour >= 18 || s.hour < 7
          ? 1.6
          : 0.08;
      dog.root.visible = s.day >= 8;
      cat.root.visible = s.day >= 8;
      dog.root.rotation.y = Math.sin(t * 0.62) * 0.6 - 1.9;
      if (dog.root.visible) {
        dog.animate(t, 0);
        cat.animate(t, 0);
      }
      const onRoute = s.activeShift?.express;
      arthur.visible = !onRoute || s.activeShift?.progress === 2;
      arthur.position.set(onRoute ? 24.5 : 41, 0.16, onRoute ? -33 : -35.9);
      vance.visible = s.day >= 17 && a.choice === 'pending' && !a.verdict;
      for (const actor of commuters) actor.visible = s.hour >= 7 && s.hour < 10 && !storm(s);
      for (const actor of [arthur, vance, ...commuters]) {
        if (!actor.visible) continue;
        const dx = s.playerPos.x - actor.position.x,
          dz = s.playerPos.z - actor.position.z;
        if (dx * dx + dz * dz < 625) actor.animate(dt, 'idle', Math.atan2(dx, dz));
      }
    },
    dispose() {
      disposeCharacter(root);
      root.removeFromParent();
    },
  };
}
