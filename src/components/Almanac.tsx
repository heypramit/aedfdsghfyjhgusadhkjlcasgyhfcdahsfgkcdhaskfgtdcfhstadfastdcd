import { useState } from 'react';
import {
  BookOpen,
  MapPin,
  KeyRound,
  ChevronRight,
  Feather,
  Landmark,
  Heart,
  Lock,
  Clock3,
  X,
  Camera,
  Check,
} from 'lucide-react';
import type { GameState } from '../types/game';
import { TOWN_BUILDINGS, formatGBP, formatTime } from '../data/worldData';
import {
  actIndex,
  acts,
  bounds,
  chapters,
  contribute,
  debt,
  festival,
  knows,
  nextTasks,
  perform,
  storm,
} from '../state/almanac';
import './almanac.css';

export const endings = {
  hearthkeeper: 'The Hearthkeeper',
  survivor: 'The Street Survivor',
  sold: 'A new address',
};
function Resolution({ state: s }: { state: GameState }) {
  const a = s.almanac!;
  if (!a.verdict && !a.grace) return null;
  const gold = a.verdict === 'hearthkeeper',
    sold = a.verdict === 'sold';
  const status = gold
    ? 'Heritage protection granted'
    : sold
      ? 'Settlement accepted'
      : a.verdict
        ? 'Title granted'
        : s.day <= 52
          ? 'Co-signers’ extension'
          : 'Extension expired';
  const copy = gold
    ? 'Arthur lights the last lantern. At No. 13, the key turns twice. Clara’s street is safe.'
    : sold
      ? 'Vance has the deed. You keep the settlement and can rent No. 13 or move on.'
      : a.verdict
        ? a.reclaimed
          ? 'A new sign hangs over Books & Vinyl. The staff have their shop back.'
          : 'You keep your home. Across town, the record shop opens under a new name. Its staff need help buying back the lease.'
        : 'Arthur, Tully and Maureen have signed for you. Interest runs at ' +
          (s.day > 52 ? '2' : '1') +
          '% per day, capped at £30. Settle the lien for your verdict.';
  return (
    <div className="kw-resolution">
      <svg viewBox="0 0 440 86" width="100%" aria-hidden="true">
        <path d="M-8 0 Q220 53 448 0" fill="none" stroke="#d3b578" strokeWidth="1.2" />
        {Array.from({ length: 9 }, (_, i) => {
          const x = 20 + i * 50,
            y = 6 + 21 * (1 - ((x - 220) / 220) ** 2);
          return (
            <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
              <g className="kw-light" style={{ animationDelay: -i * 0.47 + 's' }}>
                <path stroke="#eac687" d="M0 0v36" />
                <ellipse cy="18" rx="10" ry="12" fill={i % 2 ? '#ffcf6a' : '#ff9766'} />
                <ellipse cy="18" rx="5" ry="12" fill="#fff7ae" opacity=".55" />
                <path stroke="#764532" strokeWidth="3" d="M-5 6h10M-5 30h10" />
              </g>
            </g>
          );
        })}
      </svg>
      <strong>{status}</strong>
      <p>{copy}</p>
    </div>
  );
}
export function JournalButton({ state: s, open }: { state: GameState; open: () => void }) {
  const a = s.almanac!;
  const tasks = nextTasks(s);
  const ready = tasks.find((t) => t.ready);
  const label = s.activeShift?.express
    ? 'Arthur · return by 18:00'
    : (ready?.title ?? (a.verdict ? endings[a.verdict] : a.grace ? 'The Co-Signer’s Grace' : tasks[0]?.title));
  return (
    <button
      onClick={open}
      className={'kw-tab ' + (ready ? 'kw-now' : '')}
      title="Open the Almanac (J)"
      aria-label="Open the Almanac"
    >
      <BookOpen size={19} />
      <span>
        <small>
          DAY {s.day} · {a.pages.length}/6 PAGES · {a.trust} TRUST
        </small>
        <b>{label}</b>
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
export function AlmanacSummary({ state: s }: { state: GameState }) {
  const a = s.almanac!;
  return (
    <div className="bg-[#faf3dc] rounded-2xl border border-amber-800/25 p-4 text-[#153c33] text-xs">
      <b className="font-serif text-xl">The Kindlewick Almanac</b>
      <p>
        {a.verdict ? endings[a.verdict] : acts[actIndex(s.day)]} · {a.pages.length}/6 pages
      </p>
      <p className="my-2">
        Trust {a.trust} · Pressure {a.pressure} · {formatGBP(debt(a))} due
      </p>
      <p>{a.entries[0]?.text}</p>
    </div>
  );
}
type Props = {
  state: GameState;
  update: (fn: (p: GameState) => GameState) => void;
  close: () => void;
  capture: () => void;
  skip: (h: number) => void;
  drive: () => void;
};
export function Almanac({ state: s, update, close, capture, skip, drive }: Props) {
  const [tab, select] = useState('Leads');
  const [confirm, ask] = useState('');
  const [amount, input] = useState('');
  const [feedback, say] = useState('');
  const a = s.almanac!,
    index = actIndex(s.day),
    tasks = nextTasks(s),
    due = debt(a);
  const busy = !!s.activeShift || !!s.activeScranGig || !!s.activeTaxi || s.vehicleMode !== 'foot';
  const available = tasks.filter((t) => t.ready);
  const title = a.verdict ? endings[a.verdict] : a.grace ? 'The Co-Signer’s Grace' : acts[index];
  const run = (id: string) => {
    if (['ducks', 'rail', 'commute'].includes(id)) {
      close();
      capture();
      return;
    }
    if (['sell', 'hearing', 'loft', 'car', 'shop'].includes(id) && confirm !== id) {
      ask(id);
      return;
    }
    update((p) => perform(p, id));
    ask('');
    if (id === 'express') {
      drive();
      close();
    }
    if (id === 'loft') close();
  };
  const pay = (value: number) => {
    if (!Number.isFinite(value) || value < 0.01 || value > s.cash || value > due) {
      say('Enter an amount you have in cash, up to the outstanding balance.');
      return;
    }
    update((p) => contribute(p, value));
    input('');
    say(formatGBP(value) + ' credited to the deed.');
  };
  return (
    <div className="kw-shade" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="The Kindlewick Almanac"
        className="kw-book"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <div className="kw-flex">
            <span className="kw-small">
              <Feather size={15} /> THE KINDLEWICK ALMANAC
            </span>
            <button aria-label="Close book" autoFocus onClick={close}>
              <X size={19} />
            </button>
          </div>
          <h1>{title}</h1>
          <div className="kw-flex">
            <span>
              Day {s.day} · {formatTime(s.hour, s.minute)} · {formatGBP(s.cash)} in hand
            </span>
            <b>
              {a.verdict
                ? 'Free play'
                : a.grace
                  ? s.day <= 52
                    ? 'Grace to day 52'
                    : 'After grace'
                  : 'Act ' + (index + 1) + ' · Days ' + bounds[index]}
            </b>
          </div>
          <div className="kw-stats">
            {[
              ['Town trust', a.trust],
              ['Pressure', a.pressure],
              ['Pages', a.pages.length],
            ].map(([name, v], i) => (
              <div key={name}>
                <div className="kw-flex">
                  <span>{name}</span>
                  <b>
                    {v}
                    {i === 2 ? '/6' : ''}
                  </b>
                </div>
                <i>
                  <em style={{ width: (Number(v) / (i === 2 ? 6 : 100)) * 100 + '%' }} />
                </i>
              </div>
            ))}
          </div>
        </header>
        <nav>
          {['Leads', 'Pages', 'Deed', 'Letters'].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                select(t);
                ask('');
                say('');
              }}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="kw-paper" key={tab + (a.verdict || a.grace || '')}>
          {tab === 'Leads' && (
            <>
              <button className="kw-due kw-flex" onClick={() => select('Deed')}>
                <span>
                  <Landmark size={16} />
                  {a.verdict ? 'Deed closed' : due ? 'Tax lien · ' + formatGBP(due) + ' left' : 'Deed paid'}
                </span>
                {!a.verdict && <b>Review & pay →</b>}
              </button>
              <Resolution state={s} />
              {s.day >= 17 && s.day < 20 && !a.verdict && (
                <p className="kw-alert">
                  Assessment ·{' '}
                  {a.paid >= 1200 ? 'Settled' : formatGBP(1200 - a.paid) + ' to pay by the end of day 19'}
                </p>
              )}
              {storm(s) && (
                <p className="kw-alert">
                  Blackout · No street traffic. Outdoor hunger and exertion are doubled until day 25.
                </p>
              )}
              {festival(s) && !a.verdict && (
                <p className="kw-alert">
                  Lantern week · Reach 75 trust, restore all six pages and clear the lien before the hearing.
                </p>
              )}
              {s.activeShift?.express && (
                <p className="kw-alert">
                  Last Mile · {s.activeShift.progress}/4 · {s.activeShift.stops?.find((x) => !x.done)?.name}. Brake
                  and press E by the marker before 18:00.
                </p>
              )}
              <blockquote>
                <b>
                  {a.entries[0]?.who} · Day {a.entries[0]?.day}
                </b>
                <p>{a.entries[0]?.text}</p>
              </blockquote>
              {busy && <p>Finish your trip and return to foot to interact.</p>}
              {[...available, ...tasks.filter((t) => !t.ready)].map((t) => {
                const b = TOWN_BUILDINGS.find((b) => b.id === t.place);
                return (
                  <article key={t.id}>
                    <div className="kw-flex">
                      <h2>{t.title}</h2>
                      {t.ready && !busy && <strong>Here now</strong>}
                    </div>
                    <p>{t.text}</p>
                    <div className="kw-row">
                      {t.button && t.ready && !busy && (
                        <button className="kw-main" onClick={() => run(t.id)}>
                          {confirm === t.id ? 'Confirm · ' : ''}
                          {t.button}
                        </button>
                      )}
                      {t.id === 'vance' && t.ready && !busy && (
                        <button className="kw-danger" onClick={() => run('sell')}>
                          {confirm === 'sell' ? 'Confirm sale & end story' : 'Sell · £1,500'}
                        </button>
                      )}
                      {b && !t.ready && !busy && (
                        <button
                          onClick={() => {
                            update((p) => ({ ...p, gpsTargetId: b.id }));
                            close();
                          }}
                        >
                          <MapPin size={14} />
                          Route · {b.name}
                        </button>
                      )}
                    </div>
                    {confirm === 'sell' && t.id === 'vance' && (
                      <p>
                        Permanent choice. Your lien is cleared and you stay as a tenant at £72 per week. The
                        heritage story ends.
                      </p>
                    )}
                    {confirm === 'hearing' && t.id === 'hearing' && (
                      <p>
                        {a.pages.length === 6 && a.trust >= 75
                          ? 'The town qualifies for protection.'
                          : 'You will keep the house, but Books & Vinyl will be sold.'}
                      </p>
                    )}
                  </article>
                );
              })}
              {a.read && s.scene === 'home' && !busy && !s.viewingPropertyId && (
                <article>
                  <h2>Wait by the clock</h2>
                  <p>Time passes normally for hunger, bills and deadlines. Visit the bed to recover energy.</p>
                  <div className="kw-row">
                    {[8, 12, 18].map((h) => (
                      <button
                        key={h}
                        onClick={() => {
                          skip(((h * 60 - s.hour * 60 - s.minute + 1440) % 1440 || 1440) / 60);
                          close();
                        }}
                      >
                        <Clock3 size={14} />
                        {h <= s.hour ? 'Tomorrow ' : ''}
                        {h}:00
                      </button>
                    ))}
                  </div>
                </article>
              )}
              {!a.verdict && (
                <p>
                  Breakfast 08–10 · Lunch 12–14 · Supper 18–20
                  <br />
                  Rush orders pay double tips. Use ID Wallet for work permits.
                </p>
              )}
            </>
          )}
          {tab === 'Pages' && (
            <>
              <p>
                <KeyRound size={15} /> Brass key · Satchel · Bread tin {a.dog ? '· Whistle' : ''}
              </p>
              {a.camera && (
                <p>
                  <Camera size={15} /> Vintage camera · {a.photos.length * 10} heritage points
                </p>
              )}
              {chapters.map(([name, body, buff], i) => (
                <article key={name} className={knows(a, i + 1) ? 'kw-leaf' : ''}>
                  <div className="kw-flex">
                    <h2>
                      {i + 1}. {name}
                    </h2>
                    {knows(a, i + 1) ? <Check size={17} /> : <Lock size={14} />}
                  </div>
                  {knows(a, i + 1) ? (
                    <>
                      <p>{body}</p>
                      <b>{buff}</b>
                    </>
                  ) : (
                    <p>Missing · First available on day {[1, 8, 8, 21, 27, 27][i]}</p>
                  )}
                </article>
              ))}
              {a.market && (
                <p>
                  Market pact · Reach 45 trust for discounted groceries, fuel and furniture, faster sleep recovery
                  and Clockmaker’s stew.
                </p>
              )}
            </>
          )}
          {tab === 'Deed' && (
            <>
              <h2>13 Kindlewick · Final notice</h2>
              {!a.verdict && !a.grace && (
                <p>
                  Pay £3,200 by the end of day 42. The assessment is the first £1,200 of that total, due before day
                  20.
                </p>
              )}
              {a.grace && !a.verdict && (
                <p>
                  Pay the remainder to close the case. Make sure you have all six pages and 75 trust first if you
                  want to protect the street.
                </p>
              )}
              <article>
                {[
                  ['Original lien', 3200],
                  ['Grace interest', a.interest],
                  [a.verdict === 'sold' ? 'Settled by sale' : 'Credited', a.paid],
                  ['Outstanding', due],
                ].map(([k, v]) => (
                  <div key={k} className="kw-flex">
                    <span>{k}</span>
                    <b>{formatGBP(Number(v))}</b>
                  </div>
                ))}
              </article>
              {due > 0 && (
                <>
                  <div className="kw-row">
                    <input
                      type="number"
                      min=".01"
                      step=".01"
                      aria-label="Payment amount"
                      placeholder="Cash amount"
                      value={amount}
                      onChange={(e) => input(e.target.value)}
                    />
                    <button className="kw-main" onClick={() => pay(Number(amount))}>
                      Pay
                    </button>
                    {[50, 200, due]
                      .filter((v, i, l) => v <= due && l.lastIndexOf(v) === i)
                      .map((v) => (
                        <button disabled={v > s.cash} key={v} onClick={() => pay(v)}>
                          {v === due ? 'Clear lien' : 'Pay ' + formatGBP(v)}
                        </button>
                      ))}
                  </div>
                </>
              )}
              <p role="status">{feedback}</p>
              <h2>
                <Heart size={17} /> The heritage vote
              </h2>
              {a.verdict ? (
                <Resolution state={s} />
              ) : (
                <>
                  <p>
                    Bring six pages and 75 trust to earn the upstairs blueprint. Missed deadlines raise pressure.
                    At 30 pressure, weekly utility surcharges apply until you find the charter.
                  </p>
                  <p>
                    Help Maureen and serve rush queues to earn trust. Your first duck feed each day restores 8
                    energy and adds 1 trust. Missed pages can still be recovered before your verdict.
                  </p>
                </>
              )}
            </>
          )}
          {tab === 'Letters' &&
            a.entries.map((m, i) => (
              <blockquote key={i}>
                <b>
                  {m.who} · Day {m.day}
                </b>
                <p>{m.text}</p>
              </blockquote>
            ))}
        </div>
      </section>
    </div>
  );
}
