import type { GameState } from '../types/game';

const descriptions = {
  Low: 'Battery saver',
  Medium: 'Balanced detail',
  High: 'Cinematic light & water',
  Ultra: 'Fine shadows & reflections',
};

export interface GraphicsProps {
  state: GameState;
  updateState: (fn: (p: GameState) => GameState) => void;
}

export function GraphicsSettings({ state, updateState }: GraphicsProps) {
  const { graphicsQuality } = state.settings;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#374151]">
        <span>Graphics quality</span>
        <span className="text-right text-[10px] text-[#52665c] font-normal">{descriptions[graphicsQuality]}</span>
      </div>
      <div className="grid grid-cols-4 gap-1" role="group" aria-label="Graphics quality">
        {(['Low', 'Medium', 'High', 'Ultra'] as const).map((q) => (
          <button
            type="button"
            key={q}
            aria-pressed={q === graphicsQuality}
            onClick={() =>
              updateState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  graphicsQuality: q,
                  shadowsEnabled: q !== 'Low',
                  shadowQuality: q === 'Low' ? 'Off' : q === 'Medium' ? 'Soft' : 'High',
                },
              }))
            }
            className={`text-[11px] py-2 rounded-lg font-extrabold cursor-pointer transition ${graphicsQuality === q ? 'bg-[#22543d] text-white shadow-xs' : 'bg-[#ebe5d8] text-[#374151]'}`}
          >
            {q}
          </button>
        ))}
      </div>
      {['High', 'Ultra'].includes(graphicsQuality) && (
        <div className="grid grid-cols-2 gap-1 pt-1">
          {(['depthOfField', 'bloom'] as const).map((key) => {
            const enabled = state.settings[key] !== false;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={enabled}
                onClick={() =>
                  updateState((p) => ({ ...p, settings: { ...p.settings, [key]: p.settings[key] === false } }))
                }
                className="flex items-center gap-1 justify-between rounded-lg bg-[#ebe5d8] px-2 py-2 text-[10px] font-bold text-[#374151] cursor-pointer"
              >
                {key === 'depthOfField' ? 'Depth of field' : 'Bloom'}
                <span
                  aria-hidden="true"
                  className={`rounded-full p-[3px] w-6 shrink-0 ${enabled ? 'bg-[#22543d]' : 'bg-[#707a76]'}`}
                >
                  <span
                    className={`block rounded-full w-2 h-2 bg-white transition-transform ${enabled ? 'translate-x-2.5' : ''}`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
