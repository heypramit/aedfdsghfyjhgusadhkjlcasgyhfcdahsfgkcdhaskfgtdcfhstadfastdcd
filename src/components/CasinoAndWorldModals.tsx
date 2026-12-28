import {neighbourPrice} from '../state/almanac';
import React, { useEffect, useState } from 'react';
import {
  X,
  Sparkles,
  Fuel,
  Wrench,
  Gauge,
  ShieldAlert,
  Coins,
  Coffee,
  ShoppingBag,
  Droplets,
  Check,
  Dices,
} from 'lucide-react';
import { GameState, OwnedVehicle, UsedCarListing } from '../types/game';
import { PARK_MARKET_STALLS, ParkStallDefinition, ParkStallItem } from '../data/kindlewickSystems';
import { TOWN_BUILDINGS, VEHICLE_BROCHURE, formatGBP } from '../data/worldData';
import { resolveHomeBuildingId } from '../data/extendedData';
import { soundEngine } from '../audio/soundEngine';

/* ============================================================================
 * 1. GRAND KINDLEWICK CASINO MODAL (Cashier, Slots, Blackjack, Roulette)
 * ============================================================================ */
interface CasinoModalProps {
  isOpen: boolean;
  initialGame?: 'cashier' | 'slots' | 'blackjack' | 'roulette';
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

const SLOT_SYMBOLS = ['🍒', '🍋', '🔔', '💎', '7️⃣', '👑'];
const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

interface CardItem {
  rank: string;
  suit: string;
  value: number;
}

function drawCard(): CardItem {
  const suits = ['♠', '♥', '♦', '♣'];
  const ranks = [
    { r: 'A', v: 11 },
    { r: '2', v: 2 },
    { r: '3', v: 3 },
    { r: '4', v: 4 },
    { r: '5', v: 5 },
    { r: '6', v: 6 },
    { r: '7', v: 7 },
    { r: '8', v: 8 },
    { r: '9', v: 9 },
    { r: '10', v: 10 },
    { r: 'J', v: 10 },
    { r: 'Q', v: 10 },
    { r: 'K', v: 10 },
  ];
  const pick = ranks[Math.floor(Math.random() * ranks.length)];
  const suit = suits[Math.floor(Math.random() * suits.length)];
  return { rank: pick.r, suit, value: pick.v };
}

function handScore(cards: CardItem[]): number {
  let sum = cards.reduce((a, c) => a + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}

export const CasinoModal: React.FC<CasinoModalProps> = ({
  isOpen,
  initialGame = 'slots',
  state,
  onClose,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  const [game, setGame] = useState<'cashier' | 'slots' | 'blackjack' | 'roulette'>(initialGame);
  const [bet, setBet] = useState<number>(25);

  // Slots state
  const [reels, setReels] = useState<[string, string, string]>(['7️⃣', '💎', '👑']);
  const [spinning, setSpinning] = useState(false);
  const [slotMsg, setSlotMsg] = useState('Pull the lever! Match 3 for huge jackpots.');

  // Blackjack state
  const [playerHand, setPlayerHand] = useState<CardItem[]>([]);
  const [dealerHand, setDealerHand] = useState<CardItem[]>([]);
  const [bjPhase, setBjPhase] = useState<'bet' | 'play' | 'done'>('bet');
  const [bjMsg, setBjMsg] = useState('Place a chip wager and deal.');

  // Roulette state
  const [roulettePick, setRoulettePick] = useState<'red' | 'black' | 'even' | 'odd' | 'zero'>('red');
  const [rouletteSpinning, setRouletteSpinning] = useState(false);
  const [rouletteResult, setRouletteResult] = useState<number | null>(null);
  const [rouletteMsg, setRouletteMsg] = useState('Pick your bet and spin the European wheel.');

  useEffect(() => {
    if (isOpen) setGame(initialGame);
  }, [isOpen, initialGame]);

  if (!isOpen) return null;

  const chips = state.casinoChips ?? 0;

  const addChipsDelta = (delta: number) => {
    updateState((prev) => ({
      ...prev,
      casinoChips: Math.max(0, Math.round(((prev.casinoChips ?? 0) + delta) * 100) / 100),
    }));
  };

  const buyChips = (amt: number) => {
    if (!adjustMoney(-amt, `Grand Casino Chips (£${amt})`)) return;
    addChipsDelta(amt);
    pushToast(`🪙 Exchanged £${amt} for ${amt} Casino Chips!`, 'green', '🎰');
  };

  const cashOutChips = () => {
    if (chips <= 0) {
      pushToast('You have no chips to cash out.', 'charcoal', '🪙');
      return;
    }
    const amt = chips;
    adjustMoney(amt, `Grand Casino Cashout (${amt} chips)`);
    updateState((prev) => ({ ...prev, casinoChips: 0 }));
    pushToast(`💷 Cashed out ${formatGBP(amt)} at the Cashier Cage!`, 'green', '💷');
  };

  // Slots spin
  const spinSlots = () => {
    if (spinning) return;
    if (chips < bet) {
      pushToast('Not enough Casino Chips! Visit Cashier to exchange cash.', 'red', '🪙');
      setGame('cashier');
      return;
    }
    addChipsDelta(-bet);
    setSpinning(true);
    setSlotMsg('Reels spinning...');
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks += 1;
      soundEngine.playSlotTick();
      setReels([
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      ]);
      if (ticks >= 12) {
        window.clearInterval(iv);
        const r1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        const r2 = Math.random() < 0.32 ? r1 : SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        const r3 = Math.random() < 0.28 && r1 === r2 ? r1 : SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        setReels([r1, r2, r3]);
        setSpinning(false);
        if (r1 === r2 && r2 === r3) {
          const mult = r1 === '👑' ? 25 : r1 === '7️⃣' ? 15 : r1 === '💎' ? 10 : 6;
          const win = bet * mult;
          addChipsDelta(win);
          soundEngine.playCasinoWin();
          setSlotMsg(`🎉 JACKPOT! 3× ${r1} pays ${mult}x (+${win} chips)!`);
        } else if (r1 === r2 || r2 === r3 || r1 === r3) {
          const win = Math.round(bet * 1.5);
          addChipsDelta(win);
          soundEngine.playCashRegister();
          setSlotMsg(`✨ Nice pair! Won +${win} chips.`);
        } else {
          setSlotMsg('No match this spin — try again!');
        }
      }
    }, 80);
  };

  // Blackjack logic
  const dealBlackjack = () => {
    if (chips < bet) {
      pushToast('Not enough chips! Visit Cashier.', 'red', '🪙');
      setGame('cashier');
      return;
    }
    addChipsDelta(-bet);
    soundEngine.playClick();
    const p = [drawCard(), drawCard()];
    const d = [drawCard(), drawCard()];
    setPlayerHand(p);
    setDealerHand(d);
    if (handScore(p) === 21) {
      const win = Math.round(bet * 2.5);
      addChipsDelta(win);
      soundEngine.playCasinoWin();
      setBjPhase('done');
      setBjMsg(`👑 BLACKJACK! Instant 3:2 payout (+${win} chips)!`);
    } else {
      setBjPhase('play');
      setBjMsg('Hit to draw or Stand to hold.');
    }
  };

  const hitBlackjack = () => {
    if (bjPhase !== 'play') return;
    soundEngine.playClick();
    const next = [...playerHand, drawCard()];
    setPlayerHand(next);
    if (handScore(next) > 21) {
      setBjPhase('done');
      setBjMsg(`Bust (${handScore(next)})! Dealer takes the pot.`);
    }
  };

  const standBlackjack = () => {
    if (bjPhase !== 'play') return;
    soundEngine.playClick();
    const d = [...dealerHand];
    while (handScore(d) < 17) d.push(drawCard());
    setDealerHand(d);
    const ps = handScore(playerHand);
    const ds = handScore(d);
    setBjPhase('done');
    if (ds > 21 || ps > ds) {
      const win = bet * 2;
      addChipsDelta(win);
      soundEngine.playCasinoWin();
      setBjMsg(`🎉 You win ${ps} vs Dealer ${ds}! (+${win} chips)`);
    } else if (ps === ds) {
      addChipsDelta(bet);
      setBjMsg(`Push (${ps} vs ${ds}). Your ${bet} chips returned.`);
    } else {
      setBjMsg(`Dealer wins (${ds} vs ${ps}).`);
    }
  };

  // Roulette spin
  const spinRoulette = () => {
    if (rouletteSpinning) return;
    if (chips < bet) {
      pushToast('Not enough chips! Visit Cashier.', 'red', '🪙');
      setGame('cashier');
      return;
    }
    addChipsDelta(-bet);
    setRouletteSpinning(true);
    setRouletteMsg('Wheel spinning...');
    let t = 0;
    const iv = window.setInterval(() => {
      t += 1;
      soundEngine.playSlotTick();
      setRouletteResult(Math.floor(Math.random() * 37));
      if (t >= 14) {
        window.clearInterval(iv);
        const finalNum = Math.floor(Math.random() * 37);
        setRouletteResult(finalNum);
        setRouletteSpinning(false);
        const isRed = RED_NUMBERS.has(finalNum);
        const isBlack = finalNum > 0 && !isRed;
        let won = 0;
        if (roulettePick === 'zero' && finalNum === 0) won = bet * 36;
        else if (roulettePick === 'red' && isRed) won = bet * 2;
        else if (roulettePick === 'black' && isBlack) won = bet * 2;
        else if (roulettePick === 'even' && finalNum > 0 && finalNum % 2 === 0) won = bet * 2;
        else if (roulettePick === 'odd' && finalNum > 0 && finalNum % 2 === 1) won = bet * 2;

        if (won > 0) {
          addChipsDelta(won);
          soundEngine.playCasinoWin();
          setRouletteMsg(`🎡 Landed on ${finalNum} (${finalNum === 0 ? 'GREEN' : isRed ? 'RED' : 'BLACK'})! You won +${won} chips!`);
        } else {
          setRouletteMsg(`Landed on ${finalNum} (${finalNum === 0 ? 'GREEN' : isRed ? 'RED' : 'BLACK'}). House wins.`);
        }
      }
    }, 85);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
      <div className="w-full max-w-[440px] max-h-[90vh] bg-[#16101f] text-amber-50 rounded-3xl border-2 border-amber-500/45 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#2c153f] via-[#4a1c34] to-[#2c153f] border-b border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dices className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black tracking-wide text-amber-200">THE GRAND KINDLEWICK CASINO</h3>
              <p className="text-[10px] text-amber-100/75 font-bold">
                Chips: <span className="text-amber-300 font-mono">{chips}</span> · Cash: <span className="text-emerald-300 font-mono">{formatGBP(state.cash)}</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Game tabs */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-black/35 border-b border-white/10 text-[11px] font-black">
          {([
            { id: 'cashier', label: '🪙 Cashier' },
            { id: 'slots', label: '🎰 Slots' },
            { id: 'blackjack', label: '🃏 21' },
            { id: 'roulette', label: '🎡 Wheel' },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => { soundEngine.playClick(); setGame(t.id); }}
              className={`py-2 rounded-xl cursor-pointer transition ${
                game === t.id ? 'bg-amber-500 text-slate-950 shadow' : 'bg-white/5 text-amber-100/80 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {game !== 'cashier' && (
            <div className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2 border border-white/10">
              <span className="text-[10px] font-black uppercase text-amber-200/80">Wager</span>
              <div className="flex gap-1.5">
                {[10, 25, 50, 100, 250].map((v) => (
                  <button
                    key={v}
                    onClick={() => setBet(v)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      bet === v ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-amber-100'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {game === 'cashier' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-900/20 border border-amber-400/35 p-4 text-center">
                <Coins className="w-8 h-8 text-amber-300 mx-auto mb-1" />
                <div className="text-xs uppercase font-bold text-amber-200/80">Your Chip Stack</div>
                <div className="text-3xl font-black font-mono text-amber-300">{chips} Chips</div>
                <div className="text-[10px] text-amber-100/70 mt-1">1 Chip = £1.00 · Zero commission cashout</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[50, 150, 500, 1500].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => buyChips(amt)}
                    className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    Buy {amt} Chips (£{amt})
                  </button>
                ))}
              </div>
              <button
                onClick={cashOutChips}
                disabled={chips <= 0}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
              >
                Cash Out All Chips → Current Account ({formatGBP(chips)})
              </button>
            </div>
          )}

          {game === 'slots' && (
            <div className="space-y-3 text-center">
              <div className="grid grid-cols-3 gap-2.5 bg-gradient-to-b from-amber-950/80 to-black/70 p-4 rounded-2xl border-2 border-amber-500/50 shadow-inner">
                {reels.map((sym, i) => (
                  <div key={i} className="h-20 rounded-xl bg-white/95 flex items-center justify-center text-4xl shadow-inner border-2 border-amber-300">
                    {sym}
                  </div>
                ))}
              </div>
              <p className="text-xs font-bold text-amber-200 min-h-[20px]">{slotMsg}</p>
              <button
                onClick={spinSlots}
                disabled={spinning}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 font-black text-sm shadow-lg cursor-pointer disabled:opacity-50"
              >
                {spinning ? 'Spinning...' : `🎰 SPIN REELS (${bet} Chips)`}
              </button>
              <div className="text-[10px] text-amber-100/60">
                👑👑👑 = 25× · 7️⃣7️⃣7️⃣ = 15× · 💎💎💎 = 10× · Pair = 1.5×
              </div>
            </div>
          )}

          {game === 'blackjack' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-emerald-950/90 border-2 border-emerald-500/40 p-3.5 space-y-3">
                <div>
                  <div className="text-[10px] font-black uppercase text-emerald-300 mb-1">
                    Dealer {dealerHand.length > 0 ? `(${bjPhase === 'play' ? '?' : handScore(dealerHand)})` : ''}
                  </div>
                  <div className="flex gap-1.5 min-h-[54px]">
                    {dealerHand.map((c, idx) => (
                      <div key={idx} className="w-11 h-14 rounded-lg bg-white text-slate-900 font-black flex flex-col items-center justify-center shadow border border-slate-300 text-xs">
                        {bjPhase === 'play' && idx === 1 ? (
                          <span className="text-indigo-800 text-lg">🂠</span>
                        ) : (
                          <span className={c.suit === '♥' || c.suit === '♦' ? 'text-rose-600' : 'text-slate-900'}>
                            {c.rank}{c.suit}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-amber-300 mb-1">
                    Your Hand {playerHand.length > 0 ? `(${handScore(playerHand)})` : ''}
                  </div>
                  <div className="flex gap-1.5 min-h-[54px]">
                    {playerHand.map((c, idx) => (
                      <div key={idx} className="w-11 h-14 rounded-lg bg-white font-black flex flex-col items-center justify-center shadow border border-slate-300 text-xs">
                        <span className={c.suit === '♥' || c.suit === '♦' ? 'text-rose-600' : 'text-slate-900'}>
                          {c.rank}{c.suit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-xs font-bold text-center text-amber-200">{bjMsg}</p>
              {bjPhase === 'play' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={hitBlackjack} className="py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">
                    HIT
                  </button>
                  <button onClick={standBlackjack} className="py-3 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">
                    STAND
                  </button>
                </div>
              ) : (
                <button onClick={dealBlackjack} className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">
                  🃏 DEAL HAND ({bet} Chips)
                </button>
              )}
            </div>
          )}

          {game === 'roulette' && (
            <div className="space-y-3 text-center">
              <div className="w-28 h-28 mx-auto rounded-full border-4 border-amber-400 flex flex-col items-center justify-center shadow-lg"
                style={{
                  backgroundColor:
                    rouletteResult === null
                      ? '#1e293b'
                      : rouletteResult === 0
                      ? '#15803d'
                      : RED_NUMBERS.has(rouletteResult)
                      ? '#b91c1c'
                      : '#111827',
                }}
              >
                <span className="text-3xl font-black font-mono text-white">
                  {rouletteResult === null ? '🎡' : rouletteResult}
                </span>
                <span className="text-[9px] font-black uppercase text-amber-200">
                  {rouletteResult === null ? 'READY' : rouletteResult === 0 ? 'GREEN' : RED_NUMBERS.has(rouletteResult) ? 'RED' : 'BLACK'}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-[10px] font-black">
                {([
                  { id: 'red', label: 'RED 2×', bg: 'bg-red-700' },
                  { id: 'black', label: 'BLK 2×', bg: 'bg-zinc-900' },
                  { id: 'even', label: 'EVEN 2×', bg: 'bg-indigo-800' },
                  { id: 'odd', label: 'ODD 2×', bg: 'bg-purple-800' },
                  { id: 'zero', label: '0 · 36×', bg: 'bg-emerald-700' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setRoulettePick(opt.id)}
                    className={`py-2 rounded-xl text-white cursor-pointer border-2 ${opt.bg} ${
                      roulettePick === opt.id ? 'border-amber-300 scale-105' : 'border-transparent opacity-75'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-xs font-bold text-amber-200 min-h-[20px]">{rouletteMsg}</p>
              <button
                onClick={spinRoulette}
                disabled={rouletteSpinning}
                className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
              >
                {rouletteSpinning ? 'Wheel Spinning...' : `🎡 SPIN WHEEL (${bet} Chips)`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. HYPER-REALISTIC PETROL STATION REFUELING MODAL
 * ============================================================================ */
interface PetrolStationModalProps {
  isOpen: boolean;
  vehicle: OwnedVehicle | null;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

export const PetrolStationModal: React.FC<PetrolStationModalProps> = ({
  isOpen,
  vehicle,
  state,
  onClose,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  const [pumping, setPumping] = useState(false);
  const [dispensedLitres, setDispensedLitres] = useState(0);
  const [targetLitres, setTargetLitres] = useState(0);

  if (!isOpen || !vehicle) return null;

  const pricePerLitre = neighbourPrice(state,state.fuelPricePerLitre ?? 1.46);
  const currentFuel = vehicle.fuel ?? 100;
  const tankCapacity = vehicle.category === 'moped' ? 12 : vehicle.category === 'motorcycle' ? 18 : vehicle.category === 'van' ? 68 : 48;
  const missingLitres = Math.max(0, Math.round(((100 - currentFuel) / 100) * tankCapacity * 10) / 10);
  const fullCost = Math.round(missingLitres * pricePerLitre * 100) / 100;

  const startRefuel = (litresRequested: number) => {
    if (pumping) return;
    const litres = Math.min(missingLitres, Math.round(litresRequested * 10) / 10);
    if (litres <= 0.1) {
      pushToast('Tank is already brimmed to 100%!', 'charcoal', '⛽');
      return;
    }
    const cost = Math.round(litres * pricePerLitre * 100) / 100;
    if (!adjustMoney(-cost, `Kindlewick Petrol (${litres.toFixed(1)}L @ £${pricePerLitre.toFixed(2)}/L)`)) return;

    setTargetLitres(litres);
    setDispensedLitres(0);
    setPumping(true);

    let step = 0;
    const totalSteps = 14;
    const iv = window.setInterval(() => {
      step += 1;
      soundEngine.playPumpTick();
      const prog = step / totalSteps;
      setDispensedLitres(Math.round(litres * prog * 10) / 10);
      if (step >= totalSteps) {
        window.clearInterval(iv);
        setPumping(false);
        const fuelGainPct = (litres / tankCapacity) * 100;
        const newFuel = Math.min(100, Math.round(currentFuel + fuelGainPct));
        updateState((prev) => ({
          ...prev,
          ownedVehicles: prev.ownedVehicles.map((v) =>
            v.id === vehicle.id ? { ...v, fuel: newFuel } : v
          ),
        }));
        pushToast(`⛽ Refueled ${vehicle.name} (+${litres.toFixed(1)}L · Tank ${newFuel}%)!`, 'green', '⛽');
      }
    }, 95);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
      <div className="w-full max-w-[390px] bg-[#f8fafc] text-slate-900 rounded-3xl border-2 border-emerald-700/35 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-emerald-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Fuel className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="text-sm font-black">Kindlewick Forecourt · Pump 2</h3>
              <p className="text-[10px] text-emerald-100">Attendant Dave: “Evening! What are we putting in today?”</p>
            </div>
          </div>
          <button onClick={onClose} disabled={pumping} className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Digital Forecourt Pump Screen */}
          <div className="rounded-2xl bg-slate-950 text-emerald-400 p-3.5 font-mono border-2 border-slate-700 shadow-inner space-y-2">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>UNLEADED E10</span>
              <span className="text-amber-300 font-bold">TODAY: £{pricePerLitre.toFixed(2)} / L</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-black/60 rounded-xl p-2 border border-emerald-500/30">
                <div className="text-[9px] text-slate-400">LITRES</div>
                <div className="text-xl font-black">{dispensedLitres.toFixed(1)} L</div>
              </div>
              <div className="bg-black/60 rounded-xl p-2 border border-emerald-500/30">
                <div className="text-[9px] text-slate-400">TOTAL SALE</div>
                <div className="text-xl font-black text-amber-300">£{(dispensedLitres * pricePerLitre).toFixed(2)}</div>
              </div>
            </div>
            {pumping && (
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, (dispensedLitres / Math.max(0.1, targetLitres)) * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* Vehicle Fuel Status */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-black">
              <span>{vehicle.name}</span>
              <span className={currentFuel < 25 ? 'text-rose-600' : 'text-emerald-700'}>{Math.round(currentFuel)}% Full</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full ${currentFuel < 25 ? 'bg-rose-500' : 'bg-emerald-600'}`}
                style={{ width: `${currentFuel}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-500">
              Tank capacity: {tankCapacity}L · Space for {missingLitres.toFixed(1)}L (Fill cost: {formatGBP(fullCost)})
            </div>
          </div>

          {/* Refuel Options */}
          <div className="grid grid-cols-3 gap-2">
            <button
              disabled={pumping || missingLitres <= 0.1}
              onClick={() => startRefuel(10 / pricePerLitre)}
              className="py-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-black cursor-pointer disabled:opacity-40"
            >
              £10 Fuel
              <span className="block text-[9px] text-slate-500 font-semibold">{(10 / pricePerLitre).toFixed(1)} L</span>
            </button>
            <button
              disabled={pumping || missingLitres <= 0.1}
              onClick={() => startRefuel(20 / pricePerLitre)}
              className="py-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-black cursor-pointer disabled:opacity-40"
            >
              £20 Fuel
              <span className="block text-[9px] text-slate-500 font-semibold">{(20 / pricePerLitre).toFixed(1)} L</span>
            </button>
            <button
              disabled={pumping || missingLitres <= 0.1}
              onClick={() => startRefuel(15)}
              className="py-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-black cursor-pointer disabled:opacity-40"
            >
              15 Litres
              <span className="block text-[9px] text-slate-500 font-semibold">{formatGBP(15 * pricePerLitre)}</span>
            </button>
          </div>

          <button
            disabled={pumping || missingLitres <= 0.1}
            onClick={() => startRefuel(missingLitres)}
            className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-black cursor-pointer shadow"
          >
            {pumping ? '⛽ Pumping Fuel...' : missingLitres <= 0.1 ? 'Tank Full (100%)' : `⛽ Fill Tank to 100% (${formatGBP(fullCost)})`}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. TULLY'S USED CAR LOT INSPECTION CARD MODAL
 * ============================================================================ */
interface UsedCarInspectModalProps {
  listing: UsedCarListing | null;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

export const UsedCarInspectModal: React.FC<UsedCarInspectModalProps> = ({
  listing,
  state,
  onClose,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  if (!listing) return null;

  const buyUsedCar = () => {
    if (!adjustMoney(-listing.askingPrice, `Tully's Used Car: ${listing.name}`)) return;
    const baseModel = VEHICLE_BROCHURE.find((m) => m.id === listing.modelId);
    const newVeh: OwnedVehicle = {
      id: `used_veh_${Date.now()}`,
      modelId: listing.modelId,
      name: listing.name,
      category: listing.category,
      colorName: listing.colorName,
      colorHex: listing.colorHex,
      purchasePrice: listing.askingPrice,
      currentValue: Math.round(listing.askingPrice * 0.9),
      miles: listing.miles,
      hp: listing.overallHealth,
      maxHp: 100,
      fuel: 45,
      engineHealth: listing.engineHealth,
      bodyWear: listing.bodyWear,
      tireWear: listing.tireWear,
      isUsed: true,
      taxPer4Wk: baseModel?.tax4Wk ?? 10,
      insurancePer4Wk: baseModel?.insurance4Wk ?? 26,
      taxPaidUpfrontUntilDay: state.day + 28,
      pucValidUntilDay: state.day + 14,
      serviceHealth: listing.engineHealth,
      lastServicedDay: state.day,
      parkedAt: 'curb',
      delivered: true,
      deliveryDay: state.day,
      x: -72,
      z: -14 + (listing.slotIndex % 3) * 4,
      heading: Math.PI / 2,
    };

    updateState((prev) => ({
      ...prev,
      ownedVehicles: [...prev.ownedVehicles, newVeh],
      usedCarLot: (prev.usedCarLot || []).map((u) => (u.id === listing.id ? { ...u, sold: true } : u)),
      happiness: Math.min(100, prev.happiness + 8),
    }));
    pushToast(`🔑 Bought ${listing.name} for ${formatGBP(listing.askingPrice)}! Drive it out or repair it at Tully's.`, 'green', '🚗');
    onClose();
  };

  const StatBar = ({ label, val }: { label: string; val: number }) => (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[11px] font-bold">
        <span className="text-slate-600">{label}</span>
        <span className={val < 55 ? 'text-rose-600 font-black' : val < 75 ? 'text-amber-600 font-black' : 'text-emerald-700 font-black'}>
          {val}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full rounded-full ${val < 55 ? 'bg-rose-500' : val < 75 ? 'bg-amber-500' : 'bg-emerald-600'}`}
          style={{ width: `${val}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
      <div className="w-full max-w-[395px] bg-[#fdfaf3] text-slate-900 rounded-3xl border-2 border-amber-600/35 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black">Tully&apos;s Used Car Inspection</h3>
              <p className="text-[10px] text-amber-200">Pre-Owned Yard · Honest MOT Sheet</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full border border-black/20" style={{ backgroundColor: listing.colorHex }} />
                <span className="text-[11px] font-bold text-slate-500">{listing.colorName}</span>
              </div>
              <h4 className="text-base font-black text-slate-900">{listing.name}</h4>
              <p className="text-[11px] text-slate-500 font-semibold">{listing.miles.toLocaleString()} miles on the clock</p>
            </div>
            <div className="text-right">
              <div className="text-xl font-black text-emerald-800 font-mono">{formatGBP(listing.askingPrice)}</div>
              <div className="text-[10px] font-bold text-amber-700">Bargain Used Price</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
            <StatBar label="Overall Vehicle Health" val={listing.overallHealth} />
            <StatBar label="Engine Condition" val={listing.engineHealth} />
            <StatBar label="Bodywork & Paint" val={listing.bodyWear} />
            <StatBar label="Tyre Tread Life" val={listing.tireWear} />
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2 text-[11px] text-amber-950">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Mechanic&apos;s Note:</strong> Lower engine health reduces top speed and may puff exhaust smoke until serviced. Est. full garage restoration at Tully&apos;s: <strong>{formatGBP(listing.repairCost)}</strong>.
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">
              Walk Away
            </button>
            <button
              onClick={buyUsedCar}
              className="flex-1 py-2.5 rounded-xl bg-[#22543d] hover:bg-[#19402e] text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 shadow"
            >
              <Wrench className="w-3.5 h-3.5" /> Buy Used Vehicle · {formatGBP(listing.askingPrice)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. VICTORIA PARK MARKET STALLS MODAL (All 4 Interactive Stalls)
 * ============================================================================ */
interface ParkStallModalProps {
  stallId: ParkStallDefinition['id'] | null;
  state: GameState;
  onClose: () => void;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
}

export const ParkStallModal: React.FC<ParkStallModalProps> = ({
  stallId,
  state,
  onClose,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  if (!stallId) return null;
  const stall = PARK_MARKET_STALLS.find((s) => s.id === stallId);
  if (!stall) return null;

  const buyStallItem = (item: ParkStallItem) => {
    if (!adjustMoney(-item.price, `Victoria Park · ${item.name}`)) return;
    soundEngine.playCashRegister();

    if (item.kind === 'furniture' && item.itemId) {
      updateState((prev) => {
        const storage = [...prev.furnitureStorage];
        const ex = storage.find((s) => s.itemId === item.itemId);
        if (ex) ex.qty += 1;
        else storage.push({ itemId: item.itemId!, qty: 1 });
        return { ...prev, furnitureStorage: storage };
      });
      pushToast(`🛋️ Bought ${item.name}! Added to your Home Storage.`, 'green', '🛋️');
    } else if (item.kind === 'cycle') {
      updateState((prev) => {
        const homeBldId = resolveHomeBuildingId(prev.currentHomeId);
        const homeBld = TOWN_BUILDINGS.find((b) => b.id === homeBldId);
        return {
          ...prev,
          hasBike: true,
          bikePos: { x: stall.x + 2.2, z: stall.z + 2.4 },
          happiness: Math.min(100, prev.happiness + 8),
        };
      });
      pushToast(`🚲 Bought ${item.name}! Parked right next to the stall — hop on!`, 'green', '🚲');
      onClose();
    } else if (item.kind === 'lighting' && item.outdoorLightId) {
      updateState((prev) => {
        const cur = prev.christmasLights || { ownedOutdoorItems: {}, mounted: [], lightsEnabled: true, pendingOrders: [] };
        return {
          ...prev,
          christmasLights: {
            ...cur,
            ownedOutdoorItems: {
              ...cur.ownedOutdoorItems,
              [item.outdoorLightId!]: (cur.ownedOutdoorItems[item.outdoorLightId!] || 0) + 1,
            },
          },
        };
      });
      pushToast(`✨ Bought ${item.name}! Stand outside your front window to hang it.`, 'green', '✨');
    } else if (item.kind === 'drink') {
      soundEngine.playKettleBoil();
      updateState((prev) => ({
        ...prev,
        energy: Math.min(100, prev.energy + (item.energyBoost || 18)),
        hunger: Math.min(100, prev.hunger + (item.hungerBoost || 8)),
        happiness: Math.min(100, prev.happiness + (item.happinessBoost || 14)),
        stress: Math.max(0, prev.stress - 12),
        sippingDrink: { name: item.name, color: item.drinkColor || '#b45309', endsAtMs: Date.now() + 9000 },
      }));
      pushToast(`🧋 Sipping ${item.name}! Warmth, Energy & Happiness restored.`, 'green', '🧋');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3">
      <div className="w-full max-w-[400px] max-h-[86vh] bg-[#fdfaf3] text-slate-900 rounded-3xl border-2 border-stone-300 shadow-2xl overflow-hidden flex flex-col">
        {/* Striped awning header */}
        <div
          className="px-4 py-3.5 text-white flex items-center justify-between"
          style={{
            background: `repeating-linear-gradient(90deg, ${stall.stripeColorA} 0px, ${stall.stripeColorA} 18px, ${stall.stripeColorB}22 18px, ${stall.stripeColorB}22 36px), ${stall.stripeColorA}`,
          }}
        >
          <div className="bg-black/45 px-3 py-1.5 rounded-2xl backdrop-blur-xs">
            <h3 className="text-sm font-black leading-tight">{stall.title}</h3>
            <p className="text-[10px] text-white/90">{stall.vendorName}: “{stall.greeting}”</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 flex items-center justify-center cursor-pointer shrink-0 ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto space-y-2">
          {stall.items.map((item) => (
            <div key={item.id} className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-2.5 shadow-xs">
              <div className="min-w-0">
                <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                  {item.kind === 'drink' ? <Coffee className="w-3.5 h-3.5 text-amber-700" /> : <ShoppingBag className="w-3.5 h-3.5 text-emerald-700" />}
                  {item.name}
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">{item.subtitle}</div>
              </div>
              <button
                onClick={() => buyStallItem(item)}
                className="shrink-0 px-3 py-2 rounded-xl bg-[#22543d] hover:bg-[#19402e] text-white text-xs font-black cursor-pointer text-right"
              >
                {item.originalPrice && (
                  <span className="block text-[9px] line-through text-emerald-200/80 font-semibold">£{item.originalPrice}</span>
                )}
                £{item.price.toFixed(item.price % 1 === 0 ? 0 : 2)}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. FUNCTIONAL SHOWER PRIVACY & STEAM OVERLAY
 * ============================================================================ */
export const ShowerOverlay: React.FC<{ active: boolean; onFinish: () => void }> = ({ active, onFinish }) => {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (!active) {
      setPct(0);
      return;
    }
    soundEngine.playShowerSplash();
    let cur = 0;
    const iv = window.setInterval(() => {
      cur += 10;
      setPct(cur);
      if (cur >= 100) {
        window.clearInterval(iv);
        setTimeout(onFinish, 250);
      }
    }, 240);
    return () => window.clearInterval(iv);
  }, [active, onFinish]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-50 bg-sky-950/65 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-[320px] rounded-3xl bg-white/92 border border-sky-200 shadow-2xl p-5 text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-full bg-sky-100 text-sky-600 flex items-center justify-center animate-pulse">
          <Droplets className="w-8 h-8" />
        </div>
        <div>
          <h3 className="text-base font-black text-slate-900">Taking a Hot Shower...</h3>
          <p className="text-xs text-slate-600 mt-0.5">Warm steam &amp; fresh water restoring Hygiene, Energy &amp; Mood</p>
        </div>
        <div className="h-2.5 rounded-full bg-sky-100 overflow-hidden">
          <div className="h-full bg-sky-500 transition-all duration-200" style={{ width: `${pct}%` }} />
        </div>
        <div className="text-[11px] font-black text-sky-700 flex items-center justify-center gap-1">
          {pct >= 100 ? <><Check className="w-4 h-4" /> Squeaky Clean!</> : `${pct}% · Refreshing...`}
        </div>
      </div>
    </div>
  );
};
