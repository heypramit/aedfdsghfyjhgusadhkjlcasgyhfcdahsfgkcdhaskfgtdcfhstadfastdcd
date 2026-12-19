import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRoadRoute, snapPointToRoad, STREET_SEGMENTS, METRES_PER_UNIT } from '../src/data/systemsData';
import { checkIn, startWalk, WALK_STOPS, WALK_REWARD } from '../src/data/townWalk';
import { createInitialState } from '../src/state/useGameStore';
import { TOWN_BUILDINGS } from '../src/data/worldData';

test('Every entrance is reachable from the starting flat and distances track the drawn route', () => {
  for (const b of TOWN_BUILDINGS) {
    const { points, distanceM } = computeRoadRoute(-31.5,17.5,b.doorX,b.doorZ);
    const last = points.at(-1)!;
    assert.ok(Math.hypot(last.x - b.doorX, last.z - b.doorZ) < 0.41, b.id);
    const length = points.slice(1).reduce((sum,p,i) => sum + Math.hypot(p.x-points[i].x,p.z-points[i].z),0);
    assert.equal(distanceM, Math.round(length * METRES_PER_UNIT), b.id);
  }
});

test('All bridges reach South River Lane and short routes do not cross water', () => {
  for (const x of [-28,0,28]) {
    const route = computeRoadRoute(x,55.2,x,71.8,true);
    assert.ok(route.points.every(p => p.x === x));
    assert.ok(route.distanceM < 65);
  }
  const detour = computeRoadRoute(13,59.8,13,68.2);
  assert.ok(detour.points.some(p => p.x === 0 && p.z === 71.8));
  assert.ok(detour.distanceM > 100);
});

test('Outer avenues, ramps and streets agree with taxi pickup positions', () => {
  for (const {start, end} of STREET_SEGMENTS) {
    const midpoint = snapPointToRoad((start.x+end.x)/2,(start.z+end.z)/2);
    assert.ok(midpoint.dist < 0.001);
  }
  assert.equal(snapPointToRoad(99,18).x,100);
  assert.equal(snapPointToRoad(-99,18).x,-100);
  assert.equal(computeRoadRoute(0,0,0,0).distanceM,0);
});

test('Three stamps on foot pay once, survive a save, and reset the next day', () => {
  const fresh = createInitialState();
  fresh.phase = 'playing';
  let s = startWalk(fresh);
  for (const [i,b] of WALK_STOPS.entries()) {
    s.playerPos = { x: b.doorX, z: b.doorZ, heading: 0 };
    const riding = { ...s, vehicleMode: 'car' as const };
    assert.equal(checkIn(riding), riding);
    const detour = { ...s, gpsTargetId: null };
    assert.equal(checkIn(detour),detour);
    s = checkIn(startWalk(JSON.parse(JSON.stringify(detour))));
    assert.equal(s.townWalk?.stamps,i+1);
    assert.equal(checkIn(s),s);
  }
  assert.equal(s.cash, fresh.cash + WALK_REWARD);
  assert.equal(s.transactions.length, fresh.transactions.length+1);
  assert.equal(s.gpsTargetId,null);
  assert.equal(startWalk(s),s);
  assert.equal(startWalk({...s, day:s.day+1}).townWalk?.stamps,0);
});
