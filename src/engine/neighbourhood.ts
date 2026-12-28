import * as T from 'three';
import { TOWN_BUILDINGS, STREET_NPC_ROSTER } from '../data/worldData';
import { streetLook } from '../data/residents';
import { resolveHomeBuildingId } from '../data/extendedData';
import { Avatar } from './character/avatar';
import { batch, box, group, line, material, mesh, oval, packResident } from './character/shapes';
import { chair, pondSeat } from './rooms';
import type { GameState } from '../types/game';

const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
export function pet(cat: boolean, tint: string) {
  const root = new T.Group(),
    g = group(root),
    head = group(g, 0, 0.49, 0.31),
    tail = group(g, 0, 0.37, -0.32);
  g.userData.crowd = head.userData.crowd = true;
  const fur = material(tint),
    cream = material('#f5e1c1'),
    black = material('#302524');
  oval(g, fur, 0, 0.345, 0, 0.162, 0.168, 0.38);
  oval(g, cream, 0, 0.329, 0.241, 0.15, 0.176, 0.129);
  oval(head, fur, 0, 0, 0, 0.174, 0.16, 0.165);
  oval(head, cream, 0, -0.046, 0.132, 0.118, 0.086, cat ? 0.062 : 0.131);
  oval(head, black, 0, -0.02, cat ? 0.194 : 0.25, 0.043, 0.027, 0.035);
  oval(g, material('#b44834'), 0, 0.441, 0.247, 0.168, 0.046, 0.152);
  for (const s of [-1, 1]) {
    oval(head, black, 0.078 * s, 0.026, 0.142, 0.024, 0.03, 0.024);
    if (cat) mesh(head, new T.ConeGeometry(0.077, 0.16, 4), fur, 0.105 * s, 0.144, 0).rotation.z = -s * 0.24;
    else oval(head, black, 0.159 * s, 0.005, -0.015, 0.062, 0.147, 0.099).rotation.z = s * 0.22;
  }
  const legs: T.Group[] = [];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const leg = group(g, x * 0.096, 0.286, z * 0.223);
      legs.push(leg);
      oval(leg, fur, 0, -0.116, 0, 0.059, 0.16, 0.068);
      oval(leg, cream, 0, -0.235, 0.026, 0.064, 0.053, 0.087);
    }
  line(
    tail,
    fur,
    [
      [0, 0, 0],
      [0, 0.104, -0.188],
      [0, cat ? 0.377 : 0.223, -0.275],
      [0, cat ? 0.56 : 0.29, -0.222],
    ],
    cat ? 0.034 : 0.043,
  );
  root.scale.setScalar(cat ? 0.73 : 1.07);
  packResident(root);
  return {
    root,
    animate(t: number, speed: number) {
      legs.forEach((l, i) => (l.rotation.x = (i === 1 || i === 2 ? 1 : -1) * Math.sin(t * 10) * speed * 0.58));
      head.rotation.x = (1 - speed) * (0.43 + 0.32 * Math.sin(t * 3.6));
      head.rotation.y = 0.3 * Math.sin(t * 2);
      tail.rotation.z = Math.sin(t * (cat ? 3 : 9)) * 0.58;
      g.position.y = 0.016 * speed * Math.cos(t * 20);
    },
  };
}

export function neighbourhood(world: T.Group, ducks: T.Group, scooter: T.Group) {
  const root = group(world);
  const trails = [
    [-42, 5.05, 10, 0],
    [17, 5.1, 11, 0],
    [5, 14, 0, 8],
    [-32.6, 8, 0, 10],
    [-65.5, 7, 0, 13],
    [63.8, -20, 0, 14],
    [-49, 32.25, 9, 0],
    [32.7, 32, 0, 14],
    [-22, 91.5, 15, 0],
    [6, 91.5, 16, 0],
    [6, 59, 11, 0],
    [-64, -21, 9, 0],
  ];
  const pets = trails.map((_, i) => {
    const animal = pet(i % 2 === 0, ['#be8549', '#523b31', '#e4cfa9', '#a06939', '#665b58'][i % 5]);
    root.add(animal.root);
    return animal;
  });
  const seat = chair();
  seat.scale.x = 2.75;
  seat.rotation.y = pondSeat.heading;
  seat.position.set(pondSeat.x, 0.095, pondSeat.z);
  root.add(seat);
  const garden = group(root),
    leaves = material('#658549'),
    rock = material('#aaa594'),
    bud = material('#efd3aa');
  for (let i = 0; i < 52; i++) {
    const a = ((i + 1) * 6.28) / 54,
      x = -19.2 + 3.08 * Math.cos(a),
      z = 18.8 + 3.08 * Math.sin(a);
    if (Math.cos(a) > 0.85) continue;
    mesh(garden, new T.DodecahedronGeometry(0.115 + 0.065 * Math.cos(7 * i)), rock, x, 0.29, z).scale.z = 1.56;
    if (i % 3 === 0) {
      for (let j = -1; j <= 1; j++)
        oval(garden, leaves, x + 0.085 * j, 0.36, z, 0.075, 0.21, 0.048).rotation.z = -j * 0.58;
      oval(garden, bud, x, 0.56, z, 0.068, 0.063, 0.068);
    }
  }
  batch(garden);
  const crumbs = Array.from({ length: 15 }, () => oval(root, bud, 0, 0, 0, 0.035, 0.025, 0.03));
  const wakes = ducks.children.map(() => {
    const o = mesh(root, new T.TorusGeometry(0.3, 0.011, 4, 24), material('#afded0'));
    o.rotation.x = Math.PI / 2;
    return o;
  });
  const rider = new Avatar(
    {
      ...streetLook(STREET_NPC_ROSTER[2]),
      height: 'Average',
      bodyBuild: 'Average',
      accessories: [],
      hatStyle: 'Cap',
      hatColor: '#265544',
      topColor: '#ca5029',
    },
    true,
    true,
  );
  root.add(scooter, rider);
  const parcel = box(root, material('#bb854e'), 0, 0, 0, 0.39, 0.33, 0.31, 0.022);
  const beacon = group(root);
  const waiting = new Avatar(streetLook(STREET_NPC_ROSTER[3]), true, true);
  beacon.add(waiting);
  const packageBox = box(beacon, material('#c99a65'), 0, 0.31, 0, 0.72, 0.56, 0.58, 0.04);
  box(packageBox, material('#f3e5c5'), 0, 0.282, 0, 0.104, 0.016, 0.59);
  const pin = mesh(beacon, new T.OctahedronGeometry(0.28), material('#f2b13d'));
  (pin.material as T.MeshStandardMaterial).emissive.set('#c77b28');
  const lane = group(root);
  const locals = STREET_NPC_ROSTER.slice(1, 6).map((p, i) => {
    const a = new Avatar(streetLook(p), true, true);
    lane.add(a);
    a.startAt(i);
    return a;
  });
  let deliveryId = '',
    eta = 0;
  return (s: GameState, t: number, dt: number) => {
    pets.forEach((pet, i) => {
      const [x, z, dx, dz] = trails[i];
      pet.root.visible = Math.hypot(s.playerPos.x - x, s.playerPos.z - z) < 43;
      if (!pet.root.visible) return;
      const time = t + i * 3.5,
        phase = (time % 28) / 14,
        way = phase < 1 ? 1 : -1;
      const u = clamp(((phase % 1) - 0.12) / 0.76, 0, 1),
        k = way === 1 ? u : 1 - u;
      pet.root.position.set(x + dx * k, 0.147, z + dz * k);
      pet.root.rotation.y = Math.atan2(dx * way, dz * way);
      pet.animate(time, u > 0 && u < 1 ? 1 : 0);
    });
    lane.visible = s.playerPos.z > 58;
    if (lane.visible)
      locals.forEach((a, i) => {
        const x = [-50, -17, 12, 36, 54][i],
          offset = Math.sin(t * 0.215 + i);
        const walk = Math.abs(offset) < 0.97;
        a.position.set(x + clamp(offset, -0.97, 0.97) * 7, 0.14, i % 2 ? 98.6 : 91.45);
        a.rotation.y = (Math.sign(Math.cos(t * 0.215 + i)) * Math.PI) / 2;
        a.animate(dt, walk ? 'walk' : 'idle', a.rotation.y, 0.8);
      });
    const feed =
      s.gesture?.action === 'feed' && s.seatedAt?.id === pondSeat.id
        ? (Date.now() - s.gesture.started) / 1000
        : 99;
    const approach = smooth(feed, 0.8, 3.9) * (1 - smooth(feed, 7, 11));
    crumbs.forEach((c, i) => {
      const age = feed - 0.58 - (i % 3) * 0.8;
      c.visible = age >= 0 && age < 5.8;
      const u = clamp(age / 0.77, 0, 1);
      c.position.set(
        -15.8 - u * (1.63 + 0.048 * i),
        1.23 - 0.93 * u + 1.8 * u * (1 - u),
        18.8 + Math.sin(i * 3.9) * 0.72 * u,
      );
      c.scale.setScalar(1 - smooth(age, 3, 5.8));
    });
    ducks.children.forEach((d, i) => {
      const angle = 1.26 * i + t * 0.13;
      const tx = T.MathUtils.lerp(-19.2 + 1.99 * Math.cos(angle), -18.09 + 0.42 * Math.cos(i * 1.5), approach);
      const tz = T.MathUtils.lerp(18.8 + 1.74 * Math.sin(angle), 17.53 + i * 0.63, approach);
      const target =
        approach > 0.96 ? Math.atan2(0.68, 18.8 - tz) : Math.atan2(tx - d.position.x, tz - d.position.z);
      d.rotation.y +=
        Math.atan2(Math.sin(target - d.rotation.y), Math.cos(target - d.rotation.y)) * (1 - Math.exp(-dt * 6));
      d.position.set(tx, 0.34 + 0.018 * Math.sin(3 * t + i), tz);
      d.rotation.x = approach > 0.96 ? 0.51 * Math.max(0, Math.sin(5 * t + i)) : 0;
      wakes[i].visible = s.settings.graphicsQuality === 'Low' || s.settings.graphicsQuality === 'Medium';
      wakes[i].position.set(tx, 0.301, tz);
      wakes[i].scale.setScalar(1 + 0.28 * Math.sin(t * 3 + i));
    });
    const stop = s.activeShift?.stops?.find((st) => !st.done);
    beacon.visible = !!stop;
    if (stop) {
      beacon.position.set(stop.x, 0.14, stop.z);
      pin.position.y = 2.32 + Math.sin(t * 3) * 0.12;
      pin.rotation.y = t;
      waiting.visible = stop.action === 'pickup' && s.activeShift?.jobId === 'kettle_cabs';
      packageBox.visible = stop.action === 'pickup' && !waiting.visible;
      if (waiting.visible) waiting.animate(dt, 'idle', 0);
    }
    const order = s.activeScranOrder;
    const home = TOWN_BUILDINGS.find((b) => b.id === resolveHomeBuildingId(s.currentHomeId));
    scooter.visible = rider.visible = parcel.visible = false;
    if (!order || !home || order.etaMins > 11) return;
    if (deliveryId !== order.id || Math.abs(order.etaMins - eta) > 1.2) {
      deliveryId = order.id;
      eta = order.etaMins;
    }
    eta = T.MathUtils.damp(eta, order.etaMins, 4, dt);
    const yaw = { E: Math.PI / 2, W: -Math.PI / 2, N: Math.PI, S: 0 }[home.facing];
    const nx = Math.sin(yaw),
      nz = Math.cos(yaw),
      distance = 3.9;
    const progress = 1 - clamp((eta - 4) / 7, 0, 1),
      along = 27 * (1 - progress) * (1 - progress * 0.61);
    const x = home.doorX + distance * nx,
      z = home.doorZ + distance * nz;
    scooter.visible = rider.visible = true;
    scooter.position.set(x - nz * along, 0.132, z + nx * along);
    scooter.rotation.y = yaw + Math.PI / 2;
    const riding = eta > 4,
      step = clamp((4 - eta) / 2.85, 0, 1);
    rider.rotation.y = riding ? scooter.rotation.y : yaw + Math.PI;
    if (riding) rider.position.copy(scooter.position).y += 0.34;
    else rider.position.set(x - nx * (0.78 + step * 2.76), 0.14, z - nz * (0.78 + step * 2.76));
    rider.animate(dt, riding ? 'ride' : step < 1 ? 'walk' : 'idle', rider.rotation.y);
    parcel.visible = !riding;
    parcel.position
      .copy(rider.position)
      .add(new T.Vector3(-0.31 * nx, 0.83 - 0.65 * smooth(1.2 - eta, 0, 0.83), -0.31 * nz));
  };
}
