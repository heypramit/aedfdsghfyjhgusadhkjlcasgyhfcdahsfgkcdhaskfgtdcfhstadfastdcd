import React, { useEffect, useRef, useState } from 'react';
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
  Trophy,
  Camera,
  Sparkles,
  User,
  BookOpen,
  Scale,
  Briefcase,
  Map,
  MessageCircle,
  Settings,
  Store,
  Package,
  Palette,
  Users,
  Megaphone,
  Star,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowLeftRight,
  Smartphone,
  IdCard,
  CloudSun,
  Signal,
  Receipt,
  WifiOff,
  Lock,
  Delete,
  KeyRound,
  TreePine,
  TrendingUp,
} from 'lucide-react';
import { BusinessPremises, BusinessTrade, GameState, PaymentMethod, PhoneTheme } from '../types/game';
import { formatTime, getDayName } from '../data/worldData';
import { PHONE_MODELS } from '../data/extendedData';
import { hasActiveKettlenetWifi } from '../state/useGameStore';
import { PhoneApps } from './PhoneApps';
import { BusinessApps } from './BusinessApps';
import { soundEngine } from '../audio/soundEngine';

interface SmartphoneOSProps {
  isOpen: boolean;
  activeApp: string | null;
  state: GameState;
  onClose: () => void;
  onSelectApp: (appId: string | null) => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  payCreditCardBill?: (cardId: keyof GameState['creditCards'], amount: number) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  triggerGoal: (id: string) => void;
  launchBusiness: (trade: BusinessTrade, premises: BusinessPremises, customName?: string, free?: boolean) => boolean;
  onCapturePhoto: () => void;
  onTeleportTo: (buildingId: string) => void;
  onOpenShopfrontWizard: () => void;
  onStartViewingProperty?: (propertyId: string) => void;
}

const ONLINE_REQUIRED_APPS = new Set([
  'scran',
  'kettle_cabs',
  'doorstep',
  'kettlenet',
  'weather',
  'hopkins',
  'phone_store',
]);

const THEME_STYLES: Record<PhoneTheme, { appBg: string; dockBg: string; headerTint?: string }> = {
  cream: { appBg: '#f7f5ef', dockBg: 'rgba(12, 18, 28, 0.38)' },
  midnight: { appBg: '#e4e9f2', dockBg: 'rgba(15, 23, 42, 0.68)', headerTint: '#111827' },
  sage: { appBg: '#edf4ee', dockBg: 'rgba(17, 45, 34, 0.52)' },
  rose: { appBg: '#fdf2f5', dockBg: 'rgba(88, 22, 48, 0.48)' },
  indigo: { appBg: '#eef2ff', dockBg: 'rgba(30, 27, 75, 0.56)' },
  sunset: { appBg: '#fdf5eb', dockBg: 'rgba(92, 34, 18, 0.50)' },
};

const APP_META: Record<
  string,
  {
    label: string;
    bg: string;
    bgEnd: string;
    headerBg: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  today: { label: 'Today', bg: '#2d6a4f', bgEnd: '#1b4332', headerBg: '#22543d', icon: Calendar },
  bank: { label: 'Bank', bg: '#2563eb', bgEnd: '#1e3a5f', headerBg: '#1e3a5f', icon: Landmark },
  trading: { label: 'Trade', bg: '#059669', bgEnd: '#064e3b', headerBg: '#065f46', icon: TrendingUp },
  id_wallet: { label: 'ID Wallet', bg: '#f97316', bgEnd: '#c2410c', headerBg: '#c2410c', icon: IdCard },
  weather: { label: 'Weather', bg: '#38bdf8', bgEnd: '#0369a1', headerBg: '#0369a1', icon: CloudSun },
  recharge: { label: 'Recharge', bg: '#3b82f6', bgEnd: '#1d4ed8', headerBg: '#1d4ed8', icon: Signal },
  bills: { label: 'Bills', bg: '#14b8a6', bgEnd: '#0f766e', headerBg: '#115e59', icon: Receipt },
  doorstep: { label: 'Doorstep', bg: '#2dd4bf', bgEnd: '#1d6b78', headerBg: '#2a7b88', icon: ShoppingBag },
  scran: { label: 'Scran', bg: '#f05438', bgEnd: '#c5301f', headerBg: '#e0462e', icon: Utensils },
  kettlenet: { label: 'Kettlenet', bg: '#8b5cf6', bgEnd: '#5b21b6', headerBg: '#6d28d9', icon: Wifi },
  christmas_shop: { label: 'Christmas', bg: '#14b8a6', bgEnd: '#0f766e', headerBg: '#0f766e', icon: TreePine },
  my_car: { label: 'My car', bg: '#dc2626', bgEnd: '#991b1b', headerBg: '#b91c1c', icon: Car },
  home: { label: 'Home', bg: '#10b981', bgEnd: '#0f766e', headerBg: '#0f766e', icon: Home },
  pets: { label: 'Pets', bg: '#f59e0b', bgEnd: '#b45309', headerBg: '#d99b38', icon: PawPrint },
  hopkins: { label: 'Hopkins', bg: '#4f6593', bgEnd: '#2e3e5c', headerBg: '#3b4d71', icon: Building2 },
  kettle_cabs: { label: 'Kindlewick Cabs', bg: '#27272a', bgEnd: '#09090b', headerBg: '#18181b', icon: Car },
  phone_store: { label: 'Phones', bg: '#6366f1', bgEnd: '#3730a3', headerBg: '#312e81', icon: Smartphone },
  goals: { label: 'Goals', bg: '#eab308', bgEnd: '#a16207', headerBg: '#b45309', icon: Trophy },
  camera: { label: 'Camera', bg: '#475569', bgEnd: '#1e293b', headerBg: '#334155', icon: Camera },
  finds: { label: 'Finds', bg: '#8b5cf6', bgEnd: '#5b21b6', headerBg: '#6d28d9', icon: Sparkles },
  me: { label: 'Me', bg: '#eb7b52', bgEnd: '#b84624', headerBg: '#c2522d', icon: User },
  handbook: { label: 'Handbook', bg: '#477a96', bgEnd: '#284a5e', headerBg: '#356078', icon: BookOpen },
  council: { label: 'Council', bg: '#9f2a42', bgEnd: '#6b1a2b', headerBg: '#7f2235', icon: Scale },
  jobs: { label: 'Jobs', bg: '#228b4e', bgEnd: '#14532d', headerBg: '#22543d', icon: Briefcase },
  map: { label: 'Map', bg: '#3b82f6', bgEnd: '#1d4ed8', headerBg: '#2563eb', icon: Map },
  natter: { label: 'Natter', bg: '#22c55e', bgEnd: '#15803d', headerBg: '#22543d', icon: MessageCircle },
  settings: { label: 'Settings', bg: '#64748b', bgEnd: '#334155', headerBg: '#374151', icon: Settings },
  // Business Page 2 Apps
  biz_shop: { label: 'Shop', bg: '#2d6a4f', bgEnd: '#1b4332', headerBg: '#22543d', icon: Store },
  biz_supplies: { label: 'Supplies', bg: '#d97706', bgEnd: '#92400e', headerBg: '#b45309', icon: Package },
  biz_catalogue: { label: 'Catalogue', bg: '#8b5cf6', bgEnd: '#5b21b6', headerBg: '#7c3aed', icon: Palette },
  biz_staff: { label: 'Staff', bg: '#2563eb', bgEnd: '#1e3a5f', headerBg: '#1e3a5f', icon: Users },
  biz_money: { label: 'Money', bg: '#14b8a6', bgEnd: '#0f766e', headerBg: '#0f766e', icon: Landmark },
  biz_marketing: { label: 'Marketing', bg: '#ef4444', bgEnd: '#991b1b', headerBg: '#c9332b', icon: Megaphone },
  biz_reviews: { label: 'Reviews', bg: '#eab308', bgEnd: '#a16207', headerBg: '#b45309', icon: Star },
};

const BIZ_APP_IDS = ['biz_shop', 'biz_supplies', 'biz_catalogue', 'biz_staff', 'biz_money', 'biz_marketing', 'biz_reviews'];
const DOCK_APP_IDS = ['jobs', 'map', 'natter', 'settings'];

export const SmartphoneOS: React.FC<SmartphoneOSProps> = ({
  isOpen,
  activeApp,
  state,
  onClose,
  onSelectApp,
  updateState,
  adjustMoney,
  payWithMethod,
  payCreditCardBill,
  pushToast,
  triggerGoal,
  launchBusiness,
  onCapturePhoto,
  onTeleportTo,
  onOpenShopfrontWizard,
  onStartViewingProperty,
}) => {
  const [page, setPage] = useState<0 | 1>(0);
  const [rearrangeMode, setRearrangeMode] = useState(false);

  // Lock screen & Passcode state
  const [isLocked, setIsLocked] = useState(false);
  const [showPasscodePad, setShowPasscodePad] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [slideProgress, setSlideProgress] = useState(0);
  const [isDraggingSlide, setIsDraggingSlide] = useState(false);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  const lockEnabled = state.settings.lockScreenEnabled !== false;
  const passcodeEnabled = !!state.settings.passcodeEnabled;
  const expectedPin = (state.settings.passcode || '1234').slice(0, 4);

  // Lock automatically whenever the phone is freshly opened (unless an app was explicitly deep-linked)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      if (lockEnabled && !activeApp) {
        setIsLocked(true);
        setShowPasscodePad(false);
        setPinEntry('');
        setPinError(false);
        setSlideProgress(0);
      } else {
        setIsLocked(false);
      }
    }
    if (!isOpen) {
      setShowPasscodePad(false);
      setPinEntry('');
      setSlideProgress(0);
      setIsDraggingSlide(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, lockEnabled, activeApp]);

  if (!isOpen) return null;

  const phoneSpec = PHONE_MODELS.find((m) => m.id === state.phoneModel) || PHONE_MODELS[0];
  const activeTheme: PhoneTheme = state.settings.phoneTheme || 'cream';
  const themeStyle = THEME_STYLES[activeTheme] || THEME_STYLES.cream;
  const activeWallpaper = state.settings.wallpaper || phoneSpec.defaultWallpaper;

  const unreadNatter = state.natterThreads.reduce((a, t) => a + t.unread, 0);
  const meta = activeApp ? APP_META[activeApp] : null;
  const requiredHomeApps = ['trading', 'christmas_shop', 'phone_store', 'id_wallet', 'weather', 'recharge', 'bills'];
  const townApps = Array.from(new Set([...state.appOrder, ...requiredHomeApps]));
  const hasHomeWifi = state.scene === 'home' && hasActiveKettlenetWifi(state);
  const isOfflineLocked =
    !!activeApp &&
    ONLINE_REQUIRED_APPS.has(activeApp) &&
    state.mobilePlan.daysLeft <= 0 &&
    !hasHomeWifi;

  const liveActivityText = state.activePublicRide
    ? `${state.activePublicRide.mode === 'train' ? '🚆' : '🚌'} ${Math.round(state.activePublicRide.progress * 100)}%`
    : state.activeTaxi
    ? state.activeTaxi.phase === 'in_ride'
      ? `🚕 ${Math.round(state.activeTaxi.rideProgress * 100)}%`
      : `🚕 ${Math.ceil(state.activeTaxi.etaMins)}m`
    : state.activeScranGig
    ? `🛵 £${(state.activeScranGig.basePay + state.activeScranGig.tipMax).toFixed(0)}`
    : state.activeScranOrder
    ? `🛵 ${Math.max(1, Math.ceil(state.activeScranOrder.etaMins))}m`
    : state.activeShift
    ? `💼 ${state.activeShift.progress}/${state.activeShift.target}`
    : null;

  const swapAppOrder = (idx: number) => {
    const base = [...townApps];
    const nextIdx = (idx + 1) % base.length;
    [base[idx], base[nextIdx]] = [base[nextIdx], base[idx]];
    updateState((prev) => ({ ...prev, appOrder: base }));
    soundEngine.playClick();
  };

  const completeSlideUnlock = () => {
    soundEngine.playClick();
    if (passcodeEnabled) {
      setShowPasscodePad(true);
      setSlideProgress(0);
    } else {
      setIsLocked(false);
      setSlideProgress(0);
    }
  };

  const handleSliderPointerMove = (clientX: number) => {
    const track = sliderTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const usable = Math.max(1, rect.width - 52);
    const pct = Math.max(0, Math.min(1, (clientX - rect.left - 26) / usable));
    setSlideProgress(pct);
    if (pct >= 0.78) {
      setIsDraggingSlide(false);
      completeSlideUnlock();
    }
  };

  const handlePinDigit = (digit: string) => {
    soundEngine.playClick();
    setPinError(false);
    const next = (pinEntry + digit).slice(0, 4);
    setPinEntry(next);
    if (next.length === 4) {
      if (next === expectedPin) {
        soundEngine.playGlintChime();
        setTimeout(() => {
          setIsLocked(false);
          setShowPasscodePad(false);
          setPinEntry('');
        }, 120);
      } else {
        setPinError(true);
        setTimeout(() => {
          setPinEntry('');
        }, 380);
      }
    }
  };

  const weatherBadgeIcon =
    state.weather === 'Sunny'
      ? '☀️'
      : state.weather === 'Heatwave'
      ? '🔥'
      : state.weather === 'Rainy'
      ? '🌧️'
      : state.weather === 'Stormy'
      ? '⛈️'
      : state.weather === 'Snowy'
      ? '❄️'
      : state.weather === 'Foggy'
      ? '🌫️'
      : '⛅';

  // Build up to 2 concise lock-screen notification cards
  const lockNotifications: { title: string; subtitle: string; badge: string; appId: string }[] = [];
  if (unreadNatter > 0) {
    const latest = state.natterThreads.find((t) => t.unread > 0);
    lockNotifications.push({
      title: latest ? latest.name : 'Natter',
      subtitle: latest?.messages[latest.messages.length - 1]?.text || `${unreadNatter} unread message(s)`,
      badge: '💬',
      appId: 'natter',
    });
  }
  if (state.activeTaxi) {
    lockNotifications.push({
      title: 'Kindlewick Cabs · Live Ride',
      subtitle: `${state.activeTaxi.driverName} (${state.activeTaxi.driverCar}) · ${state.activeTaxi.destName}`,
      badge: '🚕',
      appId: 'kettle_cabs',
    });
  } else if (state.activeScranOrder) {
    lockNotifications.push({
      title: `Scran · ${state.activeScranOrder.restaurantName}`,
      subtitle: `Courier arriving in ~${Math.max(1, Math.ceil(state.activeScranOrder.etaMins))} mins`,
      badge: '🛵',
      appId: 'scran',
    });
  } else {
    const dueBills = state.bills.filter((b) => b.status !== 'paid');
    if (dueBills.length > 0) {
      lockNotifications.push({
        title: `${dueBills.length} Utility Bill${dueBills.length > 1 ? 's' : ''} Due`,
        subtitle: `${dueBills[0].title} · £${(dueBills[0].amount + dueBills[0].lateFee).toFixed(2)}`,
        badge: '🧾',
        appId: 'bills',
      });
    }
  }

  const isClassicSE = phoneSpec.notchType === 'classic_bezel';
  const isWideNotch = phoneSpec.notchType === 'wide_notch';
  const isSlimNotch = phoneSpec.notchType === 'slim_notch';
  const isDynamicIsland = phoneSpec.notchType === 'dynamic_island';
  const isGoldUltra = phoneSpec.notchType === 'micro_island_gold';

  const resolvedHeaderBg = activeApp
    ? themeStyle.headerTint && activeTheme === 'midnight'
      ? themeStyle.headerTint
      : meta?.headerBg || '#356078'
    : 'transparent';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 bg-black/52 flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      {/* Slimmer Compact Smartphone Frame — responsive for both portrait and mobile landscape */}
      <div
        className={`w-[88vw] max-w-[338px] landscape:max-w-[390px] h-[86vh] landscape:h-[92vh] max-h-[680px] flex flex-col shadow-2xl transition-all duration-300 ${
          isClassicSE ? 'p-2.5 pt-3 pb-3' : 'p-2'
        }`}
        style={{
          backgroundColor: phoneSpec.frameBg,
          borderRadius: phoneSpec.outerRadius,
          borderWidth: isGoldUltra ? '4px' : '3px',
          borderStyle: 'solid',
          borderColor: phoneSpec.frameBorder,
          boxShadow: isGoldUltra
            ? '0 22px 55px rgba(234, 179, 8, 0.38), inset 0 0 0 1px rgba(254, 240, 138, 0.4)'
            : '0 24px 60px rgba(0, 0, 0, 0.65)',
        }}
      >
        {/* Classic SE Top Speaker Bezel */}
        {isClassicSE && (
          <div className="flex items-center justify-center gap-2 pb-2">
            <span className="w-2 h-2 rounded-full bg-zinc-700" />
            <span className="w-12 h-1.5 rounded-full bg-zinc-700" />
          </div>
        )}

        {/* Inner Screen */}
        <div
          className="flex-1 overflow-hidden flex flex-col relative select-none"
          style={{
            borderRadius: phoneSpec.screenRadius,
            background: activeApp && !isLocked ? themeStyle.appBg : activeWallpaper,
          }}
        >
          {/* Status Bar + Model-Specific Notch or Dynamic Island */}
          <div
            className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-bold shrink-0 text-white relative z-20"
            style={{ backgroundColor: isLocked ? 'transparent' : resolvedHeaderBg }}
          >
            <span className="font-mono z-10">{formatTime(state.hour, state.minute, state.settings.clock24h)}</span>

            {isClassicSE && (
              <span className="text-[9px] uppercase tracking-wider opacity-80 font-extrabold">KettleSE 4G</span>
            )}

            {isWideNotch && (
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-36 h-5 bg-black rounded-b-2xl flex items-center justify-center">
                <span className="w-10 h-1 rounded-full bg-zinc-800" />
              </div>
            )}

            {isSlimNotch && (
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-4.5 bg-black rounded-b-xl flex items-center justify-center gap-2">
                <span className="w-8 h-1 rounded-full bg-zinc-800" />
                <span className="w-2 h-2 rounded-full bg-slate-900 border border-slate-700" />
              </div>
            )}

            {(isDynamicIsland || isGoldUltra) && (
              <button
                type="button"
                onClick={() => {
                  if (isLocked) return;
                  if (state.activeTaxi) onSelectApp('kettle_cabs');
                  else if (state.activeScranOrder || state.activeScranGig) onSelectApp('scran');
                }}
                className={`h-5 rounded-full bg-black flex items-center justify-center gap-1.5 px-2.5 transition-all cursor-pointer ${
                  liveActivityText ? 'w-32' : isGoldUltra ? 'w-20' : 'w-24'
                } ${isGoldUltra ? 'ring-1 ring-amber-400/75' : ''}`}
                title="Dynamic Island"
              >
                {liveActivityText ? (
                  <span className="text-[9px] font-black text-amber-300 tracking-tight truncate">
                    {liveActivityText}
                  </span>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-slate-800 border border-indigo-500/40" />
                    <span className={`w-1.5 h-1.5 rounded-full ${isGoldUltra ? 'bg-amber-400' : 'bg-emerald-500'}`} />
                  </>
                )}
              </button>
            )}

            <div className="flex items-center gap-1.5 z-10">
              <span>
                {hasHomeWifi ? 'Wi-Fi' : state.mobilePlan.daysLeft <= 0 ? 'No Data' : isClassicSE ? '4G' : '5G'}
              </span>
              <span>95%</span>
            </div>
          </div>

          {/* === INTERACTIVE LOCK SCREEN === */}
          {isLocked ? (
            <div className="flex-1 flex flex-col justify-between px-5 pt-4 pb-5 text-white relative">
              {!showPasscodePad ? (
                <>
                  {/* Top Clock & Date */}
                  <div className="text-center mt-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/28 border border-white/15 text-[11px] font-bold mb-2">
                      <Lock className="w-3 h-3 text-amber-300" />
                      <span>{getDayName(state.day)}, Day {state.day} · {state.season}</span>
                    </div>
                    <div className="text-[54px] leading-none font-black tracking-tight drop-shadow-md font-mono">
                      {formatTime(state.hour, state.minute, state.settings.clock24h)}
                    </div>
                    <div className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-white/90 bg-white/14 px-3 py-1 rounded-full border border-white/15">
                      <span>{weatherBadgeIcon} {state.weather}</span>
                      <span className="opacity-50">|</span>
                      <span>£{state.cash.toFixed(0)}</span>
                    </div>
                  </div>

                  {/* Lock Screen Notifications */}
                  <div className="space-y-2 my-auto py-3">
                    {lockNotifications.slice(0, 2).map((n, i) => (
                      <div
                        key={i}
                        className="rounded-2xl bg-black/42 border border-white/15 p-3 flex items-center gap-2.5 shadow-lg"
                      >
                        <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-base shrink-0">
                          {n.badge}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold truncate">{n.title}</div>
                          <div className="text-[11px] text-white/75 truncate">{n.subtitle}</div>
                        </div>
                      </div>
                    ))}
                    {lockNotifications.length === 0 && (
                      <div className="text-center text-xs text-white/70 font-semibold py-2">
                        All quiet on Kindlewick
                      </div>
                    )}
                  </div>

                  {/* Interactive Slide-to-Unlock Bar */}
                  <div className="space-y-2">
                    <div
                      ref={sliderTrackRef}
                      onPointerMove={(e) => {
                        if (isDraggingSlide) handleSliderPointerMove(e.clientX);
                      }}
                      onPointerUp={() => {
                        if (isDraggingSlide) {
                          setIsDraggingSlide(false);
                          if (slideProgress < 0.78) setSlideProgress(0);
                        }
                      }}
                      onPointerLeave={() => {
                        if (isDraggingSlide) {
                          setIsDraggingSlide(false);
                          if (slideProgress < 0.78) setSlideProgress(0);
                        }
                      }}
                      className="relative h-14 rounded-full bg-black/45 border border-white/25 p-1.5 flex items-center overflow-hidden shadow-xl"
                    >
                      {/* Fill trail */}
                      <div
                        className="absolute inset-y-0 left-0 bg-emerald-400/30 rounded-full transition-all duration-75"
                        style={{ width: `${Math.max(14, slideProgress * 100)}%` }}
                      />
                      {/* Draggable Thumb */}
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setIsDraggingSlide(true);
                        }}
                        style={{
                          transform: `translateX(${slideProgress * 228}px)`,
                        }}
                        className="relative z-10 w-11 h-11 rounded-full bg-white text-slate-900 shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag right to unlock"
                      >
                        <ChevronRight className="w-5 h-5 stroke-[2.6]" />
                      </button>
                      {/* Label (also clickable fallback) */}
                      <button
                        type="button"
                        onClick={completeSlideUnlock}
                        className="flex-1 text-center pr-6 text-xs font-extrabold tracking-wide text-white/90 hover:text-white cursor-pointer"
                      >
                        {passcodeEnabled ? 'Slide to enter PIN →' : 'Slide to unlock →'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between px-2 text-[10px] text-white/70 font-bold">
                      <span>{phoneSpec.name}</span>
                      <button
                        type="button"
                        onClick={onClose}
                        className="hover:text-white cursor-pointer"
                      >
                        Put phone away
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* === 4-DIGIT PASSCODE KEYPAD === */
                <div className="flex-1 flex flex-col justify-between py-2">
                  <div className="text-center space-y-2 mt-2">
                    <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 mx-auto flex items-center justify-center">
                      <KeyRound className="w-5 h-5 text-amber-300" />
                    </div>
                    <h3 className="text-base font-black tracking-tight">Enter Passcode</h3>
                    <p className={`text-[11px] font-bold ${pinError ? 'text-rose-300' : 'text-white/70'}`}>
                      {pinError
                        ? 'Incorrect passcode — try again'
                        : expectedPin === '1234'
                        ? 'Enter 4-digit PIN (default: 1234)'
                        : 'Enter your 4-digit phone PIN'}
                    </p>
                    {/* 4 PIN Dots */}
                    <div className="flex items-center justify-center gap-3.5 pt-2">
                      {[0, 1, 2, 3].map((idx) => (
                        <span
                          key={idx}
                          className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                            pinError
                              ? 'border-rose-400 bg-rose-400/70'
                              : idx < pinEntry.length
                              ? 'border-white bg-white scale-110'
                              : 'border-white/50 bg-transparent'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Numeric Pad */}
                  <div className="grid grid-cols-3 gap-2.5 max-w-[244px] mx-auto w-full my-auto">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handlePinDigit(d)}
                        className="h-14 rounded-2xl bg-white/16 hover:bg-white/26 active:scale-95 border border-white/15 text-xl font-black text-white shadow cursor-pointer transition"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasscodePad(false);
                        setPinEntry('');
                        setPinError(false);
                      }}
                      className="h-14 rounded-2xl bg-black/25 hover:bg-black/40 text-xs font-extrabold text-white/85 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePinDigit('0')}
                      className="h-14 rounded-2xl bg-white/16 hover:bg-white/26 active:scale-95 border border-white/15 text-xl font-black text-white shadow cursor-pointer transition"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setPinEntry((p) => p.slice(0, -1));
                        setPinError(false);
                      }}
                      className="h-14 rounded-2xl bg-black/25 hover:bg-black/40 flex items-center justify-center text-white cursor-pointer"
                      title="Backspace"
                    >
                      <Delete className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : activeApp && meta ? (
            <>
              <div
                className="px-4 pb-3 pt-1 flex items-center justify-between text-white shrink-0 shadow-sm"
                style={{ backgroundColor: resolvedHeaderBg }}
              >
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectApp(null);
                  }}
                  className="w-8 h-8 rounded-full bg-white/18 hover:bg-white/28 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h3 className="text-base font-extrabold tracking-tight">{meta.label}</h3>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                  }}
                  className="w-8 h-8 rounded-full bg-white/18 hover:bg-white/28 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto phone-scroll" style={{ backgroundColor: themeStyle.appBg }}>
                {isOfflineLocked ? (
                  <div className="p-6 flex flex-col items-center justify-center text-center h-full space-y-4">
                    <div className="w-16 h-16 rounded-3xl bg-rose-100 text-rose-700 flex items-center justify-center">
                      <WifiOff className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-base font-black text-slate-900">Mobile Data Expired</h4>
                      <p className="text-xs text-slate-600 leading-relaxed max-w-[240px]">
                        <strong>{meta.label}</strong> needs an active KettleTel SIM recharge (or Home KettleNet Wi-Fi) to go online.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectApp('recharge');
                      }}
                      className="w-full max-w-[230px] py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md cursor-pointer"
                    >
                      Recharge Mobile Plan Now
                    </button>
                    <button
                      onClick={() => onSelectApp(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Back to Home Screen
                    </button>
                  </div>
                ) : activeApp.startsWith('biz_') ? (
                  <BusinessApps
                    appId={activeApp}
                    state={state}
                    updateState={updateState}
                    adjustMoney={adjustMoney}
                    pushToast={pushToast}
                    onOpenShopfrontWizard={() => {
                      onClose();
                      onOpenShopfrontWizard();
                    }}
                  />
                ) : (
                  <PhoneApps
                    appId={activeApp}
                    state={state}
                    updateState={updateState}
                    adjustMoney={adjustMoney}
                    payWithMethod={payWithMethod}
                    payCreditCardBill={payCreditCardBill}
                    pushToast={pushToast}
                    triggerGoal={triggerGoal}
                    launchBusiness={launchBusiness}
                    onClosePhone={onClose}
                    onOpenApp={(id) => onSelectApp(id)}
                    onCapturePhoto={onCapturePhoto}
                    onTeleportTo={onTeleportTo}
                    onStartViewingProperty={onStartViewingProperty}
                  />
                )}
              </div>
            </>
          ) : (
            /* === HOME SCREEN === */
            <div className="flex-1 flex flex-col justify-between p-3 overflow-hidden">
              <div className="flex items-center justify-between text-white/95 px-1">
                <div>
                  <span className="text-xs font-extrabold block leading-none drop-shadow-sm">
                    {page === 0 ? 'Kindlewick' : state.business?.shopfront.name || 'Business Apps'}
                  </span>
                  <span className="text-[9px] text-white/75 font-bold">
                    {phoneSpec.name} · {weatherBadgeIcon} {state.weather}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {page === 0 && (
                    <button
                      onClick={() => setRearrangeMode((r) => !r)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                        rearrangeMode ? 'bg-[#eab308] text-[#1a1f24]' : 'bg-black/25 text-white border border-white/15'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" /> {rearrangeMode ? 'Done' : 'Arrange'}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setIsLocked(true);
                      setShowPasscodePad(false);
                      setPinEntry('');
                    }}
                    className="w-6 h-6 rounded-full bg-black/25 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                    title="Lock Phone"
                  >
                    <Lock className="w-3 h-3" />
                  </button>
                  <button
                    onClick={onClose}
                    className="w-6 h-6 rounded-full bg-black/25 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Scrollable 4-Column App Grid with Layered Glossy Icons */}
              <div className="grid grid-cols-4 gap-x-2 gap-y-2.5 my-auto py-1.5 overflow-y-auto phone-scroll">
                {(page === 0 ? townApps : BIZ_APP_IDS).map((id, idx) => {
                  const m = APP_META[id];
                  if (!m) return null;
                  const Icon = m.icon;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        if (rearrangeMode && page === 0) {
                          swapAppOrder(idx);
                        } else {
                          soundEngine.playClick();
                          onSelectApp(id);
                        }
                      }}
                      className="flex flex-col items-center gap-1 group cursor-pointer"
                    >
                      <div
                        className={`relative w-11 h-11 rounded-[14px] shadow-lg flex items-center justify-center text-white border border-white/25 overflow-hidden transition duration-150 group-hover:scale-105 group-active:scale-95 ${
                          rearrangeMode && page === 0 ? 'ring-2 ring-[#eab308]' : ''
                        }`}
                        style={{
                          background: `linear-gradient(145deg, ${m.bg} 0%, ${m.bgEnd} 100%)`,
                          boxShadow: '0 6px 14px rgba(0,0,0,0.28), inset 0 1px 1px rgba(255,255,255,0.35)',
                        }}
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-1/2 pointer-events-none"
                          style={{
                            background: 'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 100%)',
                          }}
                        />
                        <Icon className="w-5 h-5 relative z-10 drop-shadow-sm" />
                      </div>
                      <span className="text-[9.5px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] truncate max-w-full">
                        {m.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Page Switcher */}
              <div className="flex justify-center items-center gap-2 pb-1.5">
                <button
                  onClick={() => setPage(0)}
                  className={`px-3 py-1 rounded-full text-[10px] font-extrabold cursor-pointer shadow-sm ${
                    page === 0 ? 'bg-white text-[#1a1f24]' : 'bg-black/30 text-white border border-white/15'
                  }`}
                >
                  Town
                </button>
                <button
                  onClick={() => setPage(1)}
                  className={`px-3 py-1 rounded-full text-[10px] font-extrabold cursor-pointer shadow-sm ${
                    page === 1 ? 'bg-[#eab308] text-[#1a1f24]' : 'bg-black/30 text-white border border-white/15'
                  }`}
                >
                  Business {state.business ? '★' : ''}
                </button>
              </div>

              {/* 4-Icon Bottom Dock */}
              <div
                className="rounded-3xl p-2 grid grid-cols-4 gap-2 border border-white/18 shadow-xl"
                style={{ backgroundColor: themeStyle.dockBg }}
              >
                {DOCK_APP_IDS.map((id) => {
                  const m = APP_META[id];
                  const Icon = m.icon;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectApp(id);
                      }}
                      className="relative flex flex-col items-center gap-1 group cursor-pointer"
                    >
                      <div
                        className="relative w-11 h-11 rounded-[14px] shadow-md flex items-center justify-center text-white border border-white/25 overflow-hidden transition group-hover:scale-105"
                        style={{
                          background: `linear-gradient(145deg, ${m.bg} 0%, ${m.bgEnd} 100%)`,
                          boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.35)',
                        }}
                      >
                        <Icon className="w-5 h-5 drop-shadow-sm" />
                      </div>
                      {id === 'natter' && unreadNatter > 0 && (
                        <span className="absolute -top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#c9332b] text-white text-[9px] font-extrabold flex items-center justify-center ring-2 ring-white/80">
                          {unreadNatter}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-white/95 drop-shadow-sm">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Home Gesture Bar */}
          {!isClassicSE && (
            <div
              className="py-1.5 flex justify-center shrink-0"
              style={{ backgroundColor: activeApp && !isLocked ? themeStyle.appBg : 'transparent' }}
            >
              <button
                onClick={() => {
                  if (isLocked) return;
                  if (activeApp) onSelectApp(null);
                  else onClose();
                }}
                className={`w-28 h-1 rounded-full cursor-pointer ${
                  isGoldUltra ? 'bg-amber-400/80' : activeApp && !isLocked ? 'bg-black/25' : 'bg-white/60'
                }`}
              />
            </div>
          )}
        </div>

        {/* Classic KettlePhone SE Physical Touch Home Button */}
        {isClassicSE && (
          <div className="pt-2.5 flex justify-center">
            <button
              onClick={() => {
                soundEngine.playClick();
                if (isLocked) {
                  completeSlideUnlock();
                } else if (activeApp) {
                  onSelectApp(null);
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full border-2 border-zinc-500 bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
              title="Home Button"
            >
              <span className="w-3.5 h-3.5 rounded-sm border border-zinc-500" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
