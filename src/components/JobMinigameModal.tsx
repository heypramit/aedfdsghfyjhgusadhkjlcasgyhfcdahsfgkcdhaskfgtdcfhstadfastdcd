import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Flame, Sparkles, Star, UtensilsCrossed, X } from 'lucide-react';

export type JobMinigameKind =
  | 'cafe_rosa'
  | 'tandoori'
  | 'red_lion'
  | 'pennyfields_shelves'
  | 'pennyfields_bakery'
  | 'pennyfields_goods'
  | 'business_counter';

export interface JobMinigameResult {
  stars: number;
  tips: number;
  served: number;
  summary: string;
}

interface JobMinigameModalProps {
  kind: JobMinigameKind;
  title: string;
  subtitle: string;
  businessMenu?: { name: string; price: number }[];
  onComplete: (result: JobMinigameResult) => void;
  onCancel: () => void;
}

interface TableOrder {
  id: number;
  tableName: string;
  customer: string;
  item: string;
  emoji: string;
  patience: number; // 0..100
  status: 'waiting_order' | 'cooking' | 'ready_to_serve' | 'served';
}

const CAFE_ITEMS = [
  { name: 'Bacon Butty & Tea', emoji: '🥓' },
  { name: 'Full English', emoji: '🍳' },
  { name: 'Flat White & Scone', emoji: '☕' },
  { name: 'Rainy-Day Soup', emoji: '🍲' },
];

const TANDOORI_ITEMS = [
  { name: 'Chicken Tikka Masala', emoji: '🍛' },
  { name: 'Lamb Rogan & Naan', emoji: '🫓' },
  { name: 'Sizzling Tandoori Mix', emoji: '🔥' },
  { name: 'Punjabi Samosa Platter', emoji: '🥟' },
];

const PUB_DRINKS = [
  { name: 'Kindlewick Gold Ale', emoji: '🍺', targetFill: 78 },
  { name: 'Yorkshire Bitter', emoji: '🍻', targetFill: 82 },
  { name: 'Dry Cider Pint', emoji: '🍏', targetFill: 75 },
  { name: 'Stout & Lime', emoji: '🖤', targetFill: 85 },
];

const CUSTOMERS = ['Maureen', 'Stan', 'Gary', 'Mrs Patel', 'Bev', 'Priya', 'Mr Okafor', 'Claire'];

export const JobMinigameModal: React.FC<JobMinigameModalProps> = ({
  kind,
  title,
  subtitle,
  businessMenu,
  onComplete,
  onCancel,
}) => {
  const isTableService = kind === 'cafe_rosa' || kind === 'tandoori' || kind === 'business_counter';
  const isBarPour = kind === 'red_lion';
  const isSupermarket = kind === 'pennyfields_shelves' || kind === 'pennyfields_bakery' || kind === 'pennyfields_goods';

  const TARGET_SERVED = 5;
  const [timeLeft, setTimeLeft] = useState(45);
  const [servedCount, setServedCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [tips, setTips] = useState(0);
  const [feedback, setFeedback] = useState<string>('Serve customers swiftly to earn 5★ & top tips!');
  const [finished, setFinished] = useState(false);

  // Table service state
  const [tables, setTables] = useState<TableOrder[]>(() => {
    const pool =
      kind === 'tandoori'
        ? TANDOORI_ITEMS
        : kind === 'business_counter' && businessMenu && businessMenu.length > 0
        ? businessMenu.map((m) => ({ name: m.name, emoji: '🛍️' }))
        : CAFE_ITEMS;
    return [1, 2, 3, 4].map((n) => {
      const pick = pool[(n - 1) % pool.length];
      return {
        id: n,
        tableName: kind === 'business_counter' ? `Customer #${n}` : `Table ${n}`,
        customer: CUSTOMERS[(n * 2) % CUSTOMERS.length],
        item: pick.name,
        emoji: pick.emoji,
        patience: 90 + (n % 2) * 10,
        status: n <= 2 ? 'waiting_order' : 'served',
      };
    });
  });

  // Bar pouring state
  const [currentDrinkIdx, setCurrentDrinkIdx] = useState(0);
  const [pourLevel, setPourLevel] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const pourIntervalRef = useRef<number | null>(null);

  // Supermarket / Bakery / Forklift state
  const [taskRound, setTaskRound] = useState(1);
  const [targetCode, setTargetCode] = useState(() => Math.floor(Math.random() * 4));
  const [ovenHeat, setOvenHeat] = useState(25);
  const ovenDirRef = useRef(1);

  const finishShift = (finalServed: number, finalTips: number, finalMistakes: number) => {
    if (finished) return;
    setFinished(true);
    const ratio = finalServed / TARGET_SERVED;
    const rawStars = Math.round(Math.min(5, Math.max(1, ratio * 5 - finalMistakes * 0.5)));
    onComplete({
      stars: rawStars,
      tips: Math.round(finalTips * 100) / 100,
      served: finalServed,
      summary: `Served ${finalServed} ${isBarPour ? 'pints' : isSupermarket ? 'tasks' : 'orders'} · £${finalTips.toFixed(2)} tips`,
    });
  };

  // Global countdown + table patience / bakery heat ticker
  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => finishShift(servedCount, tips, mistakes), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, servedCount, tips, mistakes]);

  // Table service patience & new customer spawner
  useEffect(() => {
    if (!isTableService || finished) return;
    const pool =
      kind === 'tandoori'
        ? TANDOORI_ITEMS
        : kind === 'business_counter' && businessMenu && businessMenu.length > 0
        ? businessMenu.map((m) => ({ name: m.name, emoji: '🛍️' }))
        : CAFE_ITEMS;

    const tick = window.setInterval(() => {
      setTables((prev) =>
        prev.map((t) => {
          if (t.status === 'served') {
            if (Math.random() < 0.16) {
              const pick = pool[Math.floor(Math.random() * pool.length)];
              return {
                ...t,
                customer: CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)],
                item: pick.name,
                emoji: pick.emoji,
                patience: 100,
                status: 'waiting_order',
              };
            }
            return t;
          }
          const nextPatience = Math.max(0, t.patience - 2.4);
          if (nextPatience <= 0) {
            setMistakes((m) => m + 1);
            setFeedback(`${t.customer} got tired of waiting and left!`);
            return { ...t, status: 'served', patience: 100 };
          }
          return { ...t, patience: nextPatience };
        })
      );
    }, 450);
    return () => window.clearInterval(tick);
  }, [isTableService, finished, kind, businessMenu]);

  // Bar pour loop
  useEffect(() => {
    if (!isBarPour || !isPouring || finished) return;
    pourIntervalRef.current = window.setInterval(() => {
      setPourLevel((p) => {
        const next = p + 3.6;
        if (next >= 100) {
          setIsPouring(false);
          setMistakes((m) => m + 1);
          setFeedback('Overflowed the pint glass! Jackie gives you a look — try again.');
          return 0;
        }
        return next;
      });
    }, 45);
    return () => {
      if (pourIntervalRef.current) clearInterval(pourIntervalRef.current);
    };
  }, [isBarPour, isPouring, finished]);

  // Bakery golden oven slider
  useEffect(() => {
    if (kind !== 'pennyfields_bakery' || finished) return;
    const t = window.setInterval(() => {
      setOvenHeat((h) => {
        let next = h + ovenDirRef.current * 4.5;
        if (next >= 98) {
          next = 98;
          ovenDirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          ovenDirRef.current = 1;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(t);
  }, [kind, finished]);

  const handleTableAction = (t: TableOrder) => {
    if (t.status === 'waiting_order') {
      setTables((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: 'cooking' } : x)));
      setFeedback(`Order sent to kitchen: ${t.item} for ${t.customer}!`);
      window.setTimeout(() => {
        setTables((prev) => prev.map((x) => (x.id === t.id && x.status === 'cooking' ? { ...x, status: 'ready_to_serve' } : x)));
      }, 1100);
    } else if (t.status === 'ready_to_serve') {
      const tipGain = t.patience > 65 ? 3.5 : t.patience > 35 ? 2.0 : 1.0;
      const nextServed = servedCount + 1;
      const nextTips = tips + tipGain;
      setServedCount(nextServed);
      setTips(nextTips);
      setFeedback(`Served ${t.item} to ${t.customer}! +£${tipGain.toFixed(2)} tip`);
      setTables((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: 'served', patience: 100 } : x)));
      if (nextServed >= TARGET_SERVED) {
        finishShift(nextServed, nextTips, mistakes);
      }
    }
  };

  const handleReleasePour = () => {
    if (!isPouring) return;
    setIsPouring(false);
    const drink = PUB_DRINKS[currentDrinkIdx % PUB_DRINKS.length];
    const diff = Math.abs(pourLevel - drink.targetFill);
    if (diff <= 10) {
      const tipGain = diff <= 4 ? 4.0 : 2.5;
      const nextServed = servedCount + 1;
      const nextTips = tips + tipGain;
      setServedCount(nextServed);
      setTips(nextTips);
      setFeedback(`Spot-on head on that ${drink.name}! +£${tipGain.toFixed(2)} tip`);
      setPourLevel(0);
      setCurrentDrinkIdx((i) => i + 1);
      if (nextServed >= TARGET_SERVED) {
        finishShift(nextServed, nextTips, mistakes);
      }
    } else {
      setMistakes((m) => m + 1);
      setFeedback(pourLevel < drink.targetFill ? 'Short measure! Aim right inside the green zone.' : 'Too foamy! Try again.');
      setPourLevel(0);
    }
  };

  const shelfOptions =
    kind === 'pennyfields_goods'
      ? [
          { label: 'Bay A · Chilled Dairy', emoji: '🥛' },
          { label: 'Bay B · Bakery Flour', emoji: '🌾' },
          { label: 'Bay C · Soft Drinks', emoji: '🥤' },
          { label: 'Bay D · Household', emoji: '🧻' },
        ]
      : [
          { label: 'Aisle 1 · Tea & Biscuits', emoji: '🫖' },
          { label: 'Aisle 2 · Fresh Veg', emoji: '🥕' },
          { label: 'Aisle 3 · Tinned Beans', emoji: '🥫' },
          { label: 'Aisle 4 · Bread & Cakes', emoji: '🍞' },
        ];

  const handleSupermarketPick = (idx: number) => {
    if (idx === targetCode) {
      const nextServed = servedCount + 1;
      const nextTips = tips + 2.2;
      setServedCount(nextServed);
      setTips(nextTips);
      setTaskRound((r) => r + 1);
      setTargetCode(Math.floor(Math.random() * 4));
      setFeedback('Spot-on placement! Bernie gives a thumbs up (+£2.20 bonus).');
      if (nextServed >= TARGET_SERVED) {
        finishShift(nextServed, nextTips, mistakes);
      }
    } else {
      setMistakes((m) => m + 1);
      setFeedback('Wrong bay/aisle! Check the manifest label carefully.');
    }
  };

  const handlePullTray = () => {
    if (ovenHeat >= 58 && ovenHeat <= 78) {
      const nextServed = servedCount + 1;
      const nextTips = tips + 2.5;
      setServedCount(nextServed);
      setTips(nextTips);
      setFeedback('Golden perfection! Fresh batch out (+£2.50 golden tray bonus).');
      if (nextServed >= TARGET_SERVED) {
        finishShift(nextServed, nextTips, mistakes);
      }
    } else {
      setMistakes((m) => m + 1);
      setFeedback(ovenHeat < 58 ? 'Still doughy! Wait for the golden zone.' : 'Slightly singed! Pull earlier.');
    }
  };

  const currentDrink = PUB_DRINKS[currentDrinkIdx % PUB_DRINKS.length];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-[460px] rounded-3xl bg-[#faf7f0] text-[#1c1f1d] shadow-2xl border border-stone-300 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1f4d3a] text-white flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider font-bold text-emerald-200 flex items-center gap-1.5">
              <UtensilsCrossed className="w-3.5 h-3.5" /> Interactive Shift On-Duty
            </div>
            <h2 className="text-lg font-extrabold leading-tight">{title}</h2>
            <p className="text-xs text-emerald-100/90">{subtitle}</p>
          </div>
          <button
            onClick={onCancel}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            title="Quit shift early"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Shift Telemetry */}
        <div className="px-5 py-2.5 bg-[#f0ebe0] border-b border-stone-200 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Progress: {servedCount} / {TARGET_SERVED}
          </div>
          <div className="flex items-center gap-1 text-amber-700">
            <Sparkles className="w-3.5 h-3.5" /> Tips: £{tips.toFixed(2)}
          </div>
          <div className="flex items-center gap-1 text-red-700">
            <Clock className="w-3.5 h-3.5" /> {timeLeft}s
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
            {feedback}
          </div>

          {/* 1. TABLE / COUNTER SERVING MINIGAME */}
          {isTableService && (
            <div className="grid grid-cols-2 gap-3">
              {tables.map((t) => {
                const isWaiting = t.status === 'waiting_order';
                const isCooking = t.status === 'cooking';
                const isReady = t.status === 'ready_to_serve';
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3 border-2 transition-all ${
                      isReady
                        ? 'bg-emerald-50 border-emerald-500 shadow-md'
                        : isWaiting
                        ? 'bg-white border-amber-400 shadow-sm'
                        : isCooking
                        ? 'bg-orange-50 border-orange-300'
                        : 'bg-stone-100 border-stone-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 mb-1">
                      <span>{t.tableName}</span>
                      <span>{t.status !== 'served' ? t.customer : 'Empty'}</span>
                    </div>

                    {t.status !== 'served' ? (
                      <>
                        <div className="flex items-center gap-2 my-1.5">
                          <span className="text-2xl">{t.emoji}</span>
                          <span className="text-xs font-extrabold leading-tight text-stone-900">{t.item}</span>
                        </div>
                        <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden mb-2.5">
                          <div
                            className={`h-full transition-all ${
                              t.patience > 50 ? 'bg-emerald-500' : t.patience > 25 ? 'bg-amber-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${t.patience}%` }}
                          />
                        </div>
                        <button
                          onClick={() => handleTableAction(t)}
                          disabled={isCooking}
                          className={`w-full py-2 rounded-xl text-xs font-extrabold transition ${
                            isReady
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : isWaiting
                              ? 'bg-amber-500 hover:bg-amber-600 text-stone-950'
                              : 'bg-orange-200 text-orange-900 cursor-wait'
                          }`}
                        >
                          {isWaiting ? 'Take Order' : isCooking ? 'Preparing…' : 'Serve Now!'}
                        </button>
                      </>
                    ) : (
                      <div className="py-5 text-center text-[11px] font-semibold text-stone-400">
                        Waiting for next guest…
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. THE RED LION BAR POURING MINIGAME */}
          {isBarPour && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-stone-200 p-4 text-center">
                <div className="text-xs font-bold uppercase text-stone-500">Next Customer Order</div>
                <div className="text-xl font-black text-stone-900 mt-1">
                  {currentDrink.emoji} {currentDrink.name}
                </div>
                <div className="text-xs text-stone-500 mt-0.5">
                  Hold tap to pour — release inside the green sweet-spot ({currentDrink.targetFill - 8}%–{currentDrink.targetFill + 8}%)
                </div>

                <div className="relative mx-auto mt-4 w-28 h-44 rounded-b-2xl rounded-t-md border-4 border-stone-400 bg-stone-100 overflow-hidden">
                  {/* Sweet-spot band */}
                  <div
                    className="absolute inset-x-0 bg-emerald-400/35 border-y-2 border-emerald-600 z-10 pointer-events-none"
                    style={{ bottom: `${currentDrink.targetFill - 9}%`, height: '18%' }}
                  />
                  {/* Liquid fill */}
                  <div
                    className="absolute bottom-0 inset-x-0 bg-amber-500 transition-all duration-75"
                    style={{ height: `${pourLevel}%` }}
                  >
                    <div className="h-3 bg-amber-100/95 w-full" />
                  </div>
                </div>

                <button
                  onPointerDown={() => setIsPouring(true)}
                  onPointerUp={handleReleasePour}
                  onPointerLeave={() => {
                    if (isPouring) handleReleasePour();
                  }}
                  className="mt-4 w-full py-3.5 rounded-2xl bg-[#1f4d3a] hover:bg-[#173c2d] active:scale-[0.98] text-white font-extrabold text-sm shadow-md select-none touch-none"
                >
                  {isPouring ? 'Pouring… Release in Green Zone!' : 'Hold to Pull Pint'}
                </button>
              </div>
            </div>
          )}

          {/* 3. PENNYFIELDS BAKERY GOLDEN TRAY */}
          {kind === 'pennyfields_bakery' && (
            <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-4 text-center">
              <div className="flex items-center justify-center gap-2 text-amber-700 font-extrabold text-sm">
                <Flame className="w-4 h-4" /> Batch #{servedCount + 1} · Pull Tray at Golden Zone!
              </div>
              <div className="relative h-10 rounded-full bg-stone-200 overflow-hidden border border-stone-300">
                <div className="absolute top-0 bottom-0 left-[58%] w-[20%] bg-amber-400/60 border-x-2 border-amber-700" />
                <div
                  className="absolute top-1 bottom-1 w-3 rounded-full bg-red-600 shadow"
                  style={{ left: `calc(${ovenHeat}% - 6px)` }}
                />
              </div>
              <button
                onClick={handlePullTray}
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-sm shadow"
              >
                Pull Golden Tray Now!
              </button>
            </div>
          )}

          {/* 4. PENNYFIELDS SHELVES / GOODS IN FORKLIFT */}
          {(kind === 'pennyfields_shelves' || kind === 'pennyfields_goods') && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white border border-stone-200 p-3.5 text-center">
                <div className="text-[11px] font-bold uppercase text-stone-500">
                  Manifest #{taskRound} · Deliver to:
                </div>
                <div className="text-lg font-black text-emerald-900 mt-1">
                  {shelfOptions[targetCode].emoji} {shelfOptions[targetCode].label}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {shelfOptions.map((opt, idx) => (
                  <button
                    key={opt.label}
                    onClick={() => handleSupermarketPick(idx)}
                    className="p-3 rounded-2xl bg-white hover:bg-emerald-50 border-2 border-stone-200 hover:border-emerald-500 text-left transition"
                  >
                    <div className="text-xl">{opt.emoji}</div>
                    <div className="text-xs font-extrabold text-stone-900 mt-1">{opt.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Early finish / Skip button if player already served at least 2 */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1 text-xs font-bold text-stone-500">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              Mistakes: {mistakes}
            </div>
            {servedCount >= 1 && (
              <button
                onClick={() => finishShift(servedCount, tips, mistakes)}
                className="px-3.5 py-1.5 rounded-xl bg-stone-800 text-white text-xs font-bold hover:bg-stone-900"
              >
                Clock Out & Collect Pay
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
