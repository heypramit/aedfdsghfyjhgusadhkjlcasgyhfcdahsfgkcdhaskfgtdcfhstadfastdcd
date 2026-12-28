import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../src/state/useGameStore';
import {
  begin,
  progressClock,
  storyService,
  perform,
  contribute,
  debt,
  photograph,
  nextTasks,
  neighbourPrice,
  burden,
  companion,
  festival,
  peak,
  storm,
} from '../src/state/almanac';
import { cook, eat, canCook } from '../src/state/dailyLife';
import { feedDucks } from '../src/engine/rooms';
import { visitStop, parcels, fare } from '../src/state/work';
import { TOWN_BUILDINGS } from '../src/data/worldData';
import { resolveHomeBuildingId } from '../src/data/extendedData';
import { getPropertyStoreys } from '../src/engine/interiorLayout';
import type { GameState as S } from '../src/types/game';

function point(s: S, x: number, z: number): S {
  return { ...s, scene: 'outdoors', playerPos: { x, z, heading: 0 } };
}
function door(s: S, id: string): S {
  const b = TOWN_BUILDINGS.find((b) => b.id === id);
  assert.ok(b, id);
  return point(s, b.doorX, b.doorZ);
}
function home(s: S): S {
  return { ...s, scene: 'home', playerPos: { x: 0, z: 2.8, heading: 0 } };
}
function start() {
  return perform(home(begin(createInitialState())), 'desk');
}
function day(s: S, day: number, hour = 8) {
  return progressClock(s, { ...s, day, hour, minute: 0 });
}
function drive(s: S) {
  const stops = s.activeShift!.stops!;
  for (const [i, stop] of stops.entries()) {
    const here = point(s, stop.x, stop.z);
    assert.equal(visitStop(here, i + 1), here);
    s = visitStop(here, i);
    assert.equal(visitStop(s, i), s);
  }
  assert.equal(s.activeShift, null);
  return s;
}
function ready(s: S) {
  s = door(s, 'swift_parcels');
  s.idWallet.pan.issued = s.idWallet.drivingLicence.issued = true;
  return { ...s, energy: 60, hunger: 60 };
}
test('Legacy games stay independent. A book needs the desk and a new arrival has no weekly rent.', () => {
  const old = createInitialState();
  assert.equal(progressClock(old, old), old);
  assert.deepEqual(nextTasks(old), []);
  const s = begin(old);
  assert.equal(s.cash, 120);
  assert.equal(
    s.bills.some((b) => b.category === 'rent'),
    false,
  );
  assert.equal(perform(s, 'desk'), s);
  assert.ok(start().almanac!.read);
  assert.equal(contribute(s, 121), s);
  assert.equal(contribute(s, -50), s);
  assert.equal(contribute(s, NaN), s);
  assert.deepEqual([7, 8, 9, 10, 12, 14, 18, 20].map(peak), [false, true, true, false, true, false, true, false]);
});
test('All six pages through shifts, a real parcel route, film, storm, Finds, the X7 run and a paid hearing', () => {
  let s = start();
  s = eat(cook(s, 8), 'Garden soup');
  assert.equal(s.fridgeStock['Garden soup'], 1);
  const asleep = {
    ...s,
    sleeping: { startHour: 22, targetHours: 10, elapsedHours: 9, targetEnergy: 100, wakeTimeStr: '08:00' },
  };
  s = progressClock(asleep, { ...s, day: 2 });
  assert.ok(s.almanac!.rested);
  assert.equal(storyService(s, 'cafe_rosa', 2, 8), s);
  s = storyService(s, 'cafe_rosa', 3, 8);
  assert.equal(s.almanac!.pages.length, 0);
  s = drive({
    ...s,
    activeShift: { ...fare(s), jobId: 'swift_parcels', stops: parcels(s), target: 4 },
    vehicleMode: 'van',
  });
  assert.deepEqual(s.almanac!.pages, [1]);
  s = day(s, 8);
  assert.equal(perform(s, 'dog'), s);
  s = perform(point(s, -19.2, 18.8), 'dog');
  assert.equal(companion({ ...s, hour: 19 }), 0.75);
  s = perform(door(s, 'tullys_motors'), 'ledger');
  s = perform({ ...s, cash: 2000 }, 'car');
  assert.equal(s.cash, 1550);
  assert.equal(perform(s, 'car'), s);
  s = storyService(s, 'cafe_rosa', 3, 12);
  assert.ok(s.almanac!.camera);
  const late = point({ ...s, hour: 10 }, 24.5, -33);
  assert.equal(photograph(late), late);
  for (const [x, z] of [
    [-19, 18],
    [43, -36],
    [24.5, -33],
  ]) {
    s = photograph(point(s, x, z));
    assert.equal(photograph(s), s);
  }
  assert.equal(s.cash, 1622);
  assert.deepEqual(s.almanac!.pages, [1, 2, 3]);
  s = perform(door(day(s, 17), 'home_13'), 'vance');
  assert.equal(perform(s, 'sell'), s);
  s = contribute(s, 1200);
  assert.equal(debt(s.almanac!), 2000);
  s = day(s, 21);
  assert.ok(storm(s));
  assert.equal(burden(s), 2);
  assert.equal(burden(home(s)), 1);
  const porch = door(s, 'nb_maureen');
  assert.equal(perform(porch, 'meal'), porch, 'old soup is cold');
  s = cook(home({ ...s, fridgeStock: { Potatoes: 1, Onions: 1, Carrots: 1 } }), 8);
  assert.equal(s.fridgeStock['Garden soup'], 3);
  s = perform(door(s, 'nb_maureen'), 'meal');
  assert.equal(s.fridgeStock['Garden soup'], 2);
  s = door(day(s, 27, 17), 'market_pitch');
  assert.equal(perform(s, 'market'), s);
  s = perform({ ...s, hour: 18 }, 'market');
  assert.equal(neighbourPrice(s, 50), 40);
  assert.equal(canCook(s, 12), true);
  assert.equal(storm(s), false);
  s = perform(ready(day(s, 28)), 'express');
  assert.ok(s.activeShift?.express);
  const before = s.cash;
  s = drive(s);
  assert.equal(s.cash, before + 125);
  assert.deepEqual(s.almanac!.pages, [1, 2, 3, 4, 5, 6]);
  s = day(s, 42);
  assert.ok(festival(s));
  s = contribute({ ...s, cash: 2500 }, 3000);
  assert.equal(s.cash, 500);
  assert.ok(s.almanac!.trust >= 75);
  s = perform(door(s, 'kettleby_town_hall'), 'hearing');
  assert.equal(s.almanac!.verdict, 'hearthkeeper');
  s = perform(home(s), 'loft');
  assert.equal(getPropertyStoreys(s.currentHomeId), 2);
  assert.equal(resolveHomeBuildingId(s.currentHomeId), 'home_13');
  assert.equal(s.gameMode, 'sandbox');
  assert.equal(perform(s, 'loft'), s);
});
test('Vance settlement is final. Silence keeps the lien and incurs pressure. A survey costs trust and energy.', () => {
  let s = door(day(start(), 17), 'home_13');
  const sold = perform(s, 'sell');
  assert.equal(sold.cash, s.cash + 1500);
  assert.equal(sold.weeklyRent, 72);
  assert.equal(debt(sold.almanac!), 0);
  assert.equal(perform(sold, 'sell'), sold);
  const late = day(s, 20);
  assert.ok(late.almanac!.pressure > s.almanac!.pressure);
  assert.equal(perform(late, 'sell'), late);
  s = door(late, 'kettleby_town_hall');
  const survey = perform(s, 'press');
  assert.equal(survey.energy, s.energy - 12);
  assert.equal(survey.cash, s.cash + 58);
  assert.ok(survey.almanac!.trust < s.almanac!.trust);
  assert.equal(perform(survey, 'press'), survey);
});
test('Expired relief cab pays nothing, releases driver and resets the following day', () => {
  let s = perform(door(day(start(), 27, 19), 'market_pitch'), 'market');
  s = ready(day(s, 28));
  const cab = perform(s, 'express');
  assert.ok(cab.activeShift?.express);
  const expired = day(cab, 28, 18);
  assert.equal(expired.vehicleMode, 'foot');
  assert.equal(expired.cash, cab.cash);
  assert.equal(expired.activeShift, null);
  assert.ok(perform(ready(day(expired, 29)), 'express').activeShift?.express);
});
test('Midnight verdict, ten days of interest and the Books & Vinyl buyback persist across saves', () => {
  let s = day(start(), 42);
  const funded = { ...s, cash: 5000 };
  assert.equal(day(contribute(funded, 3200), 43).almanac!.verdict, 'survivor');
  s = day(contribute(funded, 3100), 43);
  assert.equal(s.almanac!.grace, 52);
  assert.equal(debt(s.almanac!), 100);
  s = day(JSON.parse(JSON.stringify(s)), 44);
  assert.equal(debt(s.almanac!), 101);
  s = day(s, 52);
  const old = debt(s.almanac!);
  s = day(s, 53);
  assert.equal(debt(s.almanac!), Math.round(old * 102) / 100);
  s = contribute(s, debt(s.almanac!));
  assert.equal(s.almanac!.verdict, 'survivor');
  const lease = perform(door(s, 'west_vinyl_books'), 'shop');
  assert.ok(lease.almanac!.reclaimed);
  assert.equal(lease.cash, Math.round((s.cash - 600) * 100) / 100);
  assert.equal(perform(lease, 'shop'), lease);
});

test('The duck tin and community kitchen help once per day. The rare recipe respects campaign trust.', () => {
  const s = door({ ...start(), cash: 1, hunger: 14 }, 'cafe_rosa');
  const supper = perform(s, 'relief');
  assert.equal(supper.cash, 1);
  assert.equal(supper.hunger, 14);
  assert.equal(perform(supper, 'relief'), supper);
  const fed = eat(home(supper), 'Garden soup');
  assert.equal(fed.hunger, 54);
  const atPond = point(fed, -19, 18);
  const rested = feedDucks(atPond);
  assert.equal(rested.energy, atPond.energy + 8);
  assert.equal(rested.almanac!.trust, atPond.almanac!.trust + 1);
  assert.equal(feedDucks(rested).energy, rested.energy);
  assert.equal(canCook(s, 12), false);
  const finds = perform(door(day(s, 27, 18), 'market_pitch'), 'market');
  assert.equal(canCook(finds, 12), false);
  assert.equal(neighbourPrice(finds, 10), 10);
  assert.equal(canCook(createInitialState(), 12), true);
});

test('The council checks both six pages and 75 trust, even with the full amount already paid.', () => {
  const s = contribute({ ...start(), cash: 3200 }, 3200);
  for (const [count, trust, verdict] of [
    [6, 74, 'survivor'],
    [5, 100, 'survivor'],
    [6, 75, 'hearthkeeper'],
  ] as const) {
    const caseFile = {
      ...s,
      day: 42,
      almanac: { ...s.almanac!, pages: [1, 2, 3, 4, 5, 6].slice(0, count), trust },
    };
    assert.equal(day(caseFile, 43).almanac!.verdict, verdict);
  }
});
