import React, { useMemo, useState } from 'react';
import { Check, CreditCard, ShieldCheck, Smartphone, Tag, Wallet, X, Zap } from 'lucide-react';
import { GameState, PaymentMethod } from '../types/game';
import { COUPON_CODES, CouponCodeDef, evaluateCoupon } from '../data/systemsData';
import { CREDIT_CARDS } from '../data/extendedData';

export interface PaymentGatewayModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  appId: CouponCodeDef['apps'][number];
  subtotal: number;
  extraLineItems?: { label: string; amount: number }[];
  state: GameState;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  onSuccess: (method: PaymentMethod, finalPaid: number, couponCode?: string) => void;
  onClose: () => void;
}

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  open,
  title,
  subtitle,
  appId,
  subtotal,
  extraLineItems = [],
  state,
  payWithMethod,
  onSuccess,
  onClose,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(() =>
    state.creditCards?.obsidian_infinity?.unlocked ? 'obsidian_infinity' : 'upi'
  );
  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [couponErr, setCouponErr] = useState<string | null>(null);
  const [showCoupons, setShowCoupons] = useState(false);

  const extraSum = useMemo(() => extraLineItems.reduce((a, b) => a + b.amount, 0), [extraLineItems]);
  const grossTotal = Math.round((subtotal + extraSum) * 100) / 100;

  const couponEval = useMemo(() => {
    if (!appliedCode) return { valid: false, discount: 0 };
    return evaluateCoupon(appliedCode, appId, subtotal, state.creditScore);
  }, [appliedCode, appId, subtotal, state.creditScore]);

  const discount = couponEval.valid ? couponEval.discount : 0;
  const finalAmount = Math.max(0, Math.round((grossTotal - discount) * 100) / 100);

  const applicableCoupons = useMemo(
    () => COUPON_CODES.filter((c) => c.apps.includes('all') || c.apps.includes(appId)),
    [appId]
  );

  if (!open) return null;

  const handleApplyCoupon = (rawCode?: string) => {
    const code = (rawCode ?? couponInput).trim().toUpperCase();
    const res = evaluateCoupon(code, appId, subtotal, state.creditScore);
    if (!res.valid) {
      setCouponErr(res.reason || 'Cannot apply coupon');
      setAppliedCode(null);
      return;
    }
    setCouponErr(null);
    setCouponInput(code);
    setAppliedCode(code);
    setShowCoupons(false);
  };

  const handleConfirm = () => {
    const label = appliedCode ? `${title} (Coupon ${appliedCode})` : title;
    if (finalAmount <= 0) {
      onSuccess(selectedMethod, 0, appliedCode || undefined);
      onClose();
      return;
    }
    const ok = payWithMethod(finalAmount, label, selectedMethod);
    if (ok) {
      onSuccess(selectedMethod, finalAmount, appliedCode || undefined);
      onClose();
    }
  };

  const mainSavings = state.savingsPots.find((p) => p.id === 'main_savings')?.balance || 0;
  const unpaidPayLater = (state.payLaterTabs || []).filter((t) => !t.paid).reduce((a, t) => a + t.amount, 0);
  const unlockedCards = CREDIT_CARDS.filter((c) => state.creditCards?.[c.id]?.unlocked);

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 p-3">
      <div className="w-full max-w-md rounded-3xl bg-[#faf8f4] border border-[#e3dccf] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#18221e] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
              <ShieldCheck size={13} /> KettlePay Secure Checkout
            </div>
            <div className="text-base font-bold mt-0.5 leading-tight">{title}</div>
            {subtitle && <div className="text-xs text-slate-300 mt-0.5">{subtitle}</div>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
            aria-label="Close checkout"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-4">
          {/* Bill Breakdown */}
          <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Item subtotal</span>
              <span className="font-semibold text-slate-900">£{subtotal.toFixed(2)}</span>
            </div>
            {extraLineItems.map((li, i) => (
              <div key={i} className="flex justify-between text-slate-600">
                <span>{li.label}</span>
                <span className="font-semibold text-slate-900">
                  {li.amount === 0 ? 'FREE' : `£${li.amount.toFixed(2)}`}
                </span>
              </div>
            ))}
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Coupon ({appliedCode})</span>
                <span>−£{discount.toFixed(2)}</span>
              </div>
            )}
            <div className="border-t border-[#ece7dd] pt-2 mt-1 flex justify-between items-baseline">
              <span className="font-bold text-slate-800 text-sm">Total Payable</span>
              <span className="font-black text-lg text-[#18221e]">
                {state.sandbox.freeShopping ? '£0.00 (Sandbox)' : `£${finalAmount.toFixed(2)}`}
              </span>
            </div>
          </div>

          {/* Coupon Code Section */}
          <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Tag size={14} className="text-emerald-700" /> Apply Coupon Code
              </div>
              <button
                onClick={() => setShowCoupons((v) => !v)}
                className="text-[11px] font-bold text-emerald-700 hover:underline"
              >
                {showCoupons ? 'Hide Offers' : `View ${applicableCoupons.length} Coupons`}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. WELCOME20)"
                className="flex-1 rounded-xl border border-[#dcd5c8] bg-[#faf8f4] px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-800 outline-none focus:border-emerald-600"
              />
              {appliedCode ? (
                <button
                  onClick={() => {
                    setAppliedCode(null);
                    setCouponInput('');
                    setCouponErr(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                >
                  Remove
                </button>
              ) : (
                <button
                  onClick={() => handleApplyCoupon()}
                  className="px-4 py-2 rounded-xl bg-[#1f4d3a] text-white text-xs font-bold hover:bg-[#183d2e]"
                >
                  Apply
                </button>
              )}
            </div>
            {couponErr && <div className="text-[11px] font-semibold text-rose-600">{couponErr}</div>}
            {appliedCode && discount > 0 && (
              <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                <Check size={13} /> Saved £{discount.toFixed(2)} with {appliedCode}!
              </div>
            )}

            {showCoupons && (
              <div className="space-y-1.5 pt-1 border-t border-[#eee9df]">
                {applicableCoupons.map((c) => {
                  const check = evaluateCoupon(c.code, appId, subtotal, state.creditScore);
                  return (
                    <div
                      key={c.code}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#faf8f4] border border-[#e7e1d6]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                            {c.code}
                          </span>
                          <span className="text-xs font-bold text-slate-800 truncate">{c.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{c.description}</div>
                      </div>
                      <button
                        disabled={!check.valid}
                        onClick={() => handleApplyCoupon(c.code)}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                          check.valid
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {check.valid ? `Save £${check.discount.toFixed(2)}` : 'Locked'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 px-0.5">Choose Payment Method</div>

            {/* KettleUPI */}
            <button
              onClick={() => setSelectedMethod('upi')}
              className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                selectedMethod === 'upi'
                  ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                  : 'border-[#e5dfd3] bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                  <Zap size={17} />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">KettleUPI · Instant 2% Cashback</div>
                  <div className="text-[11px] text-slate-500">
                    {state.upiId} · Bal £{state.cash.toFixed(2)}
                  </div>
                </div>
              </div>
              {selectedMethod === 'upi' && <Check size={16} className="text-emerald-700" />}
            </button>

            {/* Current Account */}
            <button
              onClick={() => setSelectedMethod('cash')}
              className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                selectedMethod === 'cash'
                  ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                  : 'border-[#e5dfd3] bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center">
                  <Wallet size={17} />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Kindlewick Current Account</div>
                  <div className="text-[11px] text-slate-500">Available: £{state.cash.toFixed(2)}</div>
                </div>
              </div>
              {selectedMethod === 'cash' && <Check size={16} className="text-emerald-700" />}
            </button>

            {/* Savings Account */}
            <button
              onClick={() => setSelectedMethod('savings')}
              className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                selectedMethod === 'savings'
                  ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                  : 'border-[#e5dfd3] bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
                  <Smartphone size={17} />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Savings Pot + Current</div>
                  <div className="text-[11px] text-slate-500">Savings: £{mainSavings.toFixed(2)}</div>
                </div>
              </div>
              {selectedMethod === 'savings' && <Check size={16} className="text-emerald-700" />}
            </button>

            {/* Unlocked Credit Cards */}
            {unlockedCards.map((card) => {
              const acc = state.creditCards[card.id];
              const isInf = card.id === 'obsidian_infinity';
              return (
                <button
                  key={card.id}
                  onClick={() => setSelectedMethod(card.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                    selectedMethod === card.id
                      ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                      : 'border-[#e5dfd3] bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl text-white flex items-center justify-center"
                      style={{ background: card.gradient }}
                    >
                      <CreditCard size={17} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {card.name} ({card.cashbackPct}% back)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isInf
                          ? '∞ Unlimited Spend Active'
                          : `Used £${acc.balance.toFixed(0)} / £${acc.limit.toLocaleString()}`}
                      </div>
                    </div>
                  </div>
                  {selectedMethod === card.id && <Check size={16} className="text-emerald-700" />}
                </button>
              );
            })}

            {/* PayLater */}
            <button
              onClick={() => setSelectedMethod('paylater')}
              className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition ${
                selectedMethod === 'paylater'
                  ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                  : 'border-[#e5dfd3] bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white flex items-center justify-center text-xs font-black">
                  7D
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">KettlePay Later (0% for 7 days)</div>
                  <div className="text-[11px] text-slate-500">
                    Remaining credit: £{Math.max(0, 250 - unpaidPayLater).toFixed(2)} / £250
                  </div>
                </div>
              </div>
              {selectedMethod === 'paylater' && <Check size={16} className="text-emerald-700" />}
            </button>
          </div>
        </div>

        {/* Footer Confirm */}
        <div className="p-4 bg-white border-t border-[#e5dfd3]">
          <button
            onClick={handleConfirm}
            className="w-full py-3.5 rounded-2xl bg-[#1f4d3a] hover:bg-[#173b2c] text-white font-bold text-sm shadow-md transition active:scale-[0.99]"
          >
            Pay {state.sandbox.freeShopping ? '£0.00' : `£${finalAmount.toFixed(2)}`} Now
          </button>
        </div>
      </div>
    </div>
  );
};
