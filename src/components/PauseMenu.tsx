import { useState } from 'react';
import { Camera, Check, Play, Save, Shirt } from 'lucide-react';
import { GraphicsSettings, type GraphicsProps } from './GraphicsSettings';
import { formatTime } from '../data/worldData';

export function PauseMenu({ state, updateState, resume, save, toggleView, studio }: GraphicsProps & {
  resume: () => void; save: () => boolean; toggleView: () => void; studio: () => void;
}) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const classic = state.settings.perspective === false;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#091e24]/55 backdrop-blur-sm p-4">
      <section role="dialog" aria-modal="true" aria-label="Game paused"
        className="max-h-full overflow-y-auto phone-scroll w-full max-w-sm rounded-[26px] bg-[#faf8f0] px-6 py-4 shadow-2xl text-[#16382e]">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="uppercase tracking-[0.19em]">Kindlewick</span>
          <span>Day {state.day} · {formatTime(state.hour, state.minute, state.settings.clock24h)}</span>
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight mt-2">Game paused</h2>
        <div className="my-3 grid gap-2 text-sm font-bold">
          <button autoFocus onClick={resume} className="flex rounded-xl gap-2 p-3 items-center bg-[#19533f] text-white cursor-pointer">
            <Play size={18}/> Resume <kbd className="ml-auto text-xs font-normal">Esc</kbd>
          </button>
          <button onClick={studio} className="flex rounded-xl gap-2 p-3 items-center bg-[#e2ebdf] cursor-pointer">
            <Shirt size={18}/> Character studio
          </button>
          <button onClick={() => setSaved(save())} className="flex rounded-xl gap-2 p-3 items-center bg-[#e2ebdf] cursor-pointer">
            {saved ? <Check size={18}/> : <Save size={18}/>}{saved ? 'Game saved' : 'Save game'}
          </button>
          <button onClick={() => {toggleView(); setSaved(null);}} className="flex rounded-xl gap-2 p-3 items-center bg-[#e2ebdf] cursor-pointer">
            <Camera size={18}/> Outdoor view <span className="ml-auto">{classic ? 'Isometric' : 'Perspective'}</span>
          </button>
        </div>
        <div className="mb-3">
          <GraphicsSettings state={state} updateState={fn => { updateState(fn); setSaved(null); }}/>
        </div>
        <p role="status" className={'text-xs font-semibold mb-4 ' + (saved === false ? 'text-red-800' : 'text-[#446354]')}>
          {saved === false ? 'Save failed. Check browser storage space and permissions.' : 'Autosaves every 30 seconds in this browser.'}
        </p>
        <dl className="grid grid-cols-[1fr_auto] text-xs gap-y-1.5 border-t border-[#213e3030] pt-4">
          <dt>Move · Sprint</dt><dd>WASD · Shift</dd>
          <dt>Interact</dt><dd>E / Space</dd>
          <dt>Rotate · Switch view</dt><dd>Q / R · V</dd>
          <dt>Map · Phone</dt><dd>M · P</dd>
        </dl>
      </section>
    </div>
  );
}
