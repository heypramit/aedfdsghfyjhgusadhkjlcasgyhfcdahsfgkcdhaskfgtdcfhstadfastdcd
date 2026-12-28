import { useEffect, useState } from 'react';
import { KeyRound, ChevronRight } from 'lucide-react';

const script = [
  [
    'Arthur · Stationmaster',
    'Morning. Clara made me promise to hand you this brass key myself. Number thirteen, past the park.',
  ],
  [
    'Arthur · Final notice',
    '£3,200 in forty-two days. Those grey coats from Alder & Stone have already measured the windows.',
  ],
  [
    'Inside the satchel',
    'Six leaves torn out, six little tabs left behind. In Clara’s handwriting, “Prove this street is still alive.”',
  ],
];
export function Arrival({ done }: { done: () => void }) {
  const [line, set] = useState(0);
  useEffect(() => {
    if (line < 2) {
      const id = setTimeout(() => set(line + 1), 5400);
      return () => clearTimeout(id);
    }
  }, [line]);
  return (
    <div className="kw-arrival">
      <style>{`
  .kw-arrival{position:fixed;inset:0;z-index:90;background:#102c2a;color:#fffae5;overflow:hidden}
  .kw-arrival svg.scenery{width:100%;height:72%;display:block}
  .kw-arrival .carriages{animation:kw-coast 6s cubic-bezier(.22,.6,.23,1) both}
  .kw-arrival .fogbank{animation:kw-fog 14s ease infinite alternate}
  .kw-arrival section{position:absolute;bottom:5%;left:50%;transform:translateX(-50%);width:min(640px,91%);border-top:2px solid #d8af67;background:#102c2aee;padding:clamp(13px,3vh,25px);border-radius:3px 3px 16px 16px;box-shadow:0 6px 22px #081d1961}
  .kw-arrival p{font:clamp(16px,2.8vh,24px)/1.38 Georgia,serif;margin:10px 0 16px}
  .kw-arrival b{letter-spacing:.13em;font-size:11px;color:#efcb8b;text-transform:uppercase}
  .kw-arrival button{padding:9px 14px;cursor:pointer;border-radius:9px;display:flex;align-items:center;gap:5px;font-weight:bold;font-size:12px}
  @keyframes kw-coast{from{transform:translateX(-920px)}to{transform:translateX(0)}}
  @keyframes kw-fog{from{transform:translate(-155px,15px)}to{transform:translate(290px,-36px)}}
  @media(prefers-reduced-motion:reduce){.kw-arrival .carriages,.kw-arrival .fogbank{animation:none}}
  `}</style>
      <svg
        className="scenery"
        viewBox="0 0 1100 500"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Coastway Rail arriving at Kindlewick beside the X7 coach"
      >
        <defs>
          <linearGradient id="kwDawn" x2="0" y2="1">
            <stop stopColor="#87b3ba" />
            <stop offset=".62" stopColor="#fce0ac" />
            <stop offset="1" stopColor="#fff5dc" />
          </linearGradient>
          <linearGradient id="kwRail" x2="0" y2="1">
            <stop stopColor="#fcf1d3" />
            <stop offset=".48" stopColor="#e7ddc3" />
            <stop offset=".49" stopColor="#b05a37" />
            <stop offset=".54" stopColor="#e89c58" />
            <stop offset=".55" stopColor="#28655e" />
            <stop offset="1" stopColor="#173f3c" />
          </linearGradient>
          <filter id="kwHaze">
            <feGaussianBlur stdDeviation="19" />
          </filter>
        </defs>
        <path fill="url(#kwDawn)" d="M0 0H1100V500H0Z" />
        <circle fill="#fff5d2" cx="677" cy="144" r="68" />
        <path fill="#81a49c" d="M0 162Q155 50 371 165T740 180T1100 114V310H0" />
        {Array.from({ length: 17 }, (_, i) => (
          <g key={i} transform={'translate(' + i * 69 + ' ' + (202 + Math.cos(i) * 18) + ')'}>
            <path fill="#866454" d="M0 0V-18H12V0L30 -40L76 0V120H0Z" />
            <path d="M0 0H70V100H0Z" fill={i % 2 ? '#c39675' : '#d6bd91'} />
            <path d="M10 16H20V38H10ZM45 16H55V38H45Z" fill="#7b8a84" />
          </g>
        ))}
        <g className="fogbank" fill="#f9f5df" opacity=".75" filter="url(#kwHaze)">
          <ellipse cx="370" cy="226" rx="810" ry="55" />
          <ellipse cx="265" cy="164" rx="230" ry="28" />
        </g>
        <path fill="#68857b" d="M0 290H1100V500H0Z" />
        <g transform="translate(757,223)">
          <rect width="280" height="99" rx="17" fill="#a84536" />
          <path d="M7 23H270V55H7Z" fill="#234441" />
          <text x="18" y="45" fontSize="18" fontWeight="bold" fill="#fff0c5">
            X7
          </text>
          {[48, 218].map((x) => (
            <circle key={x} cx={x} cy="98" r="19" fill="#193333" />
          ))}
        </g>
        <path d="M0 362H1100" stroke="#202d30" strokeWidth="12" />
        <g className="carriages">
          {[-385, -20, 345].map((x, i) => (
            <g key={x} transform={'translate(' + x + ',225)'}>
              <rect x="20" y="98" width="293" height="34" rx="13" fill="#183434" />
              <path
                d={
                  i === 2
                    ? 'M0 115V15Q0 0 25 0H300Q340 0 368 79L362 115Z'
                    : 'M0 115V13Q0 0 12 0H348Q360 0 360 13V115Z'
                }
                fill="url(#kwRail)"
                stroke="#32514b"
                strokeWidth="3"
              />
              {[15, 73, 131, 189, 247].map((w) => (
                <g key={w}>
                  <rect x={w} y="18" width="46" height="31" rx="5" fill="#234441" />
                  <path d={'M' + (w + 8) + ' 22h15l-9 23h-10Z'} fill="#bcddcc" opacity=".26" />
                </g>
              ))}
              <text x="148" y="91" fontSize="15" textAnchor="middle" letterSpacing="3" fill="#f2dba2">
                COASTWAY RAIL
              </text>
              {i === 2 && (
                <>
                  <path d="M305 16H333L354 53H308Z" fill="#193b3b" />
                  <circle cx="349" cy="85" r="9" fill="#ffeaa2" />
                </>
              )}
            </g>
          ))}
        </g>
        <path d="M0 364H1100V500H0Z" fill="#425952" />
        <path d="M0 375H1100" stroke="#e6bc79" strokeWidth="5" strokeDasharray="44 10" />
        <g fill="#163c38">
          <path d="M350 386V127H365V386ZM752 386V127H767V386Z" />
          <rect x="322" y="100" width="473" height="70" rx="6" />
        </g>
        <rect x="329" y="107" width="459" height="56" fill="none" stroke="#e2c790" strokeWidth="2" />
        <text
          x="558"
          y="147"
          fontFamily="Georgia"
          fontSize="33"
          fill="#fff4da"
          letterSpacing="5"
          textAnchor="middle"
        >
          KINDLEWICK
        </text>
        <path fill="#132e2b" d="M0 0H1100V27L1020 39H80L0 27Z" />
        <path d="M759 0V63" stroke="#173935" strokeWidth="6" />
        <circle cx="759" cy="70" r="33" fill="#fff1d0" stroke="#193c37" strokeWidth="7" />
        <path d="M744 79L759 70L770 50" stroke="#173c38" strokeWidth="4" fill="none" />
      </svg>
      <section>
        <div className="kw-flex">
          <b>
            <KeyRound className="inline" size={16} /> {script[line][0]}
          </b>
          <span className="text-xs">DAY 1 · 08:05</span>
        </div>
        <p>{script[line][1]}</p>
        <div className="kw-flex">
          <button onClick={done}>Skip arrival</button>
          <button className="bg-[#f0cb85] text-[#163d35]" onClick={() => (line === 2 ? done() : set(line + 1))}>
            {line === 2 ? 'Take the key' : 'Continue'} <ChevronRight size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
