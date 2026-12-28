import {neighbourPrice} from '../state/almanac';
import {fare,startFare,shiftPay,nearCourierStop,rate,rank} from '../state/work';
import {depleted} from '../state/dailyLife';
import {groceryPacks,groceryOrder} from '../state/dailyLife';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Car,
  CreditCard,
  Crown,
  Heart,
  IdCard,
  Landmark,
  MapPin,
  Navigation,
  PawPrint,
  ShieldCheck,
  Smartphone,
  Star,
  Store,
  Wine,
} from 'lucide-react';
import {
  BusinessPremises,
  BusinessTrade,
  CabTier,
  CreditCardId,
  DoorstepDeliveryTier,
  GameState,
  PaymentMethod,
  PhoneModelId,
} from '../types/game';
import { BUSINESS_TRADES, DOORSTEP_CATALOG, TOWN_BUILDINGS, formatGBP } from '../data/worldData';
import {
  CAB_DRIVERS,
  CAB_TIERS,
  COUNCIL_POLLS,
  CREDIT_CARDS,
  EXTRA_FURNITURE_CATALOG,
  INSURANCE_PLANS,
  PET_QUIZ_QUESTIONS,
  PHONE_MODELS,
  PROPERTY_CATALOG,
  SCRAN_RESTAURANTS,
  TENANT_CANDIDATES,
  resolveHomeBuildingId,
} from '../data/extendedData';
import {
  DOORSTEP_DELIVERY_TIERS,
  computeRoadRoute,
  pickCabSpawnOnRoad,
  snapPointToRoad,
} from '../data/systemsData';
import { calculateLifestyleHappiness, calculateNetWorth } from '../state/useGameStore';
import { soundEngine } from '../audio/soundEngine';
import { FurniturePreview3D } from '../engine/FurniturePreview3D';
import { PaymentGatewayModal } from './PaymentGatewayModal';
import { AdvancedMortgageSection, BankFdMfSection } from './TradingAndFinanceApps';

export type { PaymentMethod };

export interface UpgradedAppProps {
  state: GameState;
  updateState: (updater: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  payCreditCardBill?: (cardId: keyof GameState['creditCards'], amount: number) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  setGpsTarget: (buildingId: string | null) => void;
  closePhone: () => void;
  onOpenApp?: (appId: string) => void;
  onTeleportTo?: (buildingId: string) => void;
  launchBusiness?: (trade: BusinessTrade, premises: BusinessPremises, customName?: string, free?: boolean) => boolean;
  onStartViewingProperty?: (propertyId: string) => void;
}

// Reusable Payment Method Selector Strip
const PaymentSelector: React.FC<{
  state: GameState;
  selected: PaymentMethod;
  onSelect: (m: PaymentMethod) => void;
  allowPayLater?: boolean;
}> = ({ state, selected, onSelect, allowPayLater = false }) => {
  const totalSavings = state.savingsPots.reduce((a, p) => a + p.balance, 0);
  const options: { id: PaymentMethod; label: string; sub: string }[] = [
    { id: 'upi', label: '⚡ UPI', sub: '2% Back' },
    { id: 'cash', label: 'Current', sub: `£${state.cash.toFixed(0)}` },
    { id: 'savings', label: 'Savings', sub: `£${totalSavings.toFixed(0)}` },
  ];

  Object.values(state.creditCards)
    .filter((c) => c.unlocked)
    .forEach((c) => {
      const def = CREDIT_CARDS.find((d) => d.id === c.id);
      if (!def) return;
      options.push({
        id: c.id,
        label: c.id === 'obsidian_infinity' ? '∞ Infinity' : def.name.split(' ')[1] || def.name,
        sub: c.limit < 0 ? '∞ Limit' : `£${Math.max(0, c.limit - c.balance).toFixed(0)} left`,
      });
    });

  if (allowPayLater) {
    options.push({ id: 'paylater', label: 'PayLater', sub: '0% 7d' });
  }

  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onSelect(opt.id);
          }}
          className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer ${
            selected === opt.id
              ? opt.id === 'obsidian_infinity'
                ? 'bg-zinc-950 text-amber-300 border-amber-400 shadow-sm'
                : 'bg-[#1f4d3a] text-white border-[#1f4d3a]'
              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
          }`}
        >
          <div className="text-[11px] font-extrabold leading-tight">{opt.label}</div>
          <div className={`text-[9px] font-semibold ${selected === opt.id ? 'opacity-90' : 'text-stone-400'}`}>
            {opt.sub}
          </div>
        </button>
      ))}
    </div>
  );
};

// ============================================================================
// 1. UPGRADED BANK APP (4 Credit Cards incl. 900 Infinity, Score, Insurance, Tax, Statement)
// ============================================================================
export const BankAppView: React.FC<UpgradedAppProps> = ({ state, updateState, adjustMoney, payCreditCardBill, pushToast, onOpenApp }) => {
  const [tab, setTab] = useState<'account' | 'cards' | 'savings' | 'invest' | 'insurance' | 'mortgage'>('account');
  const [stmtFilter, setStmtFilter] = useState<'all' | 'in' | 'out'>('all');
  const [potAmount, setPotAmount] = useState(50);
  const [newPotName, setNewPotName] = useState('');
  const [payingCardId, setPayingCardId] = useState<CreditCardId | null>(null);
  const [customPayAmt, setCustomPayAmt] = useState<number>(10);

  const totalSavings = state.savingsPots.reduce((a, p) => a + p.balance, 0);
  const filteredTx = state.transactions.filter((t) =>
    stmtFilter === 'all' ? true : stmtFilter === 'in' ? t.amount >= 0 : t.amount < 0
  );
  const openPayLater = state.payLaterTabs.filter((t) => !t.paid);
  const hasInfinity = state.activeCardId === 'obsidian_infinity' && state.creditCards.obsidian_infinity?.unlocked;

  const scoreBand =
    state.creditScore >= 900
      ? { label: 'OBSIDIAN ELITE', bg: 'bg-zinc-900 text-amber-300' }
      : state.creditScore >= 760
      ? { label: 'EXCELLENT', bg: 'bg-emerald-100 text-emerald-900' }
      : state.creditScore >= 620
      ? { label: 'GOOD', bg: 'bg-blue-100 text-blue-900' }
      : { label: 'BUILDING', bg: 'bg-amber-100 text-amber-900' };

  const applyForCard = (cardId: CreditCardId) => {
    if (!state.idWallet.aadhaar.issued && !state.sandbox.freeShopping) {
      pushToast('🪪 Aadhaar Card KYC is required before applying for credit cards. Open ID Wallet!', 'red', '🪪');
      return;
    }
    const def = CREDIT_CARDS.find((c) => c.id === cardId)!;
    if (state.creditScore < def.minScore) {
      pushToast(`Need ${def.minScore} Credit Score (you have ${state.creditScore}).`, 'red', '💳');
      return;
    }
    if (def.annualFee > 0 && !adjustMoney(-def.annualFee, `${def.name} annual fee`)) {
      return;
    }
    updateState((prev) => ({
      ...prev,
      activeCardId: cardId,
      happiness: Math.min(100, prev.happiness + Math.round(def.happinessBonus / 2)),
      creditCards: {
        ...prev.creditCards,
        [cardId]: { ...prev.creditCards[cardId], unlocked: true },
      },
    }));
    pushToast(
      cardId === 'obsidian_infinity'
        ? '👑 OBSIDIAN INFINITY UNLOCKED! Unlimited ∞ spend active across Kindlewick!'
        : `Approved for ${def.name}!`,
      'green',
      '💳'
    );
  };

  const repayCard = (cardId: CreditCardId) => {
    const acc = state.creditCards[cardId];
    if (!acc || acc.balance <= 0) return;
    const payAmt = Math.min(acc.balance, state.cash);
    if (payAmt <= 0.01) {
      pushToast('Not enough in Current Account to repay.', 'red', '💷');
      return;
    }
    if (!adjustMoney(-payAmt, `Credit Card Repayment (${cardId})`)) return;
    updateState((prev) => ({
      ...prev,
      creditScore: Math.min(999, prev.creditScore + Math.min(35, Math.ceil(payAmt / 15))),
      creditCards: {
        ...prev.creditCards,
        [cardId]: {
          ...prev.creditCards[cardId],
          balance: Math.max(0, +(prev.creditCards[cardId].balance - payAmt).toFixed(2)),
        },
      },
    }));
    pushToast(`Repaid £${payAmt.toFixed(2)} — Credit Score boosted!`, 'green', '📈');
  };

  const boostCreditScore = () => {
    if (!adjustMoney(-120, 'Kindlewick Credit Builder Bond')) return;
    updateState((prev) => ({
      ...prev,
      creditScore: Math.min(999, prev.creditScore + 55),
    }));
    pushToast('Credit Builder Bond cleared! Credit Score +55 pts.', 'green', '📈');
  };

  const depositToPot = (potId: string) => {
    if (!adjustMoney(-potAmount, 'Transfer to savings pot')) return;
    updateState((prev) => ({
      ...prev,
      creditScore: Math.min(999, prev.creditScore + 6),
      savingsPots: prev.savingsPots.map((p) =>
        p.id === potId ? { ...p, balance: +(p.balance + potAmount).toFixed(2) } : p
      ),
    }));
    pushToast(`Saved £${potAmount} (+6 Credit Score).`, 'green', '🏦');
  };

  const withdrawFromPot = (potId: string) => {
    const pot = state.savingsPots.find((p) => p.id === potId);
    if (!pot || pot.balance <= 0) return;
    const take = Math.min(pot.balance, potAmount);
    updateState((prev) => ({
      ...prev,
      cash: +(prev.cash + take).toFixed(2),
      savingsPots: prev.savingsPots.map((p) =>
        p.id === potId ? { ...p, balance: +(p.balance - take).toFixed(2) } : p
      ),
    }));
    pushToast(`Moved £${take.toFixed(2)} back to Current Account.`, 'charcoal', '💷');
  };

  return (
    <div className="p-3.5 space-y-3">
      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-1 bg-stone-200/80 p-1 rounded-2xl text-[10px] font-extrabold">
        {([
          { id: 'account', label: 'Account' },
          { id: 'cards', label: 'Cards' },
          { id: 'savings', label: 'Savings' },
          { id: 'invest', label: 'FD & MF' },
          { id: 'insurance', label: 'Tax & Ins' },
          { id: 'mortgage', label: 'Mortgage' },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`py-1.5 rounded-xl transition cursor-pointer ${
              tab === t.id ? 'bg-[#1e3a5f] text-white shadow-sm' : 'text-stone-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ACCOUNT + STATEMENT */}
      {tab === 'account' && (
        <>
          <div className="rounded-2xl bg-[#1e3a5f] text-white p-4 shadow-md">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-sky-200 font-bold">
              <span>Kindlewick Building Society</span>
              <span>Sort 40-18-22</span>
            </div>
            <div className="text-3xl font-black mt-1 font-mono">
              {hasInfinity ? '£∞' : formatGBP(state.cash)}
            </div>
            <div className="text-[11px] text-sky-100 mt-1 flex items-center justify-between">
              <span>Cash: {formatGBP(state.cash)} · Savings: {formatGBP(totalSavings)}</span>
              <span className="font-black text-amber-300">{state.creditScore}/999</span>
            </div>
          </div>

          {/* Pending PayLater Tabs */}
          {openPayLater.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3 space-y-2">
              <div className="text-xs font-extrabold text-amber-950">Open PayLater Tabs ({openPayLater.length})</div>
              {openPayLater.map((pl) => (
                <div key={pl.id} className="flex items-center justify-between text-xs bg-white p-2 rounded-xl border border-amber-200">
                  <div>
                    <div className="font-bold text-stone-900">{pl.merchant}</div>
                    <div className="text-[10px] text-stone-500">Due Day {pl.dueDay} · £{pl.amount.toFixed(2)}</div>
                  </div>
                  <button
                    onClick={() => {
                      if (!adjustMoney(-pl.amount, `PayLater repaid (${pl.merchant})`)) return;
                      updateState((prev) => ({
                        ...prev,
                        creditScore: Math.min(999, prev.creditScore + 18),
                        payLaterTabs: prev.payLaterTabs.map((x) => (x.id === pl.id ? { ...x, paid: true } : x)),
                      }));
                      pushToast('PayLater tab settled! Credit Score +18.', 'green', '✅');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#22543d] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Pay Now
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Filterable Statement */}
          <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-stone-800">Bank Statement</span>
              <div className="flex gap-1 text-[10px] font-bold">
                {(['all', 'in', 'out'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setStmtFilter(f)}
                    className={`px-2 py-0.5 rounded-lg capitalize cursor-pointer ${
                      stmtFilter === f ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
              {filteredTx.slice(0, 25).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between text-xs py-1.5 border-b border-stone-100 last:border-0">
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-stone-800 leading-tight truncate">{tx.label}</div>
                    <div className="text-[10px] text-stone-400">Day {tx.day} · {tx.time}</div>
                  </div>
                  <span className={`font-extrabold shrink-0 font-mono ${tx.amount >= 0 ? 'text-emerald-700' : 'text-stone-900'}`}>
                    {tx.amount >= 0 ? '+' : '-'}£{Math.abs(tx.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* 4 CREDIT CARDS & CREDIT SCORE */}
      {tab === 'cards' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white border border-stone-200 p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-extrabold uppercase text-stone-400">Kindlewick Credit Bureau</div>
                <div className="text-2xl font-black text-stone-900">
                  {state.creditScore} <span className="text-xs font-bold text-stone-400">/ 999</span>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${scoreBand.bg}`}>
                {scoreBand.label}
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-200 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500 transition-all"
                style={{ width: `${Math.min(100, Math.max(4, ((state.creditScore - 300) / 699) * 100))}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2.5 gap-2">
              <span className="text-[10px] text-stone-500 font-semibold">900 unlocks ∞ Obsidian Infinity</span>
              <button
                onClick={boostCreditScore}
                className="px-2.5 py-1 rounded-lg bg-[#22543d] text-white text-[10px] font-extrabold cursor-pointer shrink-0"
              >
                Credit Bond (£120 → +55)
              </button>
            </div>
          </div>

          {CREDIT_CARDS.map((def) => {
            const acc = state.creditCards[def.id];
            const unlocked = !!acc?.unlocked;
            const isPrimary = state.activeCardId === def.id;
            const eligible = state.creditScore >= def.minScore;
            const isInfinity = def.id === 'obsidian_infinity';
            const balance = acc?.balance || 0;
            const stmtBal = acc?.statementBalance ?? balance;
            const minDue = balance <= 0 ? 0 : (acc?.minimumDue ?? Math.min(balance, Math.max(10, Math.round(balance * 0.05 * 100) / 100)));
            const availCredit = isInfinity ? Infinity : Math.max(0, def.limit - balance);
            const apr = def.apr ?? 24.9;
            const isPayingThis = payingCardId === def.id;
            const clampedCustom = Math.max(Math.min(balance, minDue || 1), Math.min(balance, customPayAmt));
            const remainingAfterPay = Math.max(0, balance - clampedCustom);
            const projectedInterest = remainingAfterPay <= 0.01 ? 0 : Math.round(remainingAfterPay * (apr / 100 / 12) * 100) / 100;

            return (
              <div key={def.id} className="space-y-1.5">
                <div
                  className="rounded-2xl p-3.5 shadow-md border border-black/10 relative overflow-hidden"
                  style={{ background: def.gradient, color: def.textColor }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-80 flex items-center gap-1">
                        {isInfinity && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                        Min Score {def.minScore} · {def.cashbackPct}% Back · {apr}% APR
                      </div>
                      <div className="text-sm font-black mt-0.5 flex items-center gap-1.5">
                        {def.name}
                        {acc?.frozen && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">FROZEN</span>
                        )}
                      </div>
                      <div className="text-[10px] opacity-85">{def.tagline}</div>
                    </div>
                    <CreditCard className="w-5 h-5 opacity-80" />
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {def.perks.map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded-full bg-black/20 text-[9px] font-bold">
                        {p}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between gap-2">
                    {unlocked ? (
                      <>
                        <div className="text-[11px] font-bold">
                          {def.limit < 0
                            ? '∞ Unlimited Spend Active'
                            : `Bal £${balance.toFixed(2)} · Avail £${availCredit.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                        </div>
                        <div className="flex gap-1.5">
                          {!isInfinity && balance > 0 && (
                            <button
                              onClick={() => {
                                if (isPayingThis) {
                                  setPayingCardId(null);
                                } else {
                                  setPayingCardId(def.id);
                                  setCustomPayAmt(balance);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white text-stone-900 text-[10px] font-extrabold cursor-pointer"
                            >
                              {isPayingThis ? 'Close' : 'Pay Bill'}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              updateState((prev) => ({ ...prev, activeCardId: isPrimary ? null : def.id }));
                              pushToast(
                                isPrimary ? 'Switched default to Current Account.' : `${def.name} set as primary payment card!`,
                                'green',
                                '💳'
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-black/35 text-white text-[10px] font-extrabold cursor-pointer"
                          >
                            {isPrimary ? '✓ Active' : 'Use Card'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] font-bold opacity-90">
                          {eligible ? 'Eligible now!' : `Need ${def.minScore - state.creditScore} more pts`}
                        </span>
                        <button
                          onClick={() => applyForCard(def.id)}
                          disabled={!eligible}
                          className={`px-3 py-1 rounded-lg text-[11px] font-black ${
                            eligible ? 'bg-white text-stone-950 shadow cursor-pointer' : 'bg-black/25 opacity-55 cursor-not-allowed'
                          }`}
                        >
                          {def.annualFee > 0 ? `Unlock (£${def.annualFee})` : 'Unlock Free'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Statement Summary & Minimum-to-Full Flexible Payment Drawer */}
                {unlocked && !isInfinity && (balance > 0 || (acc?.statementHistory?.length || 0) > 0) && (
                  <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2 text-[11px]">
                    <div className="grid grid-cols-3 gap-1.5 text-center bg-stone-50 rounded-xl p-2">
                      <div>
                        <div className="text-[9px] text-stone-400 font-bold uppercase">Statement</div>
                        <div className="font-black text-stone-900">£{stmtBal.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-stone-400 font-bold uppercase">Min Due</div>
                        <div className="font-black text-amber-700">£{minDue.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-stone-400 font-bold uppercase">Due Date</div>
                        <div className="font-black text-stone-900">Day {acc?.dueDay || state.day + 28}</div>
                      </div>
                    </div>

                    {isPayingThis && balance > 0 && (
                      <div className="space-y-2 pt-1 border-t border-stone-100">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => setCustomPayAmt(minDue)}
                            className={`py-1.5 px-2 rounded-xl text-[10px] font-black border cursor-pointer ${
                              Math.abs(clampedCustom - minDue) < 0.05
                                ? 'bg-amber-100 border-amber-500 text-amber-950'
                                : 'bg-stone-50 border-stone-200 text-stone-700'
                            }`}
                          >
                            Pay Min (£{minDue.toFixed(2)})
                          </button>
                          <button
                            onClick={() => setCustomPayAmt(balance)}
                            className={`py-1.5 px-2 rounded-xl text-[10px] font-black border cursor-pointer ${
                              Math.abs(clampedCustom - balance) < 0.05
                                ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                                : 'bg-stone-50 border-stone-200 text-stone-700'
                            }`}
                          >
                            Pay Full (£{balance.toFixed(2)})
                          </button>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-bold text-stone-600">
                            <span>Custom payment amount</span>
                            <span className="font-mono font-black text-stone-900">£{clampedCustom.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={Math.min(balance, Math.max(1, minDue))}
                            max={balance}
                            step={0.5}
                            value={clampedCustom}
                            onChange={(e) => setCustomPayAmt(Number(e.target.value))}
                            className="w-full accent-[#1e3a5f] cursor-pointer"
                          />
                        </div>

                        {/* Live Revolving Interest Preview */}
                        <div
                          className={`rounded-xl px-2.5 py-2 text-[10px] font-bold ${
                            projectedInterest === 0
                              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {projectedInterest === 0
                            ? '✓ Paying in full — £0.00 interest charged next month!'
                            : `Revolving balance £${remainingAfterPay.toFixed(2)} → est. £${projectedInterest.toFixed(2)} interest next statement (${apr}% APR).`}
                        </div>

                        <button
                          onClick={() => {
                            const ok = payCreditCardBill
                              ? payCreditCardBill(def.id, clampedCustom)
                              : (repayCard(def.id), true);
                            if (ok) setPayingCardId(null);
                          }}
                          className="w-full py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#162c48] text-white text-xs font-black cursor-pointer shadow-sm"
                        >
                          Confirm Payment · £{clampedCustom.toFixed(2)}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SAVINGS POTS */}
      {tab === 'savings' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#1e3a5f] text-white p-3.5">
            <div className="text-[10px] uppercase font-bold text-sky-200">Kindlewick Savings · 0.25% Paid Every Monday</div>
            <div className="text-2xl font-black mt-0.5 font-mono">{formatGBP(totalSavings)}</div>
            <div className="flex gap-1.5 mt-2">
              {[25, 50, 200, 1000].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setPotAmount(amt)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    potAmount === amt ? 'bg-amber-400 text-stone-950' : 'bg-white/15 text-white'
                  }`}
                >
                  £{amt}
                </button>
              ))}
            </div>
          </div>

          {state.savingsPots.map((pot) => (
            <div key={pot.id} className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-stone-900">{pot.name}</div>
                <div className="text-base font-black text-emerald-800 font-mono">{formatGBP(pot.balance)}</div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => withdrawFromPot(pot.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  -£{potAmount}
                </button>
                <button
                  onClick={() => depositToPot(pot.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#22543d] text-white text-xs font-bold cursor-pointer"
                >
                  +£{potAmount}
                </button>
              </div>
            </div>
          ))}

          <div className="flex gap-1.5">
            <input
              value={newPotName}
              onChange={(e) => setNewPotName(e.target.value)}
              placeholder="New pot name (e.g. Villa Deposit)"
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold"
            />
            <button
              onClick={() => {
                if (!newPotName.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  savingsPots: [...prev.savingsPots, { id: `pot_${Date.now()}`, name: newPotName.trim(), balance: 0 }],
                }));
                setNewPotName('');
                pushToast('Created new savings pot!', 'green', '🏦');
              }}
              className="px-3 py-2 rounded-xl bg-[#1e3a5f] text-white text-xs font-extrabold cursor-pointer"
            >
              Add Pot
            </button>
          </div>
        </div>
      )}

      {/* INSURANCE & TAXES */}
      {tab === 'insurance' && (
        <div className="space-y-2.5">
          <div className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold text-stone-900">HMRC &amp; Council Tax</div>
              <div className="text-[11px] text-stone-500">
                Band {state.council.taxBand} · Owed: £{state.council.taxOwed.toFixed(2)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-black text-stone-900">{formatGBP(state.taxesPaidTotal)}</div>
              <div className="text-[10px] text-emerald-700 font-bold">Total Paid</div>
            </div>
          </div>

          <div className="text-[11px] font-extrabold uppercase text-stone-500 px-1">Insurance Policies</div>
          {INSURANCE_PLANS.map((plan) => {
            const active = state.insurance[plan.id];
            return (
              <div key={plan.id} className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-stone-900 flex items-center gap-1.5">
                    <ShieldCheck className={`w-4 h-4 ${active ? 'text-emerald-600' : 'text-stone-400'}`} />
                    {plan.name}
                  </div>
                  <div className="text-[10px] text-stone-500 mt-0.5">{plan.desc}</div>
                  <div className="text-[10px] font-bold text-emerald-800 mt-0.5">£{plan.weeklyCost}/week</div>
                </div>
                <button
                  onClick={() => {
                    updateState((prev) => ({
                      ...prev,
                      creditScore: !active ? Math.min(999, prev.creditScore + 10) : prev.creditScore,
                      insurance: { ...prev.insurance, [plan.id]: !active },
                    }));
                    pushToast(active ? `Cancelled ${plan.name}.` : `Activated ${plan.name}! (+10 Credit Score)`, 'green', '🛡️');
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                    active ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-[#22543d] text-white'
                  }`}
                >
                  {active ? 'Covered ✓' : 'Insure'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* FIXED DEPOSITS & MUTUAL FUNDS */}
      {tab === 'invest' && (
        <BankFdMfSection
          state={state}
          updateState={updateState}
          adjustMoney={adjustMoney}
          pushToast={pushToast}
          onOpenApp={onOpenApp}
        />
      )}

      {/* ADVANCED MORTGAGE & COLLATERAL LOANS */}
      {tab === 'mortgage' && (
        <AdvancedMortgageSection
          state={state}
          updateState={updateState}
          adjustMoney={adjustMoney}
          pushToast={pushToast}
          onOpenApp={onOpenApp}
        />
      )}
    </div>
  );
};

// ============================================================================
// 2. UBER / RAPIDO-STYLE KINDLEWICK CABS APP
// ============================================================================
// ============================================================================
// EMBEDDED ZOOMABLE KINDLEWICK LIVE MAP FOR KINDLEWICK CABS
// ============================================================================
const KettleCabsMiniMap: React.FC<{
  routePoints: { x: number; z: number }[];
  pickup: { x: number; z: number };
  dest?: { x: number; z: number } | null;
  cabPos?: { x: number; z: number; heading: number } | null;
  playerPos: { x: number; z: number };
  focusCenter?: { x: number; z: number };
  showPickupPin?: boolean;
  pickupPinColor?: string;
  destPinColor?: string;
}> = ({
  routePoints,
  pickup,
  dest,
  cabPos,
  playerPos,
  focusCenter,
  showPickupPin,
  pickupPinColor = '#22543d',
  destPinColor = '#dc2626',
}) => {
  const [zoom, setZoom] = useState(1.35);

  const cx = focusCenter ? focusCenter.x : cabPos ? (cabPos.x + pickup.x) / 2 : dest ? (pickup.x + dest.x) / 2 : pickup.x;
  const cz = focusCenter ? focusCenter.z : cabPos ? (cabPos.z + pickup.z) / 2 : dest ? (pickup.z + dest.z) / 2 : pickup.z;

  const spanX = 110 / zoom;
  const spanZ = 82 / zoom;
  const vx = cx - spanX / 2;
  const vz = cz - spanZ / 2;

  const polylineStr = routePoints.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  const cabDeg = cabPos ? (-cabPos.heading * 180) / Math.PI + 180 : 0;

  return (
    <div className="relative rounded-2xl overflow-hidden border border-stone-300 bg-[#ebe4d1] h-48 shadow-inner select-none">
      <svg
        viewBox={`${vx.toFixed(1)} ${vz.toFixed(1)} ${spanX.toFixed(1)} ${spanZ.toFixed(1)}`}
        className="w-full h-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Base warm town landmass */}
        <rect x="-120" y="-90" width="240" height="200" fill="#ebe4d1" />

        {/* Green Parks & Meadows */}
        <rect x="-24" y="4" width="20" height="20" rx="2.5" fill="#b7e1a1" />
        <rect x="4" y="-22" width="20" height="18" rx="2.5" fill="#b7e1a1" />
        <rect x="-24" y="32" width="20" height="18" rx="2.5" fill="#b7e1a1" />
        <rect x="4" y="32" width="20" height="22" rx="2.5" fill="#c3e6af" />
        {/* Duck Pond */}
        <ellipse cx="-14" cy="14" rx="5.5" ry="3.8" fill="#93c5fd" stroke="#60a5fa" strokeWidth="0.4" />
        {/* River south */}
        <rect x="-90" y="54" width="180" height="8" fill="#93c5fd" />

        {/* Town Building Footprints */}
        {TOWN_BUILDINGS.map((b) => (
          <rect
            key={b.id}
            x={b.x - b.w / 2}
            y={b.z - b.d / 2}
            width={b.w}
            height={b.d}
            rx="0.8"
            fill={b.category === 'home' ? '#d9c8ae' : '#ddd4c0'}
            stroke="#c7bda8"
            strokeWidth="0.35"
          />
        ))}

        {/* Grey Secondary Roads */}
        <g stroke="#9ca3af" strokeWidth="4.6" strokeLinecap="round">
          <line x1="-28" y1="-26" x2="-28" y2="48" />
          <line x1="0" y1="-26" x2="0" y2="60" />
          <line x1="28" y1="-38" x2="28" y2="50" />
          <line x1="-46" y1="-26" x2="28" y2="-26" />
          <line x1="-44" y1="28" x2="44" y2="28" />
          <line x1="0" y1="44" x2="28" y2="50" />
          <line x1="28" y1="50" x2="46" y2="48" />
        </g>

        {/* Golden High Street (matches Kindlewick map!) */}
        <line x1="-58" y1="0" x2="54" y2="0" stroke="#e5b842" strokeWidth="6.4" strokeLinecap="round" />
        <line x1="-58" y1="0" x2="54" y2="0" stroke="#fde68a" strokeWidth="4.8" strokeLinecap="round" />

        {/* Roundabout at Kindlewick St / Mill Rd */}
        <circle cx="-28" cy="28" r="4.8" fill="#9ca3af" />
        <circle cx="-28" cy="28" r="2.2" fill="#b7e1a1" />

        {/* Street & Landmark Labels */}
        <g fontSize="3.1" fontWeight="700" fill="#374151" textAnchor="middle" style={{ pointerEvents: 'none' }}>
          <text x="-4" y="1.1">High Street</text>
          <text x="-28" y="14" transform="rotate(-90 -28 14)" fill="#ffffff" fontSize="2.7">Kindlewick</text>
          <text x="-12" y="29.1" fill="#ffffff" fontSize="2.6">Mill Road</text>
          <text x="28" y="-12" transform="rotate(-90 28 -12)" fill="#ffffff" fontSize="2.6">Station Rd</text>
          <text x="-14" y="14.8" fill="#1e3a8a" fontSize="2.5">Duck pond</text>
          <text x="14" y="42" fill="#14532d" fontSize="2.8">Kettle Meadows</text>
        </g>

        {/* Blue Road-Snapped Route Line */}
        {routePoints.length >= 2 && (
          <>
            <polyline
              points={polylineStr}
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={polylineStr}
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Player / Home Blue Dot */}
        <circle cx={playerPos.x} cy={playerPos.z} r="2.4" fill="#ffffff" />
        <circle cx={playerPos.x} cy={playerPos.z} r="1.6" fill="#2563eb" />

        {/* Pickup Pin (when tracking driver or Scran restaurant) */}
        {(cabPos || showPickupPin) && (
          <g transform={`translate(${pickup.x}, ${pickup.z})`}>
            <circle r="2.5" fill="#ffffff" stroke={pickupPinColor} strokeWidth="0.95" />
            <circle r="1.05" fill={pickupPinColor} />
          </g>
        )}

        {/* Destination Pin */}
        {dest && (
          <g transform={`translate(${dest.x}, ${dest.z})`}>
            <circle cy="-2.2" r="2.7" fill={destPinColor} stroke="#ffffff" strokeWidth="0.85" />
            <circle cy="-2.2" r="0.95" fill="#ffffff" />
          </g>
        )}

        {/* Live Moving Black Cab Icon */}
        {cabPos && (
          <g transform={`translate(${cabPos.x}, ${cabPos.z}) rotate(${cabDeg})`}>
            <rect x="-1.9" y="-3.3" width="3.8" height="6.6" rx="1.1" fill="#111827" stroke="#ffffff" strokeWidth="0.6" />
            <rect x="-1.2" y="-1.6" width="2.4" height="2.4" rx="0.4" fill="#374151" />
            <rect x="-1.0" y="-3.1" width="2.0" height="0.7" rx="0.2" fill="#facc15" />
          </g>
        )}
      </svg>

      {/* Zoom +/- Buttons matching Kindlewick Cabs screenshot */}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col bg-white rounded-xl shadow-md border border-stone-200 overflow-hidden">
        <button
          onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.35).toFixed(2)))}
          className="w-8 h-8 flex items-center justify-center text-stone-800 font-black text-base hover:bg-stone-100 border-b border-stone-200 cursor-pointer"
          aria-label="Zoom in map"
        >
          +
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.35).toFixed(2)))}
          className="w-8 h-8 flex items-center justify-center text-stone-800 font-black text-base hover:bg-stone-100 cursor-pointer"
          aria-label="Zoom out map"
        >
          −
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 2. KINDLEWICK CABS (Live Road-Only Tracking, Route Preview, Driver Search & Banter)
// ============================================================================
export const KettleCabsAppView: React.FC<UpgradedAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
  setGpsTarget,
  closePhone,
}) => {
  const [subTab, setSubTab] = useState<'ride' | 'drive'>('ride');
  const [previewDestId, setPreviewDestId] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<CabTier>('go');
  const [ratingStars, setRatingStars] = useState(5);

  const resolvedHomeId = resolveHomeBuildingId(state.currentHomeId);
  const isNightRate = state.hour >= 20 || state.hour < 6;
  const nightMul = isNightRate ? 1.5 : 1.0;

  const pickupSnap = useMemo(
    () => snapPointToRoad(state.playerPos.x, state.playerPos.z),
    [state.playerPos.x, state.playerPos.z]
  );

  const destinations = useMemo(() => {
    const priorityIds = [
      resolvedHomeId,
      'red_lion',
      'post_office',
      'cafe_rosa',
      'hopkins_lettings',
      'kettleby_station',
      'kettleby_tandoori',
      'pennyfields',
      'tullys_motors',
      'hutch_hay',
      'public_garage',
      'kettleby_manor',
    ];
    const picked: typeof TOWN_BUILDINGS = [];
    priorityIds.forEach((id) => {
      const found = TOWN_BUILDINGS.find((b) => b.id === id);
      if (found && !picked.some((x) => x.id === found.id)) picked.push(found);
    });
    TOWN_BUILDINGS.filter((b) => b.category !== 'bus_stop' && !picked.some((x) => x.id === b.id))
      .slice(0, 8)
      .forEach((b) => picked.push(b));
    return picked;
  }, [resolvedHomeId]);

  const computeFare = (destB: (typeof TOWN_BUILDINGS)[number], tierId: CabTier = selectedTier) => {
    const route = computeRoadRoute(pickupSnap.x, pickupSnap.z, destB.doorX, destB.doorZ, true);
    const tierDef = CAB_TIERS.find((t) => t.id === tierId) || CAB_TIERS[0];
    const raw = Math.max(3.6, (2.6 + route.distanceM * 0.015) * tierDef.multiplier * nightMul);
    return {
      fare: +(Math.round(raw * 10) / 10).toFixed(2),
      route,
      journeyMins: Math.max(2, Math.round(route.distanceM / 42)),
    };
  };

  const previewBuilding = previewDestId ? TOWN_BUILDINGS.find((b) => b.id === previewDestId) || null : null;
  const previewQuote = useMemo(
    () => (previewBuilding ? computeFare(previewBuilding, selectedTier) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [previewBuilding?.id, selectedTier, pickupSnap.x, pickupSnap.z, isNightRate]
  );

  const hasOwnCar = state.ownedVehicles.some((v) => v.delivered && (v.category === 'car' || v.category === 'van'));

  const offer=fare(state);
  const bookKettleCab = () => {
    if(state.activeShift||state.activeScranGig||state.vehicleMode!=='foot'){pushToast('Finish your route and get out before booking a cab.','red');return}
    if (!previewBuilding || !previewQuote) return;
    if (state.scene !== 'outdoors') {
      pushToast('Step outside onto the street to book a Kettle Cab!', 'red', '🚕');
      return;
    }
    const tierDef = CAB_TIERS.find((t) => t.id === selectedTier) || CAB_TIERS[0];
    const drv = CAB_DRIVERS[Math.floor(Math.random() * CAB_DRIVERS.length)];
    const badges = ['⚽', '☕', '🎵', '🐕', '📻'];
    const badge = badges[Math.floor(Math.random() * badges.length)];
    const carModel =
      selectedTier === 'go'
        ? 'Black saloon'
        : tierDef.carModels[Math.floor(Math.random() * tierDef.carModels.length)];
    const initials = drv.name.replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'K');
    const plate = `KE${Math.floor(17 + Math.random() * 8)} ${initials}`;

    // Spawn strictly on an asphalt road node and pathfind road-only to pickup and drop-off!
    const spawn = pickCabSpawnOnRoad(pickupSnap.x, pickupSnap.z);
    const pickupPath = computeRoadRoute(spawn.x, spawn.z, pickupSnap.x, pickupSnap.z, true);
    const ridePath = computeRoadRoute(pickupSnap.x, pickupSnap.z, previewBuilding.doorX, previewBuilding.doorZ, true);
    const eta = Math.max(2, Math.min(8, Math.round(pickupPath.distanceM / 36) + 2));

    // Random realistic driver search duration (2.6s to 5.4s) matching screenshot!
    const searchDelayMs = 2600 + Math.floor(Math.random() * 2800);

    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      activeTaxi: {
        driverName: drv.name,
        driverRating: drv.rating,
        driverRides: drv.rides,
        driverSince: drv.since,
        driverCar: carModel,
        driverColor:
          selectedTier === 'black'
            ? '#09090b'
            : selectedTier === 'comfort'
            ? '#1e3a8a'
            : selectedTier === 'xl'
            ? '#374151'
            : '#111827',
        plate,
        driverBio: drv.bio,
        driverBadge: badge,
        tier: selectedTier,
        destId: previewBuilding.id,
        destName: previewBuilding.id === resolvedHomeId ? 'Home' : previewBuilding.name,
        destX: previewBuilding.doorX,
        destZ: previewBuilding.doorZ,
        pickupLabel: pickupSnap.streetName,
        pickupX: pickupSnap.x,
        pickupZ: pickupSnap.z,
        cabX: pickupPath.points[0].x,
        cabZ: pickupPath.points[0].z,
        cabHeading: 0,
        fare: previewQuote.fare,
        paymentMethod: state.activeCardId || 'cash',
        etaMins: eta,
        totalEtaMins: Math.max(eta, previewQuote.journeyMins),
        phase: 'searching',
        rideProgress: 0,
        arrived: false,
        secondTextSent: false,
        inCab: false,
        pickupRoute: pickupPath.points,
        rideRoute: ridePath.points,
        routeIdx: 1,
        searchEndsAtMs: Date.now() + searchDelayMs,
        paidOnBoard: false,
        nightRate: isNightRate,
        driverChatter: null,
        chatterStage: 0,
      },
    }));
    setPreviewDestId(null);
  };

  const cancelCab = () => {
    if (!state.activeTaxi) return;
    soundEngine.playClick();
    updateState((prev) => ({ ...prev, activeTaxi: null }));
    pushToast('Kettle Cab ride cancelled. No charge.', 'charcoal', '🚕');
  };

  const boardCab = () => {
    const curCab = state.activeTaxi;
    if (!curCab) return;
    if (!curCab.paidOnBoard) {
      const ok = payWithMethod(curCab.fare, `Kindlewick Cabs · ${curCab.destName}`, (curCab.paymentMethod as PaymentMethod) || 'cash');
      if (!ok) {
        const fallbackOk = payWithMethod(curCab.fare, `Kindlewick Cabs · ${curCab.destName}`, 'cash');
        if (!fallbackOk) {
          pushToast(`Need £${curCab.fare.toFixed(2)} to pay the driver as you get in!`, 'red', '💷');
          return;
        }
      }
    }
    const first = curCab.driverName.split(' ')[0];
    soundEngine.playCashRegister();
    updateState((prev) => {
      if (!prev.activeTaxi) return prev;
      return {
        ...prev,
        vehicleMode: 'foot',
        activeTaxi: {
          ...prev.activeTaxi,
          phase: 'in_ride',
          inCab: true,
          paidOnBoard: true,
          rideProgress: 0,
          routeIdx: 1,
          driverChatter: `Alright, ${prev.character.name}! ${prev.activeTaxi.destName}. Won't be long.`,
          chatterStage: 1,
        },
      };
    });
    pushToast(`Paid £${curCab.fare.toFixed(2)} to ${first}. Enjoy the ride!`, 'green', '🚕');
    closePhone();
  };

  const skipRide = () => {
    updateState((prev) => {
      if (!prev.activeTaxi) return prev;
      return {
        ...prev,
        playerPos: { x: prev.activeTaxi.destX, z: prev.activeTaxi.destZ, heading: 0 },
        activeTaxi: {
          ...prev.activeTaxi,
          cabX: prev.activeTaxi.destX,
          cabZ: prev.activeTaxi.destZ,
          rideProgress: 1,
          phase: 'rating',
          inCab: false,
          driverChatter: null,
          rideCompleteToRate: {
            driverName: prev.activeTaxi.driverName,
            destName: prev.activeTaxi.destName,
            fare: prev.activeTaxi.fare,
            tier: prev.activeTaxi.tier,
          },
        },
      };
    });
    pushToast('Arrived at your destination!', 'green', '📍');
  };

  const cab = state.activeTaxi;
  const cabFirst = cab ? cab.driverName.split(' ')[0] : '';

  return (
    <div className="p-3.5 space-y-3 bg-[#f7f4ec] min-h-full">
      {/* Top Ride / Drive switch (hidden on Route Preview sheet for clean header) */}
      {!previewBuilding && (!cab || cab.phase === 'searching') && (
        <div className="grid grid-cols-2 gap-1.5 bg-stone-200/80 p-1 rounded-2xl text-xs font-extrabold">
          <button
            onClick={() => setSubTab('ride')}
            className={`py-2 rounded-xl cursor-pointer transition ${subTab === 'ride' ? 'bg-zinc-900 text-white shadow-sm' : 'text-stone-600'}`}
          >
            Ride
          </button>
          <button
            onClick={() => setSubTab('drive')}
            className={`py-2 rounded-xl cursor-pointer transition ${subTab === 'drive' ? 'bg-zinc-900 text-white shadow-sm' : 'text-stone-600'}`}
          >
            Drive &amp; Earn
          </button>
        </div>
      )}

      {subTab === 'drive' && !cab ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
          <b>Dispatch · {offer.title}</b>
          <p className="text-xs">Collect {offer.title.split(' · ')[0]} at {TOWN_BUILDINGS.find(b=>b.id===offer.stops![0].building)?.name}. Stop at both gold markers to earn up to {formatGBP(shiftPay(state,offer))} including a smooth driving bonus.</p>
          <p className="text-xs">Fleet car provided. Start on foot beside a road with a driving licence and PAN.</p>
          <button className="w-full py-3 rounded-xl bg-zinc-900 text-amber-300 text-xs font-bold" onClick={()=>{
            if(startFare(state,offer)===state){pushToast(depleted(state)?'Eat or rest before work.':'Finish other trips. Stand by a road with your licence and PAN.','red');return}
            updateState(s=>startFare(s,offer));closePhone();pushToast('Fare accepted · follow the gold pickup marker.','green','🚕');
          }}>Accept fare</button>
        </div>
      ) : cab ? (
        /* === ACTIVE CAB PHASES === */
        cab.phase === 'searching' ? (
          /* SCREEN 7: FINDING YOU A DRIVER */
          <div className="space-y-3">
            {!hasOwnCar && (
              <div className="rounded-2xl bg-[#efeae0] px-3.5 py-2.5 text-[11px] text-stone-600 leading-snug">
                Fleet cars available for licensed drivers under Drive &amp; Earn.
              </div>
            )}
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-11 h-11 rounded-full border-[3.5px] border-stone-200 border-t-[#1d5e3c] animate-spin" />
              <div className="text-base font-black text-stone-900">Finding you a driver...</div>
              <div className="text-xs font-semibold text-stone-500">
                {cab.destName} · £{cab.fare.toFixed(2)}
              </div>
            </div>
            <button
              onClick={cancelCab}
              className="w-full py-3 rounded-2xl bg-white border border-stone-200 text-[#c9332b] font-extrabold text-sm shadow-sm hover:bg-red-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : cab.phase === 'rating' ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-4 text-center space-y-3 shadow-sm">
            <div className="text-base font-black text-stone-900">Arrived at {cab.destName}!</div>
            <p className="text-xs text-stone-500">
              How was your ride with <strong>{cab.driverName}</strong> ({cab.plate})?
            </p>
            <div className="flex justify-center gap-1.5 py-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} onClick={() => setRatingStars(s)} className="cursor-pointer">
                  <Star className={`w-7 h-7 ${s <= ratingStars ? 'text-amber-400 fill-amber-400' : 'text-stone-300'}`} />
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                const td = CAB_TIERS.find((t) => t.id === cab.tier) || CAB_TIERS[0];
                updateState((prev) => ({
                  ...prev,
                  happiness: Math.min(100, prev.happiness + td.happinessBonus),
                  activeTaxi: null,
                }));
                pushToast(`Rated ${cab.driverName} ${ratingStars}★!`, 'green', '⭐');
              }}
              className="w-full py-3 rounded-xl bg-[#1d5e3c] text-white text-xs font-black cursor-pointer"
            >
              Submit Rating &amp; Done
            </button>
          </div>
        ) : (
          /* SCREEN 1, 2, 4: EN ROUTE / ARRIVED / IN RIDE LIVE TRACKING */
          <div className="space-y-2.5">
            {/* Top Amber or Green Status Banner */}
            <div
              className={`rounded-2xl px-4 py-3 text-center shadow-sm ${
                cab.phase === 'arrived_pickup'
                  ? 'bg-[#1d5e3c] text-white'
                  : cab.phase === 'in_ride'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-[#e69b19] text-[#1a1f24]'
              }`}
            >
              <div className="text-base font-black leading-tight">
                {cab.phase === 'en_route_pickup' && `${cabFirst} is ${Math.max(1, Math.ceil(cab.etaMins))} min away`}
                {cab.phase === 'arrived_pickup' && `${cabFirst} is outside now!`}
                {cab.phase === 'in_ride' && `On the way to ${cab.destName} · ${Math.max(1, Math.ceil(cab.etaMins))} min`}
              </div>
              <div className={`text-xs font-semibold mt-0.5 ${cab.phase === 'en_route_pickup' ? 'text-[#3b2905]' : 'opacity-85'}`}>
                {cab.phase === 'en_route_pickup' && `Meet them on ${cab.pickupLabel}`}
                {cab.phase === 'arrived_pickup' && `${cab.driverCar} · ${cab.plate} waiting on ${cab.pickupLabel}`}
                {cab.phase === 'in_ride' && `${Math.round(cab.rideProgress * 100)}% complete · following Kindlewick roads`}
              </div>
            </div>

            {/* Live Zoomable Town Map with Moving Cab along Blue Road Route */}
            <KettleCabsMiniMap
              routePoints={
                cab.phase === 'in_ride'
                  ? cab.rideRoute || [
                      { x: cab.cabX, z: cab.cabZ },
                      { x: cab.destX, z: cab.destZ },
                    ]
                  : cab.pickupRoute || [
                      { x: cab.cabX, z: cab.cabZ },
                      { x: cab.pickupX, z: cab.pickupZ },
                    ]
              }
              pickup={{ x: cab.pickupX, z: cab.pickupZ }}
              dest={cab.phase === 'in_ride' ? { x: cab.destX, z: cab.destZ } : null}
              cabPos={{ x: cab.cabX, z: cab.cabZ, heading: cab.cabHeading }}
              playerPos={state.playerPos}
              focusCenter={{ x: cab.cabX, z: cab.cabZ }}
            />

            {/* Driver Profile Card matching Screenshot 1 & 2 */}
            <div className="rounded-2xl bg-white border border-stone-200 p-3.5 shadow-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 rounded-full bg-[#36648b] text-white font-black text-xl flex items-center justify-center shrink-0">
                    {cabFirst.charAt(0)}
                    <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white shadow text-[11px] flex items-center justify-center">
                      {cab.driverBadge || '⚽'}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-black text-stone-900">{cab.driverName}</div>
                    <div className="text-[11px] text-stone-500 leading-snug">
                      ★ {cab.driverRating.toFixed(2)} · {cab.driverRides.toLocaleString()} rides · since {cab.driverSince}
                    </div>
                    <div className="text-[11px] font-semibold text-stone-600">{cab.driverCar}</div>
                  </div>
                </div>
                <div className="px-2 py-1 rounded-md border-[1.8px] border-stone-900 bg-white font-mono text-[11px] font-black text-stone-900 shrink-0 tracking-tight">
                  {cab.plate}
                </div>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed pt-1 border-t border-stone-100">{cab.driverBio}</p>
            </div>

            {/* Action Buttons */}
            {cab.phase === 'arrived_pickup' && (
              <button
                onClick={boardCab}
                className="w-full py-3.5 rounded-2xl bg-[#1d5e3c] hover:bg-[#174b30] text-white font-black text-sm shadow-md cursor-pointer"
              >
                Get in {cabFirst}&apos;s taxi
                <div className="text-[11px] font-semibold text-emerald-100 mt-0.5">
                  £{cab.fare.toFixed(2)}, paid as you get in
                </div>
              </button>
            )}

            {cab.phase === 'in_ride' && (
              <button
                onClick={skipRide}
                className="w-full py-3 rounded-2xl bg-[#eab308] text-stone-950 font-black text-xs shadow cursor-pointer"
              >
                Skip ride &amp; arrive at {cab.destName}
              </button>
            )}

            {(cab.phase === 'en_route_pickup' || cab.phase === 'arrived_pickup') && (
              <>
                <button
                  onClick={() => {
                    setGpsTarget(null);
                    pushToast(`Head to the kerb on ${cab.pickupLabel} to meet ${cabFirst}!`, 'green', '📍');
                    closePhone();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-white border border-stone-200 text-left shadow-sm hover:bg-stone-50 cursor-pointer"
                >
                  <div className="text-xs font-black text-stone-900">Walk me to the pick-up</div>
                  <div className="text-[11px] text-stone-500">{cab.pickupLabel}</div>
                </button>

                <button
                  onClick={cancelCab}
                  className="w-full py-3 px-4 rounded-2xl bg-white border border-stone-200 text-left shadow-sm hover:bg-red-50 cursor-pointer"
                >
                  <div className="text-xs font-black text-[#c9332b]">Cancel ride</div>
                  <div className="text-[11px] text-stone-500">No charge</div>
                </button>
              </>
            )}

            {/* Trip Summary Box */}
            <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-1.5 text-xs shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Going to</span>
                <span className="font-black text-stone-900">{cab.destName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Fare</span>
                <span className="font-black text-stone-900">
                  £{cab.fare.toFixed(2)}, {cab.paidOnBoard ? 'paid' : 'as you get in'}
                </span>
              </div>
            </div>
          </div>
        )
      ) : previewBuilding && previewQuote ? (
        /* === SCREEN 8: ROUTE PREVIEW SHEET === */
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPreviewDestId(null)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-extrabold text-stone-700 cursor-pointer"
            >
              ‹ Back
            </button>
            <div className="text-sm font-black text-stone-900 truncate">
              {previewBuilding.id === resolvedHomeId ? 'Home' : previewBuilding.name}
            </div>
          </div>

          <KettleCabsMiniMap
            routePoints={previewQuote.route.points}
            pickup={{ x: pickupSnap.x, z: pickupSnap.z }}
            dest={{ x: previewBuilding.doorX, z: previewBuilding.doorZ }}
            playerPos={state.playerPos}
          />

          {/* Sleek Cab Class Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {CAB_TIERS.map((t) => {
              const active = selectedTier === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTier(t.id)}
                  className={`py-1.5 px-1 rounded-xl border text-center transition cursor-pointer ${
                    active ? 'bg-zinc-900 text-amber-300 border-zinc-900' : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  <div className="text-[10px] font-black truncate">{t.name.replace('Kettle ', '')}</div>
                  <div className={`text-[9px] font-bold ${active ? 'text-white/80' : 'text-stone-400'}`}>
                    {t.seats} seats
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary Dark-Green Book CTA matching Screenshot 8 */}
          <button
            onClick={bookKettleCab}
            className="w-full py-3.5 rounded-2xl bg-[#1d5e3c] hover:bg-[#174b30] text-white shadow-md cursor-pointer transition active:scale-[0.99]"
          >
            <div className="text-sm font-black">Book Kindlewick Cabs</div>
            <div className="text-[11px] font-semibold text-emerald-100 mt-0.5">
              £{previewQuote.fare.toFixed(2)}, paid as you get in
            </div>
          </button>

          {/* Summary Card */}
          <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2 text-xs shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Pick-up</span>
              <span className="font-bold text-stone-900 text-right">{pickupSnap.streetName}, by you</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Drop-off</span>
              <span className="font-bold text-stone-900 text-right">
                {previewBuilding.id === resolvedHomeId ? `Home (${state.currentHomeAddress})` : previewBuilding.name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Price</span>
              <span className="font-black text-stone-900">£{previewQuote.fare.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Journey</span>
              <span className="font-bold text-stone-900">about {previewQuote.journeyMins} min</span>
            </div>
          </div>

          {/* Night Rate Yellow Banner */}
          {isNightRate && (
            <div className="rounded-xl bg-[#fef3c7] border border-[#f59e0b]/40 px-3.5 py-2.5 text-center text-xs font-extrabold text-[#92400e]">
              Night rate: half as much again
            </div>
          )}
        </div>
      ) : (
        /* === HOME SCREEN: WHERE TO LIST === */
        <>
          {!hasOwnCar && (
            <div className="rounded-2xl bg-[#efeae0] px-3.5 py-2.5 text-[11px] text-stone-600 leading-snug">
              Fleet cars available for licensed drivers under Drive &amp; Earn.
            </div>
          )}

          <div className="rounded-2xl bg-zinc-900 text-white p-3.5 flex items-center justify-between shadow-sm">
            <div>
              <div className="text-sm font-black text-amber-400">Where to, {state.character.name}?</div>
              <div className="text-[11px] text-zinc-300 mt-0.5">Kindlewick&apos;s own. Booked in a tap.</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-[10px] font-bold">★ {state.taxiRating.toFixed(1)}</span>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-stone-700 px-0.5">
            <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-amber-300 text-[10px] font-black uppercase">
              PICK-UP
            </span>
            <span className="truncate">{pickupSnap.streetName}, by you</span>
          </div>

          {isNightRate && (
            <div className="rounded-xl bg-[#fef3c7] border border-[#f59e0b]/35 px-3 py-1.5 text-[11px] font-extrabold text-[#92400e] flex items-center justify-between">
              <span>🌙 Night rate active (20:00–06:00)</span>
              <span>+50%</span>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 px-1">Where to?</div>
            {destinations.map((b) => {
              const q = computeFare(b, selectedTier);
              const isHome = b.id === resolvedHomeId;
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewDestId(b.id);
                  }}
                  className="w-full p-3 rounded-2xl bg-white border border-stone-200 hover:border-zinc-900 flex items-center justify-between text-left shadow-xs transition cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-black text-stone-900 truncate">{isHome ? 'Home' : b.name}</div>
                    <div className="text-[11px] text-stone-500 truncate">
                      {isHome ? state.currentHomeAddress : b.address}
                    </div>
                  </div>
                  <div className="text-xs font-black text-stone-900 shrink-0">£{q.fare.toFixed(2)}</div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// 3. UBER EATS-STYLE SCRAN (Order + Ride for Us Moped Courier + 18+ ID + PayLater)
// ============================================================================
const SCRAN_RIDER_GIGS = [
  {
    id: 'gig_tandoori',
    restaurantName: 'Kindlewick Tandoori',
    restaurantBuildingId: 'kettleby_tandoori',
    customerName: 'Samira Patel',
    dropAddress: '18 Church Lane',
    dropBuildingId: 'tolet_church_18',
    orderSummary: 'Chicken Tikka Masala, Garlic Naan & Samosas',
    pay: 7.5,
    tip: 2.2,
    mins: 14,
  },
  {
    id: 'gig_plaice',
    restaurantName: 'The Golden Plaice',
    restaurantBuildingId: 'golden_plaice',
    customerName: 'Arthur Green',
    dropAddress: '4 Hawthorn Court, Kettle Meadows',
    dropBuildingId: 'kettle_meadows_flats',
    orderSummary: 'Large Cod & Chips + Mushy Peas',
    pay: 6.8,
    tip: 1.8,
    mins: 12,
  },
  {
    id: 'gig_rosa',
    restaurantName: 'Café Rosa',
    restaurantBuildingId: 'cafe_rosa',
    customerName: 'Maya Chen',
    dropAddress: 'Kindlewick Railway Station',
    dropBuildingId: 'kettleby_station',
    orderSummary: '2x Flat White, Bacon Bap & Cinnamon Roll',
    pay: 6.2,
    tip: 2.5,
    mins: 10,
  },
  {
    id: 'gig_lion',
    restaurantName: 'The Red Lion',
    restaurantBuildingId: 'red_lion',
    customerName: 'Owen Gallagher',
    dropAddress: '12 Cedar Villa, Kettle Meadows',
    dropBuildingId: 'kettleby_villas',
    orderSummary: 'Sunday Roast Box & Sticky Toffee Pudding',
    pay: 9.2,
    tip: 3.1,
    mins: 16,
  },
];

export const ScranAppView: React.FC<UpgradedAppProps> = ({
  state,
  updateState,
  adjustMoney,
  payWithMethod,
  pushToast,
  setGpsTarget,
  closePhone,
}) => {
  const [modeTab, setModeTab] = useState<'order' | 'ride'>(state.activeScranGig ? 'ride' : 'order');
  const [cat, setCat] = useState<string>('All');
  const [openRestId, setOpenRestId] = useState<string | null>(null);
  const [basket, setBasket] = useState<
    { itemId: string; name: string; price: number; isAlcohol?: boolean; hunger: number; energy: number; happiness: number; restName: string }[]
  >([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(state.activeCardId || 'cash');
  const [showIdModal, setShowIdModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  const activeGigId = state.activeScranGig?.id || null;
  useEffect(() => {
    if (activeGigId) {
      setModeTab('ride');
      setOtpInput('');
      setOtpError('');
    }
  }, [activeGigId]);

  const hasMoped = state.ownedVehicles.some((v) => v.delivered && v.category === 'moped');
  const categories = ['All', 'Indian', 'Chinese', 'Pizza', 'Chippy', 'Wine & Spirits', 'Café', 'Bakery', 'Shop'];
  const restaurants = SCRAN_RESTAURANTS.filter((r) => cat === 'All' || r.category === cat);
  const activeRest = SCRAN_RESTAURANTS.find((r) => r.id === openRestId) || null;
  const hasAlcohol = basket.some((b) => b.isAlcohol);
  const deliveryFee = activeRest?.deliveryFee ?? 1.99;
  const subtotal = basket.reduce((acc, b) => acc + b.price, 0);
  const total = +(subtotal + (basket.length > 0 ? deliveryFee : 0)).toFixed(2);

  const [showScranGateway, setShowScranGateway] = useState(false);

  const finalizeOrder = () => {
    if (basket.length === 0) return;
    if (!state.hasKeys || state.activeScranOrder) {
      pushToast(!state.hasKeys?'Collect your keys from Hopkins before ordering home delivery.':'Your rider is still on the way. Wait for this order first.','red');
      return;
    }
    if (hasAlcohol && !state.idWallet.aadhaar.issued && !state.idCardVerified18) {
      setShowIdModal(true);
      return;
    }
    setShowScranGateway(true);
  };

  const confirmScranDispatch = (paidMethod: PaymentMethod, finalPaid: number) => {
    if (basket.length === 0) return;
    const restLabel = basket[0].restName;
    const totalHunger = basket.reduce((s, x) => s + x.hunger, 0);
    const totalEnergy = basket.reduce((s, x) => s + x.energy, 0);
    const totalHappy = basket.reduce((s, x) => s + x.happiness, 0);
    const riders = ['Callum', 'Zara', 'Danny', 'Priya'];

    updateState((prev) => ({
      ...prev,
      activeScranOrder: {
        id: `scr_${Date.now()}`,
        restaurantName: restLabel,
        items: basket.map((b) => ({ name: b.name, qty: 1, price: b.price, isAlcohol: b.isAlcohol,energy:b.energy,hunger:b.hunger,happiness:b.happiness })),
        total: finalPaid,
        paymentMethod: paidMethod,
        status: 'preparing',
        etaMins: 15,
        riderName: riders[Math.floor(Math.random() * riders.length)],
        hasAlcohol,
        idVerified: prev.idWallet.aadhaar.issued || prev.idCardVerified18,
        energyRestore: totalEnergy,
        hungerRestore: totalHunger,
        happinessBoost: totalHappy,
      },
    }));
    setBasket([]);
    setOpenRestId(null);
    pushToast(`Scran order confirmed from ${restLabel}! Rider en route.`, 'green', '🛵');
  };

  const acceptRiderGig = (g: typeof SCRAN_RIDER_GIGS[number]) => {
    if(state.activeShift||state.activeTaxi||depleted(state)){pushToast('Finish your trip, eat and rest before taking a delivery.','red');return}
    if (!hasMoped) {
      pushToast("Buy the Pipit Sprint 125 moped at Tully's Motors to ride for Scran!", 'red', '🛵');
      return;
    }
    if (!state.idWallet.pan.issued) {
      pushToast('🪪 Issue your PAN Card in ID Wallet to earn courier payouts.', 'red', '🪪');
      return;
    }
    const restB = TOWN_BUILDINGS.find((b) => b.id === g.restaurantBuildingId);
    const dropB = TOWN_BUILDINGS.find((b) => b.id === g.dropBuildingId);
    const otpCode = String(Math.floor(1000 + Math.random() * 9000));
    const coatPalette = ['#2563eb', '#dc2626', '#0d9488', '#7c3aed', '#d97706', '#16a34a'];
    const hairPalette = ['#1f1a17', '#5c3a21', '#d99b38', '#8b3a2b', '#475569'];
    const skinPalette = ['#f2c9a0', '#e0a97c', '#c68652', '#8d5524'];
    const notes = [
      'Waiting outside by the front door — ask me for my 4-digit OTP!',
      'Standing near the kerb in my jacket. Please handle drinks carefully!',
      'Doorbell is a bit sticky, just tap Message when you pull up for the OTP.',
      'Look for me right outside the entrance — cheers for the quick drop!',
    ];
    const complicationsPool = [
      {
        id: 'chutney',
        type: 'extra_sauce' as const,
        title: 'Customer requests extra mint chutney & chilli dip',
        description: 'Kitchen can pack it in 15 seconds — customer promised an extra tip.',
        bonus: 2.5,
        choiceALabel: 'Pack Extra Dips (+£2.50)',
        choiceBLabel: 'Standard Drop',
      },
      {
        id: 'rain_surge',
        type: 'rain_surge' as const,
        title: 'Priority Hot-Bag Rush Request',
        description: 'Customer has guests arriving — keep food integrity above 85% for a bonus!',
        bonus: 3.2,
        choiceALabel: 'Accept Priority (+£3.20)',
        choiceBLabel: 'Standard Drop',
      },
      {
        id: 'fragile_drinks',
        type: 'fragile_drinks' as const,
        title: 'Tall Iced Drinks Included',
        description: 'Double-strap the top box to avoid spilling over speed bumps.',
        bonus: 2.0,
        choiceALabel: 'Double-Strap (+£2.00)',
        choiceBLabel: 'Standard Drop',
      },
      {
        id: 'gate_call',
        type: 'address_note' as const,
        title: 'Verify Order Contents at Counter',
        description: 'Customer has a nut allergy — double-check the ticket with the chef.',
        bonus: 2.75,
        choiceALabel: 'Verify Ticket (+£2.75)',
        choiceBLabel: 'Standard Drop',
      },
    ];
    const hasComp = Math.random() < 0.75;
    const pickedComp = hasComp ? complicationsPool[Math.floor(Math.random() * complicationsPool.length)] : null;
    const isCod = Math.random() < 0.35;

    updateState((prev) => ({
      ...prev,
      gpsTargetId: g.restaurantBuildingId,
      activeScranGig: {
        id: `${g.id}_${Date.now()}`,
        restaurantId: g.restaurantBuildingId,
        restaurantName: g.restaurantName,
        pickupX: restB ? restB.doorX : 0,
        pickupZ: restB ? restB.doorZ : 0,
        customerName: g.customerName,
        customerAddress: g.dropAddress,
        dropBuildingId: g.dropBuildingId,
        dropX: dropB ? dropB.doorX : 0,
        dropZ: dropB ? dropB.doorZ : 0,
        orderSummary: g.orderSummary,
        basePay: +(g.pay * rate(state,'scran_rider')).toFixed(2),
        tipMax: g.tip,
        phase: 'pickup',
        remainingMins: g.mins,
        otpCode,
        otpRevealed: false,
        customerNote: notes[Math.floor(Math.random() * notes.length)],
        customerCoatColor: coatPalette[Math.floor(Math.random() * coatPalette.length)],
        customerHairColor: hairPalette[Math.floor(Math.random() * hairPalette.length)],
        customerSkinColor: skinPalette[Math.floor(Math.random() * skinPalette.length)],
        foodIntegrity: 100,
        paymentType: isCod ? 'cod' : 'prepaid',
        codAmount: isCod ? +(g.pay + g.tip + 8.5).toFixed(2) : undefined,
        complication: pickedComp
          ? { ...pickedComp, resolved: false, accepted: false }
          : null,
      },
    }));
    setOtpInput('');
    setOtpError('');
    pushToast(`🛵 Accepted Scran gig! Head to ${g.restaurantName} for pickup.`, 'green', '🛵');
  };

  const confirmPickupOrder = () => {
    const gig = state.activeScranGig;
    if (!gig || gig.phase !== 'pickup') return;
    if (!nearCourierStop(state)){pushToast('Collect your order outside '+gig.restaurantName+'.','charcoal');return}
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      gpsTargetId: gig.dropBuildingId || null,
      activeScranGig: prev.activeScranGig ? { ...prev.activeScranGig, phase: 'deliver' } : null,
    }));
    pushToast(`📦 Hot bag packed! Ride to ${gig.customerName} at ${gig.customerAddress}.`, 'green', '🛵');
  };

  const resolveComplication = (accept: boolean) => {
    const gig = state.activeScranGig;
    if (!gig?.complication || gig.complication.resolved) return;
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      activeScranGig: prev.activeScranGig && prev.activeScranGig.complication
        ? {
            ...prev.activeScranGig,
            complication: { ...prev.activeScranGig.complication, resolved: true, accepted: accept },
          }
        : prev.activeScranGig,
    }));
    if (accept) {
      pushToast(`👍 Handled customer request! +£${gig.complication.bonus.toFixed(2)} bonus locked in.`, 'green', '⭐');
    } else {
      pushToast('Kept standard delivery pace — straight to the customer!', 'charcoal', '🛵');
    }
  };

  const revealCustomerOtp = () => {
    const gig = state.activeScranGig;
    if (!gig) return;
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      activeScranGig: prev.activeScranGig ? { ...prev.activeScranGig, otpRevealed: true } : null,
    }));
    pushToast(`💬 ${gig.customerName}: "Hiya! My Scran handover OTP is ${gig.otpCode}"`, 'green', '📱');
  };

  const verifyOtpAndComplete = () => {
    const gig = state.activeScranGig;
    if (!gig || gig.phase !== 'deliver') return;
    if(!nearCourierStop(state)){setOtpError('Move to the customer’s address before handing over the order.');return}
    const expected = gig.otpCode || '1234';
    if (otpInput.trim() !== expected) {
      setOtpError(`Incorrect OTP — tap "Call / Message ${gig.customerName}" or meet them outside to get the 4-digit code.`);
      return;
    }
    setOtpError('');
    const integrity = gig.foodIntegrity ?? 100;
    const integrityFactor = integrity >= 85 ? 1 : integrity >= 60 ? 0.65 : 0.25;
    const timeFactor = gig.remainingMins > 1 ? 1 : 0.5;
    const tip = +(gig.tipMax * integrityFactor * timeFactor).toFixed(2);
    const compBonus = gig.complication?.resolved && gig.complication.accepted ? gig.complication.bonus : 0;
    const earned = +(gig.basePay + tip + compBonus).toFixed(2);

    soundEngine.playCashRegister();
    adjustMoney(earned, `Scran Courier Drop (${gig.restaurantName})`);
    updateState((prev) => ({
      ...prev,
      activeScranGig: null,
      gpsTargetId: null,
      scranRiderCompleted: (prev.scranRiderCompleted || 0) + 1,
      jobs: {...prev.jobs,scran_rider:{
        ...prev.jobs.scran_rider,id:'scran_rider',hired:true,
        shiftsDone:(prev.jobs.scran_rider?.shiftsDone??0)+1,
        workedTodayCount:(prev.jobs.scran_rider?.workedTodayCount??0)+1,
        rankIndex:rank((prev.jobs.scran_rider?.shiftsDone??0)+1),
        totalEarned:+((prev.jobs.scran_rider?.totalEarned??0)+earned).toFixed(2),
      }},
      scranRiderRating: Math.min(5, +((prev.scranRiderRating || 4.8) + (integrity >= 85 ? 0.04 : -0.02)).toFixed(2)),
      energy: prev.sandbox.infiniteEnergy ? 100 : Math.max(0, prev.energy - 6),
      happiness: Math.min(100, prev.happiness + 5),
      skills: { ...prev.skills, driving: Math.min(100, prev.skills.driving + 3) },
    }));
    setOtpInput('');
    pushToast(
      `✅ OTP Verified! Delivered to ${gig.customerName}. Earned £${earned.toFixed(2)} (tip £${tip.toFixed(2)}${compBonus > 0 ? ` + £${compBonus.toFixed(2)} bonus` : ''})!`,
      'green',
      '💷'
    );
  };

  const cancelRiderGig = () => {
    if (!state.activeScranGig) return;
    soundEngine.playClick();
    updateState((prev) => ({
      ...prev,
      activeScranGig: null,
      gpsTargetId: null,
      scranRiderRating: Math.max(3.5, +((prev.scranRiderRating || 4.8) - 0.06).toFixed(2)),
    }));
    pushToast('Cancelled Scran courier drop (-0.06 courier rating).', 'red', '⚠️');
  };

  const activeGig = state.activeScranGig;
  const gigRoutePoints = useMemo(() => {
    if (!activeGig) return [];
    const targetX = activeGig.phase === 'pickup' ? activeGig.pickupX : activeGig.dropX;
    const targetZ = activeGig.phase === 'pickup' ? activeGig.pickupZ : activeGig.dropZ;
    const snappedFrom = snapPointToRoad(state.playerPos.x, state.playerPos.z);
    const snappedTo = snapPointToRoad(targetX, targetZ);
    const computed = computeRoadRoute(snappedFrom.x, snappedFrom.z, snappedTo.x, snappedTo.z, true);
    return [
      { x: state.playerPos.x, z: state.playerPos.z },
      ...computed.points,
      { x: targetX, z: targetZ },
    ];
  }, [activeGig, state.playerPos.x, state.playerPos.z]);

  const distToGigTarget = activeGig
    ? Math.round(
        Math.hypot(
          (activeGig.phase === 'pickup' ? activeGig.pickupX : activeGig.dropX) - state.playerPos.x,
          (activeGig.phase === 'pickup' ? activeGig.pickupZ : activeGig.dropZ) - state.playerPos.z
        )
      )
    : 0;

  return (
    <div className="p-3.5 space-y-3">
      {/* Top Order / Ride for us Switch (Matched to Kindlewick UI) */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#ebe6dc] p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => setModeTab('order')}
          className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            modeTab === 'order' ? 'bg-[#e0462e] text-white shadow-sm' : 'text-stone-600'
          }`}
        >
          Order
        </button>
        <button
          type="button"
          onClick={() => setModeTab('ride')}
          className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1 ${
            modeTab === 'ride' ? 'bg-[#e0462e] text-white shadow-sm' : 'text-stone-600'
          }`}
        >
          {!hasMoped && <span>🔒</span>}
          <span>Ride for us</span>
          {activeGig && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-300 text-[#18181b] text-[9px] font-black">LIVE</span>}
        </button>
      </div>

      {/* Moped requirement hint banner */}
      {!hasMoped && (
        <div className="rounded-2xl bg-[#efeae0] border border-[#ddd5c5] p-3 text-[11px] text-stone-700 leading-relaxed flex items-start justify-between gap-2">
          <div>
            <span className="font-bold">🔒 You need a moped with a top box to ride for us.</span> Tully&apos;s Motors sell the{' '}
            <strong>Pipit Sprint 125</strong>, out on the new road west.
          </div>
          {modeTab === 'ride' && (
            <button
              type="button"
              onClick={() => {
                setGpsTarget('tullys_motors');
                closePhone();
              }}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#22543d] text-white text-[10px] font-black cursor-pointer"
            >
              Directions
            </button>
          )}
        </div>
      )}

      {modeTab === 'ride' ? (
        <div className="space-y-3">
          {/* Courier Partner Stats Banner */}
          <div className="rounded-2xl bg-[#1e242b] text-white px-3.5 py-2.5 flex items-center justify-between text-[11px]">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-orange-300 font-black">Scran Courier Partner</div>
              <div className="font-bold">
                {(state.scranRiderCompleted || 0)} drops · ★ {(state.scranRiderRating || 4.8).toFixed(2)} rating
              </div>
            </div>
            <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${hasMoped ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-300'}`}>
              {hasMoped ? 'ONLINE' : 'NO MOPED'}
            </span>
          </div>

          {/* Active Rider Delivery Tracker with Live Map, NPC Customer & OTP */}
          {activeGig ? (
            <div className="space-y-2.5">
              {/* Real-Life Interactive Road-Snapped Courier Map */}
              <div className="relative">
                <KettleCabsMiniMap
                  routePoints={gigRoutePoints}
                  pickup={{ x: activeGig.pickupX, z: activeGig.pickupZ }}
                  dest={{ x: activeGig.dropX, z: activeGig.dropZ }}
                  playerPos={state.playerPos}
                  showPickupPin
                  pickupPinColor="#ea580c"
                  destPinColor="#16a34a"
                  focusCenter={{
                    x: (state.playerPos.x + (activeGig.phase === 'pickup' ? activeGig.pickupX : activeGig.dropX)) / 2,
                    z: (state.playerPos.z + (activeGig.phase === 'pickup' ? activeGig.pickupZ : activeGig.dropZ)) / 2,
                  }}
                />
                <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                  <span className="px-2.5 py-1 rounded-full bg-[#18181b]/90 text-white text-[10px] font-black shadow">
                    {activeGig.phase === 'pickup' ? '🟠 PICKUP' : '🟢 DROP-OFF'} · {distToGigTarget}m away
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#e0462e] text-white text-[10px] font-black shadow">
                    {Math.max(1, Math.ceil(activeGig.remainingMins))}m left
                  </span>
                </div>
              </div>

              {/* Order Status + Food Integrity + Payment Mode */}
              <div className="rounded-2xl bg-[#18181b] text-white p-3.5 space-y-2.5 border border-[#e0462e]/60 shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-orange-300 uppercase tracking-wide">
                      {activeGig.phase === 'pickup'
                        ? `Step 1 · Collect from ${activeGig.restaurantName}`
                        : `Step 2 · Hand over to ${activeGig.customerName}`}
                    </div>
                    <div className="text-[11px] text-zinc-200 font-semibold mt-0.5">{activeGig.orderSummary}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      📍 {activeGig.phase === 'pickup' ? activeGig.restaurantName : activeGig.customerAddress}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-1 rounded-lg text-[10px] font-black ${
                      activeGig.paymentType === 'cod' ? 'bg-amber-400 text-[#18181b]' : 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {activeGig.paymentType === 'cod' ? `COD £${(activeGig.codAmount || 18).toFixed(2)}` : 'PREPAID'}
                  </span>
                </div>

                {/* Food Integrity Meter */}
                <div className="bg-zinc-900 rounded-xl p-2 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-zinc-300">Hot Bag Integrity (don&apos;t crash!)</span>
                    <span
                      className={
                        (activeGig.foodIntegrity ?? 100) >= 80
                          ? 'text-emerald-400'
                          : (activeGig.foodIntegrity ?? 100) >= 55
                            ? 'text-amber-300'
                            : 'text-red-400'
                      }
                    >
                      {activeGig.foodIntegrity ?? 100}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-700 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        (activeGig.foodIntegrity ?? 100) >= 80
                          ? 'bg-emerald-400'
                          : (activeGig.foodIntegrity ?? 100) >= 55
                            ? 'bg-amber-400'
                            : 'bg-red-500'
                      }`}
                      style={{ width: `${activeGig.foodIntegrity ?? 100}%` }}
                    />
                  </div>
                </div>

                {/* Customer Note */}
                {activeGig.customerNote && (
                  <div className="rounded-xl bg-zinc-800/80 border border-zinc-700 px-2.5 py-2 text-[11px] text-zinc-200">
                    <span className="font-black text-amber-300">{activeGig.customerName}:</span> &ldquo;{activeGig.customerNote}&rdquo;
                  </div>
                )}

                {/* Mid-Delivery Complication Choice Card */}
                {activeGig.complication && !activeGig.complication.resolved && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 p-2.5 space-y-2">
                    <div className="text-[11px] font-black text-amber-300">
                      ⚡ Live Situation: {activeGig.complication.title}
                    </div>
                    <p className="text-[10px] text-zinc-200 leading-snug">{activeGig.complication.description}</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => resolveComplication(true)}
                        className="py-1.5 rounded-lg bg-amber-400 text-[#18181b] text-[10px] font-black cursor-pointer"
                      >
                        {activeGig.complication.choiceALabel || `Do It (+£${activeGig.complication.bonus.toFixed(2)})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveComplication(false)}
                        className="py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-[10px] font-bold cursor-pointer"
                      >
                        {activeGig.complication.choiceBLabel || 'Standard Drop'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Phase 1: Pickup Controls */}
                {activeGig.phase === 'pickup' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={confirmPickupOrder}
                      className="flex-1 py-2.5 rounded-xl bg-[#e0462e] hover:bg-[#c5301f] text-white text-xs font-black cursor-pointer"
                    >
                      {nearCourierStop(state) ? 'Collect hot bag' : `Go to pickup · ${distToGigTarget} m`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGpsTarget(activeGig.restaurantId);
                        closePhone();
                      }}
                      className="px-3 py-2.5 rounded-xl bg-zinc-800 text-white text-xs font-bold cursor-pointer"
                    >
                      GPS
                    </button>
                  </div>
                ) : (
                  /* Phase 2: Meet Real Waiting NPC Customer + 4-Digit OTP Verification */
                  <div className="space-y-2 pt-1 border-t border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={revealCustomerOtp}
                        className="flex-1 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer"
                      >
                        📞 Call / Text {activeGig.customerName} for OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGpsTarget(activeGig.dropBuildingId || 'home_13');
                          closePhone();
                        }}
                        className="px-3 py-2 rounded-xl bg-zinc-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        GPS
                      </button>
                    </div>

                    {(activeGig.otpRevealed || distToGigTarget <= 9) && (
                      <div className="rounded-xl bg-emerald-950/80 border border-emerald-400/50 px-3 py-2 flex items-center justify-between">
                        <div className="text-[10px] text-emerald-200 font-bold">
                          💬 {activeGig.customerName} (outside door): &ldquo;My OTP is&rdquo;
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpInput(activeGig.otpCode || '');
                            setOtpError('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-mono font-black text-sm tracking-widest cursor-pointer"
                          title="Tap to autofill OTP"
                        >
                          {activeGig.otpCode}
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-extrabold uppercase text-zinc-400">
                        4-Digit Customer Delivery OTP
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={otpInput}
                          onChange={(e) => {
                            setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                            setOtpError('');
                          }}
                          placeholder="e.g. 4821"
                          className="w-28 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-600 text-white font-mono text-sm font-black tracking-widest text-center focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          type="button"
                          onClick={verifyOtpAndComplete}
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                        >
                          {activeGig.paymentType === 'cod'
                            ? `Verify OTP & Collect £${(activeGig.codAmount || 18).toFixed(2)}`
                            : 'Verify OTP & Complete ✓'}
                        </button>
                      </div>
                      {otpError && <p className="text-[10px] text-red-400 font-bold">{otpError}</p>}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-[10px] text-zinc-400 border-t border-zinc-800">
                  <span>
                    Est. Earnings: <strong className="text-amber-300">£{(activeGig.basePay + activeGig.tipMax + (activeGig.complication?.accepted ? activeGig.complication.bonus : 0)).toFixed(2)}</strong>
                  </span>
                  <button type="button" onClick={cancelRiderGig} className="text-red-400 font-bold hover:underline cursor-pointer">
                    Cancel drop
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                  Live Takeaway Drops Nearby
                </span>
                <span className="text-[10px] font-bold text-emerald-700">
                  {hasMoped ? 'Pipit 125 Online ✓' : 'Moped Locked'}
                </span>
              </div>
              {SCRAN_RIDER_GIGS.map((g) => (
                <div key={g.id} className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-stone-900">{g.restaurantName} → {g.dropAddress}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">{g.orderSummary}</div>
                      <div className="text-[10px] text-stone-600 font-semibold mt-0.5">
                        Customer: {g.customerName} · {g.mins} min · OTP Verified Drop
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black text-emerald-700">£{(g.pay * rate(state,'scran_rider') + g.tip).toFixed(2)}</div>
                      <div className="text-[9px] text-stone-400 font-bold">incl. £{g.tip.toFixed(2)} tip</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!hasMoped}
                    onClick={() => acceptRiderGig(g)}
                    className={`w-full py-2 rounded-xl text-xs font-black transition ${
                      hasMoped
                        ? 'bg-[#e0462e] hover:bg-[#c5301f] text-white cursor-pointer'
                        : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                    }`}
                  >
                    {hasMoped ? 'Accept Delivery Gig (Live Map + OTP)' : 'Unlock with Pipit Sprint 125 Moped'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Branded Scran Banner */}
          <div className="rounded-2xl bg-[#e0462e] text-white p-3 flex items-center gap-3 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center text-xl shrink-0">🍟</div>
            <div className="min-w-0">
              <div className="text-sm font-black text-amber-300 leading-tight">scran</div>
              <div className="text-[11px] text-white/90 truncate">To {state.currentHomeAddress}</div>
            </div>
          </div>

          <section className="rounded-2xl border border-emerald-900/15 p-3 bg-emerald-50 text-emerald-950 text-xs">
            <b>Doorstep delivery · stored in your fridge</b>
            <p className="mt-1">Open Fridge &amp; hob at home to eat each serving. Nutrition is applied when you eat.</p>
            {!state.hasKeys && <p>Collect your keys at Hopkins first.</p>}
            <details className="mt-2"><summary className="font-bold cursor-pointer">Pennyfields groceries · delivery included</summary>
              {groceryPacks.map((pack,i)=><button key={pack.name} disabled={!!state.activeScranOrder||!state.hasKeys} className="disabled:opacity-50 text-left bg-white mt-2 p-2 rounded-xl w-full" onClick={()=>{
                if(!adjustMoney(-neighbourPrice(state,pack.price),pack.name+' · grocery delivery'))return;
                const order={...groceryOrder(i),total:neighbourPrice(state,pack.price)};
                updateState(p=>({...p,activeScranOrder:order}));
                pushToast('Groceries ordered for '+state.currentHomeAddress,'green','🛵');
              }}><b>{pack.name} · £{neighbourPrice(state,pack.price).toFixed(2)} cash</b><br/>{Object.entries(pack.items).map(([key,n])=>n+'× '+key).join(', ')}</button>)}
            </details>
          </section>
          {/* 18+ ID Card Verification Modal */}
          {showIdModal && (
            <div className="rounded-2xl bg-purple-950 text-white p-4 border-2 border-purple-400 space-y-3 shadow-lg">
              <div className="flex items-center gap-2 text-amber-300 font-black text-xs uppercase">
                <IdCard className="w-4 h-4" /> Challenge 25 · 18+ UK ID Verification
              </div>
              <p className="text-[11px] text-purple-100 leading-relaxed">
                Your basket contains alcohol from Cork &amp; Barrel. Scan your Kindlewick Citizen ID card to verify you are 18+ before dispatch.
              </p>
              <div className="rounded-xl bg-white/10 p-3 border border-white/20 text-[11px] space-y-1">
                <div className="font-black text-white">UK CITIZEN ID · {state.character.name.toUpperCase()}</div>
                <div className="text-purple-200">ID No: {state.idCardNumber} · DOB: 14/06/1999 (Age 26)</div>
                <div className="text-emerald-300 font-bold">✓ Hologram &amp; Age 18+ Valid</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    updateState((prev) => ({ ...prev, idCardVerified18: true }));
                    setShowIdModal(false);
                    pushToast('18+ UK ID Verified! Tap Place Order to complete checkout.', 'green', '🪪');
                  }}
                  className="flex-1 py-2 rounded-xl bg-emerald-400 text-stone-950 text-xs font-black cursor-pointer"
                >
                  Verify 18+ ID Card
                </button>
                <button
                  onClick={() => setShowIdModal(false)}
                  className="px-3 py-2 rounded-xl bg-white/15 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Active Scran Order Tracker */}
          {state.activeScranOrder && (
            <div className="rounded-2xl bg-[#18181b] text-white p-3.5 shadow">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-orange-300">
                <span>🛵 {state.activeScranOrder.riderName} · {state.activeScranOrder.restaurantName}</span>
                <span>{Math.max(1, Math.ceil(state.activeScranOrder.etaMins))} min</span>
              </div>
              <div className="text-xs font-bold mt-1 truncate">
                {state.activeScranOrder.status==='preparing'?'Packing your order':state.activeScranOrder.status==='arriving'?'At your doorstep':'On the scooter'} · {state.activeScranOrder.items.map((i) => i.name).join(', ')}
              </div>
              <div className="w-full h-1.5 bg-white/20 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${Math.min(100, Math.max(10, ((15 - state.activeScranOrder.etaMins) / 15) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Basket Checkout Strip */}
          {basket.length > 0 && (
            <div className="rounded-2xl bg-white border-2 border-[#e0462e] p-3 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-stone-900">
                  Basket ({basket.length}) · £{total.toFixed(2)}
                </span>
                <button onClick={() => setBasket([])} className="text-[10px] font-bold text-red-600 cursor-pointer">
                  Clear
                </button>
              </div>
              {hasAlcohol && (
                <div className="text-[10px] font-bold text-purple-800 bg-purple-50 px-2 py-1 rounded-lg flex items-center gap-1">
                  <Wine className="w-3.5 h-3.5" />
                  {state.idCardVerified18 || state.idWallet.aadhaar.issued ? '18+ UK ID Verified ✓' : 'Contains Alcohol · 18+ ID Check Required'}
                </div>
              )}
              <PaymentSelector state={state} selected={paymentMethod} onSelect={setPaymentMethod} allowPayLater />
              <button
                onClick={finalizeOrder}
                className="w-full py-2.5 rounded-xl bg-[#e0462e] text-white text-xs font-black cursor-pointer"
              >
                {hasAlcohol && !state.idCardVerified18 && !state.idWallet.aadhaar.issued
                  ? 'Verify 18+ ID & Order'
                  : `Place Scran Order · £${total.toFixed(2)}`}
              </button>
            </div>
          )}

          {/* Restaurant Detail or Directory */}
          {activeRest ? (
            <div className="space-y-2.5">
              <button onClick={() => setOpenRestId(null)} className="text-xs font-extrabold text-[#e0462e] cursor-pointer">
                ← All Restaurants
              </button>
              <div className="rounded-2xl p-3.5 text-white" style={{ backgroundColor: activeRest.badgeColor }}>
                <div className="text-lg font-black">
                  {activeRest.emoji} {activeRest.name}
                </div>
                <div className="text-[11px] opacity-90">{activeRest.tagline}</div>
                <div className="text-[10px] font-bold mt-1">
                  ★ {activeRest.rating} ({activeRest.reviews}) · 15 min · Delivery £{activeRest.deliveryFee.toFixed(2)}
                </div>
              </div>
              <div className="space-y-2">
                {activeRest.items.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-stone-900">
                        {item.name}{' '}
                        {item.isAlcohol && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-black">18+</span>
                        )}
                      </div>
                      <div className="text-[10px] text-stone-500 mt-0.5">{item.desc}</div>
                      <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                        £{item.price.toFixed(2)} · +{item.hunger} Food · +{item.energy} Energy · +{item.happiness} Mood
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setBasket((prev) => [
                          ...prev,
                          {
                            itemId: item.id,
                            name: item.name,
                            price: item.price,
                            isAlcohol: item.isAlcohol,
                            hunger: item.hunger,
                            energy: item.energy,
                            happiness: item.happiness,
                            restName: activeRest.name,
                          },
                        ]);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-xl bg-[#e0462e] text-white text-xs font-black cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCat(c)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer ${
                      cat === c ? 'bg-[#e0462e] text-white' : 'bg-white border border-stone-200 text-stone-700'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {restaurants.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setOpenRestId(r.id)}
                    className="w-full rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between text-left hover:border-[#e0462e] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                        style={{ backgroundColor: `${r.badgeColor}20` }}
                      >
                        {r.emoji}
                      </div>
                      <div>
                        <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                          {r.name}
                          {r.is18Plus && <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 text-[9px]">18+</span>}
                        </div>
                        <div className="text-[10px] text-stone-500">
                          {r.category} · 15 min · £{r.deliveryFee.toFixed(2)} fee
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-black text-amber-600">★ {r.rating}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <PaymentGatewayModal
        open={showScranGateway}
        title={`Scran · ${basket[0]?.restName || 'Food Delivery'}`}
        subtitle={`${basket.length} item(s) · Coupon SCRAN25 saves 25%`}
        appId="scran"
        subtotal={total}
        state={state}
        payWithMethod={payWithMethod}
        onSuccess={(m, paid) => confirmScranDispatch(m, paid)}
        onClose={() => setShowScranGateway(false)}
      />
    </div>
  );
};

// ============================================================================
// 4. HOPKINS LETTINGS & LANDLORD TENANT SYSTEM (ID + Q&A Screening + Fixed Move-In!)
// ============================================================================
const RENT_QA_QUESTIONS = [
  {
    q: 'How do you plan to cover weekly rent and council bills?',
    options: ['Regular Kindlewick shifts / business income', 'Savings & monthly salary', 'Will figure it out later'],
    goodIdx: [0, 1],
  },
  {
    q: 'Do you agree to keep communal hallways tidy & quiet after 23:00?',
    options: ['Yes, strictly respectful of neighbours', 'Most evenings, yes', 'No promises'],
    goodIdx: [0, 1],
  },
  {
    q: 'Will you report any damp, boiler, or electrics faults promptly to Hopkins?',
    options: ['Yes, immediately via Hopkins app', 'Only if urgent'],
    goodIdx: [0],
  },
];

const LANDLORD_QA_QUESTIONS = [
  {
    q: 'Have you checked the applicant’s Aadhaar ID & employment reference?',
    options: ['Verified ID & payslips on file', 'Skipping reference check'],
    goodIdx: [0],
  },
  {
    q: 'Where will the tenant’s 4-week security deposit be registered?',
    options: ['Kindlewick Tenancy Deposit Protection Scheme', 'Keep in pocket cash'],
    goodIdx: [0],
  },
  {
    q: 'Do you confirm the 3-month unpaid rent notice & fair eviction clause?',
    options: ['Yes, standard Kindlewick Housing Act terms', 'No formal tenancy contract'],
    goodIdx: [0],
  },
];

export const HopkinsAppView: React.FC<UpgradedAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
  setGpsTarget,
  closePhone,
  onOpenApp,
  onTeleportTo,
  launchBusiness,
  onStartViewingProperty,
}) => {
  const [tab, setTab] = useState<'market' | 'portfolio' | 'business'>('market');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(state.activeCardId || 'cash');
  const [selectedTrade, setSelectedTrade] = useState<BusinessTrade>('bubble_tea');
  const [selectedPremises, setSelectedPremises] = useState<BusinessPremises>('high_street');
  const [bizName, setBizName] = useState('');

  // 2-Step Verification Modal (Aadhaar ID + Screening Q&A) for both renting & letting out
  const [verifyFlow, setVerifyFlow] = useState<null | {
    kind: 'rent_home' | 'let_tenant';
    propId: string;
    propName: string;
    candidateIdx?: number;
    candidateName?: string;
  }>(null);
  const [qaAnswers, setQaAnswers] = useState<Record<number, number>>({});

  const ownedIds = new Set(state.ownedProperties.map((p) => p.propertyId));
  const resolvedCurrentHome = resolveHomeBuildingId(state.currentHomeId);

  const openVerification = (flow: NonNullable<typeof verifyFlow>) => {
    setQaAnswers({});
    setVerifyFlow(flow);
  };

  const executeRentAndMoveIn = (propId: string) => {
    const p = PROPERTY_CATALOG.find((x) => x.id === propId);
    if (!p) return;
    const upfront = p.deposit + p.weeklyRent;
    if (!payWithMethod(upfront, `Hopkins Rent & Deposit (${p.name})`, paymentMethod)) return;
    const worldDoorId = resolveHomeBuildingId(p.id);
    updateState((prev) => {
      // Pack Kettlenet router back into storage when moving house so Wi-Fi requires re-placing it
      const hadRouter = prev.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
      const nextPlaced = hadRouter
        ? prev.furniturePlaced.filter((f) => !(f.itemId === 'kettlenet_router' && f.zone === 'home'))
        : prev.furniturePlaced;
      const nextStorage = prev.furnitureStorage.map((s) => ({ ...s }));
      if (hadRouter) {
        const ex = nextStorage.find((i) => i.itemId === 'kettlenet_router');
        if (ex) ex.qty += 1;
        else nextStorage.push({ itemId: 'kettlenet_router', qty: 1 });
      }
      return {
        ...prev,
        currentHomeId: worldDoorId,
        currentHomeAddress: p.address,
        weeklyRent: p.weeklyRent,
        currentFloor: 0,
        viewingPropertyId: null,
        hasKeys: true,
        hasDirectDebitElectric: true,
        furniturePlaced: nextPlaced,
        furnitureStorage: nextStorage,
        kettleNet:
          hadRouter && prev.kettleNet.planId
            ? { ...prev.kettleNet, status: 'awaiting_router_placement' }
            : prev.kettleNet,
        council: { ...prev.council, taxBand: p.councilBand },
      };
    });
    setVerifyFlow(null);
    pushToast(`🔑 Tenancy signed! Welcome to ${p.name} — walk straight through your new front door!`, 'green', '🏡');
    if (onTeleportTo) {
      onTeleportTo(worldDoorId);
      closePhone();
    }
  };

  const buyProperty = (propId: string, mortgage: boolean) => {
    if (!state.idWallet.aadhaar.issued && !state.sandbox.freeShopping) {
      pushToast('🪪 Aadhaar Card KYC is required to purchase property. Open ID Wallet!', 'red', '🪪');
      return;
    }
    const p = PROPERTY_CATALOG.find((x) => x.id === propId)!;
    const upfront = mortgage ? Math.round(p.salePrice * 0.1) : p.salePrice;
    if (!payWithMethod(upfront, `Purchased ${p.name}${mortgage ? ' (10% Deposit)' : ''}`, paymentMethod)) return;

    updateState((prev) => ({
      ...prev,
      ownedProperties: [
        ...prev.ownedProperties.filter((x) => x.propertyId !== p.id),
        {
          propertyId: p.id,
          address: p.address,
          title: p.name,
          tier: p.tier,
          type: 'residential',
          value: p.salePrice,
          rentedOut: false,
          weeklyTenantRent: p.weeklyRent,
          tenant: null,
        },
      ],
      creditScore: Math.min(999, prev.creditScore + 30),
    }));
    pushToast(`You now own ${p.name}! Move in rent-free or let it out to tenants in Landlord tab.`, 'green', '🔑');
    setTab('portfolio');
  };

  const executeAssignTenant = (propertyId: string, candidateIdx: number) => {
    const cand = TENANT_CANDIDATES[candidateIdx];
    updateState((prev) => ({
      ...prev,
      skills: { ...prev.skills, landlord: Math.min(100, prev.skills.landlord + 8) },
      ownedProperties: prev.ownedProperties.map((p) =>
        p.propertyId === propertyId
          ? {
              ...p,
              rentedOut: true,
              tenant: {
                name: cand.name,
                occupation: cand.occupation,
                monthlyRent: Math.round(p.weeklyTenantRent * 4),
                deposit: Math.round(p.weeklyTenantRent * 4),
                monthsUnpaid: 0,
                reliability: cand.reliability,
                movedInDay: prev.day,
                lastReminderDay: prev.day,
                status: 'paid',
              },
            }
          : p
      ),
    }));
    setVerifyFlow(null);
    pushToast(`✅ Verified & signed! ${cand.name} moved in as your tenant.`, 'green', '🏠');
  };

  const evictTenant = (propertyId: string) => {
    updateState((prev) => ({
      ...prev,
      ownedProperties: prev.ownedProperties.map((p) =>
        p.propertyId === propertyId ? { ...p, rentedOut: false, tenant: null } : p
      ),
    }));
    pushToast('Tenant evicted after 3+ months unpaid! Property is vacant and ready to re-let.', 'red', '⚖️');
  };

  const logMissedRent = (propertyId: string) => {
    updateState((prev) => ({
      ...prev,
      ownedProperties: prev.ownedProperties.map((p) => {
        if (p.propertyId !== propertyId || !p.tenant) return p;
        const nextUnpaid = p.tenant.monthsUnpaid + 1;
        return {
          ...p,
          tenant: {
            ...p.tenant,
            monthsUnpaid: nextUnpaid,
            status: nextUnpaid >= 3 ? 'evictable' : 'late',
          },
        };
      }),
    }));
    pushToast('Logged missed rent notice for tenant.', 'charcoal', '📋');
  };

  const questionsForFlow = verifyFlow?.kind === 'let_tenant' ? LANDLORD_QA_QUESTIONS : RENT_QA_QUESTIONS;
  const allQaPassed =
    !!verifyFlow &&
    questionsForFlow.every((item, idx) => qaAnswers[idx] !== undefined && item.goodIdx.includes(qaAnswers[idx]));
  const hasAadhaar = state.idWallet.aadhaar.issued || state.sandbox.freeShopping;

  return (
    <div className="p-3.5 space-y-3">
      {/* 2-Step ID Card + Q&A Verification Sheet */}
      {verifyFlow && (
        <div className="rounded-2xl bg-[#1e293b] text-white p-4 border-2 border-amber-400 space-y-3 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                Hopkins Lettings · Mandatory Verification
              </div>
              <div className="text-sm font-black mt-0.5">
                {verifyFlow.kind === 'rent_home'
                  ? `Tenancy Check: ${verifyFlow.propName}`
                  : `Approve Tenant: ${verifyFlow.candidateName}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerifyFlow(null)}
              className="text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {/* Step 1: Aadhaar KYC */}
          <div
            className={`rounded-xl p-2.5 border text-xs flex items-center justify-between gap-2 ${
              hasAadhaar ? 'bg-emerald-950/60 border-emerald-400/50' : 'bg-rose-950/60 border-rose-400/60'
            }`}
          >
            <div>
              <div className="font-extrabold flex items-center gap-1.5">
                <IdCard className="w-4 h-4 text-amber-300" />
                Step 1 · Aadhaar ID Card KYC
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                {hasAadhaar
                  ? `Verified · ${state.idWallet.aadhaar.number} (${state.character.name})`
                  : 'Aadhaar ID not issued yet — required before signing.'}
              </div>
            </div>
            {hasAadhaar ? (
              <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black">PASS ✓</span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenApp?.('id_wallet')}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black cursor-pointer shrink-0"
              >
                Open ID Wallet
              </button>
            )}
          </div>

          {/* Step 2: Q&A Verification */}
          <div className="space-y-2.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
              Step 2 · Mrs Hopkins Screening Q&amp;A
            </div>
            {questionsForFlow.map((item, qIdx) => (
              <div key={qIdx} className="rounded-xl bg-white/8 p-2.5 space-y-1.5 border border-white/10">
                <div className="text-[11px] font-bold text-white">
                  {qIdx + 1}. {item.q}
                </div>
                <div className="space-y-1">
                  {item.options.map((opt, oIdx) => {
                    const picked = qaAnswers[qIdx] === oIdx;
                    const isGood = item.goodIdx.includes(oIdx);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setQaAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer border ${
                          picked
                            ? isGood
                              ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                              : 'bg-rose-500/30 border-rose-400 text-rose-100'
                            : 'bg-black/25 border-white/10 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {picked ? (isGood ? '✓ ' : '✗ ') : '○ '}
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={!hasAadhaar || !allQaPassed}
            onClick={() => {
              if (verifyFlow.kind === 'rent_home') {
                executeRentAndMoveIn(verifyFlow.propId);
              } else if (verifyFlow.candidateIdx !== undefined) {
                executeAssignTenant(verifyFlow.propId, verifyFlow.candidateIdx);
              }
            }}
            className={`w-full py-2.5 rounded-xl text-xs font-black transition ${
              hasAadhaar && allQaPassed
                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                : 'bg-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {!hasAadhaar
              ? 'Issue Aadhaar Card First'
              : !allQaPassed
              ? 'Answer All Screening Questions Appropriately'
              : verifyFlow.kind === 'rent_home'
              ? 'Sign Tenancy & Move In Now →'
              : 'Approve Tenant & Sign Lease →'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 bg-stone-200/80 p-1 rounded-2xl text-[11px] font-extrabold">
        <button
          onClick={() => setTab('market')}
          className={`py-2 rounded-xl cursor-pointer ${tab === 'market' ? 'bg-[#3b4d71] text-white' : 'text-stone-600'}`}
        >
          Homes
        </button>
        <button
          onClick={() => setTab('portfolio')}
          className={`py-2 rounded-xl cursor-pointer ${tab === 'portfolio' ? 'bg-[#3b4d71] text-white' : 'text-stone-600'}`}
        >
          Landlord ({state.ownedProperties.length})
        </button>
        <button
          onClick={() => setTab('business')}
          className={`py-2 rounded-xl cursor-pointer ${tab === 'business' ? 'bg-[#3b4d71] text-white' : 'text-stone-600'}`}
        >
          Business
        </button>
      </div>

      {tab === 'market' && (
        <div className="space-y-3">
          <PaymentSelector state={state} selected={paymentMethod} onSelect={setPaymentMethod} />
          {[...PROPERTY_CATALOG]
            .sort((a, b) => a.weeklyRent - b.weeklyRent)
            .map((p) => {
              const isLivingHere = resolvedCurrentHome === resolveHomeBuildingId(p.id);
              const isOwned = ownedIds.has(p.id);
              const isSavedGoal = state.savedPropertyGoalId === p.id;
              const upfront = p.deposit + p.weeklyRent;
              const totalFunds = state.cash + state.savingsPots.reduce((a, pot) => a + pot.balance, 0);
              const hasFunds = totalFunds >= upfront || state.sandbox.freeShopping;
              const meetsRef = !p.requiresReference || state.hasReference || state.sandbox.freeShopping;
              return (
                <div key={p.id} className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-900 text-[9px] font-black uppercase">
                          {p.tierLabel} · {p.sqFt} sq ft
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 text-[9px] font-black">
                          {p.storeys === 2 ? '2 Storeys + Stairs' : '1 Storey'}
                        </span>
                      </div>
                      <div className="text-sm font-black text-stone-900 mt-1 leading-tight">{p.name}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">
                        {p.bedrooms} Bed · {p.bathrooms} Bath {p.hasGarden ? '· Private Garden' : ''} {p.hasBalcony ? '· Balcony' : ''} {p.hasPool ? '· Pool' : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black text-[#3b4d71]">£{p.weeklyRent}/wk</div>
                      <div className="text-[10px] font-bold text-stone-400">£{p.salePrice.toLocaleString()}</div>
                    </div>
                  </div>

                  {/* Building Structure Floorplan Blueprint */}
                  <div className="rounded-xl bg-slate-900/5 p-2 border border-stone-200">
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-stone-400 mb-1">
                      Rooms &amp; Floorplan
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {p.floorplanCells.map((cell) => (
                        <div
                          key={cell.label}
                          className="rounded-lg px-1 py-1.5 text-center text-[9px] font-extrabold text-stone-800 border border-black/10 truncate"
                          style={{ gridColumn: `span ${cell.colSpan}`, backgroundColor: cell.bg }}
                        >
                          {cell.label}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Requirements Checklist */}
                  {!isLivingHere && (
                    <div className="rounded-xl bg-stone-50 border border-stone-200/80 px-2.5 py-2 space-y-1 text-[10px]">
                      <div className="flex items-center justify-between">
                        <span className={hasFunds ? 'text-emerald-800 font-bold' : 'text-stone-600 font-semibold'}>
                          {hasFunds ? '✓' : '○'} Upfront (£{upfront}: deposit + 1st wk)
                        </span>
                        <span className="font-mono font-bold text-stone-500">
                          £{Math.min(totalFunds, upfront).toFixed(0)}/{upfront}
                        </span>
                      </div>
                      {p.requiresReference && (
                        <div className={meetsRef ? 'text-emerald-800 font-bold' : 'text-amber-800 font-semibold'}>
                          {meetsRef ? '✓' : '○'} Good Hopkins landlord reference
                        </div>
                      )}
                    </div>
                  )}

                  {/* Viewing & Goal Tracker Row */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (onStartViewingProperty) {
                          onStartViewingProperty(p.id);
                          closePhone();
                        }
                      }}
                      className="py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-extrabold cursor-pointer"
                    >
                      👀 Go and have a look round
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        updateState((prev) => ({
                          ...prev,
                          savedPropertyGoalId: prev.savedPropertyGoalId === p.id ? null : p.id,
                        }));
                        pushToast(
                          isSavedGoal ? 'Cleared property savings goal.' : `🎯 Saving up for ${p.name} (£${upfront} upfront)!`,
                          'charcoal',
                          '🎯'
                        );
                      }}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-extrabold cursor-pointer ${
                        isSavedGoal
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {isSavedGoal ? '★ Saving up for this' : 'Save up for this one'}
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    {isLivingHere ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportTo?.(resolveHomeBuildingId(p.id));
                          closePhone();
                        }}
                        className="flex-1 py-2 rounded-xl bg-emerald-100 text-emerald-900 text-center text-[11px] font-black cursor-pointer"
                      >
                        ✓ Current Home · Go to Door
                      </button>
                    ) : (
                      <button
                        onClick={() => openVerification({ kind: 'rent_home', propId: p.id, propName: p.name })}
                        className="flex-1 py-2 rounded-xl bg-[#3b4d71] text-white text-[11px] font-extrabold cursor-pointer"
                      >
                        Verify &amp; Rent (£{upfront})
                      </button>
                    )}
                    {!isOwned ? (
                      <>
                        <button
                          onClick={() => buyProperty(p.id, true)}
                          className="px-2 py-2 rounded-xl bg-amber-100 text-amber-950 text-[10px] font-extrabold cursor-pointer"
                        >
                          10% Dep
                        </button>
                        <button
                          onClick={() => buyProperty(p.id, false)}
                          className="px-2.5 py-2 rounded-xl bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                        >
                          Buy
                        </button>
                      </>
                    ) : (
                      <span className="px-2.5 py-2 rounded-xl bg-amber-100 text-amber-900 text-[10px] font-black">Owned ★</span>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {tab === 'portfolio' && (
        <div className="space-y-3">
          {state.ownedProperties.length === 0 ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-4 text-center space-y-2">
              <Building2 className="w-8 h-8 text-stone-400 mx-auto" />
              <div className="text-xs font-extrabold text-stone-900">No Owned Properties Yet</div>
              <p className="text-[11px] text-stone-500">
                Buy any flat, terrace, villa, or 7BHK manor in Homes to move in rent-free or let it out to tenants!
              </p>
            </div>
          ) : (
            state.ownedProperties.map((op) => {
              const worldDoorId = resolveHomeBuildingId(op.propertyId);
              const isLiving = resolvedCurrentHome === worldDoorId;
              const propDef = PROPERTY_CATALOG.find((x) => x.id === op.propertyId);
              return (
                <div key={op.propertyId} className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-stone-900">{op.title || op.address}</div>
                      <div className="text-[10px] text-stone-500">
                        Value £{op.value.toLocaleString()} · Rent £{op.weeklyTenantRent}/wk (£{op.weeklyTenantRent * 4}/mo)
                      </div>
                    </div>
                    {!isLiving && !op.tenant && (
                      <button
                        onClick={() => {
                          updateState((prev) => ({
                            ...prev,
                            currentHomeId: worldDoorId,
                            currentHomeAddress: op.address,
                            weeklyRent: 0,
                            hasKeys: true,
                            hasDirectDebitElectric: true,
                            council: propDef ? { ...prev.council, taxBand: propDef.councilBand } : prev.council,
                          }));
                          pushToast(`Moved into your owned home: ${op.title || op.address}! Zero rent!`, 'green', '🏡');
                          if (onTeleportTo) {
                            onTeleportTo(worldDoorId);
                            closePhone();
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                      >
                        Move In
                      </button>
                    )}
                    {isLiving && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black">
                        Living Here
                      </span>
                    )}
                  </div>

                  {!isLiving &&
                    (op.tenant ? (
                      <div className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-extrabold text-stone-900">Tenant: {op.tenant.name}</div>
                            <div className="text-[10px] text-stone-500">
                              {op.tenant.occupation} · Reliability {op.tenant.reliability}%
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              op.tenant.monthsUnpaid >= 3
                                ? 'bg-red-600 text-white'
                                : op.tenant.monthsUnpaid > 0
                                ? 'bg-amber-200 text-amber-950'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {op.tenant.monthsUnpaid >= 3
                              ? `${op.tenant.monthsUnpaid} mo unpaid · EVICTABLE`
                              : op.tenant.monthsUnpaid > 0
                              ? `${op.tenant.monthsUnpaid} mo late`
                              : 'Paid on time'}
                          </span>
                        </div>
                        {op.tenant.monthsUnpaid > 0 && (
                          <div className="text-[11px] font-bold text-red-700">
                            Arrears: £{(op.tenant.monthsUnpaid * op.tenant.monthlyRent).toLocaleString()} ({op.tenant.monthsUnpaid}/3 months)
                          </div>
                        )}
                        <div className="flex gap-1.5">
                          {op.tenant.monthsUnpaid >= 3 ? (
                            <button
                              onClick={() => evictTenant(op.propertyId)}
                              className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer"
                            >
                              Kick / Evict Tenant (3+ Months Unpaid)
                            </button>
                          ) : (
                            <button
                              onClick={() => logMissedRent(op.propertyId)}
                              className="flex-1 py-1.5 rounded-xl bg-stone-200 text-stone-800 text-[10px] font-bold cursor-pointer"
                            >
                              Log Missed Rent Notice ({op.tenant.monthsUnpaid}/3)
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase text-stone-400">
                          Vacant · Screen &amp; Let to a Tenant (ID + Q&amp;A)
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {TENANT_CANDIDATES.slice(0, 4).map((cand, idx) => (
                            <button
                              key={cand.name}
                              onClick={() =>
                                openVerification({
                                  kind: 'let_tenant',
                                  propId: op.propertyId,
                                  propName: op.title || op.address,
                                  candidateIdx: idx,
                                  candidateName: cand.name,
                                })
                              }
                              className="p-2 rounded-xl bg-stone-50 hover:bg-indigo-50 border border-stone-200 flex items-center justify-between text-left cursor-pointer"
                            >
                              <div>
                                <div className="text-[11px] font-extrabold text-stone-900">{cand.name}</div>
                                <div className="text-[9px] text-stone-500">
                                  {cand.occupation} · Reliability {cand.reliability}% · {cand.bio}
                                </div>
                              </div>
                              <span className="shrink-0 text-[10px] font-black text-indigo-800 ml-2">Verify →</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              );
            })
          )}
          <button
            onClick={() => {
              setGpsTarget('hopkins_lettings');
              closePhone();
            }}
            className="w-full py-2.5 rounded-xl bg-[#3b4d71] text-white text-xs font-bold cursor-pointer"
          >
            Directions to Hopkins Lettings
          </button>
        </div>
      )}

      {tab === 'business' && (
        <div className="space-y-3">
          {state.business ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 space-y-1.5">
              <div className="text-sm font-black text-emerald-950 flex items-center gap-1.5">
                <Store className="w-4 h-4" /> {state.business.shopfront.name}
              </div>
              <p className="text-xs text-emerald-800">
                Your business is active! Swipe to the <strong>Business</strong> page on your phone home screen to manage staff, stock, marketing &amp; reviews.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-3">
              <div className="text-xs font-black text-stone-900">Lease a Kindlewick Business Unit</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BUSINESS_TRADES) as BusinessTrade[]).map((tr) => (
                  <button
                    key={tr}
                    onClick={() => setSelectedTrade(tr)}
                    className={`p-2 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                      selectedTrade === tr ? 'bg-[#3b4d71] text-white border-[#3b4d71]' : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    {BUSINESS_TRADES[tr].label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                {[
                  { id: 'market' as const, label: 'Market Pitch', cost: '£225' },
                  { id: 'station' as const, label: 'Station Rd', cost: '£600' },
                  { id: 'high_street' as const, label: 'High Street', cost: '£1,100' },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => setSelectedPremises(pr.id)}
                    className={`p-2 rounded-xl border text-center cursor-pointer ${
                      selectedPremises === pr.id ? 'bg-amber-400 text-stone-950 border-amber-500' : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    <div>{pr.label}</div>
                    <div className="font-black">{pr.cost}</div>
                  </button>
                ))}
              </div>
              <input
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                placeholder="Shop name (optional)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold"
              />
              <button
                onClick={() => launchBusiness?.(selectedTrade, selectedPremises, bizName.trim() || undefined)}
                className="w-full py-2.5 rounded-xl bg-[#22543d] text-white text-xs font-black cursor-pointer"
              >
                Sign Lease &amp; Open Business
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 5. COMPLEX KINDLEWICK BOROUGH COUNCIL APP
// ============================================================================
export const CouncilAppView: React.FC<UpgradedAppProps> = ({ state, updateState, payWithMethod, pushToast }) => {
  const [letterText, setLetterText] = useState('');

  const unpaidFinesTotal = state.council.fines.filter((f) => !f.paid).reduce((a, f) => a + f.amount, 0);

  const buyPermit = (
    key: 'hasParkingPermit' | 'hasAlcoholLicence' | 'hasExtensionPermit',
    name: string,
    cost: number
  ) => {
    if (state.council[key]) return;
    if (!payWithMethod(cost, `Kindlewick Council · ${name}`, state.activeCardId || 'cash')) return;
    updateState((prev) => ({
      ...prev,
      taxesPaidTotal: +(prev.taxesPaidTotal + cost).toFixed(2),
      creditScore: Math.min(999, prev.creditScore + 12),
      happiness: Math.min(100, prev.happiness + 4),
      council: { ...prev.council, [key]: true },
    }));
    pushToast(`Approved! ${name} issued by Kindlewick Borough Council.`, 'green', '🏛️');
  };

  return (
    <div className="p-3.5 space-y-3">
      {/* Burgundy Town Hall Header matching screenshot */}
      <div className="rounded-2xl bg-[#7f2235] text-white p-4 border-2 border-amber-300/40 shadow-md flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-white/15 border border-amber-200/50 flex items-center justify-center shrink-0">
          <Landmark className="w-6 h-6 text-amber-200" />
        </div>
        <div>
          <div className="text-base font-black leading-tight">Kindlewick Borough Council</div>
          <div className="text-[10px] tracking-wider uppercase text-amber-200/90 font-bold">
            THE TOWN HALL, KINDLEWICK · BAND {state.council.taxBand}
          </div>
        </div>
      </div>

      {/* Council Tax & Fines */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-extrabold text-stone-900">Council Tax &amp; Traffic e-Challans</div>
            <div className="text-[11px] text-stone-500">
              Tax owed: <b>£{state.council.taxOwed.toFixed(2)}</b> · Fines: <b className={unpaidFinesTotal > 0 ? 'text-red-600' : ''}>£{unpaidFinesTotal.toFixed(2)}</b>
            </div>
          </div>
          <button
            disabled={state.council.taxOwed + unpaidFinesTotal <= 0}
            onClick={() => {
              const amt = state.council.taxOwed + unpaidFinesTotal;
              if (amt <= 0) return;
              if (!payWithMethod(amt, 'Kindlewick Council Tax & e-Challans', state.activeCardId || 'cash')) return;
              updateState((prev) => ({
                ...prev,
                taxesPaidTotal: +(prev.taxesPaidTotal + amt).toFixed(2),
                creditScore: Math.min(999, prev.creditScore + 15),
                council: {
                  ...prev.council,
                  taxOwed: 0,
                  fines: prev.council.fines.map((f) => ({ ...f, paid: true })),
                },
              }));
              pushToast('Council Tax & traffic e-Challans settled! Credit Score +15.', 'green', '🏛️');
            }}
            className="px-3 py-1.5 rounded-xl bg-[#7f2235] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            Pay Now
          </button>
        </div>

        {/* DVLA Driving Licence Penalty Points */}
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-stone-700">🚦 DVLA Licence Penalty Points</span>
            <span className={(state.council.penaltyPoints || 0) >= 9 ? 'text-red-600 font-black' : 'text-stone-800'}>
              {state.council.penaltyPoints || 0} / 12 pts
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-stone-200 overflow-hidden">
            <div
              className={`h-full transition-all ${
                (state.council.penaltyPoints || 0) >= 9
                  ? 'bg-red-600'
                  : (state.council.penaltyPoints || 0) >= 6
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
              }`}
              style={{ width: `${Math.min(100, ((state.council.penaltyPoints || 0) / 12) * 100)}%` }}
            />
          </div>
          {state.council.fines.length > 0 && (
            <div className="pt-1.5 space-y-1 max-h-24 overflow-y-auto">
              {state.council.fines.slice(0, 6).map((f) => (
                <div key={f.id} className="flex items-center justify-between text-[10px] py-0.5 border-t border-stone-200/70">
                  <span className="text-stone-700 truncate pr-2">{f.reason}</span>
                  <span className={`font-black shrink-0 ${f.paid ? 'text-emerald-700 line-through' : 'text-red-600'}`}>
                    £{f.amount.toFixed(0)} {f.paid ? 'PAID' : 'DUE'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Permits & Licences */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
        <div className="text-[10px] font-extrabold uppercase text-stone-400">Permits &amp; Licences</div>
        {[
          { key: 'hasParkingPermit' as const, name: 'Resident Parking Permit', cost: 45, desc: 'Park free anywhere on High St & Station Rd' },
          { key: 'hasAlcoholLicence' as const, name: 'Premises & Alcohol Licence', cost: 180, desc: 'Boosts shop takings & unlocks late-night trade' },
          { key: 'hasExtensionPermit' as const, name: 'Home Extension Planning', cost: 650, desc: 'Raises home prestige & +10 Happiness' },
        ].map((item) => {
          const owned = state.council[item.key];
          return (
            <div key={item.key} className="flex items-center justify-between gap-2 py-1.5 border-b border-stone-100 last:border-0">
              <div>
                <div className="text-xs font-extrabold text-stone-900">{item.name}</div>
                <div className="text-[10px] text-stone-500">{item.desc}</div>
              </div>
              <button
                onClick={() => buyPermit(item.key, item.name, item.cost)}
                disabled={owned}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                  owned ? 'bg-emerald-100 text-emerald-900' : 'bg-[#7f2235] text-white'
                }`}
              >
                {owned ? 'Issued ✓' : `£${item.cost}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Town Notices & Roadworks cards */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#f5e7cf] border border-amber-300/60 p-3">
          <div className="text-xs font-black text-stone-900">📌 Town Notices</div>
          <p className="text-[10px] text-stone-700 mt-1">Bin lorry every Thu 08:00. Food Hygiene rating: {state.council.hygieneRating}/5★.</p>
        </div>
        <div className="rounded-2xl bg-[#fde047] border border-amber-400 p-3">
          <div className="text-xs font-black text-stone-900">⚠️ Roadworks</div>
          <p className="text-[10px] text-stone-800 mt-1">Cones along Mill Rd &amp; High St junction. Mind your car HP!</p>
        </div>
      </div>

      {/* Town Polls */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
        <div className="text-[10px] font-extrabold uppercase text-stone-400">Community Polls</div>
        {COUNCIL_POLLS.map((poll) => {
          const votedOpt = state.council.votesCast[poll.id];
          return (
            <div key={poll.id} className="space-y-1.5">
              <div className="text-xs font-extrabold text-stone-900">{poll.title}</div>
              <div className="grid grid-cols-1 gap-1">
                {poll.options.map((opt) => (
                  <button
                    key={opt}
                    disabled={!!votedOpt}
                    onClick={() => {
                      updateState((prev) => ({
                        ...prev,
                        happiness: Math.min(100, prev.happiness + 4),
                        council: {
                          ...prev.council,
                          votesCast: { ...prev.council.votesCast, [poll.id]: opt },
                        },
                      }));
                      pushToast(`Vote counted for "${opt}"! Thank you, Kindlewick resident.`, 'green', '🗳️');
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold border cursor-pointer ${
                      votedOpt === opt
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-400'
                        : votedOpt
                        ? 'bg-stone-100 text-stone-400 border-stone-200'
                        : 'bg-amber-50 hover:bg-amber-100 text-stone-900 border-amber-200'
                    }`}
                  >
                    {votedOpt === opt ? '✓ ' : '○ '}
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Write to the Council */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
        <div className="text-xs font-extrabold text-stone-900">Write to the Council</div>
        <textarea
          rows={2}
          value={letterText}
          onChange={(e) => setLetterText(e.target.value)}
          placeholder="Report a pothole, suggest a park bench, or say hello..."
          className="w-full rounded-xl border border-stone-200 p-2 text-xs"
        />
        <button
          onClick={() => {
            if (!letterText.trim()) return;
            updateState((prev) => ({
              ...prev,
              council: {
                ...prev.council,
                lettersSent: [
                  {
                    id: `cl_${Date.now()}`,
                    subject: 'Resident Feedback',
                    body: letterText.trim(),
                    day: prev.day,
                    reply: 'Logged with Kindlewick Town Hall — thank you!',
                  },
                  ...prev.council.lettersSent,
                ],
              },
            }));
            setLetterText('');
            pushToast('Letter logged at Kindlewick Town Hall!', 'green', '✉️');
          }}
          className="w-full py-2 rounded-xl bg-[#7f2235] text-white text-xs font-extrabold cursor-pointer"
        >
          Post Letter to Town Hall
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 6. UPGRADED PETS APP WITH 3-STEP VERIFICATION SYSTEM
// ============================================================================
export const PetsAppView: React.FC<UpgradedAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
  setGpsTarget,
  closePhone,
}) => {
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const pv = state.petVerification;

  const handleQuizAnswer = (optIdx: number) => {
    const correct = optIdx === PET_QUIZ_QUESTIONS[quizIdx].correct;
    const nextScore = quizScore + (correct ? 1 : 0);
    if (quizIdx + 1 < PET_QUIZ_QUESTIONS.length) {
      setQuizScore(nextScore);
      setQuizIdx(quizIdx + 1);
    } else if (nextScore >= 2) {
      updateState((prev) => ({
        ...prev,
        petVerification: { ...prev.petVerification, quizPassed: true },
      }));
      pushToast('Welfare Quiz Passed! Complete Step 3 Microchip Registration.', 'green', '🐾');
    } else {
      setQuizIdx(0);
      setQuizScore(0);
      pushToast('Score at least 2/3 to pass the Kindlewick Pet Welfare Quiz. Try again!', 'red', '🐾');
    }
  };

  return (
    <div className="p-3.5 space-y-3">
      {/* 3-Step Pet Owner Verification Banner */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
            <BadgeCheck className={`w-4 h-4 ${pv.verified ? 'text-emerald-600' : 'text-amber-600'}`} />
            Pet Owner Verification
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
              pv.verified ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {pv.verified ? 'CERTIFIED ✓' : 'REQUIRED'}
          </span>
        </div>

        {pv.verified ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-900 font-bold">
            Certificate #{pv.certificateNo} · Approved by Sheila at Hutch &amp; Hay for pet adoption &amp; vet care.
          </div>
        ) : (
          <div className="space-y-2">
            {/* Step 1: Home Suitability Check */}
            <div className="flex items-center justify-between text-xs p-2 rounded-xl bg-stone-50 border border-stone-200">
              <span>1. Home Space &amp; Safety Check</span>
              {pv.homeChecked ? (
                <span className="text-emerald-700 font-black">Done ✓</span>
              ) : (
                <button
                  onClick={() => {
                    updateState((prev) => ({
                      ...prev,
                      petVerification: { ...prev.petVerification, homeChecked: true },
                    }));
                    pushToast('Home suitability inspection passed!', 'green', '🏠');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#d99b38] text-white text-[10px] font-extrabold cursor-pointer"
                >
                  Inspect Home
                </button>
              )}
            </div>

            {/* Step 2: Welfare Quiz */}
            {pv.homeChecked && !pv.quizPassed && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <div className="text-[10px] font-black uppercase text-amber-900">
                  2. Welfare Quiz ({quizIdx + 1}/{PET_QUIZ_QUESTIONS.length})
                </div>
                <div className="text-xs font-bold text-stone-900">{PET_QUIZ_QUESTIONS[quizIdx].q}</div>
                <div className="space-y-1">
                  {PET_QUIZ_QUESTIONS[quizIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      onClick={() => handleQuizAnswer(idx)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 3: Microchip & Vet Registration */}
            {pv.homeChecked && pv.quizPassed && !pv.microchipRegistered && (
              <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div>
                  <div className="font-extrabold text-emerald-950">3. Microchip &amp; Vet Registry</div>
                  <div className="text-[10px] text-emerald-800">One-off UK registration fee (£18)</div>
                </div>
                <button
                  onClick={() => {
                    if (!payWithMethod(18, 'UK Pet Microchip Registration', state.activeCardId || 'cash')) return;
                    updateState((prev) => ({
                      ...prev,
                      happiness: Math.min(100, prev.happiness + 8),
                      petVerification: {
                        homeChecked: true,
                        quizPassed: true,
                        microchipRegistered: true,
                        verified: true,
                        certificateNo: `PET-${Math.floor(10000 + Math.random() * 89999)}`,
                      },
                    }));
                    pushToast('Certified Pet Owner! You can now adopt pets at Hutch & Hay!', 'green', '🏅');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-black cursor-pointer"
                >
                  Register £18
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Owned Pets */}
      {state.pets.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
          <p className="text-xs text-stone-600 leading-relaxed">
            No pets yet. Complete Pet Verification above, then visit <b>Hutch &amp; Hay</b> on the High Street for hamsters, guinea pigs, rabbits &amp; budgies.
          </p>
          <button
            onClick={() => {
              setGpsTarget('hutch_hay');
              closePhone();
            }}
            className="w-full py-2.5 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
          >
            Directions to Hutch &amp; Hay
          </button>
        </div>
      ) : (
        state.pets.map((pet) => (
          <div key={pet.id} className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PawPrint className="w-4 h-4 text-amber-600" />
                <div>
                  <div className="text-xs font-black text-stone-900">{pet.name}</div>
                  <div className="text-[10px] text-stone-500">
                    {pet.species} · {pet.enclosure}
                  </div>
                </div>
              </div>
              <span className="text-xs font-black text-rose-600">♥ {pet.hearts}/10</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    happiness: Math.min(100, prev.happiness + 4),
                    pets: prev.pets.map((p) =>
                      p.id === pet.id ? { ...p, food: 100, water: 100, hearts: Math.min(10, p.hearts + 1) } : p
                    ),
                  }));
                  pushToast(`Fed & watered ${pet.name}! (+4 Happiness)`, 'green', '🥕');
                }}
                className="py-1.5 rounded-xl bg-amber-100 text-amber-950 text-[10px] font-extrabold cursor-pointer"
              >
                Feed ({Math.round(pet.food)}%)
              </button>
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    happiness: Math.min(100, prev.happiness + 5),
                    pets: prev.pets.map((p) =>
                      p.id === pet.id ? { ...p, fuss: 100, hearts: Math.min(10, p.hearts + 1) } : p
                    ),
                  }));
                  pushToast(`Played with ${pet.name}! (+5 Happiness)`, 'green', '🐹');
                }}
                className="py-1.5 rounded-xl bg-emerald-100 text-emerald-950 text-[10px] font-extrabold cursor-pointer"
              >
                Fuss ({Math.round(pet.fuss)}%)
              </button>
              <button
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    pets: prev.pets.map((p) => (p.id === pet.id ? { ...p, clean: 100 } : p)),
                  }));
                  pushToast(`Cleaned ${pet.name}'s enclosure!`, 'green', '✨');
                }}
                className="py-1.5 rounded-xl bg-sky-100 text-sky-950 text-[10px] font-extrabold cursor-pointer"
              >
                Clean ({Math.round(pet.clean)}%)
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

// ============================================================================
// 7. KETTLETECH PHONE STORE (Changes Live Phone Design & Boosts Happiness!)
// ============================================================================
export const PhoneStoreAppView: React.FC<UpgradedAppProps> = ({ state, updateState, payWithMethod, pushToast }) => {
  const [checkoutPhone, setCheckoutPhone] = useState<typeof PHONE_MODELS[number] | null>(null);

  const buyOrEquip = (id: PhoneModelId) => {
    const def = PHONE_MODELS.find((m) => m.id === id)!;
    const owned = state.ownedPhones.includes(id);
    if (owned) {
      updateState((prev) => ({ ...prev, phoneModel: id }));
      pushToast(`Switched handset to ${def.name}!`, 'green', '📱');
      return;
    }
    setCheckoutPhone(def);
  };

  return (
    <div className="p-3.5 space-y-3">
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-300 text-[10px] font-black uppercase">
            <Smartphone className="w-4 h-4" /> KettleTech Flagship Store
          </div>
          <span className="text-[10px] font-bold text-emerald-300">Code: TECH10</span>
        </div>
        <div className="text-sm font-black mt-1">Upgrade Your Handset &amp; Design</div>
        <div className="text-[11px] text-slate-300 mt-0.5">
          Buying phones transforms your live bezel, notch vs Dynamic Island &amp; proves money brings happiness!
        </div>
      </div>

      {PHONE_MODELS.map((m) => {
        const owned = state.ownedPhones.includes(m.id);
        const equipped = state.phoneModel === m.id;
        return (
          <div
            key={m.id}
            className={`rounded-2xl p-3.5 border-2 transition space-y-2 ${
              equipped ? 'bg-emerald-50 border-emerald-600' : 'bg-white border-stone-200'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-full bg-stone-900 text-amber-300 text-[9px] font-black uppercase">
                  {m.badge}
                </span>
                <div className="text-sm font-black text-stone-900 mt-1">{m.name}</div>
                <div className="text-[10px] text-stone-500">{m.tagline}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-black text-stone-900">
                  {m.price === 0 ? 'Free' : `£${m.price.toLocaleString()}`}
                </div>
                {m.happinessBonus > 0 && (
                  <div className="text-[10px] font-extrabold text-emerald-700">+{m.happinessBonus} Happy</div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {m.specs.map((sp) => (
                <span key={sp} className="px-2 py-0.5 rounded-lg bg-stone-100 text-[9px] font-bold text-stone-700">
                  {sp}
                </span>
              ))}
            </div>
            <button
              onClick={() => buyOrEquip(m.id)}
              disabled={equipped}
              className={`w-full py-2 rounded-xl text-xs font-black cursor-pointer ${
                equipped
                  ? 'bg-emerald-600 text-white'
                  : owned
                  ? 'bg-stone-800 text-white'
                  : 'bg-indigo-700 hover:bg-indigo-800 text-white'
              }`}
            >
              {equipped ? 'Equipped ✓' : owned ? 'Switch to This Phone' : `Buy ${m.name} · £${m.price.toLocaleString()}`}
            </button>
          </div>
        );
      })}

      {checkoutPhone && (
        <PaymentGatewayModal
          open={true}
          title={`KettleTech · ${checkoutPhone.name}`}
          subtitle={checkoutPhone.tagline}
          appId="phone_store"
          subtotal={checkoutPhone.price}
          state={state}
          payWithMethod={payWithMethod}
          onSuccess={() => {
            updateState((prev) => ({
              ...prev,
              phoneModel: checkoutPhone.id,
              ownedPhones: [...prev.ownedPhones, checkoutPhone.id],
              happiness: Math.min(100, prev.happiness + Math.max(8, Math.round(checkoutPhone.happinessBonus / 2))),
            }));
            pushToast(`Upgraded to ${checkoutPhone.name}! Look at your brand-new phone hardware!`, 'green', '📱');
          }}
          onClose={() => setCheckoutPhone(null)}
        />
      )}
    </div>
  );
};

// ============================================================================
// 8. RICH "ME" PROFILE SECTION (Happiness, Net Worth, Skills, Money=Happiness)
// ============================================================================
export const MeAppView: React.FC<UpgradedAppProps> = ({ state }) => {
  const netWorth = calculateNetWorth(state);
  const lifestyleHappiness = calculateLifestyleHappiness(state);
  const phoneDef = PHONE_MODELS.find((m) => m.id === state.phoneModel) || PHONE_MODELS[0];
  const homeDef = PROPERTY_CATALOG.find((p) => p.id === state.currentHomeId) || PROPERTY_CATALOG[0];
  const hasInfinity = state.creditCards.obsidian_infinity?.unlocked;

  const tierName =
    netWorth >= 500000 || hasInfinity
      ? 'Kindlewick Tycoon 👑'
      : netWorth >= 100000
      ? 'High Street Mogul'
      : netWorth >= 15000
      ? 'Prosperous Local'
      : netWorth >= 2000
      ? 'Rising Earner'
      : 'Fresh Starter';

  return (
    <div className="p-3.5 space-y-3">
      {/* Hero Profile Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#d96b43] to-[#9a3412] text-white p-4 shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-black">{state.character.name}</div>
            <div className="text-[11px] text-orange-100">
              {tierName} · Day {state.day} ({state.season})
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase font-bold text-orange-200">Net Worth</div>
            <div className="text-lg font-black font-mono">
              {hasInfinity && state.activeCardId === 'obsidian_infinity' ? '£∞' : `£${netWorth.toLocaleString()}`}
            </div>
          </div>
        </div>

        {/* Money Brings Happiness Meter */}
        <div className="mt-3 pt-3 border-t border-white/20">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 fill-amber-300 text-amber-300" /> Happiness (Money Brings Joy)
            </span>
            <span>{Math.max(state.happiness, lifestyleHappiness)}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-black/25 mt-1.5 overflow-hidden">
            <div
              className="h-full bg-amber-300 transition-all"
              style={{ width: `${Math.min(100, Math.max(state.happiness, lifestyleHappiness))}%` }}
            />
          </div>
          <div className="text-[10px] text-orange-100 mt-1">
            Home: {homeDef.tierLabel} · Phone: {phoneDef.name} · Score: {state.creditScore}
          </div>
        </div>
      </div>

      {/* Vitals Grid */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Energy', val: Math.round(state.energy), color: 'bg-emerald-500' },
          { label: 'Fullness', val: Math.round(state.hunger), color: 'bg-amber-500' },
          { label: 'Hygiene', val: Math.round(state.hygiene), color: 'bg-sky-500' },
          { label: 'Fitness', val: Math.round(state.fitness), color: 'bg-violet-500' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-white border border-stone-200 p-2.5">
            <div className="flex justify-between text-[11px] font-extrabold text-stone-700">
              <span>{s.label}</span>
              <span>{s.val}%</span>
            </div>
            <div className="w-full h-1.5 bg-stone-200 rounded-full mt-1 overflow-hidden">
              <div className={`h-full ${s.color}`} style={{ width: `${s.val}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Skills */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
        <div className="text-[10px] font-extrabold uppercase text-stone-400">Personal Skills</div>
        {(
          [
            ['Hospitality', state.skills.hospitality],
            ['Driving', state.skills.driving],
            ['Business', state.skills.business],
            ['Cooking', state.skills.cooking],
            ['Rail Ops', state.skills.rail],
            ['Landlord', state.skills.landlord],
          ] as const
        ).map(([name, val]) => (
          <div key={name} className="flex items-center gap-2 text-xs">
            <span className="w-20 font-bold text-stone-700">{name}</span>
            <div className="flex-1 h-2 rounded-full bg-stone-100 overflow-hidden">
              <div className="h-full bg-[#22543d]" style={{ width: `${Math.min(100, val)}%` }} />
            </div>
            <span className="text-[10px] font-black text-stone-500">Lv.{Math.max(1, Math.floor(val / 10))}</span>
          </div>
        ))}
      </div>

      {/* Citizen ID & Lifetime Ledger */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-stone-500">UK Citizen ID</span>
          <span className="font-black text-stone-900">
            {state.idCardNumber} {state.idCardVerified18 ? '· 18+ ✓' : ''}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 rounded-xl bg-stone-50">
            <div className="text-[10px] text-stone-400 font-bold">Total Earned</div>
            <div className="font-black text-emerald-800">£{state.totalEarnedEver.toFixed(0)}</div>
          </div>
          <div className="p-2 rounded-xl bg-stone-50">
            <div className="text-[10px] text-stone-400 font-bold">Total Spent</div>
            <div className="font-black text-stone-900">£{state.totalSpentEver.toFixed(0)}</div>
          </div>
          <div className="p-2 rounded-xl bg-stone-50">
            <div className="text-[10px] text-stone-400 font-bold">Taxes Paid</div>
            <div className="font-black text-rose-800">£{state.taxesPaidTotal.toFixed(0)}</div>
          </div>
          <div className="p-2 rounded-xl bg-stone-50">
            <div className="text-[10px] text-stone-400 font-bold">Distance Travelled</div>
            <div className="font-black text-indigo-900">
              {((state.distanceWalkedM + state.distanceDrivenM) / 1000).toFixed(2)} km
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 9. UPGRADED DOORSTEP FURNITURE STORE (Live 360° 3D Textured Preview + 3 Delivery Tiers + Coupons)
// ============================================================================
export const DoorstepUpgradedView: React.FC<UpgradedAppProps> = ({ state, updateState, payWithMethod, pushToast }) => {
  const [section, setSection] = useState<'luxury' | 'classic'>('luxury');
  const [previewItem, setPreviewItem] = useState<{
    id: string;
    name: string;
    price: number;
    desc: string;
    color?: string;
    isBike?: boolean;
  }>(() => ({
    id: EXTRA_FURNITURE_CATALOG[0].id,
    name: EXTRA_FURNITURE_CATALOG[0].name,
    price: EXTRA_FURNITURE_CATALOG[0].price,
    desc: EXTRA_FURNITURE_CATALOG[0].description,
    color: EXTRA_FURNITURE_CATALOG[0].color,
  }));
  const [deliveryTier, setDeliveryTier] = useState<DoorstepDeliveryTier>('standard');
  const [showGateway, setShowGateway] = useState(false);

  const tierDef = DOORSTEP_DELIVERY_TIERS.find((t) => t.id === deliveryTier) || DOORSTEP_DELIVERY_TIERS[1];
  const economyPrice = (base: number) => Math.round(base * (state.economy?.index || 1) * 100) / 100;

  const completeFurnitureOrder = (paidTotal: number) => {
    if (previewItem.isBike) {
      updateState((prev) => {
        const homeBldId = resolveHomeBuildingId(prev.currentHomeId);
        const homeBld = TOWN_BUILDINGS.find((b) => b.id === homeBldId);
        const spawnX = homeBld ? homeBld.doorX + (homeBld.facing === 'E' ? 1.8 : homeBld.facing === 'W' ? -1.8 : 1.4) : -31;
        const spawnZ = homeBld ? homeBld.doorZ + (homeBld.facing === 'S' ? 1.8 : homeBld.facing === 'N' ? -1.8 : -1.2) : 16;
        return { ...prev, hasBike: true, bikePos: { x: spawnX, z: spawnZ } };
      });
      pushToast(`🚲 Your Doorstep Bicycle has been delivered right outside ${state.currentHomeAddress}!`, 'green', '🚲');
      return;
    }
    updateState((prev) => ({
      ...prev,
      happiness: Math.min(100, prev.happiness + 4),
      doorstepOrders: [
        ...prev.doorstepOrders,
        {
          id: `ds_${Date.now()}`,
          itemId: previewItem.id,
          itemName: previewItem.name,
          tier: tierDef.id,
          tierLabel: `${tierDef.name} (${tierDef.etaLabel})`,
          etaHours: tierDef.etaHours,
          totalHours: tierDef.etaHours,
          pricePaid: paidTotal,
        },
      ],
    }));
    pushToast(
      `📦 Ordered ${previewItem.name} via ${tierDef.name} (${tierDef.etaLabel})! Track live in Doorstep or Today.`,
      'green',
      '📦'
    );
  };

  return (
    <div className="p-3.5 space-y-3 pb-6">
      {/* Live 360° Textured 3D Furniture Viewer */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#2a7b88]">
              Live 3D Textured Preview · Exact In-Home Model
            </div>
            <div className="text-sm font-black text-stone-900">{previewItem.name}</div>
            <div className="text-[11px] text-stone-500">{previewItem.desc}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-base font-black text-[#2a7b88]">£{economyPrice(previewItem.price).toFixed(2)}</div>
            <div className="text-[9px] font-bold text-emerald-700">Code: DOOR15</div>
          </div>
        </div>

        <FurniturePreview3D itemId={previewItem.id} customColor={previewItem.color} height={165} />

        {/* 3 Delivery Speed Options */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase text-stone-400">Choose Delivery Speed</div>
          <div className="grid grid-cols-3 gap-1.5">
            {DOORSTEP_DELIVERY_TIERS.map((t) => {
              const active = deliveryTier === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setDeliveryTier(t.id)}
                  className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                    active ? 'bg-[#2a7b88] text-white border-[#2a7b88]' : 'bg-stone-50 text-stone-800 border-stone-200'
                  }`}
                >
                  <div className="text-[10px] font-black leading-tight">{t.etaLabel}</div>
                  <div className={`text-[10px] font-bold mt-0.5 ${active ? 'text-amber-200' : 'text-emerald-700'}`}>
                    {t.fee === 0 ? 'FREE' : `£${t.fee.toFixed(2)}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={() => setShowGateway(true)}
          className="w-full py-2.5 rounded-xl bg-[#2a7b88] hover:bg-[#21636e] text-white text-xs font-black cursor-pointer shadow-sm"
        >
          Order {previewItem.name} · £{(economyPrice(previewItem.price) + tierDef.fee).toFixed(2)}
        </button>
      </div>

      {/* Active Delivery Queue */}
      {state.doorstepOrders.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1.5">
          <div className="text-[11px] font-black text-amber-900">
            🚚 En Route to Your Home ({state.doorstepOrders.length})
          </div>
          {state.doorstepOrders.map((ord) => (
            <div key={ord.id} className="flex items-center justify-between text-xs bg-white rounded-xl px-2.5 py-1.5 border border-amber-100">
              <div>
                <div className="font-bold text-stone-900">{ord.itemName}</div>
                <div className="text-[10px] text-stone-500">{ord.tierLabel}</div>
              </div>
              <span className="text-xs font-black text-amber-800">
                {ord.etaHours < 24 ? `${Math.max(1, Math.ceil(ord.etaHours))}h` : `${Math.ceil(ord.etaHours / 24)}d`}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 bg-stone-200/80 p-1 rounded-2xl text-xs font-extrabold">
        <button
          onClick={() => setSection('luxury')}
          className={`py-2 rounded-xl cursor-pointer ${section === 'luxury' ? 'bg-[#2a7b88] text-white' : 'text-stone-600'}`}
        >
          Interactive &amp; Luxury
        </button>
        <button
          onClick={() => setSection('classic')}
          className={`py-2 rounded-xl cursor-pointer ${section === 'classic' ? 'bg-[#2a7b88] text-white' : 'text-stone-600'}`}
        >
          Essentials &amp; Bike
        </button>
      </div>

      {section === 'luxury' ? (
        <div className="space-y-2">
          {EXTRA_FURNITURE_CATALOG.map((item) => {
            const isSel = previewItem.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() =>
                  setPreviewItem({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    desc: item.description,
                    color: item.color,
                  })
                }
                className={`w-full text-left rounded-2xl border p-3 flex items-center justify-between gap-2 cursor-pointer transition ${
                  isSel ? 'bg-[#e6f4f6] border-[#2a7b88]' : 'bg-white border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div>
                  <div className="text-xs font-black text-stone-900">{item.name}</div>
                  <div className="text-[10px] text-stone-500">{item.description}</div>
                  <div className="text-[10px] font-extrabold text-[#2a7b88] mt-0.5">
                    ★ +{item.comfort} Comfort · Tap to preview 3D
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-[#2a7b88] text-white text-xs font-black">
                  £{economyPrice(item.price).toFixed(0)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {DOORSTEP_CATALOG.map((item) => {
            const isSel = previewItem.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() =>
                  setPreviewItem({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    desc: item.desc,
                    color: item.color,
                    isBike: item.id === 'new_bike',
                  })
                }
                className={`w-full text-left rounded-2xl border p-3 flex items-center justify-between gap-2 cursor-pointer transition ${
                  isSel ? 'bg-[#e6f4f6] border-[#2a7b88]' : 'bg-white border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div>
                  <div className="text-xs font-black text-stone-900">{item.name}</div>
                  <div className="text-[10px] text-stone-500">{item.desc}</div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-[#2a7b88] text-white text-xs font-black">
                  £{economyPrice(item.price).toFixed(0)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <PaymentGatewayModal
        open={showGateway}
        title={`Doorstep · ${previewItem.name}`}
        subtitle={`${tierDef.name} (${tierDef.etaLabel})`}
        appId="doorstep"
        subtotal={economyPrice(previewItem.price)}
        extraLineItems={[{ label: tierDef.name, amount: tierDef.fee }]}
        state={state}
        payWithMethod={payWithMethod}
        onSuccess={(_, finalPaid) => completeFurnitureOrder(finalPaid)}
        onClose={() => setShowGateway(false)}
      />
    </div>
  );
};
