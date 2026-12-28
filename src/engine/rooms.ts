import * as T from 'three';
import type { GameState, SeatTarget } from '../types/game';
import { Avatar } from './character/avatar';
import { box, material, mesh, oval, batch } from './character/shapes';

// Index the geometry actually drawn on this floor, including custom pieces and rotated furniture.
// Walkable surfaces, lintels, decorative trim, stairs and characters are never furniture.
export function solidsIn(room: T.Group, player: T.Group) {
  const result: T.Box3[] = [];
  room.updateWorldMatrix(true, true);
  function visit(node: T.Object3D) {
    if (!node.visible || node === player || node instanceof Avatar || node.userData.walkable) return;
    if (node instanceof T.Mesh && !node.material.transparent) {
      const geo = node.geometry as T.BufferGeometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = geo.boundingBox!.clone().applyMatrix4(node.matrixWorld);
      const w = b.max.x - b.min.x,
        d = b.max.z - b.min.z;
      if (
        b.max.y > 0.21 &&
        b.min.y < 1.28 &&
        w > 0.12 &&
        d > 0.12 &&
        w * d < 25 &&
        (b.max.y - b.min.y > 0.13 || Math.min(w, d) > 0.32)
      ) {
        result.push(b);
      }
    }
    node.children.forEach(visit);
  }
  visit(room);
  return result;
}

export function roomSeats(scene: string, s: GameState) {
  const result: SeatTarget[] = [];
  const seat = (id: string, x: number, z: number, heading: number, label = 'Chair') =>
    result.push({ id, x, y: 0.46, z, heading, label, scene: scene as GameState['scene'] });
  function bistro(id: string, x: number, z: number, a: number) {
    for (const sign of [-1, 1])
      seat(id + sign, x + sign * 0.78 * Math.cos(a), z - sign * 0.78 * Math.sin(a), a - (sign * Math.PI) / 2);
  }
  if (scene === 'shop') for (const x of [-3.4, 3.4]) bistro('cafe' + x, x, 2, 0);
  if (['cafe_rosa', 'red_lion', 'tandoori', 'pennyfields', 'hutch_hay'].includes(scene)) {
    for (const x of [-3.4, 0, 3.4]) seat('booth' + x, x, 2.55, Math.PI, 'Dining chair');
    seat('booth-front', 0, 0.55, 0, 'Dining chair');
    seat('counter-chair-0', -3.4, 0.55, 0, 'Dining chair');
    seat('counter-chair-1', 3.4, 0.55, 0, 'Dining chair');
  }
  if ((scene === 'home' && !s.viewingPropertyId) || scene === 'shop')
    for (const f of s.furniturePlaced) {
      if (f.zone !== scene || (scene === 'home' && (f.floor ?? 0) !== s.currentFloor)) continue;
      const a = (f.rotation * Math.PI) / 2;
      if (f.itemId === 'shop_bistro_table') bistro(f.uid, f.x, f.z, a);
      else if (/sofa|chesterfield|chair|bench|stool/.test(f.itemId)) {
        seat(
          f.uid,
          f.x + 0.12 * Math.sin(a),
          f.z + 0.12 * Math.cos(a),
          a,
          /sofa|chesterfield/.test(f.itemId) ? 'Sofa' : 'Seat',
        );
      }
    }
  return result;
}
export const pondSeat: SeatTarget = {
  x: -15.38,
  z: 18.8,
  heading: -Math.PI / 2,
  y: 0.52,
  label: 'Pond bench',
  scene: 'outdoors',
  id: 'pond_bench',
};
export function feedDucks(s: GameState): GameState {
  if (s.scene !== 'outdoors' || s.vehicleMode !== 'foot') return s;
  const { x, z, heading } = pondSeat;
  // The duck bread tin refills each morning. Further visits still calm the player.
  if(s.almanac&&!s.almanac.verdict&&s.almanac.duckDay!==s.day){
    s={...s,energy:Math.min(100,s.energy+8),almanac:{...s.almanac,duckDay:s.day,trust:Math.min(100,s.almanac.trust+1)}};
  }
  return {
    ...s,
    seatedAt: { ...pondSeat, returnPos: s.seatedAt?.returnPos ?? s.playerPos },
    playerPos: { x, z, heading },
    gesture: { action: 'feed', started: Date.now() },
    stress: Math.max(0, s.stress - 5),
  };
}
export function chair() {
  const g = new T.Group(),
    oak = material('#804d36'),
    green = material('#476f60');
  box(g, green, 0, 0.46, 0, 0.59, 0.12, 0.54, 0.042);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) box(g, oak, 0.23 * s, 0.22, 0.2 * t, 0.064, 0.44, 0.064, 0.012);
    box(g, oak, 0.23 * s, 0.72, -0.24, 0.062, 0.6, 0.06, 0.009);
  }
  box(g, oak, 0, 0.91, -0.24, 0.53, 0.16, 0.064, 0.015);
  batch(g);
  return g;
}

export function homeDetails(minX: number, maxX: number, minZ: number, maxZ: number, paint: string) {
  const trim = new T.Group(),
    ivory = material('#f7e5c7'),
    brass = material('#c89a5b', 0.34, 0.48),
    green = material('#2f604c'),
    walnut = material('#704932');
  const half = (maxX - minX) * 0.5;
  box(trim, ivory, minX + 0.04, 0.104, 0, 0.087, 0.19, maxZ - minZ, 0.012);
  box(trim, walnut, minX + 0.07, 2.87, 0, 0.13, 0.105, maxZ - minZ, 0.015);
  const glow = material('#ffdfa0');
  glow.emissive.set('#ebac6f');
  glow.emissiveIntensity = 0.42;
  for (const z of [minZ + 1.2, maxZ - 1.1]) {
    box(trim, brass, minX + 0.11, 1.93, z, 0.16, 0.32, 0.09, 0.02);
    mesh(trim, new T.CylinderGeometry(0.12, 0.19, 0.26, 12), glow, minX + 0.24, 1.91, z);
  }
  // Framed coastal print, with a matching pair of oak shelves.
  const z = maxZ - 2.3;
  box(trim, walnut, minX + 0.095, 1.86, z, 0.09, 1.02, 1.48, 0.02);
  box(trim, ivory, minX + 0.15, 1.86, z, 0.03, 0.94, 1.4);
  box(trim, material('#9cbeb2'), minX + 0.17, 1.85, z, 0.025, 0.81, 1.26);
  oval(trim, glow, minX + 0.2, 2.02, z + 0.19, 0.015, 0.14, 0.14);
  oval(trim, green, minX + 0.203, 1.64, z - 0.1, 0.02, 0.15, 0.49);
  box(trim, material('#517b83'), minX + 0.22, 1.57, z, 0.015, 0.24, 1.25);
  const light = new T.PointLight('#ffdb9d', 6, 9, 1.75);
  light.position.set(-half + 0.9, 2.14, maxZ - 1.32);
  trim.add(light);
  const shade = material(paint);
  for (const x of [-half * 0.46, half * 0.46]) {
    mesh(trim, new T.CylinderGeometry(0.012, 0.012, 0.55, 6), brass, x, 2.98, 0.2);
    mesh(trim, new T.CylinderGeometry(0.13, 0.34, 0.25, 14), shade, x, 2.68, 0.2);
    oval(trim, glow, x, 2.55, 0.2, 0.145, 0.082, 0.145);
  }
  batch(trim);
  return trim;
}
