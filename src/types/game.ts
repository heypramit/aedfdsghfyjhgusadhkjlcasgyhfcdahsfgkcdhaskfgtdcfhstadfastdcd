export type GamePhase = 'loading' | 'title' | 'creator' | 'cutscene' | 'howtoplay' | 'playing';

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type Weather = 'Sunny' | 'Cloudy' | 'Rainy' | 'Stormy' | 'Foggy' | 'Snowy' | 'Heatwave';

export type SceneMode =
  | 'outdoors'
  | 'home'
  | 'cafe_rosa'
  | 'crew_room'
  | 'tullys'
  | 'shop'
  | 'mums'
  | 'red_lion'
  | 'pennyfields'
  | 'tandoori'
  | 'hutch_hay'
  | 'train_cab'
  | 'casino'
  | 'saundersby'
  | 'scenic_train';

export type VehicleMode = 'foot' | 'bike' | 'car' | 'van' | 'bus' | 'moped' | 'motorcycle' | 'train';
export type SteeringStyle = 'stick' | 'wheel' | 'buttons';

export type Accessory = typeof import('../data/character').extras[number];

export interface CharacterConfig {
  frame?: 'Neutral' | 'Feminine' | 'Masculine';
  faceShape?: 'Oval' | 'Round' | 'Angular' | 'Heart' | 'Square' | 'Long';
  shoulderWidth?: number;
  waistWidth?: number;
  beardColor?: string;
  browStyle?: 'Soft' | 'Arched' | 'Straight' | 'Full';
  lipColor?: string;
  freckles?: boolean;
  eyeliner?: boolean;
  highlights?: number;
  hairVolume?: number;
  eyeSize?: number;
  noseSize?: number;
  bottomStyle?: typeof import('../data/character').bottoms[number];
  shoeStyle?: typeof import('../data/character').shoes[number];
  accentColor?: string;
  accessoryColor?: string;
  metalColor?: string;
  fit?: 'Tailored' | 'Regular' | 'Relaxed';
  accessories?: Accessory[];
  name: string;
  pronouns: 'he/him' | 'she/her' | 'they/them';
  skinColor: string;
  height: 'Shorter' | 'Average' | 'Taller';
  hairColor: string;
  hairStyle: string;
  facialHair: string;
  glasses: 'None' | 'Square' | 'Round' | 'Sunglasses';
  topStyle: string;
  topColor: string;
  topPattern: typeof import('../data/character').fabrics[number];
  bottomColor: string;
  shoeColor: string;
  hatStyle: typeof import('../data/character').hats[number];
  hatColor: string;
  eyeColor?: string;
  expression?: 'Friendly' | 'Cool' | 'Cheerful' | 'Focused';
  bodyBuild?: typeof import('../data/character').builds[number];
  accessory?: 'None' | 'Scarf' | 'Backpack' | 'Headphones' | 'Watch';
}

export type SavedOutfit = Pick<CharacterConfig, 'topStyle' | 'topColor' | 'topPattern' |
  'bottomColor' | 'shoeColor' | 'hatStyle' | 'hatColor' | 'shoeStyle' | 'bottomStyle' |
  'accentColor' | 'accessoryColor' | 'metalColor' | 'fit' | 'accessories'> & {
    label: string;
    glasses?: CharacterConfig['glasses'];
  };

export interface BankTransaction {
  id: string;
  day: number;
  time: string;
  label: string;
  amount: number; // positive = in, negative = out
}

export interface SavingsPot {
  id: string;
  name: string;
  balance: number;
  goalAmount?: number;
  goalLabel?: string;
  lockedMain?: boolean;
}

export interface LoanRecord {
  id: string;
  type: 'startup' | 'business' | 'mortgage';
  label: string;
  principal: number;
  remaining: number;
  weeklyPayment: number;
  interestRate: number;
  propertyId?: string;
}

export interface PostLetter {
  id: string;
  from: string;
  dayLabel: string;
  title: string;
  body: string;
  read: boolean;
}

export interface PlacedFurniture {
  uid: string;
  itemId: string;
  x: number;
  z: number;
  rotation: number; // 0, 1, 2, 3 (* 90 deg)
  zone: 'home' | 'garden' | 'shop';
  floor?: 0 | 1;
  customColor?: string;
}

export interface PetRecord {
  id: string;
  name: string;
  species: 'Hamster' | 'Guinea pig' | 'Rabbit' | 'Budgie';
  color: string;
  enclosure: 'Starter cage' | 'Large indoor playpen' | 'Deluxe hutch';
  hearts: number;
  food: number; // 0-100
  water: number; // 0-100
  clean: number; // 0-100
  fuss: number; // 0-100
  x: number;
  z: number;
}

export interface NeighbourState {
  id: string;
  name: string;
  address: string;
  role: string;
  hearts: number; // 0-10
  frosty: boolean;
  spokeToday: boolean;
  invitedBrew: boolean;
  recipeUnlocked?: string;
  favoursDone: number;
}

export interface ActiveFavour {
  id: string;
  neighbourId: string;
  type: 'feed_biscuit' | 'buy_cat_food' | 'deliver_parcel' | 'milk_run';
  title: string;
  step: 'accepted' | 'bought' | 'ready';
  reward: number;
  expiresDay: number;
}

export interface JobProgress {
  id: string;
  shiftsDone: number;
  rankIndex: number; // 0 Probation, 1 Regular, 2 Senior
  hired: boolean;
  workedTodayCount: number;
  totalEarned: number;
}

export interface ActiveShift {
  express?: boolean;
  jobId: string;
  title: string;
  startedHour: number;
  progress: number;
  target: number;
  rideScore: number;
  earningsBase: number;
  bonus: number;
  stops?: { name: string; x: number; z: number; done: boolean; action?:'pickup'|'drop'; building?:string }[];
  isNight?: boolean;
  isOvertime?: boolean;
}

export interface TrainCabState {
  active: boolean;
  signedOn: boolean;
  boarded: boolean;
  stationIndex: number; // 0..6 (Kindlewick -> Saundersby)
  direction: 1 | -1; // 1 = to Saundersby, -1 = to Kindlewick
  distanceAlongTrack: number; // 0..6000m
  speedMph: number;
  leverNotch: number; // -4 (EB), -3 (B3), -2 (B2), -1 (B1), 0 (Off), 1 (P1), 2 (P2), 3 (P3), 4 (P4)
  doorsOpen: boolean;
  boardingCount: number;
  alightingCount: number;
  signal: 'red' | 'amber' | 'green';
  speedLimit: number;
  nextSpeedLimit: number;
  nextSpeedDist: number;
  rideScore: number;
  lastPenalty: string | null;
  autopilot: boolean;
  stopsCompleted: number;
  dueTimeStr: string;
}

export type BusinessTrade = 'bubble_tea' | 'pizzeria' | 'florist' | 'pharmacy';
export type BusinessPremises = 'market' | 'station' | 'high_street';

export interface BusinessStaff {
  id: string;
  name: string;
  address: string;
  startedDay: number;
  trait: string;
  skill: number; // 40-100
  wagePerHour: number;
  hoursWorkedWeek: number;
  owed: number;
  onRota: boolean;
  isManager: boolean;
  autoOrder: boolean;
  isSpecialist?: boolean;
  assignedToMarket?: boolean;
  morale?: number; // 0-100
  loyalty?: number; // 0-100
  latePaydayAgreed?: boolean;
  latePaydayDueDay?: number;
}

export interface BusinessApplicant {
  id: string;
  name: string;
  address: string;
  trait: string;
  skill: number;
  wagePerHour: number;
  interviewDone?: boolean;
  answer?: string;
}

export interface BusinessReview {
  id: string;
  author: string;
  stars: number;
  text: string;
  day: number;
}

export interface ShopfrontConfig {
  name: string;
  signStyle: 'Cream, dark letters' | 'Cream, script' | 'White, teal letters' | 'Dark, gold letters' | 'Navy, white letters' | 'Pink, white script';
  paintColor: string;
  paintName: string;
  awningStyle: 'No awning' | 'Red stripes' | 'Green stripes' | 'Blue stripes' | 'Pink stripes' | 'Yellow stripes';
}

export interface PlayerBusiness {
  trade: BusinessTrade;
  premises: BusinessPremises;
  shopfront: ShopfrontConfig;
  account: number;
  reputation: number; // 1.0 - 5.0
  awareness: number; // 0 - 100%
  regulars: number;
  hygiene: number; // 0 - 100%
  isOpen: boolean;
  openHour: number;
  closeHour: number;
  priceLevel: 'Budget' | 'Fair' | 'Premium';
  depositHeld: number;
  openedDay: number;
  weeklyTakings: number;
  hasSecondTill: boolean;
  hasMarketOutlet: boolean;
  supplies: Record<string, number>;
  staff: BusinessStaff[];
  applicants: BusinessApplicant[];
  windowCardUp: boolean;
  marketing: {
    leafletsLeft: number;
    billboards: Record<string, boolean>; // high_street, station, mill_road
    gazetteAd: boolean;
    aBoard: boolean;
    windowPosters: boolean;
    openingOffer: boolean;
    loyaltyCard: boolean;
  };
  reviews: BusinessReview[];
  activeEvent: null | {
    type: 'food_critic' | 'hygiene_inspector' | 'pizza_party' | 'viral_rush' | 'supplier_shortage' | 'vip_catering' | 'rival_price_war' | 'staff_raise';
    title: string;
    description: string;
    reward: number;
    options?: {
      label: string;
      cost?: number;
      reputationDelta?: number;
      moraleDelta?: number;
      cashReward?: number;
      awarenessDelta?: number;
      outcomeText: string;
    }[];
  };
  lastPartyDay?: number;
  customersServedToday: number;
  pendingOrders: { id: string; customerName: string; isRegular: boolean; item: string; price: number }[];
}

export interface OwnedVehicle {
  id: string;
  modelId: string;
  name: string;
  category: 'moped' | 'motorcycle' | 'car' | 'van';
  bikeStyle?: 'moped' | 'cruiser' | 'sportbike';
  colorName: string;
  colorHex: string;
  purchasePrice: number;
  currentValue: number;
  miles: number;
  hp: number;
  maxHp: number;
  fuel?: number; // 0-100
  engineHealth?: number; // 0-100
  bodyWear?: number; // 0-100 (100 = mint)
  tireWear?: number; // 0-100 (100 = fresh)
  isUsed?: boolean;
  taxPer4Wk: number;
  insurancePer4Wk: number;
  taxPaidUpfrontUntilDay: number;
  pucValidUntilDay?: number;
  serviceHealth?: number; // 0-100
  lastServicedDay?: number;
  parkedAt?: 'curb' | 'home_bay' | 'public_garage';
  delivered: boolean;
  deliveryDay: number;
  x: number;
  z: number;
  heading: number;
}

export type PaymentMethod = 'upi' | 'cash' | 'savings' | 'paylater' | CreditCardId;

export interface IdWalletState {
  aadhaar: { issued: boolean; number: string; issuedDay: number };
  pan: { issued: boolean; number: string; issuedDay: number };
  drivingLicence: { issued: boolean; number: string; issuedDay: number; categories: string[] };
  passport: { issued: boolean; number: string; issuedDay: number; stamps: string[] };
}

export interface MobilePlanState {
  planId: string | null;
  planName: string;
  daysLeft: number;
  dataGbPerDay: number;
  is5G: boolean;
  autoRenew: boolean;
  simNumber: string;
}

export type KettleNetPlanId = 'fibre_36' | 'fibre_150' | 'superfast_500' | 'gigabit_1000';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

export interface KettleNetState {
  planId: KettleNetPlanId | null;
  planName: string;
  billingCycle: BillingCycle;
  paidUntilDay: number;
  autoPay: boolean;
  speedMbps: number;
  monthlyRate: number;
  status?: 'not_installed' | 'not_booked' | 'awaiting_engineer' | 'awaiting_router_placement' | 'connected' | 'active';
  accountNumber?: string;
  engineerVisitActive?: boolean;
  routerDelivered?: boolean;
}

export type ChristmasLightZone =
  | 'front_door'
  | 'front_window'
  | 'upstairs_left'
  | 'upstairs_right'
  | 'gutter'
  | 'floor_band'
  | 'wall_1'
  | 'wall_2';

export type ChristmasLightHangStyle =
  | 'round_it'
  | 'arch_top'
  | 'curtain'
  | 'icicles'
  | 'straight_run'
  | 'swags'
  | 'Round it'
  | 'An arch over the top'
  | 'A curtain of lights'
  | 'Icicles'
  | 'A straight run'
  | 'Swags';

export type ChristmasLightAnim = 'steady' | 'twinkling' | 'chasing' | 'glowing' | 'blinking' | 'sparkling';

export interface MountedChristmasLight {
  id?: string;
  zone: ChristmasLightZone;
  itemId: string;
  hangStyle: ChristmasLightHangStyle;
  color: string;
  colorName?: string;
  anim?: ChristmasLightAnim;
  animation?: ChristmasLightAnim;
  motif?: 'star' | 'snowflake' | 'noel' | 'wreath' | 'custom_sign';
  customSignText?: string;
}

export interface PendingChristmasOrder {
  id: string;
  itemId: string;
  name: string;
  deliverDay: number;
  deliveryDay?: number;
  kind?: 'indoor' | 'outdoor';
  category?: 'indoor' | 'outdoor';
}

export interface ChristmasLightsState {
  ownedOutdoorItems: Record<string, number>;
  mounted: MountedChristmasLight[];
  lightsEnabled: boolean;
  pendingOrders: PendingChristmasOrder[];
  ownedOutdoorSets?: { itemId: string; qty: number }[];
  manualOverride?: 'auto' | 'on' | 'off';
  alwaysOn?: boolean;
  dressedTrees?: Record<string, { baubles: string; tinsel: string; lights: boolean }>;
}

export interface BillRecord {
  id: string;
  title: string;
  provider: string;
  category: 'rent' | 'electric' | 'broadband' | 'council' | 'vehicle' | 'phone' | 'card';
  amount: number;
  dueDay: number;
  autoPay: boolean;
  status: 'upcoming' | 'due' | 'overdue' | 'paid';
  lateFee: number;
}

export type DoorstepDeliveryTier = 'free' | 'standard' | 'express';

export interface DoorstepDeliveryOrder {
  id: string;
  itemId: string;
  itemName: string;
  tier: DoorstepDeliveryTier;
  tierLabel: string;
  etaHours: number;
  totalHours: number;
  pricePaid: number;
}

export interface PublicGarageState {
  hasMonthlyPass: boolean;
  passUntilDay: number;
  parkedVehicleIds: string[];
}

export interface EconomyState {
  index: number; // 0.85 - 1.25
  trend: 'Boom' | 'Steady' | 'Dip';
  inflationPct: number;
  usedCoupons: string[];
}

export type CabTier = 'go' | 'comfort' | 'xl' | 'black';

export interface TaxiBooking {
  driverName: string;
  driverRating: number;
  driverRides: number;
  driverSince: number;
  driverCar: string;
  driverColor: string;
  plate: string;
  driverBio: string;
  driverBadge?: string;
  tier: CabTier;
  destId: string;
  destName: string;
  destX: number;
  destZ: number;
  pickupLabel: string;
  pickupX: number;
  pickupZ: number;
  cabX: number;
  cabZ: number;
  cabHeading: number;
  fare: number;
  paymentMethod: string;
  etaMins: number;
  totalEtaMins: number;
  phase: 'searching' | 'en_route_pickup' | 'arrived_pickup' | 'in_ride' | 'rating';
  rideProgress: number; // 0..1
  arrived: boolean;
  secondTextSent: boolean;
  inCab: boolean;
  pickupRoute?: { x: number; z: number }[];
  rideRoute?: { x: number; z: number }[];
  routeIdx?: number;
  searchEndsAtMs?: number;
  paidOnBoard?: boolean;
  nightRate?: boolean;
  driverChatter?: string | null;
  chatterStage?: number;
  rideCompleteToRate?: { driverName: string; destName: string; fare: number; tier: CabTier };
}

export interface NatterMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isMe?: boolean;
  quickReplies?: { label: string; action: string }[];
}

export interface NatterThread {
  id: string;
  name: string;
  isGroup?: boolean;
  avatarBg: string;
  unread: number;
  messages: NatterMessage[];
}

export type HomeTier = '1bhk' | '2bhk' | '3bhk' | '4bhk' | '5bhk_villa' | '7bhk_estate';

export interface TenantRecord {
  name: string;
  occupation: string;
  monthlyRent: number; // paid every 4 weeks / monthly cycle (also tracked weekly)
  deposit: number;
  monthsUnpaid: number; // >= 3 unlocks Evict / Kick Tenant
  reliability: number; // 0-100
  movedInDay: number;
  lastReminderDay: number;
  status: 'paid' | 'late' | 'evictable';
}

export interface OwnedProperty {
  propertyId: string;
  address: string;
  title?: string;
  tier?: HomeTier;
  type: 'residential' | 'commercial';
  value: number;
  rentedOut: boolean;
  weeklyTenantRent: number;
  tenant?: TenantRecord | null;
  mortgageLoanId?: string;
}

export interface MovingBooking {
  propertyId: string;
  address: string;
  movingDay: number;
  depositPaid: number;
  firstWeekRent: number;
  weeklyRent: number;
  keysCollected: boolean;
}

export type CreditCardId = 'starter' | 'silver' | 'gold' | 'obsidian_infinity';

export interface CreditCardAccount {
  id: CreditCardId;
  unlocked: boolean;
  balance: number;
  limit: number; // Infinity / -1 for obsidian_infinity
  totalCashbackEarned: number;
  missedPayments: number;
  statementBalance?: number;
  minimumDue?: number;
  dueDay?: number;
  paidThisCycle?: number;
  interestChargedTotal?: number;
  lastStatementDay?: number;
  frozen?: boolean;
  lateMark?: boolean;
  statementHistory?: { day: number; label: string; amount: number }[];
}

export interface PayLaterTab {
  id: string;
  merchant: string;
  amount: number;
  dueDay: number;
  paid: boolean;
}

export interface InsuranceState {
  car: boolean;
  home: boolean;
  health: boolean;
  pet: boolean;
}

export type PhoneModelId = 'kettle_se' | 'kettle_13' | 'kettle_14' | 'kettle_16_pro' | 'kettle_17_ultra';

export interface ActiveScranOrder {
  id: string;
  restaurantName: string;
  groceries?: boolean;
  items: { name: string; qty: number; price: number; isAlcohol?: boolean; hunger?:number; energy?:number; happiness?:number }[];
  total: number;
  paymentMethod: string;
  status: 'preparing' | 'rider_en_route' | 'arriving' | 'delivered';
  etaMins: number;
  riderName: string;
  hasAlcohol: boolean;
  idVerified: boolean;
  energyRestore: number;
  hungerRestore: number;
  happinessBoost: number;
}

export interface PetVerificationState {
  homeChecked: boolean;
  quizPassed: boolean;
  microchipRegistered: boolean;
  verified: boolean;
  certificateNo: string | null;
}

export interface CouncilState {
  taxBand: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  taxOwed: number;
  hasParkingPermit: boolean;
  hasAlcoholLicence: boolean;
  hasExtensionPermit: boolean;
  hygieneRating: number;
  penaltyPoints?: number;
  fines: { id: string; reason: string; amount: number; paid: boolean; day: number }[];
  votesCast: Record<string, string>;
  lettersSent: { id: string; subject: string; body: string; day: number; reply: string }[];
}

export interface PlayerSkills {
  hospitality: number; // 0-100
  driving: number;
  rail: number;
  business: number;
  cooking: number;
  landlord: number;
}

export interface ToastItem {
  id: string;
  tier: 'green' | 'charcoal' | 'red';
  icon?: string;
  text: string;
  createdAt: number;
}

export interface SandboxToggles {
  infiniteEnergy: boolean;
  freeShopping: boolean;
  noRentOrPowerCuts: boolean;
  open247: boolean;
  always5Star: boolean;
  autoCarePets: boolean;
  speedBoost2x: boolean;
  freezeClock: boolean;
  millionaireFloor: boolean;
  autoMaxNeighbours: boolean;
  autoRefillMeter: boolean;
  stealthMode: boolean;
}

export type PhoneTheme = 'cream' | 'midnight' | 'sage' | 'rose' | 'indigo' | 'sunset';

export interface GameSettings {
  steeringStyle: SteeringStyle;
  steeringPicked: boolean;
  steeringSensitivity: number; // 0.5 - 2.0
  controlsOnLeft: boolean;
  textSize: 'Normal' | 'Large';
  clock24h: boolean;
  wallpaper: string;
  phoneTheme?: PhoneTheme;
  lockScreenEnabled?: boolean;
  passcodeEnabled?: boolean;
  passcode?: string;
  graphicsQuality: 'Low' | 'Medium' | 'High' | 'Ultra';
  shadowsEnabled: boolean;
  depthOfField?: boolean;
  bloom?: boolean;
  perspective?: boolean;
  shadowQuality?: 'Off' | 'Soft' | 'High';
  showPeople: boolean;
  frameRate: 30 | 60;
  trafficSignalsEnabled?: boolean;
  masterVolume: number;
  sfxEnabled: boolean;
  ambienceEnabled: boolean;
  gettingHungry: boolean;
  seasonsByCalendar: boolean;
  pinnedSeason?: Season;
  sandboxEnabled: boolean;
}

export interface LifeEventOption {
  label: string;
  cashDelta?: number;
  energyDelta?: number;
  happinessDelta?: number;
  stressDelta?: number;
  creditDelta?: number;
  outcome: string;
}

export interface LifeEventRecord {
  id: string;
  category: 'hardship' | 'windfall' | 'community' | 'health';
  icon: string;
  title: string;
  description: string;
  options: LifeEventOption[];
}

export interface CarAccidentEvent {
  id: string;
  otherDriverName: string;
  otherCarName: string;
  severity: 'minor' | 'moderate' | 'major';
  damageHp: number;
  repairEstimate: number;
  settlementCash: number;
  locationLabel: string;
}

export interface PublicTransportRide {
  mode: 'bus' | 'train';
  routeName: string;
  fromName: string;
  toId: string;
  toName: string;
  destX: number;
  destZ: number;
  farePaid: number;
  ticketType: 'Single' | 'Return' | 'Day Pass';
  etaMins: number;
  totalEtaMins: number;
  progress: number; // 0..1
}

export interface ScranDeliveryComplication {
  id: string;
  type: 'extra_sauce' | 'rain_surge' | 'address_note' | 'fragile_drinks' | 'door_bell';
  title: string;
  description: string;
  bonus: number;
  resolved: boolean;
  accepted?: boolean;
  choiceALabel: string;
  choiceBLabel: string;
}

export interface ScranDeliveryGig {
  id: string;
  restaurantId: string;
  restaurantName: string;
  pickupX: number;
  pickupZ: number;
  customerName: string;
  customerAddress: string;
  dropBuildingId?: string;
  dropX: number;
  dropZ: number;
  orderSummary: string;
  basePay: number;
  tipMax: number;
  phase: 'pickup' | 'deliver';
  remainingMins: number;
  otpCode?: string;
  otpRevealed?: boolean;
  customerNote?: string;
  customerCoatColor?: string;
  customerHairColor?: string;
  customerSkinColor?: string;
  foodIntegrity?: number;
  paymentType?: 'prepaid' | 'cod';
  codAmount?: number;
  complication?: ScranDeliveryComplication | null;
}

export interface StreetNpcProfile {
  id: string;
  name: string;
  age: number;
  occupation: string;
  mood: 'Cheerful' | 'Busy' | 'Chatty' | 'Thoughtful' | 'Tired';
  bio: string;
  coatColor: string;
  trouserColor: string;
  hairColor: string;
  skinColor: string;
  gossip: string;
  tip: string;
}

export type TrainModelId = 'coastway_170' | 'intercity_225' | 'heritage_dmu';

export interface GameState {
  almanac?: import('../state/almanac').Almanac;
  phase: GamePhase;
  gameMode?: 'normal' | 'sandbox';
  character: CharacterConfig;
  savedOutfits: (SavedOutfit | null)[];
  ownedOutfits?: string[];
  selectedTrainModel?: TrainModelId;
  day: number; // 1 = Mon
  hour: number;
  minute: number;
  season: Season;
  weather: Weather;
  festiveOverride: string | null; // 'christmas' | 'halloween' | 'bonfire' | 'easter' | 'nye' | 'twelfth_night' | null
  scene: SceneMode;
  vehicleMode: VehicleMode;
  playerPos: { x: number; z: number; heading: number };
  stationPlatform: 1 | 2 | 3;
  energy: number; // 0-100
  health: number; // 0-100 (drops if hit by cars or serious injury)
  hunger: number; // 0-100 (100 = full, <35 hungry, <15 starving)
  happiness: number; // 0-100 (driven by money, home tier, car, phone, pets, friends)
  hygiene: number; // 0-100
  fitness: number; // 0-100
  stress: number; // 0-100
  hoursWithoutSleep: number;
  sleeping: null | {
    startHour: number;
    targetHours: number;
    elapsedHours: number;
    targetEnergy: number;
    wakeTimeStr: string;
  };
  cash: number;
  upiId: string;
  savingsPots: SavingsPot[];
  transactions: BankTransaction[];
  loans: LoanRecord[];
  creditScore: number; // 300 - 999 (900 unlocks Obsidian Infinity Card)
  creditCards: Record<CreditCardId, CreditCardAccount>;
  activeCardId: CreditCardId | null;
  payLaterTabs: PayLaterTab[];
  insurance: InsuranceState;
  taxesPaidTotal: number;
  totalSpentEver: number;
  phoneModel: PhoneModelId;
  ownedPhones: PhoneModelId[];
  idCardVerified18: boolean;
  idCardNumber: string;
  idWallet: IdWalletState;
  mobilePlan: MobilePlanState;
  kettleNet: KettleNetState;
  bills: BillRecord[];
  doorstepOrders: DoorstepDeliveryOrder[];
  publicGarage: PublicGarageState;
  economy: EconomyState;
  travelHistory: { country: string; city: string; day: number; souvenir: string }[];
  activeScranOrder: ActiveScranOrder | null;
  petVerification: PetVerificationState;
  council: CouncilState;
  storyChapter: number; // 1..5
  storyStepsDone: string[];
  pendingStorySteps?:string[];
  skills: PlayerSkills;
  distanceWalkedM: number;
  distanceDrivenM: number;
  weeklyRent: number;
  rentArrears: number;
  rentPaidAhead: boolean;
  hasReference: boolean;
  creditStanding: 'Building' | 'Good' | 'Excellent';
  currentHomeId: string;
  currentHomeAddress: string;
  hasKeys: boolean;
  onboardingStep: number; // 0=locked flat, 1=got keys, 2=inside flat, 3=opened jobs, 4=done
  movingBooking: MovingBooking | null;
  ownedProperties: OwnedProperty[];
  electricMeter: number;
  hasDirectDebitElectric: boolean;
  lightsOn: boolean;
  wheelieBinOut: boolean;
  binMissedWeeks: number;
  fridgeStock: Record<string, number>;
  portions?: Record<string,{hunger:number;energy:number;happiness:number;drink:boolean}>;
  lastCookedAt?: number;
  gesture?: {action:'eat'|'drink'|'feed';started:number};
  career?: string;
  serviceLine?:number[];


  recipesUnlocked: string[];
  furniturePlaced: PlacedFurniture[];
  furnitureStorage: { itemId: string; qty: number }[];
  wallPaint: string;
  floorStyle: string;
  gardenDone: boolean;
  xmasLightsHome: boolean;
  postLetters: PostLetter[];
  pets: PetRecord[];
  petSupplies: { food: number; bedding: number; treats: number };
  neighbours: Record<string, NeighbourState>;
  activeFavour: ActiveFavour | null;
  abraRescued: boolean;
  sundayDinnerInvited: boolean;
  sundayDinnerAccepted: boolean;
  mumDebt: number;
  lastMumBorrowDay: number;
  jobs: Record<string, JobProgress>;
  activeShift: ActiveShift | null;
  trainCab: TrainCabState;
  business: PlayerBusiness | null;
  hasBike: boolean;
  bikePos: { x: number; z: number };
  ownedVehicles: OwnedVehicle[];
  activeVehicleId: string | null;
  activeTaxi: TaxiBooking | null;
  taxiRating: number;
  kettlenetPlan: null | 'Fibre 36' | 'Superfast 500';
  findsFound: string[];
  dailyGlints: { id: string; findId: string; x: number; z: number; collected: boolean }[];
  goalsDone: string[];
  natterThreads: NatterThread[];
  photos: { id: string; dataUrl: string; caption: string; day: number }[];
  adventOpenedDays: number[];
  roadworksStage: number; // 0 = none, 1 = Kindlewick St, 2 = High St, 3 = done
  gpsTargetId: string | null;
  townWalk?: { day: number; stamps: number };
  appOrder: string[];
  settings: GameSettings;
  sandbox: SandboxToggles;
  totalEarnedEver: number;
  nightsOutCount: number;
  quizWins: number;
  lastSavedAt: number;
  activeLifeEvent?: LifeEventRecord | null;
  lastLifeEventDay?: number;
  activeAccident?: CarAccidentEvent | null;
  activePublicRide?: PublicTransportRide | null;
  transitDayPassDay?: number;
  activeScranGig?: ScranDeliveryGig | null;
  scranRiderCompleted?: number;
  scranRiderRating?: number;
  streetNpcHearts?: Record<string, number>;
  currentFloor?: 0 | 1;
  viewingPropertyId?: string | null;
  savedPropertyGoalId?: string | null;
  calendarMonth?: number; // 1-12
  calendarDay?: number;   // 1-31
  christmasLights?: ChristmasLightsState;
  snowmenBuilt?: { id: string; x: number; z: number; scarfColor: string; dayBuilt?: number }[];
  activePizzaCut?: { customerName: string; toppings: string[]; price: number; isRegular: boolean } | null;
  // === KINDLEWICK EXPANSION SYSTEMS ===
  seatedAt?: SeatTarget | null;
  fuelPricePerLitre?: number;
  casinoChips?: number;
  stockPrices?: Record<string, number>;
  stockHistory?: Record<string, number[]>;
  stockPortfolio?: Record<string, StockHolding>;
  goldPricePerGram?: number;
  goldHistory?: number[];
  goldHoldingsGrams?: number;
  goldAvgBuyPrice?: number;
  fixedDeposits?: FixedDepositRecord[];
  mutualFundNavs?: Record<string, number>;
  mutualFundHistory?: Record<string, number[]>;
  mutualFundHoldings?: Record<string, MutualFundHolding>;
  collateralLoans?: CollateralLoanRecord[];
  usedCarLot?: UsedCarListing[];
  stationGateOpen?: boolean;
  scenicTrainJourney?: ScenicTrainJourney | null;
  scenicTrain?: {
    active: boolean;
    from: 'kindlewick' | 'saundersby';
    to: 'kindlewick' | 'saundersby';
    progress: number;
    viewMode: 'outside' | 'inside';
  } | null;
  sippingDrink?: { name: string; color: string; endsAtMs: number } | null;
  showerActive?: boolean;
  fireplaceOn?: boolean;
  roomTempC?: number;
}

export interface SeatTarget {
  returnPos?:{x:number;z:number;heading:number};
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  scene: SceneMode;
}

export interface StockHolding {
  ticker: string;
  shares: number;
  avgPrice: number;
}

export interface FixedDepositRecord {
  id: string;
  principal: number;
  annualRatePct: number;
  tenureDays: number;
  startDay: number;
  maturityDay: number;
  maturityAmount: number;
  matured: boolean;
}

export interface MutualFundHolding {
  fundId: string;
  units: number;
  avgNav: number;
  sipWeeklyAmount: number;
  sipActive: boolean;
}

export interface CollateralLoanRecord {
  id: string;
  collateralType: 'property' | 'gold';
  collateralLabel: string;
  collateralRefId: string; // propertyId or 'gold'
  goldGramsPledged?: number;
  principal: number;
  remaining: number;
  annualRatePct: number;
  weeklyEmi: number;
  weeksTotal: number;
  weeksPaid: number;
  startDay: number;
}

export interface UsedCarListing {
  id: string;
  modelId: string;
  name: string;
  category: 'moped' | 'motorcycle' | 'car' | 'van';
  colorName: string;
  colorHex: string;
  askingPrice: number;
  overallHealth: number;
  engineHealth: number;
  bodyWear: number;
  tireWear: number;
  miles: number;
  repairCost: number;
  slotIndex: number;
  sold?: boolean;
}

export interface ScenicTrainJourney {
  direction: 'to_saundersby' | 'to_kindlewick';
  progress: number; // 0..1
  viewMode: 'outside' | 'inside';
  segmentLabel: string;
  active: boolean;
}

