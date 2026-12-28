import {storyService} from '../state/almanac';
import {portionsFor,canCook} from '../state/dailyLife';
import {depleted} from '../state/dailyLife';
import {wages} from '../state/work';
import {JOB_DEFINITIONS} from '../data/worldData';
import {feedDucks} from '../engine/rooms';
import {servings,eat,cook,recipes} from '../state/dailyLife';
import { saveOutfit, shopLook, wearOutfit } from '../data/character';
import React, { useState } from 'react';
import {
  X,
  KeyRound,
  Heart,
  Utensils,
  Zap,
  BedDouble,
  Car,
  Train,
  Store,
  Sparkles,
  Check,
  Award,
  ShoppingBag,
  Mail,
  Shirt,
  ChevronRight,
  ChevronLeft,
  Wrench,
  ShieldAlert,
  Coffee,
  Ticket,
  Bus,
  User,
  AlertOctagon,
  Scissors,
  MessageCircle,
  Film,
  Building2,
  ArrowUpDown,
  Dumbbell,
  BookOpen,
  Stethoscope,
  Landmark,
} from 'lucide-react';
import { GameState, PaymentMethod, ShopfrontConfig, SteeringStyle, TrainModelId } from '../types/game';
import {
  BUS_STOP_DESTINATIONS,
  BUSINESS_TRADES,
  CAFE_ROSA_MENU,
  QUIZ_QUESTIONS,
  STREET_NPC_ROSTER,
  TOWN_BUILDINGS,
  TRAIN_PASSENGER_SERVICES,
  VEHICLE_BROCHURE,
  formatGBP,
  getDayOfWeek,
} from '../data/worldData';
import { CINEMA_MOVIES, CLOTHING_CATALOG, MALL_SHOP_ITEMS, TRAIN_MODELS } from '../data/systemsData';
import { calculateHomeComfort } from '../state/useGameStore';
import { soundEngine } from '../audio/soundEngine';
import { CarShowroomViewer } from '../engine/CarShowroomViewer';
import { JobMinigameKind, JobMinigameModal, JobMinigameResult } from './JobMinigameModal';
import { PaymentGatewayModal } from './PaymentGatewayModal';

export type ActiveModalType =
  | null
  | { type: 'hopkins' }
  | { type: 'home_bed' }
  | { type: 'home_fridge' }
  | { type: 'home_meter' }
  | { type: 'home_fireplace' }
  | { type: 'home_post' }
  | { type: 'home_wardrobe' }
  | { type: 'cafe_rosa' }
  | { type: 'red_lion' }
  | { type: 'tandoori' }
  | { type: 'shop_counter'; buildingId: string }
  | { type: 'hutch_hay' }
  | { type: 'pennyfields' }
  | { type: 'swift_parcels' }
  | { type: 'bus_garage' }
  | { type: 'crew_room' }
  | { type: 'tullys' }
  | { type: 'new_car_carousel'; vehicleName: string }
  | { type: 'business_till' }
  | { type: 'shopfront_wizard' }
  | { type: 'neighbour'; neighbourId: string }
  | { type: 'mums_house' }
  | { type: 'property_board'; buildingId: string }
  | { type: 'steering_picker' }
  | { type: 'victoria_park' }
  | { type: 'public_garage' }
  | { type: 'street_npc'; npcId: string }
  | { type: 'public_transport'; initialMode: 'bus' | 'train'; fromStopId?: string }
  | { type: 'car_accident' }
  | { type: 'life_event' }
  | { type: 'grand_mall' }
  | { type: 'odeon_cinema' }
  | { type: 'clothes_boutique' }
  | { type: 'station_lift'; currentPlatform: 1 | 2 | 3 }
  | { type: 'board_train'; modelId: TrainModelId; platform: 1 | 2 | 3 }
  | {
      type: 'city_venue';
      venueId:
        | 'kettleby_gym'
        | 'kettleby_library'
        | 'kettleby_clinic'
        | 'kettleby_town_hall'
        | 'riverside_bistro'
        | 'canal_bistro'
        | 'meadow_bakery'
        | 'south_sports_club'
        | 'west_vinyl_books'
        | 'east_tech_hub';
    };

interface InteractionModalProps {
  modal: ActiveModalType;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  triggerGoal: (id: string) => void;
  spawnVehicleNow: (modelId: string, colorIdx?: number, free?: boolean, taxUpfront?: boolean) => boolean;
  onOpenPhoneApp: (appId: string) => void;
  onOpenMirrorOrWardrobe: (mode: 'mirror' | 'wardrobe') => void;
  onScenicTrip: () => void;
  onSkipWorkHours:(hours:number)=>void;
  onStartDrivingShift: (jobId: 'swift_parcels' | 'kettleby_buses') => void;
  onEnterTrainCab: () => void;
  onEnterCrewRoom?: () => void;
  onBoardX7ToMums?: () => void;
  onOpenModal: (m: ActiveModalType) => void;
}

const SHOP_PAINT_OPTIONS = [
  { name: 'Racing green', hex: '#22543d' },
  { name: 'Kindlewick navy', hex: '#1e3a5f' },
  { name: 'Pillar red', hex: '#b91c1c' },
  { name: 'Warm cream', hex: '#d8ceb8' },
  { name: 'Blush pink', hex: '#be4d73' },
  { name: 'Heritage teal', hex: '#0f766e' },
];

export const InteractionModal: React.FC<InteractionModalProps> = ({
  modal,
  state,
  onClose,
  updateState,
  adjustMoney,
  payWithMethod,
  pushToast,
  triggerGoal,
  spawnVehicleNow,
  onOpenPhoneApp,
  onOpenMirrorOrWardrobe,
  onScenicTrip,onSkipWorkHours,onStartDrivingShift,
  onEnterTrainCab,
  onEnterCrewRoom,
  onBoardX7ToMums,
  onOpenModal,
}) => {
  // Local interactive states for minigames & multi-step wizards
  const [quizState, setQuizState] = useState<{ active: boolean; idx: number; score: number }>({ active: false, idx: 0, score: 0 });
  const [activeWorkMinigame, setActiveWorkMinigame] = useState<null | {
    jobId: string;
    kind: JobMinigameKind;
    title: string;
    subtitle: string;
    basePay: number;
    businessMenu?: { name: string; price: number }[];
  }>(null);
  const [selectedCarIdx, setSelectedCarIdx] = useState(4); // Albion Wren default
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [taxUpfront, setTaxUpfront] = useState(false);
  const [carouselStep, setCarouselStep] = useState(0);
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardDraft, setWizardDraft] = useState<ShopfrontConfig>(
    state.business?.shopfront || {
      name: `${state.character.name}'s Shop`,
      signStyle: 'Cream, dark letters',
      paintColor: '#22543d',
      paintName: 'Racing green',
      awningStyle: 'Green stripes',
    }
  );
  const [prepStep, setPrepStep] = useState(0);
  const [petNameInput, setPetNameInput] = useState('Pip');
  const [garageCheckout, setGarageCheckout] = useState<null | {
    kind: 'daily_park' | 'monthly_pass' | 'valet';
    title: string;
    subtitle: string;
    amount: number;
    vehicleId?: string;
  }>(null);
  const [npcDialogue, setNpcDialogue] = useState<{ npcId: string; text: string } | null>(null);
  const [transportTabOverride, setTransportTabOverride] = useState<{ key: string; mode: 'bus' | 'train' } | null>(null);
  const [mallTab, setMallTab] = useState<'fashion' | 'tech' | 'food_court' | 'jewellery' | 'homeware'>('fashion');
  const [cinemaPopcorn, setCinemaPopcorn] = useState(true);

  if (!modal) return null;

  const specials = (meals: [string,number,number,number,boolean?][]) => <div className="grid grid-cols-2 gap-2">
    {meals.map(([name,price,food,energy,drink])=><button key={name}
      className="p-3 border border-stone-300 bg-white rounded-xl text-left hover:border-emerald-900 cursor-pointer"
      onClick={()=>{
        if(!adjustMoney(-price,name))return;
        updateState(s=>({...s,energy:Math.min(100,s.energy+energy),hunger:Math.min(100,s.hunger+food),gesture:{action:drink?'drink':'eat',started:Date.now()}}));
        triggerGoal('treat_yourself');
        onClose();
        pushToast(name+' · +'+food+' food · +'+energy+' energy','green',drink?'☕':'🍽️');
      }}>
      <b>{name}</b><div className="font-bold text-emerald-800 text-xs">{formatGBP(price)} · +{food} food · +{energy} energy</div>
    </button>)}
  </div>;

  const checkWorkEligibility = (requireDrivingLicence = false): boolean => {
    if(depleted(state)){pushToast('Eat from your fridge or sleep before starting a shift.','red');return false}
    if(state.activeShift||state.activeScranGig||state.activeTaxi){pushToast('Finish your current trip first.','red');return false}
    if (state.sandbox.freeShopping) return true;
    if (!state.idWallet.pan.issued) {
      pushToast('PAN Card required to work paid shifts! Open ID Wallet to get your PAN.', 'red', '🪪');
      onClose();
      onOpenPhoneApp('id_wallet');
      return false;
    }
    if (requireDrivingLicence && !state.idWallet.drivingLicence.issued) {
      pushToast('Driving Licence required for commercial driving jobs! Issue it in ID Wallet.', 'red', '🚗');
      onClose();
      onOpenPhoneApp('id_wallet');
      return false;
    }
    return true;
  };

  const handleWorkMinigameComplete = (res: JobMinigameResult) => {
    if (!activeWorkMinigame) return;
    const { jobId, kind, title, basePay } = activeWorkMinigame;
    const effectiveStars = state.sandbox.always5Star ? 5 : res.stars;
    if(!res.served){setActiveWorkMinigame(null);pushToast('No orders completed. Try another shift.','charcoal');return}
    const totalPay=wages(state,jobId,basePay,res.served,res.tips);
    const complete=res.served>=5;
    onSkipWorkHours((kind==='business_counter'?2:3)*Math.min(1,res.served/5));

    if (kind === 'business_counter') {
      soundEngine.playCashRegister();
      updateState((prev) =>
        prev.business
          ? {
              ...prev,

              energy: prev.sandbox.infiniteEnergy ? 100 : Math.max(5, prev.energy - 18),
              hunger: prev.sandbox.infiniteEnergy ? 100 : Math.max(5, prev.hunger - 14),
              skills: { ...prev.skills, business: Math.min(100, prev.skills.business + 5) },
              creditScore: Math.min(999, prev.creditScore + (effectiveStars >= 5 ? 4 : 2)),
              business: {
                ...prev.business,
                account: Math.round((prev.business.account + totalPay) * 100) / 100,
                weeklyTakings: Math.round((prev.business.weeklyTakings + totalPay) * 100) / 100,
                customersServedToday: prev.business.customersServedToday + res.served,
                regulars: prev.business.regulars + (effectiveStars >= 4 ? 2 : 1),
                reputation: Math.min(5, Math.round((prev.business.reputation + (effectiveStars >= 4 ? 0.15 : 0.05)) * 10) / 10),
                awareness: Math.min(100, prev.business.awareness + 4),
              },
            }
          : prev
      );
      pushToast(`Counter Rush (${effectiveStars}★)! Banked ${formatGBP(totalPay)} into shop till (${res.served} served).`, 'green', '🏪');
      if (effectiveStars >= 5) triggerGoal('top_marks');
      setActiveWorkMinigame(null);
      onClose();
      return;
    }

    adjustMoney(totalPay, `Shift pay: ${title}`);
    updateState((prev) => {
      prev=storyService(prev,jobId,res.served,res.shiftHour??state.hour);
      const jp = prev.jobs[jobId] || { id: jobId, shiftsDone: 0, rankIndex: 0, hired: true, workedTodayCount: 0, totalEarned: 0 };
      const shiftsDone = jp.shiftsDone + Number(complete);
      const rankIndex = shiftsDone >= 5 ? 2 : shiftsDone >= 2 ? 1 : 0;
      const nextSkills = { ...prev.skills };
      if (kind === 'cafe_rosa' || kind === 'tandoori' || kind === 'red_lion') {
        nextSkills.hospitality = Math.min(100, nextSkills.hospitality + 5);
      }
      if (kind === 'pennyfields_bakery' || kind === 'cafe_rosa') {
        nextSkills.cooking = Math.min(100, nextSkills.cooking + 4);
      }
      return {
        ...prev,

        energy: prev.sandbox.infiniteEnergy ? 100 : Math.max(0, prev.energy - res.served*2.3),
        hunger: prev.sandbox.infiniteEnergy ? 100 : Math.max(0, prev.hunger - res.served*1.1),
        creditScore: Math.min(999, prev.creditScore + (effectiveStars >= 5 ? 4 : 2)),
        skills: nextSkills,
        jobs: {
          ...prev.jobs,
          [jobId]: {
            ...jp,
            hired: true,
            shiftsDone,
            rankIndex,
            workedTodayCount: jp.workedTodayCount + 1,
            totalEarned: jp.totalEarned + totalPay,
          },
        },
      };
    });
    pushToast(`${title} complete (${effectiveStars}★)! Earned ${formatGBP(totalPay)} (${res.summary}).`, 'green', '💷');
    if (effectiveStars >= 5) triggerGoal('top_marks');
    if(complete&&[1,4].includes(state.jobs[jobId]?.shiftsDone)){
      const job=JOB_DEFINITIONS.find(job=>job.id===jobId);
      if(job)pushToast('Promoted to '+job.ranks[state.jobs[jobId].rankIndex+1]+' · pay rise on your next shift','green','★');
    }
    setActiveWorkMinigame(null);
    onClose();
  };

  // Interactive playable shift minigame view
  if (activeWorkMinigame) {
    return (
      <JobMinigameModal
        hour={state.hour} onLine={ids=>updateState(s=>({...s,serviceLine:ids}))}
        kind={activeWorkMinigame.kind}
        title={activeWorkMinigame.title}
        subtitle={activeWorkMinigame.subtitle}
        businessMenu={activeWorkMinigame.businessMenu}
        onComplete={handleWorkMinigameComplete}
        onCancel={() => setActiveWorkMinigame(null)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#f8f5ec] rounded-3xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden border border-[#d6cfc0]">
        {/* === HOPKINS LETTINGS === */}
        {modal.type === 'hopkins' && (
          <>
            <Header title="Hopkins Lettings" subtitle="Mrs Hopkins · 7 High Street" color="#1e3a5f" onClose={onClose} />
            <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm text-[#2c333a]">
              {!state.hasKeys ? (
                <div className="bg-[#fef3c7] border border-[#f59e0b]/40 rounded-2xl p-4 space-y-3">
                  <p className="font-bold text-[#92400e]">
                    &ldquo;Morning! You must be {state.character.name} for 13 Kindlewick. Here are your keys — rent is £72 every Monday, and don&apos;t forget your electric key meter by the front door!&rdquo;
                  </p>
                  <button
                    onClick={() => {
                      soundEngine.playCashRegister();
                      updateState((prev) => ({
                        ...prev,
                        hasKeys: true,
                        onboardingStep: Math.max(prev.onboardingStep, 1),
                        gpsTargetId: 'home_13',
                      }));
                      pushToast('Collected keys for 13 Kindlewick! Head back home to move in.', 'green', '🔑');
                      onClose();
                    }}
                    className="w-full py-3 rounded-xl bg-[#22543d] text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" /> Collect keys for 13 Kindlewick
                  </button>
                </div>
              ) : (
                <p className="text-[#4b5563]">
                  &ldquo;Lovely to see you, {state.character.name}! Looking to move up, rent a High Street shop, or buy a place of your own? Everything&apos;s listed in our Hopkins app.&rdquo;
                </p>
              )}

              {state.movingBooking && state.day >= state.movingBooking.movingDay && !state.movingBooking.keysCollected && (
                <button
                  onClick={() => {
                    const mb = state.movingBooking!;
                    updateState((prev) => ({
                      ...prev,
                      currentHomeId: mb.propertyId,
                      currentHomeAddress: mb.address,
                      weeklyRent: mb.weeklyRent,
                      hasDirectDebitElectric: true,
                      movingBooking: null,
                    }));
                    pushToast(`Welcome to ${mb.address}! Dougie unloaded your things.`, 'green', '🚚');
                    onClose();
                  }}
                  className="w-full py-3 rounded-xl bg-[#22543d] text-white font-bold cursor-pointer"
                >
                  Collect keys for {state.movingBooking.address} (Moving Day!)
                </button>
              )}

              <button
                onClick={() => {
                  onClose();
                  onOpenPhoneApp('hopkins');
                }}
                className="w-full py-3 rounded-xl bg-[#1e3a5f] text-white font-bold cursor-pointer"
              >
                Open Hopkins Lettings &amp; Sales listings
              </button>
            </div>
          </>
        )}

        {/* === HOME: BED / SLEEP === */}
        {modal.type === 'home_bed' && (
          <>
            <Header title="Get some sleep" subtitle={`Home comfort: ${calculateHomeComfort(state).toFixed(1)}★`} color="#22543d" onClose={onClose} />
            <div className="p-5 space-y-3 text-sm">
              <p className="text-[#4b5563]">
                Higher home comfort stars recover more energy per hour. Sleeping also auto-saves your game.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Quick nap (2 hrs)', hrs: 2 },
                  { label: 'Short sleep (5 hrs)', hrs: 5 },
                  { label: 'Proper sleep (8 hrs)', hrs: 8 },
                  { label: 'Sleep until 07:00', hrs: state.hour < 7 ? 7 - state.hour : 24 - state.hour + 7 },
                ].map((opt) => {
                  const wakeH = Math.floor((state.hour + opt.hrs) % 24);
                  const wakeStr = `${String(wakeH).padStart(2, '0')}:00`;
                  return (
                    <button
                      key={opt.label}
                      onClick={() => {
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          sleeping: {
                            startHour: prev.hour,
                            targetHours: Math.max(1, opt.hrs),
                            elapsedHours: 0,
                            targetEnergy: 100,
                            wakeTimeStr: wakeStr,
                          },
                        }));
                        onClose();
                      }}
                      className="p-3.5 rounded-2xl bg-white border border-[#d6cfc0] hover:border-[#22543d] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-[#1a1f24]">
                        <BedDouble className="w-4 h-4 text-[#22543d]" /> {opt.label}
                      </div>
                      <p className="text-xs text-[#64748b] mt-1">Wake around {wakeStr}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* === HOME: FRIDGE & HOB COOKING === */}
        {modal.type === 'home_fridge' && (
          <>
            <Header title="Fridge &amp; Hob" subtitle="Cook a meal at home (£0.18 hob electric)" color="#0f766e" onClose={onClose} />
            <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
              <div className="bg-white rounded-2xl p-3.5 border border-[#e0d8c8]">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525b66] mb-2">In your fridge</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(state.fridgeStock).map(([item, qty]) => (
                    <span key={item} className="px-2.5 py-1 rounded-lg bg-[#f3efe6] text-xs font-bold text-[#1f2937]">
                      {item} ×{qty}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-xs font-extrabold uppercase tracking-wide">Ready to eat</p>
              {Object.entries(servings(state)).filter(([key])=>state.fridgeStock[key]>0).map(([key,item])=>
                <button key={key} className="text-left w-full bg-emerald-900 text-white p-3 rounded-xl" onClick={()=>{
                  updateState(prev=>eat(prev,key));onClose();pushToast(key+' · one serving','green',item.drink?'☕':'🍽️');
                }}><b>{item.drink?'Drink':'Eat'} {key} · ×{state.fridgeStock[key]}</b><br/>+{Math.round(item.hunger)} food · +{Math.round(item.energy)} energy</button>)}
              <p className="text-xs text-slate-600">Order takeaway or groceries in Scran. Cooking uses one of each ingredient and saves a portion in the fridge.</p>
              <div className="space-y-2">{recipes.map(([name,needs,food,energy],i)=>canCook(state,i)&&
                <button key={name} disabled={needs.some(n=>!state.fridgeStock[n])}
                className="w-full text-left bg-white p-3 border rounded-xl border-stone-300 disabled:opacity-65 enabled:hover:border-emerald-800"
                onClick={()=>{
                  if(!state.hasDirectDebitElectric&&state.electricMeter<.18&&!state.sandbox.noRentOrPowerCuts){pushToast('Top up the electricity meter first.','red');return;}
                  soundEngine.playKettleBoil(); updateState(prev=>cook(prev,i));pushToast(name+' is ready in the fridge.','green','🍳');
                }}>
                  <b>Cook {name} ×{portionsFor(state,i)} · +{food} food, +{energy} energy</b><br/>
                  {needs.map(n=><span key={n} className={'mr-2 text-xs '+(state.fridgeStock[n]?'text-emerald-800':'text-red-800')}>{state.fridgeStock[n]?'✓ ':'Need '}{n}</span>)}
                </button>)}</div>
              <button className="w-full py-2.5 rounded-xl bg-stone-200 font-semibold" onClick={()=>{
                soundEngine.playKettleBoil(); updateState(prev=>({...prev,gesture:{action:'drink',started:Date.now()},stress:Math.max(0,prev.stress-2)}));onClose();
              }}>Put the kettle on · relax</button>
            </div>
          </>
        )}

        {/* === HOME: ELECTRIC KEY METER === */}
        {modal.type === 'home_meter' && (
          <>
            <Header title="Electric Key Meter" subtitle={state.currentHomeAddress} color="#b45309" onClose={onClose} />
            <div className="p-5 space-y-4 text-sm">
              <div className="bg-[#181e24] text-[#4ade80] font-mono rounded-2xl p-5 text-center border-4 border-[#374151]">
                <p className="text-xs uppercase tracking-widest text-white/60">CREDIT REMAINING</p>
                <p className="text-4xl font-extrabold mt-1">
                  {state.hasDirectDebitElectric ? 'DIRECT DEBIT' : formatGBP(state.electricMeter)}
                </p>
                <p className="text-[11px] text-white/60 mt-2">Standing charge £0.60/day · Big light £0.04/hr</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    updateState((prev) => ({ ...prev, lightsOn: !prev.lightsOn }));
                    soundEngine.playClick();
                  }}
                  className="flex-1 py-3 rounded-xl bg-white border border-[#d6cfc0] font-bold text-[#1a1f24] cursor-pointer"
                >
                  Big light: {state.lightsOn ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => {
                    onClose();
                    pushToast('Take your electric key to the Corner Shop or Post Office to top up.', 'charcoal', '⚡');
                  }}
                  className="flex-1 py-3 rounded-xl bg-[#22543d] text-white font-bold cursor-pointer"
                >
                  Top up at shops
                </button>
              </div>
            </div>
          </>
        )}

        {/* === HOME: FUNCTIONAL FIREPLACE & ROOM TEMPERATURE === */}
        {modal.type === 'home_fireplace' && (() => {
          const temp = state.roomTempC ?? 16.5;
          const fireOn = !!state.fireplaceOn;
          const pct = Math.max(0, Math.min(100, ((temp - 10) / 16) * 100));
          const comfortTag =
            temp >= 22 ? 'Toasty & Cosy' : temp >= 19 ? 'Warm & Comfortable' : temp >= 16 ? 'Mild' : 'Chilly';
          return (
            <>
              <Header
                title="Living Room Fireplace"
                subtitle={`${state.currentHomeAddress} · Room Heating`}
                color={fireOn ? '#c2410c' : '#334155'}
                onClose={onClose}
              />
              <div className="p-5 space-y-4 text-sm">
                <div
                  className={`rounded-2xl p-5 text-center border-2 transition-colors ${
                    fireOn
                      ? 'bg-gradient-to-br from-[#431407] to-[#7c2d12] text-amber-100 border-orange-500/60'
                      : 'bg-[#1e293b] text-slate-200 border-slate-600'
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-widest opacity-75">ROOM TEMPERATURE</p>
                  <p className="text-4xl font-black mt-1">{temp.toFixed(1)}°C</p>
                  <p className="text-xs font-bold mt-1.5 text-amber-300">
                    {fireOn ? `🔥 Fire crackling · Heating up · ${comfortTag}` : `❄️ Fire off · ${comfortTag}`}
                  </p>
                  <div className="mt-3 h-2.5 w-full rounded-full bg-black/35 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        background: fireOn
                          ? 'linear-gradient(90deg, #f97316, #facc15)'
                          : 'linear-gradient(90deg, #38bdf8, #818cf8)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      const nextOn = !fireOn;
                      updateState((prev) => ({
                        ...prev,
                        fireplaceOn: nextOn,
                        roomTempC: nextOn
                          ? Math.min(24.5, Math.round(((prev.roomTempC ?? 16.5) + 1.8) * 10) / 10)
                          : prev.roomTempC ?? 16.5,
                      }));
                      pushToast(
                        nextOn
                          ? '🔥 Lit the oak logs! The room is warming up nicely.'
                          : '💨 Extinguished the fireplace. Room will cool gradually.',
                        nextOn ? 'green' : 'charcoal',
                        nextOn ? '🔥' : '❄️'
                      );
                    }}
                    className={`py-3 rounded-xl font-extrabold cursor-pointer text-white shadow-sm ${
                      fireOn ? 'bg-[#b91c1c] hover:bg-[#991b1b]' : 'bg-[#ea580c] hover:bg-[#c2410c]'
                    }`}
                  >
                    {fireOn ? 'Turn Fire OFF' : '🔥 Turn Fire ON'}
                  </button>
                  <button
                    disabled={!fireOn}
                    onClick={() => {
                      soundEngine.playClick();
                      updateState((prev) => ({
                        ...prev,
                        roomTempC: Math.min(24.5, Math.round(((prev.roomTempC ?? 16.5) + 1.5) * 10) / 10),
                        happiness: Math.min(100, prev.happiness + 10),
                        stress: Math.max(0, prev.stress - 12),
                      }));
                      pushToast('🔥 Warmed your hands by the roaring fire! (+10 Happiness, -12 Stress)', 'green', '🔥');
                    }}
                    className={`py-3 rounded-xl font-extrabold border cursor-pointer ${
                      fireOn
                        ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                        : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    Stoke &amp; Warm Up
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* === HOME: POST LETTERS === */}
        {modal.type === 'home_post' && (
          <>
            <Header title="Post on the doormat" subtitle={`${state.postLetters.length} letters`} color="#1e3a5f" onClose={onClose} />
            <div className="p-5 space-y-3 overflow-y-auto phone-scroll text-sm">
              {state.postLetters.map((l) => (
                <div key={l.id} className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-[#64748b] uppercase">
                    <span>{l.from}</span>
                    <span>{l.dayLabel}</span>
                  </div>
                  <p className="font-extrabold text-[#1a1f24]">{l.title}</p>
                  <p className="text-xs text-[#4b5563] leading-relaxed">{l.body}</p>
                </div>
              ))}
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    postLetters: prev.postLetters.map((l) => ({ ...l, read: true })),
                  }));
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-[#22543d] text-white font-bold cursor-pointer"
              >
                Mark all as read
              </button>
            </div>
          </>
        )}

        {/* === HOME: WARDROBE (4 OUTFIT SLOTS) & MIRROR === */}
        {modal.type === 'home_wardrobe' && (
          <>
            <Header title="Wardrobe &amp; Mirror" subtitle="Save up to 4 outfits or change hair &amp; face" color="#22543d" onClose={onClose} />
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((slot) => {
                  const saved = state.savedOutfits[slot];
                  return (
                    <div key={slot} className="bg-white rounded-2xl p-3 border border-[#d6cfc0] space-y-2">
                      <p className="text-xs font-extrabold text-[#1a1f24]">Outfit {slot + 1}</p>
                      {saved ? (
                        <div className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full border" style={{ backgroundColor: saved.topColor }} />
                          <span className="text-xs text-[#4b5563] truncate">{saved.topStyle}</span>
                        </div>
                      ) : (
                        <p className="text-xs text-[#94a3b8]">Empty slot</p>
                      )}
                      <div className="flex gap-1.5">
                        {saved && (
                          <button
                            onClick={() => {
                              updateState((prev) => ({
                                ...prev,
                                character: wearOutfit(prev.character, saved),
                              }));
                              pushToast(`Put on Outfit ${slot + 1}!`, 'green', '👕');
                            }}
                            className="flex-1 py-1.5 rounded-lg bg-[#22543d] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Wear
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const c = state.character;
                            updateState((prev) => {
                              const next = [...prev.savedOutfits];
                              next[slot] = saveOutfit(c, `Outfit ${slot + 1}`);
                              return { ...prev, savedOutfits: next };
                            });
                            pushToast(`Saved current clothes to Outfit ${slot + 1}.`, 'green', '🧥');
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-[#ebe5d8] text-[#1f2937] text-[11px] font-bold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    onClose();
                    onOpenMirrorOrWardrobe('wardrobe');
                  }}
                  className="py-3 rounded-xl bg-[#22543d] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shirt className="w-4 h-4" /> Get changed
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenMirrorOrWardrobe('mirror');
                  }}
                  className="py-3 rounded-xl bg-[#1e3a5f] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" /> Look in mirror
                </button>
              </div>
            </div>
          </>
        )}

        {/* === CAFÉ ROSA === */}
        {modal.type === 'cafe_rosa' && (
          <>
            <Header title="Café Rosa" subtitle="Rosa · 8 High Street · 07:00–16:00" color="#b91c1c" onClose={onClose} />
            <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525b66]">Counter Menu</p>
                {CAFE_ROSA_MENU.map((item) => {
                  if (item.rainyOnly && state.weather !== 'Rainy' && state.season !== 'Winter') return null;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (!adjustMoney(-item.price, `Café Rosa: ${item.name}`)) return;
                        updateState((prev) => ({
                          ...prev,
                          gesture:{action:['coffee','tea','oat_latte'].includes(item.id)?'drink':'eat',started:Date.now()},
                          energy: Math.min(100, prev.energy + item.energy),
                          hunger: Math.min(100, prev.hunger + item.hunger),
                        }));
                        triggerGoal('treat_yourself');
                        onClose();pushToast(`Enjoyed ${item.name} at Café Rosa!`, 'green', '☕');
                      }}
                      className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] hover:border-[#b91c1c] flex items-center justify-between cursor-pointer"
                    >
                      <div className="text-left">
                        <p className="font-bold text-[#1a1f24]">{item.name}</p>
                        {item.tag && <span className="text-[10px] font-bold text-[#0369a1]">{item.tag}</span>}
                      </div>
                      <span className="font-extrabold text-[#22543d]">{formatGBP(item.price)}</span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  setActiveWorkMinigame({
                    jobId: 'cafe_rosa',
                    kind: 'cafe_rosa',
                    title: 'Café Rosa · Hopkins counter',
                    subtitle: 'Take orders, brew & serve customers before patience runs out!',
                    basePay: 34,
                  });
                }}
                className="w-full py-3.5 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
              >
                Work for Rosa · Hopkins counter (£34 + tips)
              </button>
            </div>
          </>
        )}

        {/* === THE RED LION + QUIZ NIGHT === */}
        {modal.type === 'red_lion' && (
          <>
            <Header title="The Red Lion" subtitle="Jackie · 1 High Street · Wed Quiz Night" color="#14452f" onClose={onClose} />
            <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
              {quizState.active ? (
                <div className="space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#b45309]">
                    Wednesday Quiz Night · Question {quizState.idx + 1} of 5
                  </p>
                  <p className="font-extrabold text-base text-[#1a1f24]">{QUIZ_QUESTIONS[quizState.idx].q}</p>
                  <div className="space-y-2">
                    {QUIZ_QUESTIONS[quizState.idx].options.map((opt, oi) => (
                      <button
                        key={opt}
                        onClick={() => {
                          const correct = oi === QUIZ_QUESTIONS[quizState.idx].answer;
                          const nextScore = quizState.score + (correct ? 1 : 0);
                          if (quizState.idx >= 4) {
                            setQuizState({ active: false, idx: 0, score: 0 });
                            if (nextScore >= 3) {
                              adjustMoney(14, 'Red Lion Quiz Night Prize');
                              updateState((prev) => ({ ...prev, quizWins: prev.quizWins + 1, nightsOutCount: prev.nightsOutCount + 1 }));
                              triggerGoal('quiz_champion');
                              pushToast(`You won the Red Lion Quiz (${nextScore}/5)! Won £14 and Stan's respect!`, 'green', '🏆');
                            } else {
                              pushToast(`Scored ${nextScore}/5 at Quiz Night — good laugh with Stan anyway!`, 'charcoal', '🍺');
                            }
                          } else {
                            setQuizState({ active: true, idx: quizState.idx + 1, score: nextScore });
                          }
                        }}
                        className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] hover:border-[#14452f] text-left font-bold cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {specials([['Steak & ale pie',7.9,67,32],['Pea & mint soup',3.4,32,14],['Fish & chips',8.5,73,34],['Elderflower pressé',2.2,9,11,true]])}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        if (!adjustMoney(-4.4, 'Red Lion Pint')) return;
                        updateState((prev) => ({ ...prev, gesture:{action:'drink',started:Date.now()}, energy: Math.min(100, prev.energy + 10), nightsOutCount: prev.nightsOutCount + 1 }));
                        triggerGoal('treat_yourself');
                        onClose();pushToast('A crisp pint of Kindlewick Bitter by the fireplace.', 'green', '🍺');
                      }}
                      className="p-3 rounded-xl bg-white border border-[#d6cfc0] text-left cursor-pointer"
                    >
                      <p className="font-bold">Pint of Bitter</p>
                      <p className="text-xs text-[#22543d] font-bold">£4.40</p>
                    </button>
                    <button
                      onClick={() => {
                        if (!adjustMoney(-11.5, 'Red Lion Sunday Roast')) return;
                        updateState((prev) => ({ ...prev, gesture:{action:'eat',started:Date.now()}, hunger: 100, energy: Math.min(100, prev.energy + 25) }));
                        triggerGoal('treat_yourself');
                        onClose();pushToast('Proper roast dinner with Yorkshire pudding!', 'green', '🍽️');
                      }}
                      className="p-3 rounded-xl bg-white border border-[#d6cfc0] text-left cursor-pointer"
                    >
                      <p className="font-bold">Pub Roast &amp; Gravy</p>
                      <p className="text-xs text-[#22543d] font-bold">£11.50</p>
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      if (!adjustMoney(-2, 'Red Lion Quiz Entry')) return;
                      setQuizState({ active: true, idx: 0, score: 0 });
                    }}
                    className="w-full py-3 rounded-xl bg-[#b45309] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Award className="w-4 h-4" /> Join Pub Quiz Night (£2 entry · Win £14)
                  </button>

                  <button
                    onClick={() => {
                      if (!checkWorkEligibility(false)) return;
                      setActiveWorkMinigame({
                        jobId: 'red_lion',
                        kind: 'red_lion',
                        title: 'The Red Lion Bar Shift',
                        subtitle: 'Hold & release to pour perfect pints inside the sweet spot!',
                        basePay: 36,
                      });
                    }}
                    className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
                  >
                    Work Bar Shift for Jackie (£36 + live tips)
                  </button>
                </>
              )}
            </div>
          </>
        )}

        {/* === KINDLEWICK TANDOORI === */}
        {modal.type === 'tandoori' && (
          <>
            <Header title="Kindlewick Tandoori" subtitle="Nasreen · Thursday Curry Club" color="#7f1d1d" onClose={onClose} />
            <div className="p-5 space-y-3 text-sm">
              {specials([['Vegetable samosas',3.5,31,13],['Mango lassi',2.75,14,12,true],['Chana masala',6.2,58,25],['Lamb biryani',10,81,37]])}
              <button
                onClick={() => {
                  const isThu = getDayOfWeek(state.day) === 3;
                  const price = isThu ? 9.5 : 12.5;
                  if (!adjustMoney(-price, 'Kindlewick Tandoori Meal')) return;
                  updateState((prev) => ({ ...prev, gesture:{action:'eat',started:Date.now()}, hunger: 100, energy: Math.min(100, prev.energy + 28) }));
                  triggerGoal('treat_yourself');
                  onClose();pushToast(isThu ? 'Thursday Curry Club special! Unreal tikka masala.' : 'Sizzling biryani and garlic naan!', 'green', '🍛');
                }}
                className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex items-center justify-between font-bold cursor-pointer"
              >
                <span>Curry, Rice &amp; Garlic Naan {getDayOfWeek(state.day) === 3 ? '(Curry Club!)' : ''}</span>
                <span className="text-[#22543d]">{getDayOfWeek(state.day) === 3 ? '£9.50' : '£12.50'}</span>
              </button>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  setActiveWorkMinigame({
                    jobId: 'tandoori',
                    kind: 'tandoori',
                    title: 'Kindlewick Tandoori Waiting',
                    subtitle: 'Take curry orders, collect from tandoor & serve hot to tables!',
                    basePay: 35,
                  });
                }}
                className="w-full py-3.5 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
              >
                Work Waiting Shift for Nasreen (£35 + live tips)
              </button>
            </div>
          </>
        )}

        {/* === CORNER SHOP / POST OFFICE / ROSIE'S BAKERY / GOLDEN PLAICE / BOBBINS / REWIND === */}
        {modal.type === 'shop_counter' && (() => {
          const b = TOWN_BUILDINGS.find((x) => x.id === modal.buildingId)!;
          return (
            <>
              <Header title={b.name} subtitle={b.subtitle || b.address} color={b.fasciaColor || '#22543d'} onClose={onClose} />
              <div className="p-5 space-y-3 overflow-y-auto phone-scroll text-sm">
                <p className="text-xs text-[#4b5563]">{b.description}</p>

                {(b.id === 'corner_shop' || b.id === 'post_office') && (
                  <div className="bg-[#fef3c7] rounded-2xl p-3.5 space-y-2 border border-[#f59e0b]/35">
                    <p className="text-xs font-extrabold text-[#92400e] flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" /> PayPoint Electric Key Top-Up
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[5, 10, 20].map((amt) => (
                        <button
                          key={amt}
                          onClick={() => {
                            if (!adjustMoney(-amt, `Electric key top-up £${amt}`)) return;
                            updateState((prev) => ({ ...prev, electricMeter: Math.round((prev.electricMeter + amt) * 100) / 100 }));
                            pushToast(`Added £${amt} credit to your electric key!`, 'green', '⚡');
                          }}
                          className="py-2 rounded-xl bg-white border border-[#d6cfc0] font-extrabold text-[#1a1f24] cursor-pointer"
                        >
                          +£{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {b.id === 'post_office' && state.business && (
                  <button
                    onClick={() => {
                      if (!adjustMoney(-5, 'Post Office: 50 Business Leaflets')) return;
                      updateState((prev) =>
                        prev.business
                          ? {
                              ...prev,
                              business: {
                                ...prev.business,
                                marketing: {
                                  ...prev.business.marketing,
                                  leafletsLeft: prev.business.marketing.leafletsLeft + 50,
                                },
                              },
                            }
                          : prev
                      );
                      pushToast('Printed 50 shop leaflets! Post them through neighbours’ letterboxes.', 'green', '📬');
                    }}
                    className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                  >
                    <span>Print 50 Shop Leaflets</span>
                    <span className="text-[#22543d]">£5.00</span>
                  </button>
                )}

                {b.id === 'corner_shop' && (
                  <>
                    <button
                      onClick={() => {
                        if (!adjustMoney(-6.5, 'Corner Shop Groceries')) return;
                        updateState((prev) => ({
                          ...prev,
                          fridgeStock: {
                            ...prev.fridgeStock,
                            'Sliced white loaf': (prev.fridgeStock['Sliced white loaf'] || 0) + 2,
                            'Tin of baked beans': (prev.fridgeStock['Tin of baked beans'] || 0) + 3,
                            'Semi-skimmed milk': (prev.fridgeStock['Semi-skimmed milk'] || 0) + 2,
                          },
                        }));
                        pushToast('Stocked your fridge with essentials!', 'green', '🛒');
                      }}
                      className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span>Grocery Top-up Bag (Fridge stock)</span>
                      <span className="text-[#22543d]">£6.50</span>
                    </button>
                    <button
                      onClick={() => {
                        if (!adjustMoney(-2.2, 'Tin of cat food for Biscuit')) return;
                        updateState((prev) => ({
                          ...prev,
                          activeFavour: prev.activeFavour ? { ...prev.activeFavour, step: 'bought' } : prev.activeFavour,
                        }));
                        pushToast("Bought cat food for Bev's ginger cat Biscuit!", 'green', '🐱');
                      }}
                      className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span>Tin of Cat Food (for Biscuit)</span>
                      <span className="text-[#22543d]">£2.20</span>
                    </button>
                  </>
                )}

                {b.id === 'rosies_bakery' && (
                  <button
                    onClick={() => {
                      if (!adjustMoney(-3.2, "Rosie's Bake of the Day")) return;
                      updateState((prev) => ({ ...prev, gesture:{action:'eat',started:Date.now()}, hunger: Math.min(100, prev.hunger + 40), energy: Math.min(100, prev.energy + 15) }));
                      triggerGoal('treat_yourself');
                      onClose();pushToast("Warm seasonal pastry straight out of Rosie's oven!", 'green', '🥐');
                    }}
                    className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                  >
                    <span>Seasonal Bake of the Day</span>
                    <span className="text-[#22543d]">£3.20</span>
                  </button>
                )}

                {b.id === 'golden_plaice' && (
                  <button
                    onClick={() => {
                      const isFri = getDayOfWeek(state.day) === 4;
                      const cost = isFri ? 6.5 : 8.2;
                      if (!adjustMoney(-cost, 'The Golden Plaice Fish & Chips')) return;
                      updateState((prev) => ({ ...prev, gesture:{action:'eat',started:Date.now()}, hunger: 100, energy: Math.min(100, prev.energy + 22) }));
                      triggerGoal('treat_yourself');
                      onClose();pushToast(isFri ? 'Fish Friday special with salt & vinegar!' : 'Proper cod & chips wrapped in paper!', 'green', '🐟');
                    }}
                    className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                  >
                    <span>Cod, Chips &amp; Mushy Peas {getDayOfWeek(state.day) === 4 ? '(Fish Friday!)' : ''}</span>
                    <span className="text-[#22543d]">{getDayOfWeek(state.day) === 4 ? '£6.50' : '£8.20'}</span>
                  </button>
                )}

                {(b.id === 'bobbins' || b.id === 'rewind_video') && (
                  <button
                    onClick={() => {
                      if (!adjustMoney(-4.0, `${b.name} treat`)) return;
                      updateState((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 14) }));
                      pushToast(b.id === 'rewind_video' ? 'Rented a classic 90s VHS tape for tonight!' : 'Picked up a cosy knitted throw from Bobbins!', 'green', '✨');
                    }}
                    className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                  >
                    <span>{b.id === 'rewind_video' ? 'Rent Friday Night VHS' : 'Buy Cosy Haberdashery Bundle'}</span>
                    <span className="text-[#22543d]">£4.00</span>
                  </button>
                )}

                {b.id === 'dels_barbers' && (
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        if (!adjustMoney(-14, "Del's Barbers Quick Trim")) return;
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          hygiene: Math.min(100, prev.hygiene + 25),
                          happiness: Math.min(100, prev.happiness + 14),
                          stress: Math.max(0, prev.stress - 10),
                        }));
                        pushToast('Sharp trim from Del! Looking fresh (+14 Happiness, +25 Hygiene).', 'green', '💈');
                      }}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5"><Scissors className="w-4 h-4 text-[#1e3a5f]" /> Quick Trim &amp; Tidy</span>
                      <span className="text-[#22543d]">£14.00</span>
                    </button>
                    <button
                      onClick={() => {
                        if (!adjustMoney(-26, "Del's Deluxe Hot-Towel Shave & Style")) return;
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          hygiene: 100,
                          happiness: Math.min(100, prev.happiness + 24),
                          stress: Math.max(0, prev.stress - 18),
                        }));
                        pushToast('Deluxe hot-towel treatment! Hygiene 100%, Stress -18.', 'green', '✨');
                      }}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span>Deluxe Hot-Towel Shave &amp; Style</span>
                      <span className="text-[#22543d]">£26.00</span>
                    </button>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenMirrorOrWardrobe('mirror');
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#1e3a5f] text-white font-extrabold text-xs cursor-pointer"
                    >
                      Restyle Hair &amp; Face in Del&apos;s Mirror (Free)
                    </button>
                  </div>
                )}

                {b.id === 'kettleby_launderette' && (
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        if (!adjustMoney(-5, 'Kindlewick Launderette Express Wash')) return;
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          hygiene: Math.min(100, prev.hygiene + 35),
                          stress: Math.max(0, prev.stress - 6),
                        }));
                        pushToast('Fresh laundry smelling of lavender! (+35 Hygiene)', 'green', '🧺');
                      }}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span>Express 40°C Service Wash</span>
                      <span className="text-[#22543d]">£5.00</span>
                    </button>
                    <button
                      onClick={() => {
                        if (!adjustMoney(-11, 'Kindlewick Launderette Wash, Dry & Press')) return;
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          hygiene: 100,
                          happiness: Math.min(100, prev.happiness + 12),
                          stress: Math.max(0, prev.stress - 14),
                        }));
                        pushToast('Crisp pressed outfits ready for the week! (Hygiene 100%)', 'green', '👕');
                      }}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
                    >
                      <span>Full Wash, Tumble Dry &amp; Steam Press</span>
                      <span className="text-[#22543d]">£11.00</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          );
        })()}

        {/* === HUTCH & HAY (PETS & PLAYPENS) === */}
        {modal.type === 'hutch_hay' && (
          <>
            <Header title="Hutch &amp; Hay" subtitle="Sheila · Small pets, cages &amp; playpens" color="#4d7c0f" onClose={onClose} />
            <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
              {!state.petVerification.verified && !state.sandbox.freeShopping && (
                <div className="bg-[#fef3c7] border border-[#f59e0b]/60 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#b45309] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-[#92400e] text-xs">UK Pet Welfare Verification Required</p>
                      <p className="text-[11px] text-[#78350f] mt-0.5">
                        Sheila requires an approved Pets Verification Certificate (Home Check + Welfare Quiz + Microchip Registration) before adopting.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenPhoneApp('pets');
                    }}
                    className="w-full py-2 rounded-xl bg-[#b45309] text-white font-extrabold text-xs cursor-pointer"
                  >
                    Open Pets App to Complete Verification
                  </button>
                </div>
              )}

              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#525b66]">Name your new pet</label>
                <input
                  value={petNameInput}
                  onChange={(e) => setPetNameInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#d6cfc0] font-bold"
                  placeholder="Pip"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { species: 'Hamster' as const, price: 28, color: '#d99b52', enc: 'Starter cage' as const },
                  { species: 'Guinea pig' as const, price: 42, color: '#8f5d38', enc: 'Large indoor playpen' as const },
                  { species: 'Rabbit' as const, price: 58, color: '#e2e8f0', enc: 'Large indoor playpen' as const },
                  { species: 'Budgie' as const, price: 36, color: '#38bdf8', enc: 'Starter cage' as const },
                ].map((p) => {
                  const canAdopt = state.petVerification.verified || state.sandbox.freeShopping;
                  return (
                    <button
                      key={p.species}
                      disabled={!canAdopt}
                      onClick={() => {
                        if (!canAdopt) return;
                        if (!adjustMoney(-p.price, `Adopted ${p.species} from Hutch & Hay`)) return;
                        updateState((prev) => ({
                          ...prev,
                          pets: [
                            ...prev.pets,
                            {
                              id: `pet_${Date.now()}`,
                              name: petNameInput.trim() || p.species,
                              species: p.species,
                              color: p.color,
                              enclosure: p.enc,
                              hearts: 2,
                              food: 100,
                              water: 100,
                              clean: 100,
                              fuss: 100,
                              x: -2 + prev.pets.length * 1.5,
                              z: 1.5,
                            },
                          ],
                        }));
                        pushToast(`${petNameInput.trim() || p.species} the ${p.species} is waiting in your flat!`, 'green', '🐹');
                        onClose();
                      }}
                      className={`p-3 rounded-2xl border text-left transition ${
                        canAdopt
                          ? 'bg-white border-[#d6cfc0] hover:border-[#4d7c0f] cursor-pointer'
                          : 'bg-[#ebe7dc] border-[#d6cfc0] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <p className="font-extrabold text-[#1a1f24]">{p.species}</p>
                      <p className="text-[11px] text-[#64748b]">{p.enc}</p>
                      <p className="text-xs font-extrabold text-[#22543d] mt-1">{formatGBP(p.price)}</p>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  if (!adjustMoney(-8, 'Hutch & Hay Pet Supplies')) return;
                  updateState((prev) => ({
                    ...prev,
                    petSupplies: {
                      food: prev.petSupplies.food + 6,
                      bedding: prev.petSupplies.bedding + 5,
                      treats: prev.petSupplies.treats + 4,
                    },
                  }));
                  pushToast('Stocked up on hay, pellets & treats!', 'green', '🥕');
                }}
                className="w-full py-2.5 rounded-xl bg-[#4d7c0f] text-white font-bold cursor-pointer"
              >
                Buy Food, Bedding &amp; Treats Pack (£8.00)
              </button>
            </div>
          </>
        )}

        {/* === PENNYFIELDS (BERNIE & 3 JOB TRACKS) === */}
        {modal.type === 'pennyfields' && (
          <>
            <Header title="Pennyfields Supermarket" subtitle="Bernie · 3 Career Tracks &amp; Big Shop" color="#166534" onClose={onClose} />
            <div className="p-5 space-y-3 overflow-y-auto phone-scroll text-sm">
              <button
                onClick={() => {
                  if (!adjustMoney(-12, 'Pennyfields Big Shop')) return;
                  updateState((prev) => ({
                    ...prev,
                    fridgeStock: {
                      ...prev.fridgeStock,
                      'Penny Saver mild cheddar': (prev.fridgeStock['Penny Saver mild cheddar'] || 0) + 4,
                      'Sliced white loaf': (prev.fridgeStock['Sliced white loaf'] || 0) + 4,
                      'Free-range eggs': (prev.fridgeStock['Free-range eggs'] || 0) + 6,
                      'Tin of baked beans': (prev.fridgeStock['Tin of baked beans'] || 0) + 4,
                    },
                  }));
                  pushToast('Fridge fully stocked from Pennyfields!', 'green', '🛒');
                }}
                className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] flex justify-between font-bold cursor-pointer"
              >
                <span className="flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-[#166534]" /> Weekly Big Shop</span>
                <span className="text-[#22543d]">£12.00</span>
              </button>

              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525b66] pt-1">Ask Bernie for a shift</p>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  setActiveWorkMinigame({
                    jobId: 'pennyfields_shelves',
                    kind: 'pennyfields_shelves',
                    title: 'Pennyfields Shop Floor Shelves',
                    subtitle: 'Sort incoming supermarket crates into the matching aisles!',
                    basePay: 32,
                  });
                }}
                className="w-full p-3 rounded-xl bg-[#22543d] text-white font-bold text-left flex justify-between cursor-pointer"
              >
                <span>Shop Floor / Shelves (07:00–20:00)</span>
                <span>£32 + bonus</span>
              </button>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  setActiveWorkMinigame({
                    jobId: 'pennyfields_bakery',
                    kind: 'pennyfields_bakery',
                    title: 'Pennyfields Early Bakery',
                    subtitle: 'Pull fresh loaves & pastries out of the oven when golden!',
                    basePay: 28,
                  });
                }}
                className="w-full p-3 rounded-xl bg-[#b45309] text-white font-bold text-left flex justify-between cursor-pointer"
              >
                <span>Early Bakery (05:00–07:00)</span>
                <span>£28 + bonus</span>
              </button>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  setActiveWorkMinigame({
                    jobId: 'pennyfields_goods',
                    kind: 'pennyfields_goods',
                    title: 'Goods In Forklift Yard',
                    subtitle: 'Load heavy pallets smoothly onto the right delivery bays!',
                    basePay: 38,
                  });
                }}
                className="w-full p-3 rounded-xl bg-[#1e3a5f] text-white font-bold text-left flex justify-between cursor-pointer"
              >
                <span>Goods In (Forklift · 08:00–13:00)</span>
                <span>£38 + bonus</span>
              </button>
            </div>
          </>
        )}

        {/* === SWIFT PARCELS / BUS GARAGE === */}
        {(modal.type === 'swift_parcels' || modal.type === 'bus_garage') && (
          <>
            <Header
              title={modal.type === 'swift_parcels' ? 'Swift Parcels Depot' : 'Kindlewick Bus Garage'}
              subtitle={modal.type === 'swift_parcels' ? 'Delivery Van Driving' : 'Route 12 Double-Decker · Route 7 · N12'}
              color={modal.type === 'swift_parcels' ? '#ea580c' : '#b91c1c'}
              onClose={onClose}
            />
            <div className="p-5 space-y-4 text-sm">
              <p className="text-[#4b5563]">
                {modal.type === 'swift_parcels'
                  ? 'Climb into the Swift Parcels van and deliver drops around Kindlewick. Load at the depot, then deliver three parcels for £44 plus up to £10 for safe driving.'
                  : 'Drive a classic red Kindlewick double-decker bus along High Street, Church Lane, and Station Road. £49 plus up to £10 for safe driving.'}
              </p>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(true)) return;
                  onStartDrivingShift(modal.type === 'swift_parcels' ? 'swift_parcels' : 'kettleby_buses');
                  onClose();
                }}
                className="w-full py-3.5 rounded-xl bg-[#22543d] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Car className="w-4 h-4" /> Take the keys &amp; start driving shift
              </button>
            </div>
          </>
        )}

        {/* === COASTWAY RAIL CREW ROOM & STATION CONCOURSE === */}
        {modal.type === 'crew_room' && (
          <>
            <Header title="Kindlewick Station &amp; Crew Room" subtitle="Sandra · Duty Manager · Platforms 1 &amp; 2" color="#0f766e" onClose={onClose} />
            <div className="p-5 space-y-3.5 text-sm">
              <div className="bg-[#0f172a] text-[#fbbf24] font-mono rounded-2xl p-3.5 text-xs space-y-1 border-2 border-[#334155]">
                <div className="flex justify-between font-bold">
                  <span>PLAT 2 · SAUNDERSBY COAST</span>
                  <span>ON TIME</span>
                </div>
                <div className="flex justify-between text-[#94a3b8]">
                  <span>PLAT 1 · PENDLEBRIDGE EXP</span>
                  <span>12 MIN</span>
                </div>
              </div>
              <p className="text-[#4b5563] text-xs leading-relaxed">
                &ldquo;Morning driver! Your 3-car diesel unit is ready on Platform 2 for the stopping service to Saundersby. Earn £9 per stop plus a driving bonus. Serve five stops to complete a shift.&rdquo;
              </p>
              <button
                onClick={() => {
                  if (!checkWorkEligibility(false)) return;
                  onEnterTrainCab();
                  onClose();
                }}
                className="w-full py-3.5 rounded-xl bg-[#0f766e] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Train className="w-4 h-4" /> Sign on &amp; climb into Platform 2 Cab
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    if (!adjustMoney(-6.8, 'Kindlewick Station Coastal Return Ticket')) return;
                    onSkipWorkHours(2);
                    updateState(prev => ({...prev, happiness: Math.min(100, prev.happiness + 18)}));
                    onScenicTrip();
                    onClose();
                  }}
                  className="p-3 rounded-xl bg-white border border-[#d6cfc0] hover:border-[#0f766e] text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 font-extrabold text-[#1a1f24] text-xs">
                    <Ticket className="w-3.5 h-3.5 text-[#0f766e]" /> Coastal Return
                  </div>
                  <p className="text-[11px] text-[#64748b] mt-0.5">£6.80 · +18 Happiness</p>
                </button>
                <button
                  onClick={() => {
                    if (!adjustMoney(-2.8, 'Platform Kiosk Flat White')) return;
                    onClose();
                    updateState((prev) => ({
                      ...prev,
                      energy: Math.min(100, prev.energy + 18),
                      hunger: Math.min(100, prev.hunger + 8),gesture:{action:'drink',started:Date.now()},
                    }));
                    pushToast('Steaming flat white from the Platform Coffee Kiosk! (+18 Energy)', 'green', '☕');
                  }}
                  className="p-3 rounded-xl bg-white border border-[#d6cfc0] hover:border-[#0f766e] text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 font-extrabold text-[#1a1f24] text-xs">
                    <Coffee className="w-3.5 h-3.5 text-[#b45309]" /> Kiosk Espresso
                  </div>
                  <p className="text-[11px] text-[#64748b] mt-0.5">£2.80 · +18 Energy</p>
                </button>
              </div>
            </div>
          </>
        )}

        {/* === TULLY'S MOTORS SHOWROOM & REPAIR BAY === */}
        {modal.type === 'tullys' && (() => {
          const car = VEHICLE_BROCHURE[selectedCarIdx] || VEHICLE_BROCHURE[4];
          const chosenCol = car.colors[selectedColorIdx] || car.colors[0];
          const totalUpfront = car.price + (taxUpfront ? car.taxYear : 0);
          const damagedCars = state.ownedVehicles.filter((v) => v.hp < 100);
          return (
            <>
              <Header title="Tully's Motors" subtitle="Ray Tully · 3D Showroom &amp; Repair Bay" color="#b91c1c" onClose={onClose} />
              <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
                {/* Repair Bay for damaged vehicles */}
                {damagedCars.length > 0 && (
                  <div className="bg-[#fef2f2] border border-[#fca5a5] rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-[#991b1b] flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5" /> Tully&apos;s Repair Bay
                      </p>
                      {state.insurance.car && (
                        <span className="text-[10px] font-extrabold bg-[#dcfce7] text-[#166534] px-2 py-0.5 rounded-full">
                          80% OFF w/ Car Insurance
                        </span>
                      )}
                    </div>
                    {damagedCars.map((v) => {
                      const rawCost = Math.max(15, Math.round((100 - v.hp) * 2.5));
                      const finalCost = state.insurance.car ? Math.max(5, Math.round(rawCost * 0.2)) : rawCost;
                      return (
                        <div key={v.id} className="bg-white rounded-xl p-2.5 border border-[#fecaca] flex items-center justify-between gap-2">
                          <div>
                            <p className="font-extrabold text-xs text-[#1a1f24]">{v.name}</p>
                            <p className="text-[11px] font-bold text-[#dc2626]">
                              Integrity: {Math.round(v.hp)}% HP {v.hp <= 0 ? '· BROKEN DOWN' : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              if (!adjustMoney(-finalCost, `Tully's Motors Repair (${v.name})`)) return;
                              soundEngine.playCashRegister();
                              updateState((prev) => ({
                                ...prev,
                                ownedVehicles: prev.ownedVehicles.map((ov) =>
                                  ov.id === v.id ? { ...ov, hp: ov.maxHp || 100 } : ov
                                ),
                              }));
                              pushToast(`Ray repaired ${v.name} back to 100% HP!`, 'green', '🔧');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer shrink-0"
                          >
                            Repair {formatGBP(finalCost)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Car Servicing & PUC Emission Centre */}
                {state.ownedVehicles.length > 0 && (
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-2xl p-3.5 space-y-2.5">
                    <p className="text-xs font-extrabold text-[#1e3a5f] flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5" /> Servicing, MOT &amp; PUC Emission Bay
                    </p>
                    {state.ownedVehicles.map((v) => {
                      const pucDay = v.pucValidUntilDay ?? state.day + 28;
                      const pucValid = pucDay >= state.day;
                      return (
                        <div key={v.id} className="bg-white rounded-xl p-2.5 border border-[#dbeafe] space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold text-[#1a1f24]">{v.name}</span>
                            <span className={`font-bold ${pucValid ? 'text-[#15803d]' : 'text-[#dc2626]'}`}>
                              Service {Math.round(v.serviceHealth ?? 100)}% · PUC {pucValid ? `Day ${pucDay}` : 'EXPIRED'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={() => {
                                if (!adjustMoney(-45, `Full Car Servicing (${v.name})`)) return;
                                soundEngine.playCashRegister();
                                updateState((prev) => ({
                                  ...prev,
                                  ownedVehicles: prev.ownedVehicles.map((ov) =>
                                    ov.id === v.id
                                      ? { ...ov, serviceHealth: 100, lastServicedDay: prev.day, hp: ov.maxHp || 100 }
                                      : ov
                                  ),
                                }));
                                pushToast(`Full oil, brakes & engine service complete on ${v.name} (100%)!`, 'green', '🔧');
                              }}
                              className="py-1.5 rounded-lg bg-[#1e3a5f] text-white font-extrabold text-[11px] cursor-pointer"
                            >
                              Full Service · £45
                            </button>
                            <button
                              onClick={() => {
                                if (!adjustMoney(-12, `PUC Pollution Certificate (${v.name})`)) return;
                                soundEngine.playCashRegister();
                                updateState((prev) => ({
                                  ...prev,
                                  ownedVehicles: prev.ownedVehicles.map((ov) =>
                                    ov.id === v.id ? { ...ov, pucValidUntilDay: prev.day + 28 } : ov
                                  ),
                                }));
                                pushToast(`PUC Pollution Certificate renewed for ${v.name} (+28 days)!`, 'green', '🌿');
                              }}
                              className="py-1.5 rounded-lg bg-[#15803d] text-white font-extrabold text-[11px] cursor-pointer"
                            >
                              Renew PUC · £12
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Model selector carousel */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {VEHICLE_BROCHURE.map((m, idx) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setSelectedCarIdx(idx);
                        setSelectedColorIdx(0);
                      }}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        idx === selectedCarIdx ? 'bg-[#1a1f24] text-white border-[#1a1f24]' : 'bg-white border-[#d6cfc0] text-[#374151]'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>

                {/* Live 360° 3D Car Showroom Viewer */}
                <CarShowroomViewer
                  category={car.category}
                  colorHex={chosenCol.hex}
                  modelId={car.id}
                  modelName={car.name}
                />

                {/* Spec card */}
                <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-lg font-extrabold text-[#1a1f24]">{car.name}</h4>
                      <p className="text-xs text-[#64748b]">{car.tagline}</p>
                    </div>
                    <span className="text-lg font-extrabold text-[#22543d]">{formatGBP(car.price)}</span>
                  </div>
                  <p className="text-xs text-[#4b5563]">{car.description}</p>

                  {/* Pace / Room / Cheap bars */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {[
                      { label: 'Pace', val: car.pace },
                      { label: 'Room', val: car.room },
                      { label: 'Cheap to run', val: car.cheap },
                    ].map((s) => (
                      <div key={s.label} className="bg-[#f7f4eb] rounded-xl p-2">
                        <p className="text-[10px] font-bold text-[#64748b]">{s.label}</p>
                        <p className="text-[#22543d] font-extrabold">{'●'.repeat(s.val)}{'○'.repeat(5 - s.val)}</p>
                      </div>
                    ))}
                  </div>

                  {/* Paint Swatches */}
                  <div>
                    <p className="text-xs font-bold text-[#525b66]">Paint: {chosenCol.name}</p>
                    <div className="flex gap-2 mt-1.5">
                      {car.colors.map((c, ci) => (
                        <button
                          key={c.name}
                          onClick={() => setSelectedColorIdx(ci)}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            ci === selectedColorIdx ? 'border-[#b91c1c] scale-110' : 'border-black/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Road tax option */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => setTaxUpfront(false)}
                      className={`p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                        !taxUpfront ? 'border-[#22543d] bg-[#eef6f1] font-bold' : 'border-[#d6cfc0]'
                      }`}
                    >
                      Every 4 weeks
                      <span className="block text-[11px] text-[#64748b]">{formatGBP(car.tax4Wk)} / 4 wk</span>
                    </button>
                    <button
                      onClick={() => setTaxUpfront(true)}
                      className={`p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                        taxUpfront ? 'border-[#22543d] bg-[#eef6f1] font-bold' : 'border-[#d6cfc0]'
                      }`}
                    >
                      Pay 12 months now
                      <span className="block text-[11px] text-[#64748b]">+{formatGBP(car.taxYear)} upfront</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-[#64748b]">
                    Insurance with Shire Mutual Motor: {formatGBP(car.insurance4Wk)} every 4 weeks. Ready in {car.readyDays} days.
                  </p>
                </div>

                <button
                  onClick={() => {
                    if (spawnVehicleNow(car.id, selectedColorIdx, false, taxUpfront)) {
                      setCarouselStep(0);
                      onOpenModal({ type: 'new_car_carousel', vehicleName: car.name });
                    }
                  }}
                  className="w-full py-3.5 rounded-xl bg-[#22543d] hover:bg-[#1a4330] text-white font-extrabold cursor-pointer"
                >
                  Shake on it · {formatGBP(totalUpfront)}
                </button>
              </div>
            </>
          );
        })()}

        {/* === 6-STEP NEW CAR ONBOARDING CAROUSEL === */}
        {modal.type === 'new_car_carousel' && (() => {
          const slides = [
            { title: `Your new ${modal.vehicleName}`, body: `Ray Tully will valet your ${modal.vehicleName} and deliver it right outside ${state.currentHomeAddress}.` },
            { title: 'Pick how you steer', body: 'Choose Stick, Wheel, or Buttons when you first climb behind the wheel — or swap anytime in Settings.' },
            { title: 'Drive, Reverse & Park', body: 'Use D, R, and P (or hold Brake once stopped to flip into Reverse). Mind the 30 mph town speed limit!' },
            { title: 'Tax & Shire Mutual Insurance', body: 'Road tax and insurance go out automatically every four weeks — check your My car app anytime.' },
            { title: 'Unlock new work', body: 'Mopeds with a top box unlock Scran takeaway deliveries; cars unlock Kindlewick Cabs 24/7 taxi fares.' },
            { title: 'Never get stuck', body: 'You can park anywhere around Kindlewick, or use My car → Call it back / Settings → I’m stuck if you wedge it in a hedge.' },
          ];
          const sl = slides[carouselStep];
          return (
            <>
              <Header title={`Your new car · ${carouselStep + 1} of 6`} subtitle="Tully's Motors Handover" color="#22543d" onClose={onClose} />
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#eef6f1] text-[#22543d] mx-auto flex items-center justify-center">
                  <Car className="w-7 h-7" />
                </div>
                <h4 className="text-xl font-extrabold text-[#1a1f24]">{sl.title}</h4>
                <p className="text-sm text-[#4b5563] leading-relaxed">{sl.body}</p>
                <div className="flex justify-center gap-1.5">
                  {slides.map((_, idx) => (
                    <span key={idx} className={`h-1.5 rounded-full ${idx === carouselStep ? 'w-6 bg-[#22543d]' : 'w-2 bg-[#d6cfc0]'}`} />
                  ))}
                </div>
                <div className="flex gap-2 pt-2">
                  {carouselStep > 0 && (
                    <button
                      onClick={() => setCarouselStep((s) => s - 1)}
                      className="px-4 py-3 rounded-xl bg-[#ebe5d8] font-bold text-sm cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (carouselStep < 5) setCarouselStep((s) => s + 1);
                      else onClose();
                    }}
                    className="flex-1 py-3 rounded-xl bg-[#22543d] text-white font-extrabold text-sm flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {carouselStep < 5 ? <>Next <ChevronRight className="w-4 h-4" /></> : 'Lovely, thanks Ray!'}
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* === PLAYER BUSINESS: THE TILL & HANDS-ON PREP === */}
        {modal.type === 'business_till' && state.business && (() => {
          const biz = state.business;
          const tradeDef = BUSINESS_TRADES[biz.trade];
          const nextOrder = biz.pendingOrders[0];
          return (
            <>
              <Header title="The till" subtitle={`${biz.shopfront.name} · ${tradeDef.label}`} color={biz.shopfront.paintColor} onClose={onClose} />
              <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white rounded-xl p-2.5 border border-[#d6cfc0]">
                    <p className="text-[10px] font-bold text-[#64748b] uppercase">Shop Bank</p>
                    <p className="font-extrabold text-[#22543d]">{formatGBP(biz.account)}</p>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-[#d6cfc0]">
                    <p className="text-[10px] font-bold text-[#64748b] uppercase">Reputation</p>
                    <p className="font-extrabold text-[#b45309]">{biz.reputation.toFixed(1)}★</p>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-[#d6cfc0]">
                    <p className="text-[10px] font-bold text-[#64748b] uppercase">Hygiene</p>
                    <p className="font-extrabold text-[#1a1f24]">{biz.hygiene}%</p>
                  </div>
                </div>

                {/* Active special event */}
                {biz.activeEvent && (
                  <div className="bg-[#fef3c7] border border-[#f59e0b] rounded-2xl p-3.5 space-y-2">
                    <p className="font-extrabold text-[#92400e]">{biz.activeEvent.title}</p>
                    <p className="text-xs text-[#78350f]">{biz.activeEvent.description}</p>
                    <button
                      onClick={() => {
                        const ev = biz.activeEvent!;
                        updateState((prev) =>
                          prev.business
                            ? {
                                ...prev,
                                business: {
                                  ...prev.business,
                                  account: Math.round((prev.business.account + ev.reward) * 100) / 100,
                                  reputation: Math.min(5, prev.business.reputation + 0.3),
                                  awareness: Math.min(100, prev.business.awareness + 12),
                                  activeEvent: null,
                                },
                              }
                            : prev
                        );
                        pushToast(`Nailed ${ev.title}! +${formatGBP(ev.reward)} into shop till!`, 'green', '⭐');
                      }}
                      className="w-full py-2 rounded-xl bg-[#b45309] text-white font-bold text-xs cursor-pointer"
                    >
                      Handle Event (+{formatGBP(biz.activeEvent.reward)})
                    </button>
                  </div>
                )}

                {/* Open / Close shop toggle */}
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      updateState((prev) =>
                        prev.business ? { ...prev, business: { ...prev.business, isOpen: !prev.business.isOpen } } : prev
                      );
                      soundEngine.playClick();
                    }}
                    className={`flex-1 py-2.5 rounded-xl font-extrabold text-white cursor-pointer ${
                      biz.isOpen ? 'bg-[#c9332b]' : 'bg-[#22543d]'
                    }`}
                  >
                    {biz.isOpen ? 'Flip sign to CLOSED' : 'Flip sign to OPEN'}
                  </button>
                  <button
                    onClick={() => {
                      updateState((prev) =>
                        prev.business ? { ...prev, business: { ...prev.business, hygiene: 100 } } : prev
                      );
                      pushToast('Counters wiped and gleaming (100% hygiene)!', 'green', '🧼');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#ebe5d8] font-bold text-[#1f2937] cursor-pointer"
                  >
                    Clean up
                  </button>
                </div>

                {/* Hands-on Customer Order Counter */}
                <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525b66]">
                    Customer Queue ({biz.pendingOrders.length})
                  </p>
                  {nextOrder ? (
                    <>
                      <p className="font-bold text-[#1a1f24]">
                        {nextOrder.customerName} {nextOrder.isRegular ? '⭐ Regular' : ''} wants{' '}
                        <span className="text-[#22543d]">{nextOrder.item}</span> ({formatGBP(nextOrder.price)})
                      </p>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          if (prepStep < tradeDef.steps.length - 1) {
                            setPrepStep((s) => s + 1);
                          } else {
                            soundEngine.playCashRegister();
                            setPrepStep(0);
                            updateState((prev) => {
                              if (!prev.business) return prev;
                              const served = prev.business.pendingOrders[0];
                              if (!served) return prev;
                              return {
                                ...prev,
                                business: {
                                  ...prev.business,
                                  account: Math.round((prev.business.account + served.price) * 100) / 100,
                                  weeklyTakings: Math.round((prev.business.weeklyTakings + served.price) * 100) / 100,
                                  customersServedToday: prev.business.customersServedToday + 1,
                                  regulars: prev.business.regulars + (Math.random() < 0.35 ? 1 : 0),
                                  reputation: Math.min(5, Math.round((prev.business.reputation + 0.05) * 10) / 10),
                                  pendingOrders: prev.business.pendingOrders.slice(1),
                                },
                              };
                            });
                            pushToast(`Served ${nextOrder.item}! +${formatGBP(nextOrder.price)} in till.`, 'green', '💷');
                          }
                        }}
                        className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
                      >
                        Step {prepStep + 1}/{tradeDef.steps.length}: {tradeDef.steps[prepStep]}
                      </button>
                    </>
                  ) : (
                    <div className="text-center py-2 space-y-2">
                      <p className="text-xs text-[#64748b]">No one at the counter right now.</p>
                      <button
                        onClick={() => {
                          const item = tradeDef.menuItems[Math.floor(Math.random() * tradeDef.menuItems.length)];
                          updateState((prev) =>
                            prev.business
                              ? {
                                  ...prev,
                                  business: {
                                    ...prev.business,
                                    isOpen: true,
                                    pendingOrders: [
                                      ...prev.business.pendingOrders,
                                      { id: `o_${Date.now()}`, customerName: 'High Street Shopper', isRegular: false, item: item.name, price: item.price },
                                    ],
                                  },
                                }
                              : prev
                          );
                        }}
                        className="px-4 py-2 rounded-xl bg-[#ebe5d8] text-xs font-bold text-[#1f2937] cursor-pointer"
                      >
                        Call next customer
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setActiveWorkMinigame({
                      jobId: 'business_counter',
                      kind: 'business_counter',
                      title: `${biz.shopfront.name} · Counter Rush`,
                      subtitle: `Serve a bustling wave of ${tradeDef.label} customers to boost till & reputation!`,
                      basePay: 26,
                      businessMenu: tradeDef.menuItems.map((m) => ({ name: m.name, price: m.price })),
                    });
                  }}
                  className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" /> Work Busy Counter Rush Shift (Live Minigame)
                </button>

                <button
                  onClick={() => {
                    setWizardDraft(biz.shopfront);
                    setWizardStep(1);
                    onOpenModal({ type: 'shopfront_wizard' });
                  }}
                  className="w-full py-3 rounded-xl bg-[#1e3a5f] text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Store className="w-4 h-4" /> Customize Shopfront (5-step wizard)
                </button>
              </div>
            </>
          );
        })()}

        {/* === 5-STEP SHOPFRONT CUSTOMIZER (YOUR SHOP · 1 OF 5 .. 5 OF 5) === */}
        {modal.type === 'shopfront_wizard' && state.business && (
          <>
            <Header title={`YOUR SHOP · ${wizardStep} OF 5`} subtitle="Live 3D Shopfront Customizer" color={wizardDraft.paintColor} onClose={onClose} />
            <div className="p-5 space-y-4 text-sm">
              {wizardStep === 1 && (
                <div className="space-y-2">
                  <p className="font-extrabold text-base">1. Name your shop</p>
                  <input
                    maxLength={24}
                    value={wizardDraft.name}
                    onChange={(e) => setWizardDraft({ ...wizardDraft, name: e.target.value })}
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#d6cfc0] font-extrabold text-base"
                  />
                </div>
              )}
              {wizardStep === 2 && (
                <div className="space-y-2">
                  <p className="font-extrabold text-base">2. Choose your fascia sign style</p>
                  {(['Cream, dark letters', 'Cream, script', 'White, teal letters', 'Dark, gold letters', 'Navy, white letters', 'Pink, white script'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setWizardDraft({ ...wizardDraft, signStyle: st })}
                      className={`w-full p-2.5 rounded-xl border text-left font-bold cursor-pointer ${
                        wizardDraft.signStyle === st ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
              {wizardStep === 3 && (
                <div className="space-y-2">
                  <p className="font-extrabold text-base">3. Paint the shopfront</p>
                  <div className="grid grid-cols-2 gap-2">
                    {SHOP_PAINT_OPTIONS.map((p) => (
                      <button
                        key={p.name}
                        onClick={() => setWizardDraft({ ...wizardDraft, paintColor: p.hex, paintName: p.name })}
                        className={`p-3 rounded-xl border flex items-center gap-2 font-bold cursor-pointer ${
                          wizardDraft.paintColor === p.hex ? 'border-[#1a1f24] ring-2 ring-[#22543d]' : 'border-[#d6cfc0] bg-white'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full" style={{ backgroundColor: p.hex }} />
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {wizardStep === 4 && (
                <div className="space-y-2">
                  <p className="font-extrabold text-base">4. Pick a striped awning</p>
                  {(['No awning', 'Red stripes', 'Green stripes', 'Blue stripes', 'Pink stripes', 'Yellow stripes'] as const).map((aw) => (
                    <button
                      key={aw}
                      onClick={() => setWizardDraft({ ...wizardDraft, awningStyle: aw })}
                      className={`w-full p-2.5 rounded-xl border text-left font-bold cursor-pointer ${
                        wizardDraft.awningStyle === aw ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                      }`}
                    >
                      {aw}
                    </button>
                  ))}
                </div>
              )}
              {wizardStep === 5 && (
                <div className="space-y-2 bg-white rounded-2xl p-4 border border-[#d6cfc0]">
                  <p className="font-extrabold text-base">5. Review your new shopfront</p>
                  <p className="text-xs text-[#4b5563]">Name: <strong>{wizardDraft.name}</strong></p>
                  <p className="text-xs text-[#4b5563]">Sign: <strong>{wizardDraft.signStyle}</strong></p>
                  <p className="text-xs text-[#4b5563]">Paint: <strong>{wizardDraft.paintName}</strong></p>
                  <p className="text-xs text-[#4b5563]">Awning: <strong>{wizardDraft.awningStyle}</strong></p>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                {wizardStep > 1 && (
                  <button
                    onClick={() => setWizardStep((s) => s - 1)}
                    className="px-4 py-3 rounded-xl bg-[#ebe5d8] font-bold cursor-pointer"
                  >
                    Back
                  </button>
                )}
                <button
                  onClick={() => {
                    if (wizardStep < 5) {
                      setWizardStep((s) => s + 1);
                    } else {
                      updateState((prev) =>
                        prev.business ? { ...prev, business: { ...prev.business, shopfront: wizardDraft } } : prev
                      );
                      pushToast(`Updated ${wizardDraft.name}'s 3D shopfront on the High Street!`, 'green', '🎨');
                      onClose();
                    }
                  }}
                  className="flex-1 py-3 rounded-xl bg-[#22543d] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {wizardStep < 5 ? 'Next step' : <><Check className="w-4 h-4" /> Paint &amp; hang sign</>}
                </button>
              </div>
            </div>
          </>
        )}

        {/* === NEIGHBOUR DOOR === */}
        {modal.type === 'neighbour' && (() => {
          const nb = state.neighbours[modal.neighbourId];
          if (!nb) return null;
          const isBiscuitFavour = state.activeFavour && state.activeFavour.neighbourId === nb.id;
          return (
            <>
              <Header title={nb.name} subtitle={`${nb.address} · ${nb.role}`} color="#6d28d9" onClose={onClose} />
              <div className="p-5 space-y-4 text-sm">
                <div className="flex items-center justify-between bg-white rounded-2xl p-3.5 border border-[#d6cfc0]">
                  <span className="font-bold text-[#1a1f24]">Friendship</span>
                  <span className="text-[#c9332b] font-extrabold flex items-center gap-1">
                    <Heart className="w-4 h-4 fill-current" /> {nb.hearts} / 10
                  </span>
                </div>

                {nb.frosty && (
                  <div className="bg-[#fee2e2] text-[#991b1b] p-3 rounded-xl text-xs font-bold">
                    {nb.name} is a bit frosty after not seeing you for a while. Have a chat to make up!
                  </div>
                )}

                {isBiscuitFavour && (
                  <button
                    onClick={() => {
                      const fav = state.activeFavour!;
                      adjustMoney(fav.reward, `Favour for ${nb.name}`);
                      updateState((prev) => ({
                        ...prev,
                        activeFavour: null,
                        neighbours: {
                          ...prev.neighbours,
                          [nb.id]: { ...nb, hearts: Math.min(10, nb.hearts + 2), frosty: false, favoursDone: nb.favoursDone + 1 },
                        },
                      }));
                      pushToast(`Fed Biscuit for ${nb.name}! +£${fav.reward} & +2 hearts!`, 'green', '🐱');
                      onClose();
                    }}
                    className="w-full py-3 rounded-xl bg-[#b45309] text-white font-extrabold cursor-pointer"
                  >
                    Complete favour: {state.activeFavour!.title} (+£{state.activeFavour!.reward})
                  </button>
                )}

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    const unlockedRec = nb.recipeUnlocked && nb.hearts + 1 >= 3 && !state.recipesUnlocked.includes(nb.recipeUnlocked);
                    updateState((prev) => ({
                      ...prev,
                      neighbours: {
                        ...prev.neighbours,
                        [nb.id]: { ...nb, hearts: Math.min(10, nb.hearts + 1), frosty: false, spokeToday: true },
                      },
                      recipesUnlocked: unlockedRec && nb.recipeUnlocked ? [...prev.recipesUnlocked, nb.recipeUnlocked] : prev.recipesUnlocked,
                    }));
                    pushToast(
                      unlockedRec
                        ? `Lovely brew with ${nb.name}! They taught you ${nb.recipeUnlocked}!`
                        : `Had a warm doorstep natter with ${nb.name} (+1 heart).`,
                      'green',
                      '☕'
                    );
                    onClose();
                  }}
                  className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
                >
                  Have a natter &amp; a cuppa (+1 Heart)
                </button>

                {state.business && state.business.marketing.leafletsLeft > 0 && (
                  <button
                    onClick={() => {
                      updateState((prev) =>
                        prev.business
                          ? {
                              ...prev,
                              business: {
                                ...prev.business,
                                awareness: Math.min(100, prev.business.awareness + 4),
                                marketing: {
                                  ...prev.business.marketing,
                                  leafletsLeft: Math.max(0, prev.business.marketing.leafletsLeft - 1),
                                },
                              },
                            }
                          : prev
                      );
                      pushToast(`Popped a ${state.business?.shopfront.name || 'shop'} leaflet through ${nb.name}'s door!`, 'green', '📬');
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#ebe5d8] text-[#1f2937] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-4 h-4" /> Post shop leaflet ({state.business.marketing.leafletsLeft} left)
                  </button>
                )}
              </div>
            </>
          );
        })()}

        {/* === MUM & DAD'S HOUSE (PENDLEBRIDGE) === */}
        {modal.type === 'mums_house' && (
          <>
            <Header title="Mum &amp; Dad's House" subtitle="Pendlebridge · X7 Coach Visit" color="#b45309" onClose={onClose} />
            <div className="p-5 space-y-4 text-sm">
              <p className="text-[#4b5563] leading-relaxed">
                Mum ladles gravy onto a towering Sunday roast while Dad asks if you&apos;ve checked the tyre pressure and Liam steals the last roast potato.
              </p>
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    hunger: 100,
                    energy: 100,
                    scene: 'outdoors',
                    playerPos: { x: -24.5, z: 14, heading: 0 },
                    fridgeStock: {
                      ...prev.fridgeStock,
                      "Mum's leftovers": (prev.fridgeStock["Mum's leftovers"] || 0) + 2,
                    },
                  }));
                  pushToast("Full to the brim! Mum sent leftovers home on the X7.", 'green', '❤️');
                  onClose();
                }}
                className="w-full py-3.5 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
              >
                Enjoy Sunday Dinner &amp; Catch X7 Home
              </button>
            </div>
          </>
        )}

        {/* === VICTORIA PARK (MARKET / DUCKS / XMAS) === */}
        {modal.type === 'victoria_park' && (
          <>
            <Header title="Victoria Park" subtitle={`${state.season} in Kindlewick`} color="#16a34a" onClose={onClose} />
            <div className="p-5 space-y-3 text-sm">
              <p className="text-[#4b5563]">
                {state.season === 'Winter'
                  ? 'The giant Christmas tree glows beside the duck pond, mulled wine warms the market stalls, and brass carols echo across the snow!'
                  : state.season === 'Summer'
                  ? 'The ice cream van jingles by the duck pond and families are picnicking on the grass.'
                  : 'Ducks paddle across the pond beside the historic Kindlewick War Memorial.'}
              </p>
              <button
                onClick={() => {
                  updateState(feedDucks);
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold cursor-pointer"
              >
                Sit by the pond and feed the ducks
              </button>
              {state.business?.hasMarketOutlet && (
                <button
                  onClick={() => onOpenModal({ type: 'business_till' })}
                  className="w-full py-3 rounded-xl bg-[#b45309] text-white font-extrabold cursor-pointer"
                >
                  Open your Saturday Market Pitch till
                </button>
              )}
            </div>
          </>
        )}

        {/* === PROPERTY TO LET / FOR SALE SIGNBOARD === */}
        {modal.type === 'property_board' && (() => {
          const b = TOWN_BUILDINGS.find((x) => x.id === modal.buildingId)!;
          return (
            <>
              <Header title={b.name} subtitle={b.address} color={b.category === 'for_sale' ? '#c81e1e' : '#1d4ed8'} onClose={onClose} />
              <div className="p-5 space-y-4 text-sm">
                <p className="text-[#4b5563]">{b.description}</p>
                <div className="grid grid-cols-2 gap-2">
                  {b.propertyRent && (
                    <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]">
                      <p className="text-[10px] font-bold uppercase text-[#64748b]">To Let</p>
                      <p className="font-extrabold text-[#1a1f24]">{formatGBP(b.propertyRent)} / wk</p>
                    </div>
                  )}
                  {b.propertySalePrice && (
                    <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]">
                      <p className="text-[10px] font-bold uppercase text-[#64748b]">For Sale</p>
                      <p className="font-extrabold text-[#22543d]">{formatGBP(b.propertySalePrice)}</p>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onOpenPhoneApp('hopkins');
                  }}
                  className="w-full py-3 rounded-xl bg-[#1e3a5f] text-white font-extrabold cursor-pointer"
                >
                  View in Hopkins Lettings &amp; Sales app
                </button>
              </div>
            </>
          );
        })()}

        {/* === FIRST-TIME BEHIND THE WHEEL STEERING PICKER === */}
        {modal.type === 'steering_picker' && (
          <>
            <Header title="Behind the wheel" subtitle="Pick how you'd like to steer" color="#1e3a5f" onClose={onClose} />
            <div className="p-5 space-y-3 text-sm">
              {(
                [
                  { id: 'stick' as SteeringStyle, title: 'Stick', desc: 'Thumb slider on screen — great for quick steering.' },
                  { id: 'wheel' as SteeringStyle, title: 'Wheel', desc: 'Turn a miniature steering wheel left and right.' },
                  { id: 'buttons' as SteeringStyle, title: 'Buttons', desc: 'Crisp < and > tap buttons alongside Brake & Gas.' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => {
                    updateState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, steeringStyle: opt.id, steeringPicked: true },
                    }));
                    pushToast(`Steering set to ${opt.title}. Change anytime in Settings.`, 'green', '🚗');
                    onClose();
                  }}
                  className="w-full p-3.5 rounded-2xl bg-white border border-[#d6cfc0] hover:border-[#22543d] text-left cursor-pointer"
                >
                  <p className="font-extrabold text-[#1a1f24]">{opt.title}</p>
                  <p className="text-xs text-[#64748b]">{opt.desc}</p>
                </button>
              ))}
            </div>
          </>
        )}

        {/* === KINDLEWICK PUBLIC MULTI-STOREY CAR GARAGE === */}
        {modal.type === 'public_garage' && (() => {
          const passActive = state.publicGarage.hasMonthlyPass && state.publicGarage.passUntilDay >= state.day;
          const deliveredVehicles = state.ownedVehicles.filter((v) => v.delivered);
          const garageBuilding = TOWN_BUILDINGS.find((b) => b.id === 'public_garage');
          const exitX = garageBuilding ? garageBuilding.doorX + 2 : -39;
          const exitZ = garageBuilding ? garageBuilding.doorZ : 22;

          return (
            <>
              <Header
                title="Kindlewick Public Car Garage"
                subtitle="3-Storey Covered Parking · CCTV & Valet Bay"
                color="#1d4ed8"
                onClose={onClose}
              />
              <div className="p-5 space-y-4 overflow-y-auto phone-scroll text-sm">
                <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-2xl p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#1e3a5f]">
                      {passActive
                        ? `Monthly Garage Pass Active (Until Day ${state.publicGarage.passUntilDay})`
                        : 'Pay-As-You-Park · £3.00 / entry'}
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      Protected covered bays prevent street wear. Your home also has its own free private bay!
                    </p>
                  </div>
                  {!passActive && (
                    <button
                      onClick={() =>
                        setGarageCheckout({
                          kind: 'monthly_pass',
                          title: '30-Day Unlimited Garage Pass',
                          subtitle: 'Free entry & overnight covered bays for 30 days',
                          amount: 28,
                        })
                      }
                      className="shrink-0 px-3 py-2 rounded-xl bg-[#1d4ed8] text-white font-extrabold text-xs cursor-pointer"
                    >
                      Pass £28
                    </button>
                  )}
                </div>

                {deliveredVehicles.length === 0 ? (
                  <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] text-center space-y-2">
                    <Car className="w-7 h-7 text-[#64748b] mx-auto" />
                    <p className="font-bold text-[#1a1f24]">No vehicles owned yet</p>
                    <p className="text-xs text-[#64748b]">
                      Visit Tully&apos;s Motors on Mill Road to buy a car, van, or moped — then park it safely here or in your home parking bay!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#525b66]">
                      Your Vehicles ({deliveredVehicles.length})
                    </p>
                    {deliveredVehicles.map((v) => {
                      const isInside = v.parkedAt === 'public_garage';
                      return (
                        <div key={v.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-extrabold text-[#1a1f24]">{v.name}</p>
                              <p className="text-[11px] text-[#64748b]">
                                {isInside
                                  ? 'Parked in Level 1 Covered Bay'
                                  : v.parkedAt === 'home_bay'
                                  ? 'Parked in Private Home Bay'
                                  : 'Parked on Kindlewick Streets'}{' '}
                                · HP {Math.round(v.hp)}% · Service {Math.round(v.serviceHealth ?? 100)}%
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                                isInside ? 'bg-[#dbeafe] text-[#1d4ed8]' : 'bg-[#f1f5f9] text-[#475569]'
                              }`}
                            >
                              {isInside ? 'IN GARAGE' : 'OUTSIDE'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {isInside ? (
                              <button
                                onClick={() => {
                                  soundEngine.playClick();
                                  updateState((prev) => ({
                                    ...prev,
                                    ownedVehicles: prev.ownedVehicles.map((ov) =>
                                      ov.id === v.id
                                        ? { ...ov, parkedAt: 'curb' as const, x: exitX, z: exitZ, heading: Math.PI / 2 }
                                        : ov
                                    ),
                                    publicGarage: {
                                      ...prev.publicGarage,
                                      parkedVehicleIds: prev.publicGarage.parkedVehicleIds.filter((id) => id !== v.id),
                                    },
                                  }));
                                  pushToast(`Brought ${v.name} out to the garage exit ramp!`, 'green', '🚗');
                                  onClose();
                                }}
                                className="py-2 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer"
                              >
                                Retrieve Outside
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (passActive || state.sandbox.freeShopping) {
                                    soundEngine.playClick();
                                    updateState((prev) => ({
                                      ...prev,
                                      vehicleMode: prev.activeVehicleId === v.id ? 'foot' : prev.vehicleMode,
                                      activeVehicleId: prev.activeVehicleId === v.id ? null : prev.activeVehicleId,
                                      ownedVehicles: prev.ownedVehicles.map((ov) =>
                                        ov.id === v.id ? { ...ov, parkedAt: 'public_garage', x: -48, z: 20 } : ov
                                      ),
                                      publicGarage: {
                                        ...prev.publicGarage,
                                        parkedVehicleIds: Array.from(new Set([...prev.publicGarage.parkedVehicleIds, v.id])),
                                      },
                                    }));
                                    pushToast(`Parked ${v.name} safely in Covered Bay (Pass covered)!`, 'green', '🅿️');
                                  } else {
                                    setGarageCheckout({
                                      kind: 'daily_park',
                                      title: `Park ${v.name} (Daily Bay)`,
                                      subtitle: 'Covered multi-storey parking ticket',
                                      amount: 3,
                                      vehicleId: v.id,
                                    });
                                  }
                                }}
                                className="py-2 rounded-xl bg-[#1d4ed8] text-white font-extrabold text-xs cursor-pointer"
                              >
                                {passActive ? 'Park Free (Pass)' : 'Park in Bay (£3)'}
                              </button>
                            )}

                            <button
                              onClick={() =>
                                setGarageCheckout({
                                  kind: 'valet',
                                  title: `Valet Wash & Wax (${v.name})`,
                                  subtitle: '+10 Body HP & +8 Happiness showroom shine',
                                  amount: 8,
                                  vehicleId: v.id,
                                })
                              }
                              className="py-2 rounded-xl bg-[#f3efe6] border border-[#d6cfc0] text-[#1a1f24] font-extrabold text-xs cursor-pointer"
                            >
                              Valet Wash · £8
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  onClick={() => {
                    onClose();
                    onOpenPhoneApp('my_car');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#ebe5d8] text-[#1a1f24] font-bold text-xs cursor-pointer"
                >
                  Open My Car App (Tax, PUC &amp; Home Bay)
                </button>
              </div>
            </>
          );
        })()}

        {/* === STREET NPC CONVERSATION MODAL === */}
        {modal.type === 'street_npc' && (() => {
          const npc = STREET_NPC_ROSTER.find((n) => n.id === modal.npcId) || STREET_NPC_ROSTER[0];
          const hearts = state.streetNpcHearts?.[npc.id] ?? 1;
          const replyText =
            npcDialogue && npcDialogue.npcId === npc.id
              ? npcDialogue.text
              : `“Morning, ${state.character.name}! Lovely to bump into you around Kindlewick.”`;
          const alreadyInNatter = state.natterThreads.some((t) => t.id === `street_${npc.id}`);

          return (
            <>
              <Header
                title={npc.name}
                subtitle={`${npc.occupation} · Age ${npc.age} · ${npc.mood}`}
                color={npc.coatColor}
                onClose={onClose}
              />
              <div className="p-5 space-y-3.5 overflow-y-auto phone-scroll text-sm">
                <div className="flex items-center gap-3 bg-white rounded-2xl p-3.5 border border-[#d6cfc0]">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow-sm"
                    style={{ backgroundColor: npc.coatColor }}
                  >
                    {npc.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#1a1f24] truncate">{npc.name}</span>
                      <span className="text-[11px] font-extrabold text-[#c9332b] flex items-center gap-0.5">
                        <Heart className="w-3.5 h-3.5 fill-current" /> {hearts}/10
                      </span>
                    </div>
                    <p className="text-xs text-[#64748b] mt-0.5 leading-snug">{npc.bio}</p>
                  </div>
                </div>

                <div className="bg-[#f3efe6] rounded-2xl p-3.5 border border-[#d6cfc0] text-xs font-medium text-[#1f2937] leading-relaxed">
                  {replyText}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setNpcDialogue({
                        npcId: npc.id,
                        text: `“Always good to stop for a proper natter! Being a ${npc.occupation.toLowerCase()} keeps me busy, but Kindlewick folks make it worthwhile.”`,
                      });
                      updateState((prev) => ({
                        ...prev,
                        happiness: Math.min(100, prev.happiness + 6),
                        stress: Math.max(0, prev.stress - 5),
                        streetNpcHearts: {
                          ...(prev.streetNpcHearts || {}),
                          [npc.id]: Math.min(10, (prev.streetNpcHearts?.[npc.id] ?? 1) + 1),
                        },
                      }));
                    }}
                    className="py-2.5 px-3 rounded-xl bg-[#22543d] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Have a Chat
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setNpcDialogue({ npcId: npc.id, text: `“Between you and me… ${npc.gossip}”` });
                      updateState((prev) => ({
                        ...prev,
                        happiness: Math.min(100, prev.happiness + 4),
                      }));
                    }}
                    className="py-2.5 px-3 rounded-xl bg-white border border-[#d6cfc0] text-[#1a1f24] font-extrabold text-xs cursor-pointer"
                  >
                    Local Gossip
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setNpcDialogue({ npcId: npc.id, text: `“Quick Kindlewick tip: ${npc.tip}”` });
                    }}
                    className="py-2.5 px-3 rounded-xl bg-white border border-[#d6cfc0] text-[#1a1f24] font-extrabold text-xs cursor-pointer"
                  >
                    Ask Town Tip
                  </button>

                  <button
                    onClick={() => {
                      if (!adjustMoney(-3, `Coffee with ${npc.name}`)) return;
                      soundEngine.playCashRegister();
                      setNpcDialogue({
                        npcId: npc.id,
                        text: `“Oh cheers, ${state.character.name}! A flat white on a day like this hits the spot. You’re a proper star!”`,
                      });
                      updateState((prev) => ({
                        ...prev,
                        happiness: Math.min(100, prev.happiness + 10),
                        stress: Math.max(0, prev.stress - 8),
                        streetNpcHearts: {
                          ...(prev.streetNpcHearts || {}),
                          [npc.id]: Math.min(10, (prev.streetNpcHearts?.[npc.id] ?? 1) + 2),
                        },
                      }));
                      pushToast(`Bought ${npc.name} a coffee! (+2 Hearts, +10 Happiness)`, 'green', '☕');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-[#b45309] text-white font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" /> Buy Coffee (£3)
                  </button>
                </div>

                <button
                  disabled={alreadyInNatter}
                  onClick={() => {
                    soundEngine.playClick();
                    updateState((prev) => ({
                      ...prev,
                      natterThreads: [
                        ...prev.natterThreads,
                        {
                          id: `street_${npc.id}`,
                          name: npc.name,
                          avatarBg: npc.coatColor,
                          unread: 1,
                          messages: [
                            {
                              id: `msg_${Date.now()}`,
                              sender: npc.name,
                              text: `Hey ${prev.character.name}! Great meeting you on the street — ${npc.tip}`,
                              time: `${String(prev.hour).padStart(2, '0')}:${String(prev.minute).padStart(2, '0')}`,
                            },
                          ],
                        },
                      ],
                    }));
                    pushToast(`Added ${npc.name} to your Natter phone contacts!`, 'green', '💬');
                  }}
                  className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 ${
                    alreadyInNatter
                      ? 'bg-[#dcfce7] text-[#166534] cursor-default'
                      : 'bg-[#1e3a5f] text-white cursor-pointer'
                  }`}
                >
                  <User className="w-3.5 h-3.5" /> {alreadyInNatter ? 'Connected on Natter ✓' : 'Add to Natter Contacts'}
                </button>
              </div>
            </>
          );
        })()}

        {/* === PUBLIC TRANSPORT: KINDLEWICK BUS & COASTWAY RAIL TICKET OFFICE === */}
        {modal.type === 'public_transport' && (() => {
          const modalKey = `${modal.initialMode}_${modal.fromStopId || 'default'}`;
          const activeTab =
            transportTabOverride && transportTabOverride.key === modalKey
              ? transportTabOverride.mode
              : modal.initialMode;
          const hasDayPass = (state.transitDayPassDay ?? 0) >= state.day;
          const fromBuilding = TOWN_BUILDINGS.find((b) => b.id === modal.fromStopId);
          const fromName = fromBuilding?.name || (activeTab === 'train' ? 'Kindlewick Station' : 'Kindlewick Bus Stop');

          return (
            <>
              <Header
                title={activeTab === 'train' ? 'Kindlewick Station · Coastway Rail' : 'Kindlewick Bus & Rail Tickets'}
                subtitle={`Boarding from ${fromName}`}
                color={activeTab === 'train' ? '#0f4c81' : '#b91c1c'}
                onClose={onClose}
              />
              <div className="p-4 space-y-3 overflow-y-auto phone-scroll text-sm">
                {/* Mode Switch */}
                <div className="grid grid-cols-2 gap-1.5 bg-[#ebe5d8] p-1 rounded-xl">
                  <button
                    onClick={() => setTransportTabOverride({ key: modalKey, mode: 'bus' })}
                    className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeTab === 'bus' ? 'bg-[#b91c1c] text-white shadow' : 'text-[#4b5563]'
                    }`}
                  >
                    <Bus className="w-3.5 h-3.5" /> Kindlewick Buses
                  </button>
                  <button
                    onClick={() => setTransportTabOverride({ key: modalKey, mode: 'train' })}
                    className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeTab === 'train' ? 'bg-[#0f4c81] text-white shadow' : 'text-[#4b5563]'
                    }`}
                  >
                    <Train className="w-3.5 h-3.5" /> Coastway Trains
                  </button>
                </div>

                {activeTab === 'bus' && (
                  <div className="space-y-2.5">
                    {/* Unlimited Bus Day Pass */}
                    <div className="bg-[#fef2f2] border border-[#fecaca] rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-[#991b1b] flex items-center gap-1">
                          <Ticket className="w-3.5 h-3.5" /> {hasDayPass ? 'Kindlewick Day Pass ACTIVE' : 'Unlimited Bus Day Pass'}
                        </p>
                        <p className="text-[11px] text-[#7f1d1d]">
                          {hasDayPass ? 'Ride any town bus FREE all day today!' : 'Hop on and off Routes 3, 7 & 12 all day for £5.00.'}
                        </p>
                      </div>
                      {!hasDayPass && (
                        <button
                          onClick={() => {
                            if (!adjustMoney(-5, 'Kindlewick Buses Unlimited Day Pass')) return;
                            soundEngine.playCashRegister();
                            updateState((prev) => ({ ...prev, transitDayPassDay: prev.day }));
                            pushToast('Bought Kindlewick Unlimited Bus Day Pass!', 'green', '🎟️');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#b91c1c] text-white font-extrabold text-xs shrink-0 cursor-pointer"
                        >
                          Buy £5
                        </button>
                      )}
                    </div>

                    {/* X7 Coach to Mum's */}
                    {onBoardX7ToMums && (
                      <button
                        onClick={() => {
                          onClose();
                          onBoardX7ToMums();
                        }}
                        className="w-full p-3 rounded-xl bg-[#fffbeb] border border-[#f59e0b]/40 flex items-center justify-between text-left cursor-pointer"
                      >
                        <div>
                          <p className="font-extrabold text-[#92400e] text-xs">X7 Regional Coach → Mum &amp; Dad&apos;s (Pendlebridge)</p>
                          <p className="text-[11px] text-[#78350f]">Direct coach for Sunday dinner &amp; family visits</p>
                        </div>
                        <span className="font-extrabold text-xs text-[#92400e]">£5.60</span>
                      </button>
                    )}

                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525b66]">Town Bus Stops</p>
                    <div className="space-y-1.5">
                      {BUS_STOP_DESTINATIONS.map((stop) => {
                        const destB = TOWN_BUILDINGS.find((b) => b.id === stop.id);
                        const fare = hasDayPass ? 0 : stop.fare;
                        return (
                          <button
                            key={stop.id}
                            onClick={() => {
                              if (fare > 0 && !adjustMoney(-fare, `Kindlewick Bus (${stop.route}) to ${stop.name}`)) return;
                              soundEngine.playClick();
                              updateState((prev) => ({
                                ...prev,
                                scene: 'outdoors',
                                vehicleMode: 'foot',
                                activePublicRide: {
                                  mode: 'bus',
                                  routeName: stop.route,
                                  fromName,
                                  toId: stop.id,
                                  toName: stop.name,
                                  destX: destB ? destB.doorX : 0,
                                  destZ: destB ? destB.doorZ : 0,
                                  farePaid: fare,
                                  ticketType: hasDayPass ? 'Day Pass' : 'Single',
                                  etaMins: stop.etaMins,
                                  totalEtaMins: stop.etaMins,
                                  progress: 0,
                                },
                              }));
                              pushToast(`Boarded ${stop.route} to ${stop.name}!`, 'green', '🚌');
                              onClose();
                            }}
                            className="w-full p-3 rounded-xl bg-white hover:bg-[#f7f4eb] border border-[#d6cfc0] flex items-center justify-between text-left cursor-pointer"
                          >
                            <div>
                              <p className="font-extrabold text-[#1a1f24] text-xs">{stop.name}</p>
                              <p className="text-[11px] text-[#64748b]">{stop.route} · ~{stop.etaMins} min ride</p>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${fare === 0 ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f3efe6] text-[#1a1f24]'}`}>
                              {fare === 0 ? 'FREE' : formatGBP(fare)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeTab === 'train' && (
                  <div className="space-y-2.5">
                    {onEnterCrewRoom && (
                      <button
                        onClick={() => {
                          onClose();
                          onEnterCrewRoom();
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-[#1e3a5f] text-white font-extrabold text-xs flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-2"><Train className="w-4 h-4 text-[#fde047]" /> Staff Entrance: Drive Coastway Trains (Sandra)</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}

                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525b66]">Passenger Rail Tickets (Platform 1 &amp; 2)</p>
                    <div className="space-y-2">
                      {TRAIN_PASSENGER_SERVICES.map((svc) => (
                        <div key={svc.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-extrabold text-[#1a1f24] text-sm">{svc.name}</p>
                              <p className="text-[11px] text-[#0f4c81] font-bold">{svc.distLabel}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded-lg bg-[#e0f2fe] text-[#0369a1] text-[10px] font-extrabold">
                              +{svc.happiness} Happiness
                            </span>
                          </div>
                          <p className="text-xs text-[#64748b]">{svc.desc}</p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={() => {
                                if (!adjustMoney(-svc.singleFare, `Coastway Rail Single to ${svc.name}`)) return;
                                soundEngine.playTrainHorn();
                                updateState((prev) => ({
                                  ...prev,
                                  scene: 'outdoors',
                                  vehicleMode: 'foot',
                                  happiness: Math.min(100, prev.happiness + svc.happiness),
                                  energy: Math.max(5, Math.min(100, prev.energy + svc.energy)),
                                  stress: Math.max(0, prev.stress - 12),
                                  activePublicRide: {
                                    mode: 'train',
                                    routeName: 'Coastway Express',
                                    fromName: 'Kindlewick Station',
                                    toId: svc.id,
                                    toName: `${svc.name} (Day Trip)`,
                                    destX: 34,
                                    destZ: -32,
                                    farePaid: svc.singleFare,
                                    ticketType: 'Single',
                                    etaMins: 5,
                                    totalEtaMins: 5,
                                    progress: 0,
                                  },
                                }));
                                pushToast(`Boarded Coastway Express to ${svc.name}!`, 'green', '🚆');
                                onClose();
                              }}
                              className="py-2 rounded-xl bg-[#0f4c81] text-white font-extrabold text-xs cursor-pointer"
                            >
                              Single · {formatGBP(svc.singleFare)}
                            </button>
                            <button
                              onClick={() => {
                                if (!adjustMoney(-svc.returnFare, `Coastway Rail Day Return to ${svc.name}`)) return;
                                soundEngine.playTrainHorn();
                                updateState((prev) => ({
                                  ...prev,
                                  scene: 'outdoors',
                                  vehicleMode: 'foot',
                                  happiness: Math.min(100, prev.happiness + Math.round(svc.happiness * 1.3)),
                                  energy: Math.max(5, Math.min(100, prev.energy + svc.energy)),
                                  stress: Math.max(0, prev.stress - 18),
                                  activePublicRide: {
                                    mode: 'train',
                                    routeName: 'Coastway Day Return',
                                    fromName: 'Kindlewick Station',
                                    toId: svc.id,
                                    toName: `${svc.name} & Back`,
                                    destX: 34,
                                    destZ: -32,
                                    farePaid: svc.returnFare,
                                    ticketType: 'Return',
                                    etaMins: 6,
                                    totalEtaMins: 6,
                                    progress: 0,
                                  },
                                }));
                                pushToast(`All aboard! Enjoy your Coastway Day Return to ${svc.name}!`, 'green', '🚆');
                                onClose();
                              }}
                              className="py-2 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer"
                            >
                              Return · {formatGBP(svc.returnFare)}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          );
        })()}

        {/* === ROAD TRAFFIC ACCIDENT RESOLUTION MODAL === */}
        {modal.type === 'car_accident' && state.activeAccident && (() => {
          const acc = state.activeAccident;
          return (
            <>
              <Header
                title="Road Traffic Collision!"
                subtitle={`${acc.locationLabel} · ${acc.severity.toUpperCase()} impact`}
                color="#b91c1c"
                onClose={() => {
                  updateState((prev) => ({ ...prev, activeAccident: null }));
                  onClose();
                }}
              />
              <div className="p-5 space-y-3.5 text-sm">
                <div className="bg-[#fef2f2] border border-[#fecaca] rounded-2xl p-3.5 flex items-start gap-2.5">
                  <AlertOctagon className="w-6 h-6 text-[#b91c1c] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold text-[#991b1b]">
                      Collided with {acc.otherDriverName}&apos;s {acc.otherCarName}!
                    </p>
                    <p className="text-xs text-[#7f1d1d] mt-0.5">
                      Vehicle damage: <strong>-{acc.damageHp} HP</strong> · Est. repair: <strong>{formatGBP(acc.repairEstimate)}</strong>
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (!state.insurance.car) {
                        pushToast('You have no Car Insurance! Settle privately or buy cover in Kettle Bank.', 'red', '🛡️');
                        return;
                      }
                      soundEngine.playClick();
                      updateState((prev) => ({
                        ...prev,
                        activeAccident: null,
                        stress: Math.max(0, prev.stress - 6),
                        ownedVehicles: prev.ownedVehicles.map((ov) =>
                          ov.id === prev.activeVehicleId ? { ...ov, hp: Math.min(ov.maxHp || 100, ov.hp + 25) } : ov
                        ),
                      }));
                      pushToast('Kettle Car Insurance covered the claim (£0 excess, +25 HP roadside patch)!', 'green', '🛡️');
                      onClose();
                    }}
                    className={`w-full py-2.5 px-3.5 rounded-xl font-extrabold text-xs flex justify-between items-center cursor-pointer ${
                      state.insurance.car ? 'bg-[#22543d] text-white' : 'bg-[#e5e7eb] text-[#6b7280]'
                    }`}
                  >
                    <span>Claim Car Insurance ({state.insurance.car ? 'Active · £0 excess' : 'Not Insured'})</span>
                    <span>+25 HP</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!adjustMoney(-acc.settlementCash, `Road collision settlement (${acc.otherDriverName})`)) return;
                      soundEngine.playCashRegister();
                      updateState((prev) => ({ ...prev, activeAccident: null }));
                      pushToast(`Settled privately with ${acc.otherDriverName} for ${formatGBP(acc.settlementCash)}. No credit penalty.`, 'green', '🤝');
                      onClose();
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-white border border-[#d6cfc0] font-extrabold text-xs text-[#1a1f24] flex justify-between items-center cursor-pointer"
                  >
                    <span>Settle Privately with {acc.otherDriverName}</span>
                    <span className="text-[#b91c1c]">{formatGBP(acc.settlementCash)}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!adjustMoney(-18, 'Kindlewick Clinic Post-Collision Check-Up')) return;
                      soundEngine.playClick();
                      updateState((prev) => ({
                        ...prev,
                        activeAccident: null,
                        energy: Math.min(100, prev.energy + 20),
                        stress: Math.max(0, prev.stress - 18),
                      }));
                      pushToast('Cleared at Kindlewick Clinic! (+20 Energy, -18 Stress)', 'green', '🏥');
                      onClose();
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-[#eff6ff] border border-[#bfdbfe] font-extrabold text-xs text-[#1e40af] flex justify-between items-center cursor-pointer"
                  >
                    <span>Kindlewick Clinic Check-Up &amp; Calm Down</span>
                    <span>£18.00</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!adjustMoney(-25, 'Recovery Tow to Public Car Garage')) return;
                      soundEngine.playClick();
                      updateState((prev) => ({
                        ...prev,
                        activeAccident: null,
                        vehicleMode: 'foot',
                        playerPos: { x: -41, z: 22, heading: 0 },
                        ownedVehicles: prev.ownedVehicles.map((ov) =>
                          ov.id === prev.activeVehicleId
                            ? { ...ov, hp: Math.max(ov.hp, 75), parkedAt: 'public_garage', x: -48, z: 20 }
                            : ov
                        ),
                        activeVehicleId: null,
                      }));
                      pushToast('Towed & patched to 75% HP at Kindlewick Public Car Garage!', 'green', '🚛');
                      onClose();
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-[#1e3a5f] text-white font-extrabold text-xs flex justify-between items-center cursor-pointer"
                  >
                    <span>Call Recovery Tow to Public Garage (Repairs to 75% HP)</span>
                    <span>£25.00</span>
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* === UNPREDICTABLE LIFE EVENT MODAL (Hardships & Windfalls) === */}
        {modal.type === 'life_event' && state.activeLifeEvent && (() => {
          const evt = state.activeLifeEvent;
          const badgeColor =
            evt.category === 'windfall'
              ? '#166534'
              : evt.category === 'hardship'
              ? '#b91c1c'
              : evt.category === 'health'
              ? '#b45309'
              : '#1e3a5f';
          return (
            <>
              <Header
                title={`${evt.icon} ${evt.title}`}
                subtitle={`Unpredictable Life Event · ${evt.category.toUpperCase()}`}
                color={badgeColor}
                onClose={() => {
                  updateState((prev) => ({ ...prev, activeLifeEvent: null }));
                  onClose();
                }}
              />
              <div className="p-5 space-y-4 text-sm">
                <p className="text-[#374151] leading-relaxed bg-white p-3.5 rounded-2xl border border-[#d6cfc0]">
                  {evt.description}
                </p>
                <div className="space-y-2">
                  {evt.options.map((opt, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        const cashDelta = opt.cashDelta || 0;
                        if (cashDelta < 0 && !adjustMoney(cashDelta, evt.title)) return;
                        if (cashDelta > 0) adjustMoney(cashDelta, evt.title);
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          activeLifeEvent: null,
                          energy: Math.max(5, Math.min(100, prev.energy + (opt.energyDelta || 0))),
                          happiness: Math.max(0, Math.min(100, prev.happiness + (opt.happinessDelta || 0))),
                          stress: Math.max(0, Math.min(100, prev.stress + (opt.stressDelta || 0))),
                          creditScore: Math.max(300, Math.min(999, prev.creditScore + (opt.creditDelta || 0))),
                        }));
                        pushToast(opt.outcome, evt.category === 'hardship' && cashDelta === 0 ? 'charcoal' : 'green', evt.icon);
                        onClose();
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#f3efe6] border-2 border-[#d6cfc0] text-left font-extrabold text-xs text-[#1a1f24] flex items-center justify-between cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      <ChevronRight className="w-4 h-4 text-[#64748b] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          );
        })()}

        {/* === KINDLEWICK GRAND MALL (MULTI-SHOP INDOOR CENTRE) === */}
        {modal.type === 'grand_mall' && (() => {
          const ownedOutfits = state.ownedOutfits || [];
          const shopTabs: { id: typeof mallTab; label: string }[] = [
            { id: 'fashion', label: 'Fashion' },
            { id: 'tech', label: 'Tech' },
            { id: 'food_court', label: 'Food Court' },
            { id: 'jewellery', label: 'Jewellery' },
            { id: 'homeware', label: 'Homeware' },
          ];
          const filteredItems = MALL_SHOP_ITEMS.filter((i) => i.shop === mallTab);

          const buyOrEquipOutfit = (outfit: (typeof CLOTHING_CATALOG)[number]) => {
            const owned = ownedOutfits.includes(outfit.id);
            if (!owned && !state.sandbox.freeShopping) {
              if (!adjustMoney(-outfit.price, `Grand Mall Fashion · ${outfit.name}`)) return;
              soundEngine.playCashRegister();
            } else {
              soundEngine.playClick();
            }
            updateState((prev) => ({
              ...prev,
              ownedOutfits: Array.from(new Set([...(prev.ownedOutfits || []), outfit.id])),
              happiness: Math.min(100, prev.happiness + (owned ? 2 : outfit.happinessBoost)),
              character: shopLook(prev.character, outfit),
            }));
            pushToast(
              owned ? `Wearing ${outfit.name}!` : `Bought & equipped ${outfit.name}! (+${outfit.happinessBoost} Happiness)`,
              'green',
              '🧥'
            );
          };

          return (
            <>
              <Header
                title="Kindlewick Grand Mall"
                subtitle="Glass Atrium Shopping Centre · 5 Department Galleries"
                color="#0f766e"
                onClose={onClose}
              />
              <div className="p-4 space-y-3 overflow-y-auto phone-scroll text-sm">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {shopTabs.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setMallTab(t.id);
                      }}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                        mallTab === t.id ? 'bg-[#0f766e] text-white shadow' : 'bg-[#ebe5d8] text-[#334155]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {mallTab === 'fashion' ? (
                  <div className="space-y-2">
                    {CLOTHING_CATALOG.map((outfit) => {
                      const owned = ownedOutfits.includes(outfit.id);
                      return (
                        <div key={outfit.id} className="bg-white rounded-2xl p-3 border border-[#d6cfc0] flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl border border-black/15 flex flex-col overflow-hidden shrink-0 shadow-sm">
                              <div className="flex-1" style={{ backgroundColor: outfit.topColor }} />
                              <div className="h-3.5" style={{ backgroundColor: outfit.bottomColor }} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-extrabold text-[#1a1f24] text-xs truncate">{outfit.name}</p>
                              <p className="text-[10px] text-[#0f766e] font-bold">
                                {outfit.category} · {outfit.topStyle} {outfit.hatStyle !== 'None' ? `+ ${outfit.hatStyle}` : ''}
                              </p>
                              <p className="text-[11px] text-[#64748b] truncate">{outfit.tagline}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => buyOrEquipOutfit(outfit)}
                            className={`shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                              owned ? 'bg-[#22543d] text-white' : 'bg-[#0f766e] text-white'
                            }`}
                          >
                            {owned ? 'Wear' : state.sandbox.freeShopping ? 'FREE' : formatGBP(outfit.price)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredItems.map((item) => (
                      <div key={item.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#1a1f24] text-xs">{item.name}</p>
                          <p className="text-[11px] text-[#64748b] mt-0.5">{item.desc}</p>
                        </div>
                        <button
                          onClick={() => {
                            if (!state.sandbox.freeShopping && !adjustMoney(-item.price, `Grand Mall · ${item.name}`)) return;
                            soundEngine.playCashRegister();
                            updateState((prev) => {
                              let nextStorage = prev.furnitureStorage;
                              if (item.furnitureId) {
                                const fid = item.furnitureId;
                                const exists = nextStorage.find((x) => x.itemId === fid);
                                nextStorage = exists
                                  ? nextStorage.map((x) => (x.itemId === fid ? { ...x, qty: x.qty + 1 } : x))
                                  : [...nextStorage, { itemId: fid, qty: 1 }];
                              }
                              return {
                                ...prev,
                                furnitureStorage: nextStorage,
                                hunger: item.effect === 'hunger' ? Math.min(100, prev.hunger + item.effectVal) : prev.hunger,
                                energy: item.effect === 'energy' ? Math.min(100, prev.energy + item.effectVal) : prev.energy,
                                stress: item.effect === 'stress' ? Math.max(0, prev.stress - item.effectVal) : prev.stress,
                                happiness: Math.min(
                                  100,
                                  prev.happiness + (item.effect === 'happiness' ? item.effectVal : Math.round(item.effectVal * 0.4))
                                ),
                              };
                            });
                            pushToast(
                              item.furnitureId
                                ? `Bought ${item.name}! Sent straight to Home Decorating Storage.`
                                : `Enjoyed ${item.name} at Kindlewick Grand Mall!`,
                              'green',
                              '🛍️'
                            );
                          }}
                          className="shrink-0 px-3 py-2 rounded-xl bg-[#0f766e] text-white text-xs font-extrabold cursor-pointer"
                        >
                          {state.sandbox.freeShopping ? 'FREE' : formatGBP(item.price)}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()}

        {/* === KINDLEWICK GRAND CINEMA (ODEON-STYLE PICTURE HOUSE) === */}
        {modal.type === 'odeon_cinema' && (
          <>
            <Header
              title="Kindlewick Grand Cinema"
              subtitle="Art-Deco Multiplex · IMAX, Classics & Fresh Popcorn"
              color="#7f1d1d"
              onClose={onClose}
            />
            <div className="p-4 space-y-3 overflow-y-auto phone-scroll text-sm">
              <label className="flex items-center justify-between bg-[#fffbeb] border border-[#fde68a] rounded-2xl p-3 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-[#92400e]">🍿 Large Butter Popcorn &amp; Drink Combo (+£5.50)</p>
                  <p className="text-[11px] text-[#78350f]">Adds +28 Hunger and +8 extra Happiness during the film</p>
                </div>
                <input
                  type="checkbox"
                  checked={cinemaPopcorn}
                  onChange={(e) => setCinemaPopcorn(e.target.checked)}
                  className="w-4 h-4 accent-[#b45309]"
                />
              </label>

              <div className="space-y-2.5">
                {CINEMA_MOVIES.map((mv) => {
                  const totalCost = mv.ticketPrice + (cinemaPopcorn ? 5.5 : 0);
                  return (
                    <div key={mv.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-black text-white"
                              style={{ backgroundColor: mv.accent }}
                            >
                              {mv.rating}
                            </span>
                            <p className="font-extrabold text-[#1a1f24]">{mv.title}</p>
                          </div>
                          <p className="text-[11px] font-bold text-[#7f1d1d] mt-0.5">
                            {mv.screen} · {mv.genre} · {mv.durationHrs} hrs
                          </p>
                        </div>
                        <span className="text-xs font-extrabold text-[#166534] bg-[#dcfce7] px-2 py-0.5 rounded-lg">
                          +{mv.happinessBoost + (cinemaPopcorn ? 8 : 0)} Happy
                        </span>
                      </div>
                      <p className="text-xs text-[#525b66]">{mv.synopsis}</p>
                      <button
                        onClick={() => {
                          if (!state.sandbox.freeShopping && !adjustMoney(-totalCost, `Grand Cinema · ${mv.title}`)) return;
                          soundEngine.playCashRegister();
                          updateState((prev) => ({
                            ...prev,
                            hour: (prev.hour + mv.durationHrs) % 24,
                            happiness: Math.min(100, prev.happiness + mv.happinessBoost + (cinemaPopcorn ? 8 : 0)),
                            stress: Math.max(0, prev.stress - mv.stressRelief),
                            hunger: cinemaPopcorn ? Math.min(100, prev.hunger + 28) : prev.hunger,
                            nightsOutCount: prev.nightsOutCount + 1,
                          }));
                          pushToast(`Watched "${mv.title}" at Kindlewick Grand Cinema! Brilliant night out.`, 'green', '🎬');
                          onClose();
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#7f1d1d] hover:bg-[#991b1b] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" /> Buy Ticket {state.sandbox.freeShopping ? '(FREE)' : `(${formatGBP(totalCost)})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* === SAVILE & THREAD CLOTHES BOUTIQUE === */}
        {modal.type === 'clothes_boutique' && (() => {
          const ownedOutfits = state.ownedOutfits || [];
          return (
            <>
              <Header
                title="Savile & Thread Boutique"
                subtitle="Tailored British Menswear, Streetwear & Wardrobe Fitting"
                color="#1e293b"
                onClose={onClose}
              />
              <div className="p-4 space-y-3 overflow-y-auto phone-scroll text-sm">
                <button
                  onClick={() => {
                    onClose();
                    onOpenMirrorOrWardrobe('wardrobe');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#22543d] text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shirt className="w-4 h-4" /> Open 3D Full Fitting Mirror &amp; Customiser
                </button>

                <div className="space-y-2">
                  {CLOTHING_CATALOG.map((outfit) => {
                    const owned = ownedOutfits.includes(outfit.id);
                    const wearing =
                      state.character.topStyle === outfit.topStyle &&
                      state.character.topColor === outfit.topColor &&
                      state.character.bottomColor === outfit.bottomColor;
                    return (
                      <div key={outfit.id} className="bg-white rounded-2xl p-3 border border-[#d6cfc0] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl border border-black/15 flex flex-col overflow-hidden shrink-0 shadow-sm">
                            <div className="h-2.5" style={{ backgroundColor: outfit.hatStyle !== 'None' ? outfit.hatColor : outfit.topColor }} />
                            <div className="flex-1" style={{ backgroundColor: outfit.topColor }} />
                            <div className="h-3.5" style={{ backgroundColor: outfit.bottomColor }} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#1a1f24] text-xs">{outfit.name}</p>
                            <p className="text-[10px] font-bold text-[#475569]">
                              {outfit.category} · {outfit.topStyle} · {outfit.accessory !== 'None' ? outfit.accessory : 'Classic Fit'}
                            </p>
                            <p className="text-[11px] text-[#64748b] truncate">{outfit.tagline}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            if (!owned && !state.sandbox.freeShopping) {
                              if (!adjustMoney(-outfit.price, `Savile & Thread · ${outfit.name}`)) return;
                              soundEngine.playCashRegister();
                            } else {
                              soundEngine.playClick();
                            }
                            updateState((prev) => ({
                              ...prev,
                              ownedOutfits: Array.from(new Set([...(prev.ownedOutfits || []), outfit.id])),
                              happiness: Math.min(100, prev.happiness + (owned ? 2 : outfit.happinessBoost)),
                              character: shopLook(prev.character, outfit),
                            }));
                            pushToast(
                              owned ? `Changed into ${outfit.name}!` : `Purchased & wearing ${outfit.name}!`,
                              'green',
                              '👔'
                            );
                          }}
                          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                            wearing
                              ? 'bg-[#dcfce7] text-[#166534]'
                              : owned
                              ? 'bg-[#1e293b] text-white'
                              : 'bg-[#b45309] text-white'
                          }`}
                        >
                          {wearing ? 'Wearing ✓' : owned ? 'Equip' : state.sandbox.freeShopping ? 'FREE' : formatGBP(outfit.price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          );
        })()}

        {/* === KINDLEWICK STATION OVERBRIDGE LIFT (PLATFORMS 1, 2 & 3) === */}
        {modal.type === 'station_lift' && (
          <>
            <Header
              title="Kindlewick Station Overbridge Lift"
              subtitle={`Currently on Platform ${modal.currentPlatform} · Step-Free Glass Footbridge`}
              color="#0f4c81"
              onClose={onClose}
            />
            <div className="p-5 space-y-3 text-sm">
              <p className="text-xs text-[#4b5563]">
                Choose which platform to ride the lift to. Platform 1 connects straight back through the Station Ticket Hall archway to town!
              </p>
              {(
                [
                  { p: 1 as const, z: -47.0, model: TRAIN_MODELS[0], note: 'Direct exit through Ticket Hall archway to Station Road' },
                  { p: 2 as const, z: -53.8, model: TRAIN_MODELS[1], note: 'Central Island Platform · Express InterCity 225' },
                  { p: 3 as const, z: -63.8, model: TRAIN_MODELS[2], note: 'North Coastal Platform · Heritage Class 150 DMU' },
                ] as const
              ).map((item) => {
                const isHere = modal.currentPlatform === item.p;
                return (
                  <button
                    key={item.p}
                    onClick={() => {
                      soundEngine.playClick();
                      updateState((prev) => ({
                        ...prev,
                        scene: 'outdoors',
                        vehicleMode: 'foot',
                        stationPlatform: item.p,
                        playerPos: { x: 46.8, z: item.z, heading: -Math.PI / 2 },
                      }));
                      pushToast(`Lift arrived at Platform ${item.p} (${item.model.name})`, 'green', '🛗');
                      onClose();
                    }}
                    className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 cursor-pointer transition ${
                      isHere
                        ? 'bg-[#e0f2fe] border-[#0284c7]'
                        : 'bg-white border-[#d6cfc0] hover:border-[#0f4c81]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-[#0f4c81] text-white text-xs font-black">
                          Platform {item.p}
                        </span>
                        <span className="font-extrabold text-[#1a1f24] text-xs">{item.model.name}</span>
                      </div>
                      <p className="text-[11px] text-[#525b66] mt-1">{item.note}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#0f4c81] shrink-0 flex items-center gap-1">
                      <ArrowUpDown className="w-3.5 h-3.5" /> {isHere ? 'Here' : 'Go'}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* === PHYSICAL PLATFORM TRAIN BOARDING (PASSENGER TRAVEL OR CAB DRIVE!) === */}
        {modal.type === 'board_train' && (() => {
          const tm = TRAIN_MODELS.find((m) => m.id === modal.modelId) || TRAIN_MODELS[0];
          const isDriver = state.jobs.train_driver?.hired || state.settings.sandboxEnabled;
          return (
            <>
              <Header
                title={`Platform ${modal.platform} · ${tm.name}`}
                subtitle={`${tm.livery} · Doors Open for Boarding`}
                color={tm.stripeColor}
                onClose={onClose}
              />
              <div className="p-5 space-y-3.5 text-sm">
                <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#1a1f24]">{tm.routeLabel}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#dcfce7] text-[#166534] text-[10px] font-black">
                      DOORS OPEN · {tm.topSpeedMph} MPH
                    </span>
                  </div>
                  <p className="text-xs text-[#525b66]">{tm.desc}</p>
                </div>

                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525b66]">
                  Ride as a Passenger
                </p>
                <div className="space-y-2">
                  {TRAIN_PASSENGER_SERVICES.slice(0, 3).map((svc) => (
                    <button
                      key={svc.id}
                      onClick={() => {
                        if (!state.sandbox.freeShopping && !adjustMoney(-svc.singleFare, `${tm.name} Ticket · ${svc.name}`)) return;
                        soundEngine.playTrainHorn();
                        updateState((prev) => ({
                          ...prev,
                          scene: 'outdoors',
                          vehicleMode: 'foot',
                          selectedTrainModel: tm.id,
                          happiness: Math.min(100, prev.happiness + svc.happiness),
                          stress: Math.max(0, prev.stress - 14),
                          activePublicRide: {
                            mode: 'train',
                            routeName: tm.name,
                            fromName: `Kindlewick Platform ${modal.platform}`,
                            toId: svc.id,
                            toName: `${svc.name} (${svc.distLabel})`,
                            destX: 38,
                            destZ: modal.platform === 1 ? -47.0 : modal.platform === 2 ? -53.8 : -63.8,
                            farePaid: svc.singleFare,
                            ticketType: 'Single',
                            etaMins: 4,
                            totalEtaMins: 4,
                            progress: 0,
                          },
                        }));
                        pushToast(`Boarded ${tm.name} from Platform ${modal.platform} to ${svc.name}!`, 'green', '🚆');
                        onClose();
                      }}
                      className="w-full p-3 rounded-xl bg-white hover:bg-[#f7f4eb] border border-[#d6cfc0] flex items-center justify-between text-left cursor-pointer"
                    >
                      <div>
                        <p className="font-extrabold text-[#1a1f24] text-xs">{svc.name}</p>
                        <p className="text-[11px] text-[#64748b]">{svc.distLabel} · +{svc.happiness} Happiness</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#0f4c81] text-white text-xs font-extrabold">
                        {state.sandbox.freeShopping ? 'FREE' : formatGBP(svc.singleFare)}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="pt-1 border-t border-[#dfd7c8]">
                  <button
                    onClick={() => {
                      if (!isDriver) {
                        pushToast('Visit Sandra in the Station Crew Room to qualify as a Coastway Train Driver!', 'charcoal', '🚆');
                        onClose();
                        onEnterCrewRoom?.();
                        return;
                      }
                      soundEngine.playTrainHorn();
                      updateState((prev) => ({ ...prev, selectedTrainModel: tm.id }));
                      onClose();
                      onEnterTrainCab();
                    }}
                    className="w-full py-3 rounded-xl bg-[#1e3a5f] hover:bg-[#162d4b] text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Train className="w-4 h-4 text-[#fde047]" />
                    {isDriver ? `Climb into ${tm.name} Driver's Cab` : 'Driver Cab (Qualify in Crew Room)'}
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* === NEW EXPANDED CITY VENUES (GYM, LIBRARY, CLINIC, TOWN HALL, BISTRO, BOOKS, TECH) === */}
        {modal.type === 'city_venue' && (() => {
          const v = modal.venueId;
          const cfg: Record<
            typeof v,
            {
              title: string;
              sub: string;
              color: string;
              icon: React.ReactNode;
              actions: { label: string; desc: string; price: number; run: () => void }[];
            }
          > = {
            kettleby_gym: {
              title: 'Kindlewick Fitness & Gym',
              sub: 'Free Weights, Cardio Studio & Cedar Sauna',
              color: '#ea580c',
              icon: <Dumbbell className="w-4 h-4" />,
              actions: [
                {
                  label: 'Full Gym Workout',
                  desc: '+18 Fitness, +12 Happiness, -15 Stress (-18 Energy)',
                  price: 6,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      fitness: Math.min(100, p.fitness + 18),
                      happiness: Math.min(100, p.happiness + 12),
                      stress: Math.max(0, p.stress - 15),
                      energy: Math.max(8, p.energy - 18),
                    }));
                    pushToast('Crushed a workout at Kindlewick Fitness! (+18 Fitness)', 'green', '💪');
                  },
                },
                {
                  label: 'Steam & Cedar Sauna',
                  desc: 'Deep recovery: +22 Health, -28 Stress, +15 Energy',
                  price: 10,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      health: Math.min(100, (p.health ?? 100) + 22),
                      stress: Math.max(0, p.stress - 28),
                      energy: Math.min(100, p.energy + 15),
                    }));
                    pushToast('Relaxed in the sauna — feeling brand new!', 'green', '🧖');
                  },
                },
              ],
            },
            kettleby_library: {
              title: 'Kindlewick Central Library',
              sub: 'Quiet Reading Room, Business Archives & Free Wi-Fi',
              color: '#1e40af',
              icon: <BookOpen className="w-4 h-4" />,
              actions: [
                {
                  label: 'Study Finance & Property Guides',
                  desc: '+15 Credit Score, -12 Stress (Free civic service)',
                  price: 0,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      creditScore: Math.min(999, p.creditScore + 15),
                      stress: Math.max(0, p.stress - 12),
                      happiness: Math.min(100, p.happiness + 8),
                    }));
                    pushToast('Studied local market archives (+15 Credit Score, -12 Stress)!', 'green', '📚');
                  },
                },
                {
                  label: 'Borrow Cosy Novel',
                  desc: '+14 Happiness & peaceful afternoon read',
                  price: 0,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      happiness: Math.min(100, p.happiness + 14),
                      stress: Math.max(0, p.stress - 16),
                    }));
                    pushToast('Lost yourself in a gripping novel at Kindlewick Library.', 'green', '📖');
                  },
                },
              ],
            },
            kettleby_clinic: {
              title: 'Kindlewick Medical Clinic',
              sub: 'NHS Walk-In Centre · Urgent Care & Wellness Check',
              color: '#0284c7',
              icon: <Stethoscope className="w-4 h-4" />,
              actions: [
                {
                  label: 'Full Health Treatment & Recovery',
                  desc: 'Restores Health to 100% & Energy +30',
                  price: 15,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      health: 100,
                      energy: Math.min(100, p.energy + 30),
                      stress: Math.max(0, p.stress - 15),
                    }));
                    pushToast('Dr Patel patched you right up! Health restored to 100%.', 'green', '🩺');
                  },
                },
                {
                  label: 'Vitamin Boost & Stress Consult',
                  desc: '+25 Energy, -30 Stress, +15 Health',
                  price: 8,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      health: Math.min(100, (p.health ?? 100) + 15),
                      energy: Math.min(100, p.energy + 25),
                      stress: Math.max(0, p.stress - 30),
                    }));
                    pushToast('Feeling refreshed after your wellness check!', 'green', '💊');
                  },
                },
              ],
            },
            kettleby_town_hall: {
              title: 'Kindlewick Borough Town Hall',
              sub: 'Civic Services, ID Desk & Council Chambers',
              color: '#475569',
              icon: <Landmark className="w-4 h-4" />,
              actions: [
                {
                  label: 'Open Civic ID Wallet & Verifications',
                  desc: 'Apply for Aadhaar, PAN, Driving Licence or Passport',
                  price: 0,
                  run: () => {
                    onClose();
                    onOpenPhoneApp('id_wallet');
                  },
                },
                {
                  label: 'Open Council & Challan Office',
                  desc: 'Check fines, permits & town statistics',
                  price: 0,
                  run: () => {
                    onClose();
                    onOpenPhoneApp('council');
                  },
                },
              ],
            },
            riverside_bistro: {
              title: 'The Riverside Bistro',
              sub: 'Candlelit Riverfront Dining · Kindlewick River Promenade',
              color: '#881337',
              icon: <Utensils className="w-4 h-4" />,
              actions: [
                {
                  label: '3-Course Tasting Dinner',
                  desc: 'Full 100% Hunger, +30 Happiness, -25 Stress',
                  price: 34,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      hunger: 100,
                      happiness: Math.min(100, p.happiness + 30),
                      stress: Math.max(0, p.stress - 25),
                      energy: Math.min(100, p.energy + 18),
                    }));
                    pushToast('Unforgettable candlelit supper overlooking Kindlewick River!', 'green', '🍷');
                  },
                },
                {
                  label: 'Artisan Espresso & Tiramisu',
                  desc: '+35 Energy, +30 Hunger, +14 Happiness',
                  price: 11,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      energy: Math.min(100, p.energy + 35),
                      hunger: Math.min(100, p.hunger + 30),
                      happiness: Math.min(100, p.happiness + 14),
                    }));
                    pushToast('Velvety espresso & tiramisu by the riverside!', 'green', '☕');
                  },
                },
              ],
            },
            west_vinyl_books: {
              title: 'West Ring Vinyl & Books',
              sub: 'Rare LP Records, Indie Comics & Turntable Listening Bar',
              color: '#7c3aed',
              icon: <Building2 className="w-4 h-4" />,
              actions: [
                {
                  label: 'Buy Classic British Vinyl LP',
                  desc: '+22 Happiness & -20 Stress',
                  price: 18,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      happiness: Math.min(100, p.happiness + 22),
                      stress: Math.max(0, p.stress - 20),
                    }));
                    pushToast('Scored a mint-condition vinyl LP on West Ring!', 'green', '🎵');
                  },
                },
                {
                  label: 'Listening Booth Session',
                  desc: 'Relax with headphones (+12 Happiness, -18 Stress)',
                  price: 4,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      happiness: Math.min(100, p.happiness + 12),
                      stress: Math.max(0, p.stress - 18),
                    }));
                    pushToast('Chilled out in the vinyl listening booth.', 'green', '🎧');
                  },
                },
              ],
            },
            east_tech_hub: {
              title: 'Kindlewick Tech & Mobile Hub',
              sub: 'Smart Gadgets, Phone Repairs & 5G SIM Recharge Desk',
              color: '#0369a1',
              icon: <Zap className="w-4 h-4" />,
              actions: [
                {
                  label: 'Open 5G Mobile Recharge & Plans',
                  desc: 'Top up mobile data & unlock all apps outdoors',
                  price: 0,
                  run: () => {
                    onClose();
                    onOpenPhoneApp('recharge');
                  },
                },
                {
                  label: 'Fast Charge & Pro Power Bank',
                  desc: '+15 Happiness & instant 7-day 5G data bonus',
                  price: 16,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      happiness: Math.min(100, p.happiness + 15),
                      mobilePlan: {
                        ...p.mobilePlan,
                        daysLeft: Math.max(7, p.mobilePlan.daysLeft + 7),
                        dataGbPerDay: Math.max(15, p.mobilePlan.dataGbPerDay),
                        is5G: true,
                      },
                    }));
                    pushToast('Picked up a fast power bank + 7 days bonus 5G data!', 'green', '🔋');
                  },
                },
              ],
            },
            canal_bistro: {
              title: 'Kindlewick Canal Bistro',
              sub: 'Waterfront Dining, Fresh Seafood & Candlelit Terrace',
              color: '#0f766e',
              icon: <Utensils className="w-4 h-4" />,
              actions: [
                {
                  label: 'Pan-Seared Sea Bass & Herb Mash',
                  desc: 'Full Hunger, +26 Happiness, -22 Stress, +15 Energy',
                  price: 22,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      hunger: 100,
                      happiness: Math.min(100, p.happiness + 26),
                      stress: Math.max(0, p.stress - 22),
                      energy: Math.min(100, p.energy + 15),
                    }));
                    pushToast('Enjoyed fresh sea bass overlooking the Kindlewick canal!', 'green', '🍽️');
                  },
                },
                {
                  label: 'Canal Cream Tea & Scones',
                  desc: '+34 Hunger, +18 Happiness, +16 Energy',
                  price: 8.5,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      hunger: Math.min(100, p.hunger + 34),
                      happiness: Math.min(100, p.happiness + 18),
                      energy: Math.min(100, p.energy + 16),
                    }));
                    pushToast('Warm scones, clotted cream & tea by the water!', 'green', '🫖');
                  },
                },
              ],
            },
            meadow_bakery: {
              title: 'Meadow Artisan Bakery',
              sub: 'Wood-Fired Sourdough, Croissants & Cinnamon Buns',
              color: '#b45309',
              icon: <Coffee className="w-4 h-4" />,
              actions: [
                {
                  label: 'Warm Butter Croissant & Flat White',
                  desc: '+28 Hunger, +24 Energy, +12 Happiness',
                  price: 5.2,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      hunger: Math.min(100, p.hunger + 28),
                      energy: Math.min(100, p.energy + 24),
                      happiness: Math.min(100, p.happiness + 12),
                    }));
                    pushToast('Flaky pastry straight from the Meadow Bakery oven!', 'green', '🥐');
                  },
                },
                {
                  label: 'Artisan Sourdough Loaf & Cake Box',
                  desc: '+52 Hunger, +20 Happiness, -10 Stress',
                  price: 9.5,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      hunger: Math.min(100, p.hunger + 52),
                      happiness: Math.min(100, p.happiness + 20),
                      stress: Math.max(0, p.stress - 10),
                    }));
                    pushToast('Picked up fresh sourdough & homemade cakes!', 'green', '🍞');
                  },
                },
              ],
            },
            south_sports_club: {
              title: 'South River Sports Club',
              sub: 'Tennis Courts, Lap Pool & Riverside Running Track',
              color: '#15803d',
              icon: <Dumbbell className="w-4 h-4" />,
              actions: [
                {
                  label: 'Riverside Tennis Match',
                  desc: '+22 Fitness, +18 Happiness, -20 Stress (-16 Energy)',
                  price: 8,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      fitness: Math.min(100, p.fitness + 22),
                      happiness: Math.min(100, p.happiness + 18),
                      stress: Math.max(0, p.stress - 20),
                      energy: Math.max(8, p.energy - 16),
                    }));
                    pushToast('Great set of tennis down at South River Sports Club! (+22 Fitness)', 'green', '🎾');
                  },
                },
                {
                  label: 'Heated Lap Swim & Spa',
                  desc: '+16 Fitness, +20 Health, -24 Stress, +10 Hygiene',
                  price: 7,
                  run: () => {
                    updateState((p) => ({
                      ...p,
                      fitness: Math.min(100, p.fitness + 16),
                      health: Math.min(100, (p.health ?? 100) + 20),
                      stress: Math.max(0, p.stress - 24),
                      hygiene: Math.min(100, p.hygiene + 10),
                    }));
                    pushToast('Refreshing swim at South River Sports Club!', 'green', '🏊');
                  },
                },
              ],
            },
          };

          const spec = cfg[v];
          return (
            <>
              <Header title={spec.title} subtitle={spec.sub} color={spec.color} onClose={onClose} />
              <div className="p-5 space-y-2.5 text-sm">
                {spec.actions.map((act) => (
                  <button
                    key={act.label}
                    onClick={() => {
                      if (act.price > 0 && !state.sandbox.freeShopping) {
                        if (!adjustMoney(-act.price, `${spec.title} · ${act.label}`)) return;
                        soundEngine.playCashRegister();
                      } else {
                        soundEngine.playClick();
                      }
                      act.run();
                      if (act.price > 0 || v === 'kettleby_library') onClose();
                    }}
                    className="w-full p-3.5 rounded-2xl bg-white hover:bg-[#f7f4eb] border border-[#d6cfc0] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#1a1f24] text-xs flex items-center gap-1.5">
                        {spec.icon} {act.label}
                      </p>
                      <p className="text-[11px] text-[#64748b] mt-0.5">{act.desc}</p>
                    </div>
                    <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#1a1f24] text-white text-xs font-extrabold">
                      {act.price === 0 || state.sandbox.freeShopping ? 'FREE' : formatGBP(act.price)}
                    </span>
                  </button>
                ))}
              </div>
            </>
          );
        })()}
      </div>

      {/* KettlePay Payment Gateway for Public Garage Tickets, Passes & Valet */}
      {garageCheckout && (
        <PaymentGatewayModal
          open={true}
          title={garageCheckout.title}
          subtitle={garageCheckout.subtitle}
          appId="public_garage"
          subtotal={garageCheckout.amount}
          state={state}
          payWithMethod={payWithMethod}
          onClose={() => setGarageCheckout(null)}
          onSuccess={() => {
            soundEngine.playCashRegister();
            if (garageCheckout.kind === 'monthly_pass') {
              updateState((prev) => ({
                ...prev,
                publicGarage: {
                  ...prev.publicGarage,
                  hasMonthlyPass: true,
                  passUntilDay: Math.max(prev.day, prev.publicGarage.passUntilDay) + 30,
                },
              }));
              pushToast('30-Day Kindlewick Public Garage Pass activated!', 'green', '🅿️');
            } else if (garageCheckout.kind === 'daily_park' && garageCheckout.vehicleId) {
              const vid = garageCheckout.vehicleId;
              updateState((prev) => ({
                ...prev,
                vehicleMode: prev.activeVehicleId === vid ? 'foot' : prev.vehicleMode,
                activeVehicleId: prev.activeVehicleId === vid ? null : prev.activeVehicleId,
                ownedVehicles: prev.ownedVehicles.map((ov) =>
                  ov.id === vid ? { ...ov, parkedAt: 'public_garage', x: -48, z: 20 } : ov
                ),
                publicGarage: {
                  ...prev.publicGarage,
                  parkedVehicleIds: Array.from(new Set([...prev.publicGarage.parkedVehicleIds, vid])),
                },
              }));
              pushToast('Vehicle safely parked in Kindlewick Public Car Garage!', 'green', '🅿️');
            } else if (garageCheckout.kind === 'valet' && garageCheckout.vehicleId) {
              const vid = garageCheckout.vehicleId;
              updateState((prev) => ({
                ...prev,
                happiness: Math.min(100, prev.happiness + 8),
                ownedVehicles: prev.ownedVehicles.map((ov) =>
                  ov.id === vid ? { ...ov, hp: Math.min(ov.maxHp || 100, ov.hp + 10) } : ov
                ),
              }));
              pushToast('Valet wash & wax complete! Gleaming finish (+10 HP, +8 Happiness).', 'green', '✨');
            }
            setGarageCheckout(null);
          }}
        />
      )}
    </div>
  );
};

const Header: React.FC<{ title: string; subtitle: string; color: string; onClose: () => void }> = ({
  title,
  subtitle,
  color,
  onClose,
}) => (
  <div className="px-5 py-4 text-white flex items-center justify-between shrink-0" style={{ backgroundColor: color }}>
    <div>
      <h3 className="text-lg font-extrabold leading-tight">{title}</h3>
      <p className="text-xs text-white/80 mt-0.5">{subtitle}</p>
    </div>
    <button
      onClick={() => {
        soundEngine.playClick();
        onClose();
      }}
      className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
    >
      <X className="w-4 h-4" />
    </button>
  </div>
);
