import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Footprints,
  Glasses,
  Leaf,
  PersonStanding,
  Redo2,
  Rotate3d,
  RotateCcw,
  Scissors,
  Shirt,
  Smile,
  Undo2,
  UserRound,
  Zap,
} from 'lucide-react';
import type { CharacterConfig as Config, Accessory } from '../types/game';
import {
  applyLook,
  beardStyles,
  builds,
  bottoms,
  extras,
  fabrics,
  hairCuts,
  hats,
  looks,
  shoes,
  tops,
  worn,
} from '../data/character';
import { StudioPreview, type Focus } from '../engine/character/preview';
import type { Motion } from '../engine/character/avatar';
import './characterStudio.css';

interface Props {
  initialConfig: Config;
  mode?: 'new_life' | 'mirror' | 'wardrobe' | 'studio';
  onBack: () => void;
  onConfirm: (cfg: Config) => void;
}

const tabs = { You: UserRound, Face: Smile, Hair: Scissors, Clothes: Shirt, Extras: Glasses };
type Tab = keyof typeof tabs;
const palette = [
  '#faf1de',
  '#e0bd96',
  '#b68155',
  '#9e4f36',
  '#763348',
  '#c8786d',
  '#c89a4a',
  '#496253',
  '#20877b',
  '#295273',
  '#383955',
  '#22252b',
];
const skins = [
  '#f6d9c8',
  '#e6b89c',
  '#daa57e',
  '#d19166',
  '#ba7953',
  '#a96545',
  '#844732',
  '#693a2b',
  '#48291e',
  '#341c16',
];
const hairColors = [
  '#17151a',
  '#291d20',
  '#49271f',
  '#713e2b',
  '#a0542e',
  '#c3905a',
  '#e6c88d',
  '#dad7d1',
  '#706669',
  '#944868',
  '#563967',
  '#1f6562',
];
const eyes = ['#231924', '#472d22', '#88543c', '#b78139', '#4d644a', '#58877b', '#4a7693', '#73849c', '#2c3e50'];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const names = Object.keys(looks);
const motions = [
  ['idle', PersonStanding],
  ['walk', Footprints],
  ['run', Zap],
] as const;
const initial = (c: Config): Config => ({
  frame: c.pronouns === 'she/her' ? 'Feminine' : c.pronouns === 'he/him' ? 'Masculine' : 'Neutral',
  browStyle: 'Soft',
  faceShape: 'Oval',
  fit: 'Regular',
  eyeColor: '#2c3e50',
  expression: 'Friendly',
  bodyBuild: 'Average',
  shoeStyle: 'Trainers',
  bottomStyle: 'Jeans',
  metalColor: '#d6ac6e',
  accessoryColor: '#493838',
  accentColor: '#f1dfbd',
  ...c,
  accessories: worn(c),
  accessory: 'None',
});

export function CharacterCreator({ initialConfig, mode = 'new_life', onBack, onConfirm }: Props) {
  const mirror = mode === 'mirror',
    wardrobe = mode === 'wardrobe',
    fresh = mode === 'new_life';
  const available: Tab[] = mirror
    ? ['Face', 'Hair']
    : wardrobe
      ? ['Clothes', 'Extras']
      : ['You', 'Face', 'Hair', 'Clothes', 'Extras'];
  const [tab, setTab] = useState<Tab>(available[0]);
  const [startingConfig] = useState(() => initial(fresh ? applyLook(initialConfig, 'Off duty') : initialConfig));
  const [config, setConfig] = useState(startingConfig);
  const [history, setHistory] = useState<Config[]>([]);
  const [future, setFuture] = useState<Config[]>([]);
  const [focus, setFocus] = useState<Focus>(mirror ? 'Face' : 'Full');
  const [motion, setMotion] = useState<Motion>('idle');
  const [preset, setPreset] = useState<string | null>(fresh ? 'Off duty' : null);
  const [collection, setCollection] = useState<'Men' | 'Women' | 'All'>(fresh ? 'Men' : 'All');
  const visibleNames = names.filter(
    (n) => collection === 'All' || looks[n].frame === (collection === 'Men' ? 'Masculine' : 'Feminine'),
  );
  const preview = useRef<StudioPreview | null>(null),
    host = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const edit = useRef({ key: '', at: 0 });
  useEffect(() => {
    const scene = new StudioPreview(host.current!);
    preview.current = scene;
    return () => {
      scene.dispose();
      preview.current = null;
    };
  }, []);
  useEffect(() => {
    preview.current?.setConfig(config);
  }, [config]);
  useEffect(() => {
    if (preview.current) {
      preview.current.focus = focus;
      preview.current.motion = motion;
    }
  }, [focus, motion]);
  function change(patch: Partial<Config>, continuous = '') {
    const now = performance.now();
    if (!continuous || continuous !== edit.current.key || now - edit.current.at > 650)
      setHistory((old) => [...old.slice(-39), config]);
    edit.current = { key: continuous, at: now };
    setConfig({ ...config, ...patch });
    setFuture([]);
    if (!('name' in patch || 'pronouns' in patch)) setPreset(null);
    if ('frame' in patch && !('name' in patch)) {
      setCollection(patch.frame === 'Masculine' ? 'Men' : patch.frame === 'Feminine' ? 'Women' : 'All');
    }
    if (focus === 'Town') return;
    if ('hatStyle' in patch || 'glasses' in patch || 'hatColor' in patch) {
      setFocus('Face');
      preview.current?.front();
    } else if ('shoeStyle' in patch || 'shoeColor' in patch || 'bottomStyle' in patch) {
      setFocus('Full');
    }
  }
  function undo(redo = false) {
    const items = redo ? future : history;
    if (!items.length) return;
    (redo ? setHistory : setFuture)((old) => [...old, config]);
    (redo ? setFuture : setHistory)(items.slice(0, -1));
    setConfig(items[items.length - 1]);
    setPreset(null);
    edit.current.key = '';
  }
  function shuffle() {
    const features = {
      hairStyle: pick(hairCuts),
      hairColor: pick(hairColors),
      eyeColor: pick(eyes),
      freckles: Math.random() > 0.6,
    };
    const outfit = {
      topStyle: pick(tops),
      bottomStyle: pick(bottoms),
      topPattern: pick(fabrics),
      shoeStyle: pick(shoes),
      topColor: pick(palette),
      bottomColor: pick(palette),
      accessories: [...new Set([pick(extras), pick(extras), pick(extras)])],
    };
    change(
      mirror
        ? features
        : wardrobe
          ? outfit
          : {
              ...features,
              ...outfit,
              bodyBuild: pick(builds),
              faceShape: pick(['Round', 'Long', 'Angular', 'Square', 'Oval', 'Heart'] as const),
              facialHair: config.frame === 'Masculine' ? pick(beardStyles) : 'None',
              beardColor: undefined,
            },
    );
  }
  function switchTab(next: Tab) {
    setTab(next);
    if (focus !== 'Town') setFocus(['Hair', 'Face'].includes(next) ? 'Face' : 'Full');
    if (scroll.current) scroll.current.scrollTop = 0;
  }
  const equipped = worn(config);
  function toggle(item: Accessory) {
    change({ accessories: equipped.includes(item) ? equipped.filter((a) => a !== item) : [...equipped, item] });
    if (focus === 'Town') return;
    if (!equipped.includes(item) && item === 'Backpack') {
      setFocus('Outfit');
      preview.current?.front();
      preview.current?.rotate(Math.PI - 0.33);
    } else if (['Hair clips', 'Headphones', 'Hoops'].includes(item)) {
      setFocus('Face');
      preview.current?.front();
      preview.current?.rotate(-0.52);
    } else {
      setFocus('Outfit');
      preview.current?.front();
      preview.current?.rotate(item === 'Bracelet' ? 0.95 : -0.82);
    }
  }
  const choices = (label: string, key: keyof Config, values: readonly string[], wide = false) => (
    <fieldset>
      <legend>{label}</legend>
      <div className={'kw-options' + (wide ? ' kw-wide' : '')}>
        {values.map((value) => (
          <button
            key={value}
            aria-pressed={config[key] === value}
            onClick={() =>
              change(
                key === 'topStyle' && value === 'Dress' && !config.bottomStyle?.includes('skirt')
                  ? { topStyle: value, bottomStyle: 'Midi skirt' }
                  : { [key]: value },
              )
            }
          >
            {value}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const swatches = (label: string, key: keyof Config, colors = palette) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="kw-colors">
        {colors.map((color) => (
          <button
            key={color}
            style={{ background: color }}
            title={label + ' ' + color}
            aria-label={label + ' ' + color}
            aria-pressed={config[key] === color}
            onClick={() => change({ [key]: color })}
          >
            {config[key] === color && <Check size={15} />}
          </button>
        ))}
        <label className="kw-custom" title={'Custom ' + label.toLowerCase()}>
          <input
            aria-label={'Custom ' + label.toLowerCase()}
            type="color"
            value={String(config[key] ?? (key === 'beardColor' ? config.hairColor : colors[0]))}
            onChange={(e) => change({ [key]: e.target.value }, key)}
          />
        </label>
      </div>
    </fieldset>
  );
  const slider = (label: string, key: keyof Config, min: number, max: number, base = 100) => (
    <label className="kw-slider">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={Number(config[key] ?? base)}
        onChange={(e) => change({ [key]: Number(e.target.value) }, key)}
      />
      <output>{config[key] ?? base}%</output>
    </label>
  );
  const eyewear = choices('Eyewear', 'glasses', ['None', 'Round', 'Square', 'Sunglasses']);
  const icon = (title: string, Icon: typeof Undo2, action: () => void, disabled = false) => (
    <button className="kw-icon" title={title} aria-label={title} onClick={action} disabled={disabled}>
      <Icon size={18} />
    </button>
  );
  return (
    <section className="kw-studio" role="dialog" aria-modal="true" aria-label="Character studio">
      <div className="kw-stage">
        <div className="kw-stageTop">
          <button className="kw-back" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div className="kw-focus">
            {(['Full', 'Face', 'Outfit', 'Town'] as Focus[]).map((f) => (
              <button
                key={f}
                aria-label={f === 'Full' ? 'Full body' : undefined}
                aria-pressed={focus === f}
                onClick={() => setFocus(f)}
              >
                {f === 'Face' ? 'Portrait' : f}
              </button>
            ))}
          </div>
        </div>
        <div
          className="kw-viewport"
          data-focus={focus}
          ref={host}
          aria-label="Drag to rotate character"
          onPointerDown={(e) => {
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onPointerMove={(e) => {
            if (drag.current !== null) {
              preview.current?.rotate((e.clientX - drag.current) * 0.015);
              drag.current = e.clientX;
            }
          }}
        />
        <div className="kw-rotate">
          {icon('Turn left', ChevronLeft, () => preview.current?.rotate(-Math.PI / 4))}
          <button title="Face forward" onClick={() => preview.current?.front()}>
            <Rotate3d size={19} /> <span>Drag to rotate</span>
          </button>
          {icon('Turn right', ChevronRight, () => preview.current?.rotate(Math.PI / 4))}
        </div>
        <div className="kw-actions">
          {motions.map(([m, Icon]) => (
            <button key={m} aria-pressed={motion === m} onClick={() => setMotion(m)}>
              <Icon size={16} />
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="kw-editor">
        <header>
          <div>
            <p className="kw-brand">
              <Leaf size={14} /> Kindlewick
            </p>
            <h1>{mirror ? 'Dressing mirror' : wardrobe ? 'Wardrobe' : 'Character studio'}</h1>
          </div>
          <div className="kw-tools">
            {icon('Undo', Undo2, () => undo(), !history.length)}
            {icon('Redo', Redo2, () => undo(true), !future.length)}
            {icon('Randomise', Dices, shuffle)}
          </div>
        </header>
        <nav>
          {available.map((t) => {
            const Icon = tabs[t];
            return (
              <button key={t} aria-pressed={tab === t} onClick={() => switchTab(t)}>
                <Icon size={17} />
                {t}
              </button>
            );
          })}
        </nav>
        <div className="kw-scroll" ref={scroll}>
          {tab === 'You' && (
            <>
              <label className="kw-name">
                Name
                <input
                  maxLength={24}
                  value={config.name}
                  onChange={(e) => change({ name: e.target.value }, 'name')}
                />
              </label>
              <fieldset>
                <legend>Starting looks</legend>
                <div className="kw-options kw-groups" role="group" aria-label="Look collection">
                  {(['Men', 'Women', 'All'] as const).map((label) => (
                    <button key={label} aria-pressed={collection === label} onClick={() => setCollection(label)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="kw-looks">
                  {visibleNames.map((n) => (
                    <button
                      key={n}
                      aria-pressed={preset === n}
                      onClick={() => {
                        change(applyLook(config, n));
                        setPreset(n);
                        if (focus !== 'Town') setFocus('Full');
                        preview.current?.front();
                      }}
                    >
                      <span>
                        {[looks[n].hairColor, looks[n].topColor, looks[n].bottomColor].map((color, i) => (
                          <i key={i} style={{ background: color }} />
                        ))}
                      </span>
                      <b>{n}</b>
                      <small>
                        {looks[n].hairStyle} · {looks[n].bodyBuild ?? 'Average'}
                      </small>
                    </button>
                  ))}
                </div>
              </fieldset>
              {choices('Frame', 'frame', ['Feminine', 'Neutral', 'Masculine'])}
              {choices('Build', 'bodyBuild', builds, true)}
              {slider('Shoulders', 'shoulderWidth', 89, 115)}
              {slider('Waist', 'waistWidth', 88, 114)}
              {choices('Height', 'height', ['Shorter', 'Average', 'Taller'])}
              {choices('Pronouns', 'pronouns', ['she/her', 'he/him', 'they/them'])}
              {swatches('Skin tone', 'skinColor', skins)}
            </>
          )}
          {tab === 'Face' && (
            <>
              {swatches('Skin tone', 'skinColor', skins)}
              {choices('Face shape', 'faceShape', ['Oval', 'Round', 'Heart', 'Angular', 'Square', 'Long'], true)}
              {choices('Expression', 'expression', ['Friendly', 'Cheerful', 'Focused', 'Cool'])}
              {swatches('Eyes', 'eyeColor', eyes)}
              {slider('Eye size', 'eyeSize', 85, 115)}
              {slider('Nose size', 'noseSize', 75, 125)}
              {choices('Brows', 'browStyle', ['Soft', 'Arched', 'Straight', 'Full'])}
              {swatches('Lips', 'lipColor', [
                '#da9081',
                '#c4776b',
                '#ab5951',
                '#843e41',
                '#a13c51',
                '#782e3e',
                '#712b47',
                '#552635',
              ])}
              <fieldset>
                <legend>Details</legend>
                <div className="kw-options">
                  {(['freckles', 'eyeliner'] as const).map((k) => (
                    <button key={k} aria-pressed={!!config[k]} onClick={() => change({ [k]: !config[k] })}>
                      {k === 'freckles' ? 'Freckles' : 'Eyeliner'}
                      {config[k] && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </fieldset>
              {eyewear}
            </>
          )}
          {tab === 'Hair' && (
            <>
              {swatches('Hair colour', 'hairColor', hairColors)}
              {slider('Volume', 'hairVolume', 80, 125)}
              {slider('Highlights', 'highlights', 0, 100, 16)}
              {choices('Facial hair', 'facialHair', beardStyles, true)}
              {config.facialHair !== 'None' && (
                <>
                  {swatches('Beard colour', 'beardColor', hairColors)}
                  <button
                    className="kw-match"
                    aria-pressed={!config.beardColor}
                    onClick={() => change({ beardColor: undefined })}
                  >
                    {!config.beardColor && <Check size={14} />} Match hair colour
                  </button>
                </>
              )}
              {choices('Hairstyle', 'hairStyle', hairCuts, true)}
            </>
          )}
          {tab === 'Clothes' && (
            <>
              {choices('Top or dress', 'topStyle', tops, true)}
              {swatches('Main colour', 'topColor')}
              {choices('Fabric', 'topPattern', fabrics, true)}
              {swatches('Detail colour', 'accentColor')}
              {choices('Fit', 'fit', ['Tailored', 'Regular', 'Relaxed'])}
              {config.topStyle === 'Dress' ? (
                choices('Dress length', 'bottomStyle', ['Pleated skirt', 'Midi skirt'])
              ) : (
                <>
                  {choices('Bottoms', 'bottomStyle', bottoms, true)}
                  {swatches('Bottom colour', 'bottomColor')}
                </>
              )}
              {choices('Shoes', 'shoeStyle', shoes, true)}
              {swatches('Shoe colour', 'shoeColor')}
            </>
          )}
          {tab === 'Extras' && (
            <>
              <div className="kw-count">
                <b>Accessories · {equipped.length} on</b>
                <button disabled={!equipped.length} onClick={() => change({ accessories: [] })}>
                  <RotateCcw size={13} /> Remove all
                </button>
              </div>
              <div className="kw-extras">
                {extras.map((item) => (
                  <button key={item} aria-pressed={equipped.includes(item)} onClick={() => toggle(item)}>
                    <span>{equipped.includes(item) && <Check size={14} />}</span>
                    {item}
                  </button>
                ))}
              </div>
              {swatches('Accessory colour', 'accessoryColor')}
              {swatches('Metal finish', 'metalColor', [
                '#d6ac6e',
                '#efce89',
                '#d0d6df',
                '#c08070',
                '#ac7642',
                '#696775',
              ])}
              {eyewear}
              {choices('Headwear', 'hatStyle', hats, true)}
              {config.hatStyle !== 'None' && swatches('Hat colour', 'hatColor')}
            </>
          )}
        </div>
        <footer>
          <button
            onClick={() => {
              change(startingConfig);
              setPreset(fresh ? 'Off duty' : null);
              setCollection(fresh ? 'Men' : 'All');
              setFocus(mirror ? 'Face' : 'Full');
              preview.current?.front();
            }}
          >
            <RotateCcw size={15} />
            Reset
          </button>
          <button
            disabled={!config.name.trim()}
            onClick={() => onConfirm({ ...config, name: config.name.trim() })}
          >
            <Check size={17} />
            {fresh ? 'Move in' : 'Save look'}
          </button>
        </footer>
      </div>
    </section>
  );
}
