import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Coins,
  Landmark,
  ShieldCheck,
  PieChart,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { GameState } from '../types/game';
import {
  FD_TENURE_OPTIONS,
  INITIAL_GOLD_PRICE_PER_GRAM,
  MUTUAL_FUND_CATALOG,
  STOCK_CATALOG,
} from '../data/kindlewickSystems';
import { formatGBP } from '../data/worldData';
import { soundEngine } from '../audio/soundEngine';

interface FinanceAppProps {
  state: GameState;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  onOpenApp?: (appId: string) => void;
}

// Reusable crisp SVG Sparkline / Area Chart
const PriceSparkline: React.FC<{ data: number[]; color: string; height?: number }> = ({
  data,
  color,
  height = 56,
}) => {
  const pts = data.length >= 2 ? data : [data[0] || 10, data[0] || 10];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = Math.max(0.01, max - min);
  const w = 240;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = height - 6 - ((v - min) / range) * (height - 14);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const areaPath = `M 0,${height} L ${coords.join(' L ')} L ${w},${height} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" style={{ height }}>
      <defs>
        <linearGradient id={`grad_${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#grad_${color.replace('#', '')})`} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={coords.join(' ')}
      />
      <circle
        cx={coords[coords.length - 1].split(',')[0]}
        cy={coords[coords.length - 1].split(',')[1]}
        r="3.2"
        fill={color}
      />
    </svg>
  );
};

/* ============================================================================
 * 1. STOCK & GOLD TRADING SMARTPHONE APP
 * ============================================================================ */
export const TradingAppView: React.FC<FinanceAppProps> = ({
  state,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  const [tab, setTab] = useState<'stocks' | 'gold' | 'portfolio'>('stocks');
  const [selectedTicker, setSelectedTicker] = useState<string>(STOCK_CATALOG[0].ticker);
  const [shareQty, setShareQty] = useState<number>(1);
  const [goldGrams, setGoldGrams] = useState<number>(2);

  const stockPrices = state.stockPrices || {};
  const stockHistory = state.stockHistory || {};
  const portfolio = state.stockPortfolio || {};
  const goldPrice = state.goldPricePerGram ?? INITIAL_GOLD_PRICE_PER_GRAM;
  const goldHist = state.goldHistory || [65.2, 66.4, 65.9, 67.8, goldPrice];
  const goldHeld = state.goldHoldingsGrams ?? 0;
  const goldAvg = state.goldAvgBuyPrice ?? 0;

  const stockVal = Object.values(portfolio).reduce(
    (sum, h) => sum + h.shares * (stockPrices[h.ticker] ?? h.avgPrice),
    0
  );
  const stockCost = Object.values(portfolio).reduce((sum, h) => sum + h.shares * h.avgPrice, 0);
  const goldVal = goldHeld * goldPrice;
  const goldCost = goldHeld * goldAvg;
  const totalPortfolioVal = stockVal + goldVal;
  const totalPnl = totalPortfolioVal - (stockCost + goldCost);

  const activeStock = STOCK_CATALOG.find((s) => s.ticker === selectedTicker) || STOCK_CATALOG[0];
  const activePrice = stockPrices[activeStock.ticker] ?? activeStock.basePrice;
  const activeHist = stockHistory[activeStock.ticker] || [activeStock.basePrice, activePrice];
  const prevPrice = activeHist.length >= 2 ? activeHist[activeHist.length - 2] : activeStock.basePrice;
  const dayDelta = activePrice - prevPrice;
  const dayPct = prevPrice > 0 ? (dayDelta / prevPrice) * 100 : 0;
  const ownedHolding = portfolio[activeStock.ticker];

  const triggerLiveMarketTick = () => {
    soundEngine.playClick();
    updateState((prev) => {
      const nextPrices = { ...(prev.stockPrices || {}) };
      const nextHist = { ...(prev.stockHistory || {}) };
      STOCK_CATALOG.forEach((sd) => {
        const curP = nextPrices[sd.ticker] ?? sd.basePrice;
        const pct = (Math.random() * 2 - 0.98) * sd.volatility * 0.55;
        const np = Math.max(sd.basePrice * 0.45, Math.min(sd.basePrice * 2.6, Math.round(curP * (1 + pct) * 100) / 100));
        nextPrices[sd.ticker] = np;
        nextHist[sd.ticker] = [...(nextHist[sd.ticker] || [sd.basePrice]), np].slice(-20);
      });
      const gCur = prev.goldPricePerGram ?? INITIAL_GOLD_PRICE_PER_GRAM;
      const gNext = Math.max(56, Math.min(118, Math.round(gCur * (1 + (Math.random() * 2 - 0.96) * 0.014) * 100) / 100));
      return {
        ...prev,
        stockPrices: nextPrices,
        stockHistory: nextHist,
        goldPricePerGram: gNext,
        goldHistory: [...(prev.goldHistory || [gCur]), gNext].slice(-20),
      };
    });
  };

  const buyStock = (ticker: string, qty: number) => {
    const price = stockPrices[ticker] ?? activeStock.basePrice;
    const total = Math.round(price * qty * 100) / 100;
    if (!adjustMoney(-total, `Buy ${qty} ${ticker} @ £${price.toFixed(2)}`)) return;
    updateState((prev) => {
      const curPort = { ...(prev.stockPortfolio || {}) };
      const ex = curPort[ticker];
      const nextShares = (ex?.shares || 0) + qty;
      const nextAvg = Math.round((((ex?.shares || 0) * (ex?.avgPrice || 0) + total) / nextShares) * 100) / 100;
      curPort[ticker] = { ticker, shares: nextShares, avgPrice: nextAvg };
      return { ...prev, stockPortfolio: curPort };
    });
    pushToast(`📈 Bought ${qty} ${ticker} share${qty > 1 ? 's' : ''} for ${formatGBP(total)}.`, 'green', '📈');
  };

  const sellStock = (ticker: string, qty: number) => {
    const ex = portfolio[ticker];
    if (!ex || ex.shares < qty) {
      pushToast(`You only hold ${ex?.shares || 0} ${ticker} shares.`, 'red', '📉');
      return;
    }
    const price = stockPrices[ticker] ?? ex.avgPrice;
    const proceeds = Math.round(price * qty * 100) / 100;
    const pnl = Math.round((price - ex.avgPrice) * qty * 100) / 100;
    adjustMoney(proceeds, `Sell ${qty} ${ticker} @ £${price.toFixed(2)}`);
    updateState((prev) => {
      const curPort = { ...(prev.stockPortfolio || {}) };
      const rem = ex.shares - qty;
      if (rem <= 0) delete curPort[ticker];
      else curPort[ticker] = { ...ex, shares: rem };
      return { ...prev, stockPortfolio: curPort };
    });
    pushToast(
      `Sold ${qty} ${ticker} for ${formatGBP(proceeds)} (${pnl >= 0 ? '+' : ''}${formatGBP(pnl)} P&L).`,
      pnl >= 0 ? 'green' : 'charcoal',
      '💷'
    );
  };

  const buyGold = (grams: number) => {
    const cost = Math.round(goldPrice * grams * 100) / 100;
    if (!adjustMoney(-cost, `Buy ${grams}g 24K Gold @ £${goldPrice.toFixed(2)}/g`)) return;
    updateState((prev) => {
      const prevG = prev.goldHoldingsGrams ?? 0;
      const prevAvg = prev.goldAvgBuyPrice ?? 0;
      const nextG = Math.round((prevG + grams) * 100) / 100;
      const nextAvg = Math.round(((prevG * prevAvg + cost) / nextG) * 100) / 100;
      return { ...prev, goldHoldingsGrams: nextG, goldAvgBuyPrice: nextAvg };
    });
    pushToast(`🪙 Bought ${grams}g of 24K Kindlewick Bullion for ${formatGBP(cost)}!`, 'green', '🪙');
  };

  const sellGold = (grams: number) => {
    if (goldHeld < grams) {
      pushToast(`You only hold ${goldHeld.toFixed(1)}g of Gold.`, 'red', '🪙');
      return;
    }
    const proceeds = Math.round(goldPrice * grams * 100) / 100;
    adjustMoney(proceeds, `Sell ${grams}g 24K Gold @ £${goldPrice.toFixed(2)}/g`);
    updateState((prev) => {
      const rem = Math.max(0, Math.round(((prev.goldHoldingsGrams ?? 0) - grams) * 100) / 100);
      return { ...prev, goldHoldingsGrams: rem, goldAvgBuyPrice: rem === 0 ? 0 : prev.goldAvgBuyPrice };
    });
    pushToast(`Sold ${grams}g Gold for ${formatGBP(proceeds)}.`, 'green', '💷');
  };

  return (
    <div className="p-3.5 space-y-3 pb-6">
      {/* Portfolio Summary Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white p-3.5 shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Kindlewick Exchange</p>
            <p className="text-xl font-black font-mono mt-0.5">{formatGBP(totalPortfolioVal)}</p>
          </div>
          <button
            onClick={triggerLiveMarketTick}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            title="Refresh Live Quotes"
          >
            <RefreshCw className="w-3 h-3" /> Live Tick
          </button>
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 text-[11px]">
          <span className="text-slate-300">Cash: <strong className="text-white">{formatGBP(state.cash)}</strong></span>
          <span className={`font-black ${totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            P&amp;L: {totalPnl >= 0 ? '+' : ''}{formatGBP(totalPnl)}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 bg-stone-200/80 p-1 rounded-2xl text-[11px] font-extrabold">
        {([
          { id: 'stocks', label: '📈 Stocks' },
          { id: 'gold', label: '🪙 24K Gold' },
          { id: 'portfolio', label: '💼 Holdings' },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => { soundEngine.playClick(); setTab(t.id); }}
            className={`py-1.5 rounded-xl cursor-pointer transition ${
              tab === t.id ? 'bg-slate-900 text-white shadow-sm' : 'text-stone-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stocks' && (
        <div className="space-y-3">
          {/* Selected Stock Detail + Live Chart */}
          <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black">{activeStock.ticker}</span>
                <span className="ml-1.5 text-[10px] font-bold text-stone-500">{activeStock.sector}</span>
                <div className="text-sm font-black text-stone-900 mt-0.5">{activeStock.name}</div>
              </div>
              <div className="text-right">
                <div className="text-base font-black font-mono text-stone-900">£{activePrice.toFixed(2)}</div>
                <div className={`text-[10px] font-black flex items-center justify-end gap-0.5 ${dayDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {dayDelta >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {dayDelta >= 0 ? '+' : ''}{dayPct.toFixed(1)}%
                </div>
              </div>
            </div>

            <PriceSparkline data={activeHist} color={dayDelta >= 0 ? '#10b981' : '#e11d48'} height={64} />

            <p className="text-[10px] text-stone-500 leading-relaxed">{activeStock.description}</p>

            {ownedHolding && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-emerald-950">Held: {ownedHolding.shares} sh @ £{ownedHolding.avgPrice.toFixed(2)}</span>
                <span className={`font-black ${(activePrice - ownedHolding.avgPrice) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {(activePrice - ownedHolding.avgPrice) >= 0 ? '+' : ''}{formatGBP((activePrice - ownedHolding.avgPrice) * ownedHolding.shares)}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {[1, 5, 10, 25].map((q) => (
                <button
                  key={q}
                  onClick={() => setShareQty(q)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                    shareQty === q ? 'bg-slate-900 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {q} sh
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => buyStock(activeStock.ticker, shareQty)}
                className="py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
              >
                Buy {shareQty} · {formatGBP(activePrice * shareQty)}
              </button>
              <button
                onClick={() => sellStock(activeStock.ticker, shareQty)}
                disabled={!ownedHolding || ownedHolding.shares < shareQty}
                className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
              >
                Sell {shareQty}
              </button>
            </div>
          </div>

          {/* All Tickers List */}
          <div className="space-y-1.5">
            {STOCK_CATALOG.map((s) => {
              const p = stockPrices[s.ticker] ?? s.basePrice;
              const h = stockHistory[s.ticker] || [s.basePrice, p];
              const chg = h.length >= 2 ? ((p - h[h.length - 2]) / Math.max(0.01, h[h.length - 2])) * 100 : 0;
              const held = portfolio[s.ticker]?.shares || 0;
              return (
                <button
                  key={s.ticker}
                  onClick={() => { soundEngine.playClick(); setSelectedTicker(s.ticker); }}
                  className={`w-full rounded-xl p-2.5 border text-left flex items-center justify-between cursor-pointer transition ${
                    selectedTicker === s.ticker ? 'bg-emerald-50/70 border-emerald-500' : 'bg-white border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-stone-900">{s.ticker}</span>
                      <span className="text-[10px] text-stone-500 truncate max-w-[125px]">{s.name}</span>
                    </div>
                    <div className="text-[10px] text-stone-400 font-semibold">
                      {s.sector} {held > 0 ? `· You hold ${held}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black font-mono text-stone-900">£{p.toFixed(2)}</div>
                    <div className={`text-[10px] font-black ${chg >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {chg >= 0 ? '+' : ''}{chg.toFixed(1)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'gold' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-gradient-to-br from-amber-500 via-yellow-600 to-amber-700 text-white p-3.5 shadow-md space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Coins className="w-5 h-5 text-amber-100" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-amber-100">24K Sovereign Bullion</div>
                  <div className="text-base font-black">Kindlewick Gold Vault</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-black font-mono">£{goldPrice.toFixed(2)}/g</div>
                <div className="text-[10px] text-amber-100 font-bold">Vault: {goldHeld.toFixed(1)}g</div>
              </div>
            </div>
            <div className="bg-black/20 rounded-xl p-2">
              <PriceSparkline data={goldHist} color="#fef08a" height={58} />
            </div>
            <p className="text-[10px] text-amber-50/90">
              Gold is a safe-haven hedge AND can be pledged in Bank → Mortgage as collateral for low-APR Gold Loans!
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-600">Holdings Value</span>
              <span className="font-black text-amber-700 font-mono">{formatGBP(goldVal)}</span>
            </div>
            {goldHeld > 0 && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-stone-500">Avg Buy: £{goldAvg.toFixed(2)}/g</span>
                <span className={`font-black ${goldVal - goldCost >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  P&amp;L: {goldVal - goldCost >= 0 ? '+' : ''}{formatGBP(goldVal - goldCost)}
                </span>
              </div>
            )}
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 5, 10].map((g) => (
                <button
                  key={g}
                  onClick={() => setGoldGrams(g)}
                  className={`py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                    goldGrams === g ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {g}g
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => buyGold(goldGrams)}
                className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
              >
                Buy {goldGrams}g · {formatGBP(goldPrice * goldGrams)}
              </button>
              <button
                onClick={() => sellGold(goldGrams)}
                disabled={goldHeld < goldGrams}
                className="py-2.5 rounded-xl bg-stone-800 hover:bg-stone-900 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
              >
                Sell {goldGrams}g
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'portfolio' && (
        <div className="space-y-2">
          {Object.values(portfolio).length === 0 && goldHeld <= 0 ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-6 text-center space-y-1.5">
              <PieChart className="w-8 h-8 mx-auto text-stone-400" />
              <div className="text-xs font-black text-stone-800">No holdings yet</div>
              <div className="text-[11px] text-stone-500">Buy UK shares or 24K Gold to build long-term wealth.</div>
            </div>
          ) : (
            <>
              {goldHeld > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-amber-950">🪙 24K Gold Bullion</div>
                    <div className="text-[10px] text-amber-800">{goldHeld.toFixed(1)}g · Avg £{goldAvg.toFixed(2)}/g</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black font-mono text-amber-950">{formatGBP(goldVal)}</div>
                    <div className={`text-[10px] font-black ${goldVal - goldCost >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {goldVal - goldCost >= 0 ? '+' : ''}{formatGBP(goldVal - goldCost)}
                    </div>
                  </div>
                </div>
              )}
              {Object.values(portfolio).map((h) => {
                const cur = stockPrices[h.ticker] ?? h.avgPrice;
                const val = cur * h.shares;
                const pnl = (cur - h.avgPrice) * h.shares;
                return (
                  <div key={h.ticker} className="rounded-2xl bg-white border border-stone-200 p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-stone-900">{h.ticker} · {h.shares} shares</div>
                      <div className="text-[10px] text-stone-500">Avg £{h.avgPrice.toFixed(2)} → Now £{cur.toFixed(2)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-black font-mono text-stone-900">{formatGBP(val)}</div>
                      <div className={`text-[10px] font-black ${pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {pnl >= 0 ? '+' : ''}{formatGBP(pnl)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. BANK APP — FIXED DEPOSITS (FD) & MUTUAL FUNDS (MF) TAB
 * ============================================================================ */
export const BankFdMfSection: React.FC<FinanceAppProps> = ({
  state,
  updateState,
  adjustMoney,
  pushToast,
}) => {
  const [sub, setSub] = useState<'fd' | 'mf'>('fd');
  const [fdAmount, setFdAmount] = useState(500);
  const [fdTenureIdx, setFdTenureIdx] = useState(1);
  const [mfAmount, setMfAmount] = useState(200);
  const [sipAmt, setSipAmt] = useState(75);

  const tenure = FD_TENURE_OPTIONS[fdTenureIdx] || FD_TENURE_OPTIONS[1];
  const projectedInterest = Math.round(fdAmount * (tenure.annualRatePct / 100) * (tenure.days / 30) * 100) / 100;
  const projectedMaturity = Math.round((fdAmount + projectedInterest) * 100) / 100;

  const activeFds = (state.fixedDeposits || []).filter((f) => !f.matured);
  const mfNavs = state.mutualFundNavs || {};
  const mfHist = state.mutualFundHistory || {};
  const mfHoldings = state.mutualFundHoldings || {};

  const createFd = () => {
    if (fdAmount < 100) return;
    if (!adjustMoney(-fdAmount, `Fixed Deposit (${tenure.days}d @ ${tenure.annualRatePct}%)`)) return;
    updateState((prev) => ({
      ...prev,
      creditScore: Math.min(999, prev.creditScore + 8),
      fixedDeposits: [
        {
          id: `fd_${Date.now()}`,
          principal: fdAmount,
          annualRatePct: tenure.annualRatePct,
          tenureDays: tenure.days,
          startDay: prev.day,
          maturityDay: prev.day + tenure.days,
          maturityAmount: projectedMaturity,
          matured: false,
        },
        ...(prev.fixedDeposits || []),
      ],
    }));
    pushToast(`🏦 Locked £${fdAmount} FD! Matures Day ${state.day + tenure.days} for ${formatGBP(projectedMaturity)}.`, 'green', '🏦');
  };

  const breakFdEarly = (fdId: string) => {
    const fd = activeFds.find((f) => f.id === fdId);
    if (!fd) return;
    const refund = Math.round(fd.principal * 0.98 * 100) / 100; // 2% early break fee
    adjustMoney(refund, `Early FD Withdrawal (2% penalty)`);
    updateState((prev) => ({
      ...prev,
      fixedDeposits: (prev.fixedDeposits || []).filter((f) => f.id !== fdId),
    }));
    pushToast(`Withdrew FD early: ${formatGBP(refund)} returned to Current Account.`, 'charcoal', '🏦');
  };

  const investMf = (fundId: string) => {
    const def = MUTUAL_FUND_CATALOG.find((m) => m.id === fundId);
    if (!def) return;
    const nav = mfNavs[fundId] ?? def.baseNav;
    if (!adjustMoney(-mfAmount, `Mutual Fund: ${def.name}`)) return;
    const unitsAdded = Math.round((mfAmount / nav) * 1000) / 1000;
    updateState((prev) => {
      const cur = { ...(prev.mutualFundHoldings || {}) };
      const ex = cur[fundId];
      const nextUnits = Math.round(((ex?.units || 0) + unitsAdded) * 1000) / 1000;
      const nextAvg = Math.round((((ex?.units || 0) * (ex?.avgNav || 0) + mfAmount) / Math.max(0.001, nextUnits)) * 100) / 100;
      cur[fundId] = {
        fundId,
        units: nextUnits,
        avgNav: nextAvg,
        sipWeeklyAmount: ex?.sipWeeklyAmount || 0,
        sipActive: ex?.sipActive || false,
      };
      return { ...prev, mutualFundHoldings: cur };
    });
    pushToast(`📊 Invested ${formatGBP(mfAmount)} in ${def.name} (+${unitsAdded.toFixed(2)} units).`, 'green', '📊');
  };

  const redeemMf = (fundId: string) => {
    const ex = mfHoldings[fundId];
    const def = MUTUAL_FUND_CATALOG.find((m) => m.id === fundId);
    if (!ex || ex.units <= 0 || !def) return;
    const nav = mfNavs[fundId] ?? def.baseNav;
    const val = Math.round(ex.units * nav * 100) / 100;
    adjustMoney(val, `Redeem MF: ${def.name}`);
    updateState((prev) => {
      const cur = { ...(prev.mutualFundHoldings || {}) };
      delete cur[fundId];
      return { ...prev, mutualFundHoldings: cur };
    });
    pushToast(`Redeemed ${def.name} for ${formatGBP(val)}.`, 'green', '💷');
  };

  const toggleSip = (fundId: string) => {
    updateState((prev) => {
      const cur = { ...(prev.mutualFundHoldings || {}) };
      const ex = cur[fundId] || { fundId, units: 0, avgNav: mfNavs[fundId] ?? 25, sipWeeklyAmount: sipAmt, sipActive: false };
      cur[fundId] = { ...ex, sipWeeklyAmount: sipAmt, sipActive: !ex.sipActive };
      return { ...prev, mutualFundHoldings: cur };
    });
    pushToast(mfHoldings[fundId]?.sipActive ? 'Paused weekly SIP.' : `Started £${sipAmt}/week automated SIP!`, 'green', '🔁');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 bg-stone-200/70 p-1 rounded-xl text-[11px] font-black">
        <button
          onClick={() => setSub('fd')}
          className={`py-1.5 rounded-lg cursor-pointer ${sub === 'fd' ? 'bg-[#1e3a5f] text-white' : 'text-stone-600'}`}
        >
          🔒 Fixed Deposits ({activeFds.length})
        </button>
        <button
          onClick={() => setSub('mf')}
          className={`py-1.5 rounded-lg cursor-pointer ${sub === 'mf' ? 'bg-[#1e3a5f] text-white' : 'text-stone-600'}`}
        >
          📊 Mutual Funds &amp; SIP
        </button>
      </div>

      {sub === 'fd' ? (
        <div className="space-y-2.5">
          <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
            <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#1e3a5f]" /> Open Guaranteed Fixed Deposit
            </div>
            <div className="flex gap-1.5">
              {[250, 500, 1500, 5000].map((a) => (
                <button
                  key={a}
                  onClick={() => setFdAmount(a)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                    fdAmount === a ? 'bg-[#1e3a5f] text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  £{a}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {FD_TENURE_OPTIONS.map((opt, idx) => (
                <button
                  key={opt.days}
                  onClick={() => setFdTenureIdx(idx)}
                  className={`p-2 rounded-xl border text-left cursor-pointer ${
                    fdTenureIdx === idx ? 'bg-emerald-50 border-emerald-600 text-emerald-950' : 'bg-stone-50 border-stone-200 text-stone-700'
                  }`}
                >
                  <div className="text-[10px] font-black">{opt.label}</div>
                  <div className="text-[11px] font-extrabold text-emerald-700">{opt.annualRatePct}% Yield</div>
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-[#f4f7fb] p-2.5 text-[11px] flex items-center justify-between">
              <span className="text-stone-600 font-bold">Maturity Payout (Day {state.day + tenure.days})</span>
              <span className="font-black text-emerald-700 text-sm font-mono">{formatGBP(projectedMaturity)}</span>
            </div>
            <button
              onClick={createFd}
              className="w-full py-2.5 rounded-xl bg-[#22543d] hover:bg-[#19402e] text-white text-xs font-black cursor-pointer"
            >
              Lock Fixed Deposit · £{fdAmount}
            </button>
          </div>

          {activeFds.map((fd) => {
            const daysLeft = Math.max(0, fd.maturityDay - state.day);
            const pct = Math.min(100, Math.round(((fd.tenureDays - daysLeft) / fd.tenureDays) * 100));
            return (
              <div key={fd.id} className="rounded-2xl bg-white border border-stone-200 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-stone-900">£{fd.principal} FD · {fd.annualRatePct}%</div>
                    <div className="text-[10px] text-stone-500">{daysLeft} day{daysLeft === 1 ? '' : 's'} left · Matures {formatGBP(fd.maturityAmount)}</div>
                  </div>
                  <button
                    onClick={() => breakFdEarly(fd.id)}
                    className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer"
                  >
                    Break (-2%)
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="rounded-2xl bg-white border border-stone-200 p-2.5 flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase text-stone-500">Invest / SIP:</span>
            <div className="flex gap-1">
              {[100, 200, 500, 1000].map((v) => (
                <button
                  key={v}
                  onClick={() => { setMfAmount(v); setSipAmt(Math.max(25, Math.round(v / 3))); }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                    mfAmount === v ? 'bg-[#1e3a5f] text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  £{v}
                </button>
              ))}
            </div>
          </div>

          {MUTUAL_FUND_CATALOG.map((mf) => {
            const nav = mfNavs[mf.id] ?? mf.baseNav;
            const hist = mfHist[mf.id] || [mf.baseNav, nav];
            const h = mfHoldings[mf.id];
            const val = h ? h.units * nav : 0;
            const cost = h ? h.units * h.avgNav : 0;
            const pnl = val - cost;
            return (
              <div key={mf.id} className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-stone-900">{mf.name}</span>
                    </div>
                    <div className="text-[10px] text-stone-500">
                      {mf.category} · {mf.risk} Risk · Est. {mf.expectedAnnualPct}% p.a.
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black font-mono text-stone-900">NAV £{nav.toFixed(2)}</div>
                    <div className="text-[9px] text-stone-400">Exp {mf.expenseRatioPct}%</div>
                  </div>
                </div>
                <PriceSparkline data={hist} color="#2563eb" height={38} />
                {h && h.units > 0 && (
                  <div className="rounded-xl bg-blue-50 border border-blue-100 px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                    <span className="font-bold text-blue-950">{h.units.toFixed(2)} units · Val {formatGBP(val)}</span>
                    <span className={`font-black ${pnl >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {pnl >= 0 ? '+' : ''}{formatGBP(pnl)}
                    </span>
                  </div>
                )}
                <div className="flex gap-1.5">
                  <button
                    onClick={() => investMf(mf.id)}
                    className="flex-1 py-2 rounded-xl bg-[#22543d] text-white text-[10px] font-black cursor-pointer"
                  >
                    Invest £{mfAmount}
                  </button>
                  <button
                    onClick={() => toggleSip(mf.id)}
                    className={`px-2.5 py-2 rounded-xl text-[10px] font-black cursor-pointer ${
                      h?.sipActive ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {h?.sipActive ? `SIP £${h.sipWeeklyAmount}/wk ✓` : `Start SIP`}
                  </button>
                  {h && h.units > 0 && (
                    <button
                      onClick={() => redeemMf(mf.id)}
                      className="px-2.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black cursor-pointer"
                    >
                      Redeem
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. ADVANCED MORTGAGE, KYC CREDIT GATE & COLLATERAL LOANS SECTION
 * ============================================================================ */
export const AdvancedMortgageSection: React.FC<FinanceAppProps> = ({
  state,
  updateState,
  adjustMoney,
  pushToast,
  onOpenApp,
}) => {
  const [mortPrice, setMortPrice] = useState(185000);
  const [mortDepPct, setMortDepPct] = useState(15);
  const [tenureYears, setTenureYears] = useState(20);
  const [collateralSource, setCollateralSource] = useState<'gold' | 'property'>('gold');
  const [selectedPropId, setSelectedPropId] = useState<string>(state.ownedProperties[0]?.propertyId || '');

  const kycVerified = state.idWallet.aadhaar.issued || state.idCardVerified18 || state.sandbox.freeShopping;
  const apr = state.creditScore >= 820 ? 3.8 : state.creditScore >= 700 ? 4.6 : state.creditScore >= 580 ? 5.9 : 7.4;
  const maxEligibleMortgage = Math.round((state.creditScore - 250) * 850);
  const loanPrincipal = Math.round(mortPrice * (1 - mortDepPct / 100));
  const totalWeeks = tenureYears * 52;
  const weeklyRate = apr / 100 / 52;
  const weeklyEmi =
    weeklyRate > 0
      ? Math.round(((loanPrincipal * weeklyRate) / (1 - Math.pow(1 + weeklyRate, -totalWeeks))) * 100) / 100
      : Math.round((loanPrincipal / totalWeeks) * 100) / 100;
  const totalPayable = Math.round(weeklyEmi * totalWeeks);
  const totalInterest = Math.max(0, totalPayable - loanPrincipal);

  // Collateral Loan eligibility
  const goldVal = (state.goldHoldingsGrams ?? 0) * (state.goldPricePerGram ?? INITIAL_GOLD_PRICE_PER_GRAM);
  const goldLoanOffer = Math.floor(goldVal * 0.8);
  const chosenProp = state.ownedProperties.find((p) => p.propertyId === selectedPropId) || state.ownedProperties[0];
  const propAlreadyPledged = chosenProp
    ? (state.collateralLoans || []).some((cl) => cl.collateralRefId === chosenProp.propertyId)
    : false;
  const propLoanOffer = chosenProp && !propAlreadyPledged ? Math.floor(chosenProp.value * 0.55) : 0;

  const takeCollateralLoan = () => {
    if (!kycVerified) {
      pushToast('🪪 Verify your KYC ID in the ID Wallet app before borrowing!', 'red', '🪪');
      return;
    }
    if (collateralSource === 'gold') {
      if (goldLoanOffer < 100) {
        pushToast('Hold at least £125 of Gold in Trading to unlock a Gold-Backed Loan.', 'red', '🪙');
        return;
      }
      const weeks = 16;
      const rate = 6.5;
      const totalRepay = Math.round(goldLoanOffer * (1 + rate / 100));
      const emi = Math.ceil(totalRepay / weeks);
      adjustMoney(goldLoanOffer, `Gold-Backed Collateral Loan (${(state.goldHoldingsGrams ?? 0).toFixed(1)}g)`);
      updateState((prev) => ({
        ...prev,
        collateralLoans: [
          ...(prev.collateralLoans || []),
          {
            id: `cl_gold_${Date.now()}`,
            collateralType: 'gold',
            collateralLabel: `24K Gold (${(prev.goldHoldingsGrams ?? 0).toFixed(1)}g)`,
            collateralRefId: 'gold',
            goldGramsPledged: prev.goldHoldingsGrams ?? 0,
            principal: goldLoanOffer,
            remaining: totalRepay,
            annualRatePct: rate,
            weeklyEmi: emi,
            weeksTotal: weeks,
            weeksPaid: 0,
            startDay: prev.day,
          },
        ],
      }));
      pushToast(`🪙 Approved £${goldLoanOffer.toLocaleString()} Gold Loan @ ${rate}%! Weekly EMI: £${emi}.`, 'green', '🏦');
    } else {
      if (!chosenProp || propLoanOffer < 500) {
        pushToast('Own an unpledged property via Hopkins to unlock a Property Equity Loan.', 'red', '🏠');
        return;
      }
      const weeks = 36;
      const rate = 4.9;
      const totalRepay = Math.round(propLoanOffer * (1 + rate / 100));
      const emi = Math.ceil(totalRepay / weeks);
      adjustMoney(propLoanOffer, `Property Collateral Loan (${chosenProp.address})`);
      updateState((prev) => ({
        ...prev,
        collateralLoans: [
          ...(prev.collateralLoans || []),
          {
            id: `cl_prop_${Date.now()}`,
            collateralType: 'property',
            collateralLabel: chosenProp.address,
            collateralRefId: chosenProp.propertyId,
            principal: propLoanOffer,
            remaining: totalRepay,
            annualRatePct: rate,
            weeklyEmi: emi,
            weeksTotal: weeks,
            weeksPaid: 0,
            startDay: prev.day,
          },
        ],
      }));
      pushToast(`🏠 Approved £${propLoanOffer.toLocaleString()} Property Loan @ ${rate}%! Weekly EMI: £${emi}.`, 'green', '🏦');
    }
  };

  const prepayCollateralLoan = (loanId: string) => {
    const cl = (state.collateralLoans || []).find((l) => l.id === loanId);
    if (!cl) return;
    if (!adjustMoney(-cl.remaining, `Full Prepayment: ${cl.collateralLabel}`)) return;
    updateState((prev) => ({
      ...prev,
      creditScore: Math.min(999, prev.creditScore + 20),
      collateralLoans: (prev.collateralLoans || []).filter((l) => l.id !== loanId),
    }));
    pushToast(`Cleared ${cl.collateralLabel} loan early! Credit Score +20.`, 'green', '✅');
  };

  return (
    <div className="space-y-3">
      {/* Credit Eligibility & KYC Banner */}
      <div className="rounded-2xl bg-[#1e3a5f] text-white p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase text-sky-200">Mortgage Pre-Approval</div>
            <div className="text-lg font-black font-mono">Up to £{maxEligibleMortgage.toLocaleString()}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-sky-200 font-bold">Credit Score</div>
            <div className="text-base font-black text-amber-300">{state.creditScore} / 999</div>
          </div>
        </div>
        <div className="flex items-center justify-between pt-1.5 border-t border-white/15 text-[10px]">
          <span className="flex items-center gap-1 font-bold">
            {kycVerified ? (
              <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> KYC ID Verified</>
            ) : (
              <><AlertTriangle className="w-3.5 h-3.5 text-amber-300" /> KYC Required (Open ID Wallet)</>
            )}
          </span>
          <span className="font-black text-emerald-300">Rate: {apr}% APR</span>
        </div>
        {!kycVerified && onOpenApp && (
          <button
            onClick={() => onOpenApp('id_wallet')}
            className="w-full py-1.5 rounded-lg bg-amber-400 text-stone-950 text-[10px] font-black cursor-pointer"
          >
            Complete KYC in ID Wallet →
          </button>
        )}
      </div>

      {/* Interactive Amortization & EMI Calculator */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
        <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
          <Landmark className="w-3.5 h-3.5 text-[#1e3a5f]" /> Amortization &amp; EMI Schedule
        </div>
        <div>
          <div className="flex justify-between text-[11px] font-bold text-stone-600">
            <span>Property Price</span>
            <span>£{mortPrice.toLocaleString()}</span>
          </div>
          <input type="range" min={95000} max={950000} step={15000} value={mortPrice} onChange={(e) => setMortPrice(Number(e.target.value))} className="w-full accent-[#22543d]" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[10px] font-bold text-stone-600">
              <span>Deposit</span><span>{mortDepPct}%</span>
            </div>
            <input type="range" min={10} max={50} step={5} value={mortDepPct} onChange={(e) => setMortDepPct(Number(e.target.value))} className="w-full accent-[#22543d]" />
          </div>
          <div>
            <div className="flex justify-between text-[10px] font-bold text-stone-600">
              <span>Term</span><span>{tenureYears} yrs</span>
            </div>
            <input type="range" min={5} max={30} step={5} value={tenureYears} onChange={(e) => setTenureYears(Number(e.target.value))} className="w-full accent-[#22543d]" />
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 space-y-1 text-[11px]">
          <div className="flex justify-between font-bold text-stone-700">
            <span>Weekly EMI ({apr}% APR)</span>
            <span className="text-emerald-900 font-black font-mono">£{weeklyEmi.toFixed(2)}/wk</span>
          </div>
          <div className="flex justify-between text-[10px] text-stone-600">
            <span>Loan Principal</span><span>£{loanPrincipal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-[10px] text-stone-600">
            <span>Total Interest ({tenureYears}y)</span><span>£{totalInterest.toLocaleString()}</span>
          </div>
          <div className="h-2 rounded-full bg-emerald-200 overflow-hidden flex mt-1">
            <div className="bg-emerald-700 h-full" style={{ width: `${Math.round((loanPrincipal / Math.max(1, totalPayable)) * 100)}%` }} />
            <div className="bg-amber-500 h-full flex-1" />
          </div>
          <div className="flex justify-between text-[9px] font-bold text-stone-500">
            <span>■ Principal ({Math.round((loanPrincipal / Math.max(1, totalPayable)) * 100)}%)</span>
            <span>■ Interest ({Math.round((totalInterest / Math.max(1, totalPayable)) * 100)}%)</span>
          </div>
        </div>
      </div>

      {/* Asset-Backed Collateral Loans */}
      <div className="rounded-2xl bg-white border border-stone-200 p-3 space-y-2.5">
        <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-amber-600" /> Asset-Backed Collateral Loans
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => setCollateralSource('gold')}
            className={`py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
              collateralSource === 'gold' ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            🪙 Pledge Gold (80% LTV)
          </button>
          <button
            onClick={() => setCollateralSource('property')}
            className={`py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
              collateralSource === 'property' ? 'bg-[#1e3a5f] text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            🏠 Pledge Property (55% LTV)
          </button>
        </div>

        {collateralSource === 'gold' ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] space-y-1">
            <div className="flex justify-between font-bold text-amber-950">
              <span>Vault Gold ({(state.goldHoldingsGrams ?? 0).toFixed(1)}g)</span>
              <span>Val {formatGBP(goldVal)}</span>
            </div>
            <div className="flex justify-between font-black text-amber-900">
              <span>Eligible Instant Loan @ 6.5%</span>
              <span>£{goldLoanOffer.toLocaleString()}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5 text-[11px] space-y-1.5">
            {state.ownedProperties.length === 0 ? (
              <div className="text-stone-600 font-semibold">Buy a home or shop in Hopkins first to pledge property deeds.</div>
            ) : (
              <>
                <select
                  value={chosenProp?.propertyId || ''}
                  onChange={(e) => setSelectedPropId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-bold"
                >
                  {state.ownedProperties.map((p) => (
                    <option key={p.propertyId} value={p.propertyId}>
                      {p.address} (£{p.value.toLocaleString()})
                    </option>
                  ))}
                </select>
                <div className="flex justify-between font-black text-blue-950">
                  <span>Eligible Equity Loan @ 4.9%</span>
                  <span>{propAlreadyPledged ? 'Already Pledged' : `£${propLoanOffer.toLocaleString()}`}</span>
                </div>
              </>
            )}
          </div>
        )}

        <button
          onClick={takeCollateralLoan}
          className="w-full py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#162c48] text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Draw Collateral Loan
        </button>

        {(state.collateralLoans || []).length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-stone-200">
            <div className="text-[10px] font-black uppercase text-stone-500">Active Collateral Loans</div>
            {(state.collateralLoans || []).map((cl) => (
              <div key={cl.id} className="rounded-xl bg-stone-50 border border-stone-200 p-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-black text-stone-900">{cl.collateralLabel}</div>
                  <div className="text-[10px] text-stone-500">
                    Rem: {formatGBP(cl.remaining)} · EMI £{cl.weeklyEmi}/wk ({cl.weeksPaid}/{cl.weeksTotal}w)
                  </div>
                </div>
                <button
                  onClick={() => prepayCollateralLoan(cl.id)}
                  className="px-2 py-1 rounded-lg bg-emerald-700 text-white text-[10px] font-black cursor-pointer shrink-0"
                >
                  Pay Off
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
