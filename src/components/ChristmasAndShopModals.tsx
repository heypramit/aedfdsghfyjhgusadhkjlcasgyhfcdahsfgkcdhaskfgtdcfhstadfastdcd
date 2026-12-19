import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  TreePine,
  X,
  Check,
  Power,
  Store,
  SprayCan,
  LayoutGrid,
  Paintbrush,
  Clock,
  Star,
  Scissors,
  Coffee,
  Flame,
  ChevronRight,
  Wifi,
} from 'lucide-react';
import {
  ChristmasLightAnim,
  ChristmasLightHangStyle,
  ChristmasLightZone,
  GameState,
  MountedChristmasLight,
} from '../types/game';
import { CHRISTMAS_SHOP_ITEMS, ChristmasShopItemDef, PROPERTY_CATALOG } from '../data/extendedData';
import { isChristmasSeason } from '../state/useGameStore';
import { soundEngine } from '../audio/soundEngine';

/* ============================================================================
 * 1. CHRISTMAS SHOP PHONE APP (Teal Header · 1 Dec – Twelfth Night)
 * ============================================================================ */
interface ChristmasShopAppProps {
  state: GameState;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

export const ChristmasShopApp: React.FC<ChristmasShopAppProps> = ({
  state,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  const [tab, setTab] = useState<'all' | 'trees' | 'indoor' | 'outdoor'>('all');
  const [selected, setSelected] = useState<ChristmasShopItemDef | null>(null);
  const shopOpen = isChristmasSeason(state) || state.sandbox.open247;
  const cl = state.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };

  const getSectionIcon = (item: ChristmasShopItemDef) =>
    item.section === 'trees' ? '🎄' : item.section === 'indoor' ? '🎅' : item.motif === 'snowflake' ? '❄️' : item.motif === 'star' ? '⭐' : '✨';
  const getSectionLabel = (item: ChristmasShopItemDef) =>
    item.section === 'trees' ? 'Trees' : item.section === 'indoor' ? 'Indoor Decor' : 'Lights for Outside';

  const buyItem = (item: ChristmasShopItemDef) => {
    if (!adjustMoney(-item.price, `Christmas shop: ${item.name}`)) return;
    soundEngine.playCashRegister();
    const kind: 'indoor' | 'outdoor' = item.section === 'outdoor' ? 'outdoor' : 'indoor';
    updateState((prev) => {
      const cur = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
      return {
        ...prev,
        christmasLights: {
          ...cur,
          pendingOrders: [
            ...cur.pendingOrders,
            {
              id: `xord_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              itemId: item.id,
              name: item.name,
              kind,
              category: kind,
              deliverDay: prev.day + 1,
              deliveryDay: prev.day + 1,
            },
          ],
        },
      };
    });
    pushToast(`Ordered! ${item.name} arrives tomorrow around 08:15.`, 'green', '🎄');
    setSelected(null);
  };

  if (!shopOpen) {
    return (
      <div className="p-4 text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-teal-900/12 text-teal-800 flex items-center justify-center">
          <TreePine className="w-8 h-8" />
        </div>
        <h3 className="text-base font-black text-slate-900">Christmas shop is closed</h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          The festive catalogue opens from <strong>1 December through Twelfth Night (5 January)</strong> — or during Winter in Kindlewick!
        </p>
        <p className="text-[11px] text-teal-700 font-bold">
          Tip: You can switch to Winter / 18 Dec Christmas anytime in Sandbox → Time &amp; Sky.
        </p>
      </div>
    );
  }

  const filtered = CHRISTMAS_SHOP_ITEMS.filter((it) => {
    if (tab === 'all') return true;
    return it.section === tab;
  });

  if (selected) {
    return (
      <div className="p-3 space-y-3">
        <button
          onClick={() => setSelected(null)}
          className="text-xs font-extrabold text-teal-800 hover:underline cursor-pointer"
        >
          ← Back to catalogue
        </button>
        <div className="bg-white rounded-2xl p-4 border border-teal-900/10 shadow-sm space-y-3">
          <div className="h-28 rounded-xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-950 flex flex-col items-center justify-center text-white relative overflow-hidden">
            <span className="text-5xl drop-shadow">{getSectionIcon(selected)}</span>
            <span className="text-[10px] font-black uppercase tracking-wider mt-1 text-teal-200">
              {getSectionLabel(selected)}
            </span>
          </div>
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900 leading-tight">{selected.name}</h3>
              <span className="text-base font-black text-teal-800 shrink-0">£{selected.price}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{selected.description}</p>
          </div>
          <div className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-[11px] text-teal-900 font-semibold">
            {selected.section !== 'outdoor'
              ? '🏠 Delivered tomorrow around 08:15 into your Home Decorating storage.'
              : '✨ Delivered tomorrow around 08:15. Stand on the pavement outside your front window to hang it!'}
          </div>
          <button
            onClick={() => buyItem(selected)}
            className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black shadow-md cursor-pointer"
          >
            Buy · free delivery (£{selected.price})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3">
      <div className="rounded-2xl bg-gradient-to-br from-teal-800 to-emerald-950 text-white p-3.5 shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-extrabold text-teal-200">
              Kindlewick Festive Store
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">Christmas shop</h3>
          </div>
          <span className="text-2xl">🎄</span>
        </div>
        <p className="text-[11px] text-teal-100/90 mt-1">
          Free next-morning delivery around 08:15 straight to {state.currentHomeAddress}.
        </p>
      </div>

      {/* Category tabs */}
      <div className="grid grid-cols-4 gap-1">
        {[
          { id: 'all', label: 'All' },
          { id: 'trees', label: 'Trees' },
          { id: 'indoor', label: 'Indoor' },
          { id: 'outdoor', label: 'Outside' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              soundEngine.playClick();
              setTab(t.id as typeof tab);
            }}
            className={`py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
              tab === t.id ? 'bg-teal-700 text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Pending next-morning deliveries */}
      {cl.pendingOrders.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 space-y-1">
          <p className="text-[10px] font-black uppercase text-amber-900">Arriving tomorrow ~08:15</p>
          {cl.pendingOrders.map((o) => (
            <p key={o.id} className="text-[11px] text-amber-800 font-semibold">
              • {o.name} (Day {o.deliverDay})
            </p>
          ))}
        </div>
      )}

      {/* Product cards */}
      <div className="space-y-2">
        {filtered.map((item) => {
          const ownedCount =
            item.section === 'outdoor'
              ? cl.ownedOutdoorItems[item.id] || 0
              : state.furnitureStorage.find((s) => s.itemId === item.id)?.qty || 0;
          return (
            <button
              key={item.id}
              onClick={() => {
                soundEngine.playClick();
                setSelected(item);
              }}
              className="w-full bg-white hover:bg-teal-50/40 rounded-2xl p-2.5 border border-slate-200/80 shadow-xs flex items-center gap-2.5 text-left cursor-pointer transition"
            >
              <div className="w-11 h-11 rounded-xl bg-teal-900/8 flex items-center justify-center text-2xl shrink-0">
                {getSectionIcon(item)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-slate-900 truncate">{item.name}</p>
                <p className="text-[10px] text-slate-500 truncate">{getSectionLabel(item)}</p>
                {ownedCount > 0 && (
                  <span className="inline-block mt-0.5 text-[9px] font-black text-teal-700">
                    Owned: {ownedCount}
                  </span>
                )}
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-black text-teal-800 block">£{item.price}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 ml-auto" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. INTERACTIVE OUTDOOR HOUSE CHRISTMAS LIGHTS EDITOR
 * ============================================================================ */
interface ChristmasLightsEditorModalProps {
  isOpen: boolean;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

const HANG_STYLES: { id: ChristmasLightHangStyle; label: string }[] = [
  { id: 'round_it', label: 'Round it' },
  { id: 'arch_top', label: 'An arch over the top' },
  { id: 'curtain', label: 'A curtain of lights' },
  { id: 'icicles', label: 'Icicles' },
  { id: 'straight_run', label: 'A straight run' },
  { id: 'swags', label: 'Swags' },
];

const BULB_COLOURS = [
  { id: '#fde68a', label: 'Warm White' },
  { id: '#ffffff', label: 'Ice White' },
  { id: 'multi', label: 'Multicolour' },
  { id: '#ef4444', label: 'Ruby Red' },
  { id: '#38bdf8', label: 'Frost Blue' },
  { id: '#22c55e', label: 'Holly Green' },
];

const ANIM_MODES: { id: ChristmasLightAnim; label: string }[] = [
  { id: 'steady', label: 'Steady' },
  { id: 'twinkling', label: 'Twinkling' },
  { id: 'chasing', label: 'Chasing' },
  { id: 'glowing', label: 'Glowing' },
  { id: 'blinking', label: 'Blinking' },
  { id: 'sparkling', label: 'Sparkling' },
];

export const ChristmasLightsEditorModal: React.FC<ChristmasLightsEditorModalProps> = ({
  isOpen,
  state,
  onClose,
  updateState,
  pushToast,
}) => {
  const cl = state.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
  const [mode, setMode] = useState<'manage' | 'edit'>(cl.mounted.length > 0 ? 'manage' : 'edit');
  const [selectedZone, setSelectedZone] = useState<ChristmasLightZone | null>(null);
  const [hangStyle, setHangStyle] = useState<ChristmasLightHangStyle>('round_it');
  const [bulbColor, setBulbColor] = useState<string>('#fde68a');
  const [animMode, setAnimMode] = useState<ChristmasLightAnim>('twinkling');
  const [motifChoice, setMotifChoice] = useState<'star' | 'snowflake' | 'noel' | 'wreath' | 'custom_sign'>('star');
  const [customSignText, setCustomSignText] = useState<string>('NOEL');

  useEffect(() => {
    if (isOpen) {
      setMode(cl.mounted.length > 0 ? 'manage' : 'edit');
      setSelectedZone(null);
    }
  }, [isOpen, cl.mounted.length]);

  if (!isOpen) return null;

  const propDef = PROPERTY_CATALOG.find((p) => p.id === state.currentHomeId);
  const isTwoStorey = (propDef?.storeys ?? 1) >= 2 || (propDef?.bedrooms ?? 1) >= 2;

  const zones: {
    id: ChristmasLightZone;
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
    isMotif?: boolean;
    requiredItem: string;
  }[] = [
    { id: 'gutter', label: 'Roofline gutter', x: 18, y: isTwoStorey ? 34 : 58, w: 244, h: 14, requiredItem: 'xmas_lights_gutter' },
    ...(isTwoStorey
      ? [
          { id: 'upstairs_left' as ChristmasLightZone, label: 'Upstairs window L', x: 38, y: 60, w: 54, h: 42, requiredItem: 'xmas_lights_window' },
          { id: 'upstairs_right' as ChristmasLightZone, label: 'Upstairs window R', x: 188, y: 60, w: 54, h: 42, requiredItem: 'xmas_lights_window' },
          { id: 'floor_band' as ChristmasLightZone, label: 'First-floor band', x: 24, y: 112, w: 232, h: 12, requiredItem: 'xmas_lights_gutter' },
        ]
      : []),
    { id: 'front_window', label: 'Front / bay window', x: 34, y: 132, w: 82, h: 52, requiredItem: 'xmas_lights_window' },
    { id: 'front_door', label: 'Front door', x: 176, y: 132, w: 48, h: 74, requiredItem: 'xmas_lights_door' },
    { id: 'wall_1', label: 'Wall motif left', x: 126, y: isTwoStorey ? 68 : 138, w: 28, h: 28, isMotif: true, requiredItem: 'xmas_motif_star' },
    { id: 'wall_2', label: 'Wall motif right', x: 234, y: 142, w: 28, h: 28, isMotif: true, requiredItem: 'xmas_motif_noel' },
  ];

  const getMounted = (z: ChristmasLightZone) => cl.mounted.find((m) => m.zone === z);

  const handleZoneClick = (z: (typeof zones)[number]) => {
    soundEngine.playClick();
    setSelectedZone(z.id);
    const ex = getMounted(z.id);
    if (ex) {
      setHangStyle(ex.hangStyle);
      setBulbColor(ex.color);
      setAnimMode(ex.animation || ex.anim || 'twinkling');
      if (ex.motif) setMotifChoice(ex.motif);
      if (ex.customSignText) setCustomSignText(ex.customSignText);
    } else {
      setHangStyle(z.id === 'gutter' || z.id === 'floor_band' ? 'icicles' : 'round_it');
    }
  };

  const handlePutItUp = () => {
    if (!selectedZone) return;
    const zoneDef = zones.find((z) => z.id === selectedZone);
    if (!zoneDef) return;
    soundEngine.playGlintChime();
    const newEntry: MountedChristmasLight = {
      zone: selectedZone,
      itemId: zoneDef.isMotif ? `xmas_motif_${motifChoice}` : zoneDef.requiredItem,
      hangStyle,
      color: bulbColor,
      animation: animMode,
      motif: zoneDef.isMotif ? motifChoice : selectedZone === 'front_door' && motifChoice === 'wreath' ? 'wreath' : undefined,
      customSignText: motifChoice === 'custom_sign' ? (customSignText.trim().slice(0, 12) || 'NOEL') : motifChoice === 'noel' ? 'NOEL' : undefined,
    };
    updateState((prev) => {
      const cur = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
      const filtered = cur.mounted.filter((m) => m.zone !== selectedZone);
      return {
        ...prev,
        xmasLightsHome: true,
        christmasLights: {
          ...cur,
          lightsEnabled: true,
          mounted: [...filtered, newEntry],
        },
      };
    });
    pushToast(`✨ Put up ${zoneDef.label} lights! They glow automatically after dark.`, 'green', '✨');
    setSelectedZone(null);
  };

  const handleRemoveZone = (z: ChristmasLightZone) => {
    soundEngine.playClick();
    updateState((prev) => {
      const cur = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
      const nextMounted = cur.mounted.filter((m) => m.zone !== z);
      return {
        ...prev,
        xmasLightsHome: nextMounted.length > 0,
        christmasLights: { ...cur, mounted: nextMounted },
      };
    });
    setSelectedZone(null);
  };

  const togglePower = () => {
    soundEngine.playClick();
    updateState((prev) => {
      const cur = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
      const nextOn = !cur.lightsEnabled;
      return {
        ...prev,
        xmasLightsHome: nextOn && cur.mounted.length > 0,
        christmasLights: { ...cur, lightsEnabled: nextOn },
      };
    });
    pushToast(cl.lightsEnabled ? 'Switched outdoor Christmas lights off.' : '✨ Switched outdoor Christmas lights on!', 'charcoal', '💡');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3">
      <div className="w-full max-w-[400px] max-h-[88vh] bg-[#fdfaf3] text-[#1a1f24] rounded-3xl shadow-2xl border-2 border-[#0f766e]/30 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 bg-[#0f766e] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="text-sm font-black leading-none">Christmas lights outside</h3>
              <p className="text-[10px] text-teal-100 mt-0.5">{state.currentHomeAddress}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto phone-scroll space-y-3">
          {mode === 'manage' ? (
            <div className="space-y-2.5">
              <div className="rounded-2xl bg-[#101c26] p-3.5 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-black">
                    {cl.mounted.length} display zone{cl.mounted.length === 1 ? '' : 's'} mounted
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {cl.lightsEnabled ? 'Switched on · auto-lit after dusk' : 'Currently switched off'}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${cl.lightsEnabled ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-300'}`}>
                  {cl.lightsEnabled ? 'ON' : 'OFF'}
                </span>
              </div>

              <button
                onClick={togglePower}
                className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <Power className="w-4 h-4 text-amber-300" />
                {cl.lightsEnabled ? 'Switch them off' : 'Switch them on'}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setMode('edit');
                }}
                className="w-full py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black cursor-pointer"
              >
                Change the lights
              </button>
              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
              >
                Leave them
              </button>
            </div>
          ) : (
            <>
              <p className="text-[11px] text-slate-600 font-semibold">
                Tap any dashed area on your front facade to hang lights or wall motifs.
              </p>

              {/* Interactive Front-Elevation House Facade Diagram */}
              <div className="rounded-2xl bg-[#0f1722] p-3 border border-slate-700/60 shadow-inner">
                <svg viewBox="0 0 280 220" className="w-full h-auto select-none">
                  {/* Night sky stars */}
                  <circle cx="30" cy="18" r="1.2" fill="#fde68a" opacity="0.8" />
                  <circle cx="95" cy="12" r="1" fill="#ffffff" opacity="0.7" />
                  <circle cx="235" cy="16" r="1.4" fill="#fde68a" opacity="0.8" />
                  {/* Roof */}
                  <polygon
                    points={isTwoStorey ? '12,42 140,8 268,42' : '12,66 140,28 268,66'}
                    fill="#334155"
                    stroke="#64748b"
                    strokeWidth="1.5"
                  />
                  {/* Brick Wall */}
                  <rect
                    x="22"
                    y={isTwoStorey ? 42 : 66}
                    width="236"
                    height={isTwoStorey ? 166 : 142}
                    fill="#8f4734"
                    stroke="#5c2d20"
                    strokeWidth="1.5"
                  />
                  {/* Pavement */}
                  <rect x="0" y="206" width="280" height="14" fill="#94a3b8" />
                  {/* Architectural windows & door */}
                  {isTwoStorey && (
                    <>
                      <rect x="42" y="64" width="46" height="34" fill="#fef3c7" opacity="0.28" stroke="#e2e8f0" strokeWidth="2" />
                      <rect x="192" y="64" width="46" height="34" fill="#fef3c7" opacity="0.28" stroke="#e2e8f0" strokeWidth="2" />
                    </>
                  )}
                  <rect x="38" y="136" width="74" height="44" fill="#fef3c7" opacity="0.34" stroke="#e2e8f0" strokeWidth="2" />
                  <rect x="180" y="136" width="40" height="70" fill="#14532d" stroke="#e2e8f0" strokeWidth="2" />
                  <circle cx="212" cy="172" r="2.5" fill="#fbbf24" />

                  {/* Clickable Dashed Zones & Live Lit Preview */}
                  {zones.map((z) => {
                    const m = getMounted(z.id);
                    const isSel = selectedZone === z.id;
                    const bulbFill = m ? (m.color === 'multi' ? '#f43f5e' : m.color) : '#38bdf8';
                    return (
                      <g key={z.id} onClick={() => handleZoneClick(z)} className="cursor-pointer">
                        <rect
                          x={z.x}
                          y={z.y}
                          width={z.w}
                          height={z.h}
                          rx="4"
                          fill={isSel ? 'rgba(251,191,36,0.22)' : m ? 'rgba(253,230,138,0.12)' : 'rgba(255,255,255,0.05)'}
                          stroke={isSel ? '#fbbf24' : m ? bulbFill : '#cbd5e1'}
                          strokeWidth={isSel ? 2.2 : 1.4}
                          strokeDasharray={m ? 'none' : '4 3'}
                        />
                        {z.isMotif && !m && (
                          <text x={z.x + z.w / 2} y={z.y + z.h / 2 + 5} textAnchor="middle" fill="#e2e8f0" fontSize="16" fontWeight="bold">
                            +
                          </text>
                        )}
                        {m && (
                          <>
                            {z.isMotif ? (
                              <text x={z.x + z.w / 2} y={z.y + z.h / 2 + 5} textAnchor="middle" fontSize="14">
                                {m.motif === 'noel' ? '✨' : m.motif === 'snowflake' ? '❄️' : '⭐'}
                              </text>
                            ) : (
                              Array.from({ length: Math.max(5, Math.floor(z.w / 14)) }).map((_, i, arr) => {
                                const px = z.x + 6 + (i / Math.max(1, arr.length - 1)) * (z.w - 12);
                                const multiCols = ['#ef4444', '#22c55e', '#38bdf8', '#fbbf24'];
                                const col = m.color === 'multi' ? multiCols[i % multiCols.length] : m.color;
                                return <circle key={i} cx={px} cy={z.y + 4} r="2.6" fill={col} />;
                              })
                            )}
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {selectedZone ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-slate-900">
                      {zones.find((z) => z.id === selectedZone)?.label}
                    </p>
                    {getMounted(selectedZone) && (
                      <button
                        onClick={() => handleRemoveZone(selectedZone)}
                        className="text-[10px] font-black text-rose-600 hover:underline cursor-pointer"
                      >
                        Take down
                      </button>
                    )}
                  </div>

                  {zones.find((z) => z.id === selectedZone)?.isMotif ? (
                    <div className="space-y-2">
                      <p className="text-[10px] font-black uppercase text-slate-500">Wall Motif / Glowing Holiday Sign</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'star', label: '⭐ Star' },
                          { id: 'snowflake', label: '❄️ Snowflake' },
                          { id: 'wreath', label: '🎄 Wreath' },
                          { id: 'noel', label: '✨ NOEL' },
                          { id: 'custom_sign', label: '🔤 Custom Sign' },
                        ].map((mt) => (
                          <button
                            key={mt.id}
                            onClick={() => setMotifChoice(mt.id as typeof motifChoice)}
                            className={`py-2 px-1.5 rounded-xl text-[10px] font-bold cursor-pointer ${
                              motifChoice === mt.id ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {mt.label}
                          </button>
                        ))}
                      </div>
                      {motifChoice === 'custom_sign' && (
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">Custom Glowing Sign Text (max 12 chars)</label>
                          <input
                            value={customSignText}
                            maxLength={12}
                            onChange={(e) => setCustomSignText(e.target.value.toUpperCase())}
                            placeholder="NOEL / MERRY / JOY"
                            className="w-full px-2.5 py-1.5 rounded-xl border border-teal-300 bg-teal-50/40 text-xs font-black tracking-widest text-teal-950"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedZone === 'front_door' && (
                        <button
                          onClick={() => setMotifChoice(motifChoice === 'wreath' ? 'star' : 'wreath')}
                          className={`w-full py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-between cursor-pointer border ${
                            motifChoice === 'wreath' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          }`}
                        >
                          <span>🎄 Include Glowing Holly Door Wreath</span>
                          <span>{motifChoice === 'wreath' ? 'ON ✓' : 'ADD'}</span>
                        </button>
                      )}
                      <div>
                        <p className="text-[10px] font-black uppercase text-slate-500 mb-1">Hanging Style</p>
                      <div className="grid grid-cols-2 gap-1">
                        {HANG_STYLES.map((hs) => (
                          <button
                            key={hs.id}
                            onClick={() => setHangStyle(hs.id)}
                            className={`px-2 py-1.5 rounded-xl text-[10px] font-bold text-left cursor-pointer ${
                              hangStyle === hs.id ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {hs.label}
                          </button>
                        ))}
                      </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-[10px] font-black uppercase text-slate-500 mb-1">Bulb Colour</p>
                    <div className="flex flex-wrap gap-1.5">
                      {BULB_COLOURS.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setBulbColor(c.id)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1 ${
                            bulbColor === c.id ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15"
                            style={{
                              background:
                                c.id === 'multi'
                                  ? 'conic-gradient(#ef4444, #fbbf24, #22c55e, #38bdf8, #ef4444)'
                                  : c.id,
                            }}
                          />
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase text-slate-500 mb-1">Animation Mode</p>
                    <div className="grid grid-cols-3 gap-1">
                      {ANIM_MODES.map((am) => (
                        <button
                          key={am.id}
                          onClick={() => setAnimMode(am.id)}
                          className={`py-1.5 rounded-xl text-[10px] font-bold cursor-pointer ${
                            animMode === am.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {am.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handlePutItUp}
                    className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <Check className="w-4 h-4" /> Put it up
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  {cl.mounted.length > 0 && (
                    <button
                      onClick={() => setMode('manage')}
                      className="flex-1 py-2.5 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. KETTLENET ENGINEER VISIT CUTSCENE (Dev + White Purple/Teal Van)
 * ============================================================================ */
interface KettlenetEngineerCutsceneProps {
  state: GameState;
  onFinish: () => void;
}

export const KettlenetEngineerCutscene: React.FC<KettlenetEngineerCutsceneProps> = ({ state, onFinish }) => {
  const [step, setStep] = useState(0);
  const active = !!state.kettleNet?.engineerVisitActive;

  useEffect(() => {
    if (active) setStep(0);
  }, [active]);

  if (!active) return null;

  const lines = [
    `Alright ${state.character.name || 'mate'}! Dev from Kettlenet — just parked the van outside ${state.currentHomeAddress}.`,
    `I've run the full fibre line right up to your front box and tested the signal. Cracking speed on this street!`,
    `Here's your Kettlenet router. Pop it into your home using Decorating mode and your Wi-Fi will light up straight away.`,
  ];

  const advance = () => {
    soundEngine.playClick();
    if (step < lines.length - 1) setStep((s) => s + 1);
    else onFinish();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex flex-col justify-between p-4 bg-gradient-to-t from-black/65 via-transparent to-black/25">
      <div className="flex items-center justify-between">
        <div className="px-3 py-1.5 rounded-full bg-purple-700 text-white text-xs font-black shadow-lg flex items-center gap-1.5">
          <Wifi className="w-3.5 h-3.5" /> KETTLENET FIBRE INSTALL
        </div>
        <button
          onClick={() => {
            soundEngine.playClick();
            onFinish();
          }}
          className="px-3.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-xs font-extrabold cursor-pointer backdrop-blur-sm"
        >
          Skip ›
        </button>
      </div>

      <div
        onClick={advance}
        className="w-full max-w-md mx-auto mb-3 bg-[#fdfbf7]/95 rounded-3xl p-4 shadow-2xl border-2 border-purple-700/35 cursor-pointer relative"
      >
        <span className="inline-block -mt-7 mb-1.5 px-3 py-1 rounded-full bg-purple-700 text-white text-xs font-black shadow">
          Dev · Kettlenet Engineer
        </span>
        <p className="text-sm font-bold text-slate-900 leading-relaxed">{lines[step]}</p>
        <div className="flex items-center justify-between mt-3">
          <span className="text-[10px] font-black text-purple-700">
            {step + 1} / {lines.length}
          </span>
          <span className="text-[11px] font-extrabold text-slate-500">Tap to carry on ↗</span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. PLAYER-RUN SHOP "THE TILL" CONTROL SHEET (Bubble Tea & Pizzeria)
 * ============================================================================ */
interface ShopTillModalProps {
  isOpen: boolean;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  onOpenArrangeShop: () => void;
  onOpenShopfront: () => void;
  onLaunchPizzaCut: (order: { customerName: string; toppings: string[]; price: number; isRegular: boolean }) => void;
}

export const ShopTillModal: React.FC<ShopTillModalProps> = ({
  isOpen,
  state,
  onClose,
  updateState,
  pushToast,
  onOpenArrangeShop,
  onOpenShopfront,
  onLaunchPizzaCut,
}) => {
  const [showPricing, setShowPricing] = useState(false);
  const [bobaTimer, setBobaTimer] = useState<number>(0); // 0..100 pearl boil gauge
  const [boiling, setBoiling] = useState(false);

  useEffect(() => {
    if (!boiling) return;
    const id = window.setInterval(() => {
      setBobaTimer((t) => (t >= 100 ? 0 : t + 4));
    }, 60);
    return () => clearInterval(id);
  }, [boiling]);

  if (!isOpen || !state.business) return null;
  const biz = state.business;
  const hygiene = Math.round(biz.hygiene);
  const cleanlinessLabel =
    hygiene >= 92 ? `Spotless (${hygiene}%)` : hygiene >= 75 ? `Clean (${hygiene}%)` : hygiene >= 55 ? `Needs a wipe (${hygiene}%)` : `Grubby (${hygiene}%)`;

  const toggleOpen = () => {
    soundEngine.playClick();
    updateState((p) => {
      if (!p.business) return p;
      const nextOpen = !p.business.isOpen;
      const sampleNames = ['Stan', 'Maureen', 'Priya', 'Bev', 'Gary', 'Claire'];
      const cust = sampleNames[Math.floor(Math.random() * sampleNames.length)];
      const sampleOrder =
        p.business.trade === 'bubble_tea'
          ? { id: `ord_${Date.now()}`, customerName: cust, isRegular: true, item: 'Brown Sugar Boba', price: 4.8 }
          : p.business.trade === 'pizzeria'
          ? { id: `ord_${Date.now()}`, customerName: cust, isRegular: true, item: 'Wood-Fired Margherita', price: 11.5 }
          : { id: `ord_${Date.now()}`, customerName: cust, isRegular: false, item: 'House Special', price: 6.5 };
      return {
        ...p,
        business: {
          ...p.business,
          isOpen: nextOpen,
          pendingOrders:
            nextOpen && p.business.pendingOrders.length === 0
              ? [sampleOrder]
              : p.business.pendingOrders,
        },
      };
    });
    pushToast(biz.isOpen ? 'Turned the door sign to CLOSED — See you soon.' : 'Turned the door sign to OPEN! Customers are walking in.', 'green', '🏪');
  };

  const wipeDown = () => {
    soundEngine.playGlintChime();
    updateState((p) =>
      p.business ? { ...p, energy: Math.max(10, p.energy - 3), business: { ...p.business, hygiene: 100 } } : p
    );
    pushToast('Wiped down the counter and kit — Spotless (100%)!', 'green', '✨');
  };

  const serveBubbleTea = (ordId: string, customerName: string, price: number) => {
    const perfectZone = bobaTimer >= 52 && bobaTimer <= 76;
    const goodZone = bobaTimer >= 35 && bobaTimer <= 88;
    const stars = state.sandbox.always5Star || (perfectZone && hygiene >= 80) ? 5 : goodZone ? 4 : 3;
    const tip = stars === 5 ? 1.8 : stars === 4 ? 0.8 : 0;
    const comment =
      stars === 5
        ? 'Lovely chewy pearls and spotless counter!'
        : stars === 4
        ? 'The pearls are a bit chewy, still lovely though.'
        : 'Pearls felt a bit rushed — check the boil timing!';
    setBoiling(false);
    setBobaTimer(0);
    soundEngine.playCashRegister();
    updateState((p) => {
      if (!p.business) return p;
      const earned = Math.round((price + tip) * 100) / 100;
      const newRep = Math.min(5, Math.max(1, Math.round((p.business.reputation * 0.85 + stars * 0.15) * 10) / 10));
      return {
        ...p,
        business: {
          ...p.business,
          account: Math.round((p.business.account + earned) * 100) / 100,
          weeklyTakings: Math.round((p.business.weeklyTakings + earned) * 100) / 100,
          customersServedToday: p.business.customersServedToday + 1,
          regulars: p.business.regulars + (stars >= 4 ? 1 : 0),
          reputation: newRep,
          hygiene: Math.max(35, p.business.hygiene - 4),
          pendingOrders: p.business.pendingOrders.filter((o) => o.id !== ordId),
          reviews: [
            { id: `rev_${Date.now()}`, author: customerName, stars, text: comment, day: p.day },
            ...p.business.reviews,
          ].slice(0, 20),
        },
      };
    });
    pushToast(`${customerName} gave our bubble tea ${stars === 5 ? 'five' : stars === 4 ? 'four' : 'three'} stars! "${comment}" (+£${(price + tip).toFixed(2)})`, 'green', '🧋');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="w-full max-w-[390px] max-h-[86vh] bg-[#f8f5ee] text-[#1a1f24] rounded-3xl shadow-2xl border border-black/15 overflow-hidden flex flex-col">
        {/* Shop Header */}
        <div
          className="px-4 py-3.5 text-white flex items-center justify-between"
          style={{ backgroundColor: biz.shopfront.paintColor || '#0f766e' }}
        >
          <div>
            <p className="text-[10px] uppercase tracking-widest font-black text-white/80">The till</p>
            <h3 className="text-base font-black tracking-wide">{biz.shopfront.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto phone-scroll space-y-3">
          {/* Hanging Sign & Cleanliness */}
          <div className="rounded-2xl bg-white p-3.5 border border-black/10 shadow-xs flex items-center justify-between">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wide ${
                  biz.isOpen ? 'bg-emerald-700 text-white' : 'bg-rose-800 text-white'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                {biz.isOpen ? 'OPEN' : 'CLOSED — See you soon'}
              </span>
              <p className="text-xs font-bold text-slate-600 mt-1.5">
                Cleanliness: <strong className="text-emerald-800">{cleanlinessLabel}</strong>
              </p>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-0.5 text-amber-500">
                <Star className="w-4 h-4 fill-amber-400" />
                <span className="text-sm font-black text-slate-900">{biz.reputation.toFixed(1)}</span>
              </div>
              <p className="text-[10px] text-slate-500 font-bold">5 FOOD HYGIENE</p>
            </div>
          </div>

          {/* Live Customer Orders inside the Shop */}
          {biz.pendingOrders.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                Waiting at the counter ({biz.pendingOrders.length})
              </p>
              {biz.trade === 'bubble_tea' && (
                <div className="rounded-xl bg-white p-2.5 border border-amber-200 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="flex items-center gap-1 text-amber-900">
                      <Coffee className="w-3.5 h-3.5" /> Tapioca pearl boil gauge
                    </span>
                    <button
                      onClick={() => setBoiling((b) => !b)}
                      className="px-2 py-0.5 rounded-lg bg-amber-600 text-white text-[10px] font-black cursor-pointer"
                    >
                      {boiling ? 'Stop pot' : 'Boil pearls'}
                    </button>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 relative overflow-hidden">
                    <div className="absolute inset-y-0 left-[52%] w-[24%] bg-emerald-400/50" />
                    <div
                      className="h-full bg-amber-600 transition-all duration-75"
                      style={{ width: `${bobaTimer}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-500">Hit the green band (52–76%) for 5★ bouncy pearls!</p>
                </div>
              )}

              {biz.pendingOrders.map((ord) => (
                <div key={ord.id} className="bg-white rounded-xl p-2.5 border border-amber-200/80 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {ord.customerName} {ord.isRegular ? '★' : ''}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {ord.item} · £{ord.price.toFixed(2)}
                    </p>
                  </div>
                  {biz.trade === 'pizzeria' ? (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onClose();
                        onLaunchPizzaCut({
                          customerName: ord.customerName,
                          toppings: ['Pepperoni', 'Basil', 'Mozzarella'],
                          price: ord.price,
                          isRegular: ord.isRegular,
                        });
                        updateState((p) =>
                          p.business
                            ? {
                                ...p,
                                business: {
                                  ...p.business,
                                  pendingOrders: p.business.pendingOrders.filter((o) => o.id !== ord.id),
                                },
                              }
                            : p
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" /> Bake &amp; Cut
                    </button>
                  ) : (
                    <button
                      onClick={() => serveBubbleTea(ord.id, ord.customerName, ord.price)}
                      className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-black cursor-pointer"
                    >
                      Serve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Core Till Controls */}
          <div className="space-y-1.5">
            <button
              onClick={toggleOpen}
              className={`w-full py-3 rounded-2xl text-xs font-black text-white shadow cursor-pointer ${
                biz.isOpen ? 'bg-rose-700 hover:bg-rose-800' : 'bg-emerald-700 hover:bg-emerald-800'
              }`}
            >
              {biz.isOpen ? 'Turn the sign to CLOSED' : 'Turn the sign to OPEN'}
            </button>

            <button
              onClick={wipeDown}
              className="w-full py-2.5 px-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-black/10 text-xs font-extrabold text-slate-800 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <SprayCan className="w-4 h-4 text-teal-700" /> Wipe down the counter and kit
              </span>
              <span className="text-[10px] text-emerald-700 font-black">→ 100%</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onOpenArrangeShop();
              }}
              className="w-full py-2.5 px-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-black/10 text-xs font-extrabold text-slate-800 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-indigo-700" /> Arrange the shop
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onOpenShopfront();
              }}
              className="w-full py-2.5 px-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-black/10 text-xs font-extrabold text-slate-800 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Paintbrush className="w-4 h-4 text-amber-700" /> Change the shopfront
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            <button
              onClick={() => setShowPricing((v) => !v)}
              className="w-full py-2.5 px-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-black/10 text-xs font-extrabold text-slate-800 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-700" /> Hours and prices
              </span>
              <span className="text-[10px] font-black text-slate-500">{biz.priceLevel}</span>
            </button>

            {showPricing && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(['Budget', 'Fair', 'Premium'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => {
                      soundEngine.playClick();
                      updateState((p) => (p.business ? { ...p, business: { ...p.business, priceLevel: lvl } } : p));
                      pushToast(`Shop pricing set to ${lvl}.`, 'charcoal');
                    }}
                    className={`py-2 rounded-xl text-[11px] font-black cursor-pointer ${
                      biz.priceLevel === lvl ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. INTERACTIVE "CUT [CUSTOMER]'S PIZZA" MINIGAME MODAL
 * ============================================================================ */
interface PizzaCuttingMinigameModalProps {
  order: { customerName: string; toppings: string[]; price: number; isRegular: boolean } | null;
  onComplete: (stars: number, feedback: string, tip: number) => void;
  onCancel: () => void;
}

export const PizzaCuttingMinigameModal: React.FC<PizzaCuttingMinigameModalProps> = ({
  order,
  onComplete,
  onCancel,
}) => {
  const [angle, setAngle] = useState(0); // 0..180 degrees
  const [cuts, setCuts] = useState<number[]>([]); // 4 cuts = 8 slices!
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const angleRef = useRef(0);

  useEffect(() => {
    if (!order) return;
    setCuts([]);
    setDoneMsg(null);
    angleRef.current = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      angleRef.current = (angleRef.current + dt * 78) % 180;
      setAngle(angleRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [order]);

  const makeCut = () => {
    if (!order || doneMsg || cuts.length >= 4) return;
    soundEngine.playClick();
    const nextCuts = [...cuts, Math.round(angleRef.current)];
    setCuts(nextCuts);

    if (nextCuts.length === 4) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      // Score evenness of the 4 cuts around 180 degrees (ideal spacing = 45 deg)
      const sorted = [...nextCuts].sort((a, b) => a - b);
      const gaps = [
        sorted[1] - sorted[0],
        sorted[2] - sorted[1],
        sorted[3] - sorted[2],
        180 - sorted[3] + sorted[0],
      ];
      const maxErr = Math.max(...gaps.map((g) => Math.abs(g - 45)));
      const stars = maxErr <= 11 ? 5 : maxErr <= 20 ? 4 : 3;
      const feedback =
        stars === 5 ? 'Lovely even slices!' : stars === 4 ? 'Nice crisp slices — customer happy!' : 'A bit wonky, still delicious!';
      const tip = stars === 5 ? 2.5 : stars === 4 ? 1.2 : 0.4;
      setDoneMsg(feedback);
      soundEngine.playCashRegister();
      setTimeout(() => onComplete(stars, feedback, tip), 950);
    }
  };

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        makeCut();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!order) return null;

  const rad = (deg: number) => (deg * Math.PI) / 180;

  return (
    <div className="fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] bg-[#fdfaf3] text-[#1a1f24] rounded-3xl shadow-2xl border-2 border-amber-700/30 overflow-hidden">
        <div className="px-4 py-3 bg-[#9a3412] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black">Cut {order.customerName}&apos;s pizza</h3>
            <p className="text-[11px] text-amber-200 font-bold">Cut it in eight · Eight slices ({cuts.length}/4 cuts)</p>
          </div>
          <button onClick={onCancel} className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center space-y-4">
          {/* Interactive Round Pizza Platter */}
          <div onClick={makeCut} className="relative cursor-pointer select-none">
            <svg width="240" height="240" viewBox="0 0 240 240">
              {/* Wooden board */}
              <circle cx="120" cy="120" r="114" fill="#925b32" stroke="#6b3e1f" strokeWidth="4" />
              {/* Golden crust */}
              <circle cx="120" cy="120" r="98" fill="#eab354" stroke="#c8852b" strokeWidth="5" />
              {/* Tomato sauce */}
              <circle cx="120" cy="120" r="85" fill="#c9332b" />
              {/* Melted mozzarella patches */}
              <circle cx="95" cy="92" r="24" fill="#fef3c7" opacity="0.9" />
              <circle cx="145" cy="95" r="22" fill="#fef3c7" opacity="0.9" />
              <circle cx="122" cy="144" r="26" fill="#fef3c7" opacity="0.9" />
              <circle cx="88" cy="136" r="19" fill="#fef3c7" opacity="0.88" />
              <circle cx="152" cy="138" r="20" fill="#fef3c7" opacity="0.88" />
              {/* Pepperoni & basil */}
              {[
                [88, 92], [148, 86], [120, 74], [158, 128], [136, 158], [94, 152], [78, 122], [120, 118],
              ].map(([px, py], idx) => (
                <g key={idx}>
                  <circle cx={px} cy={py} r="9" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.2" />
                  {idx % 2 === 0 && <ellipse cx={px + 9} cy={py - 7} rx="5" ry="3" fill="#15803d" transform={`rotate(${idx * 35} ${px + 9} ${py - 7})`} />}
                </g>
              ))}

              {/* Completed cut lines */}
              {cuts.map((c, i) => {
                const dx = Math.cos(rad(c)) * 102;
                const dy = Math.sin(rad(c)) * 102;
                return (
                  <line
                    key={i}
                    x1={120 - dx}
                    y1={120 - dy}
                    x2={120 + dx}
                    y2={120 + dy}
                    stroke="#3b1d0f"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Rotating slicing guide line */}
              {!doneMsg && (
                <line
                  x1={120 - Math.cos(rad(angle)) * 110}
                  y1={120 - Math.sin(rad(angle)) * 110}
                  x2={120 + Math.cos(rad(angle)) * 110}
                  y2={120 + Math.sin(rad(angle)) * 110}
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeDasharray="7 5"
                />
              )}
            </svg>
          </div>

          {doneMsg ? (
            <div className="px-4 py-2 rounded-2xl bg-emerald-100 text-emerald-900 text-xs font-black">
              🍕 {doneMsg}
            </div>
          ) : (
            <button
              onClick={makeCut}
              className="w-full py-3 rounded-2xl bg-[#9a3412] hover:bg-[#7c2d12] text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <Scissors className="w-4 h-4" /> Cut along the line (or press Space)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
