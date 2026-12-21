import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Wrench,
  ChevronDown,
  ChevronUp,
  Sun,
  CloudRain,
  MapPin,
  Car,
  Briefcase,
  ShieldCheck,
  Crown,
  Sliders,
  Train,
  Zap,
  GripVertical,
  Clock,
  Wifi,
  TreePine,
  Flame,
  RotateCcw,
} from 'lucide-react';
import { BusinessPremises, BusinessTrade, GameState, Season, TrainModelId, Weather } from '../types/game';
import { FINDS_LIST, GOALS_LIST, TOWN_BUILDINGS, VEHICLE_BROCHURE } from '../data/worldData';
import { TRAIN_MODELS } from '../data/systemsData';
import { soundEngine } from '../audio/soundEngine';

interface SandboxMenuProps {
  state: GameState;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  teleportToBuilding: (id: string) => void;
  launchBusiness: (trade: BusinessTrade, premises: BusinessPremises, customName?: string, free?: boolean) => boolean;
  spawnVehicleNow: (modelId: string, colorIdx?: number, free?: boolean, taxUpfront?: boolean) => boolean;
  onFinishShiftNow: () => void;
  onSkipHours?: (hours: number) => void;
}

const TABS = [
  { id: 'Presets', label: 'Presets', icon: Crown },
  { id: 'Toggles', label: 'God Mode', icon: Sliders },
  { id: 'World', label: 'Time & Sky', icon: Sun },
  { id: 'Fleet', label: 'Cars & Rail', icon: Car },
  { id: 'Empire', label: 'Money & Biz', icon: Briefcase },
  { id: 'Teleport', label: 'Fast Travel', icon: MapPin },
] as const;

type TabId = (typeof TABS)[number]['id'];

const POS_STORAGE_KEY = 'kettle_sandbox_toggle_pos_v1';

function loadSavedPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.x === 'number' && typeof p.y === 'number') {
        return {
          x: Math.max(8, Math.min(window.innerWidth - 140, p.x)),
          y: Math.max(8, Math.min(window.innerHeight - 54, p.y)),
        };
      }
    }
  } catch {
    // ignore
  }
  return { x: 12, y: 112 };
}

export const SandboxMenu: React.FC<SandboxMenuProps> = ({
  state,
  updateState,
  adjustMoney,
  pushToast,
  teleportToBuilding,
  launchBusiness,
  spawnVehicleNow,
  onFinishShiftNow,
  onSkipHours,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabId>('Presets');
  const [pos, setPos] = useState<{ x: number; y: number }>(() => loadSavedPos());
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 12, origY: 112 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      const nx = Math.max(8, Math.min(window.innerWidth - 140, dragRef.current.origX + dx));
      const ny = Math.max(8, Math.min(window.innerHeight - 52, dragRef.current.origY + dy));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      setPos((cur) => {
        try {
          localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(cur));
        } catch {
          // ignore
        }
        return cur;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  if (!state.settings.sandboxEnabled || state.sandbox.stealthMode) {
    return null;
  }

  const handleTogglePointerDown = (e: React.PointerEvent) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleToggleClick = () => {
    if (dragRef.current.moved) return;
    soundEngine.playClick();
    setOpen((o) => !o);
  };

  const doSkipHours = (hrs: number) => {
    soundEngine.playClick();
    if (onSkipHours) {
      onSkipHours(hrs);
    } else {
      updateState((p) => {
        const totalH = p.hour + hrs;
        const addDays = Math.floor(totalH / 24);
        return { ...p, hour: totalH % 24, day: p.day + addDays };
      });
    }
    pushToast(`Skipped ahead +${hrs} hour${hrs > 1 ? 's' : ''}`, 'charcoal', '⏩');
  };

  const toggleFlag = (key: keyof GameState['sandbox']) => {
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      sandbox: { ...prev.sandbox, [key]: !prev.sandbox[key] },
    }));
  };

  const maxAllJobs = () => {
    updateState((prev) => {
      const next = { ...prev.jobs };
      Object.keys(next).forEach((k) => {
        next[k] = { ...next[k], hired: true, shiftsDone: Math.max(8, next[k].shiftsDone), rankIndex: 2 };
      });
      return { ...prev, jobs: next };
    });
    pushToast('All careers promoted to Senior Rank!', 'green', '⭐');
  };

  const applyPreset = (preset: 'mogul' | 'tycoon' | 'rail_fleet' | 'clean_max' | 'festive_pack' | 'kettlenet_now') => {
    soundEngine.playClick();
    if (preset === 'mogul') {
      adjustMoney(500000, 'Sandbox Studio · Billionaire Grant');
      updateState((p) => ({
        ...p,
        hasKeys: true,
        hasReference: true,
        onboardingStep: 4,
        creditScore: 950,
        creditStanding: 'Excellent',
        activeCardId: 'obsidian_infinity',
        creditCards: {
          ...p.creditCards,
          starter: { ...p.creditCards.starter, unlocked: true, balance: 0, statementBalance: 0, minimumDue: 0, frozen: false },
          silver: { ...p.creditCards.silver, unlocked: true, balance: 0, statementBalance: 0, minimumDue: 0, frozen: false },
          gold: { ...p.creditCards.gold, unlocked: true, balance: 0, statementBalance: 0, minimumDue: 0, frozen: false },
          obsidian_infinity: { ...p.creditCards.obsidian_infinity, unlocked: true, balance: 0, statementBalance: 0, minimumDue: 0, frozen: false },
        },
        idCardVerified18: true,
        idWallet: {
          aadhaar: { ...p.idWallet.aadhaar, issued: true, issuedDay: p.day },
          pan: { ...p.idWallet.pan, issued: true, issuedDay: p.day },
          drivingLicence: { ...p.idWallet.drivingLicence, issued: true, issuedDay: p.day },
          passport: { ...p.idWallet.passport, issued: true, issuedDay: p.day },
        },
      }));
      pushToast('Billionaire Mogul preset applied! £500K + Obsidian Infinity + All IDs + Reference!', 'green', '👑');
    } else if (preset === 'tycoon') {
      adjustMoney(250000, 'Sandbox Studio · Property Grant');
      updateState((p) => ({
        ...p,
        hasKeys: true,
        hasReference: true,
        onboardingStep: 4,
        electricMeter: 99,
        hasDirectDebitElectric: true,
        loans: [],
        mumDebt: 0,
        sandbox: { ...p.sandbox, freeShopping: true, open247: true },
      }));
      pushToast('Property Tycoon preset applied! Free Shopping + 24/7 Shops + Debt Free!', 'green', '🏢');
    } else if (preset === 'rail_fleet') {
      maxAllJobs();
      spawnVehicleNow('brannigan_moorland', 0, true, true);
      updateState((p) => ({
        ...p,
        hasBike: true,
        idWallet: {
          ...p.idWallet,
          drivingLicence: { ...p.idWallet.drivingLicence, issued: true, issuedDay: p.day },
        },
        ownedVehicles: p.ownedVehicles.map((v) => ({ ...v, hp: v.maxHp || 100 })),
      }));
      pushToast('Rail & Fleet Master unlocked! Brannigan 4x4 + All Jobs + Driving Licence!', 'green', '🚆');
    } else if (preset === 'festive_pack') {
      soundEngine.playFirework();
      updateState((p) => {
        const nextSt = p.furnitureStorage.map((s) => ({ ...s }));
        for (const id of ['xmas_tree_classic', 'xmas_tree_snow', 'xmas_santa_figure', 'xmas_fair_isle_rug']) {
          const ex = nextSt.find((i) => i.itemId === id);
          if (ex) ex.qty += 1;
          else nextSt.push({ itemId: id, qty: 1 });
        }
        const curCL = p.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
        return {
          ...p,
          season: 'Winter',
          weather: 'Snowy',
          calendarMonth: 12,
          calendarDay: 15,
          festiveOverride: 'christmas',
          furnitureStorage: nextSt,
          christmasLights: {
            ...curCL,
            ownedOutdoorItems: {
              ...curCL.ownedOutdoorItems,
              xmas_lights_door: (curCL.ownedOutdoorItems.xmas_lights_door || 0) + 1,
              xmas_lights_window: (curCL.ownedOutdoorItems.xmas_lights_window || 0) + 2,
              xmas_lights_gutter: (curCL.ownedOutdoorItems.xmas_lights_gutter || 0) + 1,
              xmas_motif_star: (curCL.ownedOutdoorItems.xmas_motif_star || 0) + 1,
              xmas_motif_noel: (curCL.ownedOutdoorItems.xmas_motif_noel || 0) + 1,
            },
          },
        };
      });
      pushToast('🎄 Winter Christmas Kit unlocked! Trees in storage & outdoor lights ready outside your front window!', 'green', '🎄');
    } else if (preset === 'kettlenet_now') {
      updateState((p) => {
        const hasRouterPlaced = p.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
        const nextSt = p.furnitureStorage.map((s) => ({ ...s }));
        if (!hasRouterPlaced && !nextSt.some((s) => s.itemId === 'kettlenet_router')) {
          nextSt.push({ itemId: 'kettlenet_router', qty: 1 });
        }
        return {
          ...p,
          kettlenetPlan: 'Superfast 500',
          furnitureStorage: nextSt,
          kettleNet: {
            ...p.kettleNet,
            planId: 'superfast_500',
            planName: 'Superfast 500',
            speedMbps: 500,
            monthlyRate: 32,
            paidUntilDay: p.day + 28,
            accountNumber: p.kettleNet.accountNumber || 'KN409129',
            routerDelivered: true,
            engineerVisitActive: false,
            status: hasRouterPlaced ? 'connected' : 'awaiting_router_placement',
          },
        };
      });
      pushToast('📶 Kettlenet Superfast 500 granted! Place the Kettlenet router inside your home to connect Wi-Fi.', 'green', '📶');
    } else {
      updateState((p) => ({
        ...p,
        energy: 100,
        hunger: 100,
        happiness: 100,
        health: 100,
        hygiene: 100,
        stress: 0,
        penaltyPoints: 0,
        bills: p.bills.map((b) => ({ ...b, status: 'paid' as const, lateFee: 0 })),
        mobilePlan: { ...p.mobilePlan, planId: 'unlimited_5g', planName: '5G Max 30d', daysLeft: 30, dataGbPerDay: 99, is5G: true },
      }));
      pushToast('Maxed all stats, healed 100% HP & cleared all bills!', 'green', '✨');
    }
  };

  const teleportCoords = (x: number, z: number, label: string, platform?: 1 | 2 | 3) => {
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      scene: 'outdoors',
      viewingPropertyId: null,
      vehicleMode: prev.vehicleMode === 'train' ? 'foot' : prev.vehicleMode,
      stationPlatform: platform ?? prev.stationPlatform,
      trainCab: { ...prev.trainCab, active: false, boarded: false },
      playerPos: { x, z, heading: 0 },
    }));
    pushToast(`Teleported to ${label}`, 'charcoal', '📍');
    setOpen(false);
  };

  const featuredLandmarks = [
    { id: 'victoria_park', label: 'Victoria Park' },
    { id: 'hopkins_lettings', label: 'Hopkins Lettings' },
    { id: 'grand_mall', label: 'Grand Mall' },
    { id: 'odeon_cinema', label: 'Grand Cinema' },
    { id: 'savile_boutique', label: 'Clothes Boutique' },
    { id: 'kettleby_station', label: 'Station Hall' },
    { id: 'tullys_motors', label: "Tully's Motors" },
    { id: 'kettleby_town_hall', label: 'Town Hall' },
    { id: 'kettleby_gym', label: 'Kindlewick Gym' },
    { id: 'kettleby_clinic', label: 'Medical Clinic' },
    { id: 'riverside_bistro', label: 'Riverside Bistro' },
    { id: 'cafe_rosa', label: 'Cafe Rosa' },
    { id: 'red_lion', label: 'The Red Lion' },
    { id: 'bus_garage', label: 'Bus Garage' },
    { id: 'public_garage', label: 'Public Garage' },
  ];

  // Clamp expanded panel cleanly inside viewport
  const panelWidth = Math.min(392, typeof window !== 'undefined' ? window.innerWidth - 16 : 380);
  const panelLeft = typeof window !== 'undefined' ? Math.max(8, Math.min(window.innerWidth - panelWidth - 8, pos.x)) : pos.x;
  const panelTop = typeof window !== 'undefined' ? Math.max(8, Math.min(window.innerHeight - 540, pos.y)) : pos.y;

  const calMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const calStr = `${state.calendarDay ?? 1} ${calMonthNames[(state.calendarMonth ?? 1) - 1] || 'Jan'}`;

  return (
    <div
      className="fixed z-30 pointer-events-auto select-none"
      style={{
        left: open ? `${panelLeft}px` : `${pos.x}px`,
        top: open ? `${panelTop}px` : `${pos.y}px`,
      }}
    >
      {!open ? (
        <button
          onPointerDown={handleTogglePointerDown}
          onClick={handleToggleClick}
          className="px-3 py-2 rounded-2xl bg-[#10261d]/95 hover:bg-[#173629] text-[#fbbf24] border border-[#fbbf24]/65 shadow-[0_10px_28px_rgba(0,0,0,0.45)] text-xs font-extrabold tracking-wide flex items-center gap-1.5 cursor-grab active:cursor-grabbing transition touch-none"
          title="Drag to move · Click to open Sandbox Studio"
        >
          <GripVertical className="w-3.5 h-3.5 text-[#fbbf24]/65 -ml-1" />
          <Wrench className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">SANDBOX</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-80" />
        </button>
      ) : (
        <div
          className="max-h-[78vh] bg-[#0c1218]/98 text-[#f8fafc] rounded-2xl border border-[#fbbf24]/45 shadow-[0_24px_64px_rgba(0,0,0,0.68)] flex flex-col overflow-hidden"
          style={{ width: `${panelWidth}px` }}
        >
          {/* Draggable Studio Header */}
          <div
            onPointerDown={handleTogglePointerDown}
            className="px-3.5 py-2.5 bg-gradient-to-r from-[#13231d] via-[#141f2a] to-[#111922] flex items-center justify-between border-b border-white/10 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#fbbf24] to-[#d97706] text-[#0e141b] flex items-center justify-center shadow">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-black tracking-wider text-[#fbbf24] uppercase leading-none flex items-center gap-1.5">
                  Kindlewick Sandbox
                  <span className="text-[9px] font-bold text-slate-400 normal-case">· Drag bar</span>
                </p>
                <p className="text-[10px] text-slate-300 font-semibold mt-0.5">
                  Day {state.day} ({calStr}) · {String(state.hour).padStart(2, '0')}:{String(Math.floor(state.minute)).padStart(2, '0')} · {state.weather}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  soundEngine.playClick();
                  const def = { x: 12, y: 112 };
                  setPos(def);
                  try {
                    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(def));
                  } catch {
                    // ignore
                  }
                }}
                className="w-7 h-7 rounded-xl bg-white/8 hover:bg-white/15 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                title="Reset toggle position"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  soundEngine.playClick();
                  setOpen(false);
                }}
                className="w-7 h-7 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
                title="Collapse Sandbox"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Command Ribbon (with +1 Hour Skip!) */}
          <div className="grid grid-cols-5 gap-1 p-2 bg-[#101820] border-b border-white/10 text-[10px] font-black">
            <button
              onClick={() => doSkipHours(1)}
              className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer flex items-center justify-center gap-0.5 shadow-sm"
              title="Skip forward 1 hour"
            >
              <Clock className="w-3 h-3" /> +1 HR
            </button>
            <button
              onClick={() => adjustMoney(100000, 'Sandbox +£100K')}
              className="py-2 rounded-xl bg-[#fbbf24] hover:bg-[#f59e0b] text-[#0e141b] cursor-pointer shadow-sm"
            >
              +£100K
            </button>
            <button
              onClick={() => applyPreset('clean_max')}
              className="py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer"
            >
              100%
            </button>
            <button
              onClick={onFinishShiftNow}
              className="py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white cursor-pointer"
            >
              SHIFT
            </button>
            <button
              onClick={() => {
                teleportToBuilding(state.currentHomeId);
                setOpen(false);
              }}
              className="py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
            >
              HOME
            </button>
          </div>

          {/* Segmented Tabs */}
          <div className="flex gap-1 overflow-x-auto p-2 bg-[#0a0f14] border-b border-white/10">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setTab(t.id);
                  }}
                  className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition ${
                    active ? 'bg-[#fbbf24] text-[#0e141b] shadow' : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="p-3 overflow-y-auto phone-scroll space-y-2.5 text-xs">
            {tab === 'Presets' && (
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  One-Click Starter Presets
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    onClick={() => applyPreset('mogul')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-amber-400/35 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-amber-300">👑 Billionaire Mogul</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">+£500K, Obsidian Infinity, all IDs &amp; Hopkins reference</p>
                    </div>
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => applyPreset('festive_pack')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-teal-400/35 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-teal-300">🎄 Christmas Trees &amp; Outdoor Lights Pack</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Snowy Dec 15 + trees in storage + outdoor facade lights</p>
                    </div>
                    <TreePine className="w-4 h-4 text-teal-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => applyPreset('kettlenet_now')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-purple-400/35 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-purple-300">📶 Instant Kettlenet 500 Mb + Router</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Grants Superfast 500 plan &amp; router furniture item</p>
                    </div>
                    <Wifi className="w-4 h-4 text-purple-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => applyPreset('tycoon')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-emerald-400/30 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-emerald-300">🏢 Property &amp; Shopping Tycoon</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">+£250K, Free Shopping, 24/7 Shops &amp; debt cleared</p>
                    </div>
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => applyPreset('rail_fleet')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-sky-400/30 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-sky-300">🚆 Rail &amp; Fleet Master</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Senior rank in every job, Driving Licence &amp; Brannigan 4×4</p>
                    </div>
                    <Train className="w-4 h-4 text-sky-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => applyPreset('clean_max')}
                    className="p-2.5 rounded-xl bg-[#16202b] hover:bg-[#1e2c3b] border border-white/12 text-left flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <p className="font-black text-white">✨ Max Needs, Heal &amp; Clean Record</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">100% HP/Energy/Hunger, 0 Stress, pay bills &amp; 5G SIM</p>
                    </div>
                    <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    onClick={() => {
                      updateState((p) => ({ ...p, findsFound: FINDS_LIST.map((f) => f.id) }));
                      pushToast('Unlocked all 30 Kindlewick Finds!', 'green');
                    }}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/14 font-bold cursor-pointer text-[11px]"
                  >
                    Unlock 30 Finds
                  </button>
                  <button
                    onClick={() => {
                      updateState((p) => ({ ...p, goalsDone: GOALS_LIST.map((g) => g.id) }));
                      pushToast('Completed all 23 Kindlewick Goals!', 'green');
                    }}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/14 font-bold cursor-pointer text-[11px]"
                  >
                    Unlock 23 Goals
                  </button>
                </div>
              </div>
            )}

            {tab === 'Toggles' && (
              <div className="space-y-1.5">
                {[
                  ['infiniteEnergy', 'Infinite Energy & No Hunger'],
                  ['freeShopping', 'Free Shopping (All Apps, Mall & Cars)'],
                  ['noRentOrPowerCuts', 'No Rent, Interest or Power Cuts'],
                  ['open247', 'All Shops & Venues Open 24/7'],
                  ['always5Star', 'Always 5★ Shifts & Rides'],
                  ['autoCarePets', 'Auto-Care All Pets'],
                  ['speedBoost2x', '2× Walk / Drive Speed'],
                  ['freezeClock', 'Freeze Game Clock'],
                  ['millionaireFloor', '£10,000 Minimum Bank Floor'],
                  ['autoMaxNeighbours', 'Auto-Max All Neighbours (10♥)'],
                  ['autoRefillMeter', 'Auto-Refill Electric Key Meter'],
                  ['stealthMode', 'Stealth Hide (3× tap top-left HUD to restore)'],
                ].map(([k, label]) => {
                  const key = k as keyof GameState['sandbox'];
                  const on = state.sandbox[key];
                  return (
                    <button
                      key={k}
                      onClick={() => toggleFlag(key)}
                      className="w-full px-3 py-2 rounded-xl bg-[#16202b] hover:bg-[#1e2c3a] border border-white/6 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="font-bold text-[11px]">{label}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          on ? 'bg-[#fbbf24] text-[#0e141b]' : 'bg-black/45 text-slate-400'
                        }`}
                      >
                        {on ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'World' && (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-[#16202b] border border-white/8">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase text-slate-400">Time Jump &amp; Clock</span>
                    <span className="font-mono font-black text-amber-300">
                      {String(state.hour).padStart(2, '0')}:{String(Math.floor(state.minute)).padStart(2, '0')} · {calStr}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                    <button
                      onClick={() => doSkipHours(1)}
                      className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] cursor-pointer"
                    >
                      +1 Hour
                    </button>
                    <button
                      onClick={() => doSkipHours(6)}
                      className="py-2 rounded-xl bg-indigo-800 hover:bg-indigo-700 text-white font-black text-[11px] cursor-pointer"
                    >
                      +6 Hours
                    </button>
                    <button
                      onClick={() => doSkipHours(24)}
                      className="py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-black text-[11px] cursor-pointer"
                    >
                      +1 Day
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23}
                    value={state.hour}
                    onChange={(e) => updateState((p) => ({ ...p, hour: Number(e.target.value), minute: 0 }))}
                    className="w-full accent-[#fbbf24] cursor-pointer"
                  />
                  <div className="grid grid-cols-4 gap-1.5 mt-2">
                    {[
                      { l: 'Dawn 06', h: 6 },
                      { l: 'Noon 13', h: 13 },
                      { l: 'Dusk 19', h: 19 },
                      { l: 'Night 22', h: 22 },
                    ].map((t) => (
                      <button
                        key={t.l}
                        onClick={() => updateState((p) => ({ ...p, hour: t.h, minute: 0 }))}
                        className="py-1.5 rounded-lg bg-white/10 hover:bg-white/18 font-bold text-[10px] cursor-pointer"
                      >
                        {t.l}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400 mb-1.5 flex items-center gap-1">
                    <CloudRain className="w-3 h-3" /> Weather Control
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Foggy', 'Snowy', 'Heatwave'] as Weather[]).map((w) => (
                      <button
                        key={w}
                        onClick={() => updateState((p) => ({ ...p, weather: w }))}
                        className={`py-1.5 rounded-xl font-bold text-[10px] cursor-pointer ${
                          state.weather === w ? 'bg-[#fbbf24] text-[#0e141b]' : 'bg-[#16202b] hover:bg-[#1e2c3a]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Seasons &amp; Town Events</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['Spring', 'Summer', 'Autumn', 'Winter'] as Season[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => updateState((p) => ({ ...p, season: s }))}
                        className={`py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${
                          state.season === s ? 'bg-[#fbbf24] text-[#0e141b]' : 'bg-[#16202b] hover:bg-[#1e2c3a]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <button
                      onClick={() => {
                        soundEngine.playFirework();
                        updateState((p) => ({
                          ...p,
                          season: 'Winter',
                          weather: 'Snowy',
                          calendarMonth: 12,
                          calendarDay: 18,
                          festiveOverride: 'christmas',
                        }));
                        pushToast('🎄 Christmas Season active (18 Dec, Snowy)! Christmas shop open & snowmen ready!', 'green', '🎄');
                      }}
                      className="p-2 rounded-xl bg-[#991b1b] hover:bg-[#b91c1c] font-bold cursor-pointer text-[11px]"
                    >
                      🎄 18 Dec Christmas
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playFirework();
                        updateState((p) => ({
                          ...p,
                          season: 'Autumn',
                          weather: 'Cloudy',
                          calendarMonth: 11,
                          calendarDay: 5,
                          festiveOverride: 'bonfire',
                          hour: 20,
                          minute: 30,
                        }));
                        pushToast('🔥 5 Nov Bonfire Night! Head to Victoria Park for the bonfire & fireworks!', 'green', '🎆');
                      }}
                      className="p-2 rounded-xl bg-[#b45309] hover:bg-[#d97706] font-bold cursor-pointer text-[11px] flex items-center justify-center gap-1"
                    >
                      <Flame className="w-3.5 h-3.5" /> 5 Nov Bonfire Night
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'Fleet' && (
              <div className="space-y-3">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Instant Vehicle Spawner</p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {VEHICLE_BROCHURE.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => spawnVehicleNow(v.id, 0, true, true)}
                        className="px-3 py-2 rounded-xl bg-[#16202b] hover:bg-[#1f2e3d] border border-white/8 flex items-center justify-between text-left cursor-pointer"
                      >
                        <div>
                          <p className="font-bold text-white">{v.name}</p>
                          <p className="text-[10px] text-slate-400">{v.category.toUpperCase()} · £{v.price.toLocaleString()}</p>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#fbbf24] text-[#0e141b] text-[10px] font-black">
                          SPAWN
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Active Train Cab Rolling Stock</p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {TRAIN_MODELS.map((tm) => {
                      const active = (state.selectedTrainModel || 'coastway_170') === tm.id;
                      return (
                        <button
                          key={tm.id}
                          onClick={() => {
                            soundEngine.playClick();
                            updateState((p) => ({ ...p, selectedTrainModel: tm.id as TrainModelId }));
                            pushToast(`Active rail unit set to ${tm.name}`, 'green', '🚆');
                          }}
                          className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-emerald-950 border-emerald-400 text-emerald-100'
                              : 'bg-[#16202b] border-white/8 hover:bg-[#1f2e3d]'
                          }`}
                        >
                          <div>
                            <p className="font-bold text-[11px]">{tm.name}</p>
                            <p className="text-[10px] text-slate-400">
                              Platform {tm.platform} · {tm.topSpeedMph} mph
                            </p>
                          </div>
                          <span className="text-[10px] font-black">{active ? 'SELECTED' : 'SELECT'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => {
                    updateState((p) => ({
                      ...p,
                      ownedVehicles: p.ownedVehicles.map((v) => ({ ...v, hp: v.maxHp || 100 })),
                    }));
                    pushToast('Repaired all vehicles to 100% HP!', 'green', '🔧');
                  }}
                  className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 font-extrabold cursor-pointer"
                >
                  🔧 Repair Entire Fleet (100% HP)
                </button>
              </div>
            )}

            {tab === 'Empire' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button onClick={() => adjustMoney(1000, 'Sandbox +£1K')} className="p-2 rounded-xl bg-[#16202b] font-bold cursor-pointer">+£1K</button>
                  <button onClick={() => adjustMoney(25000, 'Sandbox +£25K')} className="p-2 rounded-xl bg-[#16202b] font-bold cursor-pointer">+£25K</button>
                  <button onClick={() => adjustMoney(250000, 'Sandbox +£250K')} className="p-2 rounded-xl bg-[#fbbf24] text-[#0e141b] font-black cursor-pointer">+£250K</button>
                </div>

                <p className="text-[10px] uppercase text-slate-400 font-black">Instant Free Business Launch (High St)</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['bubble_tea', 'pizzeria', 'florist', 'pharmacy'] as BusinessTrade[]).map((tr) => (
                    <button
                      key={tr}
                      onClick={() => {
                        const defaultNames: Record<string, string> = {
                          bubble_tea: 'BOBA KETTLE',
                          pizzeria: 'KETTLE SLICE',
                          florist: 'BLOOM BY',
                          pharmacy: 'KETTLE CHEMIST',
                        };
                        launchBusiness(tr, 'high_street', defaultNames[tr], true);
                      }}
                      className="p-2 rounded-xl bg-[#16202b] hover:bg-[#1f2e3d] font-bold capitalize cursor-pointer"
                    >
                      Open {tr.replace('_', ' ')}
                    </button>
                  ))}
                </div>

                {state.business && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() =>
                        updateState((p) =>
                          p.business
                            ? {
                                ...p,
                                business: {
                                  ...p.business,
                                  account: p.business.account + 10000,
                                  reputation: 5.0,
                                  awareness: 100,
                                  regulars: 35,
                                  hygiene: 100,
                                },
                              }
                            : p
                        )
                      }
                      className="p-2 rounded-xl bg-[#fbbf24] text-[#0e141b] font-black cursor-pointer"
                    >
                      Max Shop +£10K
                    </button>
                    <button
                      onClick={() =>
                        updateState((p) =>
                          p.business
                            ? {
                                ...p,
                                business: {
                                  ...p.business,
                                  activeEvent: {
                                    type: 'food_critic',
                                    title: 'Kindlewick Gazette Critic Visit!',
                                    description: 'Serve an unforgettable order to boost your reputation.',
                                    reward: 180,
                                  },
                                },
                              }
                            : p
                        )
                      }
                      className="p-2 rounded-xl bg-[#16202b] font-bold cursor-pointer"
                    >
                      Trigger Critic
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    onClick={maxAllJobs}
                    className="p-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 font-bold cursor-pointer"
                  >
                    Max All Jobs
                  </button>
                  <button
                    onClick={() => {
                      updateState((p) => {
                        const next = { ...p.neighbours };
                        Object.keys(next).forEach((k) => (next[k] = { ...next[k], hearts: 10, frosty: false }));
                        return { ...p, neighbours: next };
                      });
                      pushToast('All neighbours set to 10/10 hearts!', 'green');
                    }}
                    className="p-2 rounded-xl bg-[#16202b] hover:bg-[#1f2e3d] font-bold cursor-pointer"
                  >
                    Max Neighbours (10♥)
                  </button>
                </div>
              </div>
            )}

            {tab === 'Teleport' && (
              <div className="space-y-2.5">
                <p className="text-[10px] font-black uppercase text-slate-400">Kindlewick Station Platforms</p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => teleportCoords(43, -47.0, 'Station Platform 1', 1)}
                    className="py-2 rounded-xl bg-teal-800 hover:bg-teal-700 font-black text-[11px] cursor-pointer"
                  >
                    Platform 1
                  </button>
                  <button
                    onClick={() => teleportCoords(43, -53.8, 'Station Platform 2', 2)}
                    className="py-2 rounded-xl bg-rose-800 hover:bg-rose-700 font-black text-[11px] cursor-pointer"
                  >
                    Platform 2
                  </button>
                  <button
                    onClick={() => teleportCoords(43, -63.8, 'Station Platform 3', 3)}
                    className="py-2 rounded-xl bg-amber-700 hover:bg-amber-600 font-black text-[11px] cursor-pointer"
                  >
                    Platform 3
                  </button>
                </div>

                <p className="text-[10px] font-black uppercase text-slate-400">City Landmarks &amp; Venues</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {featuredLandmarks.map((item) => {
                    const exists = TOWN_BUILDINGS.some((b) => b.id === item.id);
                    if (!exists) return null;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          teleportToBuilding(item.id);
                          setOpen(false);
                        }}
                        className="p-2 rounded-xl bg-[#16202b] hover:bg-[#1f2e3d] border border-white/6 text-left truncate text-[11px] font-bold cursor-pointer"
                      >
                        📍 {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
