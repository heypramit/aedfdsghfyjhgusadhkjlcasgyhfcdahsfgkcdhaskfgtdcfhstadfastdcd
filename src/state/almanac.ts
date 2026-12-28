import type { GameState as S, OwnedVehicle } from '../types/game';
import { TOWN_BUILDINGS, formatTime } from '../data/worldData';
import { resolveHomeBuildingId } from '../data/extendedData';
import { snapPointToRoad } from '../data/systemsData';

export type Verdict = 'hearthkeeper' | 'survivor' | 'sold';
export type Album = 'ducks' | 'rail' | 'commute';
export interface Almanac {
  trust: number;
  pressure: number;
  paid: number;
  interest: number;
  pages: number[];
  photos: Album[];
  entries: { day: number; who: string; text: string }[];
  read: boolean;
  soup: boolean;
  rested: boolean;
  morning: boolean;
  parcel: boolean;
  camera: boolean;
  dog: boolean;
  cat: boolean;
  deal: boolean;
  choice: 'pending' | 'stay' | 'sell';
  market: boolean;
  lastKindness: number;
  lastPress: number;
  lastRush: number;
  lastStart: number;
  meal?: string;
  mealDay?: number;
  lastSoup?: number;
  verdict?: Verdict;
  grace?: number;
  reclaimed?: boolean;
  loft?: boolean;
  duckDay?: number;
}
export const chapters = [
  [
    'The baker’s recipe',
    'The receipt says two loaves. In Clara’s hand, a third line reads “one for whoever comes last”.',
    'Extra portions from the stove',
  ],
  [
    'The glovebox ledger',
    'A muddy paw print seals Tully’s list of neighbours who built the first taxi rank.',
    '£400 off Ray’s used Rascal',
  ],
  [
    'A street in motion',
    'Three photographs, one minute apart in Clara’s album. The town was never just bricks.',
    '£8 daily photography stipend',
  ],
  [
    'The 1928 charter',
    'Maureen kept the charter inside a tin labelled Buttons. Nobody ever steals buttons.',
    'The council suspends pressure fees',
  ],
  [
    'The clock key',
    'A brass key wrapped in a night manifest. Arthur’s last collection is on the back.',
    'Last Mile dispatch at Swift',
  ],
  [
    'The witness',
    'Arthur signs below Clara’s name. Two generations of railway hands, in the same blue ink.',
    '£12 daily heritage stipend',
  ],
] as const;
export const acts = [
  'The inheritance',
  'The street awakens',
  'The pressure cooker',
  'The pushback',
  'The lantern verdict',
];
export const bounds = ['1–7', '8–16', '17–26', '27–35', '36–42'];
export const actIndex = (day: number) => (day < 8 ? 0 : day < 17 ? 1 : day < 27 ? 2 : day < 36 ? 3 : 4);
export const peak = (hour: number) => [8, 12, 18].some((t) => hour >= t && hour < t + 2);
export const debt = (a: Almanac) => cash(3200 + a.interest - a.paid);
export const storm = (s: S) => !!s.almanac && !s.almanac.verdict && s.day >= 21 && s.day <= 24;
export const festival = (s: S) => !!s.almanac && s.day >= 36 && s.day <= 42 && s.almanac.verdict !== 'sold';
export const knows = (a: Almanac, n: number) => a.pages.includes(n);
export const neighbourPrice = (s: S, price: number) =>
  cash(price * (s.almanac?.market && s.almanac.trust >= 45 ? 0.8 : 1));
export const burden = (s: S) => (storm(s) && s.scene === 'outdoors' ? 2 : 1);
export const companion = (s: S) =>
  s.almanac?.dog && (s.hour >= 18 || s.hour < 6) ? (s.almanac.cat ? 0.58 : 0.75) : 1;
const cash = (x: number) => Math.round(x * 100) / 100;
const cap = (x: number) => Math.min(100, Math.max(0, x));
export function begin(s: S): S {
  const almanac: Almanac = {
    trust: 5,
    pressure: 8,
    paid: 0,
    interest: 0,
    pages: [],
    photos: [],
    entries: [],
    read: false,
    soup: false,
    rested: false,
    morning: false,
    parcel: false,
    camera: false,
    dog: false,
    cat: false,
    deal: false,
    choice: 'pending',
    market: false,
    lastKindness: 0,
    lastPress: 0,
    lastRush: 0,
    lastStart: 0,
  };
  return note(
    {
      ...s,
      almanac,
      gameMode: 'normal',
      cash: 120,
      day: 1,
      hour: 8,
      minute: 5,
      hasKeys: true,
      onboardingStep: 1,
      settings: { ...s.settings, sandboxEnabled: false },
      playerPos: { x: 43, z: -35.6, heading: Math.PI },
      gpsTargetId: 'home_13',
      transactions: [{ id: 'clara', label: 'Clara’s envelope', day: 1, time: '08:05', amount: 120 }],
      fridgeStock: { Potatoes: 1, Carrots: 1, Onions: 1, 'Sliced white loaf': 3 },
      weeklyRent: 0,
      bills: s.bills.filter((b) => b.category !== 'rent'),
      currentHomeAddress: 'Clara’s house · 13 Kindlewick',
      hunger: 48,
      energy: 58,
      postLetters: [],
      festiveOverride: null,
    },
    'Arthur',
    'Your aunt left a brass key and a rather less welcome envelope. Take the satchel to No. 13 and open the Almanac on her desk.',
  );
}
function update(s: S, change: Partial<Almanac>): S {
  return { ...s, almanac: { ...s.almanac!, ...change } };
}
function note(s: S, who: string, text: string, trust = 0, pressure = 0): S {
  const a = s.almanac!,
    day = s.day;
  const entries = [{ who, text, day }, ...a.entries].slice(0, 64);
  const next = update(s, { entries, trust: cap(a.trust + trust), pressure: cap(a.pressure + pressure) });
  const natterThreads = s.natterThreads.map((t) =>
    t.id !== 'kettle_street'
      ? t
      : {
          ...t,
          unread: t.unread + 1,
          messages: [
            ...t.messages,
            {
              id: 'clara-' + day + '-' + t.messages.length + '-' + who,
              sender: who,
              text,
              time: formatTime(s.hour, s.minute),
            },
          ],
        },
  );
  return { ...next, natterThreads };
}
function money(s: S, n: number, label: string): S {
  return {
    ...s,
    cash: cash(s.cash + n),
    totalEarnedEver: cash(s.totalEarnedEver + Math.max(0, n)),
    transactions: [
      {
        id: 'heritage-' + s.day + '-' + label + '-' + s.cash,
        day: s.day,
        time: formatTime(s.hour, s.minute),
        label,
        amount: n,
      },
      ...s.transactions,
    ].slice(0, 80),
  };
}
function restore(s: S, page: number, who: string): S {
  const a = s.almanac!;
  if (knows(a, page) || a.verdict) return s;
  return note(
    update(s, { pages: [...a.pages, page].sort() }),
    who,
    'Page ' + page + ' · ' + chapters[page - 1][0] + '. ' + chapters[page - 1][1],
    8,
    -6,
  );
}
function receipt(s: S): S {
  const a = s.almanac!;
  return a.rested && a.morning && a.parcel ? restore(s, 1, 'Rosa') : s;
}
export function storyService(s: S, job: string, served: number, hour: number): S {
  const a = s.almanac;
  if (!a?.read || a.verdict || served < 3 || !['cafe_rosa', 'tandoori'].includes(job)) return s;
  if (peak(hour) && a.lastRush !== s.day)
    s = note(
      update(s, { lastRush: s.day }),
      'Rosa',
      'That bell was getting on my nerves. Thanks for clearing the queue.',
      3,
      -1,
    );
  if (hour >= 8 && hour < 10 && !a.morning)
    s = receipt(
      note(
        update(s, { morning: true }),
        'Commuter',
        'I dropped this receipt. There’s a recipe on it, but the other half is in a Swift parcel.',
      ),
    );
  if (s.day >= 8 && job === 'cafe_rosa' && hour >= 12 && hour < 14 && !a.camera)
    s = note(
      update(s, { camera: true }),
      'Rosa',
      'Hopkins left a film camera in lost property. Take it to the ducks, the station platform and the morning bus queue.',
      5,
    );
  return s;
}
export function storyRoute(s: S, id: string, express = false): S {
  const a = s.almanac;
  if (!a?.read || a.verdict) return s;
  if (express) return s.hour < 18 && a.lastStart === s.day ? restore(s, 6, 'Arthur') : s;
  if (id === 'swift_parcels' && !a.parcel)
    return receipt(
      note(
        update(s, { parcel: true }),
        'Dev',
        'The damp parcel held half a recipe. Try the morning rush for the missing receipt.',
      ),
    );
  return s;
}
export function subject(s: S): Album | null {
  if (!s.almanac?.camera || s.scene !== 'outdoors' || s.vehicleMode !== 'foot') return null;
  const near = (x: number, z: number, r: number) => Math.hypot(s.playerPos.x - x, s.playerPos.z - z) < r;
  if (near(-19.2, 18.8, 7)) return 'ducks';
  if (near(43, -42, 9)) return 'rail';
  if (!storm(s) && s.hour >= 7 && s.hour < 10 && (near(24.5, -33, 6) || near(4.5, 4.6, 5))) return 'commute';
  return null;
}
export const subjects = { ducks: 'Victoria Park ducks', rail: 'Coastway Rail', commute: 'Morning commuters' };
export function photograph(s: S): S {
  const a = s.almanac,
    shot = subject(s);
  if (!a || !shot || a.verdict || a.photos.includes(shot)) return s;
  const photos = [...a.photos, shot];
  s = note(
    money(update(s, { photos }), 24, 'Council photograph · ' + subjects[shot]),
    'Heritage Office',
    subjects[shot] + ' accepted. £24 and 10 heritage points.',
    4,
  );
  return photos.length === 3 ? restore(s, 3, 'Heritage Office') : s;
}
export function progressClock(prev: S, s: S): S {
  const a = s.almanac;
  if (!a || a.verdict) return s;
  if (prev.sleeping && !s.sleeping && a.soup && !a.rested)
    s = receipt(
      note(
        update(s, { rested: true }),
        'Clara’s notes',
        'Get a Swift parcel round under your belt. The breakfast shift pays double tips from eight.',
      ),
    );
  if (s.activeShift?.express && (s.day > a.lastStart || s.hour >= 18)) {
    s = note(
      { ...s, activeShift: null, vehicleMode: 'foot', activeVehicleId: null, gpsTargetId: null },
      'Arthur',
      'The coach has gone. Meet Dev at Swift tomorrow before 17:00 to retry.',
      0,
      6,
    );
  }
  const targetDay = s.day;
  for (let day = prev.day + 1; day <= targetDay && !s.almanac?.verdict; day++) {
    s = midnight({ ...s, day });
  }
  return s.day === targetDay ? s : { ...s, day: targetDay };
}
function midnight(s: S): S {
  let a = s.almanac!;
  const missed = (n: number) => !knows(a, n);
  if (s.day === 8)
    s = note(
      s,
      'Maureen',
      'A little dog is circling the pond with something in his collar. Bring a slice of bread.',
      0,
      missed(1) ? 9 : 0,
    );
  if (s.day === 17)
    s = note(
      s,
      'Mr Vance',
      'Meet me on Clara’s doorstep. Sell for £1,500 or bring your payments up to £1,200 before day 20.',
      0,
      missed(2) || missed(3) ? 12 : 4,
    );
  if (s.day === 20) {
    s = update(s, { choice: 'stay' });
    s = note(
      s,
      'Town Hall',
      a.paid < 1200
        ? 'Assessment overdue. The lien remains payable, but pressure and utility charges rise.'
        : 'Your assessment is settled. The payment counts towards the deed.',
      0,
      a.paid < 1200 ? 30 : -8,
    );
  }
  if (s.day === 21)
    s = note(
      s,
      'Maureen',
      'The power’s flickering and the buses have stopped. Could you bring something hot to No. 11?',
    );
  if (s.day === 25 && missed(4))
    s = note(s, 'Maureen', 'The lights are back. I’d still love a cooked meal if you’re passing.', 0, 10);
  if (s.day === 27)
    s = note(
      s,
      'Bev',
      'Finds opens at the park market after six. Ask about the station clock key and the night manifest.',
    );
  if (s.day === 36)
    s = note(
      s,
      'Arthur',
      'The lanterns are up. Bring your deed and all six pages to Town Hall by the end of day 42.',
      0,
      missed(5) || missed(6) ? 14 : 0,
    );
  a = s.almanac!;
  const stipend = (knows(a, 3) ? 8 : 0) + (knows(a, 6) ? 12 : 0);
  if (stipend) s = money(s, stipend, 'Heritage stipend');
  if (a.pressure >= 30 && missed(4) && s.day % 7 === 0) {
    const fee = Math.min(Math.floor(s.cash), Math.ceil(a.pressure * 0.3));
    if (fee > 0) s = money(s, -fee, 'Alder & Stone · utility surcharge');
  }
  if (s.day >= 43) {
    if (debt(a) <= 0) return verdict(s);
    if (!a.grace)
      return note(
        update(s, { grace: 52 }),
        'Arthur, Tully & Maureen',
        'We’ve co-signed ten days, through day 52. Your unpaid balance now accrues 1% daily. Keep earning and settle it from the Almanac.',
        0,
        10,
      );
    const charge = Math.min(30, Math.max(0.01, cash(debt(a) * (s.day <= 52 ? 0.01 : 0.02))));
    s = update(s, { interest: cash(a.interest + charge) });
    if (s.day === 53)
      s = note(
        s,
        'Town Hall',
        'The co-signers’ ten days are up. Interest rises to 2% daily, capped at £30. You can still settle.',
        0,
        10,
      );
  }
  return s;
}
function verdict(s: S): S {
  const a = s.almanac!;
  if (a.verdict || debt(a) > 0) return s;
  const gold = a.pages.length === 6 && a.trust >= 75;
  return note(
    {
      ...update(s, { verdict: gold ? 'hearthkeeper' : 'survivor', pressure: gold ? 0 : a.pressure }),
      gameMode: 'sandbox',
      settings: { ...s.settings, sandboxEnabled: true },
      ownedProperties: s.ownedProperties.some((p) => p.propertyId === 'home_13')
        ? s.ownedProperties
        : [
            ...s.ownedProperties,
            {
              propertyId: 'home_13',
              address: '13 Kindlewick',
              type: 'residential',
              value: 3200,
              rentedOut: false,
              weeklyTenantRent: 0,
            },
          ],
    },
    'Town Hall',
    gold
      ? 'The Hearthkeeper · Heritage status granted. The street is protected and Clara’s upstairs plans are yours.'
      : 'The Street Survivor · Your home is safe. Alder & Stone bought Books & Vinyl. The staff want to buy it back.',
  );
}

export type Task = { id: string; title: string; text: string; place?: string; button?: string; ready?: boolean };
function nearby(s: S, id: string, r = 4.9) {
  const b = TOWN_BUILDINGS.find((b) => b.id === id);
  return (
    !!b &&
    s.scene === 'outdoors' &&
    s.vehicleMode === 'foot' &&
    Math.hypot(s.playerPos.x - b.doorX, s.playerPos.z - b.doorZ) <= r
  );
}
export function nextTasks(s: S): Task[] {
  const a = s.almanac;
  if (!a) return [];
  const list: Task[] = [],
    add = (t: Task) => list.push(t);
  const home = resolveHomeBuildingId(s.currentHomeId);
  const inside = s.scene === 'home' && !s.viewingPropertyId && (s.currentFloor ?? 0) === 0;
  const pond =
    s.scene === 'outdoors' &&
    s.vehicleMode === 'foot' &&
    Math.hypot(s.playerPos.x + 19.2, s.playerPos.z - 18.8) < 7;
  const garage = nearby(s, 'tullys_motors') || s.scene === 'tullys';
  if (a.verdict) {
    if (a.verdict === 'hearthkeeper' && !a.loft)
      add({
        id: 'loft',
        title: 'Clara’s second floor',
        text: 'Unroll the blueprint inside No. 13. The builders will add a staircase and bedrooms.',
        place: 'home_13',
        button: 'Build upstairs · free',
        ready: inside && s.currentHomeId === 'home_13',
      });
    if (a.verdict === 'survivor' && !a.reclaimed)
      add({
        id: 'shop',
        title: 'Reopen Books & Vinyl',
        text: 'Meet the staff outside the west shop. Buy their lease back from Alder & Stone.',
        button: 'Return the shop · £600',
        place: 'west_vinyl_books',
        ready: nearby(s, 'west_vinyl_books') && s.cash >= 600,
      });
    return list;
  }
  if (s.hunger <= 20 && s.cash < 6 && a.lastSoup !== s.day)
    add({
      id: 'relief',
      title: 'The community kitchen',
      text: 'Out of cash and hungry? Collect soup and bread outside Café Rosa. Eat at home. Once a day.',
      place: 'cafe_rosa',
      button: 'Collect a free supper',
      ready: nearby(s, 'cafe_rosa'),
    });
  if (s.day >= 17 && a.choice === 'pending' && s.day < 20)
    add({
      id: 'vance',
      title: 'A knock at No. 13',
      text: 'Vance offers £1,500 to walk away. Keep the house by bringing payments to £1,200 by midnight on day 19. Silence means staying.',
      place: 'home_13',
      button: 'Stay and fight',
      ready: nearby(s, 'home_13'),
    });
  if (festival(s))
    add({
      id: 'hearing',
      title: 'Grand Winter Lantern Festival',
      text: 'Take your paid deed to Town Hall. Signing seals the verdict. The council reviews all outstanding cases after day 42.',
      place: 'kettleby_town_hall',
      button: 'Sign the final deed',
      ready: nearby(s, 'kettleby_town_hall') && debt(a) === 0,
    });
  if (!a.read) {
    add({
      id: 'desk',
      title: 'Open Clara’s Almanac',
      text: 'Follow the route to No. 13 and enter with your brass key. Open the book inside by the entrance desk.',
      place: home,
      button: 'Read the first leaf',
      ready: inside && Math.hypot(s.playerPos.x + 1.56, s.playerPos.z - 3.54) < 3.15,
    });
    return list;
  }
  if (s.day >= 21 && !knows(a, 4)) {
    const hot = a.meal && a.mealDay === s.day && s.fridgeStock[a.meal] > 0;
    add({
      id: 'meal',
      title: 'A hot meal for Maureen',
      text: hot
        ? 'Deliver one portion of ' + a.meal + ' at No. 11. She has something tucked away for you.'
        : 'Cook a hot dish today and leave one portion in the fridge. Order a vegetable crate in Scran if you need ingredients.',
      place: hot ? 'nb_maureen' : home,
      button: 'Share a portion',
      ready: !!hot && nearby(s, 'nb_maureen'),
    });
  }
  if (!a.soup)
    add({
      id: 'soup',
      title: 'Clara’s garden soup',
      text: '“A hungry worker makes expensive mistakes.” Open Fridge & hob in the kitchen. Cook garden soup and eat a portion. The first vegetables are on the house.',
      place: home,
    });
  else if (!a.rested)
    add({
      id: 'rest',
      title: 'Turn in for the night',
      text: 'Visit the bed beside the left wall. Choose Sleep, then return for the morning shift.',
      place: home,
    });
  if (a.rested && !a.parcel)
    add({
      id: 'parcel',
      title: 'The damp parcel',
      text: 'Issue your PAN and driving licence in ID Wallet. Take a Swift shift, load at the depot and complete all three deliveries.',
      place: 'swift_parcels',
    });
  if (a.rested && !a.morning)
    add({
      id: 'rush',
      title: 'Find the breakfast receipt',
      text: 'Start a shift at Café Rosa between 08:00 and 10:00. Serve at least three customers.',
      place: 'cafe_rosa',
    });
  if (s.day >= 8 && !knows(a, 2)) {
    if (!a.dog)
      add({
        id: 'dog',
        title: 'The stray’s bargain',
        text: 'Find Pepper at the pond in Victoria Park. Share a slice from your fridge. Pennyfields sells bread through Scran.',
        place: 'victoria_park',
        button: 'Feed Pepper · 1 slice',
        ready: pond && s.fridgeStock['Sliced white loaf'] > 0,
      });
    else
      add({
        id: 'ledger',
        title: 'A tag marked R. Tully',
        text: '“That dog’s a better salesman than me. Check the glovebox, then we’ll talk price.” Meet Ray in the showroom or outside the garage.',
        place: 'tullys_motors',
        button: 'Open the glovebox',
        ready: garage,
      });
  }
  if (s.day >= 8 && !a.camera)
    add({
      id: 'camera',
      title: 'Hopkins lunch club',
      text: 'Start a shift at Café Rosa’s Hopkins counter from noon to 14:00. Serve three guests to claim the lost camera.',
      place: 'cafe_rosa',
    });
  if (a.camera)
    for (const shot of ['ducks', 'rail', 'commute'] as const)
      if (!a.photos.includes(shot)) {
        add({
          id: shot,
          title: 'Photograph ' + subjects[shot],
          text:
            shot === 'commute'
              ? 'Visit Station Forecourt Bus Stop between 07:00 and 10:00. No commuters during the blackout.'
              : shot === 'ducks'
                ? 'Stand beside the pond in Victoria Park. Open Camera and take a photo.'
                : 'Stand outside Kindlewick Station by the tracks. Use Camera on foot.',
          place: shot === 'ducks' ? 'victoria_park' : shot === 'rail' ? 'kettleby_station' : 'bus_stop_station',
          button: 'Take heritage photo',
          ready: subject(s) === shot,
        });
      }
  if (s.day >= 27 && !a.market)
    add({
      id: 'market',
      title: 'The night manifest',
      text: 'Bev’s Natter tip leads to Finds at the Victoria Park Market Pitch. Go after 18:00. At 45 trust the traders also offer a 20% discount.',
      place: 'market_pitch',
      button: 'Exchange the clock key',
      ready: nearby(s, 'market_pitch', 6) && s.hour >= 18,
    });
  if (knows(a, 5) && !knows(a, 6))
    add({
      id: 'express',
      title: s.activeShift?.express ? 'Return before 18:00' : 'The last mile',
      text: s.activeShift?.express
        ? 'Follow the gold stops in order. Brake to a stop and interact at each marker.'
        : 'Meet Dev outside Swift between 06:00 and 17:00 with a PAN, driving licence and 25 food and energy. Take the relief cab to meet Arthur before 18:00. One attempt per day.',
      place: 'swift_parcels',
      button: 'Start run · earn £125',
      ready:
        nearby(s, 'swift_parcels') &&
        !s.activeShift &&
        !s.activeTaxi &&
        !s.activeScranGig &&
        !s.seatedAt &&
        s.idWallet.pan.issued &&
        s.idWallet.drivingLicence.issued &&
        s.hour >= 6 &&
        s.hour < 17 &&
        s.energy >= 25 &&
        s.hunger >= 25 &&
        a.lastStart !== s.day,
    });
  if (!list.length) {
    const next = [8, 17, 21, 27, 36].find((day) => day > s.day);
    add({
      id: 'work',
      title: next ? 'Earn and save until day ' + next : 'Complete the deed',
      text: next
        ? 'Work, cook and rest. Take more shifts or visit the pond to raise trust. The next lead arrives in Natter.'
        : 'Pay your remaining balance for the council’s decision. Reach 75 trust and restore all six pages before your last payment for heritage status.',
    });
  }
  if (a.dog && !a.cat)
    add({
      id: 'cat',
      title: 'Whistle for Marmalade',
      text: 'Behind the park market, a ginger cat is waiting. Bring milk for a stronger Night Companion bonus.',
      place: 'market_pitch',
      button: 'Share milk',
      ready: nearby(s, 'market_pitch', 6) && s.fridgeStock['Semi-skimmed milk'] > 0,
    });
  if (knows(a, 2) && !a.deal)
    add({
      id: 'car',
      title: 'Ray’s used Kirkby Rascal',
      text: '£850 in the ledger. With Pepper’s £400 discount, it’s £450. Unlock premium cab fares and the Orchard Market run.',
      place: 'tullys_motors',
      button: 'Buy hatchback · £450',
      ready: garage && s.cash >= 450,
    });
  if (a.lastKindness !== s.day)
    add({
      id: 'help',
      title: 'The neighbours’ round',
      text: 'Spend 10 energy carrying shopping for Maureen at No. 11. Once a day. +4 trust and −3 pressure.',
      place: 'nb_maureen',
      button: 'Help Maureen',
      ready: nearby(s, 'nb_maureen') && s.energy >= 20,
    });
  if (a.lastPress !== s.day && s.day < 36)
    add({
      id: 'press',
      title: 'Vance needs a survey',
      text: 'Meet a surveyor outside Town Hall. Quick money, but another shop goes on his list. −5 trust and +8 pressure.',
      place: 'kettleby_town_hall',
      button: 'Take £58 · lose 5 trust',
      ready: nearby(s, 'kettleby_town_hall') && s.energy >= 18,
    });
  return list;
}
function useFood(s: S, name: string): S {
  const fridgeStock = { ...s.fridgeStock };
  if (--fridgeStock[name] === 0) delete fridgeStock[name];
  return { ...s, fridgeStock };
}
export function contribute(s: S, amount: number): S {
  const a = s.almanac;
  if (!a || a.verdict || !Number.isFinite(amount) || amount <= 0) return s;
  const n = Math.min(cash(amount), debt(a));
  if (n <= 0 || s.cash < n) return s;
  s = update(money(s, -n, 'Clara’s tax lien'), { paid: cash(a.paid + n) });
  return s.day >= 43 && debt(s.almanac!) === 0 ? verdict(s) : s;
}
export function perform(s: S, id: string): S {
  const a = s.almanac;
  if (!a || s.sleeping || s.activeTaxi?.inCab || s.activeShift || s.activeScranGig || s.vehicleMode !== 'foot')
    return s;
  if (!nextTasks(s).some((t) => t.id === (id === 'sell' ? 'vance' : id) && t.ready)) return s;
  switch (id) {
    case 'relief':
      return note(
        update(
          {
            ...s,
            fridgeStock: {
              ...s.fridgeStock,
              'Garden soup': (s.fridgeStock['Garden soup'] || 0) + 1,
              'Sliced white loaf': (s.fridgeStock['Sliced white loaf'] || 0) + 1,
            },
            portions: { ...s.portions, 'Garden soup': { hunger: 40, energy: 18, happiness: 6, drink: false } },
          },
          { lastSoup: s.day },
        ),
        'Rosa',
        'One for the fridge. Eat up when you get home.',
      );
    case 'desk':
      return note(
        update(s, { read: true }),
        'Auntie Clara',
        'A hungry worker makes expensive mistakes. Start with my garden soup, then get some sleep.',
        3,
      );
    case 'vance':
      return note(
        update(s, { choice: 'stay' }),
        'Arthur',
        'You kept the key. Every pound towards the assessment also comes off the final lien.',
        6,
        -4,
      );
    case 'sell':
      return note(
        {
          ...update(money(s, 1500, 'Alder & Stone settlement'), { choice: 'sell', verdict: 'sold', paid: 3200 }),
          gameMode: 'sandbox',
          settings: { ...s.settings, sandboxEnabled: true },
          currentHomeAddress: s.currentHomeId === 'home_13' ? '13 Kindlewick · tenant' : s.currentHomeAddress,
          weeklyRent: s.currentHomeId === 'home_13' ? 72 : s.weeklyRent,
          bills:
            s.currentHomeId === 'home_13'
              ? [
                  ...s.bills.filter((b) => b.category !== 'rent'),
                  {
                    id: 'bill_rent',
                    title: 'Weekly rent · No. 13',
                    category: 'rent',
                    provider: 'Alder & Stone',
                    autoPay: true,
                    dueDay: s.day + 7,
                    amount: 72,
                    lateFee: 0,
                    status: 'upcoming',
                  },
                ]
              : s.bills,
        },
        'Mr Vance',
        'The debt is cleared. You can stay at No. 13 as a tenant or find somewhere new. The campaign ends here.',
      );
    case 'dog':
      return note(
        update(useFood(s, 'Sliced white loaf'), { dog: true }),
        'Pepper',
        'A brass whistle and a scrap from Ray’s ledger hang from the collar. At dusk, a little company saves 25% walking energy.',
        5,
      );
    case 'cat':
      return note(
        update(useFood(s, 'Semi-skimmed milk'), { cat: true }),
        'Bev',
        'You’ve got two shadows after sundown. Night travel now uses 42% less energy.',
        5,
      );
    case 'ledger':
      return restore(s, 2, 'Ray Tully');
    case 'meal':
      return restore(update(useFood(s, a.meal!), { meal: undefined }), 4, 'Maureen');
    case 'market':
      return restore(update(s, { market: true }), 5, 'Bev');
    case 'car': {
      const v: OwnedVehicle = {
        id: 'clara_rascal',
        name: 'Kirkby Rascal · Tully’s',
        category: 'car',
        modelId: 'kirkby_rascal',
        colorName: 'Mustard',
        colorHex: '#d4a017',
        purchasePrice: 450,
        currentValue: 360,
        miles: 2700,
        hp: 100,
        maxHp: 100,
        fuel: 90,
        engineHealth: 94,
        bodyWear: 86,
        tireWear: 92,
        taxPer4Wk: 9.2,
        insurancePer4Wk: 26,
        taxPaidUpfrontUntilDay: s.day + 28,
        pucValidUntilDay: s.day + 28,
        serviceHealth: 96,
        lastServicedDay: s.day,
        parkedAt: 'home_bay',
        delivered: true,
        deliveryDay: s.day,
        x: -29.2,
        z: [15.6, 11.4, 19.8].find((z) => !s.ownedVehicles.some((w) => Math.hypot(w.x + 29.2, w.z - z) < 3)) ?? 23,
        heading: 0,
      };
      return note(
        update(money({ ...s, ownedVehicles: [...s.ownedVehicles, v] }, -450, 'Tully’s used Rascal'), {
          deal: true,
        }),
        'Ray Tully',
        'Parked on Kindlewick by No. 13. Check Kettle Cabs for premium requests.',
      );
    }
    case 'help':
      return note(
        update({ ...s, energy: s.energy - 10 }, { lastKindness: s.day }),
        'Maureen',
        'You carried the heavy bag. I carried the biscuits. Fair division of labour.',
        4,
        -3,
      );
    case 'press':
      return note(
        update(money({ ...s, energy: s.energy - 12 }, 58, 'Alder & Stone survey'), { lastPress: s.day }),
        'Bev',
        'Vance has our measurements now. I hope he paid well.',
        -5,
        8,
      );
    case 'hearing':
      return verdict(s);
    case 'loft':
      return note(
        update(
          {
            ...s,
            currentHomeId: 'clara_loft',
            playerPos: { x: 0, z: 2.5, heading: Math.PI },
            seatedAt: null,
            ownedProperties: s.ownedProperties.map((p) =>
              p.propertyId === 'home_13' ? { ...p, propertyId: 'clara_loft' } : p,
            ),
          },
          { loft: true },
        ),
        'Arthur',
        'The stairs are in. Use the floor switch at home to visit your new rooms.',
      );
    case 'shop':
      return note(
        update(money(s, -600, 'Books & Vinyl lease'), { reclaimed: true }),
        'Bev',
        'The old sign is back. This time the lease belongs to the staff.',
      );
    case 'express': {
      const stops = ['swift_parcels', 'quay_market', 'bus_stop_station', 'kettleby_town_hall'].map(
        (building, i) => {
          const b = TOWN_BUILDINGS.find((b) => b.id === building)!;
          return {
            ...snapPointToRoad(b.doorX, b.doorZ),
            building,
            name: [
              'Collect the manifest',
              'Deliver the charter',
              'Meet Arthur at the X7',
              'Take Arthur to the vote',
            ][i],
            action: i === 0 || i === 2 ? ('pickup' as const) : ('drop' as const),
            done: false,
          };
        },
      );
      return update(
        {
          ...s,
          vehicleMode: 'car',
          activeVehicleId: null,
          gpsTargetId: stops[0].building,
          playerPos: { x: stops[0].x, z: stops[0].z, heading: 0 },
          activeShift: {
            jobId: 'kettle_cabs',
            express: true,
            title: 'Last Mile · before 18:00',
            startedHour: s.hour,
            progress: 0,
            target: 4,
            rideScore: 100,
            earningsBase: 125,
            bonus: 0,
            stops,
          },
        },
        { lastStart: s.day },
      );
    }
    default:
      return s;
  }
}
