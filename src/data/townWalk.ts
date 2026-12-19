import type { GameState } from '../types/game';
import { TOWN_BUILDINGS, formatTime } from './worldData';

export const WALK_REWARD = 15;
export const WALK_STOPS = ['victoria_park', 'kettle_dog_park', 'river_bridge_overlook']
  .map(id => TOWN_BUILDINGS.find(b => b.id === id)!);

export function stampsToday(s: GameState) {
  return s.townWalk?.day === s.day ? s.townWalk.stamps : 0;
}

export function startWalk(s: GameState): GameState {
  const stamps = stampsToday(s);
  if (stamps >= WALK_STOPS.length || s.activeScranGig || s.scene !== 'outdoors') return s;
  return { ...s, townWalk: { day: s.day, stamps }, gpsTargetId: WALK_STOPS[stamps].id };
}

// A detour or a cleared route retains the stamps. Credit the last stamp
// and the reward together so repeat position updates cannot pay twice.
export function checkIn(s: GameState): GameState {
  if (!s.townWalk || s.phase !== 'playing') return s;
  const { day, stamps } = s.townWalk;
  const stop = WALK_STOPS[stamps];
  if (day !== s.day) {
    const gpsTargetId = s.gpsTargetId === stop?.id ? null : s.gpsTargetId;
    return { ...s, townWalk: undefined, gpsTargetId };
  }
  if (!stop || s.scene !== 'outdoors' || s.gpsTargetId !== stop.id ||
    s.vehicleMode !== 'foot' || s.activeTaxi?.inCab || s.activeScranGig ||
    Math.hypot(s.playerPos.x-stop.doorX, s.playerPos.z-stop.doorZ) > 2.25) return s;
  const next = { ...s, townWalk: { day, stamps: stamps + 1 }, gpsTargetId: WALK_STOPS[stamps+1]?.id ?? null };
  if (stamps + 1 < WALK_STOPS.length) return next;
  return {
    ...next,
    cash: s.cash + WALK_REWARD,
    fitness: Math.min(100, s.fitness + 5),
    transactions: [{
      id: 'town_walk_' + day, day, time: formatTime(s.hour, s.minute),
      label: 'Kindlewick riverside walk', amount: WALK_REWARD,
    }, ...s.transactions].slice(0,60),
  };
}
