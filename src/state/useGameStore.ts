import {begin,progressClock,storm,festival} from './almanac';
import {storyMessages} from './story';
import {advanceOrder,vitalStep} from './dailyLife';
import { checkIn, WALK_REWARD, WALK_STOPS } from '../data/townWalk';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BusinessPremises,
  BusinessTrade,
  CharacterConfig,
  GameState,
  OwnedVehicle,
  PaymentMethod,
  Season,
  ShopfrontConfig,
  ToastItem,
  Weather,
} from '../types/game';
import {
  BUSINESS_TRADES,
  COASTWAY_STATIONS,
  DOORSTEP_CATALOG,
  FINDS_LIST,
  GOALS_LIST,
  INITIAL_NEIGHBOURS,
  JOB_DEFINITIONS,
  LIFE_EVENTS_DECK,
  TOWN_BUILDINGS,
  VEHICLE_BROCHURE,
  formatTime,
  getDayOfWeek,
} from '../data/worldData';
import {
  CREDIT_CARDS,
  EXTRA_FURNITURE_CATALOG,
  INSURANCE_PLANS,
  PHONE_MODELS,
  PROPERTY_CATALOG,
  STORY_CHAPTERS,
  resolveHomeBuildingId,
} from '../data/extendedData';
import {
  INITIAL_GOLD_PRICE_PER_GRAM,
  MUTUAL_FUND_CATALOG,
  STOCK_CATALOG,
  generateUsedCarLot,
} from '../data/kindlewickSystems';
import { soundEngine } from '../audio/soundEngine';

const SAVE_KEY = 'kettle_street_save_v1';

export function getRealUkSeason(): Season {
  const m = new Date().getMonth(); // 0-11
  if (m >= 2 && m <= 4) return 'Spring';
  if (m >= 5 && m <= 7) return 'Summer';
  if (m >= 8 && m <= 10) return 'Autumn';
  return 'Winter';
}

export function hasActiveKettlenetWifi(state: GameState): boolean {
  const hasPlan = Boolean(state.kettleNet?.planId || state.kettlenetPlan);
  if (!hasPlan) return false;
  if (state.kettleNet?.status === 'active') {
    const routerPlaced = state.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
    return routerPlaced;
  }
  const routerPlaced = state.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
  return routerPlaced;
}

export function isChristmasSeason(state: GameState): boolean {
  if (state.festiveOverride === 'christmas') return true;
  if (state.season === 'Winter') return true;
  const m = state.calendarMonth ?? (new Date().getMonth() + 1);
  const d = state.calendarDay ?? new Date().getDate();
  return m === 12 || (m === 1 && d <= 5);
}

export function isBonfireNight(state: GameState): boolean {
  if (state.festiveOverride === 'bonfire') return true;
  return (state.calendarMonth ?? 1) === 11 && (state.calendarDay ?? 1) === 5;
}

function generateDailyGlints(season: Season) {
  const pool = FINDS_LIST.filter((f) => f.season === 'Any' || f.season === season);
  const spots = [
    { x: -18, z: 10 },
    { x: -10, z: 18 },
    { x: -24, z: -2 },
    { x: 4, z: 2 },
    { x: 18, z: -2 },
    { x: 30, z: 18 },
    { x: -4, z: -24 },
    { x: 26, z: -30 },
  ];
  return spots.map((s, idx) => {
    const f = pool[(idx * 3 + Math.floor(Math.random() * pool.length)) % pool.length];
    return {
      id: `glint_${idx}_${Date.now()}`,
      findId: f.id,
      x: s.x + (Math.random() - 0.5) * 3,
      z: s.z + (Math.random() - 0.5) * 3,
      collected: false,
    };
  });
}

export function createInitialState(): GameState {
  const season = getRealUkSeason();
  const initialJobs: GameState['jobs'] = {};
  JOB_DEFINITIONS.forEach((j) => {
    initialJobs[j.id] = {
      id: j.id,
      shiftsDone: 0,
      rankIndex: 0,
      hired: j.id === 'cafe_rosa' || j.id === 'swift_parcels',
      workedTodayCount: 0,
      totalEarned: 0,
    };
  });

  return {
    phase: 'loading',
    character: {
      name: 'Morgan',
      pronouns: 'they/them',
      skinColor: '#e6b89c',
      height: 'Average',
      hairColor: '#4a3121',
      hairStyle: 'Side parting',
      facialHair: 'None',
      glasses: 'None',
      topStyle: 'Jumper',
      topColor: '#1f5c7a',
      topPattern: 'Plain',
      bottomColor: '#222831',
      shoeColor: '#d9d9d9',
      hatStyle: 'None',
      hatColor: '#c9332b',
      eyeColor: '#2c3e50',
      expression: 'Friendly',
      bodyBuild: 'Average',
      accessory: 'None',
    },
    savedOutfits: [null, null, null, null],
    day: 1, // Monday
    hour: 9,
    minute: 0,
    season,
    weather: season === 'Winter' ? 'Snowy' : season === 'Spring' ? 'Cloudy' : 'Sunny',
    festiveOverride: season === 'Winter' ? 'christmas' : null,
    scene: 'outdoors',
    vehicleMode: 'foot',
    playerPos: { x: -31.5, z: 17.5, heading: Math.PI / 2 },
    stationPlatform: 1,
    energy: 92,
    health: 100,
    hunger: 76,
    happiness: 56,
    hygiene: 90,
    fitness: 62,
    stress: 18,
    hoursWithoutSleep: 3,
    sleeping: null,
    cash: 60.0,
    upiId: 'morgan@kettleupi',
    savingsPots: [
      { id: 'main_savings', name: 'Savings', balance: 0, lockedMain: true },
    ],
    transactions: [
      { id: 't_init', day: 1, time: '08:45', label: 'Opening balance', amount: 60 },
    ],
    loans: [],
    creditScore: 520,
    creditCards: {
      starter: {
        id: 'starter', unlocked: false, balance: 0, limit: 500, totalCashbackEarned: 0, missedPayments: 0,
        statementBalance: 0, minimumDue: 0, dueDay: 28, paidThisCycle: 0, interestChargedTotal: 0, lastStatementDay: 1, frozen: false, lateMark: false, statementHistory: [],
      },
      silver: {
        id: 'silver', unlocked: false, balance: 0, limit: 2500, totalCashbackEarned: 0, missedPayments: 0,
        statementBalance: 0, minimumDue: 0, dueDay: 28, paidThisCycle: 0, interestChargedTotal: 0, lastStatementDay: 1, frozen: false, lateMark: false, statementHistory: [],
      },
      gold: {
        id: 'gold', unlocked: false, balance: 0, limit: 15000, totalCashbackEarned: 0, missedPayments: 0,
        statementBalance: 0, minimumDue: 0, dueDay: 28, paidThisCycle: 0, interestChargedTotal: 0, lastStatementDay: 1, frozen: false, lateMark: false, statementHistory: [],
      },
      obsidian_infinity: {
        id: 'obsidian_infinity', unlocked: false, balance: 0, limit: -1, totalCashbackEarned: 0, missedPayments: 0,
        statementBalance: 0, minimumDue: 0, dueDay: 28, paidThisCycle: 0, interestChargedTotal: 0, lastStatementDay: 1, frozen: false, lateMark: false, statementHistory: [],
      },
    },
    activeCardId: null,
    payLaterTabs: [],
    insurance: { car: false, home: false, health: false, pet: false },
    taxesPaidTotal: 0,
    totalSpentEver: 0,
    phoneModel: 'kettle_se',
    ownedPhones: ['kettle_se'],
    idCardVerified18: false,
    idCardNumber: 'UK-KTB-' + String(Math.floor(100000 + Math.random() * 899999)),
    idWallet: {
      aadhaar: { issued: false, number: '4821 9034 6172', issuedDay: 0 },
      pan: { issued: false, number: 'KTBPM4821K', issuedDay: 0 },
      drivingLicence: { issued: false, number: 'KTB-DL-2026-4812', issuedDay: 0, categories: ['Car', 'Moped', 'Van'] },
      passport: { issued: false, number: 'P-8492014K', issuedDay: 0, stamps: [] },
    },
    mobilePlan: {
      planId: 'welcome_5g',
      planName: 'Welcome 5G Starter',
      daysLeft: 5,
      dataGbPerDay: 2,
      is5G: true,
      autoRenew: false,
      simNumber: '+44 7700 900412',
    },
    kettleNet: {
      planId: null,
      planName: 'Not Connected',
      billingCycle: 'monthly',
      paidUntilDay: 0,
      autoPay: false,
      speedMbps: 0,
      monthlyRate: 0,
      status: 'not_booked',
      accountNumber: 'KN409129',
      engineerVisitActive: false,
      routerDelivered: false,
    },
    bills: [
      { id: 'bill_rent', title: 'Weekly Rent · 13 Kindlewick', provider: 'Hopkins Lettings', category: 'rent', amount: 72, dueDay: 8, autoPay: true, status: 'upcoming', lateFee: 0 },
      { id: 'bill_electric', title: 'Kindlewick Electric Utility', provider: 'Kindlewick Power Co.', category: 'electric', amount: 22, dueDay: 6, autoPay: false, status: 'upcoming', lateFee: 0 },
      { id: 'bill_council', title: 'Council Tax · Band A', provider: 'Kindlewick Borough Council', category: 'council', amount: 24, dueDay: 7, autoPay: false, status: 'upcoming', lateFee: 0 },
      { id: 'bill_phone', title: 'KettleTel SIM Maintenance', provider: 'KettleTel 5G', category: 'phone', amount: 9, dueDay: 5, autoPay: false, status: 'upcoming', lateFee: 0 },
    ],
    doorstepOrders: [],
    publicGarage: {
      hasMonthlyPass: false,
      passUntilDay: 0,
      parkedVehicleIds: [],
    },
    economy: {
      index: 1.0,
      trend: 'Steady',
      inflationPct: 2.4,
      usedCoupons: [],
    },
    travelHistory: [],
    activeScranOrder: null,
    petVerification: {
      homeChecked: false,
      quizPassed: false,
      microchipRegistered: false,
      verified: false,
      certificateNo: null,
    },
    council: {
      taxBand: 'A',
      taxOwed: 60,
      hasParkingPermit: false,
      hasAlcoholLicence: false,
      hasExtensionPermit: false,
      hygieneRating: 5,
      fines: [],
      votesCast: {},
      lettersSent: [],
    },
    storyChapter: 1,
    storyStepsDone: [],
    skills: {
      hospitality: 12,
      driving: 15,
      rail: 5,
      business: 8,
      cooking: 18,
      landlord: 0,
    },
    distanceWalkedM: 0,
    distanceDrivenM: 0,
    weeklyRent: 72,
    rentArrears: 0,
    rentPaidAhead: false,
    hasReference: false,
    creditStanding: 'Building',
    currentHomeId: 'home_13',
    currentHomeAddress: '13 Kindlewick',
    hasKeys: false,
    onboardingStep: 0,
    movingBooking: null,
    ownedProperties: [],
    electricMeter: 4.94,
    hasDirectDebitElectric: false,
    lightsOn: true,
    fireplaceOn: false,
    roomTempC: 16.5,
    wheelieBinOut: false,
    binMissedWeeks: 0,
    fridgeStock: {
      'Penny Saver mild cheddar': 3,
      'Sliced white loaf': 4,
      'Tin of baked beans': 2,
      'Semi-skimmed milk': 4,
      'Free-range eggs': 4,
    },
    recipesUnlocked: ['Cheese sandwich', 'Beans on toast', 'Bacon butty'],
    furniturePlaced: [],
    furnitureStorage: [],
    wallPaint: '#ebe5d8',
    floorStyle: 'lino',
    gardenDone: false,
    xmasLightsHome: false,
    postLetters: [
      {
        id: 'let_welcome_maureen',
        from: 'MAUREEN, NO. 11',
        dayLabel: 'MONDAY',
        title: 'Welcome to Kindlewick!',
        body: "Hello love! Saw the moving van pull up this morning. Knock on number 11 whenever you've got five minutes and I'll put the kettle on. Don't forget bin day is Thursday!",
        read: false,
      },
    ],
    pets: [],
    petSupplies: { food: 4, bedding: 3, treats: 2 },
    neighbours: JSON.parse(JSON.stringify(INITIAL_NEIGHBOURS)),
    activeFavour: null,
    abraRescued: false,
    sundayDinnerInvited: false,
    sundayDinnerAccepted: false,
    mumDebt: 0,
    lastMumBorrowDay: -10,
    jobs: initialJobs,
    activeShift: null,
    trainCab: {
      active: false,
      signedOn: false,
      boarded: false,
      stationIndex: 0,
      direction: 1,
      distanceAlongTrack: 0,
      speedMph: 0,
      leverNotch: -3,
      doorsOpen: true,
      boardingCount: 3,
      alightingCount: 0,
      signal: 'green',
      speedLimit: 25,
      nextSpeedLimit: 55,
      nextSpeedDist: 180,
      rideScore: 100,
      lastPenalty: null,
      autopilot: false,
      stopsCompleted: 0,
      dueTimeStr: '09:03',
    },
    business: null,
    hasBike: false,
    bikePos: { x: -31, z: 16 },
    ownedVehicles: [],
    activeVehicleId: null,
    activeTaxi: null,
    taxiRating: 4.8,
    kettlenetPlan: null,
    findsFound: [],
    dailyGlints: generateDailyGlints(season),
    goalsDone: [],
    natterThreads: [
      {
        id: 'family',
        name: 'Family ❤️',
        isGroup: true,
        avatarBg: '#c9332b',
        unread: 2,
        messages: [
          { id: 'm1', sender: 'Mum', text: "I've made a group for all of us!! Did you get into the flat OK? I put some tins in your fridge.", time: '08:52' },
          { id: 'm2', sender: 'Dad', text: 'HAVE YOU TESTED YOUR SMOKE ALARM YET?', time: '08:54', quickReplies: [{ label: "Yes Dad, it's fine!", action: 'reply_smoke_alarm' }, { label: 'Just collecting the keys now!', action: 'reply_keys' }] },
          { id: 'm3', sender: 'Liam', text: 'welcome to kindlewick lol. send pics of the flat', time: '08:56' },
        ],
      },
      {
        id: 'kettle_street',
        name: 'Kindlewick 🏠',
        isGroup: true,
        avatarBg: '#22543d',
        unread: 1,
        messages: [
          { id: 'ks1', sender: 'Maureen', text: 'Morning everyone! New neighbour moving into No. 13 today — give them a wave!', time: '08:50' },
          {
            id: 'ks2',
            sender: 'Bev',
            text: "Anyone free tonight between 17:00 and 23:00 to pop over to Station Road and feed Biscuit? I'm on a late shift at the hospital.",
            time: '09:00',
            quickReplies: [{ label: "Yes, I'll do it!", action: 'accept_biscuit' }],
          },
        ],
      },
      {
        id: 'mum',
        name: 'Mum',
        avatarBg: '#b45309',
        unread: 0,
        messages: [
          { id: 'mum1', sender: 'Mum', text: 'Let me know if you ever run short of money love, I can help once a week.', time: '08:40', quickReplies: [{ label: 'Could I borrow £25 please?', action: 'borrow_mum' }, { label: "I'm managing fine Mum!", action: 'reply_mum_fine' }] },
        ],
      },
      {
        id: 'maureen_dm',
        name: 'Maureen (No. 11)',
        avatarBg: '#7c3aed',
        unread: 0,
        messages: [
          { id: 'md1', sender: 'Maureen', text: "Pop by my step anytime for a natter, love.", time: '08:55', quickReplies: [{ label: 'Need anything doing?', action: 'ask_maureen_favour' }] },
        ],
      },
    ],
    photos: [],
    adventOpenedDays: [],
    roadworksStage: 0,
    gpsTargetId: 'hopkins_lettings',
    appOrder: [
      'today', 'bank', 'trading', 'id_wallet', 'weather',
      'doorstep', 'scran', 'recharge', 'bills',
      'kettlenet', 'christmas_shop', 'my_car', 'home', 'pets',
      'hopkins', 'kettle_cabs', 'goals', 'camera',
      'finds', 'me', 'handbook', 'council',
    ],
    settings: {
      steeringStyle: 'stick',
      steeringPicked: false,
      steeringSensitivity: 1.0,
      controlsOnLeft: false,
      textSize: 'Normal',
      clock24h: true,
      wallpaper: 'linear-gradient(155deg, #245c43 0%, #173a2b 58%, #0d2118 100%)',
      phoneTheme: 'cream',
      lockScreenEnabled: true,
      passcodeEnabled: false,
      passcode: '1234',
      graphicsQuality: 'High',
      shadowsEnabled: true,
      shadowQuality: 'High',
      showPeople: true,
      frameRate: 60,
      trafficSignalsEnabled: true,
      masterVolume: 0.6,
      sfxEnabled: true,
      ambienceEnabled: true,
      gettingHungry: true,
      seasonsByCalendar: false,
      pinnedSeason: season,
      sandboxEnabled: true,
    },
    gameMode: 'sandbox',
    ownedOutfits: ['starter_casual'],
    selectedTrainModel: 'coastway_170',
    sandbox: {
      infiniteEnergy: false,
      freeShopping: false,
      noRentOrPowerCuts: false,
      open247: false,
      always5Star: false,
      autoCarePets: false,
      speedBoost2x: false,
      freezeClock: false,
      millionaireFloor: false,
      autoMaxNeighbours: false,
      autoRefillMeter: false,
      stealthMode: false,
    },
    totalEarnedEver: 0,
    nightsOutCount: 0,
    quizWins: 0,
    lastSavedAt: Date.now(),
    activeLifeEvent: null,
    lastLifeEventDay: 0,
    activeAccident: null,
    activePublicRide: null,
    transitDayPassDay: 0,
    activeScranGig: null,
    scranRiderCompleted: 0,
    scranRiderRating: 4.9,
    streetNpcHearts: {},
    currentFloor: 0,
    viewingPropertyId: null,
    savedPropertyGoalId: null,
    calendarMonth: new Date().getMonth() + 1,
    calendarDay: new Date().getDate(),
    christmasLights: {
      ownedOutdoorItems: {},
      mounted: [],
      lightsEnabled: true,
      pendingOrders: [],
    },
    snowmenBuilt: [],
    activePizzaCut: null,
    seatedAt: null,
    fuelPricePerLitre: 1.46,
    casinoChips: 0,
    stockPrices: Object.fromEntries(STOCK_CATALOG.map((s) => [s.ticker, s.basePrice])),
    stockHistory: Object.fromEntries(
      STOCK_CATALOG.map((s) => [
        s.ticker,
        [
          Math.round(s.basePrice * 0.96 * 100) / 100,
          Math.round(s.basePrice * 0.99 * 100) / 100,
          Math.round(s.basePrice * 0.975 * 100) / 100,
          Math.round(s.basePrice * 1.015 * 100) / 100,
          s.basePrice,
        ],
      ])
    ),
    stockPortfolio: {},
    goldPricePerGram: INITIAL_GOLD_PRICE_PER_GRAM,
    goldHistory: [65.2, 66.4, 65.9, 67.8, INITIAL_GOLD_PRICE_PER_GRAM],
    goldHoldingsGrams: 0,
    goldAvgBuyPrice: 0,
    fixedDeposits: [],
    mutualFundNavs: Object.fromEntries(MUTUAL_FUND_CATALOG.map((m) => [m.id, m.baseNav])),
    mutualFundHistory: Object.fromEntries(
      MUTUAL_FUND_CATALOG.map((m) => [
        m.id,
        [
          Math.round(m.baseNav * 0.97 * 100) / 100,
          Math.round(m.baseNav * 0.985 * 100) / 100,
          Math.round(m.baseNav * 0.992 * 100) / 100,
          m.baseNav,
        ],
      ])
    ),
    mutualFundHoldings: {},
    collateralLoans: [],
    usedCarLot: generateUsedCarLot(1),
    stationGateOpen: false,
    scenicTrainJourney: null,
    sippingDrink: null,
    showerActive: false,
  };
}

export function calculateHomeComfort(state: GameState): number {
  let score = 1.0;
  state.furniturePlaced
    .filter((f) => f.zone === 'home' || f.zone === 'garden')
    .forEach((f) => {
      const def = DOORSTEP_CATALOG.find((d) => d.id === f.itemId);
      const extra = EXTRA_FURNITURE_CATALOG.find((d) => d.id === f.itemId);
      if (def) score += def.comfort * 0.55;
      else if (extra) score += extra.comfort * 0.45;
    });
  if (state.wallPaint !== '#ebe5d8') score += 0.4;
  if (state.floorStyle !== 'lino') score += 0.5;
  if (state.gardenDone) score += 0.5;
  if (state.xmasLightsHome) score += 0.3;
  const prop = PROPERTY_CATALOG.find((p) => p.id === state.currentHomeId);
  if (prop && prop.bedrooms >= 5) score += 1.0;
  return Math.min(5, Math.max(1, Math.round(score * 2) / 2));
}

export function calculateNetWorth(state: GameState): number {
  const savings = state.savingsPots.reduce((a, p) => a + p.balance, 0);
  const props = state.ownedProperties.reduce((a, p) => a + p.value, 0);
  const cars = state.ownedVehicles.reduce((a, v) => a + v.currentValue, 0);
  const biz = state.business ? state.business.account + state.business.depositHeld : 0;
  const loans = state.loans.reduce((a, l) => a + l.remaining, 0);
  const cardDebt = Object.values(state.creditCards || {}).reduce((a, c) => a + c.balance, 0);
  const payLater = (state.payLaterTabs || []).filter((t) => !t.paid).reduce((a, t) => a + t.amount, 0);
  return Math.round(state.cash + savings + props + cars + biz - loans - cardDebt - payLater);
}

export function calculateLifestyleHappiness(state: GameState): number {
  // Money brings happiness! Wealth, luxury phone, villa, car, Infinity card, pets, friends all lift happiness
  const netWorth = calculateNetWorth(state);
  const wealthBonus = Math.min(28, Math.floor(Math.log10(Math.max(10, netWorth + 100)) * 4.5));
  const phoneDef = PHONE_MODELS.find((p) => p.id === state.phoneModel);
  const phoneBonus = phoneDef ? phoneDef.happinessBonus * 0.5 : 0;
  const propDef = PROPERTY_CATALOG.find((p) => p.id === state.currentHomeId);
  const homeBonus = propDef ? propDef.happinessBonus * 0.45 : 0;
  const carBonus = state.ownedVehicles.length > 0 ? Math.min(14, 4 + Math.floor(Math.max(...state.ownedVehicles.map((v) => v.purchasePrice)) / 4000)) : 0;
  const infinityBonus = state.creditCards?.obsidian_infinity?.unlocked ? 18 : 0;
  const petBonus = Math.min(10, state.pets.length * 5);
  const comfortBonus = calculateHomeComfort(state) * 2.5;
  const base = 24 + wealthBonus + phoneBonus + homeBonus + carBonus + infinityBonus + petBonus + comfortBonus;
  const penalty = (state.hunger < 20 ? 12 : 0) + (state.energy < 20 ? 10 : 0) + (state.stress > 70 ? 8 : 0);
  return Math.max(5, Math.min(100, Math.round(base - penalty)));
}

export function useGameStore(paused = false) {
  const [state, setState] = useState<GameState>(() => {
    const base = createInitialState();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameState>;
        const mergedAppOrder = Array.from(new Set([...(parsed.appOrder || base.appOrder), ...base.appOrder]));
        return {
          ...base,
          ...parsed,
          storyStepsDone:(parsed.storyStepsDone||[]).map((id:string)=>id==='st_credit_card'?'st_furnish':id),
          gesture: undefined,serviceLine:undefined,
          upiId: parsed.upiId || base.upiId,
          idWallet: {
            aadhaar: { ...base.idWallet.aadhaar, ...(parsed.idWallet?.aadhaar || {}) },
            pan: { ...base.idWallet.pan, ...(parsed.idWallet?.pan || {}) },
            drivingLicence: { ...base.idWallet.drivingLicence, ...(parsed.idWallet?.drivingLicence || {}) },
            passport: { ...base.idWallet.passport, ...(parsed.idWallet?.passport || {}) },
          },
          mobilePlan: { ...base.mobilePlan, ...(parsed.mobilePlan || {}) },
          kettleNet: { ...base.kettleNet, ...(parsed.kettleNet || {}) },
          weeklyRent:parsed.currentHomeId==='home_13'&&parsed.weeklyRent===85?72:parsed.weeklyRent??base.weeklyRent,
          bills: Array.isArray(parsed.bills) && parsed.bills.length>0?parsed.bills.map((b: GameState['bills'][number])=>b.category==='rent'&&b.amount===85&&parsed.currentHomeId==='home_13'?{...b,amount:72}:b): base.bills,
          doorstepOrders: Array.isArray(parsed.doorstepOrders) ? parsed.doorstepOrders : [],
          publicGarage: { ...base.publicGarage, ...(parsed.publicGarage || {}) },
          economy: { ...base.economy, ...(parsed.economy || {}) },
          travelHistory: Array.isArray(parsed.travelHistory) ? parsed.travelHistory : [],
          creditCards: {
            starter: { ...base.creditCards.starter, ...(parsed.creditCards?.starter || {}) },
            silver: { ...base.creditCards.silver, ...(parsed.creditCards?.silver || {}) },
            gold: { ...base.creditCards.gold, ...(parsed.creditCards?.gold || {}) },
            obsidian_infinity: { ...base.creditCards.obsidian_infinity, ...(parsed.creditCards?.obsidian_infinity || {}) },
          },
          insurance: { ...base.insurance, ...(parsed.insurance || {}) },
          petVerification: { ...base.petVerification, ...(parsed.petVerification || {}) },
          council: { ...base.council, ...(parsed.council || {}) },
          skills: { ...base.skills, ...(parsed.skills || {}) },
          settings: { ...base.settings, ...(parsed.settings || {}) },
          sandbox: { ...base.sandbox, ...(parsed.sandbox || {}) },
          christmasLights: {
            ownedOutdoorItems: parsed.christmasLights?.ownedOutdoorItems || {},
            mounted: Array.isArray(parsed.christmasLights?.mounted) ? parsed.christmasLights!.mounted : [],
            lightsEnabled: parsed.christmasLights?.lightsEnabled ?? true,
            pendingOrders: Array.isArray(parsed.christmasLights?.pendingOrders) ? parsed.christmasLights!.pendingOrders : [],
          },
          snowmenBuilt: Array.isArray(parsed.snowmenBuilt) ? parsed.snowmenBuilt : [],
          currentFloor: parsed.currentFloor ?? 0,
          viewingPropertyId: null,
          savedPropertyGoalId: parsed.savedPropertyGoalId ?? null,
          calendarMonth: parsed.calendarMonth ?? base.calendarMonth,
          calendarDay: parsed.calendarDay ?? base.calendarDay,
          activePizzaCut: null,
          seatedAt: null,
          scenicTrainJourney: null,
          showerActive: false,
          sippingDrink: null,
          fuelPricePerLitre: parsed.fuelPricePerLitre ?? base.fuelPricePerLitre,
          casinoChips: parsed.casinoChips ?? 0,
          stockPrices: { ...base.stockPrices, ...(parsed.stockPrices || {}) },
          stockHistory: { ...base.stockHistory, ...(parsed.stockHistory || {}) },
          stockPortfolio: parsed.stockPortfolio || {},
          goldPricePerGram: parsed.goldPricePerGram ?? base.goldPricePerGram,
          goldHistory: Array.isArray(parsed.goldHistory) && parsed.goldHistory.length > 0 ? parsed.goldHistory : base.goldHistory,
          goldHoldingsGrams: parsed.goldHoldingsGrams ?? 0,
          goldAvgBuyPrice: parsed.goldAvgBuyPrice ?? 0,
          fixedDeposits: Array.isArray(parsed.fixedDeposits) ? parsed.fixedDeposits : [],
          mutualFundNavs: { ...base.mutualFundNavs, ...(parsed.mutualFundNavs || {}) },
          mutualFundHistory: { ...base.mutualFundHistory, ...(parsed.mutualFundHistory || {}) },
          mutualFundHoldings: parsed.mutualFundHoldings || {},
          collateralLoans: Array.isArray(parsed.collateralLoans) ? parsed.collateralLoans : [],
          usedCarLot: Array.isArray(parsed.usedCarLot) && parsed.usedCarLot.length > 0 ? parsed.usedCarLot : base.usedCarLot,
          stationGateOpen: false,
          appOrder: mergedAppOrder,
          health: parsed.health ?? 100,
          ownedVehicles: (parsed.ownedVehicles || []).map((v) => ({
            ...v,
            hp: v.hp ?? 100,
            maxHp: v.maxHp ?? 100,
            fuel: v.fuel ?? 100,
            engineHealth: v.engineHealth ?? 100,
            bodyWear: v.bodyWear ?? 100,
            tireWear: v.tireWear ?? 100,
            pucValidUntilDay: v.pucValidUntilDay ?? ((parsed.day || 1) + 14),
            serviceHealth: v.serviceHealth ?? 100,
            lastServicedDay: v.lastServicedDay ?? (parsed.day || 1),
            parkedAt: v.parkedAt ?? 'home_bay',
          })),
          phase: 'loading',
        };
      }
    } catch {
      // ignore corrupted save
    }
    return base;
  });

  const [hasExistingSave, setHasExistingSave] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const pushToast = useCallback((text: string, tier: 'green' | 'charcoal' | 'red' = 'green', icon?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, tier, text, icon, createdAt: Date.now() }, ...prev].slice(0, 3));
    soundEngine.playToast(tier);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const saveNow = useCallback((customState?: GameState) => {
    const s = customState || stateRef.current;
    try {
      const toSave = { ...s, lastSavedAt: Date.now() };
      // Prefer losing an old gallery preview over losing a forty-day campaign.
      for(;;){
        try{localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));break}
        catch(error){
          if(!toSave.photos.length)throw error;
          toSave.photos=toSave.photos.slice(0,-1);
        }
      }
      setHasExistingSave(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const updateState = useCallback((updater: (prev: GameState) => GameState) => {
    setState((prev) => {
      const next = updater(prev);
      if(next.seatedAt&&!prev.seatedAt){
        return {...next,seatedAt:{...next.seatedAt,returnPos:prev.playerPos}};
      }
      if(next.hunger>prev.hunger && next.gesture===prev.gesture && !prev.sleeping && !next.sandbox.infiniteEnergy){
        return {...next,gesture:{action: next.hunger-prev.hunger<=14?'drink':'eat',started:Date.now()}};
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (state.phase !== 'playing') return;
    const save = () => {
      if (!saveNow()) pushToast('Autosave failed. Check browser storage space and permissions.', 'red');
    };
    const whenHidden = () => { if (document.hidden) save(); };
    const timer = window.setInterval(save, 30000);
    document.addEventListener('visibilitychange', whenHidden);
    window.addEventListener('pagehide', save);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', whenHidden);
      window.removeEventListener('pagehide', save);
    };
  }, [state.phase, saveNow, pushToast]);

  useEffect(() => {
    if (paused || !state.townWalk) return;
    const next = checkIn(state);
    if (next === state) return;
    setState(checkIn);
    if (!next.townWalk) return;
    const count = next.townWalk.stamps;
    pushToast(count === WALK_STOPS.length
      ? `Riverside walk complete! +£${WALK_REWARD} and +5 fitness.`
      : `Stamp ${count}/3 · Next stop, ${WALK_STOPS[count].name}`, 'green', '🥾');
  }, [state, paused, pushToast]);

  // Sync audio volume with settings
  useEffect(() => {
    soundEngine.updateVolume(state.settings.masterVolume, state.settings.sfxEnabled);
    soundEngine.setRainAmbience(
      !paused && state.phase === 'playing' &&
        (state.weather === 'Rainy' || state.weather === 'Stormy') &&
        state.scene === 'outdoors' &&
        state.settings.ambienceEnabled
    );
  }, [paused, state.settings.masterVolume, state.settings.sfxEnabled, state.settings.ambienceEnabled, state.weather, state.phase, state.scene]);

  // Complete a Goal helper
  const triggerGoal = useCallback((goalId: string) => {
    if (stateRef.current.goalsDone.includes(goalId)) return;
    setState((prev) => {
      if (prev.goalsDone.includes(goalId)) return prev;
      const g = GOALS_LIST.find((x) => x.id === goalId);
      if (!g) return prev;
      const nextCash = prev.cash + (g.cashReward || 0);
      const nextStorage = [...prev.furnitureStorage];
      if (g.itemReward) {
        const existing = nextStorage.find((i) => i.itemId === g.itemReward);
        if (existing) existing.qty += 1;
        else nextStorage.push({ itemId: g.itemReward, qty: 1 });
      }
      const tx = g.cashReward
        ? [{ id: `g_${Date.now()}`, day: prev.day, time: formatTime(prev.hour, prev.minute), label: `Goal: ${g.title} (${g.reward})`, amount: g.cashReward }, ...prev.transactions].slice(0, 60)
        : prev.transactions;

      setTimeout(() => {
        pushToast(`Goal done: ${g.title}! ${g.reward}.`, 'green', '🏆');
        if (g.itemReward) {
          const itemDef = DOORSTEP_CATALOG.find((d) => d.id === g.itemReward);
          if (itemDef) pushToast(`${itemDef.name}: in your storage at home`, 'green', '🎁');
        }
      }, 150);

      return {
        ...prev,
        cash: nextCash,
        furnitureStorage: nextStorage,
        transactions: tx,
        goalsDone: [...prev.goalsDone, goalId],
      };
    });
  }, [pushToast]);

  // Money helper (takes from savings first if payFromSavingsFirst=true, or uses Obsidian Infinity if active)
  const adjustMoney = useCallback((delta: number, label: string, payFromSavingsFirst = false): boolean => {
    const cur = stateRef.current;
    if (delta < 0 && cur.sandbox.freeShopping) {
      soundEngine.playCashRegister();
      return true;
    }
    const cost = Math.abs(delta);
    // If Obsidian Infinity Card is active, unlimited spend is granted automatically!
    const hasInfinityActive = cur.activeCardId === 'obsidian_infinity' && cur.creditCards.obsidian_infinity?.unlocked;
    if (delta < 0 && hasInfinityActive) {
      const cashback = Math.round(cost * 0.05 * 100) / 100;
      setState((prev) => ({
        ...prev,
        cash: Math.round((prev.cash + cashback) * 100) / 100,
        totalSpentEver: prev.totalSpentEver + cost,
        happiness: Math.min(100, prev.happiness + 1),
        creditCards: {
          ...prev.creditCards,
          obsidian_infinity: {
            ...prev.creditCards.obsidian_infinity,
            totalCashbackEarned: Math.round((prev.creditCards.obsidian_infinity.totalCashbackEarned + cashback) * 100) / 100,
          },
        },
        transactions: [
          {
            id: `inf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            day: prev.day,
            time: formatTime(prev.hour, prev.minute),
            label: `∞ Infinity: ${label} (+£${cashback.toFixed(2)} cashback)`,
            amount: cashback,
          },
          ...prev.transactions,
        ].slice(0, 80),
      }));
      soundEngine.playCashRegister();
      return true;
    }

    if (delta < 0) {
      const mainSav = cur.savingsPots.find((p) => p.id === 'main_savings')?.balance || 0;
      const totalAvail = payFromSavingsFirst ? cur.cash + mainSav : cur.cash;
      if (totalAvail < cost) {
        pushToast(`Not enough funds (${label})`, 'red', '💷');
        return false;
      }
    }

    setState((prev) => {
      let nextCash = prev.cash;
      const nextPots = prev.savingsPots.map((p) => ({ ...p }));
      if (delta < 0 && payFromSavingsFirst) {
        let rem = cost;
        const main = nextPots.find((p) => p.id === 'main_savings');
        if (main && main.balance > 0) {
          const take = Math.min(main.balance, rem);
          main.balance -= take;
          rem -= take;
        }
        nextCash -= rem;
      } else {
        nextCash += delta;
      }
      if (prev.sandbox.millionaireFloor && nextCash < 10000) {
        nextCash = 10000;
      }
      const tx = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        day: prev.day,
        time: formatTime(prev.hour, prev.minute),
        label,
        amount: delta,
      };
      const creditBump = delta > 20 ? 2 : 0;
      return {
        ...prev,
        cash: Math.round(nextCash * 100) / 100,
        savingsPots: nextPots,
        creditScore: Math.min(999, prev.creditScore + creditBump),
        totalEarnedEver: delta > 0 ? prev.totalEarnedEver + delta : prev.totalEarnedEver,
        totalSpentEver: delta < 0 ? prev.totalSpentEver + cost : prev.totalSpentEver,
        transactions: [tx, ...prev.transactions].slice(0, 80),
      };
    });
    if (delta !== 0) soundEngine.playCashRegister();
    return true;
  }, [pushToast]);

  // Flexible payment helper supporting KettleUPI (2% cashback), Current Account, Savings, PayLater, or any of the 4 Credit Cards
  const payWithMethod = useCallback(
    (amount: number, label: string, method: PaymentMethod): boolean => {
      const cur = stateRef.current;
      if (cur.sandbox.freeShopping) {
        soundEngine.playCashRegister();
        return true;
      }
      if (method === 'upi') {
        if (cur.cash < amount) {
          pushToast(`Insufficient funds for KettleUPI (${label})`, 'red', '⚡');
          return false;
        }
        const cashback = Math.round(amount * 0.02 * 100) / 100;
        const ok = adjustMoney(-amount, `UPI (${cur.upiId}): ${label}`, false);
        if (ok && cashback > 0) {
          setState((prev) => ({
            ...prev,
            cash: Math.round((prev.cash + cashback) * 100) / 100,
            creditScore: Math.min(999, prev.creditScore + 1),
            transactions: [
              { id: `upicb_${Date.now()}`, day: prev.day, time: formatTime(prev.hour, prev.minute), label: `UPI 2% Cashback (${label})`, amount: cashback },
              ...prev.transactions,
            ].slice(0, 80),
          }));
        }
        return ok;
      }
      if (method === 'cash') return adjustMoney(-amount, label, false);
      if (method === 'savings') return adjustMoney(-amount, label, true);
      if (method === 'paylater') {
        const unpaidTotal = cur.payLaterTabs.filter((t) => !t.paid).reduce((a, t) => a + t.amount, 0);
        if (unpaidTotal + amount > 250) {
          pushToast('PayLater limit (£250) reached. Clear an existing tab in Bank first.', 'red', '⏳');
          return false;
        }
        setState((prev) => ({
          ...prev,
          totalSpentEver: prev.totalSpentEver + amount,
          payLaterTabs: [
            { id: `pl_${Date.now()}`, merchant: label, amount: Math.round(amount * 100) / 100, dueDay: prev.day + 7, paid: false },
            ...prev.payLaterTabs,
          ],
          transactions: [
            { id: `pltx_${Date.now()}`, day: prev.day, time: formatTime(prev.hour, prev.minute), label: `PayLater: ${label}`, amount: 0 },
            ...prev.transactions,
          ].slice(0, 80),
        }));
        soundEngine.playCashRegister();
        return true;
      }

      // Credit Card payment
      const cardDef = CREDIT_CARDS.find((c) => c.id === method);
      const cardAcc = cur.creditCards[method];
      if (!cardDef || !cardAcc?.unlocked) {
        pushToast('That credit card is not unlocked yet.', 'red', '💳');
        return false;
      }
      if (cardAcc.frozen) {
        pushToast(`${cardDef.name} is frozen due to a missed minimum payment. Pay at least the minimum due in Bank → Cards.`, 'red', '🔒');
        return false;
      }
      const isInfinity = cardDef.id === 'obsidian_infinity';
      if (!isInfinity && cardAcc.balance + amount > cardAcc.limit) {
        pushToast(`Exceeds ${cardDef.name} limit (£${cardAcc.limit.toLocaleString()}).`, 'red', '💳');
        return false;
      }
      const cashback = Math.round(amount * (cardDef.cashbackPct / 100) * 100) / 100;
      setState((prev) => {
        const prevCard = prev.creditCards[method];
        const nextBal = isInfinity ? 0 : Math.round((prevCard.balance + amount) * 100) / 100;
        const nextStmt = isInfinity ? 0 : Math.max(prevCard.statementBalance ?? prevCard.balance, nextBal);
        const nextMinDue = nextStmt <= 0 ? 0 : Math.min(nextStmt, Math.max(10, Math.round(nextStmt * 0.05 * 100) / 100));
        return {
          ...prev,
          cash: Math.round((prev.cash + cashback) * 100) / 100,
          totalSpentEver: prev.totalSpentEver + amount,
          creditScore: Math.min(999, prev.creditScore + (isInfinity ? 0 : 1)),
          creditCards: {
            ...prev.creditCards,
            [method]: {
              ...prevCard,
              balance: nextBal,
              statementBalance: nextStmt,
              minimumDue: nextMinDue,
              dueDay: prevCard.dueDay || prev.day + 28,
              totalCashbackEarned: Math.round((prevCard.totalCashbackEarned + cashback) * 100) / 100,
              statementHistory: [
                { id: `st_${Date.now()}`, day: prev.day, label, amount: -amount },
                ...(prevCard.statementHistory || []),
              ].slice(0, 30),
            },
          },
          transactions: [
            {
              id: `cc_${Date.now()}`,
              day: prev.day,
              time: formatTime(prev.hour, prev.minute),
              label: `${cardDef.name}: ${label}${cashback > 0 ? ` (+£${cashback.toFixed(2)} back)` : ''}`,
              amount: isInfinity ? cashback : -amount,
            },
            ...prev.transactions,
          ].slice(0, 80),
        };
      });
      soundEngine.playCashRegister();
      return true;
    },
    [adjustMoney, pushToast]
  );

  // Flexible Credit Card Bill Payment (minimum payment, custom amount, or full balance)
  const payCreditCardBill = useCallback(
    (cardId: keyof GameState['creditCards'], amount: number): boolean => {
      const cur = stateRef.current;
      const cardDef = CREDIT_CARDS.find((c) => c.id === cardId);
      const cardAcc = cur.creditCards[cardId];
      if (!cardDef || !cardAcc || cardAcc.balance <= 0) return false;
      const payAmt = Math.min(cardAcc.balance, Math.max(0.01, Math.round(amount * 100) / 100));
      if (!cur.sandbox.freeShopping && cur.cash < payAmt) {
        pushToast(`Not enough funds in Current Account (need £${payAmt.toFixed(2)}).`, 'red', '💳');
        return false;
      }
      setState((prev) => {
        const pc = prev.creditCards[cardId];
        const nextBal = Math.max(0, Math.round((pc.balance - payAmt) * 100) / 100);
        const nextStmt = Math.max(0, Math.round(((pc.statementBalance ?? pc.balance) - payAmt) * 100) / 100);
        const nextPaidCycle = Math.round(((pc.paidThisCycle || 0) + payAmt) * 100) / 100;
        const origMin = pc.minimumDue ?? Math.min(pc.balance, Math.max(10, Math.round(pc.balance * 0.05 * 100) / 100));
        const nextMinDue = nextBal <= 0 ? 0 : Math.max(0, Math.round((origMin - payAmt) * 100) / 100);
        const clearedMin = nextMinDue <= 0.01 || nextBal <= 0.01;
        const scoreBoost = nextBal <= 0.01 ? 14 : clearedMin ? 6 : 2;
        return {
          ...prev,
          cash: prev.sandbox.freeShopping ? prev.cash : Math.round((prev.cash - payAmt) * 100) / 100,
          creditScore: Math.min(999, prev.creditScore + scoreBoost),
          creditCards: {
            ...prev.creditCards,
            [cardId]: {
              ...pc,
              balance: nextBal,
              statementBalance: nextStmt,
              minimumDue: nextMinDue,
              paidThisCycle: nextPaidCycle,
              frozen: clearedMin ? false : pc.frozen,
              statementHistory: [
                { id: `pay_${Date.now()}`, day: prev.day, label: nextBal <= 0.01 ? 'Paid in full' : clearedMin ? 'Minimum / partial payment' : 'Card payment', amount: payAmt },
                ...(pc.statementHistory || []),
              ].slice(0, 30),
            },
          },
          transactions: [
            {
              id: `ccpay_${Date.now()}`,
              day: prev.day,
              time: formatTime(prev.hour, prev.minute),
              label: `${cardDef.name} bill payment`,
              amount: -payAmt,
            },
            ...prev.transactions,
          ].slice(0, 80),
        };
      });
      soundEngine.playCashRegister();
      pushToast(
        payAmt >= cardAcc.balance - 0.01
          ? `✅ ${cardDef.name} paid in full (£${payAmt.toFixed(2)}) — £0.00 interest next month!`
          : `💳 Paid £${payAmt.toFixed(2)} toward ${cardDef.name}.`,
        'green',
        '💳'
      );
      return true;
    },
    [pushToast]
  );

  // Advance game time (handles days, weekly Monday rhythm, bin day, sleep, taxi ETA, electric meter, Christmas deliveries, credit card cycle)
  const advanceMinutes = useCallback((mins: number, forceAdvance = false) => {
    setState((prev) => {
      if (prev.phase !== 'playing') return prev;
      if (prev.sandbox.freezeClock && !prev.sleeping && !forceAdvance) return prev;

      let totalMin = prev.minute + mins;
      let nextHour = prev.hour;
      let nextDay = prev.day;
      let crossedDay = false;
      let crossedHour = false;

      while (totalMin >= 60) {
        totalMin -= 60;
        nextHour += 1;
        crossedHour = true;
      }
      while (nextHour >= 24) {
        nextHour -= 24;
        nextDay += 1;
        crossedDay = true;
      }

      const hoursElapsed = mins / 60;
      let {energy,hunger} = vitalStep(prev,hoursElapsed);
      let hoursWithoutSleep = prev.hoursWithoutSleep + hoursElapsed;
      let sleeping = prev.sleeping;

      if (sleeping) {
        const comfort = calculateHomeComfort(prev);
        const recoveryRate = 12 + comfort * 2.4 + (prev.almanac?.market&&prev.almanac.trust>=45?3:0);
        energy = Math.min(100, prev.energy + hoursElapsed * recoveryRate);
        hoursWithoutSleep = 0;
        const elapsed = sleeping.elapsedHours + hoursElapsed;
        if (elapsed >= sleeping.targetHours) {
          sleeping = null;
          setTimeout(() => {
            if (saveNow()) pushToast('You wake up feeling rested. Game saved.', 'green', '☀️');
            else pushToast('You woke up, but your game could not be saved.', 'red');
          }, 80);
        } else {
          sleeping = { ...sleeping, elapsedHours: elapsed };
        }
      }

      // Electric key meter drain
      let electricMeter = prev.electricMeter;
      if (!prev.hasDirectDebitElectric && !prev.sandbox.noRentOrPowerCuts && !prev.sandbox.autoRefillMeter) {
        const drainPerHr = 0.6 / 24 + (prev.lightsOn ? 0.04 : 0);
        electricMeter = Math.max(0, electricMeter - drainPerHr * hoursElapsed);
        if (prev.electricMeter >= 2 && electricMeter < 2) {
          setTimeout(() => pushToast(`The meter's beeping: £${electricMeter.toFixed(2)} left. Top up at the Corner Shop or Post Office.`, 'charcoal', '⚡'), 100);
        }
      } else if (prev.sandbox.autoRefillMeter && electricMeter < 20) {
        electricMeter = 50;
      }

      // Pets drain / auto-care
      const pets = prev.pets.map((p) => {
        if (prev.sandbox.autoCarePets) {
          return { ...p, food: 100, water: 100, clean: 100, fuss: 100 };
        }
        return {
          ...p,
          food: Math.max(10, p.food - hoursElapsed * 2.5),
          water: Math.max(10, p.water - hoursElapsed * 3.0),
          clean: Math.max(10, p.clean - hoursElapsed * 1.6),
          fuss: Math.max(15, p.fuss - hoursElapsed * 2.0),
        };
      });

      const activeTaxi = prev.activeTaxi;
      let playerPos = prev.playerPos;
      // Active public transport passenger ride (Bus / Train)
      let activePublicRide = prev.activePublicRide ?? null;
      if (activePublicRide) {
        const nextEta = Math.max(0, activePublicRide.etaMins - mins * 1.15);
        const progress = Math.min(1, 1 - nextEta / Math.max(1, activePublicRide.totalEtaMins));
        if (nextEta <= 0) {
          const doneRide = activePublicRide;
          playerPos = { x: doneRide.destX, z: doneRide.destZ, heading: 0 };
          activePublicRide = null;
          setTimeout(() => pushToast(`${doneRide.mode === 'train' ? '🚆' : '🚌'} Arrived at ${doneRide.toName}!`, 'green', doneRide.mode === 'train' ? '🚆' : '🚌'), 80);
        } else {
          activePublicRide = { ...activePublicRide, etaMins: nextEta, progress };
        }
      }

      // Active Scran Delivery Rider Gig timer
      let activeScranGig = prev.activeScranGig ?? null;
      if (activeScranGig) {
        const nextRem = Math.max(0, activeScranGig.remainingMins - mins);
        activeScranGig = { ...activeScranGig, remainingMins: nextRem };
      }

      const delivery=advanceOrder(prev,mins);
      if(prev.activeScranOrder && delivery.activeScranOrder===null){
        const order=prev.activeScranOrder;
        setTimeout(()=>pushToast(order.riderName+' delivered to your doorstep. Open Fridge & hob at home to '+(order.groceries?'cook.':'eat.'),'green','🛵'),50);
      }

      // Doorstep furniture delivery queue countdown (Free 3-9d / Standard 24h / Express 1h)
      let doorstepOrders = prev.doorstepOrders || [];
      let furnitureStorage = prev.furnitureStorage;
      if (doorstepOrders.length > 0) {
        const remainingOrders: typeof doorstepOrders = [];
        let storageChanged = false;
        const nextStorage = furnitureStorage.map((s) => ({ ...s }));
        for (const ord of doorstepOrders) {
          const nextEtaHrs = Math.max(0, ord.etaHours - hoursElapsed);
          if (nextEtaHrs <= 0) {
            storageChanged = true;
            const ex = nextStorage.find((i) => i.itemId === ord.itemId);
            if (ex) ex.qty += 1;
            else nextStorage.push({ itemId: ord.itemId, qty: 1 });
            setTimeout(() => pushToast(`📦 Doorstep delivered your ${ord.itemName}! Ready in Home → Decorate.`, 'green', '📦'), 90);
          } else {
            remainingOrders.push({ ...ord, etaHours: nextEtaHrs });
          }
        }
        doorstepOrders = remainingOrders;
        if (storageChanged) furnitureStorage = nextStorage;
      }

      // Weekly/Daily events
      let cash = prev.cash;
      let ownedProperties = prev.ownedProperties;
      let council = prev.council;
      let creditScore = prev.creditScore;
      let taxesPaidTotal = prev.taxesPaidTotal;
      let savingsPots = prev.savingsPots;
      let transactions = prev.transactions;
      let mobilePlan = prev.mobilePlan;
      let bills = prev.bills || [];
      let economy = prev.economy;
      let wheelieBinOut = prev.wheelieBinOut;
      let binMissedWeeks = prev.binMissedWeeks;
      let sundayDinnerInvited = prev.sundayDinnerInvited;
      let sundayDinnerAccepted = prev.sundayDinnerAccepted;
      let dailyGlints = prev.dailyGlints;
      let jobs = prev.jobs;
      let neighbours = prev.neighbours;
      let postLetters = prev.postLetters;
      let weather = prev.weather;
      let season = prev.season;
      let activeLifeEvent = prev.activeLifeEvent ?? null;
      let lastLifeEventDay = prev.lastLifeEventDay ?? 0;
      let ownedVehicles = prev.ownedVehicles;
      let movingBooking = prev.movingBooking;
      let currentHomeId = prev.currentHomeId;
      let currentHomeAddress = prev.currentHomeAddress;
      let weeklyRent = prev.weeklyRent;
      let hasReference = prev.hasReference;
      let business = prev.business;
      const dow = getDayOfWeek(nextDay);
      const prevHourInt = Math.floor(prev.hour);
      const nextHourInt = Math.floor(nextHour);

      // Wednesday 17:00 Maureen bin reminder
      if (dow === 2 && prevHourInt < 17 && nextHourInt >= 17 && !wheelieBinOut) {
        setTimeout(() => pushToast("💬 Maureen · Kindlewick 🏠: Don't forget to put your wheelie bins out tonight!", 'charcoal'), 120);
      }

      // Thursday 08:00 Bin lorry
      if (dow === 3 && prevHourInt < 8 && nextHourInt >= 8) {
        if (wheelieBinOut) {
          wheelieBinOut = false;
          setTimeout(() => pushToast('Bin lorry collected your wheelie bin right on time!', 'green', '🗑️'), 120);
        } else {
          binMissedWeeks += 1;
          setTimeout(() => pushToast(binMissedWeeks >= 3 ? "Maureen put your bin out again — she's giving you a look!" : 'Bin day: Maureen put your bin out for you. What a gem.', 'charcoal', '🗑️'), 120);
        }
      }

      // Friday 12:00 Mum Sunday Dinner invite
      if (dow === 4 && prevHourInt < 12 && nextHourInt >= 12 && !sundayDinnerInvited) {
        sundayDinnerInvited = true;
        setTimeout(() => pushToast("💬 Mum · Family ❤️: Who's coming over on the X7 for Sunday dinner?", 'charcoal'), 150);
      }

      // Moving Day 19:00 auto-move if missed
      let furniturePlaced = prev.furniturePlaced;
      let kettleNet = prev.kettleNet;
      if (movingBooking && nextDay >= movingBooking.movingDay && !movingBooking.keysCollected && nextHourInt >= 19 && prev.scene === 'outdoors') {
        currentHomeId = movingBooking.propertyId;
        currentHomeAddress = movingBooking.address;
        weeklyRent = movingBooking.weeklyRent;
        movingBooking = null;
        // Pack Kettlenet router back into storage when moving house so it must be placed inside new home
        const hadRouter = furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
        if (hadRouter) {
          furniturePlaced = furniturePlaced.filter((f) => !(f.itemId === 'kettlenet_router' && f.zone === 'home'));
          const nextSt = furnitureStorage.map((s) => ({ ...s }));
          const ex = nextSt.find((i) => i.itemId === 'kettlenet_router');
          if (ex) ex.qty += 1;
          else nextSt.push({ itemId: 'kettlenet_router', qty: 1 });
          furnitureStorage = nextSt;
          if (kettleNet.planId) {
            kettleNet = { ...kettleNet, status: 'awaiting_router_placement' };
          }
        }
        setTimeout(() => pushToast(`Dougie & Mrs Hopkins moved your things into ${currentHomeAddress} and popped the keys through the door!`, 'green', '🔑'), 100);
      }

      // Christmas Shop next-morning ~08:15 delivery check
      let christmasLights = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
      if (christmasLights.pendingOrders.length > 0 && (nextHourInt > 8 || (nextHourInt === 8 && totalMin >= 15))) {
        const dueNow = christmasLights.pendingOrders.filter((o) => nextDay >= o.deliverDay);
        if (dueNow.length > 0) {
          const remaining = christmasLights.pendingOrders.filter((o) => nextDay < o.deliverDay);
          const nextOwned = { ...christmasLights.ownedOutdoorItems };
          const nextStorage = furnitureStorage.map((s) => ({ ...s }));
          for (const ord of dueNow) {
            if (ord.kind === 'indoor') {
              const ex = nextStorage.find((i) => i.itemId === ord.itemId);
              if (ex) ex.qty += 1;
              else nextStorage.push({ itemId: ord.itemId, qty: 1 });
              setTimeout(() => pushToast(`🎄 Delivered! ${ord.name} is in your Home Decorating storage.`, 'green', '🎄'), 90);
            } else {
              nextOwned[ord.itemId] = (nextOwned[ord.itemId] || 0) + 1;
              setTimeout(() => pushToast(`✨ Delivered! ${ord.name} — head outside your front window to put them up!`, 'green', '✨'), 90);
            }
          }
          furnitureStorage = nextStorage;
          christmasLights = { ...christmasLights, ownedOutdoorItems: nextOwned, pendingOrders: remaining };
        }
      }

      // Vehicle delivery check at 10:00
      ownedVehicles = ownedVehicles.map((v) => {
        if (!v.delivered && nextDay >= v.deliveryDay && nextHourInt >= 10) {
          setTimeout(() => pushToast(`Ray from Tully's Motors delivered your ${v.name} outside ${currentHomeAddress}!`, 'green', '🚗'), 120);
          return { ...v, delivered: true, x: -29, z: 16 };
        }
        return v;
      });

      // Player business live customer orders while open
      if (business && business.isOpen && crossedHour) {
        const tradeDef = BUSINESS_TRADES[business.trade];
        const randomItem = tradeDef.menuItems[Math.floor(Math.random() * tradeDef.menuItems.length)];
        const isRegular = Math.random() < Math.min(0.6, 0.1 + business.regulars * 0.05);
        const custNames = ['Maureen', 'Stan', 'Gary', 'Priya', 'Bev', 'Marek', 'Claire', 'Local shopper'];
        const custName = custNames[Math.floor(Math.random() * custNames.length)];
        const mult = business.priceLevel === 'Premium' ? 1.25 : business.priceLevel === 'Budget' ? 0.85 : 1;
        const price = Math.round(randomItem.price * mult * (business.marketing.openingOffer ? 0.5 : 1) * 100) / 100;
        const staffOn = business.staff.filter((s) => s.onRota);
        if (staffOn.length > 0) {
          // Staff auto-serves orders!
          business = {
            ...business,
            account: Math.round((business.account + price * (1 + staffOn.length * 0.6)) * 100) / 100,
            weeklyTakings: Math.round((business.weeklyTakings + price * (1 + staffOn.length * 0.6)) * 100) / 100,
            customersServedToday: business.customersServedToday + 1 + staffOn.length,
            regulars: business.regulars + (Math.random() < 0.25 ? 1 : 0),
            hygiene: Math.max(40, business.hygiene - 3),
            staff: business.staff.map((s) => s.onRota ? { ...s, hoursWorkedWeek: s.hoursWorkedWeek + 1, owed: Math.round((s.owed + s.wagePerHour) * 100) / 100 } : s),
          };
        } else if (business.pendingOrders.length < 4) {
          business = {
            ...business,
            pendingOrders: [
              ...business.pendingOrders,
              { id: `ord_${Date.now()}`, customerName: custName, isRegular, item: randomItem.name, price },
            ],
          };
        }
      }

      // Calendar date & Credit card cycle tracking
      let calendarMonth = prev.calendarMonth ?? (new Date().getMonth() + 1);
      let calendarDay = prev.calendarDay ?? new Date().getDate();
      let creditCards = prev.creditCards;
      let fuelPricePerLitre = prev.fuelPricePerLitre ?? 1.46;
      let stockPrices = { ...(prev.stockPrices || {}) };
      let stockHistory = { ...(prev.stockHistory || {}) };
      let goldPricePerGram = prev.goldPricePerGram ?? INITIAL_GOLD_PRICE_PER_GRAM;
      let goldHistory = [...(prev.goldHistory || [65.2, 66.4, 65.9, 67.8, INITIAL_GOLD_PRICE_PER_GRAM])];
      let fixedDeposits = [...(prev.fixedDeposits || [])];
      let mutualFundNavs = { ...(prev.mutualFundNavs || {}) };
      let mutualFundHistory = { ...(prev.mutualFundHistory || {}) };
      let mutualFundHoldings = { ...(prev.mutualFundHoldings || {}) };
      let collateralLoans = [...(prev.collateralLoans || [])];
      let usedCarLot = [...(prev.usedCarLot || [])];

      // 5 November 18:00 Bonfire Night announcement
      if (calendarMonth === 11 && calendarDay === 5 && prevHourInt < 18 && nextHourInt >= 18) {
        setTimeout(() => pushToast('🎆 Bonfire Night in Victoria Park! Come watch the bonfire and fireworks opposite Hopkins Lettings!', 'green', '🔥'), 120);
      }

      // Crossed Midnight -> New Day Reset
      if (crossedDay) {
        // Daily petrol price fluctuation (£1.32 - £1.68 / L)
        const fuelShift = (Math.random() - 0.5) * 0.09;
        fuelPricePerLitre = Math.max(1.32, Math.min(1.68, Math.round((fuelPricePerLitre + fuelShift) * 100) / 100));

        // Daily Stock Market ticks
        STOCK_CATALOG.forEach((sd) => {
          const curP = stockPrices[sd.ticker] ?? sd.basePrice;
          const pct = (Math.random() * 2 - 0.96) * sd.volatility; // slight upward drift
          const nextP = Math.max(sd.basePrice * 0.45, Math.min(sd.basePrice * 2.6, Math.round(curP * (1 + pct) * 100) / 100));
          stockPrices[sd.ticker] = nextP;
          const hist = [...(stockHistory[sd.ticker] || [sd.basePrice]), nextP].slice(-20);
          stockHistory[sd.ticker] = hist;
        });

        // Daily Gold Price tick (£56 - £118 / g)
        const goldPct = (Math.random() * 2 - 0.94) * 0.028;
        goldPricePerGram = Math.max(56, Math.min(118, Math.round(goldPricePerGram * (1 + goldPct) * 100) / 100));
        goldHistory = [...goldHistory, goldPricePerGram].slice(-20);

        // Daily Mutual Fund NAV ticks
        MUTUAL_FUND_CATALOG.forEach((mf) => {
          const curNav = mutualFundNavs[mf.id] ?? mf.baseNav;
          const dailyDrift = mf.expectedAnnualPct / 100 / 220;
          const shock = (Math.random() * 2 - 1) * mf.volatility;
          const nextNav = Math.max(mf.baseNav * 0.65, Math.round(curNav * (1 + dailyDrift + shock) * 100) / 100);
          mutualFundNavs[mf.id] = nextNav;
          mutualFundHistory[mf.id] = [...(mutualFundHistory[mf.id] || [mf.baseNav]), nextNav].slice(-20);
        });

        // Fixed Deposit maturity payouts
        fixedDeposits = fixedDeposits.map((fd) => {
          if (!fd.matured && nextDay >= fd.maturityDay) {
            cash = Math.round((cash + fd.maturityAmount) * 100) / 100;
            transactions = [
              { id: `fd_mat_${Date.now()}_${fd.id}`, day: nextDay, time: '08:00', label: `FD Matured (${fd.tenureDays}d @ ${fd.annualRatePct}%)`, amount: fd.maturityAmount },
              ...transactions,
            ];
            setTimeout(() => pushToast(`🏦 Fixed Deposit matured! £${fd.maturityAmount.toFixed(2)} credited to Current Account.`, 'green', '🏦'), 180);
            return { ...fd, matured: true };
          }
          return fd;
        });

        // Refresh Used Car Lot every 3 days if cars were sold
        if (nextDay % 3 === 1 && (usedCarLot.length === 0 || usedCarLot.some((u) => u.sold))) {
          usedCarLot = generateUsedCarLot(nextDay);
        }

        // Weekly Monday Mutual Fund SIPs & Collateral Loan EMIs
        if (dow === 0) {
          Object.keys(mutualFundHoldings).forEach((fid) => {
            const h = mutualFundHoldings[fid];
            const nav = mutualFundNavs[fid] ?? 25;
            if (h && h.sipActive && h.sipWeeklyAmount > 0 && cash >= h.sipWeeklyAmount) {
              const addUnits = Math.round((h.sipWeeklyAmount / nav) * 1000) / 1000;
              const newUnits = Math.round((h.units + addUnits) * 1000) / 1000;
              const newAvg = Math.round(((h.units * h.avgNav + h.sipWeeklyAmount) / Math.max(0.001, newUnits)) * 100) / 100;
              cash = Math.round((cash - h.sipWeeklyAmount) * 100) / 100;
              mutualFundHoldings[fid] = { ...h, units: newUnits, avgNav: newAvg };
              transactions = [
                { id: `sip_${Date.now()}_${fid}`, day: nextDay, time: '08:15', label: `Mutual Fund SIP (${fid})`, amount: -h.sipWeeklyAmount },
                ...transactions,
              ];
            }
          });

          collateralLoans = collateralLoans
            .map((cl) => {
              if (cl.remaining <= 0) return cl;
              const pay = Math.min(cl.remaining, cl.weeklyEmi);
              if (cash >= pay || prev.sandbox.noRentOrPowerCuts) {
                if (!prev.sandbox.noRentOrPowerCuts) {
                  cash = Math.round((cash - pay) * 100) / 100;
                  transactions = [
                    { id: `cl_emi_${Date.now()}_${cl.id}`, day: nextDay, time: '08:20', label: `Collateral Loan EMI (${cl.collateralLabel})`, amount: -pay },
                    ...transactions,
                  ];
                }
                creditScore = Math.min(999, creditScore + 5);
                return {
                  ...cl,
                  remaining: Math.max(0, Math.round((cl.remaining - pay) * 100) / 100),
                  weeksPaid: cl.weeksPaid + 1,
                };
              }
              creditScore = Math.max(300, creditScore - 12);
              setTimeout(() => pushToast(`⚠️ Missed EMI on ${cl.collateralLabel} loan! Credit score -12.`, 'red', '🏦'), 240);
              return cl;
            })
            .filter((cl) => cl.remaining > 0.01);
        }

        const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        calendarDay += 1;
        if (calendarDay > (daysInMonth[calendarMonth - 1] || 30)) {
          calendarDay = 1;
          calendarMonth = calendarMonth >= 12 ? 1 : calendarMonth + 1;
        }

        // Credit Card statement reminders, monthly revolving interest & late fees
        const nextCards = { ...creditCards };
        let cardsChanged = false;
        (Object.keys(nextCards) as (keyof GameState['creditCards'])[]).forEach((cid) => {
          const card = nextCards[cid];
          if (!card.unlocked || cid === 'obsidian_infinity') return;
          const cardDef = CREDIT_CARDS.find((c) => c.id === cid);
          const apr = cardDef?.apr ?? 24.9;
          const dueDay = card.dueDay || 28;

          // Reminder 2 days before due date
          if (card.balance > 0 && nextDay === dueDay - 2) {
            setTimeout(() => pushToast(`💳 ${cardDef?.name || 'Credit Card'} bill due in 2 days (Min due £${(card.minimumDue ?? 10).toFixed(2)}). Open Bank → Cards.`, 'charcoal', '💳'), 160);
          }

          // Reached billing due day!
          if (nextDay >= dueDay) {
            cardsChanged = true;
            const prevStmt = card.statementBalance ?? card.balance;
            const paid = card.paidThisCycle || 0;
            const minReq = card.minimumDue ?? Math.min(prevStmt, Math.max(10, Math.round(prevStmt * 0.05 * 100) / 100));
            const history = [...(card.statementHistory || [])];
            let nextBal = card.balance;
            let frozen = card.frozen || false;
            let lateMark = card.lateMark || false;
            let missedPayments = card.missedPayments || 0;
            let interestTotal = card.interestChargedTotal || 0;

            if (prevStmt > 0.01 && nextBal > 0.01 && !prev.sandbox.noRentOrPowerCuts) {
              // Missed minimum payment check
              if (paid + 0.01 < minReq) {
                const lateFee = 12;
                nextBal = Math.round((nextBal + lateFee) * 100) / 100;
                missedPayments += 1;
                frozen = true;
                lateMark = true;
                hasReference = false;
                creditScore = Math.max(300, creditScore - 22);
                history.unshift({ day: nextDay, label: 'Late Payment Fee', amount: -lateFee });
                setTimeout(() => pushToast(`⚠️ Missed minimum payment on ${cardDef?.name}! £12.00 fee added, card frozen & credit score -22.`, 'red', '🔒'), 200);
              }
              // Revolving monthly interest on carried-over unpaid statement balance
              const carried = Math.max(0, Math.min(nextBal, prevStmt - paid));
              if (carried > 0.01) {
                const interest = Math.round(carried * (apr / 100 / 12) * 100) / 100;
                if (interest > 0) {
                  nextBal = Math.round((nextBal + interest) * 100) / 100;
                  interestTotal = Math.round((interestTotal + interest) * 100) / 100;
                  history.unshift({ day: nextDay, label: `Interest charged (${apr}% APR)`, amount: -interest });
                  setTimeout(() => pushToast(`💳 ${cardDef?.name}: £${interest.toFixed(2)} revolving interest charged on unpaid balance.`, 'charcoal', '💳'), 220);
                }
              }
            }

            const newMinDue = nextBal <= 0 ? 0 : Math.min(nextBal, Math.max(10, Math.round(nextBal * 0.05 * 100) / 100));
            nextCards[cid] = {
              ...card,
              balance: nextBal,
              statementBalance: nextBal,
              minimumDue: newMinDue,
              dueDay: nextDay + 28,
              paidThisCycle: 0,
              lastStatementDay: nextDay,
              interestChargedTotal: interestTotal,
              missedPayments,
              frozen,
              lateMark,
              statementHistory: history.slice(0, 30),
            };
          }
        });
        if (cardsChanged) creditCards = nextCards;

        // Reset daily shift counters
        const resetJobs: GameState['jobs'] = {};
        Object.keys(jobs).forEach((k) => {
          resetJobs[k] = { ...jobs[k], workedTodayCount: 0 };
        });
        jobs = resetJobs;

        // Neighbours daily update
        const nextNb: Record<string, typeof prev.neighbours[string]> = {};
        Object.keys(neighbours).forEach((k) => {
          const nb = neighbours[k];
          nextNb[k] = prev.sandbox.autoMaxNeighbours
            ? { ...nb, hearts: 10, frosty: false, spokeToday: false }
            : { ...nb, spokeToday: false };
        });
        neighbours = nextNb;

        // Fresh daily glints
        dailyGlints = generateDailyGlints(prev.season);

        // Natural dynamic season progression every 5 days (when calendar pin is off)
        const seasonOrder: Season[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
        if (!prev.settings.seasonsByCalendar && nextDay > 1 && nextDay % 5 === 1) {
          const idx = (seasonOrder.indexOf(prev.season) + 1) % 4;
          season = seasonOrder[idx];
          setTimeout(() => pushToast(`🍂 Seasons turned! Welcome to ${season} in Kindlewick.`, 'green', season === 'Winter' ? '❄️' : season === 'Summer' ? '☀️' : season === 'Autumn' ? '🍁' : '🌸'), 120);
        }

        // Realistic seasonal weather roll (includes Stormy & Foggy!)
        const r = Math.random();
        if (season === 'Winter') weather = r < 0.34 ? 'Snowy' : r < 0.54 ? 'Foggy' : r < 0.72 ? 'Rainy' : r < 0.84 ? 'Stormy' : r < 0.94 ? 'Cloudy' : 'Sunny';
        else if (season === 'Spring') weather = r < 0.28 ? 'Rainy' : r < 0.42 ? 'Stormy' : r < 0.55 ? 'Foggy' : r < 0.78 ? 'Sunny' : 'Cloudy';
        else if (season === 'Summer') weather = r < 0.44 ? 'Sunny' : r < 0.64 ? 'Heatwave' : r < 0.78 ? 'Cloudy' : r < 0.9 ? 'Rainy' : 'Stormy';
        else weather = r < 0.26 ? 'Foggy' : r < 0.52 ? 'Rainy' : r < 0.68 ? 'Stormy' : r < 0.86 ? 'Cloudy' : 'Sunny';

        // Mobile SIM validity countdown & auto-renew
        if (mobilePlan.daysLeft > 0) {
          const nextDays = Math.max(0, mobilePlan.daysLeft - 1);
          if (nextDays === 0 && mobilePlan.autoRenew && cash >= 14.99) {
            cash = Math.round((cash - 14.99) * 100) / 100;
            mobilePlan = { ...mobilePlan, daysLeft: 28 };
            transactions = [
              { id: `sim_ar_${Date.now()}`, day: nextDay, time: '00:05', label: 'Mobile Auto-Renew (28d 5G)', amount: -14.99 },
              ...transactions,
            ];
            setTimeout(() => pushToast('📶 Mobile 5G plan auto-renewed for 28 days (£14.99).', 'green', '📶'), 140);
          } else {
            mobilePlan = { ...mobilePlan, daysLeft: nextDays };
            if (nextDays === 1) {
              setTimeout(() => pushToast('📶 Mobile data expires tomorrow! Recharge in the Recharge app.', 'charcoal', '📶'), 150);
            } else if (nextDays === 0) {
              setTimeout(() => pushToast('📵 Mobile data expired! Online apps are offline until you recharge.', 'red', '📵'), 150);
            }
          }
        }

        if(prev.almanac&&weeklyRent>0&&!bills.some(b=>b.category==='rent'))bills.push({id:'bill_rent',title:'Weekly Rent',provider:'Hopkins',category:'rent',amount:weeklyRent,dueDay:nextDay+7,autoPay:true,status:'upcoming',lateFee:0});
        bills=bills.map(b=>b.category==='rent'?{...b,title:'Weekly Rent · '+currentHomeAddress,amount:weeklyRent}:b);
        // Daily Bills check: AutoPay or Late Fees if unpaid past dueDay
        bills = bills.map((b) => {
          if(prev.almanac&&b.category==='rent'&&b.status==='paid'&&nextDay>=b.dueDay)b={...b,status:'upcoming'};
          if (b.status === 'paid') {
            if (nextDay >= b.dueDay) {
              return { ...b, status: 'upcoming' as const, dueDay: nextDay + 7, lateFee: 0 };
            }
            return b;
          }
          if (nextDay === b.dueDay) {
            if (b.autoPay && (cash >= b.amount || prev.sandbox.noRentOrPowerCuts)) {
              if (!prev.sandbox.noRentOrPowerCuts) {
                cash = Math.round((cash - b.amount) * 100) / 100;
                transactions = [
                  { id: `bill_ap_${Date.now()}_${b.id}`, day: nextDay, time: '07:00', label: `AutoPay: ${b.title}`, amount: -b.amount },
                  ...transactions,
                ];
              }
              creditScore = Math.min(999, creditScore + 3);
              setTimeout(() => pushToast(`✅ AutoPay settled ${b.title} (£${b.amount.toFixed(2)}) · Credit +3`, 'green', '🧾'), 180);
              return { ...b, status: 'paid' as const, dueDay: nextDay + 7, lateFee: 0 };
            }
            setTimeout(() => pushToast(`🧾 Bill Due Today: ${b.title} (£${b.amount.toFixed(2)}). Open Bills app!`, 'charcoal', '🧾'), 190);
            return { ...b, status: 'due' as const };
          }
          if (nextDay > b.dueDay && !prev.sandbox.noRentOrPowerCuts) {
            const addedFee = b.lateFee === 0 ? Math.max(5, Math.round(b.amount * 0.15)) : 2;
            creditScore = Math.max(300, creditScore - 6);
            setTimeout(() => pushToast(`⚠️ Overdue Bill: ${b.title}! Late fee +£${addedFee} added. Credit -6.`, 'red', '⚠️'), 210);
            return { ...b, status: 'overdue' as const, lateFee: b.lateFee + addedFee };
          }
          return b;
        });

        // Subtle vehicle service health wear
        ownedVehicles = ownedVehicles.map((v) => ({
          ...v,
          serviceHealth: Math.max(15, (v.serviceHealth ?? 100) - (v.miles > 0 ? 1 : 0)),
        }));

        // Reset Sunday dinner flags on Monday
        if (dow === 0) {
          sundayDinnerInvited = false;
          sundayDinnerAccepted = false;

          // 0.25% weekly savings interest on Mondays
          savingsPots = savingsPots.map((p) => {
            const interest = Math.round(p.balance * 0.0025 * 100) / 100;
            return { ...p, balance: Math.round((p.balance + interest) * 100) / 100 };
          });

          // Landlord Tenant Rent Cycle (with missed rent & 3-month eviction rule!)
          ownedProperties = prev.ownedProperties.map((op) => {
            if (!op.rentedOut || !op.tenant) return op;
            const t = { ...op.tenant };
            // Reliability check — unreliable tenants may skip rent
            const paidThisCycle = Math.random() * 100 < t.reliability;
            if (paidThisCycle && t.monthsUnpaid < 3) {
              cash = Math.round((cash + op.weeklyTenantRent) * 100) / 100;
              t.monthsUnpaid = 0;
              t.status = 'paid';
              creditScore = Math.min(999, creditScore + 4);
              transactions = [
                { id: `ten_${Date.now()}_${op.propertyId}`, day: nextDay, time: '08:00', label: `Tenant rent (${t.name} · ${op.address})`, amount: op.weeklyTenantRent },
                ...transactions,
              ];
            } else {
              t.monthsUnpaid += 1;
              t.status = t.monthsUnpaid >= 3 ? 'evictable' : 'late';
              setTimeout(() => {
                pushToast(
                  t.monthsUnpaid >= 3
                    ? `⚠️ ${t.name} at ${op.address} is 3 months unpaid! Open Hopkins → My Portfolio to EVICT.`
                    : `Tenant ${t.name} missed rent at ${op.address} (${t.monthsUnpaid}/3 months overdue).`,
                  t.monthsUnpaid >= 3 ? 'red' : 'charcoal',
                  '🏠'
                );
              }, 240);
            }
            return { ...op, tenant: t };
          });

          // Weekly Insurance & Council Tax automatic debit
          const insCost = INSURANCE_PLANS.reduce((acc, p) => acc + (prev.insurance[p.id] ? p.weeklyCost : 0), 0);
          if (insCost > 0 && cash >= insCost && !prev.sandbox.noRentOrPowerCuts) {
            cash = Math.round((cash - insCost) * 100) / 100;
            creditScore = Math.min(999, creditScore + 3);
            transactions = [
              { id: `ins_${Date.now()}`, day: nextDay, time: '08:05', label: 'Weekly Insurance Policies', amount: -insCost },
              ...transactions,
            ];
          }
          // Council tax weekly accrual
          const bandWeekly: Record<string, number> = { A: 24, B: 29, C: 35, D: 42, E: 52, F: 64, G: 80 };
          const cTax = bandWeekly[council.taxBand] || 24;
          if (cash >= cTax && !prev.sandbox.noRentOrPowerCuts) {
            cash = Math.round((cash - cTax) * 100) / 100;
            taxesPaidTotal += cTax;
            creditScore = Math.min(999, creditScore + 3);
            transactions = [
              { id: `ctax_${Date.now()}`, day: nextDay, time: '08:10', label: `Council Tax (Band ${council.taxBand})`, amount: -cTax },
              ...transactions,
            ];
          } else if (!prev.sandbox.noRentOrPowerCuts) {
            council = { ...council, taxOwed: council.taxOwed + cTax };
          }

          // Monday weekly rent (if renting)
          const ownsCurrent = prev.ownedProperties.some((p) => p.propertyId === currentHomeId);
          if (!ownsCurrent && !prev.sandbox.noRentOrPowerCuts && !prev.almanac) {
            if (prev.rentPaidAhead) {
              creditScore = Math.min(999, creditScore + 5);
            } else if (cash >= weeklyRent) {
              cash = Math.round((cash - weeklyRent) * 100) / 100;
              hasReference = true;
              creditScore = Math.min(999, creditScore + 6);
              transactions = [
                { id: `rent_${Date.now()}`, day: nextDay, time: '08:00', label: `Monday rent (${currentHomeAddress})`, amount: -weeklyRent },
                ...transactions,
              ];
              setTimeout(() => pushToast(`Monday rent (£${weeklyRent.toFixed(2)}) paid on time! Credit Score +6.`, 'green', '🏠'), 200);
            } else {
              creditScore = Math.max(300, creditScore - 15);
              postLetters = [
                {
                  id: `arr_${Date.now()}`,
                  from: 'HOPKINS LETTINGS',
                  dayLabel: 'MONDAY',
                  title: 'Rent overdue',
                  body: `Your Monday rent of £${weeklyRent.toFixed(2)} couldn't be taken. Pop into Hopkins or top up your account when you can.`,
                  read: false,
                },
                ...postLetters,
              ];
            }
          }

          // Business weekly rent & staff wages
          if (business) {
            const bizRent = business.premises === 'high_street' ? 220 : business.premises === 'station' ? 120 : 0;
            const totalWages = business.staff.reduce((acc, s) => acc + s.owed, 0);
            const billboardCost =
              (business.marketing.billboards.high_street ? 40 : 0) +
              (business.marketing.billboards.station ? 35 : 0) +
              (business.marketing.billboards.mill_road ? 30 : 0) +
              (business.marketing.gazetteAd ? 40 : 0);
            const totalOut = bizRent + totalWages + billboardCost;
            business = {
              ...business,
              account: Math.round((business.account - (prev.sandbox.noRentOrPowerCuts ? 0 : totalOut)) * 100) / 100,
              weeklyTakings: 0,
              customersServedToday: 0,
              awareness: Math.max(10, business.awareness - 5),
              staff: business.staff.map((s) => ({ ...s, hoursWorkedWeek: 0, owed: 0 })),
            };
          }
          // Weekly Kindlewick Economy index shift
          const deltaIdx = (Math.random() - 0.48) * 0.08;
          const nextIdx = Math.max(0.88, Math.min(1.22, Math.round((economy.index + deltaIdx) * 100) / 100));
          economy = {
            ...economy,
            index: nextIdx,
            trend: nextIdx >= 1.05 ? 'Boom' : nextIdx <= 0.95 ? 'Dip' : 'Steady',
            inflationPct: Math.round((1.5 + (nextIdx - 0.85) * 8) * 10) / 10,
          };
        }
      }

      // Realistic dynamic British weather shifts (Sunny, Cloudy, Rainy, Stormy, Foggy)
      if (crossedHour && !crossedDay && Math.random() < 0.34) {
        const shiftPool: Weather[] =
          season === 'Winter'
            ? ['Snowy', 'Cloudy', 'Foggy', 'Rainy', 'Stormy', 'Sunny']
            : season === 'Summer'
            ? ['Sunny', 'Sunny', 'Cloudy', 'Rainy', 'Heatwave', 'Stormy']
            : ['Sunny', 'Cloudy', 'Rainy', 'Rainy', 'Foggy', 'Stormy'];
        const picked = shiftPool[Math.floor(Math.random() * shiftPool.length)];
        if (picked !== weather) {
          weather = picked;
          const icon = picked === 'Stormy' ? '⛈️' : picked === 'Rainy' ? '🌧️' : picked === 'Snowy' ? '❄️' : picked === 'Foggy' ? '🌫️' : picked === 'Heatwave' ? '🔥' : picked === 'Sunny' ? '☀️' : '☁️';
          setTimeout(() => pushToast(`${icon} Kindlewick skies shifted — it's now ${picked}!`, 'charcoal', icon), 160);
        }
      }

      // Unpredictable Life Events (Hardships & Windfalls — once every ~2 days while awake)
      if (
        crossedHour &&
        !sleeping &&
        !activeLifeEvent &&
        !prev.activeAccident &&
        prev.onboardingStep >= 2 &&
        nextHourInt >= 10 &&
        nextHourInt <= 20 &&
        nextDay - lastLifeEventDay >= 2 &&
        Math.random() < 0.18
      ) {
        const pickedEvt = LIFE_EVENTS_DECK[Math.floor(Math.random() * LIFE_EVENTS_DECK.length)];
        activeLifeEvent = { ...pickedEvt };
        lastLifeEventDay = nextDay;
      }

      if (prev.sandbox.millionaireFloor && cash < 10000) cash = 10000;

      const nextStateDraft: GameState = {
        ...prev,
        day: nextDay,
        hour: nextHour,
        minute: totalMin,
        season,
        playerPos,
        energy,hunger,
        health: Math.min(100,Math.max(5,(prev.health??100)+hoursElapsed*(sleeping?12:hunger<=1?-3:hunger>45&&energy>35?2.2:0))),
        hygiene:Math.max(15,prev.hygiene-hoursElapsed*1.1),
        stress:Math.max(0,Math.min(100,prev.stress+hoursElapsed*(energy<25?2.5:-.8))),
        hoursWithoutSleep,
        sleeping,
        electricMeter,
        roomTempC: (() => {
          const curT = prev.roomTempC ?? 16.5;
          const ambient =
            season === 'Winter' ? 12.0 : season === 'Autumn' ? 15.5 : season === 'Spring' ? 17.5 : 20.5;
          const target = prev.fireplaceOn ? 24.0 : ambient;
          const rate = prev.fireplaceOn ? 4.8 : 1.8;
          const delta = Math.max(-rate * hoursElapsed, Math.min(rate * hoursElapsed, target - curT));
          return Math.round((curT + delta) * 10) / 10;
        })(),
        pets,
        activeTaxi,
        activePublicRide,
        activeScranGig,
        ...delivery,
        activeLifeEvent,
        lastLifeEventDay,
        cash,
        savingsPots,
        ownedProperties,
        council,
        creditScore,
        creditStanding: creditScore >= 760 ? 'Excellent' : creditScore >= 600 ? 'Good' : 'Building',
        taxesPaidTotal,
        transactions: transactions.slice(0, 80),
        mobilePlan,
        bills,
        doorstepOrders,
        furniturePlaced,
        furnitureStorage,
        kettleNet,
        creditCards,
        calendarMonth,
        calendarDay,
        christmasLights,
        economy,
        wheelieBinOut,
        binMissedWeeks,
        sundayDinnerInvited,
        sundayDinnerAccepted,
        dailyGlints,
        jobs,
        neighbours,
        postLetters,
        weather,
        ownedVehicles,
        movingBooking,
        currentHomeId,
        currentHomeAddress,
        weeklyRent,
        hasReference,
        business,
        rentPaidAhead: crossedDay && dow === 0 ? false : prev.rentPaidAhead,
        fuelPricePerLitre,
        stockPrices,
        stockHistory,
        goldPricePerGram,
        goldHistory,
        fixedDeposits,
        mutualFundNavs,
        mutualFundHistory,
        mutualFundHoldings,
        collateralLoans,
        usedCarLot,
      };
      const targetHappy = calculateLifestyleHappiness(nextStateDraft);
      nextStateDraft.happiness = Math.min(100, Math.max(5, Math.round(prev.happiness * 0.85 + targetHappy * 0.15)));
      const progressed=progressClock(prev,nextStateDraft);
      if(storm(progressed))return {...progressed,weather:'Stormy'};
      if(festival(progressed))return {...progressed,weather:'Snowy'};
      if(storm(prev)||festival(prev))return {...progressed,weather:'Cloudy'};
      return progressed;
    });
  }, [pushToast, saveNow]);

  const skipHours = useCallback((hours: number) => {
    advanceMinutes(hours * 60, true);
  }, [advanceMinutes]);

  // Cab motion uses elapsed wall time, independent of the half-second economy clock.
  const cabMoving = !!state.activeTaxi && (state.activeTaxi.phase === 'searching' ||
    state.activeTaxi.phase === 'in_ride' || (state.activeTaxi.phase === 'en_route_pickup' && !state.activeTaxi.arrived));
  useEffect(() => {
    if (paused || !cabMoving) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const mins = Math.min(.2, (now - last) / 1000);
      last = now;
      if (document.hidden || stateRef.current.phase !== 'playing') return;
      setState(prev => {
        if (!prev.activeTaxi) return prev;
        let activeTaxi = prev.activeTaxi;
        let playerPos = prev.playerPos;
        if (activeTaxi) {
          const driverFirst = activeTaxi.driverName.split(' ')[0];
          const advanceAlongPolyline = (
            pts: { x: number; z: number }[],
            curX: number,
            curZ: number,
            startIdx: number,
            budget: number,
            fallbackHeading: number
          ) => {
            let x = curX;
            let z = curZ;
            let idx = Math.max(1, Math.min(startIdx, pts.length - 1));
            const stop = pts[pts.length - 1];
            const braking = idx === pts.length - 1 ? Math.min(1, Math.sqrt(Math.hypot(stop.x-x,stop.z-z)/4)) : 1;
            let rem = budget * Math.max(.21, braking);
            let heading = fallbackHeading;
            let reachedEnd = false;

            while (rem > 0.01 && idx < pts.length) {
              const target = pts[idx];
              const dx = target.x - x;
              const dz = target.z - z;
              const segDist = Math.hypot(dx, dz);
              if (segDist <= 0.002) {
                x = target.x;
                z = target.z;
                idx += 1;
                continue;
              }
              heading = Math.atan2(dx, dz);
              if (rem >= segDist) {
                x = target.x;
                z = target.z;
                rem -= segDist;
                idx += 1;
              } else {
                x += (dx / segDist) * rem;
                z += (dz / segDist) * rem;
                rem = 0;
              }
            }

            if (idx >= pts.length) {
              reachedEnd = true;
              const last = pts[pts.length - 1];
              x = last.x;
              z = last.z;
            }

            // Look through the next corner. Shortest-angle blending avoids a full
            // spin when the two headings fall on opposite sides of north.
            if (idx + 1 < pts.length) {
              const turn = pts[idx], next = pts[idx + 1];
              const d = Math.hypot(turn.x - x, turn.z - z);
              const delta = Math.atan2(next.x - turn.x, next.z - turn.z) - heading;
              heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.max(0, 1 - d / 2.3) * .62;
            }

            // Calculate remaining polyline distance
            let remainingDist = 0;
            if (!reachedEnd && idx < pts.length) {
              remainingDist += Math.hypot(pts[idx].x - x, pts[idx].z - z);
              for (let i = idx; i < pts.length - 1; i++) {
                remainingDist += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
              }
            }
            let totalDist = 0;
            for (let i = 0; i < pts.length - 1; i++) {
              totalDist += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
            }

            return { x, z, idx, heading, reachedEnd, remainingDist, totalDist: Math.max(1, totalDist) };
          };

          if (activeTaxi.phase === 'searching') {
            if (Date.now() >= (activeTaxi.searchEndsAtMs ?? 0)) {
              const carDesc = activeTaxi.driverCar.toLowerCase();
              const plateStr = activeTaxi.plate;
              setTimeout(
                () => pushToast(`${driverFirst}'s on the way in a ${carDesc} (${plateStr}).`, 'green', '🚕'),
                60
              );
              activeTaxi = { ...activeTaxi, phase: 'en_route_pickup', routeIdx: 1 };
            }
          } else if (activeTaxi.phase === 'en_route_pickup') {
            const route =
              activeTaxi.pickupRoute && activeTaxi.pickupRoute.length >= 2
                ? activeTaxi.pickupRoute
                : [
                    { x: activeTaxi.cabX, z: activeTaxi.cabZ },
                    { x: activeTaxi.pickupX, z: activeTaxi.pickupZ },
                  ];
            const mv = advanceAlongPolyline(
              route,
              activeTaxi.cabX,
              activeTaxi.cabZ,
              activeTaxi.routeIdx ?? 1,
              mins * 5.8,
              activeTaxi.cabHeading
            );
            const nextEta = mv.reachedEnd ? 0 : Math.max(1, Math.ceil((mv.remainingDist / mv.totalDist) * activeTaxi.totalEtaMins));
            if (mv.reachedEnd && !activeTaxi.arrived) {
              const carDesc = activeTaxi.driverCar.toLowerCase();
              const plateStr = activeTaxi.plate;
              setTimeout(
                () => pushToast(`${driverFirst}: "I'm outside now. ${carDesc}, ${plateStr} 🚕"`, 'green', '🚕'),
                80
              );
            }
            activeTaxi = {
              ...activeTaxi,
              cabX: mv.x,
              cabZ: mv.z,
              cabHeading: mv.heading,
              routeIdx: mv.idx,
              etaMins: nextEta,
              arrived: mv.reachedEnd,
              phase: mv.reachedEnd ? 'arrived_pickup' : 'en_route_pickup',
            };
          } else if (activeTaxi.phase === 'in_ride') {
            const route =
              activeTaxi.rideRoute && activeTaxi.rideRoute.length >= 2
                ? activeTaxi.rideRoute
                : [
                    { x: activeTaxi.cabX, z: activeTaxi.cabZ },
                    { x: activeTaxi.destX, z: activeTaxi.destZ },
                  ];
            const mv = advanceAlongPolyline(
              route,
              activeTaxi.cabX,
              activeTaxi.cabZ,
              activeTaxi.routeIdx ?? 1,
              mins * 7.8,
              activeTaxi.cabHeading
            );
            const progress = mv.reachedEnd ? 1 : Math.max(0, Math.min(0.99, 1 - mv.remainingDist / mv.totalDist));
            const remMins = Math.max(1, Math.ceil((1 - progress) * Math.max(3, activeTaxi.totalEtaMins)));
            playerPos = { x: mv.x, z: mv.z, heading: mv.heading };

            // Live Kindlewick driver banter during the ride!
            let driverChatter = activeTaxi.driverChatter ?? null;
            let chatterStage = activeTaxi.chatterStage ?? 0;
            const pName = prev.character.name || 'mate';
            if (chatterStage === 0) {
              driverChatter = `Alright, ${pName}! ${activeTaxi.destName}. Won't be long.`;
              chatterStage = 1;
            } else if (chatterStage === 1 && progress >= 0.45) {
              const midQuotes = [
                'You want to see the High Street on a Friday night. Like the Wild West, it is.',
                'Been non-stop since seven this morning. Kindlewick never sleeps these days!',
                prev.weather === 'Rainy' || prev.weather === 'Stormy'
                  ? "Proper wet one out there tonight — glad you didn't have to walk it."
                  : 'Lovely stretch of road along here, best shortcut in Kindlewick.',
                'Did you see the match last night? Ref needed his eyes testing!',
              ];
              driverChatter = midQuotes[Math.floor((prev.day + activeTaxi.driverRides) % midQuotes.length)];
              chatterStage = 2;
            }

            if (mv.reachedEnd) {
              const done = { driverName: activeTaxi.driverName, destName: activeTaxi.destName, fare: activeTaxi.fare, tier: activeTaxi.tier };
              setTimeout(() => pushToast(`${driverFirst}: "Here we are — ${done.destName}. Take care!"`, 'green', '🏁'), 80);
              playerPos = { x: activeTaxi.destX, z: activeTaxi.destZ, heading: mv.heading };
              activeTaxi = {
                ...activeTaxi,
                cabX: mv.x,
                cabZ: mv.z,
                cabHeading: mv.heading,
                rideProgress: 1,
                etaMins: 0,
                inCab: false,
                phase: 'rating',
                driverChatter: null,
                rideCompleteToRate: done,
              };
            } else {
              activeTaxi = {
                ...activeTaxi,
                cabX: mv.x,
                cabZ: mv.z,
                cabHeading: mv.heading,
                routeIdx: mv.idx,
                rideProgress: progress,
                etaMins: remMins,
                driverChatter,
                chatterStage,
              };
            }
          }
        }
        return { ...prev, activeTaxi, playerPos };
      });
    }, 50);
    return () => clearInterval(timer);
  }, [cabMoving, paused, pushToast]);

  // Real-time game clock (1 real second = 1 game minute, or fast-forward during sleep)
  useEffect(() => {
    if (paused) return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      const s = stateRef.current;
      if (s.phase !== 'playing') return;
      if (s.sleeping) {
        advanceMinutes(12); // Fast time-lapse sleep!
      } else {
        advanceMinutes(0.5);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [advanceMinutes, paused]);

  // Auto-check milestone goals & storyline steps in a single batched update (never loops!)
  const totalShiftsDone = Object.values(state.jobs).reduce((a, b) => a + b.shiftsDone, 0);
  const maxJobRank = Object.values(state.jobs).reduce((a, b) => Math.max(a, b.rankIndex), 0);
  const railShiftsDone = state.jobs.coastway_rail?.shiftsDone || 0;
  const maxNeighbourHearts = Object.values(state.neighbours).reduce((a, n) => Math.max(a, n.hearts), 0);
  const maureenDone = (state.neighbours.maureen?.hearts || 0) >= 2 || !!state.neighbours.maureen?.spokeToday;
  const totalSavings = state.savingsPots.reduce((a, p) => a + p.balance, 0);
  const unlockedCardCount = Object.values(state.creditCards).filter((c) => c.unlocked).length;
  const infinityUnlocked = !!state.creditCards.obsidian_infinity?.unlocked;
  const hasRentedProperty = state.ownedProperties.some((p) => p.rentedOut);
  const hasCouncilAction =
    Object.keys(state.council.votesCast).length >= 1 ||
    state.council.hasParkingPermit ||
    state.council.hasAlcoholLicence;
  const hasScranTx =
    (!!state.activeScranOrder && !state.activeScranOrder.groceries) ||
    state.transactions.some((t) => t.label.toLowerCase().includes('scran'));
  const homeComfort = calculateHomeComfort(state);

  useEffect(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;

    const candidateGoals: string[] = [];
    const checkGoal = (cond: boolean, id: string) => {
      if (cond && !s.goalsDone.includes(id)) candidateGoals.push(id);
    };

    checkGoal(s.hasKeys && s.onboardingStep >= 2, 'first_day');
    checkGoal(s.furniturePlaced.length >= 3, 'home_sweet_home');
    checkGoal(
      s.furniturePlaced.some((f) => f.itemId === 'pine_bed') || s.furnitureStorage.some((f) => f.itemId === 'pine_bed'),
      'proper_bed'
    );
    checkGoal(!!s.kettlenetPlan || !!s.kettleNet.planId, 'get_connected');
    checkGoal(s.hasBike, 'market_day');
    checkGoal(s.pets.length >= 1, 'friend_for_life');
    checkGoal(s.findsFound.length >= 5, 'magpie');
    checkGoal(totalShiftsDone >= 3, 'grafter');
    checkGoal(maxJobRank >= 1, 'off_probation');
    checkGoal(maxJobRank >= 2, 'employee_month');
    checkGoal(maxNeighbourHearts >= 2, 'good_neighbour');
    checkGoal(maxNeighbourHearts >= 5, 'best_of_friends_dad');
    checkGoal(maxNeighbourHearts >= 10, 'best_of_friends_mum');
    checkGoal(s.hasReference, 'model_tenant');
    checkGoal(totalSavings >= 100, 'nest_egg');
    checkGoal(totalSavings >= 500, 'rainy_day');
    checkGoal(s.currentHomeId !== 'home_13', 'moving_up');
    checkGoal(!!s.business, 'own_boss');
    checkGoal(!!s.business && s.business.regulars >= 5, 'the_usual');
    checkGoal(s.quizWins >= 1, 'quiz_champion');
    checkGoal(homeComfort >= 5, 'dream_flat');

    const candidateStorySteps: string[] = [...(s.pendingStorySteps??[])];
    const checkStory = (cond: boolean, stepId: string) => {
      if (cond && !s.storyStepsDone.includes(stepId) && !candidateStorySteps.includes(stepId)) candidateStorySteps.push(stepId);
    };

    checkStory(s.hasKeys, 'st_keys');
    checkStory(maureenDone, 'st_maureen');
    checkStory(totalShiftsDone >= 1, 'st_first_shift');
    checkStory(s.quizWins >= 1 || s.nightsOutCount >= 1, 'st_quiz');
    checkStory(hasScranTx, 'st_scran');
    checkStory(s.furniturePlaced.some(f=>f.zone==='home'), 'st_furnish');
    checkStory(s.ownedVehicles.length >= 1, 'st_car');
    checkStory(s.phoneModel !== 'kettle_se', 'st_phone');
    checkStory(railShiftsDone >= 1, 'st_train');
    checkStory(!!s.business, 'st_business');
    checkStory(s.pets.length >= 1, 'st_pet');
    checkStory(hasCouncilAction, 'st_council');
    checkStory(hasRentedProperty, 'st_landlord');
    checkStory(infinityUnlocked, 'st_infinity');
    checkStory(s.currentHomeId === 'prop_villa_5bhk' || s.currentHomeId === 'prop_estate_7bhk', 'st_villa');

    if(s.almanac)candidateStorySteps.length=0;
    if (candidateGoals.length === 0 && candidateStorySteps.length === 0) return;

    const allObjectives = STORY_CHAPTERS.flatMap((c) => c.objectives);
    const toastsToFire: { text: string; icon: string }[] = [];
    for (const goalId of candidateGoals) {
      const g = GOALS_LIST.find((x) => x.id === goalId);
      if (g) toastsToFire.push({ text: `Goal done: ${g.title}! ${g.reward}.`, icon: '🏆' });
    }
    // Give the next prompt once prior objectives are complete. Earlier actions
    // still count, but piecemeal late-game rewards cannot skip a chapter.
    const eligible = [...s.storyStepsDone];
    for (const obj of allObjectives) {
      if (eligible.includes(obj.id)) continue;
      if (!candidateStorySteps.includes(obj.id)) break;
      eligible.push(obj.id);
    }
    const pending=candidateStorySteps.filter(id=>!eligible.includes(id));
    const newPending=pending.some(id=>!s.pendingStorySteps?.includes(id));
    candidateStorySteps.splice(0,candidateStorySteps.length,...eligible.slice(s.storyStepsDone.length));
    if(!newPending && !candidateStorySteps.length && !candidateGoals.length)return;
    for (const stepId of candidateStorySteps) {
      const obj = allObjectives.find((o) => o.id === stepId);
      if (obj) {
        toastsToFire.push({
          text: `Story Milestone: ${obj.label} (+£${obj.rewardCash}, +${obj.rewardHappiness} Happiness!)`,
          icon: '📖',
        });
      }
    }

    setState((prev) => {
      const goalsToAdd = candidateGoals.filter((id) => !prev.goalsDone.includes(id));
      const stepsToAdd = candidateStorySteps.filter((id) => !prev.storyStepsDone.includes(id));
      if (!newPending && goalsToAdd.length === 0 && stepsToAdd.length === 0) return prev;

      let nextCash = prev.cash;
      let nextHappiness = prev.happiness;
      let nextCreditScore = prev.creditScore;
      const nextStorage = prev.furnitureStorage.map((item) => ({ ...item }));
      const nextTransactions = [...prev.transactions];
      const nextGoalsDone = [...prev.goalsDone];
      const nextStepsDone = [...prev.storyStepsDone];

      for (const goalId of goalsToAdd) {
        const g = GOALS_LIST.find((x) => x.id === goalId);
        if (!g) continue;
        nextGoalsDone.push(goalId);
        if (g.cashReward) {
          nextCash += g.cashReward;
          nextTransactions.unshift({
            id: `g_${Date.now()}_${goalId}`,
            day: prev.day,
            time: formatTime(prev.hour, prev.minute),
            label: `Goal: ${g.title} (${g.reward})`,
            amount: g.cashReward,
          });
        }
        if (g.itemReward) {
          const existing = nextStorage.find((i) => i.itemId === g.itemReward);
          if (existing) existing.qty += 1;
          else nextStorage.push({ itemId: g.itemReward, qty: 1 });
        }
      }

      for (const stepId of stepsToAdd) {
        const obj = allObjectives.find((o) => o.id === stepId);
        if (!obj) continue;
        nextStepsDone.push(stepId);
        nextCash += obj.rewardCash;
        nextHappiness = Math.min(100, nextHappiness + obj.rewardHappiness);
        nextCreditScore = Math.min(999, nextCreditScore + 8);
      }

      let nextChap = 1;
      for (const ch of STORY_CHAPTERS) {
        if (ch.objectives.every((o) => nextStepsDone.includes(o.id))) {
          nextChap = Math.min(5, ch.chapter + 1);
        } else break;
      }

      return {
        ...prev,
        cash: Math.round(nextCash * 100) / 100,
        happiness: nextHappiness,
        creditScore: nextCreditScore,
        furnitureStorage: nextStorage,
        transactions: nextTransactions.slice(0, 80),
        goalsDone: nextGoalsDone,
        natterThreads:storyMessages(prev,stepsToAdd),
        pendingStorySteps:pending,
        storyStepsDone: nextStepsDone,
        storyChapter: nextChap,
      };
    });

    if (toastsToFire.length > 0) {
      window.setTimeout(() => {
        toastsToFire.slice(0, 3).forEach((t) => pushToast(t.text, 'green', t.icon));
      }, 120);
    }
  }, [
    state.phase,
    state.hasKeys,
    state.onboardingStep,
    state.furniturePlaced.length,
    state.furnitureStorage.length,
    state.kettlenetPlan,
    state.kettleNet.planId,
    state.hasBike,
    state.pets.length,
    state.findsFound.length,
    state.hasReference,
    state.currentHomeId,
    state.business?.regulars,
    state.quizWins,
    state.nightsOutCount,
    state.ownedVehicles.length,
    state.phoneModel,
    totalShiftsDone,
    maxJobRank,
    railShiftsDone,
    maxNeighbourHearts,
    maureenDone,
    totalSavings,
    unlockedCardCount,
    infinityUnlocked,
    hasRentedProperty,
    hasCouncilAction,
    hasScranTx,
    homeComfort,
    pushToast,
  ]);

  // Helper: Launch player business
  const launchBusiness = useCallback((trade: BusinessTrade, premises: BusinessPremises, customName?: string, free = false) => {
    const cur = stateRef.current;
    const upfront = premises === 'market' ? 225 : premises === 'station' ? 600 : 1100;
    if (!free && !adjustMoney(-upfront, `Open ${BUSINESS_TRADES[trade].label} (${premises})`, true)) {
      return false;
    }
    const tradeDef = BUSINESS_TRADES[trade];
    const defaultSupplies: Record<string, number> = {};
    tradeDef.supplies.forEach((s) => {
      defaultSupplies[s.id] = s.batch;
    });
    const shopfront: ShopfrontConfig = {
      name: customName || `${cur.character.name}'s ${tradeDef.label}`,
      signStyle: 'Cream, dark letters',
      paintColor: '#22543d',
      paintName: 'Racing green',
      awningStyle: 'Green stripes',
    };
    setState((prev) => ({
      ...prev,
      business: {
        trade,
        premises,
        shopfront,
        account: 150,
        reputation: 3.6,
        awareness: 24,
        regulars: 2,
        hygiene: 100,
        isOpen: false,
        openHour: 9,
        closeHour: 18,
        priceLevel: 'Fair',
        depositHeld: premises === 'high_street' ? 880 : premises === 'station' ? 480 : 150,
        openedDay: prev.day,
        weeklyTakings: 0,
        hasSecondTill: false,
        hasMarketOutlet: premises === 'market',
        supplies: defaultSupplies,
        staff: [],
        applicants: [],
        windowCardUp: false,
        marketing: {
          leafletsLeft: 0,
          billboards: { high_street: false, station: false, mill_road: false },
          gazetteAd: false,
          aBoard: false,
          windowPosters: false,
          openingOffer: false,
          loyaltyCard: false,
        },
        reviews: [
          { id: 'rev_init', author: 'Maureen', stars: 5, text: 'Lovely to see a fresh face opening up in Kindlewick! Best of luck!', day: prev.day },
        ],
        activeEvent: null,
        customersServedToday: 0,
        pendingOrders: [
          { id: 'ord_first', customerName: 'Maureen', isRegular: true, item: tradeDef.menuItems[0].name, price: tradeDef.menuItems[0].price },
        ],
      },
    }));
    pushToast(`${shopfront.name} is yours! Check your second phone page for Business Apps.`, 'green', '🏪');
    saveNow();
    return true;
  }, [adjustMoney, pushToast, saveNow]);

  // Start a new life (Normal authentic mode OR Creative Sandbox mode)
  const startNewLife = useCallback((char?: CharacterConfig, mode: 'normal' | 'sandbox' = 'normal') => {
    const initial = createInitialState();
    const fresh = mode==='normal'?begin(initial):initial;
    if (char) fresh.character = char;
    fresh.gameMode = mode;
    fresh.settings.sandboxEnabled = mode === 'sandbox';
    fresh.phase = 'cutscene';
    setState(fresh);
    saveNow(fresh);
  }, [saveNow]);

  // Teleport helper (supports both catalog property IDs and world building IDs)
  const teleportToBuilding = useCallback((buildingId: string) => {
    const resolvedId = resolveHomeBuildingId(buildingId);
    const b = TOWN_BUILDINGS.find((x) => x.id === buildingId || x.id === resolvedId);
    if (!b) return;
    setState((prev) => ({
      ...prev,
      scene: 'outdoors',
      vehicleMode: prev.vehicleMode === 'train' ? 'foot' : prev.vehicleMode,
      trainCab: { ...prev.trainCab, active: false, boarded: false },
      playerPos: { x: b.doorX, z: b.doorZ, heading: 0 },
    }));
    soundEngine.playClick();
  }, []);

  // Spawn vehicle instantly (from Sandbox or Tully's delivery)
  const spawnVehicleNow = useCallback((modelId: string, colorIdx = 0, free = false, taxUpfront = false) => {
    const model = VEHICLE_BROCHURE.find((m) => m.id === modelId) || VEHICLE_BROCHURE[4];
    const color = model.colors[colorIdx] || model.colors[0];
    const taxCost = taxUpfront ? model.taxYear : 0;
    const total = model.price + taxCost;
    if (!free && !adjustMoney(-total, `Bought ${model.name} (${color.name})`, true)) {
      return false;
    }
    const existing = stateRef.current.ownedVehicles || [];
    const candidateBays: [number, number, number][] = [
      [-29.2, 15.6, 0],
      [-29.2, 11.4, 0],
      [-29.2, 19.8, 0],
      [-37.5, -4.2, Math.PI / 2],
      [-37.5, -8.0, Math.PI / 2],
      [14.2, -5.2, Math.PI / 2],
      [21.4, -5.2, Math.PI / 2],
      [-10.2, 33.4, Math.PI / 2],
    ];
    const freeBay =
      candidateBays.find(
        ([bx, bz]) => !existing.some((v) => v.delivered && Math.hypot(v.x - bx, v.z - bz) < 3.4)
      ) || [-29.2 - existing.length * 0.4, 15.6 + (existing.length % 4) * 3.8, 0];
    const newVeh: OwnedVehicle = {
      id: `veh_${Date.now()}`,
      modelId: model.id,
      name: model.name,
      category: model.category,
      bikeStyle: model.bikeStyle,
      colorName: color.name,
      colorHex: color.hex,
      purchasePrice: model.price,
      currentValue: Math.round(model.price * 0.85),
      miles: 0,
      hp: 100,
      maxHp: 100,
      fuel: 100,
      engineHealth: 100,
      bodyWear: 100,
      tireWear: 100,
      taxPer4Wk: model.tax4Wk,
      insurancePer4Wk: model.insurance4Wk,
      taxPaidUpfrontUntilDay: taxUpfront ? stateRef.current.day + 336 : stateRef.current.day,
      pucValidUntilDay: stateRef.current.day + 14,
      serviceHealth: 100,
      lastServicedDay: stateRef.current.day,
      parkedAt: 'home_bay',
      delivered: free,
      deliveryDay: free ? stateRef.current.day : stateRef.current.day + model.readyDays,
      x: freeBay[0],
      z: freeBay[1],
      heading: freeBay[2],
    };
    setState((prev) => ({
      ...prev,
      ownedVehicles: [...prev.ownedVehicles, newVeh],
      happiness: Math.min(100, prev.happiness + 12),
      natterThreads: prev.natterThreads.map((th) =>
        th.id === 'family'
          ? {
              ...th,
              unread: th.unread + 1,
              messages: [
                ...th.messages,
                {
                  id: `dad_car_${Date.now()}`,
                  sender: 'Dad',
                  text: `NEW ${model.name.toUpperCase()}. VERY NICE. THEY LOSE A THIRD THE MINUTE YOU DRIVE OFF`,
                  time: formatTime(prev.hour, prev.minute),
                },
              ],
            }
          : th
      ),
      postLetters: [
        {
          id: `tully_let_${Date.now()}`,
          from: "TULLY'S MOTORS",
          dayLabel: 'TODAY',
          title: `Your ${model.name} paperwork`,
          body: `Cheers for your custom! Ray will bring your ${model.name} in ${color.name} right to ${prev.currentHomeAddress}. Tax and insurance with Shire Mutual Motor go out every four weeks.`,
          read: false,
        },
        ...prev.postLetters,
      ],
    }));
    pushToast(free ? `Spawned ${model.name} outside your door!` : `Ordered ${model.name}! Ray brings it in ${model.readyDays} days.`, 'green', '🚗');
    return true;
  }, [adjustMoney, pushToast]);

  // Train cab tick
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      const s = stateRef.current;
      if (document.hidden || s.phase !== 'playing' || s.scene !== 'train_cab' || !s.trainCab.active) return;

      setState((prev) => {
        const tc = { ...prev.trainCab };
        const dt = 0.1;

        if (tc.autopilot) {
          const nextIdx = Math.max(0,Math.min(COASTWAY_STATIONS.length - 1,tc.stationIndex+tc.direction));
          const targetDist = COASTWAY_STATIONS[nextIdx].dist;
          const distRem = Math.abs(targetDist - tc.distanceAlongTrack);
          if (nextIdx === tc.stationIndex) {
            tc.autopilot = false;
            tc.leverNotch = 0;
            tc.speedMph = 0;
            tc.doorsOpen = true;
            tc.boardingCount = 0;
          } else if (tc.doorsOpen) {
            if (tc.boardingCount > 0) {
              tc.boardingCount = Math.max(0, tc.boardingCount - 1);
            } else {
              tc.doorsOpen = false;
              soundEngine.playGuardBuzzer();
            }
          } else if (distRem < 25) {
            tc.leverNotch = -3;
            if (tc.speedMph < 1) {
              tc.speedMph = 0;
              tc.doorsOpen = true;
              tc.stationIndex = nextIdx;
              tc.stopsCompleted = Math.min(7, tc.stopsCompleted + 1);
              tc.boardingCount = 3;
            }
          } else if (distRem < 180) {
            tc.leverNotch = tc.speedMph > 16 ? -2 : tc.speedMph < 12 ? 1 : 0;
          } else {
            tc.leverNotch = tc.speedMph < tc.speedLimit - 3 ? 3 : tc.speedMph > tc.speedLimit ? -1 : 0;
          }
        }

        // Physics
        if (tc.doorsOpen) {
          tc.speedMph = 0;
        } else {
          const accel = tc.leverNotch > 0 ? tc.leverNotch * 2.8 : tc.leverNotch * 4.5;
          tc.speedMph = Math.max(0, Math.min(65, tc.speedMph + accel * dt - 0.12 * dt));
        }

        const metersPerSec = tc.speedMph * 0.44704;
        tc.distanceAlongTrack = Math.max(0, Math.min(6000, tc.distanceAlongTrack + metersPerSec * dt * 2.4 * tc.direction));

        // Update nearest upcoming station & speed limits
        let stIdx = 0;
        for (let i = 0; i < COASTWAY_STATIONS.length; i++) {
          if (tc.distanceAlongTrack >= COASTWAY_STATIONS[i].dist - 40) stIdx = i;
        }
        const currSt = COASTWAY_STATIONS[stIdx];
        const nextSt = COASTWAY_STATIONS[Math.min(COASTWAY_STATIONS.length - 1, stIdx + 1)];
        tc.speedLimit = currSt.limit;
        tc.nextSpeedLimit = nextSt.limit;
        tc.nextSpeedDist = Math.max(0, Math.round(nextSt.dist - tc.distanceAlongTrack));
        tc.signal = tc.nextSpeedDist < 120 && tc.speedMph > 30 ? 'amber' : 'green';

        // Speeding penalty
        if (tc.speedMph > tc.speedLimit + 4 && !prev.sandbox.always5Star) {
          tc.rideScore = Math.max(0, tc.rideScore - 0.5);
          tc.lastPenalty = `Over ${tc.speedLimit} mph limit!`;
        } else {
          tc.lastPenalty = null;
        }

        return { ...prev, trainCab: tc };
      });
    }, 100);
    return () => clearInterval(timer);
  }, [paused]);

  return {
    state,
    stateRef,
    hasExistingSave,
    toasts,
    pushToast,
    updateState,
    saveNow,
    adjustMoney,
    payWithMethod,
    payCreditCardBill,
    advanceMinutes,
    skipHours,
    triggerGoal,
    launchBusiness,
    startNewLife,
    teleportToBuilding,
    spawnVehicleNow,
  };
}
