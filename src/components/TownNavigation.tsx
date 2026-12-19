import { useMemo } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import { computeRoadRoute, STREET_SEGMENTS } from '../data/systemsData';
import { TOWN_BUILDINGS } from '../data/worldData';
import { WALK_STOPS } from '../data/townWalk';
import type { GameState } from '../types/game';

const blocks = TOWN_BUILDINGS.filter(b => b.category !== 'bus_stop' && b.h > 1);
const roads = STREET_SEGMENTS.map(({start:a,end:b}) => 'M'+a.x+' '+a.z+'L'+b.x+' '+b.z).join(' ');
const targetById = new Map(TOWN_BUILDINGS.map(b => [b.id,b]));

export function TownNavigation({ state, open, clear }: {
  state: GameState; open: () => void; clear: () => void;
}) {
  const { x,z,heading } = state.playerPos;
  const dest = targetById.get(state.gpsTargetId ?? '');
  const route = useMemo(() => dest && computeRoadRoute(x,z,dest.doorX,dest.doorZ), [x,z,dest]);
  const walk = state.townWalk;
  const isWalk = walk?.day === state.day && WALK_STOPS[walk.stamps]?.id === state.gpsTargetId;
  const near = dest && Math.hypot(x-dest.doorX,z-dest.doorZ) <= 2.25;
  const instruction = near ? (isWalk && state.vehicleMode !== 'foot' ? 'Continue on foot' : 'Arrived')
    : route && route.points.length <= 2 ? 'Approach entrance' : route?.steps[0];

  return (
    <div className="town-nav pointer-events-auto">
      <button onClick={open} title="Open town map (M)" aria-label="Open town map" className="flex items-center gap-3 text-left min-w-0 cursor-pointer">
        <span className="town-radar">
          <svg viewBox={[x-31,z-25,62,50].join(' ')} width="100%" height="100%" aria-hidden="true">
            <rect x="-200" y="-140" width="400" height="280" fill="#dfe7dc"/>
            <rect x="-180" y="60" width="360" height="8" fill="#78c6e7"/>
            <path d="M-24 5h20v18h-20zM-24 32h20v19h-20z" fill="#95c995"/>
            <path d={roads} stroke="#fffef8" strokeWidth="5" fill="none"/>
            {blocks.map(b => Math.abs(b.x-x)<42 && Math.abs(b.z-z)<35 &&
              <rect key={b.id} x={b.x-b.w/2} y={b.z-b.d/2} width={b.w} height={b.d} rx="0.65" fill="#bdc3b7"/>)}
            {route && <polyline points={route.points.map(p=>p.x+','+p.z).join(' ')} fill="none"
              stroke="#137af0" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round"/>}
            {dest && <circle cx={dest.doorX} cy={dest.doorZ} r="2.9" fill="#df482b" stroke="white" strokeWidth="1.1"/>}
            <path d="M0 -5L4 4L0 2.5L-4 4Z" fill="#163d40" stroke="white" strokeWidth="1.15"
              transform={'translate('+x+' '+z+') rotate('+(180-heading*180/Math.PI)+')'} />
          </svg>
          <span className="absolute top-0.5 right-1 text-[9px] font-black text-[#163d40]">N</span>
        </span>
        <span className="min-w-0 pr-1">
          <span className="block text-[10px] font-bold text-[#b4e4cf] truncate">
            {route ? route.distanceM+' m · '+instruction : 'Kindlewick · M'}
          </span>
          <span className="block truncate text-[13px] font-extrabold">
            {dest?.name ?? 'Town map'}
          </span>
          {isWalk && dest && <span className="block text-[10px] text-amber-200">Riverside walk · {walk.stamps}/{WALK_STOPS.length}</span>}
        </span>
      </button>
      {dest ? <button className="p-2 cursor-pointer" onClick={clear} title="Clear directions"><X size={16}/></button>
        : <MapIcon aria-hidden size={16} className="mr-3 pointer-events-none"/>}
    </div>
  );
}
