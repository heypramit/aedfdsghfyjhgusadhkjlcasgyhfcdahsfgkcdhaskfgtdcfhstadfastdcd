import React, { useState } from 'react';
import { Store, Package, Palette, Users, Landmark, Megaphone, Star, Check, Plus, PartyPopper, AlertTriangle, HandCoins, Sparkles, Clock } from 'lucide-react';
import { GameState, PlayerBusiness } from '../types/game';
import { BUSINESS_TRADES, formatGBP } from '../data/worldData';
import { soundEngine } from '../audio/soundEngine';

const BUSINESS_DILEMMAS: NonNullable<PlayerBusiness['activeEvent']>[] = [
  {
    type: 'viral_rush',
    title: 'Viral Local Video Queue!',
    description: 'A Kindlewick student filmed your shopfront and the queue is snaking down the High Street!',
    reward: 45,
    options: [
      { label: 'Hand Out Free Tasters (£18)', cost: 18, cashReward: 58, reputationDelta: 0.2, awarenessDelta: 14, moraleDelta: 6, outcomeText: 'The crowd went wild! Big takings and rave word-of-mouth.' },
      { label: 'Serve Normal Speed (Free)', cost: 0, cashReward: 24, reputationDelta: 0.05, awarenessDelta: 6, moraleDelta: -4, outcomeText: 'Steady rush cleared safely, though a few folks drifted off.' },
    ],
  },
  {
    type: 'supplier_shortage',
    title: 'Wholesale Van Delayed!',
    description: 'Roadworks on Mill Road held up your morning wholesaler — key ingredients are running low.',
    reward: 0,
    options: [
      { label: 'Emergency Restock Locally (£32)', cost: 32, cashReward: 15, reputationDelta: 0.15, moraleDelta: 6, outcomeText: 'Full menu saved! Customers praised your reliability.' },
      { label: 'Run Half-Menu Specials Today', cost: 0, cashReward: 0, reputationDelta: -0.1, moraleDelta: -5, outcomeText: 'Saved cash, though a couple of regulars missed their favourite.' },
    ],
  },
  {
    type: 'vip_catering',
    title: 'Town Hall VIP Catering Order!',
    description: 'The Mayor’s office rang asking for a last-minute tray for 25 councillors this afternoon.',
    reward: 115,
    options: [
      { label: 'Accept & Rally the Team (£22 prep)', cost: 22, cashReward: 125, reputationDelta: 0.25, awarenessDelta: 12, moraleDelta: -6, outcomeText: 'Councillors loved it! Paid £125 and mentioned you in the Gazette.' },
      { label: 'Decline Politely to Protect Team', cost: 0, cashReward: 0, reputationDelta: 0, moraleDelta: 10, outcomeText: 'Your staff thanked you for not burning them out.' },
    ],
  },
  {
    type: 'hygiene_inspector',
    title: 'Surprise Council Hygiene Check!',
    description: 'Kindlewick Borough’s environmental officer just stepped through the door with a clipboard.',
    reward: 0,
    options: [
      { label: 'Deep-Clean & Show Logs (£15 supplies)', cost: 15, cashReward: 0, reputationDelta: 0.2, awarenessDelta: 8, moraleDelta: 4, outcomeText: 'Awarded a gleaming 5-Star Food Hygiene sticker for the window!' },
      { label: 'Let Them Inspect As-Is', cost: 0, cashReward: 0, reputationDelta: -0.15, moraleDelta: -4, outcomeText: 'Passed with 3 stars — inspector advised a tighter cleaning rota.' },
    ],
  },
  {
    type: 'rival_price_war',
    title: 'High Street Rival Cuts Prices!',
    description: 'A chain pop-up across the road slashed prices by 20% to steal lunchtime footfall.',
    reward: 35,
    options: [
      { label: 'Launch Local Loyalty Deal (£24)', cost: 24, cashReward: 48, reputationDelta: 0.15, awarenessDelta: 12, moraleDelta: 5, outcomeText: 'Kindlewick locals rallied behind an independent shop!' },
      { label: 'Hold Firm on Craft Quality', cost: 0, cashReward: 12, reputationDelta: 0.1, moraleDelta: 4, outcomeText: 'Your regulars stayed loyal — quality speaks for itself.' },
    ],
  },
  {
    type: 'staff_raise',
    title: 'Weekend Rush Bonus Request',
    description: 'Your team worked flat-out all week and asked if there’s a little bonus in the till.',
    reward: 0,
    options: [
      { label: 'Share £25 Team Bonus', cost: 25, cashReward: 0, reputationDelta: 0.1, moraleDelta: 22, outcomeText: 'Huge smiles behind the counter — service speed & loyalty jumped!' },
      { label: 'Promise Staff Party Soon', cost: 0, cashReward: 0, reputationDelta: 0, moraleDelta: 5, outcomeText: 'They nodded warmly — don’t forget to throw a party in Staff!' },
    ],
  },
];

interface BusinessAppsProps {
  appId: string;
  state: GameState;
  updateState: (fn: (prev: GameState) => GameState) => void;
  adjustMoney: (delta: number, label: string, fromSavings?: boolean) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  onOpenShopfrontWizard: () => void;
}

const APPLICANT_POOL = [
  { name: 'Marek Kowalski', address: '14 Church Lane', trait: 'Quick on the till', skill: 78, wagePerHour: 8.5, answer: 'I ran the weekend café counter in Pendlebridge — rush hour doesn’t rattle me.' },
  { name: 'Chloe Henderson', address: '6 Mill Road', trait: 'Friendly with regulars', skill: 72, wagePerHour: 8.0, answer: 'Half of Kindlewick already knows me! Regulars come back for a warm hello.' },
  { name: 'Tariq Mahmood', address: '19 Station Road', trait: 'Spotless hygiene', skill: 85, wagePerHour: 9.2, answer: 'I keep my workspace gleaming — the council inspector will give us five stars.' },
  { name: 'Dr. Fiona Grant (Pharmacist)', address: '3 Kettle Meadows', trait: 'Licensed Pharmacist', skill: 95, wagePerHour: 14.5, answer: 'Fully registered — happy to cover dispensing and sign off prescriptions.' },
];

export const BusinessApps: React.FC<BusinessAppsProps> = ({
  appId,
  state,
  updateState,
  adjustMoney,
  pushToast,
  onOpenShopfrontWizard,
}) => {
  const biz = state.business;
  const [mixHex, setMixHex] = useState('#2b6cb0');
  const [transferAmt, setTransferAmt] = useState(50);

  if (!biz) {
    return (
      <div className="p-5 text-center space-y-3 text-sm text-[#4b5563]">
        <Store className="w-10 h-10 text-[#22543d] mx-auto" />
        <p className="font-extrabold text-[#1a1f24]">No business open yet</p>
        <p className="text-xs">Head to Hopkins → Business premises to launch a Bubble Tea shop, Pizzeria, Florist, or Pharmacy!</p>
      </div>
    );
  }

  const tradeDef = BUSINESS_TRADES[biz.trade];

  // 1. SHOP OVERVIEW APP
  if (appId === 'biz_shop') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-extrabold text-base text-[#1a1f24]">{biz.shopfront.name}</p>
              <p className="text-xs text-[#64748b]">{tradeDef.label} · {biz.premises.replace('_', ' ')}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${biz.isOpen ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>
              {biz.isOpen ? 'OPEN' : 'CLOSED'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="bg-[#f7f4eb] rounded-xl p-2">
              <p className="text-[10px] font-bold text-[#64748b]">Reputation</p>
              <p className="font-extrabold text-[#b45309]">{biz.reputation.toFixed(1)}★</p>
            </div>
            <div className="bg-[#f7f4eb] rounded-xl p-2">
              <p className="text-[10px] font-bold text-[#64748b]">Awareness</p>
              <p className="font-extrabold text-[#1e3a5f]">{biz.awareness}%</p>
            </div>
            <div className="bg-[#f7f4eb] rounded-xl p-2">
              <p className="text-[10px] font-bold text-[#64748b]">Regulars</p>
              <p className="font-extrabold text-[#22543d]">{biz.regulars}</p>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playClick();
            updateState((prev) => prev.business ? { ...prev, business: { ...prev.business, isOpen: !prev.business.isOpen } } : prev);
          }}
          className={`w-full py-3 rounded-xl font-extrabold text-white cursor-pointer ${biz.isOpen ? 'bg-[#c9332b]' : 'bg-[#22543d]'}`}
        >
          {biz.isOpen ? 'Close shop for now' : 'Open shop doors'}
        </button>

        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
          <p className="text-xs font-extrabold uppercase text-[#525b66]">Pricing tier</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(['Budget', 'Fair', 'Premium'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => updateState((prev) => prev.business ? { ...prev, business: { ...prev.business, priceLevel: lvl } } : prev)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  biz.priceLevel === lvl ? 'bg-[#22543d] text-white border-[#22543d]' : 'bg-[#f7f4eb] border-[#d6cfc0]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Active Business Situation / Dilemma Card */}
        {biz.activeEvent ? (
          <div className="bg-[#fffbeb] rounded-2xl p-4 border-2 border-[#f59e0b]/60 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#b45309]">Live Shop Situation</p>
                <p className="font-extrabold text-[#1a1f24]">{biz.activeEvent.title}</p>
                <p className="text-xs text-[#4b5563] mt-0.5">{biz.activeEvent.description}</p>
              </div>
            </div>
            <div className="space-y-1.5 pt-1">
              {(biz.activeEvent.options || []).map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    const cost = state.sandbox.freeShopping ? 0 : opt.cost || 0;
                    if (cost > 0 && biz.account < cost) {
                      pushToast(`Need ${formatGBP(cost)} in shop bank for that choice!`, 'red', '🏪');
                      return;
                    }
                    soundEngine.playCashRegister();
                    updateState((prev) => {
                      if (!prev.business) return prev;
                      const netDelta = (opt.cashReward || 0) - cost;
                      return {
                        ...prev,
                        business: {
                          ...prev.business,
                          account: Math.round((prev.business.account + netDelta) * 100) / 100,
                          weeklyTakings: Math.round((prev.business.weeklyTakings + (opt.cashReward || 0)) * 100) / 100,
                          reputation: Math.max(1, Math.min(5, Math.round((prev.business.reputation + (opt.reputationDelta || 0)) * 10) / 10)),
                          awareness: Math.max(0, Math.min(100, prev.business.awareness + (opt.awarenessDelta || 0))),
                          hygiene: opt.outcomeText.includes('5-Star') ? 100 : prev.business.hygiene,
                          staff: prev.business.staff.map((st) => ({
                            ...st,
                            morale: Math.max(0, Math.min(100, (st.morale ?? 78) + (opt.moraleDelta || 0))),
                            loyalty: Math.max(0, Math.min(100, (st.loyalty ?? 72) + Math.round((opt.moraleDelta || 0) * 0.5))),
                          })),
                          activeEvent: null,
                        },
                      };
                    });
                    pushToast(opt.outcomeText, 'green', '🏪');
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-[#fef3c7] border border-[#d6cfc0] text-left text-xs font-extrabold text-[#1a1f24] flex items-center justify-between cursor-pointer"
                >
                  <span>{opt.label}</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#b45309] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              soundEngine.playClick();
              const picked = BUSINESS_DILEMMAS[Math.floor(Math.random() * BUSINESS_DILEMMAS.length)];
              updateState((prev) => (prev.business ? { ...prev, business: { ...prev.business, activeEvent: picked } } : prev));
            }}
            className="w-full py-2.5 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] border border-[#f59e0b]/40 text-[#92400e] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Check Today&apos;s Shop Floor Situation
          </button>
        )}

        <button
          onClick={onOpenShopfrontWizard}
          className="w-full py-3 rounded-xl bg-[#1e3a5f] text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Store className="w-4 h-4" /> Edit 3D Shopfront (5-step wizard)
        </button>
      </div>
    );
  }

  // 2. SUPPLIES APP
  if (appId === 'biz_supplies') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] flex items-center justify-between">
          <span className="text-xs font-bold text-[#525b66]">Shop bank balance</span>
          <span className="font-extrabold text-[#22543d]">{formatGBP(biz.account)}</span>
        </div>
        {tradeDef.supplies.map((sup) => (
          <div key={sup.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] flex items-center justify-between">
            <div>
              <p className="font-extrabold text-[#1a1f24]">{sup.name}</p>
              <p className="text-xs text-[#64748b]">In stock: {biz.supplies[sup.id] || 0} units</p>
            </div>
            <button
              onClick={() => {
                if (biz.account < sup.unitPrice && !state.sandbox.freeShopping) {
                  pushToast('Not enough in shop bank — transfer money in Business Money app.', 'red', '📦');
                  return;
                }
                soundEngine.playCashRegister();
                updateState((prev) =>
                  prev.business
                    ? {
                        ...prev,
                        business: {
                          ...prev.business,
                          account: state.sandbox.freeShopping ? prev.business.account : Math.round((prev.business.account - sup.unitPrice) * 100) / 100,
                          supplies: {
                            ...prev.business.supplies,
                            [sup.id]: (prev.business.supplies[sup.id] || 0) + sup.batch,
                          },
                        },
                      }
                    : prev
                );
                pushToast(`Ordered +${sup.batch} ${sup.name}!`, 'green', '📦');
              }}
              className="px-3.5 py-2 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
            >
              +{sup.batch} ({formatGBP(sup.unitPrice)})
            </button>
          </div>
        ))}
        <div className="bg-[#f7f4eb] rounded-2xl p-3 text-xs text-[#64748b] flex items-center gap-2">
          <Package className="w-4 h-4 shrink-0 text-[#22543d]" />
          Tip: Promote a staff member to Manager in Staff to enable automatic wholesale re-ordering!
        </div>
      </div>
    );
  }

  // 3. CATALOGUE APP (CUSTOM COLOUR MIXER + 1/10TH REPAINT + SECOND TILL + MARKET OUTLET)
  if (appId === 'biz_catalogue') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-3">
          <p className="font-extrabold text-[#1a1f24] flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-[#22543d]" /> Custom Colour Mixer &amp; Repaint
          </p>
          <p className="text-xs text-[#64748b]">Mix any bespoke British heritage colour and repaint your 3D shopfront at 1/10th standard fit-out price (£18).</p>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={mixHex}
              onChange={(e) => setMixHex(e.target.value)}
              className="w-12 h-10 rounded-lg border border-[#d6cfc0] cursor-pointer"
            />
            <span className="font-mono text-xs font-bold text-[#1a1f24] uppercase">{mixHex}</span>
            <button
              onClick={() => {
                if (biz.account < 18 && !state.sandbox.freeShopping) {
                  pushToast('Need £18 in the shop bank for repaint.', 'red');
                  return;
                }
                updateState((prev) =>
                  prev.business
                    ? {
                        ...prev,
                        business: {
                          ...prev.business,
                          account: state.sandbox.freeShopping ? prev.business.account : Math.round((prev.business.account - 18) * 100) / 100,
                          shopfront: { ...prev.business.shopfront, paintColor: mixHex, paintName: `Custom (${mixHex})` },
                        },
                      }
                    : prev
                );
                pushToast('Repainted your 3D shopfront in your custom mixed shade!', 'green', '🎨');
              }}
              className="ml-auto px-3.5 py-2 rounded-xl bg-[#22543d] text-white text-xs font-bold cursor-pointer"
            >
              Repaint (£18)
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] flex items-center justify-between">
          <div>
            <p className="font-extrabold text-[#1a1f24]">Second Till &amp; Counter</p>
            <p className="text-xs text-[#64748b]">Serve rush-hour queues twice as fast.</p>
          </div>
          {biz.hasSecondTill ? (
            <span className="text-xs font-extrabold text-[#22543d] flex items-center gap-1"><Check className="w-4 h-4" /> Fitted</span>
          ) : (
            <button
              onClick={() => {
                if (biz.account < 180 && !state.sandbox.freeShopping) { pushToast('Need £180 in shop bank.', 'red'); return; }
                updateState((prev) =>
                  prev.business
                    ? { ...prev, business: { ...prev.business, account: prev.business.account - (state.sandbox.freeShopping ? 0 : 180), hasSecondTill: true } }
                    : prev
                );
                pushToast('Second till fitted!', 'green', '🏪');
              }}
              className="px-3.5 py-2 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
            >
              £180
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] flex items-center justify-between">
          <div>
            <p className="font-extrabold text-[#1a1f24]">Saturday Market Outlet</p>
            <p className="text-xs text-[#64748b]">Add a {tradeDef.marketVehicle} in Victoria Park.</p>
          </div>
          {biz.hasMarketOutlet ? (
            <span className="text-xs font-extrabold text-[#22543d] flex items-center gap-1"><Check className="w-4 h-4" /> Active</span>
          ) : (
            <button
              onClick={() => {
                if (biz.account < 225 && !state.sandbox.freeShopping) { pushToast('Need £225 in shop bank.', 'red'); return; }
                updateState((prev) =>
                  prev.business
                    ? { ...prev, business: { ...prev.business, account: prev.business.account - (state.sandbox.freeShopping ? 0 : 225), hasMarketOutlet: true } }
                    : prev
                );
                pushToast(`${tradeDef.marketVehicle} added for Victoria Park Market!`, 'green', '🎪');
              }}
              className="px-3.5 py-2 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
            >
              £225
            </button>
          )}
        </div>
      </div>
    );
  }

  // 4. STAFF APP (WINDOW CARD, INTERVIEWS, ROTA, MANAGER, AUTO-ORDER)
  if (appId === 'biz_staff') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <button
          onClick={() => {
            const fresh = APPLICANT_POOL.filter((a) => !biz.staff.some((s) => s.name === a.name)).map((a, idx) => ({
              ...a,
              id: `app_${Date.now()}_${idx}`,
              interviewDone: false,
            }));
            updateState((prev) =>
              prev.business ? { ...prev, business: { ...prev.business, windowCardUp: true, applicants: fresh } } : prev
            );
            pushToast('Put a "Staff Wanted" card in the window — locals have applied!', 'green', '👥');
          }}
          className="w-full py-3 rounded-xl bg-[#1e3a5f] text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Put &ldquo;Staff Wanted&rdquo; card in window
        </button>

        {/* Applicants */}
        {biz.applicants.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase text-[#525b66]">Applicants</p>
            {biz.applicants.map((ap) => (
              <div key={ap.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-extrabold text-[#1a1f24]">{ap.name}</p>
                    <p className="text-xs text-[#64748b]">{ap.address} · {ap.trait}</p>
                  </div>
                  <span className="text-xs font-bold text-[#22543d]">{formatGBP(ap.wagePerHour)}/hr</span>
                </div>
                {ap.interviewDone && (
                  <p className="text-xs italic bg-[#f7f4eb] p-2 rounded-lg text-[#374151]">&ldquo;{ap.answer}&rdquo;</p>
                )}
                <div className="flex gap-2">
                  {!ap.interviewDone && (
                    <button
                      onClick={() =>
                        updateState((prev) =>
                          prev.business
                            ? {
                                ...prev,
                                business: {
                                  ...prev.business,
                                  applicants: prev.business.applicants.map((x) => (x.id === ap.id ? { ...x, interviewDone: true } : x)),
                                },
                              }
                            : prev
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg bg-[#ebe5d8] font-bold text-xs cursor-pointer"
                    >
                      Interview
                    </button>
                  )}
                  <button
                    onClick={() => {
                      updateState((prev) =>
                        prev.business
                          ? {
                              ...prev,
                              business: {
                                ...prev.business,
                                applicants: prev.business.applicants.filter((x) => x.id !== ap.id),
                                staff: [
                                  ...prev.business.staff,
                                  {
                                    id: `st_${Date.now()}`,
                                    name: ap.name,
                                    address: ap.address,
                                    startedDay: prev.day,
                                    trait: ap.trait,
                                    skill: ap.skill,
                                    wagePerHour: ap.wagePerHour,
                                    hoursWorkedWeek: 0,
                                    owed: 0,
                                    onRota: true,
                                    isManager: false,
                                    autoOrder: false,
                                    isSpecialist: ap.trait.includes('Pharmacist'),
                                    morale: 80,
                                    loyalty: 75,
                                  },
                                ],
                              },
                            }
                          : prev
                      );
                      pushToast(`Hired ${ap.name}! They're on the rota now.`, 'green', '🤝');
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-[#22543d] text-white font-bold text-xs cursor-pointer"
                  >
                    Hire
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Manual Payroll & Late Payday Negotiation */}
        {biz.staff.length > 0 && (() => {
          const totalOwed = Math.round(biz.staff.reduce((sum, s) => sum + s.owed, 0) * 100) / 100;
          const avgMorale = Math.round(biz.staff.reduce((sum, s) => sum + (s.morale ?? 78), 0) / biz.staff.length);
          return (
            <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase text-[#525b66] flex items-center gap-1.5">
                  <HandCoins className="w-4 h-4 text-[#22543d]" /> Payroll &amp; Morale
                </p>
                <span className="text-xs font-extrabold text-[#1a1f24]">
                  Shop Bank: {formatGBP(biz.account)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-[#f7f4eb] rounded-xl p-2">
                  <p className="text-[10px] font-bold text-[#64748b]">Wages Owed</p>
                  <p className={`font-extrabold text-sm ${totalOwed > 0 ? 'text-[#b45309]' : 'text-[#22543d]'}`}>
                    {formatGBP(totalOwed)}
                  </p>
                </div>
                <div className="bg-[#f7f4eb] rounded-xl p-2">
                  <p className="text-[10px] font-bold text-[#64748b]">Team Morale</p>
                  <p className={`font-extrabold text-sm ${avgMorale < 45 ? 'text-[#c9332b]' : 'text-[#22543d]'}`}>
                    {avgMorale}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const payAmt = totalOwed > 0 ? totalOwed : 15 * biz.staff.length;
                    const isBonus = totalOwed <= 0;
                    if (!state.sandbox.freeShopping && biz.account < payAmt) {
                      pushToast(`Shop bank only has ${formatGBP(biz.account)} — transfer funds or ask for a Late Payday!`, 'red', '💷');
                      return;
                    }
                    soundEngine.playCashRegister();
                    updateState((prev) =>
                      prev.business
                        ? {
                            ...prev,
                            business: {
                              ...prev.business,
                              account: state.sandbox.freeShopping
                                ? prev.business.account
                                : Math.round((prev.business.account - payAmt) * 100) / 100,
                              staff: prev.business.staff.map((x) => ({
                                ...x,
                                owed: 0,
                                latePaydayAgreed: false,
                                latePaydayDueDay: undefined,
                                morale: Math.min(100, (x.morale ?? 78) + (isBonus ? 14 : 9)),
                                loyalty: Math.min(100, (x.loyalty ?? 72) + (isBonus ? 10 : 7)),
                              })),
                            },
                          }
                        : prev
                    );
                    pushToast(
                      isBonus
                        ? `Paid £15 spot bonus to each staff member (${formatGBP(payAmt)} total)! Morale soared.`
                        : `Paid all staff wages manually (${formatGBP(payAmt)})! Morale & loyalty boosted.`,
                      'green',
                      '💷'
                    );
                  }}
                  className="py-2 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
                >
                  {totalOwed > 0 ? `Pay Wages (${formatGBP(totalOwed)})` : `Spot Bonus (£${15 * biz.staff.length})`}
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    let agreedCount = 0;
                    let walkedOutNames: string[] = [];
                    updateState((prev) => {
                      if (!prev.business) return prev;
                      const nextStaff = prev.business.staff
                        .map((st) => {
                          const morale = st.morale ?? 78;
                          const loyalty = st.loyalty ?? 72;
                          if (morale < 35 && loyalty < 45) {
                            walkedOutNames.push(st.name);
                            return null;
                          }
                          if (loyalty >= 60 || morale >= 55) {
                            agreedCount += 1;
                            return {
                              ...st,
                              owed: Math.round((Math.max(st.owed, 18) * 1.1) * 100) / 100,
                              latePaydayAgreed: true,
                              latePaydayDueDay: prev.day + 3,
                              morale: Math.max(20, morale - 6),
                              loyalty: Math.min(100, loyalty + 3),
                            };
                          }
                          return {
                            ...st,
                            morale: Math.max(15, morale - 16),
                            loyalty: Math.max(10, loyalty - 10),
                          };
                        })
                        .filter((x): x is NonNullable<typeof x> => x !== null);
                      return { ...prev, business: { ...prev.business, staff: nextStaff } };
                    });
                    if (walkedOutNames.length > 0) {
                      pushToast(`${walkedOutNames.join(', ')} quit over unpaid wages!`, 'red', '⚠️');
                    } else if (agreedCount > 0) {
                      pushToast(`${agreedCount} staff agreed to a 3-day Late Payday (+10% thank-you bonus)!`, 'green', '🤝');
                    } else {
                      pushToast('Staff grumbled about late pay — morale dropped! Throw a party or pay soon.', 'red', '😟');
                    }
                  }}
                  className="py-2 rounded-xl bg-[#fef3c7] border border-[#f59e0b]/40 text-[#92400e] text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" /> Ask Late Payday
                </button>
              </div>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  updateState((prev) =>
                    prev.business
                      ? {
                          ...prev,
                          business: {
                            ...prev.business,
                            weeklyTakings: Math.round((prev.business.weeklyTakings + prev.business.staff.filter((s) => s.onRota).length * 26) * 100) / 100,
                            account: Math.round((prev.business.account + prev.business.staff.filter((s) => s.onRota).length * 26) * 100) / 100,
                            staff: prev.business.staff.map((st) =>
                              st.onRota
                                ? {
                                    ...st,
                                    hoursWorkedWeek: st.hoursWorkedWeek + 2,
                                    owed: Math.round((st.owed + st.wagePerHour * 2) * 100) / 100,
                                    morale: Math.max(20, (st.morale ?? 78) - 3),
                                  }
                                : st
                            ),
                          },
                        }
                      : prev
                  );
                  pushToast('On-rota team completed a 2-hour counter shift! Takings banked & wages logged.', 'green', '🧾');
                }}
                className="w-full py-1.5 rounded-lg bg-[#ebe5d8] hover:bg-[#e0d8c6] text-[#1f2937] text-[11px] font-bold cursor-pointer"
              >
                Run 2h Staff Shift (+£26/staff takings · logs wages)
              </button>
            </div>
          );
        })()}

        {/* Throw Staff Party Section */}
        {biz.staff.length > 0 && (
          <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
            <p className="text-xs font-extrabold uppercase text-[#525b66] flex items-center gap-1.5">
              <PartyPopper className="w-4 h-4 text-[#db2777]" /> Throw a Staff Party
            </p>
            <p className="text-[11px] text-[#64748b]">
              Boost team morale, loyalty &amp; shop reputation with a night out!
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'Pizza Night', cost: 35, morale: 16, loyalty: 8, rep: 0 },
                { label: 'Red Lion Pub', cost: 85, morale: 28, loyalty: 15, rep: 0.1 },
                { label: 'Coast Retreat', cost: 190, morale: 100, loyalty: 25, rep: 0.2 },
              ].map((party) => (
                <button
                  key={party.label}
                  onClick={() => {
                    if (!state.sandbox.freeShopping && biz.account < party.cost) {
                      pushToast(`Need £${party.cost} in shop bank for ${party.label}.`, 'red', '🎉');
                      return;
                    }
                    soundEngine.playCashRegister();
                    updateState((prev) =>
                      prev.business
                        ? {
                            ...prev,
                            happiness: Math.min(100, prev.happiness + 10),
                            stress: Math.max(0, prev.stress - 10),
                            business: {
                              ...prev.business,
                              account: state.sandbox.freeShopping
                                ? prev.business.account
                                : Math.round((prev.business.account - party.cost) * 100) / 100,
                              reputation: Math.min(5, Math.round((prev.business.reputation + party.rep) * 10) / 10),
                              lastPartyDay: prev.day,
                              staff: prev.business.staff.map((st) => ({
                                ...st,
                                morale: party.morale >= 100 ? 100 : Math.min(100, (st.morale ?? 78) + party.morale),
                                loyalty: Math.min(100, (st.loyalty ?? 72) + party.loyalty),
                              })),
                            },
                          }
                        : prev
                    );
                    pushToast(`Threw a legendary ${party.label}! Staff morale & loyalty rocketed!`, 'green', '🎉');
                  }}
                  className="p-2 rounded-xl bg-[#fdf2f8] hover:bg-[#fce7f3] border border-[#f9a8d4] text-center cursor-pointer"
                >
                  <p className="text-[11px] font-extrabold text-[#9d174d]">{party.label}</p>
                  <p className="text-xs font-black text-[#1a1f24] mt-0.5">£{party.cost}</p>
                  <p className="text-[9px] font-bold text-[#be185d]">+{party.morale >= 100 ? 'MAX' : party.morale} Morale</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Current team */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase text-[#525b66]">Your team ({biz.staff.length})</p>
          {biz.staff.length === 0 ? (
            <p className="text-xs text-[#64748b] bg-white p-3 rounded-xl border border-[#d6cfc0]">Just you behind the counter right now.</p>
          ) : (
            biz.staff.map((st) => {
              const morale = Math.round(st.morale ?? 78);
              const loyalty = Math.round(st.loyalty ?? 72);
              return (
                <div key={st.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-extrabold text-[#1a1f24] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#22543d]" /> {st.name} {st.isManager ? '⭐ Manager' : ''}
                      </p>
                      <p className="text-xs text-[#64748b]">{st.trait} · Skill {st.skill}% · Owed {formatGBP(st.owed)}</p>
                    </div>
                    {st.latePaydayAgreed && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#fef3c7] text-[#92400e] text-[10px] font-extrabold shrink-0">
                        Deferred · Day {st.latePaydayDueDay}
                      </span>
                    )}
                  </div>

                  {/* Morale & Loyalty Bars */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-[#64748b]">
                        <span>Morale</span>
                        <span className={morale < 45 ? 'text-[#c9332b]' : 'text-[#22543d]'}>{morale}%</span>
                      </div>
                      <div className="h-1.5 bg-[#ebe5d8] rounded-full overflow-hidden mt-0.5">
                        <div className={`h-full ${morale < 45 ? 'bg-[#c9332b]' : 'bg-[#22543d]'}`} style={{ width: `${morale}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-[#64748b]">
                        <span>Loyalty</span>
                        <span className="text-[#1e3a5f]">{loyalty}%</span>
                      </div>
                      <div className="h-1.5 bg-[#ebe5d8] rounded-full overflow-hidden mt-0.5">
                        <div className="h-full bg-[#1e3a5f]" style={{ width: `${loyalty}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        updateState((prev) =>
                          prev.business
                            ? {
                                ...prev,
                                business: {
                                  ...prev.business,
                                  staff: prev.business.staff.map((x) => (x.id === st.id ? { ...x, onRota: !x.onRota } : x)),
                                },
                              }
                            : prev
                        )
                      }
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${st.onRota ? 'bg-[#22543d] text-white' : 'bg-[#ebe5d8]'}`}
                    >
                      {st.onRota ? 'On rota' : 'Off duty'}
                    </button>
                    <button
                      onClick={() =>
                        updateState((prev) =>
                          prev.business
                            ? {
                                ...prev,
                                business: {
                                  ...prev.business,
                                  staff: prev.business.staff.map((x) => (x.id === st.id ? { ...x, isManager: !x.isManager, autoOrder: !x.isManager } : x)),
                                },
                              }
                            : prev
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg bg-[#fef3c7] text-[#92400e] text-xs font-bold cursor-pointer"
                    >
                      {st.isManager ? 'Auto-order ON' : 'Make Manager'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // 5. MONEY APP (BUSINESS BANK + TRANSFER + LOANS)
  if (appId === 'biz_money') {
    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-[#22543d] text-white rounded-2xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-white/75 font-bold flex items-center gap-1">
            <Landmark className="w-3.5 h-3.5" /> Business Bank Account
          </p>
          <p className="text-3xl font-extrabold font-mono">{formatGBP(biz.account)}</p>
          <p className="text-xs text-white/80">Weekly takings: {formatGBP(biz.weeklyTakings)} · Deposit held: {formatGBP(biz.depositHeld)}</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] space-y-3">
          <p className="text-xs font-extrabold uppercase text-[#525b66]">Transfer between personal &amp; shop</p>
          <div className="flex gap-1.5">
            {[25, 50, 100, 250].map((v) => (
              <button
                key={v}
                onClick={() => setTransferAmt(v)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  transferAmt === v ? 'bg-[#1a1f24] text-white border-[#1a1f24]' : 'bg-[#f7f4eb] border-[#d6cfc0]'
                }`}
              >
                £{v}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                if (!adjustMoney(-transferAmt, `Capital into ${biz.shopfront.name}`)) return;
                updateState((prev) =>
                  prev.business ? { ...prev, business: { ...prev.business, account: Math.round((prev.business.account + transferAmt) * 100) / 100 } } : prev
                );
              }}
              className="py-2.5 rounded-xl bg-[#22543d] text-white text-xs font-extrabold cursor-pointer"
            >
              Put £{transferAmt} in shop
            </button>
            <button
              onClick={() => {
                if (biz.account < transferAmt) { pushToast('Not enough in shop bank.', 'red'); return; }
                updateState((prev) =>
                  prev.business ? { ...prev, business: { ...prev.business, account: Math.round((prev.business.account - transferAmt) * 100) / 100 } } : prev
                );
                adjustMoney(transferAmt, `Drawings from ${biz.shopfront.name}`);
              }}
              className="py-2.5 rounded-xl bg-[#1e3a5f] text-white text-xs font-extrabold cursor-pointer"
            >
              Draw £{transferAmt} to you
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 6. MARKETING APP (LIVE 3D BILLBOARDS, GAZETTE, A-BOARD, POSTERS, OFFERS)
  if (appId === 'biz_marketing') {
    const toggleBillboard = (key: 'high_street' | 'station' | 'mill_road', label: string, wkCost: number) => {
      const active = biz.marketing.billboards[key];
      updateState((prev) =>
        prev.business
          ? {
              ...prev,
              business: {
                ...prev.business,
                awareness: Math.min(100, prev.business.awareness + (active ? 0 : 15)),
                marketing: {
                  ...prev.business.marketing,
                  billboards: { ...prev.business.marketing.billboards, [key]: !active },
                },
              },
            }
          : prev
      );
      pushToast(active ? `Cancelled ${label} billboard.` : `Your shop is now LIVE on the 3D ${label} billboard (£${wkCost}/wk)!`, 'green', '📣');
    };

    return (
      <div className="p-4 space-y-3 text-sm">
        <div className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] flex justify-between items-center">
          <span className="font-bold text-[#1a1f24] flex items-center gap-1.5"><Megaphone className="w-4 h-4 text-[#b45309]" /> Local Awareness</span>
          <span className="font-extrabold text-[#22543d]">{biz.awareness}%</span>
        </div>

        <p className="text-xs font-extrabold uppercase text-[#525b66]">Live 3D Town Billboards</p>
        {[
          { key: 'high_street' as const, label: 'High Street', cost: 40 },
          { key: 'station' as const, label: 'Station Road', cost: 35 },
          { key: 'mill_road' as const, label: 'Mill Road', cost: 30 },
        ].map((bb) => (
          <div key={bb.key} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] flex items-center justify-between">
            <div>
              <p className="font-extrabold text-[#1a1f24]">{bb.label} Billboard</p>
              <p className="text-xs text-[#64748b]">£{bb.cost}/wk · Shows your shop name in 3D town</p>
            </div>
            <button
              onClick={() => toggleBillboard(bb.key, bb.label, bb.cost)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                biz.marketing.billboards[bb.key] ? 'bg-[#22543d] text-white' : 'bg-[#ebe5d8] text-[#1f2937]'
              }`}
            >
              {biz.marketing.billboards[bb.key] ? 'LIVE' : 'Rent'}
            </button>
          </div>
        ))}

        <div className="grid grid-cols-2 gap-2">
          {[
            { field: 'aBoard' as const, label: 'Pavement A-Board (£25)', cost: 25 },
            { field: 'windowPosters' as const, label: 'Window Posters (£12)', cost: 12 },
            { field: 'gazetteAd' as const, label: 'Kindlewick Gazette (£40/wk)', cost: 40 },
            { field: 'loyaltyCard' as const, label: 'Loyalty Stamp Card (£15)', cost: 15 },
          ].map((m) => {
            const on = biz.marketing[m.field];
            return (
              <button
                key={m.field}
                onClick={() => {
                  if (!on && biz.account < m.cost && !state.sandbox.freeShopping) { pushToast(`Need £${m.cost} in shop bank.`, 'red'); return; }
                  updateState((prev) =>
                    prev.business
                      ? {
                          ...prev,
                          business: {
                            ...prev.business,
                            account: on || state.sandbox.freeShopping ? prev.business.account : prev.business.account - m.cost,
                            awareness: Math.min(100, prev.business.awareness + (on ? 0 : 10)),
                            marketing: { ...prev.business.marketing, [m.field]: !on },
                          },
                        }
                      : prev
                  );
                }}
                className={`p-3 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                  on ? 'bg-[#dcfce7] border-[#22543d] text-[#166534]' : 'bg-white border-[#d6cfc0]'
                }`}
              >
                {m.label}
                <span className="block text-[10px] mt-1">{on ? 'Active' : 'Tap to buy'}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 7. REVIEWS APP
  return (
    <div className="p-4 space-y-3 text-sm">
      <div className="bg-white rounded-2xl p-4 border border-[#d6cfc0] flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-[#64748b] uppercase">Average rating</p>
          <p className="text-2xl font-extrabold text-[#1a1f24]">{biz.reputation.toFixed(1)} / 5.0</p>
        </div>
        <div className="flex text-[#eab308]">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className={`w-5 h-5 ${i <= Math.round(biz.reputation) ? 'fill-current' : 'opacity-25'}`} />
          ))}
        </div>
      </div>
      {biz.reviews.map((r) => (
        <div key={r.id} className="bg-white rounded-2xl p-3.5 border border-[#d6cfc0] space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-extrabold text-[#1a1f24]">{r.author}</span>
            <span className="text-[#eab308] font-bold">{'★'.repeat(r.stars)}</span>
          </div>
          <p className="text-xs text-[#4b5563]">{r.text}</p>
        </div>
      ))}
    </div>
  );
};
