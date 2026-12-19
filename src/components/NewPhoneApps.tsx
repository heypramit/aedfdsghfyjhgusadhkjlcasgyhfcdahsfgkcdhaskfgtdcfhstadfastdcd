import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Car,
  Check,
  CheckCircle2,
  Cloud,
  CloudRain,
  CloudSnow,
  CreditCard,
  Droplets,
  Gauge,
  Globe,
  IdCard,
  MapPin,
  Navigation,
  Plane,
  Receipt,
  Shield,
  Signal,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  TrendingUp,
  Wifi,
  Wind,
} from 'lucide-react';
import { BillingCycle, BillRecord, GameState, PaymentMethod, Weather } from '../types/game';
import { TOWN_BUILDINGS, formatTime, getDayName } from '../data/worldData';
import { STORY_CHAPTERS } from '../data/extendedData';
import {
  INTERNATIONAL_DESTINATIONS,
  KETTLENET_PLANS,
  MOBILE_RECHARGE_PLANS,
  buildWeatherForecast,
  computeRoadRoute,
  getKettleNetCyclePrice,
} from '../data/systemsData';
import { PaymentGatewayModal } from './PaymentGatewayModal';

export interface NewAppProps {
  state: GameState;
  updateState: (updater: (prev: GameState) => GameState) => void;
  payWithMethod: (amount: number, label: string, method: PaymentMethod) => boolean;
  pushToast: (text: string, tier?: 'green' | 'charcoal' | 'red', icon?: string) => void;
  onSetGps: (id: string | null) => void;
  onOpenApp: (appId: string) => void;
  onClosePhone: () => void;
}

// =========================================================================
// 1. ID WALLET APP (Aadhaar, PAN, Driving Licence, Passport + Travel Abroad)
// =========================================================================
export const IdWalletAppView: React.FC<NewAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
}) => {
  const [tab, setTab] = useState<'cards' | 'travel'>('cards');
  const [checkout, setCheckout] = useState<null | {
    title: string;
    subtitle: string;
    amount: number;
    onPaid: () => void;
  }>(null);

  const { aadhaar, pan, drivingLicence, passport } = state.idWallet;

  const issueAadhaar = () => {
    setCheckout({
      title: 'Aadhaar National ID Card',
      subtitle: 'Biometric verification · unlocks Bank, Scran 18+, Housing & all other IDs',
      amount: 10,
      onPaid: () => {
        updateState((prev) => ({
          ...prev,
          idCardVerified18: true,
          creditScore: Math.min(999, prev.creditScore + 10),
          idWallet: {
            ...prev.idWallet,
            aadhaar: { ...prev.idWallet.aadhaar, issued: true, issuedDay: prev.day },
          },
        }));
        pushToast('✅ Aadhaar Card issued! Verified across all Kindlewick services (+10 Credit).', 'green', '🪪');
      },
    });
  };

  const issuePan = () => {
    if (!aadhaar.issued) {
      pushToast('Issue your Aadhaar Card first to link KYC for a PAN Card.', 'red', '🪪');
      return;
    }
    setCheckout({
      title: 'PAN Tax Identity Card',
      subtitle: 'Required for Jobs, Shifts, Payroll & Business Tax Registration',
      amount: 15,
      onPaid: () => {
        updateState((prev) => ({
          ...prev,
          creditScore: Math.min(999, prev.creditScore + 12),
          idWallet: {
            ...prev.idWallet,
            pan: { ...prev.idWallet.pan, issued: true, issuedDay: prev.day },
          },
        }));
        pushToast('✅ PAN Card issued! You can now work all shifts & run a business.', 'green', '💳');
      },
    });
  };

  const issueLicence = () => {
    if (!aadhaar.issued) {
      pushToast('Aadhaar KYC is required before taking your Driving Licence test.', 'red', '🚗');
      return;
    }
    setCheckout({
      title: 'Full Driving Licence (Car · Moped · Van)',
      subtitle: 'Kindlewick DVLA practical test & photocard issuance',
      amount: 35,
      onPaid: () => {
        updateState((prev) => ({
          ...prev,
          skills: { ...prev.skills, driving: Math.min(100, prev.skills.driving + 12) },
          idWallet: {
            ...prev.idWallet,
            drivingLicence: { ...prev.idWallet.drivingLicence, issued: true, issuedDay: prev.day },
          },
        }));
        pushToast('🚗 Full Driving Licence issued! You can now legally drive cars & vans.', 'green', '🚗');
      },
    });
  };

  const issuePassport = () => {
    if (!aadhaar.issued) {
      pushToast('Aadhaar verification is required to apply for an International Passport.', 'red', '🛂');
      return;
    }
    setCheckout({
      title: 'International Biometric Passport',
      subtitle: 'Unlocks international flights to France, India, UAE, Japan & USA',
      amount: 75,
      onPaid: () => {
        updateState((prev) => ({
          ...prev,
          happiness: Math.min(100, prev.happiness + 8),
          idWallet: {
            ...prev.idWallet,
            passport: { ...prev.idWallet.passport, issued: true, issuedDay: prev.day },
          },
        }));
        pushToast('🛂 International Passport issued! Check the Travel Abroad tab.', 'green', '✈️');
      },
    });
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Segmented Header */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#ece7dc] p-1 rounded-2xl">
        <button
          onClick={() => setTab('cards')}
          className={`py-2 rounded-xl text-xs font-bold transition ${
            tab === 'cards' ? 'bg-white text-[#18221e] shadow-sm' : 'text-slate-600'
          }`}
        >
          Official ID Cards
        </button>
        <button
          onClick={() => setTab('travel')}
          className={`py-2 rounded-xl text-xs font-bold transition ${
            tab === 'travel' ? 'bg-white text-[#18221e] shadow-sm' : 'text-slate-600'
          }`}
        >
          Travel Abroad ({passport.stamps.length})
        </button>
      </div>

      {tab === 'cards' ? (
        <div className="space-y-3">
          {/* Status Summary */}
          <div className="rounded-2xl bg-white border border-[#e5dfd3] p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-900">Citizen Verification Progress</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Aadhaar unlocks verifications · PAN unlocks Jobs · Licence unlocks Driving
              </div>
            </div>
            <div className="text-sm font-black text-emerald-700">
              {[aadhaar.issued, pan.issued, drivingLicence.issued, passport.issued].filter(Boolean).length}/4
            </div>
          </div>

          {/* 1. AADHAAR CARD */}
          <div className="rounded-2xl overflow-hidden border border-orange-200 bg-white shadow-sm">
            <div className="h-2 bg-gradient-to-r from-[#ff9933] via-white to-[#138808]" />
            <div className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-orange-700">
                    Unique Identification Authority · Master KYC
                  </div>
                  <div className="text-sm font-black text-slate-900 mt-0.5">Aadhaar Card</div>
                  <div className="text-xs font-mono font-bold text-slate-700 mt-1">
                    {aadhaar.issued ? aadhaar.number : 'XXXX XXXX XXXX'}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    aadhaar.issued ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {aadhaar.issued ? 'VERIFIED' : 'NOT ISSUED'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                Required for: Bank Credit Cards, Scran 18+ Wine, Home Rentals, Pets, SIM & all other IDs.
              </div>
              {!aadhaar.issued && (
                <button
                  onClick={issueAadhaar}
                  className="mt-3 w-full py-2.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold"
                >
                  Apply & Verify Aadhaar · £10.00
                </button>
              )}
            </div>
          </div>

          {/* 2. PAN CARD */}
          <div className="rounded-2xl overflow-hidden border border-sky-200 bg-gradient-to-br from-[#e0f2fe] to-white shadow-sm p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
                  Income Tax Department · Employment ID
                </div>
                <div className="text-sm font-black text-slate-900 mt-0.5">PAN Card</div>
                <div className="text-xs font-mono font-bold text-slate-800 mt-1">
                  {pan.issued ? pan.number : 'XXXXXXXXXX'}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  pan.issued ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {pan.issued ? 'ACTIVE' : 'REQUIRED FOR JOBS'}
              </span>
            </div>
            <div className="text-[11px] text-slate-600 mt-2">
              Required for: Applying to jobs, working paid shifts & launching a Kindlewick business.
            </div>
            {!pan.issued && (
              <button
                onClick={issuePan}
                className="mt-3 w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold"
              >
                Issue PAN Card · £15.00
              </button>
            )}
          </div>

          {/* 3. DRIVING LICENCE */}
          <div className="rounded-2xl overflow-hidden border border-rose-200 bg-gradient-to-br from-rose-50 to-white shadow-sm p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  Kindlewick DVLA · Motor Vehicle Permit
                </div>
                <div className="text-sm font-black text-slate-900 mt-0.5">Driving Licence Card</div>
                <div className="text-xs font-mono font-bold text-slate-800 mt-1">
                  {drivingLicence.issued ? drivingLicence.number : 'NOT LICENSED'}
                </div>
              </div>
              <Car size={20} className="text-rose-700 shrink-0" />
            </div>
            <div className="text-[11px] text-slate-600 mt-2">
              Categories: Car · Moped · Delivery Van. Required to drive personal vehicles & driving jobs.
            </div>
            {!drivingLicence.issued && (
              <button
                onClick={issueLicence}
                className="mt-3 w-full py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
              >
                Take Test & Issue Licence · £35.00
              </button>
            )}
          </div>

          {/* 4. PASSPORT */}
          <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#172554] to-[#1e3a8a] text-white shadow-md p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  International Travel Document
                </div>
                <div className="text-base font-black mt-0.5">Biometric Passport</div>
                <div className="text-xs font-mono text-sky-200 mt-1">
                  {passport.issued ? passport.number : 'UNISSUED'}
                </div>
              </div>
              <Globe size={22} className="text-amber-300" />
            </div>
            <div className="text-[11px] text-blue-100 mt-2">
              Holder: {state.character.name} · Stamps: {passport.stamps.length > 0 ? passport.stamps.join(', ') : 'None yet'}
            </div>
            {!passport.issued ? (
              <button
                onClick={issuePassport}
                className="mt-3 w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
              >
                Apply for Passport · £75.00
              </button>
            ) : (
              <button
                onClick={() => setTab('travel')}
                className="mt-3 w-full py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
              >
                Book International Flight →
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {!passport.issued && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle size={14} /> Passport Required for International Travel
              </div>
              <p className="mt-1 text-[11px]">
                Issue your Biometric Passport in the Official ID Cards tab before boarding flights abroad.
              </p>
            </div>
          )}

          {INTERNATIONAL_DESTINATIONS.map((dest) => {
            const visited = passport.stamps.includes(dest.country);
            return (
              <div key={dest.id} className="rounded-2xl overflow-hidden bg-white border border-[#e5dfd3] shadow-sm">
                <div className="p-3.5 text-white flex items-center justify-between" style={{ background: dest.bg }}>
                  <div>
                    <div className="text-xs font-bold opacity-90">{dest.flag} {dest.country}</div>
                    <div className="text-base font-black">{dest.city}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black">£{dest.flightCost}</div>
                    <div className="text-[10px] opacity-85">{dest.durationHrs}h round trip</div>
                  </div>
                </div>
                <div className="p-3.5 space-y-2">
                  <div className="text-xs text-slate-700">{dest.tagline}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Souvenir: <strong className="text-slate-800">{dest.souvenir}</strong></span>
                    <span className="font-bold text-emerald-700">+{dest.happinessBoost} Happiness</span>
                  </div>
                  <button
                    disabled={!passport.issued}
                    onClick={() =>
                      setCheckout({
                        title: `Flight to ${dest.city}, ${dest.country}`,
                        subtitle: `Passport ${passport.number} · Includes hotel & souvenir`,
                        amount: dest.flightCost,
                        onPaid: () => {
                          updateState((prev) => ({
                            ...prev,
                            happiness: Math.min(100, prev.happiness + dest.happinessBoost),
                            stress: Math.max(0, prev.stress - 30),
                            energy: Math.min(100, prev.energy + 15),
                            idWallet: {
                              ...prev.idWallet,
                              passport: {
                                ...prev.idWallet.passport,
                                stamps: prev.idWallet.passport.stamps.includes(dest.country)
                                  ? prev.idWallet.passport.stamps
                                  : [...prev.idWallet.passport.stamps, dest.country],
                              },
                            },
                            travelHistory: [
                              { country: dest.country, city: dest.city, day: prev.day, souvenir: dest.souvenir },
                              ...prev.travelHistory,
                            ],
                          }));
                          pushToast(`✈️ Returned from ${dest.city} with ${dest.souvenir}! Passport stamped.`, 'green', '✈️');
                        },
                      })
                    }
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      passport.issued
                        ? 'bg-[#18221e] hover:bg-black text-white'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Plane size={14} /> {visited ? `Fly Again to ${dest.city}` : `Fly to ${dest.city} · £${dest.flightCost}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {checkout && (
        <PaymentGatewayModal
          open={true}
          title={checkout.title}
          subtitle={checkout.subtitle}
          appId="all"
          subtotal={checkout.amount}
          state={state}
          payWithMethod={payWithMethod}
          onSuccess={() => checkout.onPaid()}
          onClose={() => setCheckout(null)}
        />
      )}
    </div>
  );
};

// =========================================================================
// 2. DEDICATED WEATHER FORECAST APP
// =========================================================================
function WeatherGlyph({ weather, size = 20 }: { weather: Weather; size?: number }) {
  if (weather === 'Rainy') return <CloudRain size={size} className="text-sky-400" />;
  if (weather === 'Snowy') return <CloudSnow size={size} className="text-cyan-200" />;
  if (weather === 'Cloudy') return <Cloud size={size} className="text-slate-300" />;
  return <Sun size={size} className="text-amber-300" />;
}

export const WeatherAppView: React.FC<NewAppProps> = ({ state }) => {
  const forecast = useMemo(
    () => buildWeatherForecast(state.season, state.weather, state.day, state.hour),
    [state.season, state.weather, state.day, state.hour]
  );

  const heroGrad =
    state.weather === 'Rainy'
      ? 'from-[#1e3a5f] via-[#2b4c73] to-[#1e293b]'
      : state.weather === 'Snowy'
      ? 'from-[#334155] via-[#475569] to-[#1e293b]'
      : state.weather === 'Heatwave'
      ? 'from-[#c2410c] via-[#ea580c] to-[#b45309]'
      : state.weather === 'Cloudy'
      ? 'from-[#3f4f63] via-[#53687e] to-[#2c3a4a]'
      : 'from-[#0369a1] via-[#0284c7] to-[#1d4ed8]';

  return (
    <div className="space-y-3.5 pb-6">
      {/* Atmospheric Hero */}
      <div className={`rounded-3xl bg-gradient-to-br ${heroGrad} text-white p-5 shadow-md`}>
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
              Kindlewick · {state.season} · {getDayName(state.day)}
            </div>
            <div className="text-5xl font-black tracking-tight mt-1">{forecast.tempC}°C</div>
            <div className="text-sm font-semibold mt-1">{state.weather}</div>
            <div className="text-xs text-white/80 mt-0.5">
              Feels like {forecast.feelsLikeC}°C · H: {forecast.daily[0].highC}° L: {forecast.daily[0].lowC}°
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-white/15">
            <WeatherGlyph weather={state.weather} size={36} />
          </div>
        </div>
      </div>

      {/* Hourly Forecast Strip */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Hourly Forecast
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {forecast.hourly.map((h, i) => (
            <div
              key={i}
              className={`shrink-0 w-14 rounded-xl py-2.5 px-1.5 flex flex-col items-center gap-1 border ${
                i === 0 ? 'bg-sky-50 border-sky-200' : 'bg-[#faf8f4] border-[#ebe5da]'
              }`}
            >
              <span className="text-[10px] font-bold text-slate-600">{h.hourLabel}</span>
              <WeatherGlyph weather={h.weather} size={18} />
              <span className="text-xs font-black text-slate-900">{h.tempC}°</span>
              <span className="text-[9px] font-semibold text-sky-700">{h.rainPct}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* 7-Day Forecast */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          7-Day Kindlewick Outlook
        </div>
        {forecast.daily.map((d, i) => {
          const span = Math.max(1, d.highC - d.lowC);
          return (
            <div key={i} className="flex items-center justify-between gap-2 text-xs py-1 border-b last:border-0 border-[#f1ece2]">
              <span className="w-12 font-bold text-slate-800">{d.dayLabel}</span>
              <div className="flex items-center gap-1.5 w-16">
                <WeatherGlyph weather={d.weather} size={15} />
                <span className="text-[10px] font-semibold text-sky-700">{d.rainPct}%</span>
              </div>
              <span className="text-slate-400 font-semibold w-7 text-right">{d.lowC}°</span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
                  style={{ width: `${Math.min(100, 45 + span * 6)}%`, marginLeft: '12%' }}
                />
              </div>
              <span className="font-black text-slate-900 w-7">{d.highC}°</span>
            </div>
          );
        })}
      </div>

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <Wind size={12} /> Wind
          </div>
          <div className="text-base font-black text-slate-900 mt-1">
            {forecast.windMph} mph {forecast.windDir}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <Droplets size={12} /> Humidity
          </div>
          <div className="text-base font-black text-slate-900 mt-1">{forecast.humidity}%</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <Sun size={12} /> UV Index · AQI
          </div>
          <div className="text-base font-black text-slate-900 mt-1">
            UV {forecast.uvIndex} · AQI {forecast.aqi}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3">
          <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <Sunrise size={12} /> Daylight
          </div>
          <div className="text-xs font-bold text-slate-800 mt-1.5 flex items-center gap-2">
            <span>{forecast.sunrise}</span>
            <Sunset size={12} className="text-amber-600" />
            <span>{forecast.sunset}</span>
          </div>
        </div>
      </div>

      {/* Town Advisories */}
      <div className="bg-[#f4efe4] rounded-2xl border border-[#e5dfd3] p-3.5 space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
          Kindlewick Local Advisories
        </div>
        {forecast.advisories.map((adv, idx) => (
          <div key={idx} className="text-xs text-slate-700 leading-relaxed">
            • {adv}
          </div>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 3. MOBILE RECHARGE APP (Prepaid 5G Packs + Lockout Recovery)
// =========================================================================
export const RechargeAppView: React.FC<NewAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const plan = state.mobilePlan;
  const isExpired = plan.daysLeft <= 0;
  const selectedPlan = MOBILE_RECHARGE_PLANS.find((p) => p.id === selectedPlanId) || null;

  return (
    <div className="space-y-3.5 pb-6">
      {/* Active SIM Status Card */}
      <div
        className={`rounded-3xl p-4 text-white shadow-md ${
          isExpired
            ? 'bg-gradient-to-br from-rose-700 to-rose-900'
            : 'bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#0284c7]'
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">
              KettleTel Prepaid SIM · {plan.simNumber}
            </div>
            <div className="text-lg font-black mt-0.5">
              {isExpired ? 'Plan Expired · Offline' : plan.planName}
            </div>
          </div>
          <Signal size={20} className={isExpired ? 'text-rose-200' : 'text-emerald-300'} />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-white/10 rounded-2xl p-2.5">
          <div>
            <div className="text-[10px] text-white/70">Validity</div>
            <div className="text-sm font-black">{plan.daysLeft}d left</div>
          </div>
          <div>
            <div className="text-[10px] text-white/70">Daily Data</div>
            <div className="text-sm font-black">{isExpired ? '0 GB' : `${plan.dataGbPerDay} GB`}</div>
          </div>
          <div>
            <div className="text-[10px] text-white/70">Network</div>
            <div className="text-sm font-black">{isExpired ? 'No Data' : plan.is5G ? 'True 5G' : '4G LTE'}</div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-white/85">Auto-Renew Monthly (£14.99)</span>
          <button
            onClick={() =>
              updateState((prev) => ({
                ...prev,
                mobilePlan: { ...prev.mobilePlan, autoRenew: !prev.mobilePlan.autoRenew },
              }))
            }
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${
              plan.autoRenew ? 'bg-emerald-400 text-slate-950' : 'bg-white/20 text-white'
            }`}
          >
            {plan.autoRenew ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {isExpired && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
          <strong>Online apps locked:</strong> Scran, Kindlewick Cabs, Doorstep, Weather, Hopkins & Phone Store need an active mobile recharge (or Home KettleNet Wi-Fi).
        </div>
      )}

      {/* Recharge Packs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-bold text-slate-800">Prepaid 5G Recharge Packs</span>
          <span className="text-[11px] font-semibold text-emerald-700">Use RECHARGE15 for 15% off</span>
        </div>

        {MOBILE_RECHARGE_PLANS.map((pack) => (
          <div
            key={pack.id}
            className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 shadow-sm space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900">{pack.name}</span>
                  {pack.badge && (
                    <span
                      className="text-[10px] font-bold text-white px-2 py-0.5 rounded-md"
                      style={{ background: pack.accent }}
                    >
                      {pack.badge}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{pack.tagline}</div>
              </div>
              <div className="text-right">
                <div className="text-base font-black text-slate-900">£{pack.price.toFixed(2)}</div>
                <div className="text-[10px] font-semibold text-slate-500">{pack.validityDays} Days</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {pack.perks.map((perk, idx) => (
                <span key={idx} className="text-[10px] font-semibold bg-[#f5f2eb] text-slate-700 px-2 py-0.5 rounded-md">
                  ✓ {perk}
                </span>
              ))}
            </div>

            <button
              onClick={() => setSelectedPlanId(pack.id)}
              className="w-full py-2.5 rounded-xl text-white text-xs font-bold transition hover:opacity-95"
              style={{ background: pack.accent }}
            >
              Recharge · £{pack.price.toFixed(2)}
            </button>
          </div>
        ))}
      </div>

      {/* Test Expiry Toggle */}
      <button
        onClick={() => {
          updateState((prev) => ({
            ...prev,
            mobilePlan: { ...prev.mobilePlan, daysLeft: 0 },
          }));
          pushToast('📵 Mobile plan expired! Try opening Scran or Kindlewick Cabs outdoors to see offline lockout.', 'charcoal', '📵');
        }}
        className="w-full py-2 rounded-xl border border-dashed border-slate-300 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
      >
        Simulate Expired Plan (Test Offline App Lockout)
      </button>

      {selectedPlan && (
        <PaymentGatewayModal
          open={true}
          title={`Mobile Recharge: ${selectedPlan.name}`}
          subtitle={`${selectedPlan.validityDays} days · ${selectedPlan.dataGbPerDay} GB/day`}
          appId="recharge"
          subtotal={selectedPlan.price}
          state={state}
          payWithMethod={payWithMethod}
          onSuccess={() => {
            updateState((prev) => ({
              ...prev,
              happiness:
                selectedPlan.id === 'ott_entertainment'
                  ? Math.min(100, prev.happiness + 10)
                  : prev.happiness,
              creditScore:
                selectedPlan.id === 'annual_365'
                  ? Math.min(999, prev.creditScore + 15)
                  : prev.creditScore,
              mobilePlan: {
                ...prev.mobilePlan,
                planId: selectedPlan.id,
                planName: selectedPlan.name,
                daysLeft: prev.mobilePlan.daysLeft + selectedPlan.validityDays,
                dataGbPerDay: selectedPlan.dataGbPerDay,
                is5G: selectedPlan.is5G,
              },
            }));
            pushToast(`📶 Recharged ${selectedPlan.name}! +${selectedPlan.validityDays} days added.`, 'green', '📶');
          }}
          onClose={() => setSelectedPlanId(null)}
        />
      )}
    </div>
  );
};

// =========================================================================
// 4. UPGRADED KETTLENET BROADBAND APP (Monthly / Quarterly / Yearly + Speed Test)
// =========================================================================
export const KettleNetAppView: React.FC<NewAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
  onClosePhone,
}) => {
  const [testing, setTesting] = useState(false);
  const [measuredDown, setMeasuredDown] = useState<number | null>(null);
  const [measuredUp, setMeasuredUp] = useState<number | null>(null);
  const [pendingPlan, setPendingPlan] = useState<{
    id: string;
    name: string;
    speedMbps: number;
    uploadMbps: number;
    monthlyPrice: number;
    desc: string;
  } | null>(null);

  const kn = state.kettleNet;
  const routerPlaced = state.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
  const hasPlan = Boolean(kn.planId || state.kettlenetPlan);
  const isConnected = hasPlan && routerPlaced;
  const activeDaysLeft = Math.max(0, kn.paidUntilDay - state.day);
  const acctNo = kn.accountNumber || 'KN409129';

  const corePlans = [
    {
      id: 'fibre_36',
      name: 'Fibre 36',
      speedMbps: 36,
      uploadMbps: 8,
      monthlyPrice: 20,
      desc: 'Full fibre · billed every 4 weeks · free engineer visit & Kettlenet router',
    },
    {
      id: 'superfast_500',
      name: 'Superfast 500',
      speedMbps: 500,
      uploadMbps: 95,
      monthlyPrice: 32,
      desc: 'Ultra-low latency 500 Mb full fibre for streaming & smart homes',
    },
  ];

  const runSpeedTest = () => {
    if (!isConnected) {
      pushToast('Place your Kettlenet router inside your home first to run a speed test.', 'charcoal', '📶');
      return;
    }
    setTesting(true);
    setMeasuredDown(null);
    setMeasuredUp(null);
    const baseDown = kn.speedMbps >= 500 ? 482 : 33;
    const baseUp = kn.speedMbps >= 500 ? 92 : 7;
    setTimeout(() => {
      const d = Math.max(10, Math.round(baseDown + (Math.random() - 0.5) * 4));
      const u = Math.max(4, Math.round(baseUp + (Math.random() - 0.5) * 2));
      setMeasuredDown(d);
      setMeasuredUp(u);
      setTesting(false);
      pushToast(`Speed test: ${d} Mb down, ${u} Mb up`, 'green', '📶');
    }, 750);
  };

  const cancelBroadband = () => {
    updateState((prev) => ({
      ...prev,
      kettlenetPlan: null,
      kettleNet: {
        ...prev.kettleNet,
        planId: null,
        planName: 'Not Connected',
        speedMbps: 0,
        monthlyRate: 0,
        paidUntilDay: 0,
        status: 'not_booked',
        engineerVisitActive: false,
      },
    }));
    pushToast('Kettlenet broadband cancelled. You can reconnect anytime.', 'charcoal', '📶');
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Purple Branded Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#5b21b6] via-[#6d28d9] to-[#4c1d95] text-white p-4 shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-purple-200">
              Full fibre for Kindlewick
            </div>
            <div className="text-lg font-black mt-0.5 flex items-center gap-2">
              {isConnected
                ? `Connected · ${kn.speedMbps || 36} Mb`
                : hasPlan
                ? 'Router Setup Needed'
                : 'Kettlenet Broadband'}
            </div>
            <div className="text-[11px] text-purple-100/90 mt-0.5">
              {isConnected
                ? `${kn.planName} · Account ${acctNo} · Next bill Day ${kn.paidUntilDay}`
                : hasPlan
                ? kn.routerDelivered
                  ? 'Place your Kettlenet router inside your home in Decorating mode to go online!'
                  : 'Engineer Dev is scheduled to visit your home.'
                : 'Reliable home Wi-Fi for your flat or house · Engineer visit included'}
            </div>
          </div>
          <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${isConnected ? 'bg-emerald-400/25 text-emerald-300' : 'bg-white/15 text-purple-200'}`}>
            <Wifi size={20} />
          </div>
        </div>

        {/* Status Details when booked */}
        {hasPlan && (
          <div className="mt-3 bg-black/25 rounded-2xl p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-purple-200/80 block text-[9px] uppercase font-bold">Account No.</span>
                <span className="font-mono font-black">{acctNo}</span>
              </div>
              <div>
                <span className="text-purple-200/80 block text-[9px] uppercase font-bold">Next Bill</span>
                <span className="font-black">Day {kn.paidUntilDay} ({activeDaysLeft}d)</span>
              </div>
            </div>

            {isConnected ? (
              <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[9px] text-purple-200 uppercase font-bold">Line Speed</div>
                  <div className="text-xs font-black text-emerald-300 flex items-center gap-1">
                    <Gauge size={14} />
                    {testing
                      ? 'Testing line...'
                      : measuredDown !== null
                      ? `${measuredDown} Mb ↓ · ${measuredUp} Mb ↑`
                      : `${kn.speedMbps || 36} Mb Full Fibre`}
                  </div>
                </div>
                <button
                  onClick={runSpeedTest}
                  disabled={testing}
                  className="px-3 py-1.5 rounded-xl bg-white text-purple-900 hover:bg-purple-50 text-[11px] font-black cursor-pointer"
                >
                  {testing ? 'Testing...' : 'Run a speed test'}
                </button>
              </div>
            ) : (
              <div className="pt-2 border-t border-white/15 space-y-1.5">
                {!kn.routerDelivered ? (
                  <button
                    onClick={() => {
                      updateState((p) => ({
                        ...p,
                        kettleNet: { ...p.kettleNet, engineerVisitActive: true },
                      }));
                      onClosePhone();
                    }}
                    className="w-full py-2 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer"
                  >
                    🚐 Meet Engineer Dev Outside Now
                  </button>
                ) : (
                  <p className="text-[11px] font-bold text-amber-200">
                    📦 Kettlenet router is in your Home Decorating storage. Step inside your home and place it to connect!
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Plans List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-black text-slate-800">Kindlewick Full Fibre Plans</span>
          <span className="text-[10px] font-bold text-purple-700">Every 4 weeks</span>
        </div>

        {corePlans.map((p) => {
          const isCurrent = kn.planId === p.id;
          return (
            <div
              key={p.id}
              className={`bg-white rounded-2xl border p-3.5 shadow-sm space-y-2 ${
                isCurrent ? 'border-purple-600 ring-1 ring-purple-600' : 'border-[#e5dfd3]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-900">{p.name}</span>
                    <span className="text-[10px] font-black bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                      {p.speedMbps} Mb
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{p.desc}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base font-black text-purple-900">£{p.monthlyPrice}</div>
                  <div className="text-[10px] text-slate-500">/4 wks</div>
                </div>
              </div>

              <button
                onClick={() => setPendingPlan(p)}
                disabled={isCurrent}
                className={`w-full py-2.5 rounded-xl text-xs font-black cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                    : 'bg-purple-700 hover:bg-purple-800 text-white'
                }`}
              >
                {isCurrent
                  ? '✓ Your Current Plan'
                  : hasPlan
                  ? `Switch to ${p.name} · £${p.monthlyPrice}/mo`
                  : `Order ${p.name} · £${p.monthlyPrice}/mo`}
              </button>
            </div>
          );
        })}
      </div>

      {hasPlan && (
        <button
          onClick={cancelBroadband}
          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black cursor-pointer"
        >
          Cancel broadband
        </button>
      )}

      {pendingPlan && (
        <PaymentGatewayModal
          open={true}
          title={`Kettlenet ${pendingPlan.name}`}
          subtitle={`${pendingPlan.speedMbps} Mb Full Fibre · Includes engineer install & router`}
          appId="kettlenet"
          subtotal={pendingPlan.monthlyPrice}
          state={state}
          payWithMethod={payWithMethod}
          onSuccess={() => {
            const alreadyHadRouter =
              state.kettleNet.routerDelivered ||
              state.furniturePlaced.some((f) => f.itemId === 'kettlenet_router') ||
              state.furnitureStorage.some((s) => s.itemId === 'kettlenet_router');
            updateState((prev) => ({
              ...prev,
              kettlenetPlan: pendingPlan.speedMbps >= 500 ? 'Superfast 500' : 'Fibre 36',
              happiness: Math.min(100, prev.happiness + 6),
              kettleNet: {
                planId: pendingPlan.id as GameState['kettleNet']['planId'],
                planName: pendingPlan.name,
                billingCycle: 'monthly',
                paidUntilDay: prev.day + 28,
                autoPay: true,
                speedMbps: pendingPlan.speedMbps,
                monthlyRate: pendingPlan.monthlyPrice,
                accountNumber: prev.kettleNet.accountNumber || 'KN409129',
                routerDelivered: alreadyHadRouter,
                engineerVisitActive: !alreadyHadRouter,
                status: alreadyHadRouter
                  ? prev.furniturePlaced.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home')
                    ? 'active'
                    : 'awaiting_router_placement'
                  : 'awaiting_engineer',
              },
            }));
            if (!alreadyHadRouter) {
              pushToast('🚐 Kettlenet engineer Dev has pulled up outside your home to fit your fibre line!', 'green', '📶');
              onClosePhone();
            } else {
              pushToast(`📶 Switched to Kettlenet ${pendingPlan.name} (${pendingPlan.speedMbps} Mb)!`, 'green', '📶');
            }
          }}
          onClose={() => setPendingPlan(null)}
        />
      )}
    </div>
  );
};

// =========================================================================
// 5. BILLS MANAGER APP (AutoPay Toggle, Manual Payment, Late Fees)
// =========================================================================
export const BillsAppView: React.FC<NewAppProps> = ({
  state,
  updateState,
  payWithMethod,
  pushToast,
}) => {
  const [payingBill, setPayingBill] = useState<BillRecord | null>(null);

  const unpaidBills = state.bills.filter((b) => b.status !== 'paid');
  const overdueBills = state.bills.filter((b) => b.status === 'overdue');
  const totalDue = unpaidBills.reduce((a, b) => a + b.amount + b.lateFee, 0);

  const toggleAutoPay = (billId: string) => {
    updateState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === billId ? { ...b, autoPay: !b.autoPay } : b)),
    }));
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Summary Header */}
      <div className="rounded-3xl bg-[#18221e] text-white p-4 shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Kindlewick Bills & AutoPay Hub
            </div>
            <div className="text-2xl font-black mt-0.5">£{totalDue.toFixed(2)}</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {unpaidBills.length} unpaid bill{unpaidBills.length === 1 ? '' : 's'} ·{' '}
              {overdueBills.length > 0 ? `${overdueBills.length} OVERDUE (late fees active!)` : 'All up to date'}
            </div>
          </div>
          <Receipt size={22} className="text-emerald-300" />
        </div>
        <div className="mt-3 text-[11px] bg-white/10 rounded-xl px-3 py-2 text-slate-200">
          Turn <strong>AutoPay ON</strong> to pay automatically on due day (+3 Credit). Late manual bills incur a <strong>15% (min £5) late fee</strong>.
        </div>
      </div>

      {/* Bills List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-bold text-slate-800">Scheduled & Due Bills</span>
          <span className="text-[11px] font-semibold text-emerald-700">Coupon: BILL5 (£5 off)</span>
        </div>

        {state.bills.map((bill) => {
          const total = bill.amount + bill.lateFee;
          const daysUntil = bill.dueDay - state.day;
          return (
            <div
              key={bill.id}
              className={`bg-white rounded-2xl border p-3.5 shadow-sm space-y-2.5 ${
                bill.status === 'overdue'
                  ? 'border-rose-400 bg-rose-50/40'
                  : bill.status === 'due'
                  ? 'border-amber-400'
                  : 'border-[#e5dfd3]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-black text-slate-900">{bill.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {bill.provider} ·{' '}
                    {bill.status === 'paid'
                      ? `Paid · Next due Day ${bill.dueDay}`
                      : bill.status === 'overdue'
                      ? `OVERDUE by ${Math.abs(daysUntil)} day(s)`
                      : daysUntil === 0
                      ? 'Due TODAY'
                      : `Due in ${daysUntil} day(s)`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-slate-900">£{total.toFixed(2)}</div>
                  {bill.lateFee > 0 && (
                    <div className="text-[10px] font-bold text-rose-600">incl. £{bill.lateFee} late fee</div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#f0ebe2]">
                <button
                  onClick={() => toggleAutoPay(bill.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    bill.autoPay
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  AutoPay: {bill.autoPay ? 'ON' : 'OFF'}
                </button>

                {bill.status !== 'paid' ? (
                  <button
                    onClick={() => setPayingBill(bill)}
                    className="px-4 py-1.5 rounded-xl bg-[#1f4d3a] hover:bg-[#173b2c] text-white text-xs font-bold"
                  >
                    Pay Now
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 size={14} /> Settled
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {payingBill && (
        <PaymentGatewayModal
          open={true}
          title={payingBill.title}
          subtitle={payingBill.provider}
          appId="bills"
          subtotal={payingBill.amount}
          extraLineItems={
            payingBill.lateFee > 0 ? [{ label: 'Late Payment Penalty', amount: payingBill.lateFee }] : []
          }
          state={state}
          payWithMethod={payWithMethod}
          onSuccess={() => {
            updateState((prev) => ({
              ...prev,
              creditScore: Math.min(999, prev.creditScore + (payingBill.lateFee === 0 ? 4 : 1)),
              bills: prev.bills.map((b) =>
                b.id === payingBill.id
                  ? { ...b, status: 'paid' as const, dueDay: prev.day + 7, lateFee: 0 }
                  : b
              ),
            }));
            pushToast(`✅ Paid ${payingBill.title}! Credit Score boosted.`, 'green', '🧾');
          }}
          onClose={() => setPayingBill(null)}
        />
      )}
    </div>
  );
};

// =========================================================================
// 6. GOOGLE MAPS-STYLE INTERACTIVE KINDLEWICK TOWN MAP (Zoom, Pan, River, Bridges, Search, Turn-by-Turn)
// =========================================================================
export const MapAppView: React.FC<NewAppProps> = ({
  state,
  onSetGps,
  onOpenApp,
  onClosePhone,
  pushToast,
}) => {
  const [filter, setFilter] = useState<'all' | 'homes' | 'business' | 'shops' | 'transit' | 'parking'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(state.gpsTargetId || 'hopkins_lettings');
  const [zoom, setZoom] = useState<number>(1.05);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ mx: number; my: number; px: number; py: number } | null>(null);

  const selectedBuilding = useMemo(
    () => TOWN_BUILDINGS.find((b) => b.id === selectedId) || TOWN_BUILDINGS[0],
    [selectedId]
  );

  const route = useMemo(
    () => computeRoadRoute(state.playerPos.x, state.playerPos.z, selectedBuilding.doorX, selectedBuilding.doorZ),
    [state.playerPos.x, state.playerPos.z, selectedBuilding]
  );

  const filteredBuildings = useMemo(() => {
    const foodIds = new Set([
      'cafe_rosa',
      'red_lion',
      'kettleby_tandoori',
      'rosies_bakery',
      'golden_plaice',
      'corner_shop',
      'pennyfields',
      'dels_barbers',
      'kettleby_launderette',
    ]);
    const q = searchQuery.trim().toLowerCase();
    return TOWN_BUILDINGS.filter((b) => {
      if (q && !b.name.toLowerCase().includes(q) && !b.address.toLowerCase().includes(q)) return false;
      if (filter === 'all') return true;
      if (filter === 'homes') return b.category === 'home' || b.category === 'to_let' || b.category === 'for_sale';
      if (filter === 'business') return b.propertyType === 'commercial' || b.id === 'market_pitch' || b.id.startsWith('shop_');
      if (filter === 'shops') return b.category === 'shop' || foodIds.has(b.id);
      if (filter === 'transit') return b.id === 'kettleby_station' || b.id === 'bus_garage' || b.category === 'bus_stop' || b.id === 'river_bridge_overlook';
      if (filter === 'parking') return b.id === 'public_garage' || b.category === 'home' || b.category === 'to_let' || b.category === 'for_sale';
      return true;
    });
  }, [filter, searchQuery]);

  // Coordinate mapping: World x in [-72, 70], z in [-52, 64] -> SVG [0..340, 0..310]
  const toSvgX = (wx: number) => ((wx + 72) / 142) * 340;
  const toSvgY = (wz: number) => ((wz + 52) / 116) * 310;

  const polylineStr = route.points.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.z).toFixed(1)}`).join(' ');

  const getPinColor = (b: typeof TOWN_BUILDINGS[number]) => {
    if (b.id === state.currentHomeId) return '#15803d';
    if (b.id === 'public_garage') return '#1d4ed8';
    if (b.category === 'to_let' || b.category === 'for_sale') return '#059669';
    if (b.propertyType === 'commercial' || b.id === 'market_pitch') return '#7c3aed';
    if (b.id === 'kettleby_station' || b.id === 'bus_garage' || b.category === 'bus_stop') return '#0284c7';
    if (b.id === 'victoria_park' || b.id === 'kettle_dog_park' || b.id === 'river_bridge_overlook') return '#16a34a';
    if (b.category === 'neighbour') return '#9333ea';
    return '#d97706';
  };

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxOffset = Math.max(0, (z - 1) * 145);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny)),
    };
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(2.6, +(prev + delta).toFixed(2)));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const recenterOnPlayer = () => {
    const px = toSvgX(state.playerPos.x);
    const py = toSvgY(state.playerPos.z);
    const nextZ = 1.5;
    setZoom(nextZ);
    setPan(clampPan((170 - px) * nextZ * 0.55, (155 - py) * nextZ * 0.55, nextZ));
  };

  const vw = 340 / zoom;
  const vh = 310 / zoom;
  const vx = 170 - vw / 2 - pan.x / zoom;
  const vy = 155 - vh / 2 - pan.y / zoom;

  const alwaysShowLabelIds = new Set([
    'home_13',
    'kettleby_station',
    'hopkins_lettings',
    'red_lion',
    'tullys_motors',
    'public_garage',
    'victoria_park',
    'kettleby_villas',
    'kettleby_manor',
    'river_bridge_overlook',
  ]);

  return (
    <div className="p-3 space-y-2.5 pb-6">
      {/* Google Maps-style Search Pill */}
      <div className="flex items-center gap-2 bg-white rounded-2xl border border-[#d6cfc0] px-3 py-2 shadow-sm">
        <MapPin size={15} className="text-[#1a73e8] shrink-0" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Kindlewick shops, flats, bus stops..."
          className="flex-1 text-xs font-semibold text-slate-800 outline-none bg-transparent"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Category Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {([
          { id: 'all', label: 'All' },
          { id: 'homes', label: 'Homes' },
          { id: 'shops', label: 'Shops & Food' },
          { id: 'transit', label: 'Bus & Rail' },
          { id: 'business', label: 'Business' },
          { id: 'parking', label: 'Parking' },
        ] as const).map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 px-2.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer shadow-xs ${
              filter === f.id
                ? 'bg-[#1a73e8] text-white'
                : 'bg-white border border-[#dfd8ca] text-slate-700 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Google Maps Cartographic SVG Canvas */}
      <div
        className="relative rounded-3xl overflow-hidden border border-[#cfc8b8] bg-[#e5ece0] shadow-md touch-none"
        onPointerDown={(e) => {
          setDragOrigin({ mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y });
        }}
        onPointerMove={(e) => {
          if (!dragOrigin) return;
          const dx = e.clientX - dragOrigin.mx;
          const dy = e.clientY - dragOrigin.my;
          setPan(clampPan(dragOrigin.px + dx, dragOrigin.py + dy, zoom));
        }}
        onPointerUp={() => setDragOrigin(null)}
        onPointerLeave={() => setDragOrigin(null)}
      >
        <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className="w-full h-[288px] block select-none cursor-grab active:cursor-grabbing">
          {/* Base Countryside & Urban Blocks */}
          <rect x={-40} y={-40} width={420} height={390} fill="#e7ede2" />
          {/* Northern Hills Band */}
          <path d="M -20 0 Q 85 16 180 6 Q 275 18 360 2 L 360 -40 L -20 -40 Z" fill="#d4e2ca" />
          {/* Urban District Warm Beige Blocks */}
          <rect x={toSvgX(-56)} y={toSvgY(-36)} width={toSvgX(36) - toSvgX(-56)} height={toSvgY(36) - toSvgY(-36)} rx={10} fill="#f1ece1" />
          {/* Eastern Kettle Meadows Estates Zone */}
          <rect x={toSvgX(36)} y={toSvgY(-28)} width={toSvgX(68) - toSvgX(36)} height={toSvgY(42) - toSvgY(-28)} rx={10} fill="#dfe9d7" />

          {/* Lush Parks & Pond */}
          <rect x={toSvgX(-21)} y={toSvgY(4)} width={40} height={46} rx={7} fill="#bfe0ac" stroke="#9ec989" strokeWidth="0.7" />
          <ellipse cx={toSvgX(-12)} cy={toSvgY(15)} rx={7} ry={4.5} fill="#7cc4fa" stroke="#38bdf8" strokeWidth="0.7" />
          <text x={toSvgX(-12)} y={toSvgY(21)} fontSize="4.6" fontWeight="700" fill="#2f6642" textAnchor="middle">Victoria Park</text>
          <rect x={toSvgX(-23)} y={toSvgY(35)} width={46} height={24} rx={7} fill="#b7daa2" stroke="#9ec989" strokeWidth="0.7" />
          <text x={toSvgX(-13)} y={toSvgY(40)} fontSize="4.4" fontWeight="700" fill="#2f6642" textAnchor="middle">Dog Park</text>

          {/* Southern Kindlewick River */}
          <path
            d={`M -20 ${toSvgY(51)} Q ${toSvgX(-22)} ${toSvgY(47)} ${toSvgX(4)} ${toSvgY(52)} Q ${toSvgX(30)} ${toSvgY(56)} 360 ${toSvgY(49)}`}
            fill="none"
            stroke="#60a5fa"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d={`M -20 ${toSvgY(51)} Q ${toSvgX(-22)} ${toSvgY(47)} ${toSvgX(4)} ${toSvgY(52)} Q ${toSvgX(30)} ${toSvgY(56)} 360 ${toSvgY(49)}`}
            fill="none"
            stroke="#93c5fd"
            strokeWidth="2.5"
            strokeDasharray="6 6"
          />
          <text x={toSvgX(14)} y={toSvgY(53.5)} fontSize="4.8" fontWeight="800" fill="#1e40af" textAnchor="middle">
            Kindlewick River
          </text>

          {/* Coastway Railway Tracks along North */}
          <line x1={-10} y1={toSvgY(-46)} x2={350} y2={toSvgY(-46)} stroke="#64748b" strokeWidth="3.6" />
          <line x1={-10} y1={toSvgY(-46)} x2={350} y2={toSvgY(-46)} stroke="#e2e8f0" strokeWidth="1.4" strokeDasharray="4 4" />
          <text x={toSvgX(-12)} y={toSvgY(-48)} fontSize="4.6" fontWeight="700" fill="#475569">COASTWAY RAIL LINE</text>

          {/* Secondary Roads (Google Maps White w/ Grey Casing) */}
          {[
            [toSvgX(-52), toSvgY(-26), toSvgX(54), toSvgY(-26)], // Church Lane
            [toSvgX(-54), toSvgY(28), toSvgX(56), toSvgY(28)], // Mill Road
            [toSvgX(-28), toSvgY(-28), toSvgX(-28), toSvgY(58)], // Kindlewick + Bridge
            [toSvgX(0), toSvgY(-28), toSvgX(0), toSvgY(56)], // Market Street + Footbridge
            [toSvgX(28), toSvgY(-41), toSvgX(28), toSvgY(58)], // Station Road + Bridge
            [toSvgX(54), toSvgY(-28), toSvgX(54), toSvgY(36)], // Kettle Meadows Ave
          ].map(([x1, y1, x2, y2], idx) => (
            <g key={`rd_${idx}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#cbd5e1" strokeWidth="8.2" strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth="6.2" strokeLinecap="round" />
            </g>
          ))}

          {/* Arterial HIGH STREET (Google Maps Golden-Amber Highway) */}
          <line x1={toSvgX(-66)} y1={toSvgY(0)} x2={toSvgX(62)} y2={toSvgY(0)} stroke="#d99b38" strokeWidth="10.4" strokeLinecap="round" />
          <line x1={toSvgX(-66)} y1={toSvgY(0)} x2={toSvgX(62)} y2={toSvgY(0)} stroke="#fdd870" strokeWidth="8.2" strokeLinecap="round" />

          {/* Roundabouts at Major Junctions */}
          {[
            [toSvgX(-28), toSvgY(0)],
            [toSvgX(0), toSvgY(0)],
            [toSvgX(28), toSvgY(0)],
          ].map(([rx, ry], idx) => (
            <g key={`rb_${idx}`}>
              <circle cx={rx} cy={ry} r={6.4} fill="#fdd870" stroke="#d99b38" strokeWidth="1.2" />
              <circle cx={rx} cy={ry} r={2.5} fill="#bfe0ac" stroke="#9ec989" strokeWidth="0.6" />
            </g>
          ))}

          {/* Stone Bridge Deck Markers over Kindlewick River */}
          {[toSvgX(-28), toSvgX(0), toSvgX(28)].map((bx, i) => (
            <rect
              key={`br_${i}`}
              x={bx - 4.5}
              y={toSvgY(47.5)}
              width={9}
              height={toSvgY(55) - toSvgY(47.5)}
              rx={1.5}
              fill="#d6cfc0"
              stroke="#78716c"
              strokeWidth="1"
            />
          ))}

          {/* Crisp Inline Street Labels */}
          <text x={toSvgX(-14)} y={toSvgY(0) + 1.8} fontSize="5.4" fontWeight="800" fill="#7c4a03" textAnchor="middle">HIGH STREET</text>
          <text x={toSvgX(-14)} y={toSvgY(-26) + 1.6} fontSize="4.8" fontWeight="700" fill="#64748b" textAnchor="middle">CHURCH LANE</text>
          <text x={toSvgX(-14)} y={toSvgY(28) + 1.6} fontSize="4.8" fontWeight="700" fill="#64748b" textAnchor="middle">MILL ROAD</text>
          <text
            x={toSvgX(-28)}
            y={toSvgY(14)}
            fontSize="4.6"
            fontWeight="700"
            fill="#64748b"
            textAnchor="middle"
            transform={`rotate(-90 ${toSvgX(-28)} ${toSvgY(14)})`}
          >
            KINDLEWICK
          </text>
          <text
            x={toSvgX(28)}
            y={toSvgY(-13)}
            fontSize="4.6"
            fontWeight="700"
            fill="#64748b"
            textAnchor="middle"
            transform={`rotate(-90 ${toSvgX(28)} ${toSvgY(-13)})`}
          >
            STATION RD
          </text>
          <text
            x={toSvgX(54)}
            y={toSvgY(13)}
            fontSize="4.6"
            fontWeight="700"
            fill="#475569"
            textAnchor="middle"
            transform={`rotate(-90 ${toSvgX(54)} ${toSvgY(13)})`}
          >
            MEADOWS AVE
          </text>

          {/* Building Footprints */}
          {TOWN_BUILDINGS.filter(
            (b) => b.category !== 'bus_stop' && b.id !== 'victoria_park' && b.id !== 'kettle_dog_park' && b.id !== 'river_bridge_overlook'
          ).map((b) => {
            const x = toSvgX(b.x - b.w / 2);
            const y = toSvgY(b.z - b.d / 2);
            const w = Math.max(7, (b.w / 142) * 340);
            const h = Math.max(6, (b.d / 116) * 310);
            const isSel = b.id === selectedBuilding.id;
            return (
              <rect
                key={`fp_${b.id}`}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={1.8}
                fill={isSel ? '#bfdbfe' : b.id === 'public_garage' ? '#dbeafe' : '#ded8cb'}
                stroke={isSel ? '#1a73e8' : '#b7afa0'}
                strokeWidth={isSel ? 1.6 : 0.7}
                onClick={() => setSelectedId(b.id)}
                style={{ cursor: 'pointer' }}
              />
            );
          })}

          {/* Road-Snapped Google Blue Route Line */}
          <polyline
            points={polylineStr}
            fill="none"
            stroke="#1557b0"
            strokeWidth={5.2 / Math.sqrt(zoom)}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
          <polyline
            points={polylineStr}
            fill="none"
            stroke="#4285f4"
            strokeWidth={3.1 / Math.sqrt(zoom)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive Location Pins & Haloed Labels */}
          {filteredBuildings.map((b) => {
            const cx = toSvgX(b.x);
            const cy = toSvgY(b.z);
            const isSel = b.id === selectedBuilding.id;
            const showLabel = isSel || zoom >= 1.45 || alwaysShowLabelIds.has(b.id);
            const pinR = (isSel ? 7 : 4.2) / Math.sqrt(zoom);
            return (
              <g key={b.id} onClick={() => setSelectedId(b.id)} style={{ cursor: 'pointer' }}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={pinR}
                  fill={getPinColor(b)}
                  stroke="#ffffff"
                  strokeWidth={(isSel ? 2.1 : 1.2) / Math.sqrt(zoom)}
                />
                {b.id === 'public_garage' && (
                  <text x={cx} y={cy + 2 / Math.sqrt(zoom)} fontSize={5.5 / Math.sqrt(zoom)} fontWeight="900" fill="#ffffff" textAnchor="middle">
                    P
                  </text>
                )}
                {b.category === 'bus_stop' && (
                  <text x={cx} y={cy + 1.8 / Math.sqrt(zoom)} fontSize={4.8 / Math.sqrt(zoom)} fontWeight="900" fill="#ffffff" textAnchor="middle">
                    B
                  </text>
                )}
                {showLabel && (
                  <text
                    x={cx}
                    y={cy - (isSel ? 9 : 6.2) / Math.sqrt(zoom)}
                    fontSize={(isSel ? 7.2 : 5.3) / Math.sqrt(zoom)}
                    fontWeight={isSel ? '900' : '700'}
                    fill={isSel ? '#0f172a' : '#334155'}
                    textAnchor="middle"
                    stroke="#ffffff"
                    strokeWidth={2.1 / Math.sqrt(zoom)}
                    paintOrder="stroke"
                  >
                    {b.name}
                  </text>
                )}
              </g>
            );
          })}

          {/* Live Player Blue Dot */}
          <circle cx={toSvgX(state.playerPos.x)} cy={toSvgY(state.playerPos.z)} r={9 / Math.sqrt(zoom)} fill="#1a73e8" opacity="0.24" />
          <circle
            cx={toSvgX(state.playerPos.x)}
            cy={toSvgY(state.playerPos.z)}
            r={4.4 / Math.sqrt(zoom)}
            fill="#1a73e8"
            stroke="#ffffff"
            strokeWidth={2 / Math.sqrt(zoom)}
          />
        </svg>

        {/* Top-left count pill */}
        <div className="absolute top-2.5 left-2.5 bg-white/95 px-2.5 py-1 rounded-full border border-[#dfd8ca] text-[10px] font-bold text-slate-700 shadow-xs">
          {filteredBuildings.length} places · {zoom.toFixed(1)}x
        </div>

        {/* Google Maps Floating Zoom & Recenter Controls */}
        <div className="absolute right-2.5 bottom-9 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => adjustZoom(0.35)}
            className="w-7 h-7 rounded-lg bg-white border border-[#d6cfc0] text-slate-800 font-black text-sm shadow flex items-center justify-center cursor-pointer hover:bg-slate-50"
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(-0.35)}
            className="w-7 h-7 rounded-lg bg-white border border-[#d6cfc0] text-slate-800 font-black text-sm shadow flex items-center justify-center cursor-pointer hover:bg-slate-50"
            title="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={recenterOnPlayer}
            className="w-7 h-7 rounded-lg bg-white border border-[#d6cfc0] text-[#1a73e8] font-black text-xs shadow flex items-center justify-center cursor-pointer hover:bg-slate-50"
            title="Center on me"
          >
            ⌖
          </button>
        </div>

        {/* Bottom Map Legend Bar */}
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between bg-white/92 rounded-full px-2.5 py-1 border border-[#dfd8ca] text-[9px] font-bold text-slate-600">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1a73e8]" /> You</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#15803d]" /> Home</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#d97706]" /> Shop</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0284c7]" /> Transit</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#7c3aed]" /> Business</span>
        </div>
      </div>

      {/* Turn-by-Turn Place Sheet */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-black text-slate-900">{selectedBuilding.name}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{selectedBuilding.address}</div>
          </div>
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-[#1a73e8] border border-blue-200">
            {selectedBuilding.category.replace('_', ' ')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 bg-[#f8f6f1] rounded-xl p-2.5 border border-[#ebe5da] text-center">
          <div>
            <div className="text-[10px] text-slate-500 font-semibold">Distance</div>
            <div className="text-sm font-black text-slate-900">{route.distanceM} m</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 font-semibold">Walk</div>
            <div className="text-sm font-black text-slate-900">{route.walkMins} min</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 font-semibold">Drive / Bus</div>
            <div className="text-sm font-black text-slate-900">{route.driveMins} min</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Turn-by-Turn Street Route
          </div>
          {route.steps.map((st, idx) => (
            <div key={idx} className="text-xs text-slate-700 flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-blue-100 text-[#1a73e8] font-bold text-[10px] flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span>{st}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5">
          <button
            onClick={() => {
              onSetGps(selectedBuilding.id);
              pushToast(`🔵 Route started to ${selectedBuilding.name} — follow the blue street line!`, 'green', '🗺️');
              onClosePhone();
            }}
            className="flex-1 py-2.5 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Navigation size={14} /> Start · Follow blue line
          </button>
          <button
            onClick={() => onOpenApp('kettle_cabs')}
            className="px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
          >
            🚕 Cab
          </button>
          {state.gpsTargetId && (
            <button
              onClick={() => onSetGps(null)}
              className="px-2.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Quick Directory List */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3 space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
          All Kindlewick Destinations
        </div>
        <div className="max-h-44 overflow-y-auto space-y-1">
          {filteredBuildings.map((b) => (
            <button
              key={`list_${b.id}`}
              onClick={() => setSelectedId(b.id)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition cursor-pointer ${
                b.id === selectedBuilding.id ? 'bg-blue-50 text-blue-950 font-bold' : 'hover:bg-[#faf8f4] text-slate-700'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin size={13} style={{ color: getPinColor(b) }} className="shrink-0" />
                <span className="truncate">{b.name}</span>
              </span>
              <span className="text-[10px] text-slate-400 shrink-0 ml-2">{b.address}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 7. UPGRADED TODAY APP (Daily Hub + Storyline + Weather/SIM/Bills/Economy)
// =========================================================================
export const TodayUpgradedView: React.FC<NewAppProps> = ({
  state,
  onOpenApp,
}) => {
  const forecast = useMemo(
    () => buildWeatherForecast(state.season, state.weather, state.day, state.hour),
    [state.season, state.weather, state.day, state.hour]
  );

  const unpaidBills = state.bills.filter((b) => b.status !== 'paid');
  const overdueCount = state.bills.filter((b) => b.status === 'overdue').length;
  const activeChapter = STORY_CHAPTERS.find((c) => c.chapter === state.storyChapter) || STORY_CHAPTERS[0];
  const idsIssuedCount = [
    state.idWallet.aadhaar.issued,
    state.idWallet.pan.issued,
    state.idWallet.drivingLicence.issued,
    state.idWallet.passport.issued,
  ].filter(Boolean).length;

  const greeting =
    state.hour < 12 ? 'Good morning' : state.hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-3.5 pb-6">
      {/* Premium Today Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1b4332] via-[#22543d] to-[#132a13] text-white p-4 shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold text-emerald-200">
              {getDayName(state.day)} · Day {state.day} · {formatTime(state.hour, state.minute, state.settings.clock24h)}
            </div>
            <div className="text-xl font-black mt-0.5">
              {greeting}, {state.character.name}
            </div>
            <div className="text-xs text-emerald-100/85 mt-0.5">{state.currentHomeAddress}</div>
          </div>
          <button
            onClick={() => onOpenApp('weather')}
            className="bg-white/15 hover:bg-white/25 rounded-2xl px-3 py-2 text-right transition"
          >
            <div className="text-base font-black">{forecast.tempC}°C</div>
            <div className="text-[10px] text-emerald-100">{state.weather}</div>
          </button>
        </div>

        {/* Vital Strip */}
        <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-white/15 text-center">
          <div>
            <div className="text-[10px] text-emerald-200">Cash</div>
            <div className="text-sm font-black">£{state.cash.toFixed(0)}</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200">Credit Score</div>
            <div className="text-sm font-black">{state.creditScore}</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200">Happiness</div>
            <div className="text-sm font-black">{Math.round(state.happiness)}%</div>
          </div>
        </div>
      </div>

      {/* Quick Action Status Tiles (Directly Open Corresponding Apps) */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onOpenApp('recharge')}
          className={`p-3 rounded-2xl border text-left transition ${
            state.mobilePlan.daysLeft <= 0
              ? 'bg-rose-50 border-rose-300'
              : 'bg-white border-[#e5dfd3] hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <Smartphone size={16} className={state.mobilePlan.daysLeft <= 0 ? 'text-rose-600' : 'text-sky-700'} />
            <span className="text-[10px] font-bold text-slate-500">SIM 5G</span>
          </div>
          <div className="text-xs font-black text-slate-900 mt-1.5">
            {state.mobilePlan.daysLeft <= 0 ? 'Expired!' : `${state.mobilePlan.daysLeft} Days Left`}
          </div>
          <div className="text-[10px] text-slate-500 truncate">{state.mobilePlan.planName}</div>
        </button>

        <button
          onClick={() => onOpenApp('bills')}
          className={`p-3 rounded-2xl border text-left transition ${
            overdueCount > 0 ? 'bg-rose-50 border-rose-300' : 'bg-white border-[#e5dfd3] hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <Receipt size={16} className={overdueCount > 0 ? 'text-rose-600' : 'text-amber-700'} />
            <span className="text-[10px] font-bold text-slate-500">Bills</span>
          </div>
          <div className="text-xs font-black text-slate-900 mt-1.5">
            {unpaidBills.length} Unpaid{overdueCount > 0 ? ` (${overdueCount} Late)` : ''}
          </div>
          <div className="text-[10px] text-slate-500">Tap for AutoPay & Pay</div>
        </button>

        <button
          onClick={() => onOpenApp('id_wallet')}
          className="p-3 rounded-2xl bg-white border border-[#e5dfd3] hover:bg-slate-50 text-left transition"
        >
          <div className="flex items-center justify-between">
            <IdCard size={16} className="text-orange-600" />
            <span className="text-[10px] font-bold text-slate-500">ID Wallet</span>
          </div>
          <div className="text-xs font-black text-slate-900 mt-1.5">{idsIssuedCount} / 4 IDs Ready</div>
          <div className="text-[10px] text-slate-500">
            {state.idWallet.aadhaar.issued ? 'Aadhaar Verified' : 'Get Aadhaar & PAN'}
          </div>
        </button>

        <button
          onClick={() => onOpenApp('weather')}
          className="p-3 rounded-2xl bg-white border border-[#e5dfd3] hover:bg-slate-50 text-left transition"
        >
          <div className="flex items-center justify-between">
            <TrendingUp size={16} className="text-emerald-700" />
            <span className="text-[10px] font-bold text-slate-500">Economy</span>
          </div>
          <div className="text-xs font-black text-slate-900 mt-1.5">
            {state.economy.trend} ({state.economy.index.toFixed(2)}x)
          </div>
          <div className="text-[10px] text-slate-500">Inflation {state.economy.inflationPct}%</div>
        </button>
      </div>

      {/* Active Doorstep Deliveries */}
      {state.doorstepOrders.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200 p-3.5 space-y-2">
          <div className="text-xs font-black text-amber-900">
            📦 Incoming Doorstep Deliveries ({state.doorstepOrders.length})
          </div>
          {state.doorstepOrders.map((ord) => (
            <div key={ord.id} className="flex items-center justify-between text-xs bg-amber-50 rounded-xl px-3 py-2">
              <div>
                <div className="font-bold text-slate-900">{ord.itemName}</div>
                <div className="text-[10px] text-slate-500">{ord.tierLabel}</div>
              </div>
              <span className="text-xs font-black text-amber-800">
                {ord.etaHours < 24 ? `${Math.max(1, Math.ceil(ord.etaHours))}h` : `${Math.ceil(ord.etaHours / 24)}d`}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Storyline Chapter Progress */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Chapter {activeChapter.chapter} of 5 · Storyline
            </div>
            <div className="text-sm font-black text-slate-900">{activeChapter.title}</div>
          </div>
          <Award size={18} className="text-amber-600" />
        </div>
        <div className="text-xs text-slate-600 leading-relaxed">{activeChapter.summary}</div>
        <div className="space-y-1.5 pt-1">
          {activeChapter.objectives.map((obj) => {
            const done = state.storyStepsDone.includes(obj.id);
            return (
              <div
                key={obj.id}
                className={`flex items-center justify-between text-xs p-2 rounded-xl border ${
                  done ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-[#faf8f4] border-[#ece7dc] text-slate-700'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {done ? <Check size={14} className="text-emerald-700" /> : <Shield size={13} className="text-slate-400" />}
                  <span className={done ? 'line-through opacity-75' : 'font-semibold'}>{obj.label}</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-700">+£{obj.rewardCash}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kindlewick What's On & Tips */}
      <div className="bg-white rounded-2xl border border-[#e5dfd3] p-3.5 space-y-2">
        <div className="text-xs font-black text-slate-900">What&apos;s On in Kindlewick</div>
        <div className="text-xs text-slate-600 space-y-1.5">
          <div>• <strong>Kindlewick Public Car Garage</strong> on West Mill Rd is open 24/7 for safe covered parking.</div>
          <div>• <strong>Coupon Tip:</strong> Use <span className="font-mono font-bold text-emerald-700">WELCOME20</span> or <span className="font-mono font-bold text-emerald-700">KETTLEVIP</span> at checkout in any app!</div>
          <div>• <strong>Bin Day:</strong> Put your wheelie bin out Wednesday night for Thursday 08:00 collection.</div>
          <div>• <strong>KettleUPI:</strong> Pay via UPI anywhere for instant 2% cashback straight to your account.</div>
        </div>
      </div>
    </div>
  );
};
