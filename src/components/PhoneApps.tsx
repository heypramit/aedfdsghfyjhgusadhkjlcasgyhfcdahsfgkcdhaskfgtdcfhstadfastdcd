import React, { useState } from 'react';
import {
  Calendar,
  Landmark,
  ShoppingBag,
  Utensils,
  Wifi,
  Car,
  Home,
  PawPrint,
  Building2,
  MapPin,
  Trophy,
  Camera,
  Sparkles,
  User,
  BookOpen,
  Briefcase,
  MessageCircle,
  Settings,
  Search,
  Check,
  Gift,
  Download,
  Upload,
  Plus,
  ZoomIn,
  ZoomOut,
  Navigation,
} from 'lucide-react';
import { BusinessPremises, BusinessTrade, GameState, PaymentMethod, Season, SteeringStyle } from '../types/game';
import {
  BUSINESS_TRADES,
  DAYS_FULL,
  DOORSTEP_CATALOG,
  FINDS_LIST,
  GOALS_LIST,
  HANDBOOK_CHAPTERS,
  JOB_DEFINITIONS,
  TOWN_BUILDINGS,
  formatGBP,
  formatTime,
  getDayOfWeek,
} from '../data/worldData';
import { STORY_CHAPTERS } from '../data/extendedData';
import { calculateHomeComfort } from '../state/useGameStore';
import { soundEngine } from '../audio/soundEngine';
import {
  BankAppView,
  CouncilAppView,
  DoorstepUpgradedView,
  HopkinsAppView,
  KettleCabsAppView,
  MeAppView,
  PetsAppView,
  PhoneStoreAppView,
  ScranAppView,
} from './UpgradedPhoneApps';
import {
  BillsAppView,
  IdWalletAppView,
  KettleNetAppView,
  MapAppView,
  RechargeAppView,
  TodayUpgradedView,
  WeatherAppView,
} from './NewPhoneApps';
import { ChristmasShopApp } from './ChristmasAndShopModals';
import { TradingAppView } from './TradingAndFinanceApps';

interface PhoneAppsProps {
  appId: string;
  state: GameState;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  payCreditCardBill?: (cardId: keyof GameState['creditCards'], amount: number) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  triggerGoal: (id: string) => void;
  launchBusiness: (trade: BusinessTrade, premises: BusinessPremises, customName?: string, free?: boolean) => boolean;
  onClosePhone: () => void;
  onOpenApp?: (appId: string) => void;
  onCapturePhoto: () => void;
  onTeleportTo: (buildingId: string) => void;
  onOpenModalForTaxiRide?: () => void;
  onStartViewingProperty?: (propertyId: string) => void;
}

const FOOTFALL_BARS: Record<BusinessPremises, number[]> = {
  market: [15, 35, 75, 95, 90, 65, 30, 10],
  station: [90, 85, 45, 50, 55, 88, 70, 35],
  high_street: [30, 55, 80, 95, 90, 85, 65, 40],
};

export const PhoneApps: React.FC<PhoneAppsProps> = ({
  appId,
  state,
  updateState,
  adjustMoney,
  payWithMethod,
  payCreditCardBill,
  pushToast,
  triggerGoal,
  launchBusiness,
  onClosePhone,
  onOpenApp,
  onCapturePhoto,
  onTeleportTo,
  onStartViewingProperty,
}) => {
  const [hopkinsTab, setHopkinsTab] = useState<'to_let' | 'business' | 'for_sale' | 'mine'>('to_let');
  const [doorstepTab, setDoorstepTab] = useState<'shop' | 'sell'>('shop');
  const [doorstepCat, setDoorstepCat] = useState<string>('All');
  const [bankTab, setBankTab] = useState<'account' | 'pots' | 'bills'>('account');
  const [newPotName, setNewPotName] = useState('');
  const [selectedTrade, setSelectedTrade] = useState<BusinessTrade>('bubble_tea');
  const [selectedPremises, setSelectedPremises] = useState<BusinessPremises>('high_street');
  const [bizNameInput, setBizNameInput] = useState('');
  const [leaveConfirmId, setLeaveConfirmId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [handbookQuery, setHandbookQuery] = useState('');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState(1.1);
  const [mapPan, setMapPan] = useState({ x: 0, y: 0 });
  const [yearRecapSlide, setYearRecapSlide] = useState<number | null>(null);
  const [redeemCode, setRedeemCode] = useState('');
  const [taxiRateStars, setTaxiRateStars] = useState(5);

  const dow = getDayOfWeek(state.day);
  const openAppSafe = (id: string) => (onOpenApp ? onOpenApp(id) : undefined);

  // Delegate upgraded apps to UpgradedPhoneApps.tsx
  const upgradedProps = {
    state,
    updateState,
    adjustMoney,
    payWithMethod,
    payCreditCardBill,
    pushToast,
    setGpsTarget: (buildingId: string | null) => updateState((p) => ({ ...p, gpsTargetId: buildingId })),
    closePhone: onClosePhone,
    onOpenApp: openAppSafe,
    onTeleportTo,
    launchBusiness,
    onStartViewingProperty,
  };

  const newAppProps = {
    state,
    updateState,
    payWithMethod,
    pushToast,
    onSetGps: (buildingId: string | null) => updateState((p) => ({ ...p, gpsTargetId: buildingId })),
    onOpenApp: openAppSafe,
    onClosePhone,
  };

  if (appId === 'today') return <div className="p-3.5"><TodayUpgradedView {...newAppProps} /></div>;
  if (appId === 'id_wallet') return <div className="p-3.5"><IdWalletAppView {...newAppProps} /></div>;
  if (appId === 'weather') return <div className="p-3.5"><WeatherAppView {...newAppProps} /></div>;
  if (appId === 'recharge') return <div className="p-3.5"><RechargeAppView {...newAppProps} /></div>;
  if (appId === 'kettlenet') return <div className="p-3.5"><KettleNetAppView {...newAppProps} /></div>;
  if (appId === 'christmas_shop') return <ChristmasShopApp state={state} updateState={updateState} adjustMoney={adjustMoney} pushToast={pushToast} />;
  if (appId === 'bills') return <div className="p-3.5"><BillsAppView {...newAppProps} /></div>;
  if (appId === 'map') return <div className="p-3.5"><MapAppView {...newAppProps} /></div>;

  if (appId === 'bank') return <BankAppView {...upgradedProps} />;
  if (appId === 'trading') return <TradingAppView state={state} updateState={updateState} adjustMoney={adjustMoney} pushToast={pushToast} onOpenApp={openAppSafe} />;
  if (appId === 'kettle_cabs') return <KettleCabsAppView {...upgradedProps} />;
  if (appId === 'scran') return <ScranAppView {...upgradedProps} />;
  if (appId === 'hopkins') return <HopkinsAppView {...upgradedProps} />;
  if (appId === 'council') return <CouncilAppView {...upgradedProps} />;
  if (appId === 'pets') return <PetsAppView {...upgradedProps} />;
  if (appId === 'phone_store') return <PhoneStoreAppView {...upgradedProps} />;
  if (appId === 'me') return <MeAppView {...upgradedProps} />;
  if (appId === 'doorstep') return <DoorstepUpgradedView {...upgradedProps} />;

  // =========================================================================
  // 1. TODAY APP (+ 5-Chapter Storyline + Advent Calendar + Year in Kindlewick)
  // =========================================================================
  if (appId === 'today') {
    if (yearRecapSlide !== null) {
      const topNb = Object.values(state.neighbours).sort((a, b) => b.hearts - a.hearts)[0];
      const totalShifts = Object.values(state.jobs).reduce((a, b) => a + b.shiftsDone, 0);
      const slides = [
        { bg: '#22543d', title: `${state.character.name}'s Year in Kindlewick`, body: `You moved into 13 Kindlewick with £60 and made a whole life in KB1.` },
        { bg: '#1e3a5f', title: `${formatGBP(state.totalEarnedEver)} Earned`, body: `Across ${totalShifts} work shifts${state.business ? ` and running ${state.business.shopfront.name}` : ''}. Proper grafter!` },
        { bg: '#6d28d9', title: `Best Mate: ${topNb?.name || 'Maureen'}`, body: `${topNb?.hearts || 1}/10 hearts · ${state.findsFound.length}/30 Finds collected · ${state.goalsDone.length}/23 Goals done.` },
        { bg: '#b45309', title: 'Town Nickname: The Heart of Kindlewick', body: `Here's to another cosy year in Kindlewick & Saundersby!` },
      ];
      const cur = slides[yearRecapSlide];
      return (
        <div className="p-4 h-full flex flex-col justify-between text-white rounded-2xl" style={{ backgroundColor: cur.bg }}>
          <div className="flex gap-1">
            {slides.map((_, i) => (
              <div key={i} className={`h-1 flex-1 rounded-full ${i <= yearRecapSlide ? 'bg-white' : 'bg-white/30'}`} />
            ))}
          </div>
          <div className="my-auto text-center space-y-3 py-8">
            <Sparkles className="w-10 h-10 mx-auto text-[#fde047]" />
            <h3 className="text-2xl font-extrabold">{cur.title}</h3>
            <p className="text-sm text-white/90 leading-relaxed">{cur.body}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setYearRecapSlide(null)} className="px-4 py-2.5 rounded-xl bg-white/15 font-bold text-xs cursor-pointer">Close</button>
            <button
              onClick={() => setYearRecapSlide(yearRecapSlide < 3 ? yearRecapSlide + 1 : null)}
              className="flex-1 py-2.5 rounded-xl bg-white text-[#1a1f24] font-extrabold text-xs cursor-pointer"
            >
              {yearRecapSlide < 3 ? 'Next story' : 'Finish recap'}
            </button>
          </div>
        </div>
      );
    }

    const whatsOn = [
      dow === 2 && 'Tonight 19:00: Red Lion Pub Quiz Night & put wheelie bin out!',
      dow === 3 && '08:00 Bin Lorry · 18:00 Kindlewick Tandoori Curry Club!',
      dow === 4 && 'Fish Friday at The Golden Plaice · Mum checks Sunday dinner!',
      dow === 5 && 'Victoria Park Saturday Market (09:00–16:00)!',
      dow === 6 && 'X7 Coach to Pendlebridge (11:00–14:30) · Red Lion Sunday Roast!',
      state.season === 'Winter' && 'Victoria Park Christmas Tree & Festive Market Stalls!',
    ].filter(Boolean) as string[];

    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#22543d] text-white rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-widest text-white/75 font-bold">{state.season} · Day {state.day}</p>
          <h3 className="text-xl font-extrabold mt-0.5">{DAYS_FULL[dow]}</h3>
          <p className="text-xs text-white/85 mt-1">Weather: {state.weather} · {formatTime(state.hour, state.minute, state.settings.clock24h)}</p>
        </div>

        {/* Playable Your Year in Kindlewick banner */}
        <button
          onClick={() => setYearRecapSlide(0)}
          className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#b45309] to-[#c9332b] text-white text-left shadow cursor-pointer flex items-center justify-between"
        >
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-white/80">Interactive Story</p>
            <p className="font-extrabold">Your Year in Kindlewick</p>
          </div>
          <Sparkles className="w-5 h-5" />
        </button>

        {/* 5-Chapter Storyline Tracker (Mum, Dad, Liam & Every Friend) */}
        {(() => {
          const curChap = STORY_CHAPTERS.find((c) => c.chapter === state.storyChapter) || STORY_CHAPTERS[0];
          return (
            <div className="bg-white rounded-2xl p-3.5 border-2 border-[#22543d]/25 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-full bg-[#22543d] text-white text-[10px] font-black uppercase">
                  Story · Chapter {curChap.chapter}/5
                </span>
                <span className="text-[10px] font-bold text-[#64748b]">
                  {state.storyStepsDone.length}/15 Milestones
                </span>
              </div>
              <p className="font-extrabold text-[#1a1f24] leading-snug">{curChap.title}</p>
              <p className="text-[11px] text-[#4b5563] leading-relaxed">{curChap.summary}</p>
              <p className="text-[10px] font-bold text-[#22543d]">
                Featuring: {curChap.characters.join(' · ')}
              </p>
              <div className="space-y-1.5 pt-1">
                {curChap.objectives.map((obj) => {
                  const done = state.storyStepsDone.includes(obj.id);
                  return (
                    <div
                      key={obj.id}
                      className={`px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 ${
                        done ? 'bg-emerald-50 text-emerald-900 line-through opacity-80' : 'bg-[#f7f4eb] text-[#1a1f24]'
                      }`}
                    >
                      <span className="font-bold">
                        {done ? '✅ ' : '○ '}
                        {obj.label}
                      </span>
                      <span className="shrink-0 text-[10px] font-extrabold text-[#22543d]">
                        +£{obj.rewardCash}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* 4-Slot Forecast */}
        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0]">
          <p className="text-xs font-extrabold uppercase text-[#525b66] mb-2">4-Slot Forecast</p>
          <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
            {[
              { t: 'Morning', w: state.weather },
              { t: 'Midday', w: state.season === 'Winter' ? 'Snowy' : 'Sunny' },
              { t: 'Tea time', w: 'Cloudy' },
              { t: 'Tonight', w: state.season === 'Autumn' ? 'Rainy' : 'Clear' },
            ].map((sl) => (
              <div key={sl.t} className="bg-[#f7f4eb] rounded-xl p-2">
                <p className="text-[10px] text-[#64748b] font-bold">{sl.t}</p>
                <p className="font-extrabold text-[#1a1f24] mt-0.5">{sl.w}</p>
              </div>
            ))}
          </div>
        </div>

        {/* December Advent Calendar */}
        {(state.season === 'Winter' || state.festiveOverride === 'christmas') && (
          <div className="bg-[#7f1d1d] text-white rounded-2xl p-3.5 space-y-2">
            <p className="text-xs font-extrabold flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#fde047]" /> Kindlewick Advent Calendar
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((d) => {
                const opened = state.adventOpenedDays.includes(d);
                return (
                  <button
                    key={d}
                    onClick={() => {
                      if (opened) return;
                      adjustMoney(5, `Advent door ${d} treat`);
                      updateState((prev) => ({ ...prev, adventOpenedDays: [...prev.adventOpenedDays, d] }));
                      pushToast(`Opened Advent Door ${d}: £5 chocolate coin bonus!`, 'green', '🎄');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      opened ? 'bg-white/15 text-white/50' : 'bg-[#eab308] text-[#1a1f24]'
                    }`}
                  >
                    {opened ? '✓' : d}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* What's On & Gazette */}
        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
          <p className="text-xs font-extrabold uppercase text-[#525b66] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" /> What&apos;s On &amp; Kindlewick Gazette
          </p>
          {whatsOn.length === 0 ? (
            <p className="text-xs text-[#4b5563]">Quiet weekday in Kindlewick. Great day for a shift or catching up with neighbours.</p>
          ) : (
            whatsOn.map((item) => (
              <p key={item} className="text-xs font-bold text-[#1a1f24] bg-[#f7f4eb] px-2.5 py-2 rounded-xl">{item}</p>
            ))
          )}
          <p className="text-xs text-[#64748b] italic pt-1">
            Gazette Headline: {state.business ? `"${state.business.shopfront.name} brings buzz to Kindlewick!"` : '"Victoria Park ducks voted Kindlewick’s finest residents for 6th year running."'}
          </p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. BANK APP (0.25% Mon interest, Custom Pots, Bills, Early Payoff)
  // =========================================================================
  if (appId === 'bank') {
    const totalSaved = state.savingsPots.reduce((a, p) => a + p.balance, 0);
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#1e3a5f] text-white rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-white/70 font-bold">Kindlewick Building Society</p>
          <p className="text-3xl font-extrabold font-mono mt-1">{formatGBP(state.cash)}</p>
          <p className="text-xs text-white/80 mt-1">Savings pots: {formatGBP(totalSaved)} · 0.25% paid Mondays</p>
        </div>

        <div className="flex gap-1.5 bg-[#e7e2d7] p-1 rounded-xl">
          {(['account', 'pots', 'bills'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setBankTab(t)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                bankTab === t ? 'bg-white text-[#1a1f24] shadow' : 'text-[#525b66]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {bankTab === 'account' && (
          <div className="space-y-2">
            {state.transactions.slice(0, 15).map((tx) => (
              <div key={tx.id} className="bg-white rounded-xl p-3 border border-[#d6cfc0] flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-[#1a1f24]">{tx.label}</p>
                  <p className="text-[10px] text-[#64748b]">Day {tx.day} · {tx.time}</p>
                </div>
                <span className={`font-extrabold font-mono ${tx.amount >= 0 ? 'text-[#22543d]' : 'text-[#c9332b]'}`}>
                  {tx.amount >= 0 ? '+' : ''}{formatGBP(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}

        {bankTab === 'pots' && (
          <div className="space-y-2.5">
            {state.savingsPots.map((pot) => (
              <div key={pot.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                <div className="flex justify-between">
                  <span className="font-extrabold text-[#1a1f24]">{pot.name}</span>
                  <span className="font-extrabold text-[#22543d] font-mono">{formatGBP(pot.balance)}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (state.cash < 25) { pushToast('Need £25 in current account.', 'red'); return; }
                      updateState((prev) => ({
                        ...prev,
                        cash: Math.round((prev.cash - 25) * 100) / 100,
                        savingsPots: prev.savingsPots.map((p) => (p.id === pot.id ? { ...p, balance: p.balance + 25 } : p)),
                      }));
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-[#22543d] text-white text-xs font-bold cursor-pointer"
                  >
                    +£25 in
                  </button>
                  <button
                    onClick={() => {
                      if (pot.balance < 25) return;
                      updateState((prev) => ({
                        ...prev,
                        cash: Math.round((prev.cash + 25) * 100) / 100,
                        savingsPots: prev.savingsPots.map((p) => (p.id === pot.id ? { ...p, balance: p.balance - 25 } : p)),
                      }));
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-[#ebe5d8] text-[#1f2937] text-xs font-bold cursor-pointer"
                  >
                    -£25 out
                  </button>
                </div>
              </div>
            ))}

            <div className="flex gap-2">
              <input
                value={newPotName}
                onChange={(e) => setNewPotName(e.target.value)}
                placeholder="New pot (e.g. Car fund)"
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6cfc0] text-xs font-bold"
              />
              <button
                onClick={() => {
                  if (!newPotName.trim()) return;
                  updateState((prev) => ({
                    ...prev,
                    savingsPots: [...prev.savingsPots, { id: `pot_${Date.now()}`, name: newPotName.trim(), balance: 0 }],
                  }));
                  setNewPotName('');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#1e3a5f] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {bankTab === 'bills' && (
          <div className="space-y-2.5 text-xs">
            <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-1.5">
              <p className="font-extrabold text-[#1a1f24]">Regular Bills</p>
              <p className="flex justify-between"><span>Weekly rent ({state.currentHomeAddress})</span><strong>{formatGBP(state.weeklyRent)} / Mon</strong></p>
              <p className="flex justify-between"><span>Kettlenet broadband</span><strong>{state.kettlenetPlan === 'Superfast 500' ? '£9/wk' : state.kettlenetPlan === 'Fibre 36' ? '£5/wk' : 'None'}</strong></p>
              <p className="flex justify-between"><span>Credit standing</span><strong className="text-[#22543d]">{state.creditStanding}</strong></p>
            </div>

            {state.loans.map((ln) => (
              <div key={ln.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                <p className="font-extrabold text-[#1a1f24]">{ln.label}</p>
                <p className="text-[#64748b]">Remaining: <strong>{formatGBP(ln.remaining)}</strong> ({formatGBP(ln.weeklyPayment)}/wk)</p>
                <button
                  onClick={() => {
                    const pay = Math.min(ln.remaining, 250);
                    if (!adjustMoney(-pay, `Early payoff: ${ln.label}`, true)) return;
                    updateState((prev) => ({
                      ...prev,
                      loans: prev.loans
                        .map((x) => (x.id === ln.id ? { ...x, remaining: Math.max(0, x.remaining - pay) } : x))
                        .filter((x) => x.remaining > 0),
                    }));
                  }}
                  className="w-full py-2 rounded-xl bg-[#22543d] text-white font-bold cursor-pointer"
                >
                  Pay £{Math.min(ln.remaining, 250)} off early
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 3. HOPKINS LETTINGS & SALES (To Let, Business Premises + Footfall, For Sale, My Properties)
  // =========================================================================
  if (appId === 'hopkins') {
    const residentialToLet = TOWN_BUILDINGS.filter((b) => b.propertyType === 'residential' && b.propertyRent && b.id !== state.currentHomeId);
    const forSaleProps = TOWN_BUILDINGS.filter((b) => b.propertySalePrice);

    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="grid grid-cols-4 gap-1 bg-[#e7e2d7] p-1 rounded-xl text-[11px]">
          {[
            { id: 'to_let' as const, label: 'To Let' },
            { id: 'business' as const, label: 'Business' },
            { id: 'for_sale' as const, label: 'For Sale' },
            { id: 'mine' as const, label: 'Mine' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setHopkinsTab(t.id)}
              className={`py-1.5 rounded-lg font-bold cursor-pointer ${hopkinsTab === t.id ? 'bg-white text-[#1a1f24] shadow' : 'text-[#525b66]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {hopkinsTab === 'to_let' && (
          <div className="space-y-2.5">
            {residentialToLet.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-extrabold text-[#1a1f24]">{p.address}</p>
                    <p className="text-xs text-[#64748b]">{p.description}</p>
                  </div>
                  <span className="font-extrabold text-[#22543d] shrink-0">{formatGBP(p.propertyRent!)}/wk</span>
                </div>
                <button
                  onClick={() => {
                    const up = (p.propertyDeposit || 0) + (p.propertyRent || 0);
                    if (!adjustMoney(-up, `Moving deposit + 1st wk (${p.address})`, true)) return;
                    updateState((prev) => ({
                      ...prev,
                      currentHomeId: p.id,
                      currentHomeAddress: p.address,
                      weeklyRent: p.propertyRent!,
                      hasDirectDebitElectric: true,
                    }));
                    pushToast(`Moved into ${p.address}! Direct debit electricity included.`, 'green', '🏡');
                  }}
                  className="w-full py-2 rounded-xl bg-[#1e3a5f] text-white text-xs font-extrabold cursor-pointer"
                >
                  Move in · {formatGBP((p.propertyDeposit || 0) + (p.propertyRent || 0))} upfront
                </button>
              </div>
            ))}
          </div>
        )}

        {hopkinsTab === 'business' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2.5">
              <p className="text-xs font-extrabold uppercase text-[#525b66]">1. Pick your trade</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(['bubble_tea', 'pizzeria', 'florist', 'pharmacy'] as BusinessTrade[]).map((tr) => (
                  <button
                    key={tr}
                    onClick={() => setSelectedTrade(tr)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                      selectedTrade === tr ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-[#f7f4eb] border-[#d6cfc0]'
                    }`}
                  >
                    {BUSINESS_TRADES[tr].label}
                  </button>
                ))}
              </div>

              <p className="text-xs font-extrabold uppercase text-[#525b66] pt-1">2. Compare premises &amp; hourly footfall</p>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[
                  { id: 'market' as BusinessPremises, name: 'Market Pitch', up: '£225', rent: '£25/Sat' },
                  { id: 'station' as BusinessPremises, name: 'Station Rd', up: '£600', rent: '£120/wk' },
                  { id: 'high_street' as BusinessPremises, name: 'High St', up: '£1,100', rent: '£220/wk' },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => setSelectedPremises(pr.id)}
                    className={`p-2 rounded-xl border cursor-pointer ${
                      selectedPremises === pr.id ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-[#f7f4eb] border-[#d6cfc0]'
                    }`}
                  >
                    <p className="font-extrabold text-[11px]">{pr.name}</p>
                    <p className="text-[10px] opacity-85">{pr.up} up · {pr.rent}</p>
                  </button>
                ))}
              </div>

              {/* Hourly footfall chart */}
              <div className="bg-[#f7f4eb] rounded-xl p-2.5">
                <p className="text-[10px] font-bold text-[#525b66] mb-1.5">Hourly Footfall ({selectedPremises.replace('_', ' ')})</p>
                <div className="flex items-end gap-1.5 h-12">
                  {FOOTFALL_BARS[selectedPremises].map((v, idx) => (
                    <div key={idx} className="flex-1 bg-[#22543d] rounded-t" style={{ height: `${v}%` }} />
                  ))}
                </div>
                <div className="flex justify-between text-[9px] text-[#64748b] mt-1">
                  <span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span>
                </div>
              </div>

              <input
                value={bizNameInput}
                onChange={(e) => setBizNameInput(e.target.value)}
                placeholder={`${state.character.name}'s ${BUSINESS_TRADES[selectedTrade].label}`}
                className="w-full px-3 py-2 rounded-xl bg-[#f7f4eb] border border-[#d6cfc0] text-xs font-bold"
              />

              <button
                onClick={() => {
                  if (launchBusiness(selectedTrade, selectedPremises, bizNameInput.trim() || undefined)) {
                    onClosePhone();
                  }
                }}
                className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer"
              >
                Sign lease &amp; open {BUSINESS_TRADES[selectedTrade].label}!
              </button>
            </div>
          </div>
        )}

        {hopkinsTab === 'for_sale' && (
          <div className="space-y-2.5">
            {forSaleProps.map((p) => {
              const owned = state.ownedProperties.some((o) => o.propertyId === p.id);
              const price = p.propertySalePrice!;
              const deposit = Math.round(price * 0.15);
              return (
                <div key={p.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                  <div className="flex justify-between">
                    <div>
                      <p className="font-extrabold text-[#1a1f24]">{p.address}</p>
                      <p className="text-xs text-[#64748b]">{p.propertyType === 'commercial' ? 'Commercial' : 'Residential'} · {p.hasGarden ? 'Garden' : 'No garden'}</p>
                    </div>
                    <span className="font-extrabold text-[#c81e1e]">{formatGBP(price)}</span>
                  </div>
                  {owned ? (
                    <span className="inline-block text-xs font-extrabold text-[#22543d]">✓ You own this property</span>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          if (!adjustMoney(-price, `Bought ${p.address} outright`, true)) return;
                          updateState((prev) => ({
                            ...prev,
                            ownedProperties: [
                              ...prev.ownedProperties,
                              { propertyId: p.id, address: p.address, type: p.propertyType || 'residential', value: price, rentedOut: true, weeklyTenantRent: p.propertyRent || 150 },
                            ],
                          }));
                          pushToast(`Bought ${p.address} outright!`, 'green', '🔑');
                        }}
                        className="py-2 rounded-xl bg-[#22543d] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Buy outright
                      </button>
                      <button
                        onClick={() => {
                          if (!adjustMoney(-deposit, `15% Mortgage deposit (${p.address})`, true)) return;
                          const rem = price - deposit;
                          const loanId = `mort_${Date.now()}`;
                          updateState((prev) => ({
                            ...prev,
                            loans: [
                              ...prev.loans,
                              { id: loanId, type: 'mortgage', label: `Mortgage: ${p.address}`, principal: rem, remaining: rem, weeklyPayment: Math.round(rem / 260), interestRate: 0.04, propertyId: p.id },
                            ],
                            ownedProperties: [
                              ...prev.ownedProperties,
                              { propertyId: p.id, address: p.address, type: p.propertyType || 'residential', value: price, rentedOut: true, weeklyTenantRent: p.propertyRent || 150, mortgageLoanId: loanId },
                            ],
                          }));
                          pushToast(`Mortgage approved on ${p.address}!`, 'green', '🏡');
                        }}
                        className="py-2 rounded-xl bg-[#1e3a5f] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Mortgage ({formatGBP(deposit)} dep)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hopkinsTab === 'mine' && (
          <div className="space-y-2.5">
            {state.ownedProperties.length === 0 ? (
              <p className="text-xs text-[#64748b] bg-white p-4 rounded-2xl border border-[#d6cfc0] text-center">
                You haven&apos;t bought any properties yet. Save up a 15% deposit for a mortgage!
              </p>
            ) : (
              state.ownedProperties.map((op) => (
                <div key={op.propertyId} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                  <p className="font-extrabold text-[#1a1f24]">{op.address}</p>
                  <p className="text-xs text-[#64748b]">Value {formatGBP(op.value)} · Tenant rent {formatGBP(op.weeklyTenantRent)}/wk</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          currentHomeId: op.propertyId,
                          currentHomeAddress: op.address,
                          weeklyRent: 0,
                          hasDirectDebitElectric: true,
                        }))
                      }
                      className="flex-1 py-1.5 rounded-lg bg-[#22543d] text-white text-xs font-bold cursor-pointer"
                    >
                      Live here
                    </button>
                    <button
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          ownedProperties: prev.ownedProperties.map((x) =>
                            x.propertyId === op.propertyId ? { ...x, rentedOut: !x.rentedOut } : x
                          ),
                        }))
                      }
                      className="flex-1 py-1.5 rounded-lg bg-[#ebe5d8] text-xs font-bold cursor-pointer"
                    >
                      {op.rentedOut ? 'Let out ✓' : 'Vacant'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. DOORSTEP APP (Shop / Sell)
  // =========================================================================
  if (appId === 'doorstep') {
    const cats = ['All', 'Furniture', 'Wardrobes and mirrors', 'Little things', 'Paint', 'Floors', 'Festive', 'Getting about'];
    const filtered = DOORSTEP_CATALOG.filter((i) => doorstepCat === 'All' || i.category === doorstepCat);
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="flex gap-1.5 bg-[#e7e2d7] p-1 rounded-xl">
          <button onClick={() => setDoorstepTab('shop')} className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${doorstepTab === 'shop' ? 'bg-white shadow' : ''}`}>Shop</button>
          <button onClick={() => setDoorstepTab('sell')} className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${doorstepTab === 'sell' ? 'bg-white shadow' : ''}`}>Sell (60%)</button>
        </div>

        {doorstepTab === 'shop' ? (
          <>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {cats.map((c) => (
                <button
                  key={c}
                  onClick={() => setDoorstepCat(c)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    doorstepCat === c ? 'bg-[#22543d] text-white' : 'bg-white border border-[#d6cfc0]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {filtered.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl p-3 border border-[#d6cfc0] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl shrink-0 border border-black/10" style={{ backgroundColor: item.color }} />
                    <div className="min-w-0">
                      <p className="font-extrabold text-xs text-[#1a1f24] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#64748b] truncate">{item.desc}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (!adjustMoney(-item.price, `Doorstep: ${item.name}`)) return;
                      if (item.id === 'new_bike') {
                        updateState((prev) => ({ ...prev, hasBike: true }));
                        pushToast('Your new Kindlewick Town Bicycle is parked outside your door!', 'green', '🚲');
                      } else if (item.category === 'Paint') {
                        updateState((prev) => ({ ...prev, wallPaint: item.color }));
                        pushToast(`Painted your flat in ${item.name}!`, 'green', '🎨');
                      } else if (item.category === 'Floors') {
                        updateState((prev) => ({ ...prev, floorStyle: item.id }));
                        pushToast(`Laid ${item.name} in your home!`, 'green', '🪵');
                      } else if (item.id === 'xmas_lights') {
                        updateState((prev) => ({ ...prev, xmasLightsHome: true }));
                        pushToast('Strung warm Christmas lights along your eaves!', 'green', '✨');
                      } else {
                        updateState((prev) => {
                          const existing = prev.furnitureStorage.find((x) => x.itemId === item.id);
                          const nextStorage = existing
                            ? prev.furnitureStorage.map((x) => (x.itemId === item.id ? { ...x, qty: x.qty + 1 } : x))
                            : [...prev.furnitureStorage, { itemId: item.id, qty: 1 }];
                          return { ...prev, furnitureStorage: nextStorage };
                        });
                        pushToast(`${item.name}: delivered to your home storage!`, 'green', '📦');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#22543d] text-white text-xs font-extrabold shrink-0 cursor-pointer"
                  >
                    {formatGBP(item.price)}
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-2">
            {state.furnitureStorage.length === 0 ? (
              <p className="text-xs text-[#64748b] text-center py-6">No items in storage to sell.</p>
            ) : (
              state.furnitureStorage.map((st) => {
                const def = DOORSTEP_CATALOG.find((d) => d.id === st.itemId);
                if (!def) return null;
                const sellVal = Math.round(def.price * 0.6);
                return (
                  <div key={st.itemId} className="bg-white rounded-xl p-3 border border-[#d6cfc0] flex justify-between items-center text-xs">
                    <span className="font-bold">{def.name} (×{st.qty})</span>
                    <button
                      onClick={() => {
                        adjustMoney(sellVal, `Sold ${def.name} on Doorstep`);
                        updateState((prev) => ({
                          ...prev,
                          furnitureStorage: prev.furnitureStorage
                            .map((x) => (x.itemId === st.itemId ? { ...x, qty: x.qty - 1 } : x))
                            .filter((x) => x.qty > 0),
                        }));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#b45309] text-white font-bold cursor-pointer"
                    >
                      Sell for {formatGBP(sellVal)}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 5. SCRAN APP (Order takeaway + Ride for us)
  // =========================================================================
  if (appId === 'scran') {
    const hasMoped = state.ownedVehicles.some((v) => v.category === 'moped' && v.delivered);
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#ea580c] text-white rounded-2xl p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-white/80">Scran · Kindlewick Delivery</p>
          <p className="text-lg font-extrabold mt-0.5">Hot food to your door</p>
        </div>
        {[
          { name: 'The Golden Plaice · Cod & Chips', price: 9.5, food: 75 },
          { name: 'Kindlewick Tandoori · Tikka Box', price: 13.5, food: 95 },
          { name: 'Café Rosa · Breakfast Bap & Tea', price: 6.5, food: 55 },
        ].map((m) => (
          <button
            key={m.name}
            onClick={() => {
              if (!adjustMoney(-m.price, `Scran: ${m.name}`)) return;
              updateState((prev) => ({ ...prev, hunger: Math.min(100, prev.hunger + m.food), energy: Math.min(100, prev.energy + 18) }));
              pushToast(`Scran rider delivered ${m.name}!`, 'green', '🛵');
            }}
            className="w-full p-3.5 rounded-2xl bg-white border border-[#d6cfc0] flex justify-between items-center text-left cursor-pointer"
          >
            <span className="font-bold text-xs text-[#1a1f24]">{m.name}</span>
            <span className="font-extrabold text-xs text-[#22543d]">{formatGBP(m.price)}</span>
          </button>
        ))}

        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-2">
          <p className="font-extrabold text-[#1a1f24]">Ride for Scran</p>
          <p className="text-xs text-[#64748b]">Earn £5.50 + tips per takeaway drop with no daily shift limit (requires a moped from Tully&apos;s).</p>
          <button
            disabled={!hasMoped}
            onClick={() => {
              adjustMoney(18.5, 'Scran moped delivery run');
              updateState((prev) => ({
                ...prev,
                jobs: {
                  ...prev.jobs,
                  scran_rider: { ...prev.jobs.scran_rider, hired: true, shiftsDone: (prev.jobs.scran_rider?.shiftsDone || 0) + 1 },
                },
              }));
              pushToast('Delivered 3 hot Scran orders around Kindlewick! +£18.50', 'green', '🛵');
            }}
            className="w-full py-2.5 rounded-xl bg-[#ea580c] disabled:bg-[#94a3b8] text-white font-extrabold text-xs cursor-pointer"
          >
            {hasMoped ? 'Go online & do 3 drops (+£18.50)' : 'Needs a moped from Tully’s Motors'}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. KINDLEWICK CABS (Live booking, driver tracking, rating & Drive for us)
  // =========================================================================
  if (appId === 'kettle_cabs') {
    const hasCar = state.ownedVehicles.some((v) => v.category === 'car' && v.delivered);
    return (
      <div className="p-4 space-y-3 text-sm">
        {state.activeTaxi?.rideCompleteToRate ? (
          <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] text-center space-y-3">
            <p className="font-extrabold text-base">How was your ride with {state.activeTaxi.rideCompleteToRate.driverName}?</p>
            <div className="flex justify-center gap-2 text-2xl text-[#eab308]">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} onClick={() => setTaxiRateStars(s)} className="cursor-pointer">{s <= taxiRateStars ? '★' : '☆'}</button>
              ))}
            </div>
            <button
              onClick={() => {
                updateState((prev) => ({ ...prev, activeTaxi: null }));
                pushToast(`Rated ${taxiRateStars}★ — cheers for riding Kindlewick Cabs!`, 'green', '🚕');
              }}
              className="w-full py-2.5 rounded-xl bg-[#22543d] text-white font-bold text-xs cursor-pointer"
            >
              Submit rating
            </button>
          </div>
        ) : state.activeTaxi ? (
          <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-2.5">
            <p className="text-xs font-extrabold uppercase text-[#22543d]">
              {state.activeTaxi.arrived ? 'Taxi waiting outside!' : `Arriving in ${Math.ceil(state.activeTaxi.etaMins)} min`}
            </p>
            <p className="font-extrabold text-base">{state.activeTaxi.driverName} · {state.activeTaxi.driverRating}★</p>
            <p className="text-xs text-[#64748b]">{state.activeTaxi.driverCar} ({state.activeTaxi.plate})</p>
            <p className="text-xs italic text-[#4b5563]">&ldquo;{state.activeTaxi.driverBio}&rdquo;</p>
            <button
              onClick={() => {
                const dest = state.activeTaxi!.destId;
                const dName = state.activeTaxi!.destName;
                const drv = state.activeTaxi!.driverName;
                const fare = state.activeTaxi!.fare;
                if (!adjustMoney(-fare, `Kindlewick Cabs to ${dName}`)) return;
                onTeleportTo(dest);
                updateState((prev) => ({
                  ...prev,
                  activeTaxi: prev.activeTaxi
                    ? {
                        ...prev.activeTaxi,
                        inCab: false,
                        phase: 'rating',
                        rideCompleteToRate: { driverName: drv, destName: dName, fare, tier: prev.activeTaxi.tier },
                      }
                    : null,
                }));
                pushToast(`Arrived at ${dName}! Fare ${formatGBP(fare)} paid.`, 'green', '🚕');
              }}
              className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer"
            >
              Hop in cab to {state.activeTaxi.destName} ({formatGBP(state.activeTaxi.fare)})
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-extrabold uppercase text-[#525b66]">Book a cab across Kindlewick</p>
            <div className="space-y-1.5">
              {['kettleby_station', 'tullys_motors', 'pennyfields', 'red_lion', 'home_13'].map((bid) => {
                const b = TOWN_BUILDINGS.find((x) => x.id === bid)!;
                return (
                  <button
                    key={bid}
                    onClick={() => {
                      updateState((prev) => ({
                        ...prev,
                        activeTaxi: {
                          driverName: 'Dave',
                          driverRating: 4.9,
                          driverRides: 1420,
                          driverSince: 2019,
                          driverCar: 'Black Albion Kestrel',
                          driverColor: '#1f2937',
                          plate: 'KB21 CAB',
                          driverBio: 'Knows every shortcut past the school run.',
                          tier: 'go',
                          destId: b.id,
                          destName: b.name,
                          destX: b.doorX,
                          destZ: b.doorZ,
                          pickupLabel: 'High Street',
                          pickupX: prev.playerPos.x,
                          pickupZ: prev.playerPos.z,
                          cabX: prev.playerPos.x + 12,
                          cabZ: prev.playerPos.z + 6,
                          cabHeading: 0,
                          phase: 'arrived_pickup',
                          rideProgress: 0,
                          paymentMethod: 'cash',
                          fare: 4.8,
                          etaMins: 2,
                          totalEtaMins: 2,
                          arrived: true,
                          secondTextSent: false,
                          inCab: false,
                        },
                      }));
                    }}
                    className="w-full p-3 rounded-xl bg-white border border-[#d6cfc0] flex justify-between items-center text-xs font-bold cursor-pointer"
                  >
                    <span>{b.name}</span>
                    <span className="text-[#22543d]">£4.80</span>
                  </button>
                );
              })}
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
              <p className="font-extrabold text-xs">Drive for Kindlewick Cabs (24/7)</p>
              <button
                disabled={!hasCar}
                onClick={() => {
                  const night = state.hour >= 22 || state.hour < 6;
                  const earn = night ? 36 : 24;
                  adjustMoney(earn, `Kindlewick Cabs fares${night ? ' (Night +50%)' : ''}`);
                  pushToast(`Completed 3 taxi fares! Earned ${formatGBP(earn)}.`, 'green', '🚕');
                }}
                className="w-full py-2.5 rounded-xl bg-[#1a1f24] disabled:bg-[#94a3b8] text-white text-xs font-extrabold cursor-pointer"
              >
                {hasCar ? 'Pick up 3 local fares' : 'Needs a car from Tully’s Motors'}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // =========================================================================
  // 7. KETTLENET, MY CAR, HOME, PETS, GOALS, FINDS, CAMERA, ME, COUNCIL
  // =========================================================================
  if (appId === 'kettlenet') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#0284c7] text-white rounded-2xl p-4">
          <Wifi className="w-6 h-6 mb-1" />
          <p className="font-extrabold text-lg">Kettlenet Broadband</p>
          <p className="text-xs text-white/85">Current plan: {state.kettlenetPlan || 'Not connected'}</p>
        </div>
        {[
          { plan: 'Fibre 36' as const, price: 5, desc: 'Steady Wi-Fi for your flat (£5/wk).' },
          { plan: 'Superfast 500' as const, price: 9, desc: 'Full fibre gigabit speed (£9/wk).' },
        ].map((p) => (
          <button
            key={p.plan}
            onClick={() => {
              if (!adjustMoney(-p.price, `Kettlenet ${p.plan} setup`)) return;
              updateState((prev) => ({ ...prev, kettlenetPlan: p.plan }));
              pushToast(`Connected to Kettlenet ${p.plan}!`, 'green', '📶');
            }}
            className="w-full p-3.5 rounded-2xl bg-white border border-[#d6cfc0] flex justify-between items-center text-left cursor-pointer"
          >
            <div>
              <p className="font-extrabold text-[#1a1f24]">{p.plan}</p>
              <p className="text-xs text-[#64748b]">{p.desc}</p>
            </div>
            <span className="font-extrabold text-[#22543d]">£{p.price}/wk</span>
          </button>
        ))}
      </div>
    );
  }

  if (appId === 'my_car') {
    const homeBuilding = TOWN_BUILDINGS.find((b) => b.id === state.currentHomeId) || TOWN_BUILDINGS[0];
    const garageBuilding = TOWN_BUILDINGS.find((b) => b.id === 'public_garage');
    const hasDL = state.idWallet.drivingLicence.issued;

    return (
      <div className="p-4 space-y-3 text-sm pb-6">
        {/* Driving Licence Status */}
        <div className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${hasDL ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
          <div>
            <p className="text-xs font-extrabold text-slate-900">
              {hasDL ? `Driving Licence Valid · ${state.idWallet.drivingLicence.number}` : 'Driving Licence Required'}
            </p>
            <p className="text-[11px] text-slate-600">
              {hasDL ? 'Cleared for Car, Moped & Van.' : 'Issue your Driving Licence in ID Wallet to drive legally.'}
            </p>
          </div>
          {!hasDL && (
            <button
              onClick={() => openAppSafe('id_wallet')}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
            >
              Get Licence
            </button>
          )}
        </div>

        {state.ownedVehicles.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 border border-[#d6cfc0] text-center space-y-2">
            <Car className="w-8 h-8 text-[#64748b] mx-auto" />
            <p className="font-extrabold">No vehicles owned</p>
            <p className="text-xs text-[#64748b]">Pop down to Tully&apos;s Motors on West High Street to inspect cars in the 3D showroom.</p>
          </div>
        ) : (
          state.ownedVehicles.map((v) => {
            const pucValid = (v.pucValidUntilDay ?? state.day + 14) >= state.day;
            const servicePct = v.serviceHealth ?? 100;
            const taxValid = v.taxPaidUpfrontUntilDay >= state.day;
            return (
              <div key={v.id} className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-2.5 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-extrabold text-[#1a1f24]">{v.name}</p>
                    <p className="text-xs text-[#64748b]">
                      {v.colorName} · {v.delivered ? `Parked: ${(v.parkedAt || 'home_bay').replace('_', ' ')}` : `Arriving Day ${v.deliveryDay}`}
                    </p>
                  </div>
                  <span className="w-6 h-6 rounded-full border" style={{ backgroundColor: v.colorHex }} />
                </div>

                {/* Health & Servicing Meters */}
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-stone-50 p-2 border border-stone-200">
                    <div className="flex justify-between font-bold">
                      <span>Body HP</span>
                      <span className={v.hp < 40 ? 'text-rose-600' : 'text-emerald-700'}>{Math.round(v.hp)}/{v.maxHp}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-stone-50 p-2 border border-stone-200">
                    <div className="flex justify-between font-bold">
                      <span>Servicing</span>
                      <span className={servicePct < 50 ? 'text-amber-600' : 'text-emerald-700'}>{servicePct}%</span>
                    </div>
                  </div>
                </div>

                {/* Compliance Row: PUC Certificate + Road Tax + Servicing */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <button
                    onClick={() => {
                      if (!payWithMethod(12, `PUC Pollution Certificate (${v.name})`, 'upi')) return;
                      updateState((prev) => ({
                        ...prev,
                        ownedVehicles: prev.ownedVehicles.map((x) =>
                          x.id === v.id ? { ...x, pucValidUntilDay: prev.day + 28 } : x
                        ),
                      }));
                      pushToast(`✅ PUC Pollution Certificate renewed for 28 days!`, 'green', '🌿');
                    }}
                    className={`p-2 rounded-xl border text-left cursor-pointer ${pucValid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-300'}`}
                  >
                    <div className="font-black text-slate-900">PUC Cert</div>
                    <div className={pucValid ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      {pucValid ? `Valid ${Math.max(0, (v.pucValidUntilDay ?? state.day) - state.day)}d` : 'Expired · £12'}
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (!payWithMethod(v.taxPer4Wk, `Road Tax (${v.name})`, 'upi')) return;
                      updateState((prev) => ({
                        ...prev,
                        taxesPaidTotal: prev.taxesPaidTotal + v.taxPer4Wk,
                        ownedVehicles: prev.ownedVehicles.map((x) =>
                          x.id === v.id ? { ...x, taxPaidUpfrontUntilDay: Math.max(prev.day, x.taxPaidUpfrontUntilDay) + 28 } : x
                        ),
                      }));
                      pushToast(`✅ Road Tax paid (+28 days)!`, 'green', '🧾');
                    }}
                    className={`p-2 rounded-xl border text-left cursor-pointer ${taxValid ? 'bg-sky-50 border-sky-200' : 'bg-amber-50 border-amber-300'}`}
                  >
                    <div className="font-black text-slate-900">Road Tax</div>
                    <div className="text-sky-800 font-bold">Pay £{v.taxPer4Wk}</div>
                  </button>

                  <button
                    onClick={() => {
                      if (!payWithMethod(45, `Full Car Service (${v.name})`, 'upi')) return;
                      updateState((prev) => ({
                        ...prev,
                        ownedVehicles: prev.ownedVehicles.map((x) =>
                          x.id === v.id ? { ...x, serviceHealth: 100, hp: x.maxHp, lastServicedDay: prev.day } : x
                        ),
                      }));
                      pushToast(`🔧 ${v.name} fully serviced & repaired to 100%!`, 'green', '🔧');
                    }}
                    className="p-2 rounded-xl border bg-amber-50 border-amber-200 text-left cursor-pointer"
                  >
                    <div className="font-black text-slate-900">Service</div>
                    <div className="text-amber-800 font-bold">Full £45</div>
                  </button>
                </div>

                {/* Parking Controls: Home Private Bay / Public Car Garage / Curb */}
                {v.delivered && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      onClick={() => {
                        updateState((prev) => ({
                          ...prev,
                          ownedVehicles: prev.ownedVehicles.map((x) =>
                            x.id === v.id
                              ? { ...x, parkedAt: 'home_bay', x: homeBuilding.x + homeBuilding.w / 2 + 1.65, z: homeBuilding.z, heading: 0 }
                              : x
                          ),
                        }));
                        pushToast(`🅿️ Parked ${v.name} in your private home bay!`, 'green', '🏠');
                      }}
                      className="py-2 px-1.5 rounded-xl bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Home Bay
                    </button>
                    <button
                      onClick={() => {
                        if (!garageBuilding) return;
                        updateState((prev) => ({
                          ...prev,
                          publicGarage: {
                            ...prev.publicGarage,
                            parkedVehicleIds: Array.from(new Set([...prev.publicGarage.parkedVehicleIds, v.id])),
                          },
                          ownedVehicles: prev.ownedVehicles.map((x) =>
                            x.id === v.id
                              ? { ...x, parkedAt: 'public_garage', x: garageBuilding.doorX, z: garageBuilding.doorZ, heading: Math.PI / 2 }
                              : x
                          ),
                        }));
                        pushToast(`🅿️ Parked ${v.name} safely in Kindlewick Public Car Garage!`, 'green', '🅿️');
                      }}
                      className="py-2 px-1.5 rounded-xl bg-blue-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Public Garage
                    </button>
                    <button
                      onClick={() => {
                        updateState((prev) => ({
                          ...prev,
                          ownedVehicles: prev.ownedVehicles.map((x) =>
                            x.id === v.id ? { ...x, parkedAt: 'curb', x: prev.playerPos.x + 2.2, z: prev.playerPos.z } : x
                          ),
                        }));
                        pushToast(`🚗 Brought ${v.name} right beside you!`, 'green', '🚗');
                      }}
                      className="py-2 px-1.5 rounded-xl bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Summon Here
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    );
  }

  if (appId === 'home') {
    const comfort = calculateHomeComfort(state);
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-1.5">
          <p className="font-extrabold text-base flex items-center gap-1.5"><Home className="w-4 h-4 text-[#22543d]" /> {state.currentHomeAddress}</p>
          <p className="text-xs text-[#b45309] font-extrabold">Comfort rating: {comfort.toFixed(1)} / 5.0 ★</p>
          <p className="text-xs text-[#4b5563]">Rent: {formatGBP(state.weeklyRent)}/wk · Electric meter: {state.hasDirectDebitElectric ? 'Direct Debit' : formatGBP(state.electricMeter)}</p>
          <p className="text-xs text-[#4b5563]">Wheelie bin: {state.wheelieBinOut ? 'Out by the kerb ✓' : 'By the front step'}</p>
        </div>
        <button
          onClick={() => {
            onTeleportTo(state.currentHomeId);
            onClosePhone();
          }}
          className="w-full py-3 rounded-xl bg-[#22543d] text-white font-extrabold text-xs cursor-pointer"
        >
          Head straight home
        </button>
      </div>
    );
  }

  if (appId === 'pets') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-3 border border-[#d6cfc0] flex justify-between text-xs font-bold">
          <span>Food: {state.petSupplies.food}</span>
          <span>Bedding: {state.petSupplies.bedding}</span>
          <span>Treats: {state.petSupplies.treats}</span>
        </div>
        {state.pets.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 border border-[#d6cfc0] text-center space-y-2">
            <PawPrint className="w-8 h-8 text-[#4d7c0f] mx-auto" />
            <p className="font-extrabold">No pets yet</p>
            <p className="text-xs text-[#64748b]">Visit Sheila at Hutch &amp; Hay on the High Street to adopt a hamster, guinea pig, rabbit, or budgie!</p>
          </div>
        ) : (
          state.pets.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
              <div className="flex justify-between">
                <p className="font-extrabold">{p.name} ({p.species})</p>
                <span className="text-xs font-bold text-[#c9332b]">♥ {p.hearts}</span>
              </div>
              <p className="text-[11px] text-[#64748b]">
                Food {Math.round(p.food)}% · Water {Math.round(p.water)}% · Clean {Math.round(p.clean)}% · Fuss {Math.round(p.fuss)}%
              </p>
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    pets: prev.pets.map((x) =>
                      x.id === p.id ? { ...x, food: 100, water: 100, clean: 100, fuss: 100, hearts: Math.min(10, x.hearts + 1) } : x
                    ),
                  }));
                  pushToast(`Fed, watered, cleaned & fussed ${p.name}!`, 'green', '🐹');
                }}
                className="w-full py-2 rounded-xl bg-[#4d7c0f] text-white text-xs font-bold cursor-pointer"
              >
                Feed, Water, Clean &amp; Fuss
              </button>
            </div>
          ))
        )}
      </div>
    );
  }

  if (appId === 'goals') {
    return (
      <div className="p-4 space-y-2.5 text-sm">
        <p className="text-xs font-extrabold uppercase text-[#525b66]">
          Kindlewick Goals ({state.goalsDone.length} / {GOALS_LIST.length})
        </p>
        {GOALS_LIST.map((g) => {
          const done = state.goalsDone.includes(g.id);
          return (
            <div key={g.id} className={`rounded-2xl p-3 border ${done ? 'bg-[#eef6f1] border-[#22543d]/40' : 'bg-white border-[#d6cfc0]'}`}>
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-xs text-[#1a1f24]">{g.title}</p>
                {done && <Check className="w-4 h-4 text-[#22543d]" />}
              </div>
              <p className="text-[11px] text-[#4b5563] mt-0.5">{g.desc}</p>
              <p className="text-[10px] font-bold text-[#b45309] mt-1">Reward: {g.reward}</p>
            </div>
          );
        })}
      </div>
    );
  }

  if (appId === 'finds') {
    return (
      <div className="p-4 space-y-2.5 text-sm">
        <p className="text-xs font-extrabold uppercase text-[#525b66]">
          Finds Collection ({state.findsFound.length} / {FINDS_LIST.length})
        </p>
        <div className="grid grid-cols-2 gap-2">
          {FINDS_LIST.map((f) => {
            const got = state.findsFound.includes(f.id);
            return (
              <div key={f.id} className={`rounded-xl p-2.5 border text-xs ${got ? 'bg-white border-[#eab308]' : 'bg-[#ebe5d8]/60 border-transparent opacity-65'}`}>
                <p className="font-extrabold text-[#1a1f24]">{got ? f.name : '???'}</p>
                <p className="text-[10px] text-[#64748b]">{got ? f.note : `Season: ${f.season}`}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (appId === 'camera') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <button
          onClick={onCapturePhoto}
          className="w-full py-3.5 rounded-2xl bg-[#22543d] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow"
        >
          <Camera className="w-5 h-5" /> Snap a photo of Kindlewick
        </button>
        <p className="text-xs font-extrabold uppercase text-[#525b66]">Camera Roll ({state.photos.length})</p>
        <div className="grid grid-cols-2 gap-2">
          {state.photos.map((ph) => (
            <div key={ph.id} className="bg-white rounded-xl overflow-hidden border border-[#d6cfc0]">
              <img src={ph.dataUrl} alt={ph.caption} className="w-full h-24 object-cover" />
              <p className="p-1.5 text-[10px] font-bold text-[#4b5563] truncate">Day {ph.day} · {ph.caption}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (appId === 'me') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-1">
          <p className="font-extrabold text-lg flex items-center gap-2"><User className="w-5 h-5 text-[#22543d]" /> {state.character.name}</p>
          <p className="text-xs text-[#64748b]">{state.character.pronouns} · {state.currentHomeAddress}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]"><p className="text-[#64748b]">Total earned</p><p className="font-extrabold text-[#22543d]">{formatGBP(state.totalEarnedEver)}</p></div>
          <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]"><p className="text-[#64748b]">Goals done</p><p className="font-extrabold">{state.goalsDone.length}/23</p></div>
          <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]"><p className="text-[#64748b]">Finds</p><p className="font-extrabold">{state.findsFound.length}/30</p></div>
          <div className="bg-white rounded-xl p-3 border border-[#d6cfc0]"><p className="text-[#64748b]">Quiz wins</p><p className="font-extrabold">{state.quizWins}</p></div>
        </div>
      </div>
    );
  }

  if (appId === 'council') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#1e3a5f] text-white rounded-2xl p-4">
          <Building2 className="w-5 h-5 mb-1" />
          <p className="font-extrabold text-base">Borough of Kindlewick Council</p>
          <p className="text-xs text-white/80">Bin collections, roadworks &amp; local notices</p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2 text-xs">
          <p><strong>Bin Day:</strong> Every Thursday at 08:00. Put your wheelie bin out from Wednesday 12:00.</p>
          <p><strong>Roadworks:</strong> {state.roadworksStage === 0 ? 'All roads currently clear.' : 'Temporary works active — X7 diverts to Mill Road.'}</p>
          <p><strong>Victoria Park Market:</strong> Every Saturday 09:00–16:00.</p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. HANDBOOK APP (Searchable 8 Chapters)
  // =========================================================================
  if (appId === 'handbook') {
    const q = handbookQuery.trim().toLowerCase();
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={handbookQuery}
            onChange={(e) => setHandbookQuery(e.target.value)}
            placeholder="Search the Kindlewick Handbook..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#d6cfc0] text-xs font-bold"
          />
        </div>
        {HANDBOOK_CHAPTERS.map((ch) => {
          const arts = ch.articles.filter(
            (a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
          );
          if (arts.length === 0) return null;
          return (
            <div key={ch.id} className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525b66] flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" /> {ch.title}
              </p>
              {arts.map((art) => {
                const isOpen = openArticleId === art.id;
                return (
                  <button
                    key={art.id}
                    onClick={() => setOpenArticleId(isOpen ? null : art.id)}
                    className="w-full bg-white rounded-xl p-3 border border-[#d6cfc0] text-left cursor-pointer"
                  >
                    <p className="font-extrabold text-xs text-[#1a1f24]">{art.title}</p>
                    <p className="text-[11px] text-[#64748b]">{art.subtitle}</p>
                    {isOpen && <p className="text-xs text-[#2c333a] mt-2 pt-2 border-t border-[#ebe5d8] leading-relaxed">{art.body}</p>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }

  // =========================================================================
  // 9. DOCK APP: JOBS (11 Playable + 2 Coming Soon + Double-Tap Leave)
  // =========================================================================
  if (appId === 'jobs') {
    const hasPan = state.idWallet.pan.issued;
    return (
      <div className="p-4 space-y-2.5 text-sm">
        {/* PAN Card Requirement Banner */}
        <div className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${hasPan ? 'bg-sky-50 border-sky-200' : 'bg-amber-50 border-amber-300'}`}>
          <div>
            <p className="text-xs font-extrabold text-slate-900">
              {hasPan ? `PAN Tax ID Verified · ${state.idWallet.pan.number}` : 'PAN Card Required for Employment'}
            </p>
            <p className="text-[11px] text-slate-600">
              {hasPan ? 'You are cleared to work all paid Kindlewick shifts.' : 'Get your Aadhaar & PAN Card in ID Wallet to start paid shifts.'}
            </p>
          </div>
          {!hasPan && (
            <button
              onClick={() => openAppSafe('id_wallet')}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-sky-700 text-white text-[10px] font-bold cursor-pointer"
            >
              Get PAN
            </button>
          )}
        </div>
        <p className="text-xs text-[#4b5563]">Tap any workplace to set GPS directions, or double-tap &ldquo;Leave this job&rdquo; (your rank is always kept).</p>
        {JOB_DEFINITIONS.map((j) => {
          const prog = state.jobs[j.id];
          const rankName = j.ranks[prog?.rankIndex || 0] || j.ranks[0];
          return (
            <div key={j.id} className={`rounded-2xl p-3.5 border space-y-2 ${j.comingSoon ? 'bg-[#ebe5d8]/60 border-transparent opacity-75' : 'bg-white border-[#d6cfc0]'}`}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-extrabold text-xs text-[#1a1f24] flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#22543d]" /> {j.title} · {j.employer}
                  </p>
                  <p className="text-[11px] text-[#64748b]">{j.hoursLabel}</p>
                </div>
                <span className="text-[11px] font-extrabold text-[#22543d] text-right">{j.payLabel}</span>
              </div>
              <p className="text-[11px] text-[#4b5563]">{j.description}</p>
              {!j.comingSoon && (
                <div className="flex items-center justify-between pt-1 gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eef6f1] text-[#22543d]">
                    {rankName} · {prog?.shiftsDone || 0} shifts
                  </span>
                  <div className="flex gap-1.5">
                    {prog?.hired && (
                      <button
                        onClick={() => {
                          if (leaveConfirmId === j.id) {
                            updateState((prev) => ({
                              ...prev,
                              jobs: { ...prev.jobs, [j.id]: { ...prev.jobs[j.id], hired: false } },
                            }));
                            setLeaveConfirmId(null);
                            pushToast(`Left ${j.employer} — your ${rankName} rank is kept.`, 'charcoal');
                          } else {
                            setLeaveConfirmId(j.id);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#fee2e2] text-[#b91c1c] text-[10px] font-bold cursor-pointer"
                      >
                        {leaveConfirmId === j.id ? 'Tap again to leave' : 'Leave this job'}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        updateState((prev) => ({ ...prev, gpsTargetId: j.buildingId, onboardingStep: Math.max(prev.onboardingStep, 4) }));
                        pushToast(`Directions set to ${j.employer}!`, 'green', '🧭');
                        onClosePhone();
                      }}
                      className="px-3 py-1 rounded-lg bg-[#22543d] text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      Directions
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // =========================================================================
  // 10. DOCK APP: INTERACTIVE 2D MAP (Pan/Zoom + Clickable Pins + GPS)
  // =========================================================================
  if (appId === 'map') {
    const toMapPct = (x: number, z: number) => ({
      left: `${((x + 68) / 136) * 100}%`,
      top: `${((z + 58) / 116) * 100}%`,
    });
    const playerDot = toMapPct(state.playerPos.x, state.playerPos.z);

    return (
      <div className="p-3.5 space-y-3 text-sm">
        {/* Interactive pan/zoom Kindlewick town map */}
        <div className="relative h-60 rounded-2xl overflow-hidden bg-[#b7d39c] border-2 border-[#d6cfc0] select-none">
          <div
            className="absolute inset-0 transition-transform"
            style={{ transform: `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapZoom})` }}
          >
            {/* Roads */}
            <div className="absolute left-0 right-0 h-3 bg-[#eab308]" style={{ top: '50%' }} />
            <div className="absolute left-0 right-0 h-2 bg-[#94a3b8]" style={{ top: '27%' }} />
            <div className="absolute left-0 right-0 h-2 bg-[#94a3b8]" style={{ top: '74%' }} />
            <div className="absolute top-0 bottom-0 w-2 bg-[#94a3b8]" style={{ left: '29%' }} />
            <div className="absolute top-0 bottom-0 w-2 bg-[#94a3b8]" style={{ left: '50%' }} />
            <div className="absolute top-0 bottom-0 w-2 bg-[#94a3b8]" style={{ left: '70%' }} />
            {/* Railway */}
            <div className="absolute left-0 right-0 h-1.5 bg-[#334155]" style={{ top: '12%' }} />

            {/* Building Pins */}
            {TOWN_BUILDINGS.map((b) => {
              const pos = toMapPct(b.x, b.z);
              const isTarget = state.gpsTargetId === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    updateState((prev) => ({ ...prev, gpsTargetId: b.id }));
                    pushToast(`GPS set to ${b.name}!`, 'green', '📍');
                  }}
                  title={b.name}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow cursor-pointer ${
                    isTarget ? 'ring-2 ring-[#eab308] scale-125' : ''
                  }`}
                  style={{ left: pos.left, top: pos.top, backgroundColor: b.mapColor }}
                />
              );
            })}

            {/* Player Red Dot */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#c9332b] border-2 border-white shadow-lg"
              style={{ left: playerDot.left, top: playerDot.top }}
            />
          </div>

          {/* Map Zoom Controls */}
          <div className="absolute right-2 bottom-2 flex flex-col gap-1">
            <button onClick={() => setMapZoom((z) => Math.min(2.2, z + 0.25))} className="w-7 h-7 rounded-lg bg-white shadow flex items-center justify-center cursor-pointer"><ZoomIn className="w-3.5 h-3.5" /></button>
            <button onClick={() => setMapZoom((z) => Math.max(0.85, z - 0.25))} className="w-7 h-7 rounded-lg bg-white shadow flex items-center justify-center cursor-pointer"><ZoomOut className="w-3.5 h-3.5" /></button>
          </div>
          <span className="absolute top-2 right-2 text-[11px] font-extrabold italic text-[#1e3a5f] bg-white/75 px-2 py-0.5 rounded">Kindlewick</span>
        </div>

        {/* Pan pad & list */}
        <div className="flex justify-center gap-1.5 text-[10px]">
          <button onClick={() => setMapPan((p) => ({ ...p, x: p.x + 24 }))} className="px-2 py-1 bg-white rounded border cursor-pointer">◀</button>
          <button onClick={() => setMapPan((p) => ({ ...p, y: p.y + 24 }))} className="px-2 py-1 bg-white rounded border cursor-pointer">▲</button>
          <button onClick={() => setMapPan((p) => ({ ...p, y: p.y - 24 }))} className="px-2 py-1 bg-white rounded border cursor-pointer">▼</button>
          <button onClick={() => setMapPan((p) => ({ ...p, x: p.x - 24 }))} className="px-2 py-1 bg-white rounded border cursor-pointer">▶</button>
        </div>

        <p className="text-xs font-extrabold uppercase text-[#525b66]">Where to? (Tap for GPS)</p>
        <div className="space-y-1.5">
          {TOWN_BUILDINGS.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                updateState((prev) => ({ ...prev, gpsTargetId: b.id }));
                pushToast(`GPS set to ${b.name}!`, 'green', '🧭');
                onClosePhone();
              }}
              className="w-full p-2.5 rounded-xl bg-white border border-[#d6cfc0] flex items-center justify-between text-left cursor-pointer"
            >
              <div>
                <p className="font-extrabold text-xs text-[#1a1f24] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" style={{ color: b.mapColor }} /> {b.name}
                </p>
                <p className="text-[10px] text-[#64748b]">{b.subtitle || b.address}</p>
              </div>
              <Navigation className="w-3.5 h-3.5 text-[#22543d]" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 11. DOCK APP: NATTER (Family / Kindlewick / DMs / Borrow from Mum)
  // =========================================================================
  if (appId === 'natter') {
    const activeThread = state.natterThreads.find((t) => t.id === activeThreadId);
    if (activeThread) {
      const handleQuickReply = (label: string, action: string) => {
        soundEngine.playClick();
        let botReply = 'Lovely stuff, see you soon!';
        let botSender = activeThread.name.split(' ')[0];

        if (action === 'borrow_mum') {
          if (state.day - state.lastMumBorrowDay < 7) {
            botReply = "I only lent you £25 a few days ago love — ask me again next week!";
          } else {
            adjustMoney(25, 'Borrowed £25 from Mum');
            updateState((prev) => ({ ...prev, mumDebt: prev.mumDebt + 25, lastMumBorrowDay: prev.day }));
            botReply = "Sent £25 straight over to your bank love. Look after yourself! ❤️";
          }
          botSender = 'Mum';
        } else if (action === 'accept_biscuit') {
          updateState((prev) => ({
            ...prev,
            activeFavour: {
              id: `fav_${Date.now()}`,
              neighbourId: 'bev',
              type: 'feed_biscuit',
              title: 'Feed Biscuit at 9 Station Rd',
              step: 'accepted',
              reward: 12,
              expiresDay: prev.day + 1,
            },
            gpsTargetId: 'nb_bev',
          }));
          botSender = 'Bev';
          botReply = "You're a lifesaver! Pop to 9 Station Road between 17:00 and 23:00 — £12 on the mat for you.";
        } else if (action === 'ask_maureen_favour') {
          updateState((prev) => ({
            ...prev,
            activeFavour: {
              id: `fav_m_${Date.now()}`,
              neighbourId: 'maureen',
              type: 'milk_run',
              title: 'Pop round to Maureen (No. 11)',
              step: 'accepted',
              reward: 8,
              expiresDay: prev.day + 1,
            },
          }));
          botSender = 'Maureen';
          botReply = "Ooh yes please love, knock on No. 11 when you're passing!";
        } else if (action === 'reply_smoke_alarm') {
          botSender = 'Dad';
          botReply = 'GOOD. CHECK THE STOP COCK UNDER THE SINK TOO.';
        }

        updateState((prev) => ({
          ...prev,
          natterThreads: prev.natterThreads.map((th) =>
            th.id === activeThread.id
              ? {
                  ...th,
                  unread: 0,
                  messages: [
                    ...th.messages,
                    { id: `me_${Date.now()}`, sender: prev.character.name, text: label, time: formatTime(prev.hour, prev.minute), isMe: true },
                    { id: `bot_${Date.now() + 1}`, sender: botSender, text: botReply, time: formatTime(prev.hour, prev.minute) },
                  ],
                }
              : th
          ),
        }));
      };

      const latestReplies = [...activeThread.messages].reverse().find((m) => m.quickReplies?.length)?.quickReplies;

      return (
        <div className="p-3.5 space-y-3 text-sm">
          <button onClick={() => setActiveThreadId(null)} className="text-xs font-extrabold text-[#22543d] cursor-pointer">
            ← All chats
          </button>
          <p className="font-extrabold text-base text-[#1a1f24]">{activeThread.name}</p>
          <div className="space-y-2">
            {activeThread.messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.isMe ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${m.isMe ? 'bg-[#22543d] text-white' : 'bg-white border border-[#d6cfc0] text-[#1a1f24]'}`}>
                  {!m.isMe && <p className="text-[10px] font-extrabold text-[#64748b] mb-0.5">{m.sender}</p>}
                  <p>{m.text}</p>
                  <p className="text-[9px] opacity-65 text-right mt-0.5">{m.time}</p>
                </div>
              </div>
            ))}
          </div>

          {latestReplies && (
            <div className="pt-2 space-y-1.5">
              {latestReplies.map((qr) => (
                <button
                  key={qr.label}
                  onClick={() => handleQuickReply(qr.label, qr.action)}
                  className="w-full py-2 px-3 rounded-xl bg-[#eef6f1] border border-[#22543d]/30 text-[#22543d] font-bold text-xs cursor-pointer"
                >
                  {qr.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="p-4 space-y-2 text-sm">
        {state.natterThreads.map((th) => {
          const last = th.messages[th.messages.length - 1];
          return (
            <button
              key={th.id}
              onClick={() => {
                setActiveThreadId(th.id);
                updateState((prev) => ({
                  ...prev,
                  natterThreads: prev.natterThreads.map((x) => (x.id === th.id ? { ...x, unread: 0 } : x)),
                }));
              }}
              className="w-full p-3 rounded-2xl bg-white border border-[#d6cfc0] flex items-center gap-3 text-left cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full text-white font-extrabold flex items-center justify-center shrink-0" style={{ backgroundColor: th.avatarBg }}>
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between">
                  <p className="font-extrabold text-xs text-[#1a1f24]">{th.name}</p>
                  {th.unread > 0 && <span className="px-1.5 py-0.5 rounded-full bg-[#c9332b] text-white text-[10px] font-bold">{th.unread}</span>}
                </div>
                <p className="text-[11px] text-[#64748b] truncate">{last?.text}</p>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  // =========================================================================
  // 12. DOCK APP: SETTINGS (Theme, Wallpaper, Lock Screen, Keyboard Controls, Seasons, Sound, Save)
  // =========================================================================
  const WALLPAPERS = [
    { name: 'Kettle Forest', css: 'linear-gradient(155deg, #1b4332 0%, #2d6a4f 45%, #0f172a 100%)' },
    { name: 'Midnight Aurora', css: 'linear-gradient(155deg, #0f172a 0%, #1e3a8a 52%, #312e81 100%)' },
    { name: 'Sunset Coast', css: 'linear-gradient(155deg, #f97316 0%, #be123c 55%, #4c1d95 100%)' },
    { name: 'Ocean Breeze', css: 'linear-gradient(155deg, #0284c7 0%, #0f766e 55%, #134e4a 100%)' },
    { name: 'Rose Velvet', css: 'linear-gradient(155deg, #9d174d 0%, #701a75 55%, #1e1b4b 100%)' },
    { name: 'Golden Moor', css: 'linear-gradient(155deg, #d97706 0%, #92400e 52%, #1c1917 100%)' },
    { name: 'Royal Indigo', css: 'linear-gradient(155deg, #4f46e5 0%, #3730a3 55%, #0f172a 100%)' },
    { name: 'Slate Mono', css: 'linear-gradient(155deg, #334155 0%, #1e293b 55%, #09090b 100%)' },
  ];

  const PHONE_THEMES: { id: 'cream' | 'midnight' | 'sage' | 'rose' | 'indigo' | 'sunset'; label: string; dot: string }[] = [
    { id: 'cream', label: 'Cream', dot: '#f3ede0' },
    { id: 'midnight', label: 'Midnight', dot: '#1e293b' },
    { id: 'sage', label: 'Sage', dot: '#2d6a4f' },
    { id: 'rose', label: 'Rose', dot: '#be185d' },
    { id: 'indigo', label: 'Indigo', dot: '#4338ca' },
    { id: 'sunset', label: 'Sunset', dot: '#ea580c' },
  ];

  return (
    <div className="p-4 space-y-3 text-sm">
      {/* Phone Wallpaper & Theme */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-3 text-xs">
        <p className="font-extrabold uppercase text-[#525b66]">Phone Wallpaper &amp; Theme</p>
        <div className="grid grid-cols-4 gap-2">
          {WALLPAPERS.map((wp) => {
            const active = state.settings.wallpaper === wp.css;
            return (
              <button
                key={wp.name}
                type="button"
                onClick={() => {
                  updateState((p) => ({ ...p, settings: { ...p.settings, wallpaper: wp.css } }));
                  pushToast(`Wallpaper set to ${wp.name}`, 'green', '🖼️');
                }}
                className={`h-11 rounded-xl border-2 transition relative overflow-hidden cursor-pointer ${
                  active ? 'border-[#22543d] ring-2 ring-[#22543d]/30 scale-[1.03]' : 'border-black/10'
                }`}
                style={{ background: wp.css }}
                title={wp.name}
              >
                {active && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white text-[10px] font-black">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-[#64748b] mb-1.5">Interface Theme</p>
          <div className="grid grid-cols-3 gap-1.5">
            {PHONE_THEMES.map((t) => {
              const selected = (state.settings.phoneTheme || 'cream') === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    updateState((p) => ({ ...p, settings: { ...p.settings, phoneTheme: t.id } }));
                    pushToast(`Phone theme switched to ${t.label}`, 'green', '🎨');
                  }}
                  className={`py-1.5 px-2 rounded-xl font-bold flex items-center gap-1.5 justify-center cursor-pointer border ${
                    selected ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-[#f4efe4] text-[#1a1f24] border-[#d6cfc0]'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: t.dot }} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lock Screen & Passcode Security */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2.5 text-xs">
        <p className="font-extrabold uppercase text-[#525b66]">Lock Screen &amp; Passcode</p>
        <label className="flex items-center justify-between">
          <span className="font-semibold">Slide-to-unlock lock screen</span>
          <input
            type="checkbox"
            checked={state.settings.lockScreenEnabled !== false}
            onChange={(e) =>
              updateState((p) => ({ ...p, settings: { ...p.settings, lockScreenEnabled: e.target.checked } }))
            }
          />
        </label>
        <label className="flex items-center justify-between">
          <span className="font-semibold">Require 4-digit PIN passcode</span>
          <input
            type="checkbox"
            checked={!!state.settings.passcodeEnabled}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  lockScreenEnabled: e.target.checked ? true : p.settings.lockScreenEnabled,
                  passcodeEnabled: e.target.checked,
                  passcode: p.settings.passcode || '1234',
                },
              }))
            }
          />
        </label>
        {state.settings.passcodeEnabled && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#ebe5d8]">
            <span className="text-[11px] text-[#525b66] font-bold">4-Digit PIN</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={state.settings.passcode || '1234'}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                updateState((p) => ({ ...p, settings: { ...p.settings, passcode: digits } }));
              }}
              placeholder="1234"
              className="w-24 text-center font-mono font-black tracking-widest px-2.5 py-1.5 rounded-xl bg-[#f7f5ef] border border-[#d6cfc0]"
            />
          </div>
        )}
      </div>

      {/* Keyboard Controls Reference */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2 text-xs">
        <p className="font-extrabold uppercase text-[#525b66]">Keyboard Controls</p>
        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          {[
            ['W A S D / Arrows', 'Walk around or steer vehicle'],
            ['Shift', 'Sprint on foot / boost speed'],
            ['E  or  Space', 'Enter doors, talk to NPCs & interact'],
            ['Q  /  R', 'Rotate isometric camera left / right'],
            ['Mouse Wheel', 'Zoom camera in and out'],
            ['Tab  or  P', 'Open or close your smartphone'],
            ['B', 'Open Home Furniture decorator (indoors)'],
            ['Esc', 'Close active modal or phone'],
          ].map(([keyCap, desc]) => (
            <div key={keyCap} className="flex items-center justify-between gap-2 py-1 border-b border-[#f0ebe0] last:border-b-0">
              <span className="px-2 py-0.5 rounded-md bg-[#1e293b] text-white font-mono text-[10px] font-bold shrink-0">
                {keyCap}
              </span>
              <span className="text-[#475569] font-semibold text-right">{desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Graphics, FPS & Shadows Settings */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <p className="font-extrabold uppercase text-[#525b66]">Graphics &amp; Performance</p>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e9f5ee] text-[#22543d]">
            {state.settings.graphicsQuality} · {state.settings.frameRate} FPS
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#374151]">
            <span>Graphics Quality</span>
            <span className="text-[10px] text-[#64748b] font-normal">
              {state.settings.graphicsQuality === 'Ultra'
                ? 'Max sharpness & lighting'
                : state.settings.graphicsQuality === 'High'
                  ? 'Crisp textures & reflections'
                  : state.settings.graphicsQuality === 'Medium'
                    ? 'Balanced detail'
                    : 'Battery saver mode'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(['Low', 'Medium', 'High', 'Ultra'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    settings: {
                      ...p.settings,
                      graphicsQuality: q,
                      shadowsEnabled: q !== 'Low',
                      shadowQuality: q === 'Low' ? 'Off' : q === 'Medium' ? 'Soft' : 'High',
                    },
                  }))
                }
                className={`py-1.5 rounded-lg font-extrabold cursor-pointer transition ${
                  state.settings.graphicsQuality === q ? 'bg-[#22543d] text-white shadow-xs' : 'bg-[#ebe5d8] text-[#374151]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[#374151]">Frame Rate Target</span>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { fps: 30 as const, label: 'Smooth 30 FPS' },
              { fps: 60 as const, label: 'Crisp 60 FPS' },
            ]).map((opt) => (
              <button
                key={opt.fps}
                type="button"
                onClick={() => updateState((p) => ({ ...p, settings: { ...p.settings, frameRate: opt.fps } }))}
                className={`py-1.5 rounded-lg font-extrabold cursor-pointer transition ${
                  state.settings.frameRate === opt.fps ? 'bg-[#1e3a5f] text-white shadow-xs' : 'bg-[#ebe5d8] text-[#374151]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[#374151]">Dynamic Shadows</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['Off', 'Soft', 'High'] as const).map((sh) => {
              const currentSh = state.settings.shadowQuality ?? (state.settings.shadowsEnabled ? 'High' : 'Off');
              return (
                <button
                  key={sh}
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      settings: {
                        ...p.settings,
                        shadowQuality: sh,
                        shadowsEnabled: sh !== 'Off',
                      },
                    }))
                  }
                  className={`py-1.5 rounded-lg font-extrabold cursor-pointer transition ${
                    currentSh === sh ? 'bg-[#22543d] text-white shadow-xs' : 'bg-[#ebe5d8] text-[#374151]'
                  }`}
                >
                  {sh}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center justify-between pt-1 border-t border-[#f0ebe0]">
          <span className="font-semibold text-[#374151]">Traffic Signals &amp; e-Challan Fines</span>
          <input
            type="checkbox"
            checked={state.settings.trafficSignalsEnabled !== false}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                settings: { ...p.settings, trafficSignalsEnabled: e.target.checked },
              }))
            }
          />
        </label>
        <label className="flex items-center justify-between">
          <span className="font-semibold text-[#374151]">Show Street Citizens</span>
          <input
            type="checkbox"
            checked={state.settings.showPeople}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                settings: { ...p.settings, showPeople: e.target.checked },
              }))
            }
          />
        </label>
      </div>

      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2.5 text-xs">
        <p className="font-extrabold uppercase text-[#525b66] flex items-center gap-1"><Settings className="w-3.5 h-3.5" /> Touch &amp; Display</p>
        <div className="flex items-center justify-between">
          <span>Steering style</span>
          <div className="flex gap-1">
            {(['stick', 'wheel', 'buttons'] as SteeringStyle[]).map((st) => (
              <button
                key={st}
                onClick={() => updateState((p) => ({ ...p, settings: { ...p.settings, steeringStyle: st, steeringPicked: true } }))}
                className={`px-2 py-1 rounded-lg font-bold capitalize cursor-pointer ${state.settings.steeringStyle === st ? 'bg-[#22543d] text-white' : 'bg-[#ebe5d8]'}`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center justify-between">
          <span>Controls on the left</span>
          <input
            type="checkbox"
            checked={state.settings.controlsOnLeft}
            onChange={(e) => updateState((p) => ({ ...p, settings: { ...p.settings, controlsOnLeft: e.target.checked } }))}
          />
        </label>
        <label className="flex items-center justify-between">
          <span>24-hour clock</span>
          <input
            type="checkbox"
            checked={state.settings.clock24h}
            onChange={(e) => updateState((p) => ({ ...p, settings: { ...p.settings, clock24h: e.target.checked } }))}
          />
        </label>
        <label className="flex items-center justify-between">
          <span>Getting hungry</span>
          <input
            type="checkbox"
            checked={state.settings.gettingHungry}
            onChange={(e) => updateState((p) => ({ ...p, settings: { ...p.settings, gettingHungry: e.target.checked } }))}
          />
        </label>
        <label className="flex items-center justify-between">
          <span className="font-semibold text-[#166534]">Sandbox mode dropdown</span>
          <input
            type="checkbox"
            checked={state.settings.sandboxEnabled}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                gameMode: e.target.checked ? 'sandbox' : 'normal',
                settings: { ...p.settings, sandboxEnabled: e.target.checked },
                sandbox: { ...p.sandbox, stealthMode: false },
              }))
            }
          />
        </label>
      </div>

      {/* Dynamic Weather & Seasons */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <p className="font-extrabold uppercase text-[#525b66]">Seasons &amp; Climate</p>
          <span className="text-[10px] font-bold text-[#22543d] bg-[#e9f5ee] px-2 py-0.5 rounded-full">
            {state.season} · {state.weather}
          </span>
        </div>
        <label className="flex items-center justify-between">
          <span>Automatic seasonal shifts</span>
          <input
            type="checkbox"
            checked={!state.settings.pinnedSeason}
            onChange={(e) =>
              updateState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  seasonsByCalendar: false,
                  pinnedSeason: e.target.checked ? undefined : p.season,
                },
              }))
            }
          />
        </label>
        <div className="grid grid-cols-4 gap-1">
          {(['Spring', 'Summer', 'Autumn', 'Winter'] as Season[]).map((s) => (
            <button
              key={s}
              onClick={() => updateState((p) => ({ ...p, season: s, settings: { ...p.settings, seasonsByCalendar: false, pinnedSeason: s } }))}
              className={`py-1.5 rounded-lg font-bold cursor-pointer ${state.season === s ? 'bg-[#22543d] text-white' : 'bg-[#ebe5d8]'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Sound */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2 text-xs">
        <p className="font-extrabold uppercase text-[#525b66]">Sound</p>
        <label className="flex items-center justify-between">
          <span>Sound effects</span>
          <input
            type="checkbox"
            checked={state.settings.sfxEnabled}
            onChange={(e) => updateState((p) => ({ ...p, settings: { ...p.settings, sfxEnabled: e.target.checked } }))}
          />
        </label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={state.settings.masterVolume}
          onChange={(e) => updateState((p) => ({ ...p, settings: { ...p.settings, masterVolume: Number(e.target.value) } }))}
          className="w-full"
        />
      </div>

      {/* I'm Stuck + Export/Import Save */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          onClick={() => {
            onTeleportTo(state.currentHomeId);
            pushToast('Moved you safely outside your home!', 'green', '🧭');
            onClosePhone();
          }}
          className="py-2.5 rounded-xl bg-[#b45309] text-white font-extrabold cursor-pointer"
        >
          I&apos;m stuck (Free)
        </button>
        <button
          onClick={() => {
            const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `kettle-street-day-${state.day}.json`;
            a.click();
            URL.revokeObjectURL(url);
            pushToast('Exported your Kindlewick .json backup!', 'green', '💾');
          }}
          className="py-2.5 rounded-xl bg-[#1e3a5f] text-white font-extrabold flex items-center justify-center gap-1 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export JSON
        </button>
      </div>

      <label className="w-full py-2.5 rounded-xl bg-white border border-[#d6cfc0] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer">
        <Upload className="w-3.5 h-3.5" /> Import .json Save Backup
        <input
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
              try {
                const parsed = JSON.parse(String(reader.result));
                updateState((prev) => ({ ...prev, ...parsed, phase: 'playing' }));
                pushToast('Loaded your saved Kindlewick life!', 'green', '✅');
              } catch {
                pushToast('Invalid save JSON file.', 'red');
              }
            };
            reader.readAsText(f);
          }}
        />
      </label>

      {/* Redeem a Code */}
      <div className="flex gap-1.5 text-xs">
        <input
          value={redeemCode}
          onChange={(e) => setRedeemCode(e.target.value)}
          placeholder="Redeem a code (try KINDLEWICK or ABRA)"
          className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6cfc0] font-bold"
        />
        <button
          onClick={() => {
            const c = redeemCode.trim().toUpperCase();
            if (c === 'KINDLEWICK') {
              adjustMoney(100, 'Promo code: KINDLEWICK');
              pushToast('Redeemed KINDLEWICK: +£100!', 'green', '🎁');
            } else if (c === 'ABRA') {
              updateState((prev) => ({ ...prev, abraRescued: true }));
              pushToast("Abra the cat now visits your front doorstep!", 'green', '🐱');
            } else {
              pushToast('Code not recognised — try KINDLEWICK or ABRA.', 'charcoal');
            }
            setRedeemCode('');
          }}
          className="px-3.5 py-2 rounded-xl bg-[#22543d] text-white font-bold cursor-pointer"
        >
          Redeem
        </button>
      </div>
    </div>
  );
};
