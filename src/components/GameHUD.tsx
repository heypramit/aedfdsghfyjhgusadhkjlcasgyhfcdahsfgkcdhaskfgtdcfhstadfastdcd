import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Smartphone,
  Armchair,
  Sun,
  Moon,
  CloudRain,
  Snowflake,
  Cloud,
  Zap,
  Utensils,
  Navigation,
  X,
  Volume2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Trash2,
  Heart,
  Wrench,
  Car,
  Bus,
  Train,
  CloudLightning,
  Bike,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Layers,
  Maximize2,
  Minimize2,
  Fuel,
  Eye,
  FastForward,
} from 'lucide-react';
import { GameState, ToastItem } from '../types/game';
import { COASTWAY_STATIONS, DAYS_OF_WEEK, DOORSTEP_CATALOG, TOWN_BUILDINGS, formatTime, getDayOfWeek } from '../data/worldData';
import { EXTRA_FURNITURE_CATALOG } from '../data/extendedData';
import { findPropertyBlueprint, getPropertyStoreys } from '../engine/interiorLayout';
import { calculateHomeComfort } from '../state/useGameStore';
import { soundEngine } from '../audio/soundEngine';

export interface ContextAction {
  label: string;
  disabled?: boolean;
  onTrigger: () => void;
}

interface GameHUDProps {
  state: GameState;
  toasts: ToastItem[];
  contextAction: ContextAction | null;
  decoratingMode: boolean;
  driveSpeedMph: number;
  driveGear: 'D' | 'R' | 'P';
  onRotateCamera: () => void;
  onZoom: (delta: number) => void;
  onOpenPhone: () => void;
  onToggleDecorate: () => void;
  onDismissGps: () => void;
  onJoystickMove: (dx: number, dz: number) => void;
  onDriveInput: (steer: number, gas: boolean, brake: boolean) => void;
  onSetGear: (g: 'D' | 'R' | 'P') => void;
  onHonk: () => void;
  onWakeUp: () => void;
  onPlaceFurniture: (itemId: string) => void;
  onRotateLastFurniture: () => void;
  onStoreLastFurniture: () => void;
  selectedFurnitureUid?: string | null;
  onSelectFurniture?: (uid: string | null) => void;
  onMoveSelectedFurniture?: (dx: number, dz: number) => void;
  onSnapSelectedFurniture?: () => void;
  onTrainControl: (action: 'lever' | 'doors' | 'eb' | 'reverser' | 'horn' | 'autopilot' | 'end_turn', val?: number) => void;
  onTopLeftTripleTap: () => void;
  onCancelCab?: () => void;
  onBoardCab?: () => void;
  onSkipCabRide?: () => void;
  onSkipPublicRide?: () => void;
  onAdvanceScranGig?: () => void;
  aheadSignal?: { intersectionName: string; color: 'red' | 'amber' | 'green'; dist: number } | null;
  secondaryAction?: ContextAction | null;
  onToggleFloor?: () => void;
  onExitViewing?: () => void;
  onStandUp?: () => void;
  onToggleScenicTrainView?: () => void;
  onSkipScenicTrain?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  toasts,
  contextAction,
  decoratingMode,
  driveSpeedMph,
  driveGear,
  onRotateCamera,
  onZoom,
  onOpenPhone,
  onToggleDecorate,
  onDismissGps,
  onJoystickMove,
  onDriveInput,
  onSetGear,
  onHonk,
  onWakeUp,
  onPlaceFurniture,
  onRotateLastFurniture,
  onStoreLastFurniture,
  selectedFurnitureUid,
  onSelectFurniture,
  onMoveSelectedFurniture,
  onSnapSelectedFurniture,
  onTrainControl,
  onTopLeftTripleTap,
  onCancelCab,
  onBoardCab,
  onSkipCabRide,
  onSkipPublicRide,
  onAdvanceScranGig,
  aheadSignal,
  secondaryAction,
  onToggleFloor,
  onExitViewing,
  onStandUp,
  onToggleScenicTrainView,
  onSkipScenicTrain,
}) => {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [joyVisible, setJoyVisible] = useState(false);
  const [joyOrigin, setJoyOrigin] = useState({ x: 84, y: 0 });
  const [joySprinting, setJoySprinting] = useState(false);
  const joyActiveRef = useRef(false);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef({ x: 0, y: 0 });
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      setIsFullscreen(!!(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = () => {
    soundEngine.playClick();
    try {
      const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen().catch(() => {});
      } else {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen denial in restricted iframe contexts
    }
  };

  // Driving local input state
  const steerRef = useRef(0);
  const gasRef = useRef(false);
  const brakeRef = useRef(false);
  const [wheelAngle, setWheelAngle] = useState(0);

  const syncDrive = () => {
    onDriveInput(steerRef.current, gasRef.current, brakeRef.current);
  };

  const handlePillTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      onTopLeftTripleTap();
    } else {
      tapTimerRef.current = window.setTimeout(() => {
        tapCountRef.current = 0;
      }, 650);
    }
  };

  const isNight = state.hour < 6 || state.hour >= 20;
  const dowLabel = DAYS_OF_WEEK[getDayOfWeek(state.day)];
  const unreadMessages = state.natterThreads.reduce((acc, t) => acc + t.unread, 0);

  // Circular wellbeing arc calculation
  const energyPct = Math.max(0, Math.min(100, Math.round(state.energy)));
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (energyPct / 100) * circumference;

  // Objective banner calculation
  let objectiveText: string | null = null;
  let objectiveDist: number | null = null;
  let objectiveAngle = 0;

  if (state.scene === 'outdoors') {
    if (state.onboardingStep === 0 && !state.hasKeys) {
      objectiveText = 'Hopkins Lettings: collect your keys';
      const b = TOWN_BUILDINGS.find((x) => x.id === 'hopkins_lettings');
      if (b) {
        const dx = b.doorX - state.playerPos.x;
        const dz = b.doorZ - state.playerPos.z;
        objectiveDist = Math.round(Math.hypot(dx, dz) * 1.8);
        objectiveAngle = (Math.atan2(dx, -dz) * 180) / Math.PI;
      }
    } else if (state.onboardingStep === 1 && state.hasKeys) {
      objectiveText = '13 Kindlewick: let yourself in';
      const b = TOWN_BUILDINGS.find((x) => x.id === 'home_13');
      if (b) {
        const dx = b.doorX - state.playerPos.x;
        const dz = b.doorZ - state.playerPos.z;
        objectiveDist = Math.round(Math.hypot(dx, dz) * 1.8);
        objectiveAngle = (Math.atan2(dx, -dz) * 180) / Math.PI;
      }
    } else if (state.trainCab.signedOn && !state.trainCab.boarded) {
      objectiveText = 'Platform 2: climb into the cab of your unit';
      const dx = 38 - state.playerPos.x;
      const dz = -44 - state.playerPos.z;
      objectiveDist = Math.round(Math.hypot(dx, dz) * 1.8);
      objectiveAngle = (Math.atan2(dx, -dz) * 180) / Math.PI;
    } else if (state.gpsTargetId) {
      const b = TOWN_BUILDINGS.find((x) => x.id === state.gpsTargetId);
      if (b) {
        objectiveText = `${b.name} · ${b.address}`;
        const dx = b.doorX - state.playerPos.x;
        const dz = b.doorZ - state.playerPos.z;
        objectiveDist = Math.round(Math.hypot(dx, dz) * 1.8);
        objectiveAngle = (Math.atan2(dx, -dz) * 180) / Math.PI;
      }
    }
  }

  const isDrivingVehicle =
    state.scene === 'outdoors' &&
    (state.vehicleMode === 'car' ||
      state.vehicleMode === 'van' ||
      state.vehicleMode === 'bus' ||
      state.vehicleMode === 'moped' ||
      state.vehicleMode === 'motorcycle');
  const isTrainCab = state.scene === 'train_cab';
  const isScenicTrain = state.scene === 'scenic_train';
  const comfortStars = calculateHomeComfort(state);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Premium Top & Bottom Tilt-Shift Miniature Diorama Edge Framing (lightweight, zero interactive blur) */}
      <div
        className="fixed inset-x-0 top-0 h-20 landscape:h-12 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(10,14,18,0.44) 0%, rgba(10,14,18,0.16) 46%, rgba(10,14,18,0) 100%)',
          backdropFilter: 'blur(2.5px)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 38%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 0%, black 38%, transparent 100%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-24 landscape:h-14 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(10,14,18,0.48) 0%, rgba(10,14,18,0.16) 48%, rgba(10,14,18,0) 100%)',
          backdropFilter: 'blur(3px)',
          WebkitMaskImage: 'linear-gradient(to top, black 0%, black 36%, transparent 100%)',
          maskImage: 'linear-gradient(to top, black 0%, black 36%, transparent 100%)',
        }}
      />

      {/* === TOP BAR === */}
      <div className="relative p-3 sm:p-4 landscape:p-2 flex items-start justify-between gap-2">
        {/* Top-Left White Rounded Status Pill */}
        <div
          onClick={handlePillTap}
          className="pointer-events-auto bg-[#fbf9f4] rounded-2xl shadow-lg px-3.5 py-2.5 landscape:px-2.5 landscape:py-1.5 border border-black/8 min-w-[162px] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            {/* Circular Wellbeing Arc */}
            <div className="relative w-12 h-12 flex flex-col items-center justify-center shrink-0">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 46 46">
                <circle cx="23" cy="23" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="4.5" />
                <circle
                  cx="23"
                  cy="23"
                  r={radius}
                  fill="none"
                  stroke={energyPct < 20 ? '#c9332b' : energyPct < 45 ? '#d97706' : '#22543d'}
                  strokeWidth="4.5"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute text-xs font-extrabold text-[#1a1f24]">{energyPct}</span>
              <div className="absolute -bottom-1 flex items-center gap-1 text-[10px]">
                <Zap className={`w-2.5 h-2.5 ${energyPct < 25 ? 'text-[#c9332b]' : 'text-[#d97706]'}`} />
                <Utensils className={`w-2.5 h-2.5 ${state.hunger < 30 ? 'text-[#c9332b]' : 'text-[#22543d]'}`} />
              </div>
            </div>

            {/* Clock & Day */}
            <div>
              <div className="text-xl font-extrabold tracking-tight text-[#1a1f24] leading-none font-mono">
                {formatTime(state.hour, state.minute, state.settings.clock24h)}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#525b66] mt-1">
                <span>{dowLabel}</span>
                {state.weather === 'Stormy' ? (
                  <CloudLightning className="w-3.5 h-3.5 text-[#6366f1]" />
                ) : state.weather === 'Rainy' ? (
                  <CloudRain className="w-3.5 h-3.5 text-[#3b82f6]" />
                ) : state.weather === 'Snowy' ? (
                  <Snowflake className="w-3.5 h-3.5 text-[#38bdf8]" />
                ) : isNight ? (
                  <Moon className="w-3.5 h-3.5 text-[#64748b]" />
                ) : state.weather === 'Cloudy' || state.weather === 'Foggy' ? (
                  <Cloud className="w-3.5 h-3.5 text-[#64748b]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#d97706]" />
                )}
                <span className="text-[11px] font-extrabold text-[#22543d] ml-1">
                  {state.activeCardId === 'obsidian_infinity' && state.creditCards.obsidian_infinity?.unlocked
                    ? '£∞'
                    : `£${state.cash.toFixed(0)}`}
                </span>
                <span className="text-[10px] font-bold text-[#c2410c] flex items-center gap-0.5 ml-0.5">
                  <Heart className="w-2.5 h-2.5 fill-current" />
                  {Math.round(state.happiness)}%
                </span>
              </div>
            </div>
          </div>

          {/* Player Health bar when injured (e.g. hit by traffic!) */}
          {(state.health ?? 100) < 100 && (
            <div className="mt-1.5 pt-1.5 border-t border-black/8">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className={(state.health ?? 100) < 45 ? 'text-[#c9332b]' : 'text-[#b45309]'}>
                  ❤️ Health
                </span>
                <span className={(state.health ?? 100) < 45 ? 'text-[#c9332b]' : 'text-[#1a1f24]'}>
                  {Math.max(0, Math.round(state.health ?? 100))}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden mt-0.5">
                <div
                  className={`h-full transition-all ${(state.health ?? 100) < 40 ? 'bg-[#c9332b]' : 'bg-emerald-600'}`}
                  style={{ width: `${Math.max(0, Math.min(100, Math.round(state.health ?? 100)))}%` }}
                />
              </div>
            </div>
          )}

          {/* Warnings */}
          {(state.health ?? 100) < 45 ? (
            <p className="text-[11px] font-bold text-[#c9332b] mt-1 leading-tight">Injured · watch traffic &amp; rest</p>
          ) : null}
          {state.hoursWithoutSleep >= 30 || state.energy <= 15 ? (
            <p className="text-[11px] font-bold text-[#c9332b] mt-1.5 leading-tight">Shattered · go to bed</p>
          ) : null}
          {state.settings.gettingHungry && state.hunger < 18 ? (
            <p className="text-[11px] font-bold text-[#c9332b] mt-1 leading-tight">Starving · go and eat</p>
          ) : state.settings.gettingHungry && state.hunger < 38 ? (
            <p className="text-[11px] font-bold text-[#c2410c] mt-1 leading-tight">Hungry · get something to eat</p>
          ) : null}
        </div>

        {/* Top-Center Green Turn-by-Turn GPS Banner (when navigating outdoors) */}
        {state.scene === 'outdoors' && state.gpsTargetId && !isTrainCab && (() => {
          const targetB = TOWN_BUILDINGS.find((x) => x.id === state.gpsTargetId);
          if (!targetB) return null;
          const dx = targetB.doorX - state.playerPos.x;
          const dz = targetB.doorZ - state.playerPos.z;
          const meters = Math.round(Math.hypot(dx, dz) * 1.8);
          const dirWord =
            Math.abs(dx) > Math.abs(dz)
              ? dx > 0
                ? 'Head East'
                : 'Head West'
              : dz > 0
              ? 'Head South'
              : 'Head North';
          return (
            <div className="hidden md:flex items-center gap-2.5 bg-[#1b5e3c] text-white px-4 py-2 rounded-2xl shadow-xl border border-white/20 pointer-events-auto">
              <div className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center">
                <Navigation className="w-4 h-4 text-[#fde047]" style={{ transform: `rotate(${(Math.atan2(dx, -dz) * 180) / Math.PI}deg)` }} />
              </div>
              <div className="leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  {dirWord} · {meters} m
                </p>
                <p className="text-xs font-extrabold">{targetB.name}</p>
              </div>
              <button onClick={onDismissGps} className="p-1 text-white/70 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {/* Center Train Ride Score Pill when in Train Cab */}
        {isTrainCab && (
          <div className="bg-[#fbf9f4] rounded-2xl shadow-lg px-4 py-2 border border-black/10 flex items-center gap-2">
            <span className="text-lg font-extrabold text-[#1a1f24]">{Math.round(state.trainCab.rideScore)}</span>
            <span className="text-[#eab308] text-sm tracking-tighter">
              {'★'.repeat(Math.max(1, Math.round(state.trainCab.rideScore / 20)))}
              {'☆'.repeat(5 - Math.max(1, Math.round(state.trainCab.rideScore / 20)))}
            </span>
          </div>
        )}

        {/* Saundersby Coastal Town Location Banner */}
        {state.scene === 'saundersby' && (
          <div className="bg-[#0e4d64]/95 text-white rounded-2xl shadow-lg px-3.5 py-1.5 border border-sky-300/35 flex items-center gap-2 text-xs font-extrabold">
            <span>🏖️</span>
            <span>Saundersby-on-Sea · Coastal Town</span>
          </div>
        )}

        {/* Property Viewing Mode Banner */}
        {state.scene === 'home' && state.viewingPropertyId && (() => {
          const bp = findPropertyBlueprint(state.viewingPropertyId);
          return (
            <div className="pointer-events-auto bg-[#1e293b]/95 text-white rounded-2xl shadow-xl px-3.5 py-2 border border-amber-400/50 flex items-center gap-3">
              <div className="leading-tight">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  Hopkins Viewing · Claire is inside
                </p>
                <p className="text-xs font-extrabold">
                  {bp?.name || 'Property Viewing'} · {bp?.storeys === 2 ? '2-Storey' : '1-Storey'}
                </p>
              </div>
              {onExitViewing && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onExitViewing();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#c9332b] hover:bg-[#b52a23] text-white text-[11px] font-black cursor-pointer shrink-0"
                >
                  Go back outside
                </button>
              )}
            </div>
          );
        })()}

        {/* Top-Right Action Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {state.scene === 'home' &&
            getPropertyStoreys(state.viewingPropertyId || state.currentHomeId) === 2 &&
            onToggleFloor && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onToggleFloor();
                }}
                className={`h-11 px-3 rounded-2xl shadow-lg flex items-center gap-1.5 border border-white/20 text-xs font-black transition cursor-pointer ${
                  state.currentFloor === 1
                    ? 'bg-[#eab308] text-[#1a1f24]'
                    : 'bg-[#1e3a5f] hover:bg-[#172e4c] text-white'
                }`}
                title="Switch floor (Downstairs / Upstairs)"
              >
                <Layers className="w-4 h-4" />
                <span>{state.currentFloor === 1 ? 'Upstairs' : 'Downstairs'}</span>
              </button>
            )}

          {((state.scene === 'home' && !state.viewingPropertyId) || state.scene === 'shop') && (
            <button
              onClick={() => {
                soundEngine.playClick();
                onToggleDecorate();
              }}
              className={`w-11 h-11 rounded-2xl shadow-lg flex items-center justify-center border border-white/15 transition cursor-pointer ${
                decoratingMode ? 'bg-[#eab308] text-[#1a1f24]' : 'bg-[#b4533c] hover:bg-[#9a4430] text-white'
              }`}
              title="Decorate room (B)"
            >
              <Armchair className="w-5 h-5" />
            </button>
          )}

          {!isTrainCab && (
            <>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onZoom(-0.22);
                }}
                className="hidden sm:flex w-9 h-9 rounded-xl bg-[#22543d]/90 hover:bg-[#1a4330] text-white shadow items-center justify-center cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onZoom(0.22);
                }}
                className="hidden sm:flex w-9 h-9 rounded-xl bg-[#22543d]/90 hover:bg-[#1a4330] text-white shadow items-center justify-center cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onRotateCamera();
                }}
                className="w-11 h-11 rounded-2xl bg-[#22543d] hover:bg-[#1a4330] text-white shadow-lg flex items-center justify-center border border-white/15 transition cursor-pointer"
                title="Rotate camera 90° (Q/E)"
              >
                <Camera className="w-5 h-5" />
              </button>
            </>
          )}

          <button
            onClick={handleToggleFullscreen}
            className="w-11 h-11 landscape:w-9 landscape:h-9 rounded-2xl bg-[#1e3a5f] hover:bg-[#172e4c] text-white shadow-lg flex items-center justify-center border border-white/15 transition cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5 landscape:w-4 landscape:h-4" /> : <Maximize2 className="w-5 h-5 landscape:w-4 landscape:h-4" />}
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              onOpenPhone();
            }}
            className="relative w-11 h-11 landscape:w-9 landscape:h-9 rounded-2xl bg-[#22543d] hover:bg-[#1a4330] text-white shadow-lg flex items-center justify-center border border-white/15 transition cursor-pointer"
            title="Open Smartphone (Tab / P)"
          >
            <Smartphone className="w-5 h-5 landscape:w-4 landscape:h-4" />
            {unreadMessages > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c9332b] text-white text-[10px] font-extrabold flex items-center justify-center border border-white">
                {unreadMessages}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* === STACKED TOAST NOTIFICATIONS === */}
      <div className="px-4 flex flex-col items-center gap-2 mt-1">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-2xl shadow-xl max-w-md text-center text-xs sm:text-sm font-bold text-white border border-white/15 ${
              t.tier === 'green' ? 'bg-[#22543d]' : t.tier === 'red' ? 'bg-[#b91c1c]' : 'bg-[#1f2937]'
            }`}
          >
            {t.icon ? <span className="mr-1.5">{t.icon}</span> : null}
            {t.text}
          </div>
        ))}
      </div>

      {/* === ACTIVE SHIFT BANNER === */}
      {state.activeShift && !isTrainCab && (
        <div className="px-4 mt-2 flex justify-center">
          <div className="bg-[#1e3a5f] text-white px-4 py-1.5 rounded-full shadow-lg text-xs font-bold flex items-center gap-2 border border-white/15">
            <span>On shift: {state.activeShift.title}</span>
            <span className="px-2 py-0.5 rounded-full bg-white/15">
              {state.activeShift.progress}/{state.activeShift.target}
            </span>
          </div>
        </div>
      )}

      {/* === LIVE KINDLEWICK CABS ON-SCREEN DISPATCH / IN-RIDE BANTER OVERLAY === */}
      {state.activeTaxi && !isTrainCab && (() => {
        const cab = state.activeTaxi;
        const firstName = cab.driverName.split(' ')[0];
        if (cab.phase === 'in_ride') {
          return (
            <div className="px-4 mt-2 flex flex-col items-center gap-2 pointer-events-auto">
              {/* Compact dark pill matching Screenshots 3 & 5 */}
              <div className="bg-[#181e24]/95 text-white rounded-2xl px-3.5 py-2 shadow-2xl border border-white/15 flex items-center gap-3 max-w-sm">
                <div className="w-8 h-8 rounded-full bg-[#36648b] text-white font-black text-sm flex items-center justify-center shrink-0">
                  {firstName.charAt(0)}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-extrabold truncate">To {cab.destName}</div>
                  <div className="text-[11px] text-white/70 font-semibold">
                    {firstName} · {Math.max(1, Math.ceil(cab.etaMins))} min
                  </div>
                </div>
                {onSkipCabRide && (
                  <button
                    onClick={onSkipCabRide}
                    className="ml-1 px-3 py-1.5 rounded-xl bg-[#eab308] hover:bg-[#facc15] text-[#1a1f24] text-xs font-black cursor-pointer shrink-0"
                  >
                    Skip
                  </button>
                )}
              </div>

              {/* Driver live banter bubble directly below pill */}
              {cab.driverChatter && (
                <div className="bg-[#181e24]/92 text-white rounded-2xl px-4 py-2.5 shadow-xl border border-white/12 max-w-sm text-center text-xs font-semibold leading-snug">
                  <span className="font-extrabold text-amber-300">{firstName}:</span> &ldquo;{cab.driverChatter}&rdquo;
                </div>
              )}
            </div>
          );
        }

        if (cab.phase === 'arrived_pickup') {
          return (
            <div className="px-4 mt-2 flex justify-center pointer-events-auto">
              <div className="bg-[#1d5e3c] text-white rounded-2xl px-4 py-2.5 shadow-2xl border border-white/20 max-w-md w-full flex items-center justify-between gap-3">
                <div className="min-w-0 text-xs font-bold leading-snug">
                  🚕 {firstName}: &ldquo;I&apos;m outside now. {cab.driverCar.toLowerCase()}, {cab.plate} 🚕&rdquo;
                </div>
                {onBoardCab && (
                  <button
                    onClick={onBoardCab}
                    className="px-3 py-1.5 rounded-xl bg-[#eab308] text-[#1a1f24] text-[11px] font-black shrink-0 cursor-pointer"
                  >
                    Get in
                  </button>
                )}
              </div>
            </div>
          );
        }

        return (
          <div className="px-4 mt-2 flex justify-center pointer-events-auto">
            <div className="bg-zinc-950 text-white rounded-2xl px-4 py-2.5 shadow-2xl border border-amber-400/50 max-w-md w-full flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-amber-400">
                  <Car className="w-3.5 h-3.5" />
                  {cab.phase === 'searching' && 'Finding you a driver...'}
                  {cab.phase === 'en_route_pickup' && `${firstName} is ${Math.max(1, Math.ceil(cab.etaMins))} min away`}
                  {cab.phase === 'rating' && 'Arrived! Rate in Kindlewick Cabs'}
                </div>
                <p className="text-xs font-bold text-zinc-200 truncate mt-0.5">
                  {cab.phase === 'searching'
                    ? `${cab.destName} · £${cab.fare.toFixed(2)}`
                    : `${cab.driverName} · ${cab.driverCar} (${cab.plate})`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {(cab.phase === 'searching' || cab.phase === 'en_route_pickup') && onCancelCab && (
                  <button
                    onClick={onCancelCab}
                    className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* === LIVE SCRAN DELIVERY PILL === */}
      {state.activeScranOrder && !isTrainCab && (
        <div className="px-4 mt-1.5 flex justify-center">
          <div className="bg-[#e0462e] text-white px-3.5 py-1.5 rounded-full shadow-lg text-xs font-extrabold flex items-center gap-2 border border-white/20">
            <span>🛵 {state.activeScranOrder.restaurantName}</span>
            <span className="px-2 py-0.5 rounded-full bg-black/20 text-[10px]">
              {Math.max(1, Math.ceil(state.activeScranOrder.etaMins))} min
            </span>
          </div>
        </div>
      )}

      {/* === LIVE PUBLIC TRANSPORT RIDE BAR (BUS / PASSENGER TRAIN) === */}
      {state.activePublicRide && !isTrainCab && (
        <div className="px-4 mt-2 flex justify-center pointer-events-auto">
          <div className="bg-[#0f2942] text-white rounded-2xl px-4 py-2.5 shadow-2xl border border-sky-400/40 max-w-md w-full space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase text-sky-300 flex items-center gap-1">
                  {state.activePublicRide.mode === 'train' ? <Train className="w-3.5 h-3.5" /> : <Bus className="w-3.5 h-3.5" />}
                  {state.activePublicRide.routeName} · {state.activePublicRide.ticketType}
                </p>
                <p className="text-xs font-extrabold truncate">
                  {state.activePublicRide.fromName} → {state.activePublicRide.toName}
                </p>
              </div>
              {onSkipPublicRide && (
                <button
                  onClick={onSkipPublicRide}
                  className="px-3 py-1.5 rounded-xl bg-[#eab308] text-[#1a1f24] text-[11px] font-black shrink-0 cursor-pointer"
                >
                  Skip Ride
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all"
                  style={{ width: `${Math.round(state.activePublicRide.progress * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-sky-200 font-mono shrink-0">
                {Math.max(1, Math.ceil(state.activePublicRide.etaMins))}m
              </span>
            </div>
          </div>
        </div>
      )}

      {/* === LIVE SCRAN COURIER RIDER GIG BAR === */}
      {state.activeScranGig && !isTrainCab && (
        <div className="px-4 mt-2 flex justify-center pointer-events-auto">
          <div className="bg-[#18181b] text-white rounded-2xl px-4 py-2.5 shadow-2xl border-2 border-[#e0462e] max-w-md w-full flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase text-orange-300 flex items-center gap-1.5 flex-wrap">
                <span className="flex items-center gap-1">
                  <Bike className="w-3.5 h-3.5" />
                  {state.activeScranGig.phase === 'pickup' ? 'Scran Pickup' : 'Scran Drop-Off'}
                </span>
                <span>· {Math.max(1, Math.ceil(state.activeScranGig.remainingMins))}m</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] ${
                    (state.activeScranGig.foodIntegrity ?? 100) >= 80
                      ? 'bg-emerald-700 text-emerald-100'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {state.activeScranGig.foodIntegrity ?? 100}% Hot
                </span>
                {state.activeScranGig.paymentType === 'cod' && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#18181b] text-[9px] font-black">
                    COD
                  </span>
                )}
                {state.activeScranGig.complication && !state.activeScranGig.complication.resolved && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500 text-white text-[9px] font-black">
                    ⚡ Request
                  </span>
                )}
              </div>
              <p className="text-xs font-extrabold truncate mt-0.5">
                {state.activeScranGig.phase === 'pickup'
                  ? `${state.activeScranGig.restaurantName} (${state.activeScranGig.orderSummary})`
                  : `${state.activeScranGig.customerName} · ${state.activeScranGig.customerAddress}`}
              </p>
            </div>
            {onAdvanceScranGig && (
              <button
                onClick={onAdvanceScranGig}
                className="px-3 py-1.5 rounded-xl bg-[#e0462e] hover:bg-[#c5301f] text-white text-[11px] font-black shrink-0 cursor-pointer"
              >
                {state.activeScranGig.phase === 'pickup' ? 'Picked Up ✓' : 'Map & OTP →'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* === UPGRADED DECORATING & FURNITURE MOVER BAR === */}
      {decoratingMode && (state.scene === 'home' || state.scene === 'shop') && !state.viewingPropertyId && (() => {
        const activeZone = state.scene === 'shop' ? 'shop' : 'home';
        const homePlaced = state.furniturePlaced.filter(
          (f) => f.zone === activeZone && (activeZone === 'shop' || (f.floor ?? 0) === state.currentFloor)
        );
        const activePlaced =
          homePlaced.find((f) => f.uid === selectedFurnitureUid) ||
          (homePlaced.length > 0 ? homePlaced[homePlaced.length - 1] : null);
        const activeDef = activePlaced
          ? DOORSTEP_CATALOG.find((d) => d.id === activePlaced.itemId) ||
            EXTRA_FURNITURE_CATALOG.find((d) => d.id === activePlaced.itemId)
          : null;

        return (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[95%] max-w-2xl bg-[#fbf9f4] border-2 border-[#eab308] rounded-2xl shadow-2xl p-3.5 pointer-events-auto space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#92400e]">
                  {activeZone === 'shop'
                    ? `Arrange ${state.business?.shopfront.name || 'Shop'}`
                    : `Home Decor (${state.currentFloor === 1 ? 'Upstairs' : 'Downstairs'}) · ${'★'.repeat(Math.floor(comfortStars))}${'☆'.repeat(5 - Math.floor(comfortStars))}`}
                </span>
                <p className="text-[11px] text-[#525b66]">
                  Select any placed piece (gold ring) to nudge, snap, rotate, or place items from storage
                </p>
              </div>
              <button
                onClick={onToggleDecorate}
                className="px-4 py-1.5 rounded-xl bg-[#22543d] hover:bg-[#1a4330] text-white text-xs font-extrabold cursor-pointer shadow"
              >
                Done
              </button>
            </div>

            {/* Active Placed Furniture Selector & Directional Mover Controls */}
            {homePlaced.length > 0 && (
              <div className="bg-[#f1ece1] rounded-xl p-2.5 border border-[#dcd4c4] space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="text-[10px] font-black uppercase text-[#6b7280] shrink-0 mr-1">Placed:</span>
                  {homePlaced.map((pf) => {
                    const def =
                      DOORSTEP_CATALOG.find((d) => d.id === pf.itemId) ||
                      EXTRA_FURNITURE_CATALOG.find((d) => d.id === pf.itemId);
                    const isSel = activePlaced?.uid === pf.uid;
                    return (
                      <button
                        key={pf.uid}
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectFurniture?.(pf.uid);
                        }}
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          isSel
                            ? 'bg-[#eab308] text-[#1a1f24] border-[#b45309] shadow-sm'
                            : 'bg-white text-[#334155] border-[#d6cfc0] hover:border-[#92400e]'
                        }`}
                      >
                        {def?.name || pf.itemId}
                      </button>
                    );
                  })}
                </div>

                {activePlaced && (
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[#dfd7c8]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold text-[#1a1f24] mr-1">
                        Move {activeDef?.name || 'Item'}:
                      </span>
                      <button
                        onClick={() => onMoveSelectedFurniture?.(0, -0.55)}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-[#eab308]/25 border border-[#cbd5e1] flex items-center justify-center text-[#1a1f24] cursor-pointer"
                        title="Move Back (-Z)"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onMoveSelectedFurniture?.(0, 0.55)}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-[#eab308]/25 border border-[#cbd5e1] flex items-center justify-center text-[#1a1f24] cursor-pointer"
                        title="Move Forward (+Z)"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onMoveSelectedFurniture?.(-0.55, 0)}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-[#eab308]/25 border border-[#cbd5e1] flex items-center justify-center text-[#1a1f24] cursor-pointer"
                        title="Move Left (-X)"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onMoveSelectedFurniture?.(0.55, 0)}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-[#eab308]/25 border border-[#cbd5e1] flex items-center justify-center text-[#1a1f24] cursor-pointer"
                        title="Move Right (+X)"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onSnapSelectedFurniture?.()}
                        className="px-2.5 py-1.5 rounded-lg bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0369a1] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        title="Move selected item to your position"
                      >
                        <Crosshair className="w-3.5 h-3.5" /> To Me
                      </button>
                      <button
                        onClick={onRotateLastFurniture}
                        className="px-2.5 py-1.5 rounded-lg bg-[#ebe5d8] hover:bg-[#dfd7c6] text-xs font-bold text-[#1f2937] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate
                      </button>
                      <button
                        onClick={onStoreLastFurniture}
                        className="px-2.5 py-1.5 rounded-lg bg-[#fee2e2] hover:bg-[#fecaca] text-xs font-bold text-[#b91c1c] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Store
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Storage Items Strip */}
            {state.furnitureStorage.length === 0 ? (
              <p className="text-xs text-[#64748b] py-1 text-center">
                Storage empty — order furniture &amp; decor in the <strong>Doorstep</strong> app on your phone.
              </p>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {state.furnitureStorage.map((st) => {
                  const def =
                    DOORSTEP_CATALOG.find((d) => d.id === st.itemId) ||
                    EXTRA_FURNITURE_CATALOG.find((d) => d.id === st.itemId);
                  if (!def) return null;
                  return (
                    <button
                      key={st.itemId}
                      onClick={() => onPlaceFurniture(st.itemId)}
                      className="shrink-0 px-3 py-2 rounded-xl bg-white border border-[#d6cfc0] hover:border-[#22543d] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-md border border-black/15" style={{ backgroundColor: def.color }} />
                        <span className="text-xs font-bold text-[#1a1f24]">{def.name}</span>
                      </div>
                      <p className="text-[10px] text-[#64748b] mt-0.5">Qty {st.qty} · Tap to place</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* === YELLOW OBJECTIVE BANNER === */}
      {objectiveText && !decoratingMode && !isTrainCab && !isScenicTrain && !state.seatedAt && (
        <div className="fixed bottom-24 sm:bottom-8 landscape:bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto">
          <div className="bg-[#fbf9f4] border-[3px] border-[#eab308] rounded-2xl shadow-xl px-4 py-2.5 landscape:px-3 landscape:py-1.5 flex items-center gap-3 max-w-xs sm:max-w-sm">
            <div
              className="w-8 h-8 rounded-full bg-[#1a1f24] text-[#eab308] flex items-center justify-center shrink-0"
              style={{ transform: `rotate(${objectiveAngle}deg)` }}
            >
              <Navigation className="w-4 h-4 fill-current" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[#1a1f24] leading-snug truncate">{objectiveText}</p>
              {objectiveDist !== null && <p className="text-[11px] font-bold text-[#525b66]">{objectiveDist} m</p>}
            </div>
            {state.gpsTargetId && state.onboardingStep >= 2 && (
              <button
                onClick={onDismissGps}
                className="p-1 text-[#64748b] hover:text-[#1a1f24] cursor-pointer"
                title="Clear directions"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* === PHYSICAL SEATING BANNER + STAND UP BUTTON === */}
      {state.seatedAt && !isTrainCab && !isScenicTrain && (
        <div className="fixed bottom-8 landscape:bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div className="bg-[#181e24]/95 text-white rounded-2xl px-4 py-2.5 shadow-2xl border border-amber-400/50 flex items-center gap-3">
            <span className="text-sm font-extrabold">🪑 Seated on {state.seatedAt.label}</span>
            {onStandUp && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onStandUp();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#eab308] hover:bg-[#facc15] text-[#1a1f24] text-xs font-black cursor-pointer"
              >
                Stand Up
              </button>
            )}
          </div>
        </div>
      )}

      {/* === SCENIC COASTWAY TRAIN PASSENGER HUD (KINDLEWICK <-> SAUNDERSBY) === */}
      {isScenicTrain && state.scenicTrain && (() => {
        const sc = state.scenicTrain;
        const pct = Math.round(Math.max(0, Math.min(1, sc.progress)) * 100);
        const dirProg = sc.to === 'kindlewick' ? 1 - sc.progress : sc.progress;
        const landmark =
          dirProg < 0.34
            ? '🏖️ Coastway Beach & Colourful Beach Huts'
            : dirProg < 0.64
            ? '🌉 Grand Stone Viaduct & Sheep Pastures'
            : dirProg < 0.8
            ? '⛰️ Coastway Rock Tunnel'
            : '🚦 Railway Level Crossing & Station Approach';
        return (
          <div className="fixed bottom-4 landscape:bottom-2.5 left-1/2 -translate-x-1/2 w-[94%] max-w-lg z-30 pointer-events-auto">
            <div className="bg-[#0f172a]/94 text-white rounded-3xl p-4 landscape:p-3 shadow-2xl border border-sky-400/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                    <Train className="w-3.5 h-3.5" />
                    Coastway Scenic Express · {sc.from === 'kindlewick' ? 'Kindlewick → Saundersby' : 'Saundersby → Kindlewick'}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-amber-200 mt-0.5">{landmark}</div>
                </div>
                <span className="text-xs font-mono font-black px-2.5 py-1 rounded-xl bg-white/10">{pct}%</span>
              </div>

              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-150" style={{ width: `${pct}%` }} />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleScenicTrainView?.();
                  }}
                  className="flex-1 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  {sc.viewMode === 'inside' ? 'Switch to Outside Train View' : 'Inside Carriage Window View'}
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onSkipScenicTrain?.();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#eab308] hover:bg-[#facc15] text-[#1a1f24] text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5" /> Arrive Now
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* === DYNAMIC FLOATING MOBILE VIRTUAL JOYSTICK (Walking / Cycling) === */}
      {!isDrivingVehicle && !isTrainCab && !isScenicTrain && !decoratingMode && (
        <>
          {/* Full touchable left-half (or right-half if swapped) dynamic spawn zone */}
          <div
            onPointerDown={(e) => {
              if (joyPointerIdRef.current !== null) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              joyPointerIdRef.current = e.pointerId;
              joyCenterRef.current = { x: e.clientX, y: e.clientY };
              joyActiveRef.current = true;
              setJoyOrigin({ x: e.clientX, y: e.clientY });
              setJoyOffset({ x: 0, y: 0 });
              setJoySprinting(false);
              setJoyVisible(true);
            }}
            onPointerMove={(e) => {
              if (!joyActiveRef.current || joyPointerIdRef.current !== e.pointerId) return;
              const dx = e.clientX - joyCenterRef.current.x;
              const dy = e.clientY - joyCenterRef.current.y;
              const maxR = 46;
              const deadzone = 7;
              const dist = Math.hypot(dx, dy);
              if (dist < deadzone) {
                setJoyOffset({ x: dx, y: dy });
                setJoySprinting(false);
                onJoystickMove(0, 0);
                return;
              }
              const cl = Math.min(dist, maxR);
              const ang = Math.atan2(dy, dx);
              const ox = Math.cos(ang) * cl;
              const oy = Math.sin(ang) * cl;
              setJoyOffset({ x: ox, y: oy });
              setJoySprinting(cl >= maxR * 0.82);
              onJoystickMove(ox / maxR, oy / maxR);
            }}
            onPointerUp={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              joyPointerIdRef.current = null;
              joyActiveRef.current = false;
              setJoyVisible(false);
              setJoyOffset({ x: 0, y: 0 });
              setJoySprinting(false);
              onJoystickMove(0, 0);
            }}
            onPointerCancel={() => {
              joyPointerIdRef.current = null;
              joyActiveRef.current = false;
              setJoyVisible(false);
              setJoyOffset({ x: 0, y: 0 });
              setJoySprinting(false);
              onJoystickMove(0, 0);
            }}
            className={`fixed top-24 bottom-4 ${
              state.settings.controlsOnLeft ? 'right-0' : 'left-0'
            } w-[46vw] sm:w-[34vw] pointer-events-auto touch-none`}
          />

          {/* Subtle idle corner hint ring */}
          {!joyVisible && (
            <div
              className={`fixed bottom-6 landscape:bottom-3 ${
                state.settings.controlsOnLeft ? 'right-6' : 'left-6'
              } w-20 h-20 rounded-full bg-black/18 border border-white/25 flex items-center justify-center pointer-events-none opacity-65 sm:opacity-45`}
            >
              <div className="w-8 h-8 rounded-full bg-white/55" />
            </div>
          )}

          {/* Dynamic Floating Joystick rendered at exact touch coordinates */}
          {joyVisible && (
            <div
              className="fixed pointer-events-none z-30 -translate-x-1/2 -translate-y-1/2"
              style={{ left: joyOrigin.x, top: joyOrigin.y }}
            >
              <div
                className={`w-28 h-28 rounded-full flex items-center justify-center transition-colors ${
                  joySprinting
                    ? 'bg-amber-400/20 border-2 border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
                    : 'bg-black/30 border-2 border-white/40'
                }`}
              >
                <div className="w-6 h-6 rounded-full border border-white/25 absolute" />
                <div
                  className={`w-12 h-12 rounded-full shadow-lg border-2 ${
                    joySprinting ? 'bg-amber-300 border-white' : 'bg-white/90 border-white/60'
                  }`}
                  style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
                />
              </div>
              {joySprinting && (
                <div className="text-[9px] font-black uppercase tracking-wider text-amber-200 text-center mt-1 drop-shadow">
                  Sprint
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* === 3-MODE VEHICLE DRIVING HUD === */}
      {isDrivingVehicle && (
        <div className="fixed inset-x-0 bottom-0 p-4 flex flex-col gap-3 pointer-events-none">
          {/* Live Traffic Signal Ahead Warning Pill */}
          {aheadSignal && state.settings.trafficSignalsEnabled !== false && (
            <div className="flex justify-center">
              <div
                className={`px-3.5 py-1.5 rounded-full shadow-lg border flex items-center gap-2.5 text-xs font-black ${
                  aheadSignal.color === 'red'
                    ? 'bg-[#7f1d1d] border-red-400 text-white'
                    : aheadSignal.color === 'amber'
                      ? 'bg-[#78350f] border-amber-400 text-amber-100'
                      : 'bg-[#14532d] border-emerald-400 text-emerald-100'
                }`}
              >
                <span className="flex items-center gap-1 bg-black/50 px-1.5 py-0.5 rounded-full">
                  <span className={`w-2.5 h-2.5 rounded-full ${aheadSignal.color === 'red' ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-zinc-700'}`} />
                  <span className={`w-2.5 h-2.5 rounded-full ${aheadSignal.color === 'amber' ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]' : 'bg-zinc-700'}`} />
                  <span className={`w-2.5 h-2.5 rounded-full ${aheadSignal.color === 'green' ? 'bg-emerald-400 shadow-[0_0_8px_#10b981]' : 'bg-zinc-700'}`} />
                </span>
                <span>
                  {aheadSignal.color === 'red'
                    ? 'RED SIGNAL · STOP (£60 e-Challan)'
                    : aheadSignal.color === 'amber'
                      ? 'AMBER SIGNAL · PREPARE TO STOP'
                      : 'GREEN SIGNAL · CLEAR'}
                </span>
                <span className="opacity-80 font-mono text-[11px]">
                  {aheadSignal.intersectionName} ({aheadSignal.dist}m)
                </span>
              </div>
            </div>
          )}

          {/* Speedometer + Gear bar */}
          <div className="flex items-center justify-between">
            <div className="bg-[#fbf9f4] rounded-2xl shadow-lg px-3.5 py-2 flex items-center gap-3 pointer-events-auto border border-black/10">
              <span className="w-8 h-8 rounded-lg bg-[#eab308] text-[#1a1f24] font-extrabold text-sm flex items-center justify-center">
                {driveGear}
              </span>
              <div className="w-9 h-9 rounded-full border-[3px] border-[#c9332b] bg-white flex items-center justify-center text-xs font-extrabold text-[#1a1f24]">
                30
              </div>
              <div className="font-mono">
                <span className="text-xl font-extrabold text-[#1a1f24]">{Math.round(driveSpeedMph)}</span>
                <span className="text-xs font-bold text-[#64748b] ml-1">mph</span>
              </div>
              <button
                onClick={() => {
                  soundEngine.playCarHorn();
                  onHonk();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#1e3a5f] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Horn
              </button>

              {/* Live Car Hit Points (HP) & Fuel Tank Integrity Bars */}
              {(() => {
                const activeVeh = state.ownedVehicles.find((v) => v.id === state.activeVehicleId);
                if (!activeVeh) return null;
                const hp = Math.max(0, Math.round(activeVeh.hp ?? 100));
                const maxHp = activeVeh.maxHp || 100;
                const pct = Math.round((hp / maxHp) * 100);
                const fuel = Math.max(0, Math.min(100, Math.round(activeVeh.fuel ?? 100)));
                return (
                  <div className="pl-2 border-l border-black/10 flex items-center gap-2.5">
                    <div className="min-w-[74px]">
                      <div className="flex items-center justify-between text-[10px] font-extrabold">
                        <span className="flex items-center gap-0.5 text-[#525b66]">
                          <Wrench className="w-2.5 h-2.5" /> HP
                        </span>
                        <span className={pct < 35 ? 'text-[#c9332b]' : 'text-[#22543d]'}>{hp}%</span>
                      </div>
                      <div className="w-16 h-2 bg-stone-200 rounded-full overflow-hidden mt-0.5">
                        <div
                          className={`h-full transition-all ${pct < 30 ? 'bg-red-600' : pct < 60 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="min-w-[74px]">
                      <div className="flex items-center justify-between text-[10px] font-extrabold">
                        <span className="flex items-center gap-0.5 text-[#525b66]">
                          <Fuel className="w-2.5 h-2.5" /> Fuel
                        </span>
                        <span className={fuel < 20 ? 'text-[#c9332b]' : fuel < 40 ? 'text-[#d97706]' : 'text-[#22543d]'}>
                          {fuel}%
                        </span>
                      </div>
                      <div className="w-16 h-2 bg-stone-200 rounded-full overflow-hidden mt-0.5">
                        <div
                          className={`h-full transition-all ${fuel < 20 ? 'bg-red-600' : fuel < 40 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                          style={{ width: `${fuel}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* D / R / P selector */}
            <div className="flex items-center gap-2 pointer-events-auto">
              {(['P', 'R', 'D'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => onSetGear(g)}
                  className={`w-10 h-10 rounded-xl font-extrabold text-sm shadow-lg cursor-pointer transition ${
                    driveGear === g
                      ? g === 'P'
                        ? 'bg-[#c9332b] text-white'
                        : 'bg-[#eab308] text-[#1a1f24]'
                      : 'bg-[#2c333a] text-white/80'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Steering + Pedals Row */}
          <div
            className={`flex items-end justify-between gap-4 ${
              state.settings.controlsOnLeft ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {/* Steering Control (Stick / Wheel / Buttons) */}
            <div className="pointer-events-auto">
              {state.settings.steeringStyle === 'buttons' && (
                <div className="flex gap-2.5">
                  <button
                    onPointerDown={() => {
                      steerRef.current = -1;
                      syncDrive();
                    }}
                    onPointerUp={() => {
                      steerRef.current = 0;
                      syncDrive();
                    }}
                    onPointerLeave={() => {
                      steerRef.current = 0;
                      syncDrive();
                    }}
                    className="w-16 h-20 rounded-2xl bg-[#2a333b] active:bg-[#1e262c] text-[#eab308] font-extrabold text-2xl shadow-xl border border-white/10 cursor-pointer"
                  >
                    &lt;
                  </button>
                  <button
                    onPointerDown={() => {
                      steerRef.current = 1;
                      syncDrive();
                    }}
                    onPointerUp={() => {
                      steerRef.current = 0;
                      syncDrive();
                    }}
                    onPointerLeave={() => {
                      steerRef.current = 0;
                      syncDrive();
                    }}
                    className="w-16 h-20 rounded-2xl bg-[#2a333b] active:bg-[#1e262c] text-[#eab308] font-extrabold text-2xl shadow-xl border border-white/10 cursor-pointer"
                  >
                    &gt;
                  </button>
                </div>
              )}

              {state.settings.steeringStyle === 'wheel' && (
                <div
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons === 0) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
                    const cl = Math.max(-1, Math.min(1, dx));
                    steerRef.current = cl;
                    setWheelAngle(cl * 65);
                    syncDrive();
                  }}
                  onPointerUp={() => {
                    steerRef.current = 0;
                    setWheelAngle(0);
                    syncDrive();
                  }}
                  className="w-28 h-28 rounded-full border-[8px] border-[#2a333b] bg-[#1a1f24]/60 shadow-xl flex items-center justify-center touch-none cursor-grab"
                  style={{ transform: `rotate(${wheelAngle}deg)` }}
                >
                  <div className="w-full h-2.5 bg-[#2a333b]" />
                  <div className="w-7 h-7 rounded-full bg-[#eab308] absolute" />
                </div>
              )}

              {state.settings.steeringStyle === 'stick' && (
                <div
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons === 0) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
                    steerRef.current = Math.max(-1, Math.min(1, dx));
                    setWheelAngle(steerRef.current * 24);
                    syncDrive();
                  }}
                  onPointerUp={() => {
                    steerRef.current = 0;
                    setWheelAngle(0);
                    syncDrive();
                  }}
                  className="w-32 h-14 rounded-full bg-[#2a333b]/90 border-2 border-white/15 flex items-center justify-center touch-none cursor-grab"
                >
                  <div
                    className="w-11 h-11 rounded-full bg-[#eab308] shadow-md"
                    style={{ transform: `translateX(${wheelAngle}px)` }}
                  />
                </div>
              )}
            </div>

            {/* Pedals: BRAKE & GAS */}
            <div className="flex items-end gap-2.5 pointer-events-auto">
              <button
                onPointerDown={() => {
                  brakeRef.current = true;
                  syncDrive();
                }}
                onPointerUp={() => {
                  brakeRef.current = false;
                  syncDrive();
                }}
                onPointerLeave={() => {
                  brakeRef.current = false;
                  syncDrive();
                }}
                className="w-16 h-16 rounded-2xl bg-[#2a333b] active:bg-[#c9332b] text-white text-[11px] font-extrabold tracking-wider shadow-xl border border-white/10 cursor-pointer"
              >
                BRAKE
              </button>
              <button
                onPointerDown={() => {
                  gasRef.current = true;
                  syncDrive();
                }}
                onPointerUp={() => {
                  gasRef.current = false;
                  syncDrive();
                }}
                onPointerLeave={() => {
                  gasRef.current = false;
                  syncDrive();
                }}
                className="w-16 h-24 rounded-2xl bg-[#2a333b] active:bg-[#22543d] text-white text-[11px] font-extrabold tracking-wider shadow-xl border border-white/10 cursor-pointer"
              >
                GAS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === COASTWAY RAIL TRAIN CAB DASHBOARD === */}
      {isTrainCab && (
        <div className="fixed inset-x-0 bottom-0 p-3 sm:p-5 flex items-end justify-between gap-3 pointer-events-none">
          {/* Bottom-left signal, speed, route progress & cab buttons */}
          <div className="bg-[#181e24]/95 text-white rounded-2xl p-3.5 shadow-2xl border border-white/15 max-w-md w-full pointer-events-auto">
            <div className="flex items-center justify-between gap-3">
              {/* 3-aspect British colour-light signal */}
              <div className="bg-black rounded-lg p-1.5 flex flex-col gap-1 border border-white/15">
                <div className={`w-3 h-3 rounded-full ${state.trainCab.signal === 'red' ? 'bg-red-500' : 'bg-red-950'}`} />
                <div className={`w-3 h-3 rounded-full ${state.trainCab.signal === 'amber' ? 'bg-amber-400' : 'bg-amber-950'}`} />
                <div className={`w-3 h-3 rounded-full ${state.trainCab.signal === 'green' ? 'bg-emerald-400' : 'bg-emerald-950'}`} />
              </div>

              {/* Speed limit & actual speed */}
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full border-[3px] border-[#c9332b] bg-white text-[#1a1f24] font-extrabold text-sm flex items-center justify-center">
                  {state.trainCab.speedLimit}
                </div>
                <div className="font-mono">
                  <span className="text-2xl font-extrabold">{Math.round(state.trainCab.speedMph)}</span>
                  <span className="text-xs text-white/70 ml-1">mph</span>
                </div>
              </div>

              {/* Station info */}
              <div className="text-right">
                <p className="text-xs font-extrabold text-[#eab308]">
                  {COASTWAY_STATIONS[state.trainCab.stationIndex]?.name || 'Kindlewick'}
                </p>
                <p className="text-[11px] text-white/75">
                  Stop {Math.min(7, state.trainCab.stationIndex + 1)}/7 · Next {state.trainCab.nextSpeedDist}m
                </p>
              </div>
            </div>

            {state.trainCab.lastPenalty && (
              <p className="text-[11px] font-bold text-[#f87171] mt-1.5">{state.trainCab.lastPenalty}</p>
            )}

            {/* Track progress bar */}
            <div className="mt-2.5">
              <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-all"
                  style={{ width: `${(state.trainCab.distanceAlongTrack / 6000) * 100}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-white/60 mt-1">
                <span>Kindlewick</span>
                <span>Thornwick</span>
                <span>Saundersby</span>
              </div>
            </div>

            {/* Cab Buttons */}
            <div className="grid grid-cols-5 gap-1.5 mt-3">
              <button
                onClick={() => onTrainControl('doors')}
                className="relative py-2 rounded-xl bg-[#eab308] text-[#1a1f24] font-extrabold text-[11px] cursor-pointer"
              >
                {state.trainCab.doorsOpen ? 'Close' : 'Open'}
                {state.trainCab.boardingCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-[#c9332b] text-white text-[9px] flex items-center justify-center">
                    {state.trainCab.boardingCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => onTrainControl('eb')}
                className="py-2 rounded-xl bg-[#c9332b] text-white font-extrabold text-[11px] cursor-pointer"
              >
                ( ! ) EB
              </button>
              <button
                onClick={() => onTrainControl('reverser')}
                className="py-2 rounded-xl bg-[#475569] text-white font-bold text-[11px] cursor-pointer"
              >
                {state.trainCab.direction === 1 ? 'FWD' : 'REV'}
              </button>
              <button
                onClick={() => onTrainControl('horn')}
                className="py-2 rounded-xl bg-[#0284c7] text-white font-bold text-[11px] cursor-pointer"
              >
                Horn
              </button>
              <button
                onClick={() => onTrainControl('autopilot')}
                className={`py-2 rounded-xl font-bold text-[11px] cursor-pointer ${
                  state.trainCab.autopilot ? 'bg-[#22543d] text-white' : 'bg-white/15 text-white/80'
                }`}
              >
                Auto
              </button>
            </div>

            <button
              onClick={() => onTrainControl('end_turn')}
              className="w-full mt-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white/90 cursor-pointer"
            >
              End turn here &amp; collect pay
            </button>
          </div>

          {/* Right-side Vertical Dead-Man's Power / Brake Lever */}
          <div className="bg-[#181e24]/95 border border-white/15 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 pointer-events-auto">
            {[
              { n: 4, label: 'P4', cls: 'bg-emerald-600' },
              { n: 3, label: 'P3', cls: 'bg-emerald-700' },
              { n: 2, label: 'P2', cls: 'bg-emerald-800' },
              { n: 1, label: 'P1', cls: 'bg-emerald-900' },
              { n: 0, label: 'Off', cls: 'bg-slate-600' },
              { n: -1, label: 'B1', cls: 'bg-amber-700' },
              { n: -2, label: 'B2', cls: 'bg-orange-700' },
              { n: -3, label: 'B3', cls: 'bg-red-700' },
              { n: -4, label: 'EB', cls: 'bg-red-600' },
            ].map((notch) => (
              <button
                key={notch.n}
                onPointerDown={() => onTrainControl('lever', notch.n)}
                onPointerUp={() => {
                  // Dead-man's handle: releasing power snaps back to Off; brake notches hold
                  if (notch.n > 0) onTrainControl('lever', 0);
                }}
                className={`w-12 py-1.5 rounded-lg text-[11px] font-extrabold text-white transition cursor-pointer ${
                  state.trainCab.leverNotch === notch.n
                    ? `${notch.cls} ring-2 ring-[#eab308] scale-105`
                    : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {notch.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* === BOTTOM-RIGHT BIG RED / GREY CONTEXT ACTION + OPTIONAL SECONDARY ACTION === */}
      {(contextAction || secondaryAction) && !decoratingMode && !isTrainCab && !isScenicTrain && (
        <div
          className={`fixed ${
            isDrivingVehicle ? 'bottom-44 landscape:bottom-28 right-4' : 'bottom-6 landscape:bottom-3 right-6 landscape:right-3'
          } flex flex-col items-end gap-2.5 landscape:gap-1.5 pointer-events-auto`}
        >
          {secondaryAction && (
            <button
              onClick={() => {
                if (!secondaryAction.disabled) {
                  soundEngine.playClick();
                  secondaryAction.onTrigger();
                }
              }}
              className="px-4 py-2.5 landscape:px-3 landscape:py-1.5 rounded-full border-2 border-white shadow-xl bg-[#0f766e] hover:bg-[#0d625c] text-white font-extrabold text-xs tracking-tight transition active:scale-95 cursor-pointer max-w-[196px] text-center leading-tight"
            >
              {secondaryAction.label}
            </button>
          )}
          {contextAction && (
            <button
              onClick={() => {
                if (!contextAction.disabled) {
                  soundEngine.playClick();
                  contextAction.onTrigger();
                }
              }}
              className={`w-24 h-24 sm:w-28 sm:h-28 landscape:w-20 landscape:h-20 rounded-full border-[4px] border-white shadow-2xl flex items-center justify-center p-2.5 text-center leading-tight font-extrabold text-xs sm:text-sm landscape:text-[11px] text-white transition active:scale-95 ${
                contextAction.disabled
                  ? 'bg-[#6b7280] cursor-not-allowed opacity-90'
                  : 'bg-[#c9332b] hover:bg-[#b52a23] cursor-pointer'
              }`}
            >
              {contextAction.label}
            </button>
          )}
        </div>
      )}

      {/* === ANIMATED TIME-LAPSE SLEEP OVERLAY === */}
      {state.sleeping && (
        <div className="fixed inset-0 z-40 bg-[#0d1321]/82 flex flex-col items-center justify-center p-6 pointer-events-auto text-white">
          <div className="relative mb-6 h-16 w-24 flex items-center justify-center">
            <span className="text-4xl font-extrabold text-[#fef08a] animate-zzz">Z</span>
            <span className="text-2xl font-extrabold text-[#fef08a]/80 animate-zzz ml-3" style={{ animationDelay: '0.6s' }}>
              z
            </span>
          </div>
          <p className="text-xs uppercase tracking-[0.25em] text-white/65 font-bold">Sleeping peacefully</p>
          <p className="text-5xl font-extrabold font-mono mt-1">{formatTime(state.hour, state.minute, state.settings.clock24h)}</p>
          <p className="text-sm text-white/75 mt-2">
            Energy: <strong>{Math.round(state.energy)}%</strong> · Alarm set for {state.sleeping.wakeTimeStr}
          </p>
          <button
            onClick={() => {
              soundEngine.playClick();
              onWakeUp();
            }}
            className="mt-7 px-7 py-3 rounded-full bg-[#fbf9f4] hover:bg-white text-[#1a1f24] font-extrabold text-sm shadow-xl cursor-pointer"
          >
            Wake up
          </button>
        </div>
      )}
    </div>
  );
};
