import type { GameState, ActiveShift } from '../types/game';
import { TOWN_BUILDINGS, formatTime } from '../data/worldData';
import { computeRoadRoute, snapPointToRoad } from '../data/systemsData';
import { depleted } from './dailyLife';
import {storyRoute} from './almanac';
const money = (v: number) => Math.round(v * 100) / 100;
export const rank = (n: number) => (n >= 5 ? 2 : n >= 2 ? 1 : 0);
export const fullTime = [
  'cafe_rosa',
  'red_lion',
  'tandoori',
  'pennyfields_shelves',
  'pennyfields_bakery',
  'pennyfields_goods',
  'swift_parcels',
  'kettleby_buses',
  'coastway_rail',
  'scran_rider',
  'kettle_cabs',
];
export const rate = (s: GameState, id: string) =>
  1 + (s.jobs[id]?.rankIndex || 0) * 0.16 + (s.career === id ? 0.18 : 0);
export function nearCourierStop(s: GameState) {
  const gig = s.activeScranGig;
  if (!gig || s.scene !== 'outdoors') return false;
  const x = gig.phase === 'pickup' ? gig.pickupX : gig.dropX;
  const z = gig.phase === 'pickup' ? gig.pickupZ : gig.dropZ;
  return Math.hypot(s.playerPos.x - x, s.playerPos.z - z) < 6.4;
}
export function wages(s: GameState, id: string, base: number, served: number, tips: number) {
  return money(base * rate(s, id) * Math.min(1, served / 5) + tips);
}
type Stop = NonNullable<ActiveShift['stops']>[number];
function curb(building: string, action: Stop['action'], name: string): Stop {
  const b = TOWN_BUILDINGS.find((b) => b.id === building)!;
  const { x, z } = snapPointToRoad(b.doorX, b.doorZ);
  return { x, z, name, building, action, done: false };
}
export function parcels(s: GameState) {
  const customers = [
    ['nb_maureen', 'Maureen · No. 11'],
    ['red_lion', 'The Red Lion'],
    ['bobbins', 'Bobbins'],
    ['west_vinyl_books', 'Vinyl & Books'],
    ['quay_inn', 'The Ferry Inn'],
    ['nb_okafor', 'Mr Okafor'],
  ];
  return [
    curb('swift_parcels', 'pickup', 'Load at Swift depot'),
    ...Array.from({ length: 3 }, (_, i) => {
      const [id, name] = customers[(i + s.jobs.swift_parcels.shiftsDone) % customers.length];
      return curb(id, 'drop', name);
    }),
  ];
}
export function fare(s: GameState): ActiveShift {
  const requests = [
    ['Bev', 'kettleby_station', 'grand_mall'],
    ['Stan', 'red_lion', 'odeon_cinema'],
    ['Priya', 'kettleby_clinic', 'quay_kitchen'],
    ['Gary', 'quay_market', 'kettleby_station'],
    ['Claire', 'hopkins_lettings', 'grand_casino'],
  ];
  const premium=s.almanac?.deal&&s.ownedVehicles.some(v=>v.id==='clara_rascal')
  if(premium)requests.push(['Arthur','quay_market','bus_stop_station'])
  const [passenger, from, to] = requests[(s.jobs.kettle_cabs.shiftsDone + s.day - 1) % requests.length];
  const a = curb(from, 'pickup', 'Pick up ' + passenger),
    b = curb(to, 'drop', 'Drop off ' + passenger);
  const distance = computeRoadRoute(a.x, a.z, b.x, b.z, true).distanceM;
  return {
    jobId: 'kettle_cabs',
    title: (premium?'Premium · ':'')+passenger + ' · ' + TOWN_BUILDINGS.find((x) => x.id === to)!.name,
    progress: 0,
    target: 2,
    earningsBase: money((premium?1.5:1)*(9 + distance * 0.032) * (s.hour >= 21 || s.hour < 6 ? 1.4 : 1)),
    bonus: 4,
    rideScore: 100,
    startedHour: s.hour,
    stops: [a, b],
  };
}
export function startFare(s: GameState, offer: ActiveShift): GameState {
  if (
    s.activeTaxi ||
    s.activeScranGig ||
    s.activeShift ||
    s.scene !== 'outdoors' ||
    s.seatedAt ||
    s.vehicleMode !== 'foot' ||
    depleted(s)
  )
    return s;
  if (!s.sandbox.freeShopping && (!s.idWallet.drivingLicence.issued || !s.idWallet.pan.issued)) return s;
  const { x, z } = snapPointToRoad(s.playerPos.x, s.playerPos.z);
  if (Math.hypot(x - s.playerPos.x, z - s.playerPos.z) > 9) return s;
  return {
    ...s,
    playerPos: { x, z, heading: 0 },
    vehicleMode: 'car',
    activeVehicleId: null,
    activeShift: offer,
    gpsTargetId: offer.stops![0].building!,
  };
}
export const shiftPay = (s: GameState, sh: ActiveShift) =>
  money(sh.earningsBase * (sh.express?1:rate(s, sh.jobId)) + (sh.bonus * sh.rideScore) / 100);
export function atStop(s: GameState) {
  const sh = s.activeShift,
    stop = sh?.stops?.find((n) => !n.done);
  if (
    !sh ||
    !stop ||
    s.scene !== 'outdoors' ||
    s.vehicleMode !== (sh.jobId === 'kettle_cabs' ? 'car' : sh.jobId === 'swift_parcels' ? 'van' : 'bus')
  )
    return;
  return Math.hypot(s.playerPos.x - stop.x, s.playerPos.z - stop.z) < (sh.jobId === 'kettleby_buses' ? 6 : 4.6)
    ? stop
    : undefined;
}
// Mark one physical stop per action. Pay only on the last one, using the same
// state update to clear the mission so repeated key presses cannot pay twice.
export function visitStop(s: GameState, expected: number): GameState {
  const sh = s.activeShift,
    stop = atStop(s);
  if (!sh || !stop || sh.progress !== expected) return s;
  if(sh.express&&(s.almanac?.lastStart!==s.day||s.hour>=18))return s;
  const stops = sh.stops!.map((t) => (t === stop ? { ...t, done: true } : t));
  const next = stops.find((t) => !t.done);
  const energy = s.sandbox.infiniteEnergy ? 100 : Math.max(0, s.energy - 1.9);
  if (next)
    return {
      ...s,
      energy,
      activeShift: { ...sh, stops, progress: expected + 1 },
      gpsTargetId: next.building ?? null,
    };
  const pay = shiftPay(s, sh),
    id = sh.jobId,
    jp = s.jobs[id],
    n = jp.shiftsDone + 1;
  return storyRoute({
    ...s,
    energy,
    activeShift: null,
    vehicleMode: 'foot',
    activeVehicleId: null,
    gpsTargetId: null,
    skills: { ...s.skills, driving: Math.min(100, s.skills.driving + 3) },
    cash: money(s.cash + pay),
    totalEarnedEver: money(s.totalEarnedEver + pay),
    transactions: [
      {
        id: 'shift_' + id + '_' + n,
        day: s.day,
        time: formatTime(s.hour, s.minute),
        label: sh.title,
        amount: pay,
      },
      ...s.transactions,
    ].slice(0, 80),
    jobs: {
      ...s.jobs,
      [id]: {
        ...jp,
        hired: true,
        workedTodayCount: jp.workedTodayCount + 1,
        shiftsDone: n,
        rankIndex: rank(n),
        totalEarned: money(jp.totalEarned + pay),
      },
    },
  }, id,sh.express);
}
