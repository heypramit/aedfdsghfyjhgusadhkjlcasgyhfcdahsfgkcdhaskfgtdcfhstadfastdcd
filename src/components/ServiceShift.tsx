import {peak} from '../state/almanac';
import { useState, useEffect, useRef } from 'react';
import { Clock3, X, Check, Users, Utensils } from 'lucide-react';
import type { JobMinigameModalProps } from './JobMinigameModal';
const cafe = [
  ['Rosemary toastie', 'Butter bread', 'Layer cheddar', 'Press until golden', 'Cut & plate'],
  ['Flat white', 'Grind beans', 'Pull espresso', 'Steam milk', 'Pour rosetta'],
  ['Market soup', 'Chop vegetables', 'Simmer stock', 'Blend soup', 'Add croutons'],
  ['Breakfast roll', 'Toast roll', 'Grill bacon', 'Fry egg', 'Assemble roll'],
  ['Cream tea', 'Warm scone', 'Add jam', 'Spoon cream', 'Brew tea'],
  ['Iced latte', 'Pull espresso', 'Fill with ice', 'Add cold milk', 'Pour coffee'],
];
const restaurant = [
  ['Tikka masala', 'Marinate chicken', 'Grill skewers', 'Simmer sauce', 'Plate with rice'],
  ['Garlic naan', 'Knead dough', 'Stretch dough', 'Bake in tandoor', 'Brush garlic butter'],
  ['Vegetable samosas', 'Spice potatoes', 'Fill pastry', 'Fold & seal', 'Fry until crisp'],
  ['Lamb biryani', 'Toast spices', 'Brown lamb', 'Layer rice', 'Steam under lid'],
  ['Mango lassi', 'Slice mango', 'Add yoghurt', 'Blend with ice', 'Finish with mint'],
];
const names = ['Meera', 'Arthur', 'Samir', 'Amara', 'Toby', 'Doris', 'Callum', 'Chloe'];
type Guest = { id: number; item: string[]; patience: number; name: string };
export function ServiceShift({
  kind,
  title,
  businessMenu,
  hour = 9,
  onComplete,
  onCancel,
  onLine,
}: JobMinigameModalProps) {
  const menu =
    kind === 'tandoori'
      ? restaurant
      : kind === 'business_counter' && businessMenu?.length
        ? businessMenu.map((m) => [
            m.name,
            ...(/pizza|margherita|pepperoni/i.test(m.name)
              ? ['Stretch dough', 'Spread sauce', 'Add toppings', 'Bake in oven']
              : ['Read ticket', 'Measure ingredients', 'Mix to order', 'Seal & label']),
          ])
        : cafe;
  const shiftHour = useRef(hour).current;
  const rush=peak(shiftHour);
  const guest = (id: number): Guest => ({
    id,
    item: rush&&id%2===1?[menu[id%menu.length][0]+' + tea',...menu[id%menu.length].slice(1),'Steep tea','Add milk jug']:menu[id % menu.length],
    name: names[id % names.length],
    patience: 100,
  });
  const [sim, set] = useState(() => ({
    line: [guest(0), guest(1)],
    served: 0,
    lost: 0,
    tips: 0,
    step: -1,
    time: 75,
    serial: 2,
    note: 'Take the first order. Read the ticket and choose each step in order.',
  }));
  const lead = sim.line[0];
  const done = sim.time <= 0 || sim.served === 5,
    paid = useRef(false);
  const lineIds = sim.line.map((g) => g.id).join(',');
  useEffect(() => {
    onLine?.(sim.line.map((g) => g.id));
  }, [lineIds]);
  useEffect(() => () => onLine?.(undefined), []);
  useEffect(() => {
    if (done) {
      if (!paid.current) {
        paid.current = true;
        onComplete({
          shiftHour,served: sim.served,
          tips: sim.tips,
          stars: Math.max(1, sim.served - Math.floor(sim.lost / 2)),
          summary: sim.served + ' orders · ' + sim.lost + ' walkouts',
        });
      }
      return;
    }
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      set((s) => {
        const time = s.time - 1;
        let line = s.line.map((g, i) => ({ ...g, patience: g.patience - (rush?1.22:1)*(i === 0 ? 4 : i === 1 ? 2 : 1) }));
        const left = line.filter((g) => g.patience <= 0);
        line = line.filter((g) => g.patience > 0);
        let serial = s.serial;
        if (!line.length || time % (rush ? 4 : 9) === 0) {
          const count = Math.min(rush ? 2 : 1, 5 - line.length);
          for (let i = 0; i < count; i++) line.push(guest(serial++));
        }
        return {
          ...s,
          time,
          line,
          serial,
          lost: s.lost + left.length,
          step: line[0].id === s.line[0].id ? s.step : -1,
          note: left.length ? left[0].name + ' left after waiting too long.' : s.note,
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rush, done]);
  const steps = lead.item.slice(1);
  function serve() {
    set((s) => {
      if (s.step !== steps.length) return s;
      const tip = (rush?2:1)*(lead.patience > 64 ? 3.75 : lead.patience > 30 ? 2 : 1);
      const rest = s.line.slice(1);
      return {
        ...s,
        served: s.served + 1,
        tips: s.tips + tip,
        line: rest.length ? rest : [guest(s.serial)],
        serial: rest.length ? s.serial : s.serial + 1,
        step: -1,
        note: lead.name + ' collected ' + lead.item[0] + ' · £' + tip.toFixed(2) + ' tip',
      };
    });
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end p-3 sm:p-6 bg-black/20">
      <section className="bg-[#fffaf0] rounded-3xl w-full sm:max-w-[408px] shadow-xl overflow-y-auto max-h-full text-[#183b31] text-sm">
        <header className="p-5 bg-[#173f35] text-white flex justify-between items-center">
          <div>
            <p className="text-[#f6d697] uppercase font-bold text-[10px] tracking-widest">
              {rush ? 'Rush hour · 2× tips' : 'Counter service'} · {sim.served}/5 served
            </p>
            <b className="text-lg">{title}</b>
          </div>
          <span className="flex items-center gap-1">
            <Clock3 size={16} />
            {sim.time}s
          </span>
          <button onClick={onCancel} aria-label="Quit shift">
            <X />
          </button>
        </header>
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Users size={15} />
            Queue · {sim.line.length} <span className="ml-auto">Tips £{sim.tips.toFixed(2)}</span>
          </div>
          {sim.line.map((g, i) => (
            <div key={g.id} className="kw-guest">
              <div className="flex gap-2 justify-between text-xs">
                <b>
                  {i + 1}. {g.name}
                </b>
                <span>
                  {g.patience < 20 ? '“I’ll have to go!”' : g.patience < 40 ? '“How much longer?”' : g.item[0]}
                </span>
                {g.patience}%
              </div>
              <div className="h-1.5 mt-1 rounded-full bg-stone-200">
                <div
                  style={{ width: g.patience + '%', background: g.patience < 30 ? '#b6402b' : '#579671' }}
                  className="rounded-full h-full transition-all"
                />
              </div>
            </div>
          ))}
          <div className="rounded-xl p-3 text-xs bg-[#f7e9c8]" role="status">
            {sim.note}
          </div>
          <div className="bg-white rounded-xl p-3 border border-stone-200">
            <b className="flex gap-2">
              <Utensils size={17} />
              {lead.name} · {lead.item[0]}
            </b>
            {sim.step >= 0 &&
              steps.map((v, i) => (
                <div
                  key={v}
                  className={
                    'flex gap-2 items-center text-xs mt-2 ' + (i === sim.step ? 'font-extrabold' : 'opacity-70')
                  }
                >
                  {i < sim.step ? <Check size={13} /> : i + 1} {v}
                </div>
              ))}
          </div>
          {sim.step === -1 ? (
            <button
              className="bg-emerald-900 text-white w-full p-3 rounded-xl font-bold"
              onClick={() => set((s) => ({ ...s, step: 0, note: 'Prepare the ticket from top to bottom.' }))}
            >
              Take order
            </button>
          ) : sim.step === steps.length ? (
            <button className="bg-emerald-900 text-white w-full p-3 rounded-xl font-bold" onClick={serve}>
              Serve {lead.name}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {[2, 0, 3, 1]
                .map((i) => (i + lead.id) % 4)
                .map((i) => (
                  <button
                    key={i}
                    disabled={i < sim.step}
                    className="bg-white p-3 border border-stone-300 rounded-xl text-xs font-bold disabled:opacity-40"
                    onClick={() =>
                      set((s) =>
                        i === s.step
                          ? { ...s, step: i + 1, note: steps[i] + ' ✓' }
                          : {
                              ...s,
                              line: s.line.map((g, j) =>
                                j ? g : { ...g, patience: Math.max(1, g.patience - 7) },
                              ),
                              note: 'Check the ticket · ' + steps[s.step] + ' comes next.',
                            },
                      )
                    }
                  >
                    {steps[i]}
                  </button>
                ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
