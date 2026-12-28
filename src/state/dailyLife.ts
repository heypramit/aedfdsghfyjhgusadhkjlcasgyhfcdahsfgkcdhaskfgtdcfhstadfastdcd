import type { GameState, ActiveScranOrder } from '../types/game';
import {burden,companion,knows} from './almanac';
const limit = (v: number) => Math.max(0, Math.min(100, v));
export const hungry = (s: GameState) => s.settings.gettingHungry && s.hunger < 12 && !s.sandbox.infiniteEnergy;
export const depleted = (s: GameState) => !s.sandbox.infiniteEnergy && (s.energy < 12 || hungry(s));
export function exertion(s: GameState, distance: number, running: boolean) {
  if (s.sandbox.infiniteEnergy || distance <= 0) return {};
  const rate = s.vehicleMode === 'bike' ? 0.55 : running ? 2.15 : 1;
  return {
    energy: limit(s.energy - distance * 0.017 * rate * burden(s)*companion(s) * (hungry(s) ? 1.5 : 1)),
    hunger: s.settings.gettingHungry ? limit(s.hunger - distance * 0.011 * rate * burden(s)) : s.hunger,
  };
}
export function vitalStep(s: GameState, hours: number) {
  const work = s.activeShift || s.trainCab.active;
  const burn = s.sleeping ? 0 : work ? 5.8 : s.seatedAt ? s.almanac?-5:0.9 : 2.1;
  const hunger =
    s.sandbox.infiniteEnergy || !s.settings.gettingHungry
      ? 100
      : limit(s.hunger - hours * burden(s) * (s.sleeping ? 1.35 : work ? 5.3 : 3.6));
  return {
    energy: s.sandbox.infiniteEnergy ? 100 : limit(s.energy - hours * burn * (burn>0?burden(s)*companion(s)*(hunger<12?1.5:1):1)),
    hunger,
  };
}
export const groceryPacks = [
  {
    name: 'Breakfast box',
    price: 5.4,
    items: { 'Sliced white loaf': 4, 'Free-range eggs': 4, 'Semi-skimmed milk': 3, 'Smoked bacon': 2 },
  },
  {
    name: 'Pantry staples',
    price: 6.6,
    items: { 'Penny Saver mild cheddar': 4, 'Tin of baked beans': 3, 'Sliced white loaf': 4, Pasta: 3 },
  },
  { name: 'Market vegetables', price: 5.2, items: { Tomatoes: 5, Potatoes: 4, Onions: 4, Carrots: 4 } },
  { name: 'Supper for two', price: 7.5, items: { Chicken: 2, Rice: 3, Onions: 2, Tomatoes: 2, Pasta: 2 } },
];
export function groceryOrder(i: number): ActiveScranOrder {
  const pack = groceryPacks[i];
  return {
    id: 'groceries_' + Date.now(),
    groceries: true,
    restaurantName: 'Pennyfields · ' + pack.name,
    items: Object.entries(pack.items).map(([name, qty]) => ({ name, qty: qty!, price: 0 })),
    total: pack.price,
    paymentMethod: 'cash',
    status: 'preparing',
    etaMins: 15,
    riderName: 'Dev',
    hasAlcohol: false,
    idVerified: true,
    energyRestore: 0,
    hungerRestore: 0,
    happinessBoost: 0,
  };
}
export const recipes: [string, string[], number, number][] = [
  ['Cheese sandwich', ['Sliced white loaf', 'Penny Saver mild cheddar'], 30, 10],
  ['Beans on toast', ['Tin of baked beans', 'Sliced white loaf'], 37, 14],
  ['Bacon butty', ['Smoked bacon', 'Sliced white loaf'], 39, 14],
  ['Cheesy omelette', ['Free-range eggs', 'Penny Saver mild cheddar'], 38, 16],
  ['Scrambled eggs', ['Free-range eggs', 'Semi-skimmed milk'], 29, 12],
  ['Tomato pasta', ['Tomatoes', 'Pasta', 'Onions'], 49, 19],
  ['Macaroni cheese', ['Pasta', 'Penny Saver mild cheddar', 'Semi-skimmed milk'], 53, 19],
  ['Jacket potato', ['Potatoes', 'Tin of baked beans'], 41, 16],
  ['Garden soup', ['Potatoes', 'Carrots', 'Onions'], 40, 18],
  ['Chicken pilaf', ['Chicken', 'Rice', 'Onions'], 64, 24],
  ['Egg fried rice', ['Free-range eggs', 'Rice', 'Carrots'], 51, 20],
  ['Chicken penne', ['Chicken', 'Pasta', 'Tomatoes'], 61, 22],
  ['Clockmaker’s stew', ['Potatoes','Onions','Tomatoes'], 79, 36],
];
const ready = {
  "Mum's leftovers": { hunger: 44, energy: 18, happiness: 8, drink: false },
  'Semi-skimmed milk': { hunger: 9, energy: 5, happiness: 1, drink: true },
};
export const servings = (s: GameState): NonNullable<GameState['portions']> => ({ ...ready, ...s.portions });
export function advanceOrder(s: GameState, minutes: number) {
  const order = s.activeScranOrder;
  if (!order) return {};
  const etaMins = Math.max(0, order.etaMins - minutes);
  if (etaMins > 0) {
    const status: ActiveScranOrder['status'] =
      etaMins <= 3 ? 'arriving' : etaMins <= 11 ? 'rider_en_route' : 'preparing';
    return { activeScranOrder: { ...order, etaMins, status } };
  }
  const fridgeStock = { ...s.fridgeStock },
    portions = { ...s.portions };
  const count = Math.max(
    1,
    order.items.reduce((v, it) => v + it.qty, 0),
  );
  for (const it of order.items) {
    fridgeStock[it.name] = (fridgeStock[it.name] || 0) + it.qty;
    if (!order.groceries)
      portions[it.name] = {
        hunger: it.hunger ?? order.hungerRestore / count,
        energy: it.energy ?? order.energyRestore / count,
        happiness: it.happiness ?? order.happinessBoost / count,
        drink:
          !!it.isAlcohol ||
          /water|cola|milkshake|drink|coffee|cappuccino|latte|tea\b|soda|juice|lemonade|smoothie/i.test(it.name),
      };
  }
  return { activeScranOrder: null, fridgeStock, portions };
}
export function eat(s: GameState, item: string, now = Date.now()): GameState {
  const meal = servings(s)[item];
  if (!meal || !(s.fridgeStock[item] > 0)) return s;
  const fridgeStock = { ...s.fridgeStock };
  if (--fridgeStock[item] === 0) delete fridgeStock[item];
  return {
    ...s,
    fridgeStock,
    ...(s.almanac&&item==='Garden soup'?{almanac:{...s.almanac,soup:true}}:{}),
    hunger: limit(s.hunger + meal.hunger),
    energy: limit(s.energy + meal.energy),
    happiness: limit(s.happiness + meal.happiness),
    gesture: { action: meal.drink ? 'drink' : 'eat', started: now },
  };
}
export const portionsFor=(s:GameState,index:number)=>s.almanac&&index>=5?(knows(s.almanac,1)?3:2):1
export const canCook=(s:GameState,index:number)=>index!==12||!s.almanac||!!(s.almanac.market&&s.almanac.trust>=45)
export function cook(s: GameState, index: number): GameState {
  if(!recipes[index]||!canCook(s,index))return s;
  const [name, needs, hunger, energy] = recipes[index];
  const power = s.hasDirectDebitElectric || s.sandbox.noRentOrPowerCuts;
  if ((!power && s.electricMeter < 0.18) || needs.some((n) => !(s.fridgeStock[n] > 0))) return s;
  const fridgeStock = { ...s.fridgeStock };
  for (const n of needs) if (--fridgeStock[n] === 0) delete fridgeStock[n];
  fridgeStock[name] = (fridgeStock[name] || 0) + portionsFor(s,index);
  return {
    ...s,
    fridgeStock,
    lastCookedAt: Date.now(),
    ...(s.almanac&&index>0?{almanac:{...s.almanac,meal:name,mealDay:s.day}}:{}),
    portions: { ...s.portions, [name]: { hunger, energy, happiness: 6, drink: false } },
    electricMeter: power ? s.electricMeter : +(s.electricMeter - 0.18).toFixed(2),
  };
}
