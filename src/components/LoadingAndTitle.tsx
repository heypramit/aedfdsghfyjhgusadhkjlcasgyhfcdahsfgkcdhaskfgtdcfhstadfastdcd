import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ArrowRight, Play, Sparkles, Compass, Smartphone, KeyRound } from 'lucide-react';
import {Arrival} from './Arrival';
import { GamePhase } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface LoadingAndTitleProps {
  campaign?:boolean;
  phase: GamePhase;
  hasExistingSave: boolean;
  savedMode?: 'normal' | 'sandbox';
  muted: boolean;
  onToggleMute: () => void;
  onFinishLoading: () => void;
  onStartNew: (mode: 'normal' | 'sandbox') => void;
  onContinue: (mode: 'normal' | 'sandbox') => void;
  onFinishCutscene: () => void;
  onFinishHowToPlay: () => void;
}

export const LoadingAndTitle: React.FC<LoadingAndTitleProps> = ({
  phase,campaign,
  hasExistingSave,
  savedMode,
  muted,
  onToggleMute,
  onFinishLoading,
  onStartNew,
  onContinue,
  onFinishCutscene,
  onFinishHowToPlay,
}) => {
  const [loadPct, setLoadPct] = useState(0);
  const [cutsceneStep, setCutsceneStep] = useState(0);
  const [confirmNew, setConfirmNew] = useState(false);
  const [selectedMode, setSelectedMode] = useState<'normal' | 'sandbox'>(hasExistingSave ? savedMode ?? 'normal' : 'normal');
  const onFinishLoadingRef = useRef(onFinishLoading);
  const onFinishCutsceneRef = useRef(onFinishCutscene);
  onFinishLoadingRef.current = onFinishLoading;
  onFinishCutsceneRef.current = onFinishCutscene;

  // Loading progress
  useEffect(() => {
    if (phase !== 'loading') return;
    let pct = 0;
    let finishTimer: number | null = null;
    setLoadPct(0);
    const id = window.setInterval(() => {
      pct = Math.min(100, pct + 12);
      setLoadPct(pct);
      if (pct >= 100) {
        clearInterval(id);
        finishTimer = window.setTimeout(() => onFinishLoadingRef.current(), 260);
      }
    }, 90);
    return () => {
      clearInterval(id);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [phase]);

  // Moving Day Cutscene script
  useEffect(() => {
    if (phase !== 'cutscene'||campaign) return;
    setCutsceneStep(0);
    const t1 = window.setTimeout(() => setCutsceneStep(1), 2400);
    const t2 = window.setTimeout(() => setCutsceneStep(2), 5200);
    const t3 = window.setTimeout(() => onFinishCutsceneRef.current(), 8200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase,campaign]);

  if (phase === 'loading') {
    return (
      <div className="fixed inset-0 z-50 brick-wall-bg flex flex-col items-center justify-center p-6 select-none">
        <div className="bg-[#f4f1e6] border-[6px] border-[#1f2428] rounded-xl px-8 py-6 shadow-2xl max-w-md w-full text-center relative">
          <div className="w-3 h-3 rounded-full bg-[#374151] absolute top-3 left-3 shadow-inner" />
          <div className="w-3 h-3 rounded-full bg-[#374151] absolute top-3 right-3 shadow-inner" />
          <div className="w-3 h-3 rounded-full bg-[#374151] absolute bottom-3 left-3 shadow-inner" />
          <div className="w-3 h-3 rounded-full bg-[#374151] absolute bottom-3 right-3 shadow-inner" />

          <p className="text-[11px] font-bold tracking-[0.26em] text-[#4b5563] uppercase mb-1">
            BOROUGH OF KINDLEWICK
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[0.06em] text-[#181b1e] leading-tight">
            KINDLEWICK
          </h1>
          <div className="mt-2 inline-block px-3 py-0.5 bg-[#181b1e] text-[#f4f1e6] text-xs font-mono font-bold tracking-widest rounded">
            KB1
          </div>
        </div>

        <div className="mt-8 w-64">
          <div className="h-2 bg-black/45 rounded-full overflow-hidden border border-white/15">
            <div
              className="h-full bg-[#f4f1e6] transition-all duration-150"
              style={{ width: `${loadPct}%` }}
            />
          </div>
          <p className="text-center text-xs font-medium text-[#f4f1e6]/80 mt-2.5 tracking-wide">
            Putting the kettle on...
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'title') {
    return (
      <div className="fixed inset-0 z-40 phone-scroll overflow-y-auto flex flex-col justify-between p-6 sm:p-10 select-none">
        <div className="flex justify-end pointer-events-auto">
          <button
            onClick={() => {
              soundEngine.playClick();
              onToggleMute();
            }}
            className="w-11 h-11 rounded-2xl bg-[#22543d] hover:bg-[#1a4330] text-white shadow-lg flex items-center justify-center border border-white/15 transition cursor-pointer"
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex flex-col items-center text-center my-auto pointer-events-auto">
          <div className="bg-[#f7f4eb] border-[5px] border-[#1f2428] rounded-2xl px-8 py-6 shadow-2xl max-w-md w-full">
            <p className="text-[11px] font-bold tracking-[0.26em] text-[#5c6570] uppercase">
              BOROUGH OF KINDLEWICK · KB1
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1a1f24] mt-1">
              KINDLEWICK
            </h1>
            <p className="text-sm text-[#4b5563] mt-2 font-medium">
              {selectedMode==='normal'?'Clara left you a house, six missing pages and 42 days to save the street.':'Build a life in Kindlewick at your own pace.'}
            </p>

            {/* Game Mode Selector: Normal Authentic Life vs Creative Sandbox Studio */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmNew(false);setSelectedMode('normal');
                }}
                className={`p-3 rounded-xl border-2 transition cursor-pointer ${
                  selectedMode === 'normal'
                    ? 'border-[#22543d] bg-[#e8f2ec] shadow-sm'
                    : 'border-[#d6cfc0] bg-white/75 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#1a1f24]">The Almanac</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      selectedMode === 'normal' ? 'bg-[#22543d]' : 'bg-[#cbd5e1]'
                    }`}
                  />
                </div>
                <p className="text-[10px] text-[#525b66] mt-1 leading-snug font-medium">
                  Story mode · £120, a brass key and a £3,200 lien.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmNew(false);setSelectedMode('sandbox');
                }}
                className={`p-3 rounded-xl border-2 transition cursor-pointer ${
                  selectedMode === 'sandbox'
                    ? 'border-[#b45309] bg-[#fef3c7] shadow-sm'
                    : 'border-[#d6cfc0] bg-white/75 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#1a1f24]">Sandbox Studio</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      selectedMode === 'sandbox' ? 'bg-[#d97706]' : 'bg-[#cbd5e1]'
                    }`}
                  />
                </div>
                <p className="text-[10px] text-[#525b66] mt-1 leading-snug font-medium">
                  Unlimited money, weather, time slider, instant cars &amp; teleport studio.
                </p>
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              {hasExistingSave && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onContinue(selectedMode);
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#22543d] hover:bg-[#1b4532] text-white font-bold text-base shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Continue saved life
                </button>
              )}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  if(hasExistingSave&&!confirmNew){setConfirmNew(true);return;}
                  setConfirmNew(false);onStartNew(selectedMode);
                }}
                className={`w-full py-3.5 px-5 rounded-xl font-bold text-base shadow-md flex items-center justify-center gap-2 transition cursor-pointer ${
                  hasExistingSave
                    ? selectedMode === 'sandbox'
                      ? 'bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1f24]'
                      : 'bg-[#e9e4d7] hover:bg-[#ddd6c5] text-[#1f2937]'
                    : selectedMode === 'sandbox'
                    ? 'bg-[#d97706] hover:bg-[#b45309] text-white'
                    : 'bg-[#22543d] hover:bg-[#1b4532] text-white'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                {hasExistingSave&&confirmNew ? 'Replace saved life and start again?' : hasExistingSave
                  ? `Move in · ${selectedMode === 'sandbox' ? 'Sandbox' : 'Normal'}`
                  : `Move in (${selectedMode === 'sandbox' ? 'Sandbox Studio' : 'Normal Mode'})`}
              </button>
            </div>
          </div>
        </div>

        <div className="text-center">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#1a1f24]/85 text-[#f4f1e6] text-xs font-medium shadow">
            Kindlewick &amp; Saundersby · Seasons synced to the UK calendar
          </span>
        </div>
      </div>
    );
  }

  if (phase === 'cutscene') {
    if(campaign)return <Arrival done={onFinishCutscene}/>
    const captions = [
      'Dougie parks the removal van outside 13 Kindlewick. Just two boxes and a folding chair.',
      'Maureen from number 11 waves from her step: "Welcome to the street, love!"',
      "Your front door is locked — pop down to Hopkins Lettings on the High Street to collect your keys.",
    ];
    return (
      <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
        {/* Cinematic letterbox top */}
        <div className="bg-[#14171a] text-[#f4f1e6] px-6 py-4 flex items-center justify-between pointer-events-auto">
          <div>
            <p className="text-[11px] font-bold tracking-[0.22em] text-[#eab308] uppercase">
              KINDLEWICK — MONDAY, 9AM · MOVING DAY
            </p>
            <p className="text-xs text-white/70 mt-0.5">13 Kindlewick, KB1</p>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onFinishCutscene();
            }}
            className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
          >
            Skip <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Cinematic letterbox bottom */}
        <div className="bg-[#14171a] text-[#f4f1e6] px-6 py-6 text-center pointer-events-auto">
          <p className="text-base sm:text-lg font-medium max-w-xl mx-auto leading-relaxed">
            {captions[cutsceneStep]}
          </p>
          <div className="flex justify-center gap-2 mt-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === cutsceneStep ? 'w-8 bg-[#eab308]' : 'w-2 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'howtoplay') {
    return (
      <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
        <div className="bg-[#f7f4eb] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[#d6cfc0]">
          <div className="bg-[#22543d] text-white px-6 py-4">
            <p className="text-[11px] uppercase tracking-widest text-white/75 font-bold">Welcome to Kindlewick</p>
            <h2 className="text-xl font-extrabold mt-0.5">How to get about</h2>
          </div>

          <div className="p-6 space-y-4 text-sm text-[#2c333a]">
            <div className="flex gap-3.5 items-start">
              <div className="w-9 h-9 rounded-xl bg-[#e4eee8] text-[#22543d] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#1a1f24]">Walk, run &amp; rotate</p>
                <p className="text-xs text-[#4b5563] mt-0.5">
                  Use <strong>WASD / Arrow keys</strong> (or the on-screen stick) to walk, hold <strong>Shift</strong> to run, and use <strong>Q / R</strong> to rotate. <strong>V</strong> switches views. Press <strong>Esc</strong> to pause and save.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <div className="w-9 h-9 rounded-xl bg-[#fde8e8] text-[#c9332b] flex items-center justify-center shrink-0 font-extrabold text-xs">
                ACT
              </div>
              <div>
                <p className="font-bold text-[#1a1f24]">The big red button (Space / E)</p>
                <p className="text-xs text-[#4b5563] mt-0.5">
                  Walk up to any shop, neighbour’s door, wheelie bin, car, or glint. The bottom-right button shows what you can do — grey means closed or locked.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <div className="w-9 h-9 rounded-xl bg-[#e0f2fe] text-[#0369a1] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#1a1f24]">Your smartphone (Tab / P)</p>
                <p className="text-xs text-[#4b5563] mt-0.5">
                  Check <strong>Jobs</strong>, <strong>Map</strong>, <strong>Bank</strong>, <strong>Hopkins Lettings</strong>, <strong>Doorstep</strong>, <strong>Natter</strong>, and open your own High Street business.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <div className="w-9 h-9 rounded-xl bg-[#fef3c7] text-[#b45309] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#1a1f24]">{campaign?'First stop · Clara’s house':'First job · Collect your keys'}</p>
                <p className="text-xs text-[#4b5563] mt-0.5">
                  {campaign?'Arthur gave you the key. Follow the route to No. 13 and press E to enter. Open the Almanac with J or tap the green book to read the desk page, track leads and pay the council.':'Press M for the map. Follow the blue rings to Hopkins Lettings on the High Street to pick up your keys.'}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onFinishHowToPlay();
              }}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#22543d] hover:bg-[#1a4330] text-white font-bold text-base shadow-md transition cursor-pointer"
            >
              Let&apos;s go
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
