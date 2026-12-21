import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createInitialState } from '../src/state/useGameStore';
import {
  advanceOrder,
  cook,
  depleted,
  eat,
  exertion,
  groceryOrder,
  groceryPacks,
  recipes,
  vitalStep,
} from '../src/state/dailyLife';
import { fare, parcels, rank, rate, shiftPay, startFare, visitStop, wages } from '../src/state/work';
import { storyMessages } from '../src/state/story';
import { getNearestSeat, resolveWorldCollision } from '../src/engine/TownEngine';
import { feedDucks, pondSeat, solidsIn } from '../src/engine/rooms';
import { TOWN_BUILDINGS } from '../src/data/worldData';
import { PARK_MARKET_STALLS, carLot } from '../src/data/kindlewickSystems';
import type { GameState } from '../src/types/game';

function fresh() {
  const s = createInitialState();
  s.scene = 'outdoors';
  s.energy = 44;
  s.hunger = 22;
  s.fridgeStock = {};
  s.electricMeter = 16;
  s.sandbox.freeShopping = false;
  s.playerPos = { x: -28, z: 13, heading: 0 };
  return s;
}

test('A paid takeaway only stocks the fridge and survives a save. Each serving is consumed individually.', () => {
  const s = fresh();
  s.activeScranOrder = {
    ...groceryOrder(0),
    groceries: false,
    items: [
      { name: 'Bun', price: 2.5, qty: 2, energy: 18, hunger: 30, happiness: 3 },
      { name: 'Tea', price: 1.4, qty: 1, energy: 7, hunger: 4, happiness: 1 },
    ],
  };
  Object.assign(s, advanceOrder(s, 6));
  assert.equal(s.activeScranOrder.status, 'rider_en_route');
  Object.assign(s, advanceOrder(s, 7));
  assert.equal(s.activeScranOrder.status, 'arriving');
  assert.deepEqual(s.fridgeStock, {});
  Object.assign(s, advanceOrder(s, 2));
  Object.assign(s, advanceOrder(s, 100));
  assert.equal(s.activeScranOrder, null);
  assert.deepEqual([s.energy, s.hunger, s.fridgeStock], [44, 22, { Bun: 2, Tea: 1 }]);
  const one = eat(JSON.parse(JSON.stringify(s)), 'Bun', 1234);
  assert.deepEqual(
    [one.energy, one.hunger, one.fridgeStock.Bun, one.gesture],
    [62, 52, 1, { action: 'eat', started: 1234 }],
  );
  assert.ok(vitalStep(one, 0.5 / 60).energy > 61.9);
  const tea = eat(one, 'Tea');
  assert.equal(tea.gesture?.action, 'drink');
  assert.equal(eat(tea, 'Tea'), tea);
  assert.equal(eat(tea, 'Bun').fridgeStock.Bun, undefined);
});

test('Legacy orders use the aggregate nutrition once across the whole basket', () => {
  const s = fresh();
  s.activeScranOrder = {
    ...groceryOrder(0),
    groceries: false,
    energyRestore: 26,
    hungerRestore: 48,
    items: [{ name: 'Pizza', price: 6, qty: 2 }],
  };
  Object.assign(s, advanceOrder(s, 15));
  const eaten = eat(eat(s, 'Pizza'), 'Pizza');
  assert.deepEqual([eaten.energy, eaten.hunger], [70, 70]);
});

test('Every recipe can be cooked with delivered groceries. Missing stock and power are atomic failures.', () => {
  const s = fresh();
  s.hasDirectDebitElectric = false;
  s.sandbox.noRentOrPowerCuts = false;
  assert.equal(cook(s, 0), s);
  for (const i of groceryPacks.keys()) {
    s.activeScranOrder = groceryOrder(i);
    Object.assign(s, advanceOrder(s, 16));
  }
  assert.equal(cook({ ...s, electricMeter: 0 }, 0).fridgeStock, s.fridgeStock);
  for (const [i, [name, ingredients, hunger, energy]] of recipes.entries()) {
    const meal = cook(s, i);
    assert.equal(meal.fridgeStock[name], 1);
    for (const n of ingredients) assert.equal(meal.fridgeStock[n] ?? 0, s.fridgeStock[n] - 1);
    assert.equal(meal.energy, s.energy);
    assert.equal(meal.electricMeter, 15.82);
    const full = eat(meal, name);
    assert.equal(full.hunger, Math.min(100, 22 + hunger));
    assert.equal(full.energy, 44 + energy);
  }
});

test('Run, work, rest, hunger and fractional game ticks affect stamina consistently', () => {
  const s = fresh();
  assert.ok(exertion(s, 40, true).energy! < exertion(s, 40, false).energy!);
  const before = vitalStep(s, 1);
  assert.ok(before.energy > vitalStep({ ...s, activeShift: fare(s) }, 1).energy);
  for (let i = 0; i < 120; i++) Object.assign(s, vitalStep(s, 1 / 120));
  assert.ok(Math.abs(s.energy - before.energy) < 1e-8);
  assert.ok(Math.abs(s.hunger - before.hunger) < 1e-8);
  assert.equal(depleted({ ...s, hunger: 2 }), true);
  assert.equal(depleted({ ...s, energy: 6 }), true);
  assert.equal(depleted({ ...s, hunger: 2, settings: { ...s.settings, gettingHungry: false } }), false);
  assert.equal(
    vitalStep(
      {
        ...s,
        sleeping: { startHour: 6, targetEnergy: 90, targetHours: 4, elapsedHours: 0, wakeTimeStr: '10:00' },
      },
      1,
    ).energy,
    s.energy,
  );
});

test('Shifts pay for work done and full-time promotions increase base wages only', () => {
  const s = fresh();
  assert.equal(wages(s, 'cafe_rosa', 34, 0, 0), 0);
  assert.equal(wages(s, 'cafe_rosa', 34, 5, 18.75), 52.75);
  s.career = 'cafe_rosa';
  assert.equal(rate(s, 'cafe_rosa'), 1.18);
  s.jobs.cafe_rosa.rankIndex = rank(2);
  assert.equal(wages(s, 'cafe_rosa', 34, 5, 4), 49.56);
  assert.deepEqual([0, 1, 2, 4, 5, 10].map(rank), [0, 0, 1, 1, 2, 2]);
});

function completeRoute(s: GameState) {
  const sh = s.activeShift!,
    pay = shiftPay(s, sh),
    initial = s.cash,
    stops = sh.stops!;
  assert.equal(stops[0].action, 'pickup');
  s.playerPos = { ...stops.at(-1)!, heading: 0 };
  assert.equal(visitStop(s, 0), s);
  for (const [i, stop] of stops.entries()) {
    assert.equal(resolveWorldCollision(stop.x, stop.z, 1, [], null).hit, false, stop.name);
    s.playerPos = { ...stop, heading: 0 };
    assert.equal(s.cash, initial);
    const wrong = { ...s, vehicleMode: 'foot' as const };
    assert.equal(visitStop(wrong, i), wrong);
    const next = visitStop(s, i);
    assert.notEqual(next, s);
    assert.equal(visitStop(next, i), next);
    s = next;
  }
  assert.equal(s.activeShift, null);
  assert.equal(s.vehicleMode, 'foot');
  assert.equal(s.cash, +(initial + pay).toFixed(2));
  assert.equal(s.transactions[0].amount, pay);
  assert.equal(s.gpsTargetId, null);
}
test('All cab requests require permits and pickup before drop. The last stop pays once.', () => {
  for (let day = 1; day <= 5; day++) {
    const s = fresh();
    s.day = day;
    const offer = fare(s);
    assert.equal(startFare(s, offer), s);
    s.idWallet.pan.issued = s.idWallet.drivingLicence.issued = true;
    completeRoute(startFare(s, offer));
  }
});
test('All six Swift routes have reachable stops and a single final payout', () => {
  for (let n = 0; n < 6; n++) {
    const s = fresh();
    s.jobs.swift_parcels.shiftsDone = n;
    s.activeShift = {
      ...fare(s),
      jobId: 'swift_parcels',
      earningsBase: 44,
      bonus: 10,
      stops: parcels(s),
      target: 4,
    };
    s.vehicleMode = 'van';
    completeRoute(s);
  }
});
test('Building footprints do not intersect. Public park zones allow shelters and stalls.', () => {
  const buildings = TOWN_BUILDINGS.filter((b) => !['victoria_park', 'kettle_dog_park'].includes(b.id));
  for (const [i, a] of buildings.entries())
    for (const b of buildings.slice(i + 1)) {
      assert.ok(
        Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2,
        a.id + ' overlaps ' + b.id,
      );
    }
  const lot = buildings.find((b) => b.id === 'used_car_lot')!;
  assert.deepEqual([lot.x, lot.z], [carLot.x, carLot.z]);
  for (const [i, [x, z]] of carLot.slots.entries())
    for (const [bx, bz] of carLot.slots.slice(i + 1)) assert.ok(Math.abs(x - bx) >= 2 || Math.abs(z - bz) >= 4.8);
  for (const { x, z } of PARK_MARKET_STALLS) assert.equal(resolveWorldCollision(x, z, 0.38, [], null).hit, true);
});
test('Seat orientation and stand-up position follow placed furniture. Duck feeding seats the player facing the water.', () => {
  const s = fresh();
  s.furniturePlaced = [{ uid: 'a', itemId: 'cosy_sofa', x: 1, z: 1, rotation: 1, zone: 'home', floor: 0 }];
  const seat = getNearestSeat(2, 1, 'home', s)!;
  assert.equal(seat.heading, Math.PI / 2);
  assert.equal(seat.returnPos?.x, 2);
  s.currentFloor = 1;
  assert.equal(getNearestSeat(2, 1, 'home', s), null);
  s.playerPos = { x: -14.7, z: 19, heading: 1 };
  const feeding = feedDucks(s);
  assert.equal(feeding.playerPos.x, pondSeat.x);
  assert.deepEqual(feeding.seatedAt?.returnPos, s.playerPos);
  assert.equal(feeding.gesture?.action, 'feed');
});
test('Indoor collision index uses real mesh extents and ignores floors and the avatar', () => {
  const g = new T.Group(),
    f = new T.Group(),
    player = new T.Group();
  g.add(f, player);
  f.add(new T.Mesh(new T.BoxGeometry(1, 0.6, 2)));
  f.position.set(3, 0.3, 4);
  f.rotation.y = Math.PI / 2;
  player.add(new T.Mesh(new T.BoxGeometry(1, 1, 1)));
  g.add(new T.Mesh(new T.BoxGeometry(10, 0.1, 10)));
  const bounds = solidsIn(g, player);
  assert.equal(bounds.length, 1);
  assert.ok(bounds[0].containsPoint(new T.Vector3(2.07, 0.2, 4)));
  assert.equal(bounds[0].containsPoint(new T.Vector3(3, 0.2, 4.9)), false);
});
test('Town messages guide new arrivals without repeating after a reload', () => {
  const s = fresh();
  const steps = ['st_keys', 'st_maureen', 'st_first_shift'];
  const threads = storyMessages(s, steps);
  assert.equal(threads.find((t) => t.id === 'maureen_dm')!.unread, 2);
  s.natterThreads = threads;
  assert.deepEqual(storyMessages(s, steps), threads);
});
