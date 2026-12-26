import * as T from 'three';
import { Avatar } from './character/avatar';
import { box, material, group, batch, mesh, oval } from './character/shapes';
import { STREET_NPC_ROSTER } from '../data/worldData';
import { streetLook } from '../data/residents';
import type { GameState } from '../types/game';

export function counterDetails(room: T.Group, width: number, depth: number) {
  const trim = group(room),
    wood = material('#704432'),
    butter = material('#ffdfa0'),
    green = material('#31574a'),
    brass = material('#b98343', 0.31, 0.46);
  const labels = ['#c5683d', '#eebb63', '#769c78', '#873943', '#8da0b9'].map((c) => material(c));
  box(trim, wood, 0, 1.085, -2.6, 6.55, 0.12, 1.29, 0.038);
  box(trim, green, 0, 0.57, -2, 6.32, 0.84, 0.055);
  for (let i = 0; i < 23; i++) box(trim, wood, i * 0.28 - 3.08, 0.57, -1.963, 0.043, 0.83, 0.055);
  box(trim, brass, 0, 0.18, -1.937, 6.42, 0.048, 0.058);
  box(trim, green, -1.75, 1.29, -2.59, 0.71, 0.3, 0.52);
  box(trim, brass, -1.75, 1.56, -2.55, 0.58, 0.32, 0.09).rotation.x = -0.21;
  box(trim, green, -1.75, 1.56, -2.49, 0.49, 0.25, 0.04).rotation.x = -0.21;
  const shade = material('#fae3ac',.61);
  shade.emissive.set('#ffba63').multiplyScalar(1.55);
  mesh(trim,new T.CylinderGeometry(.18,.2,.048,16),brass,0,1.17,-2.65);
  mesh(trim,new T.CylinderGeometry(.031,.043,.54,10),brass,0,1.45,-2.65);
  mesh(trim,new T.CylinderGeometry(.15,.265,.27,16),shade,0,1.80,-2.65);
  mesh(trim,new T.CylinderGeometry(.16,.16,.026,16),brass,0,1.94,-2.65);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.34);
    box(trim, wood, x, 0.94, -1.72, 0.53, 1.88, 3.32);
    for (let row = 0; row < 3; row++) {
      const y = 0.76 + 0.56 * row;
      box(trim, brass, x - s * 0.08, y, -1.72, 0.69, 0.07, 3.42);
      for (let j = 0; j < 9; j++) {
        const z = -0.28 - j * 0.36;
        box(trim, labels[(j + row * 3) % labels.length], x - s * 0.29, y + 0.234, z, 0.21, 0.38, 0.26);
        box(trim, butter, x - s * 0.398, y + 0.256, z, 0.017, 0.122, 0.206);
      }
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (0.64 + j * 0.83);
      mesh(trim, new T.CylinderGeometry(0.178, 0.14, 0.27, 10), labels[(j + 1) % 5], x, 1.28, -2.46);
      mesh(trim, new T.CylinderGeometry(0.18, 0.18, 0.04, 10), butter, x, 1.428, -2.46);
    }
    box(trim, green, s * 2.1, 1.06, -depth / 2 + 0.19, 3, 1.82, 0.34);
    for (let j = 0; j < 6; j++)
      box(trim, labels[j % 5], s * (1.1 + j * 0.41), 1.88, -depth / 2 + 0.43, 0.21, 0.38, 0.26);
  }
  batch(trim);
}

const venues = ['cafe_rosa', 'red_lion', 'tandoori', 'pennyfields', 'hutch_hay', 'shop'];
export function shopVisitors(scene: T.Scene) {
  const root = group(scene);
  root.visible = false;
  const paper = material('#e2b175'),
    cream = material('#fff8cf'),
    ink = material('#285446');
  const customers = Array.from({ length: 6 }, (_, i) => {
    const actor = new Avatar(streetLook(STREET_NPC_ROSTER[(i + 4) % STREET_NPC_ROSTER.length]), true, true);
    actor.startAt(i);
    root.add(actor);
    const bag = box(actor, paper, 0.35, 0.66, 0.19, 0.33, 0.44, 0.27);
    box(bag, ink, 0, 0, 0.14, 0.17, 0.14, 0.015);
    const chat = group(actor, 0, 2.17, 0);
    oval(chat, cream, 0, 0, 0, 0.27, 0.14, 0.12);
    for (let j = -1; j <= 1; j++) oval(chat, ink, 0.105 * j, 0, 0.11, 0.03, 0.03, 0.03);
    return { actor, bag, chat, id: -1, phase: 'away', timer: i * 1.6 };
  });
  let venue = '',
    idx = 0,
    lastArrival = -3,
    clock = 0;
  return (state: GameState, dt: number) => {
    root.visible = venues.includes(state.scene);
    if (!root.visible) {
      venue = '';
      return;
    }
    const biz = state.scene === 'shop';
    const zTill = biz ? -0.53 : -1.42;
    const door = biz ? 4.6 : 3.9;
    const line = state.serviceLine;
    const key = state.scene + (line ? 'working' : '');
    if (key !== venue) {
      venue = key;
      idx = 0;
      clock = 0;
      lastArrival = -3;
      customers.forEach((c) => {
        c.id = -1;
        c.phase = 'away';
        c.actor.visible = false;
      });
    }
    clock += dt;
    const dining = !biz && !line && ['cafe_rosa', 'red_lion', 'tandoori'].includes(state.scene);
    if (dining && idx === 0) {
      // A table is already occupied when the player walks in. Both customers
      // will leave, freeing chairs for the next pair of orders.
      for (const side of [-1, 1]) {
        const c = customers[idx];
        c.id = idx++;
        c.phase = 'eat';
        c.timer = side < 0 ? 5 : 0;
        c.actor.visible = true;
        c.actor.position.set(side * 3.4, 0.1, 0.55);
      }
    }
    const enter = (id: number) => {
      const c = customers.find((c) => c.phase === 'away');
      if (!c) return;
      c.id = id;
      c.phase = 'enter';
      c.timer = 0;
      c.actor.visible = true;
      c.actor.position.set(0.25, 0, door);
      lastArrival = clock;
    };
    if (line) {
      for (const c of customers)
        if (c.id >= 0 && !line.includes(c.id) && !['out', 'exit', 'door', 'away'].includes(c.phase)) {
          c.phase = c.phase === 'enter' ? 'door' : c.phase === 'aisle' ? 'exit' : 'out';
        }
      for (const id of line) if (!customers.some((c) => c.id === id) && clock - lastArrival > 0.45) enter(id);
    } else if (clock - lastArrival > 2.9 && customers.some((c) => c.phase === 'away')) enter(idx++);
    const waiting = customers.filter((c) => c.phase === 'wait' || c.phase === 'order').sort((a, b) => a.id - b.id);
    for (const c of customers) {
      if (c.phase === 'away') continue;
      const { actor, bag, chat } = c;
      const p = actor.position;
      bag.visible = ['out', 'exit', 'door'].includes(c.phase);
      chat.visible = c.phase === 'order' || c.phase === 'talk';
      chat.position.y = 2.15 + 0.041 * Math.sin(clock * 4);
      chat.rotation.y = 0.785 - actor.rotation.y;
      c.timer += dt;
      const next = (phase: string) => {
        c.phase = phase;
        c.timer = 0;
      };
      const go = (x: number, z: number, phase: string) => {
        const dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz);
        if (d < 0.04) {
          p.set(x, 0, z);
          if (c.phase !== phase) next(phase);
          return false;
        }
        const a = Math.atan2(dx, dz);
        const speed = Math.min(d, dt * 1.94);
        p.x += speed * Math.sin(a);
        p.z += speed * Math.cos(a);
        actor.rotation.y = a;
        return true;
      };
      let moving = false;
      switch (c.phase) {
        case 'enter':
          moving = go(1.7, door - 0.41, 'aisle');
          break;
        case 'aisle':
          moving = go(1.7, -0.23, line || biz ? 'wait' : 'browse');
          break;
        case 'browse':
          moving = go(c.id % 2 ? 3.55 : 4.53, -0.62, 'talk');
          break;
        case 'talk':
          actor.rotation.y = c.id % 2 ? Math.PI / 2 : -Math.PI / 2;
          if (c.timer > (c.id % 2 ? 2.1 : 5.15)) next('wait');
          break;
        case 'wait':
        case 'order': {
          const pos = line ? line.indexOf(c.id) : waiting.indexOf(c);
          moving = go(-1.72 + Math.max(0, pos) * 0.79, zTill, pos <= 0 ? 'order' : 'wait');
          if (!moving) actor.rotation.y = Math.PI;
          if (!line && c.phase === 'order' && c.timer > 4.25) {
            const occupied = customers.some(
              (v) => ['eat', 'table', 'cross'].includes(v.phase) && v.id % 2 === c.id % 2,
            );
            next(dining && !occupied && state.seatedAt?.id !== 'counter-chair-' + (c.id % 2) ? 'cross' : 'out');
          }
          break;
        }
        case 'cross':
          moving = go(c.id % 2 ? 3.4 : -3.4, -0.29, 'table');
          break;
        case 'table':
          moving = go(c.id % 2 ? 3.4 : -3.4, 0.55, 'eat');
          break;
        case 'eat':
          actor.rotation.y = 0;
          p.y = 0.1;
          if (c.timer > 9.3 || state.seatedAt?.id === 'counter-chair-' + (c.id % 2)) {
            p.y = 0;
            next('clear');
          }
          break;
        case 'clear':
          moving = go(c.id % 2 ? 3.4 : -3.4, -0.29, 'out');
          break;
        case 'out':
          moving = go(-1.7, -0.17, 'exit');
          break;
        case 'exit':
          moving = go(-1.7, door - 0.41, 'door');
          break;
        case 'door':
          moving = go(-0.2, door, 'away');
          if (!moving) {
            c.id = -1;
            actor.visible = false;
          }
          break;
      }
      const seated = c.phase === 'eat';
      actor.animate(dt, seated ? 'sit' : moving ? 'walk' : 'idle', actor.rotation.y);
      actor.perform(
        seated ? { action: c.id % 2 ? 'drink' : 'eat', started: 0 } : undefined,
        (c.timer * 1000) % 4200,
      );
    }
  };
}
