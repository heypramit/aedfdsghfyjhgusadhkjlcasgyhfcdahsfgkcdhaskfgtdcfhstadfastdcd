import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Shuffle, Undo2, ArrowLeft, Check } from 'lucide-react';
import { CharacterConfig } from '../types/game';
import { CharacterPreviewRenderer } from '../engine/TownEngine';
import { soundEngine } from '../audio/soundEngine';

interface CharacterCreatorProps {
  initialConfig: CharacterConfig;
  mode?: 'new_life' | 'mirror' | 'wardrobe';
  onBack: () => void;
  onConfirm: (cfg: CharacterConfig) => void;
}

const SKIN_SWATCHES = ['#f5d5c0', '#e6b89c', '#d19a75', '#b0744e', '#8d5524', '#5c3821'];
const HAIR_SWATCHES = ['#1a1a1a', '#4a3121', '#8a5a36', '#c99748', '#b84a27', '#cbd5e1', '#7e22ce', '#0f766e', '#be185d'];
const EYE_SWATCHES = ['#1e293b', '#3b2416', '#1d4ed8', '#15803d', '#6b7280', '#92400e'];
const CLOTHES_SWATCHES = ['#1f5c7a', '#22543d', '#c9332b', '#b45309', '#4338ca', '#7e22ce', '#1f2937', '#d97706', '#be185d', '#e2e8f0'];
const HAIR_STYLES = ['Side parting', 'Short', 'Pompadour', 'Bob', 'Long', 'Ponytail', 'Curly', 'Afro', 'Bun', 'Bald'];
const FACIAL_HAIR = ['None', 'Stubble', 'Moustache', 'Full beard'];
const EXPRESSIONS: NonNullable<CharacterConfig['expression']>[] = ['Friendly', 'Cheerful', 'Cool', 'Focused'];
const BODY_BUILDS: NonNullable<CharacterConfig['bodyBuild']>[] = ['Slim', 'Average', 'Athletic'];
const ACCESSORIES: NonNullable<CharacterConfig['accessory']>[] = ['None', 'Scarf', 'Backpack', 'Headphones', 'Watch'];
const GLASSES: CharacterConfig['glasses'][] = ['None', 'Square', 'Round', 'Sunglasses'];
const TOP_STYLES = ['Jumper', 'T-Shirt', 'Hoodie', 'Shirt', 'Jacket', 'Coat', 'Suit'];
const HAT_STYLES: CharacterConfig['hatStyle'][] = ['None', 'Beanie', 'Cap', 'Flat cap', 'Santa hat'];
const RANDOM_NAMES = ['Morgan', 'Sam', 'Alex', 'Charlie', 'Jamie', 'Robin', 'Jess', 'Owen', 'Priya', 'Toby', 'Hannah', 'Elliot'];

const HairPreviewSvg: React.FC<{ style: string; hairColor: string; skinColor: string }> = ({
  style,
  hairColor,
  skinColor,
}) => (
  <svg viewBox="0 0 40 40" className="w-9 h-9 mx-auto mb-1">
    <circle cx="20" cy="23" r="10.5" fill={skinColor} stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
    <circle cx="16.5" cy="23" r="1.2" fill="#1e293b" />
    <circle cx="23.5" cy="23" r="1.2" fill="#1e293b" />
    {style === 'Side parting' && (
      <path d="M9 21 C9 11, 31 11, 31 21 C27 16, 19 15, 13 19 Z" fill={hairColor} />
    )}
    {style === 'Short' && (
      <path d="M10 19 C10 12, 30 12, 30 19 C26 16, 14 16, 10 19 Z" fill={hairColor} />
    )}
    {style === 'Pompadour' && (
      <path d="M10 19 C9 8, 28 6, 31 17 C27 15, 16 15, 10 19 Z" fill={hairColor} />
    )}
    {style === 'Bob' && (
      <path d="M8 29 L9 17 C10 10, 30 10, 31 17 L32 29 L28 29 L28 19 C24 16, 16 16, 12 19 L12 29 Z" fill={hairColor} />
    )}
    {style === 'Long' && (
      <path d="M7 36 L9 17 C10 10, 30 10, 31 17 L33 36 L27 36 L27 19 C24 16, 16 16, 13 19 L13 36 Z" fill={hairColor} />
    )}
    {style === 'Ponytail' && (
      <>
        <path d="M10 19 C10 11, 30 11, 30 19 C25 16, 15 16, 10 19 Z" fill={hairColor} />
        <path d="M29 18 Q36 22 33 33 Q29 29 28 21 Z" fill={hairColor} />
      </>
    )}
    {style === 'Curly' && (
      <>
        <circle cx="13" cy="14" r="5" fill={hairColor} />
        <circle cx="20" cy="12" r="5.5" fill={hairColor} />
        <circle cx="27" cy="14" r="5" fill={hairColor} />
        <circle cx="10" cy="19" r="3.5" fill={hairColor} />
        <circle cx="30" cy="19" r="3.5" fill={hairColor} />
      </>
    )}
    {style === 'Afro' && <circle cx="20" cy="17" r="13" fill={hairColor} opacity="0.96" />}
    {style === 'Bun' && (
      <>
        <circle cx="20" cy="9" r="5" fill={hairColor} />
        <path d="M10 19 C10 12, 30 12, 30 19 C25 16, 15 16, 10 19 Z" fill={hairColor} />
      </>
    )}
  </svg>
);

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  initialConfig,
  mode = 'new_life',
  onBack,
  onConfirm,
}) => {
  const [cfg, setCfg] = useState<CharacterConfig>(initialConfig);
  const [history, setHistory] = useState<CharacterConfig[]>([]);
  const [tab, setTab] = useState<'You' | 'Hair' | 'Face' | 'Clothes'>(
    mode === 'mirror' ? 'Hair' : mode === 'wardrobe' ? 'Clothes' : 'You'
  );
  const mountRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<CharacterPreviewRenderer | null>(null);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    if (!mountRef.current) return;
    const renderer = new CharacterPreviewRenderer(mountRef.current, cfg);
    previewRef.current = renderer;
    return () => {
      renderer.dispose();
      previewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    previewRef.current?.updateCharacter(cfg);
  }, [cfg]);

  const updateCfg = (patch: Partial<CharacterConfig>) => {
    setHistory((h) => [...h.slice(-14), cfg]);
    setCfg((prev) => ({ ...prev, ...patch }));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    soundEngine.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setCfg(prev);
  };

  const handleSurprise = () => {
    soundEngine.playClick();
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    updateCfg({
      name: mode === 'new_life' ? pick(RANDOM_NAMES) : cfg.name,
      skinColor: mode === 'new_life' ? pick(SKIN_SWATCHES) : cfg.skinColor,
      height: mode === 'new_life' ? pick(['Shorter', 'Average', 'Taller'] as const) : cfg.height,
      bodyBuild: mode === 'new_life' ? pick(BODY_BUILDS) : cfg.bodyBuild,
      hairColor: mode !== 'wardrobe' ? pick(HAIR_SWATCHES) : cfg.hairColor,
      hairStyle: mode !== 'wardrobe' ? pick(HAIR_STYLES) : cfg.hairStyle,
      eyeColor: mode !== 'wardrobe' ? pick(EYE_SWATCHES) : cfg.eyeColor,
      expression: mode !== 'wardrobe' ? pick(EXPRESSIONS) : cfg.expression,
      facialHair: mode !== 'wardrobe' ? pick(FACIAL_HAIR) : cfg.facialHair,
      glasses: mode !== 'wardrobe' ? pick(GLASSES) : cfg.glasses,
      topStyle: mode !== 'mirror' ? pick(TOP_STYLES) : cfg.topStyle,
      topColor: mode !== 'mirror' ? pick(CLOTHES_SWATCHES) : cfg.topColor,
      topPattern: mode !== 'mirror' ? pick(['Plain', 'Stripes'] as const) : cfg.topPattern,
      bottomColor: mode !== 'mirror' ? pick(['#1f2937', '#1e3a5f', '#4b3b2c', '#374151', '#78350f']) : cfg.bottomColor,
      shoeColor: mode !== 'mirror' ? pick(['#d9d9d9', '#1f2937', '#78350f', '#c9332b']) : cfg.shoeColor,
      hatStyle: mode !== 'mirror' ? pick(['None', 'None', 'Beanie', 'Cap', 'Flat cap'] as const) : cfg.hatStyle,
      hatColor: mode !== 'mirror' ? pick(CLOTHES_SWATCHES) : cfg.hatColor,
      accessory: mode !== 'mirror' ? pick(ACCESSORIES) : cfg.accessory,
    });
  };

  const tabs: ('You' | 'Hair' | 'Face' | 'Clothes')[] =
    mode === 'mirror'
      ? ['Hair', 'Face']
      : mode === 'wardrobe'
      ? ['Clothes']
      : ['You', 'Hair', 'Face', 'Clothes'];

  return (
    <div className="fixed inset-0 z-50 bg-[#ece6d8] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-[#f9f6ee] border border-[#d6cfc0] rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col md:flex-row">
        {/* Left: Live 3D Rotatable Character Preview */}
        <div className="md:w-[44%] bg-gradient-to-b from-[#e4ded0] to-[#cfc6b4] p-5 flex flex-col items-center justify-between relative min-h-[290px]">
          <div className="w-full flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#525b66]">
                {mode === 'mirror' ? 'Mirror' : mode === 'wardrobe' ? 'Wardrobe' : '13 Kindlewick'}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1a1f24]">
                {mode === 'mirror' ? 'Look in the mirror' : mode === 'wardrobe' ? 'Get changed' : "Who's moving in?"}
              </h2>
            </div>
          </div>

          <div
            ref={mountRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              lastXRef.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              const dx = e.clientX - lastXRef.current;
              lastXRef.current = e.clientX;
              previewRef.current?.spinBy(dx * 0.015);
            }}
            onPointerUp={() => (draggingRef.current = false)}
            onPointerLeave={() => (draggingRef.current = false)}
            className="w-full h-[250px] sm:h-[320px] cursor-grab active:cursor-grabbing flex items-center justify-center"
          />

          <div className="flex items-center gap-3">
            <button
              onClick={() => previewRef.current?.spinBy(-0.7)}
              className="px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-[#1f2937] text-xs font-bold flex items-center gap-1 shadow-sm cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Turn left
            </button>
            <span className="text-[11px] font-semibold text-[#525b66]">Drag to spin</span>
            <button
              onClick={() => previewRef.current?.spinBy(0.7)}
              className="px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-[#1f2937] text-xs font-bold flex items-center gap-1 shadow-sm cursor-pointer"
            >
              Turn right <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Tabbed Customizer */}
        <div className="md:w-[56%] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            {/* Tabs */}
            <div className="flex gap-1.5 bg-[#ebe5d8] p-1 rounded-2xl mb-5">
              {tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    soundEngine.playClick();
                    setTab(t);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    tab === t ? 'bg-[#22543d] text-white shadow' : 'text-[#4b5563] hover:text-[#1a1f24]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1 phone-scroll">
              {tab === 'You' && (
                <>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">First name</label>
                    <input
                      type="text"
                      maxLength={18}
                      value={cfg.name}
                      onChange={(e) => updateCfg({ name: e.target.value })}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#d6cfc0] font-bold text-[#1a1f24] focus:outline-none focus:border-[#22543d]"
                      placeholder="Morgan"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Pronouns</label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {(['he/him', 'she/her', 'they/them'] as const).map((p) => (
                        <button
                          key={p}
                          onClick={() => updateCfg({ pronouns: p })}
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            cfg.pronouns === p
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Skin tone</label>
                    <div className="flex gap-2.5 mt-1.5 flex-wrap">
                      {SKIN_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updateCfg({ skinColor: hex })}
                          className={`w-9 h-9 rounded-full border-2 transition cursor-pointer ${
                            cfg.skinColor === hex ? 'border-[#22543d] scale-110 ring-2 ring-[#22543d]/30' : 'border-black/15'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Height</label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {(['Shorter', 'Average', 'Taller'] as const).map((h) => (
                        <button
                          key={h}
                          onClick={() => updateCfg({ height: h })}
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            cfg.height === h
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Body build</label>
                    <div className="grid grid-cols-3 gap-2 mt-1.5">
                      {BODY_BUILDS.map((b) => (
                        <button
                          key={b}
                          onClick={() => updateCfg({ bodyBuild: b })}
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            (cfg.bodyBuild || 'Average') === b
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'Hair' && (
                <>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Hair style (Live Preview)</label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-1.5">
                      {HAIR_STYLES.map((hs) => (
                        <button
                          key={hs}
                          onClick={() => updateCfg({ hairStyle: hs })}
                          className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer flex flex-col items-center ${
                            cfg.hairStyle === hs
                              ? 'bg-[#22543d] text-white border-[#22543d] shadow-sm'
                              : 'bg-white text-[#374151] border-[#d6cfc0] hover:border-[#22543d]/50'
                          }`}
                        >
                          <HairPreviewSvg style={hs} hairColor={cfg.hairColor} skinColor={cfg.skinColor} />
                          <span className="truncate w-full text-center">{hs}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Hair colour</label>
                    <div className="flex gap-2.5 mt-1.5 flex-wrap">
                      {HAIR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updateCfg({ hairColor: hex })}
                          className={`w-9 h-9 rounded-full border-2 transition cursor-pointer ${
                            cfg.hairColor === hex ? 'border-[#22543d] scale-110 ring-2 ring-[#22543d]/30' : 'border-black/15'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'Face' && (
                <>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Eye colour</label>
                    <div className="flex gap-2.5 mt-1.5 flex-wrap">
                      {EYE_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updateCfg({ eyeColor: hex })}
                          className={`w-8 h-8 rounded-full border-2 transition cursor-pointer ${
                            (cfg.eyeColor || '#1e293b') === hex ? 'border-[#22543d] scale-110 ring-2 ring-[#22543d]/30' : 'border-black/15'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Expression</label>
                    <div className="grid grid-cols-4 gap-2 mt-1.5">
                      {EXPRESSIONS.map((ex) => (
                        <button
                          key={ex}
                          onClick={() => updateCfg({ expression: ex })}
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            (cfg.expression || 'Friendly') === ex
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Facial hair</label>
                    <div className="grid grid-cols-2 gap-2 mt-1.5">
                      {FACIAL_HAIR.map((fh) => (
                        <button
                          key={fh}
                          onClick={() => updateCfg({ facialHair: fh })}
                          className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            cfg.facialHair === fh
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {fh}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Glasses</label>
                    <div className="grid grid-cols-2 gap-2 mt-1.5">
                      {GLASSES.map((gl) => (
                        <button
                          key={gl}
                          onClick={() => updateCfg({ glasses: gl })}
                          className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            cfg.glasses === gl
                              ? 'bg-[#22543d] text-white border-[#22543d]'
                              : 'bg-white text-[#374151] border-[#d6cfc0]'
                          }`}
                        >
                          {gl}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'Clothes' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Top</label>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {TOP_STYLES.map((ts) => (
                          <button
                            key={ts}
                            onClick={() => updateCfg({ topStyle: ts })}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              cfg.topStyle === ts ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                            }`}
                          >
                            {ts}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Pattern</label>
                      <div className="flex gap-1.5 mt-1.5">
                        {(['Plain', 'Stripes'] as const).map((pt) => (
                          <button
                            key={pt}
                            onClick={() => updateCfg({ topPattern: pt })}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              cfg.topPattern === pt ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                            }`}
                          >
                            {pt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Top colour</label>
                    <div className="flex gap-2 mt-1.5 flex-wrap">
                      {CLOTHES_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updateCfg({ topColor: hex })}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            cfg.topColor === hex ? 'border-[#22543d] scale-110' : 'border-black/15'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Trousers</label>
                      <div className="flex gap-2 mt-1.5 flex-wrap">
                        {['#1f2937', '#1e3a5f', '#4b3b2c', '#374151', '#78350f', '#064e3b'].map((hex) => (
                          <button
                            key={hex}
                            onClick={() => updateCfg({ bottomColor: hex })}
                            className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                              cfg.bottomColor === hex ? 'border-[#22543d] scale-110' : 'border-black/15'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Shoes</label>
                      <div className="flex gap-2 mt-1.5 flex-wrap">
                        {['#e5e7eb', '#1f2937', '#78350f', '#b91c1c', '#1d4ed8'].map((hex) => (
                          <button
                            key={hex}
                            onClick={() => updateCfg({ shoeColor: hex })}
                            className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                              cfg.shoeColor === hex ? 'border-[#22543d] scale-110' : 'border-black/15'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Accessories</label>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {ACCESSORIES.map((ac) => (
                        <button
                          key={ac}
                          onClick={() => updateCfg({ accessory: ac })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            (cfg.accessory || 'None') === ac ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                          }`}
                        >
                          {ac}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#525b66]">Hat & colour</label>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {HAT_STYLES.map((hs) => (
                        <button
                          key={hs}
                          onClick={() => updateCfg({ hatStyle: hs })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            cfg.hatStyle === hs ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-white border-[#d6cfc0]'
                          }`}
                        >
                          {hs}
                        </button>
                      ))}
                    </div>
                    {cfg.hatStyle !== 'None' && (
                      <div className="flex gap-2 mt-2 flex-wrap">
                        {CLOTHES_SWATCHES.slice(0, 7).map((hex) => (
                          <button
                            key={hex}
                            onClick={() => updateCfg({ hatColor: hex })}
                            className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                              cfg.hatColor === hex ? 'border-[#22543d] scale-110' : 'border-black/15'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="pt-4 mt-4 border-t border-[#e0d8c8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onBack();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[#ebe5d8] hover:bg-[#ded6c5] text-[#1f2937] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                onClick={handleUndo}
                disabled={history.length === 0}
                className="px-3 py-2.5 rounded-xl bg-[#ebe5d8] hover:bg-[#ded6c5] disabled:opacity-40 text-[#1f2937] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
              <button
                onClick={handleSurprise}
                className="px-3 py-2.5 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] text-[#92400e] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" /> Surprise me
              </button>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onConfirm({ ...cfg, name: cfg.name.trim() || 'Morgan' });
              }}
              className="px-5 py-2.5 rounded-xl bg-[#22543d] hover:bg-[#1a4330] text-white text-sm font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {mode === 'new_life' ? 'Move in' : 'Save look'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
