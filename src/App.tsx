import {carLot} from './data/kindlewickSystems';
import {parcels,atStop,visitStop,shiftPay,rate,nearCourierStop} from './state/work';
import {feedDucks} from './engine/rooms';
import {depleted,exertion} from './state/dailyLife';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KettleTownEngine,
  findFreeParkingBay,
  getInteriorRoomDimensions,
  getNearestSeat,
  resolveInteriorCollision,
  resolveSaundersbyCollision,
  resolveWorldCollision,
} from './engine/TownEngine';
import {
  buildInteriorLayout,
  findPropertyBlueprint,
  getPropertyStoreys,
  resolveInteriorMovement,
} from './engine/interiorLayout';
import { isBonfireNight, isChristmasSeason, useGameStore } from './state/useGameStore';
import { PauseMenu } from './components/PauseMenu';
import { LoadingAndTitle } from './components/LoadingAndTitle';
import { CharacterCreator } from './components/CharacterCreator';
import { ContextAction, GameHUD } from './components/GameHUD';
import { ActiveModalType, InteractionModal } from './components/InteractionModal';
import { SmartphoneOS } from './components/SmartphoneOS';
import { SandboxMenu } from './components/SandboxMenu';
import {
  ChristmasLightsEditorModal,
  KettlenetEngineerCutscene,
  PizzaCuttingMinigameModal,
  ShopTillModal,
} from './components/ChristmasAndShopModals';
import {
  CasinoModal,
  ParkStallModal,
  PetrolStationModal,
  ShowerOverlay,
  UsedCarInspectModal,
} from './components/CasinoAndWorldModals';
import {
  COASTWAY_STATIONS,
  FINDS_LIST,
  TOWN_BUILDINGS,
  formatGBP,
  getDayOfWeek,
  isBuildingOpen,
} from './data/worldData';
import { PARK_MARKET_STALLS, ParkStallDefinition } from './data/kindlewickSystems';
import { EXTRA_FURNITURE_CATALOG, resolveHomeBuildingId } from './data/extendedData';
import { OwnedVehicle, PaymentMethod, SceneMode, UsedCarListing } from './types/game';
import {Almanac,JournalButton,endings} from './components/Almanac';
import {photograph,subject,subjects} from './state/almanac';
import { soundEngine } from './audio/soundEngine';

export default function App() {
  const [mirrorWardrobeMode, setMirrorWardrobeMode] = useState<null | 'mirror' | 'wardrobe' | 'studio'>(null);
  const [pauseMenu, setPaused] = useState(false);
  const [journal,setJournal]=useState(false);
  const paused=pauseMenu||journal;
  const {
    state,
    stateRef,
    hasExistingSave,
    toasts,
    pushToast,
    updateState,
    saveNow,
    adjustMoney,
    payWithMethod,
    payCreditCardBill,
    skipHours,
    triggerGoal,
    launchBusiness,
    startNewLife,
    teleportToBuilding,
    spawnVehicleNow,
  } = useGameStore(paused || !!mirrorWardrobeMode);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KettleTownEngine | null>(null);

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [activePhoneApp, setActivePhoneApp] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [decoratingMode, setDecoratingMode] = useState(false);
  const [selectedFurnitureUid, setSelectedFurnitureUid] = useState<string | null>(null);
  const [xmasLightsEditorOpen, setXmasLightsEditorOpen] = useState(false);
  const [shopTillOpen, setShopTillOpen] = useState(false);
  const [pizzaCutOrder, setPizzaCutOrder] = useState<{
    customerName: string;
    toppings: string[];
    price: number;
    isRegular: boolean;
  } | null>(null);
  const [pendingGameMode, setPendingGameMode] = useState<'normal' | 'sandbox'>('normal');
  const [driveSpeedMph, setDriveSpeedMph] = useState(0);
  const [driveGear, setDriveGear] = useState<'D' | 'R' | 'P'>('D');
  const [aheadSignal, setAheadSignal] = useState<{ intersectionName: string; color: 'red' | 'amber' | 'green'; dist: number } | null>(null);
  const [casinoOpen, setCasinoOpen] = useState(false);
  const [casinoTab, setCasinoTab] = useState<'cashier' | 'slots' | 'blackjack' | 'roulette'>('slots');
  const [petrolVehicle, setPetrolVehicle] = useState<OwnedVehicle | null>(null);
  const [inspectUsedCar, setInspectUsedCar] = useState<UsedCarListing | null>(null);
  const [activeParkStall, setActiveParkStall] = useState<ParkStallDefinition['id'] | null>(null);
  const [showerActive, setShowerActive] = useState(false);

  // Movement input refs (updated by keyboard or touch joystick/pedals)
  const keysRef = useRef<Record<string, boolean>>({});
  const joyRef = useRef({ x: 0, y: 0 });
  const driveRef = useRef({ steer: 0, gas: false, brake: false, speed: 0, gear: 'D' as 'D' | 'R' | 'P' });
  const isMovingRef = useRef(false);
  const livePlayerRef = useRef({
    x: state.playerPos.x,
    z: state.playerPos.z,
    heading: state.playerPos.heading,
    lastReactSyncMs: 0,
    scene: state.scene,
    floor: state.currentFloor,
    viewingId: state.viewingPropertyId ?? null,
  });
  const lastStairSwapRef = useRef(0);
  const lastStepTimeRef = useRef(0);
  const lastCrashTimeRef = useRef(0);
  const lastAccidentTimeRef = useRef(0);
  const lastPedHitTimeRef = useRef(0);
  const lastChallanTimeRef = useRef(0);
  const lastSpeedChallanTimeRef = useRef(0);
  const lastBikeAudioRef = useRef(0);
  const fuelAccumRef = useRef(0);
  const lowFuelWarnedRef = useRef(false);
  const distAccumRef = useRef({ walk: 0, drive: 0 });
  const exitBuildingIdRef = useRef<string>('home_13');
  const exitToSaundersbyRef = useRef(false);
  const cancelRouteUntil = useRef(0);

  const boardActiveCab = useCallback(() => {
    const cab = stateRef.current.activeTaxi;
    if (!cab) return;
    if (!cab.paidOnBoard) {
      const ok = payWithMethod(
        cab.fare,
        `Kindlewick Cabs · ${cab.destName}`,
        (cab.paymentMethod as PaymentMethod) || 'cash'
      );
      if (!ok) {
        const cashOk = payWithMethod(cab.fare, `Kindlewick Cabs · ${cab.destName}`, 'cash');
        if (!cashOk) {
          pushToast(`Need £${cab.fare.toFixed(2)} to pay the driver as you get in!`, 'red', '💷');
          return;
        }
      }
    }
    const first = cab.driverName.split(' ')[0];
    soundEngine.playCashRegister();
    updateState((prev) =>
      prev.activeTaxi
        ? {
            ...prev,
            vehicleMode: 'foot',
            activeTaxi: {
              ...prev.activeTaxi,
              inCab: true,
              phase: 'in_ride',
              paidOnBoard: true,
              rideProgress: 0,
              routeIdx: 1,
              driverChatter: `Alright, ${prev.character.name}! ${prev.activeTaxi.destName}. Won't be long.`,
              chatterStage: 1,
            },
          }
        : prev
    );
    pushToast(`Paid £${cab.fare.toFixed(2)} to ${first}. Heading to ${cab.destName}!`, 'green', '🚕');
  }, [payWithMethod, pushToast, stateRef, updateState]);

  // Mount Three.js KettleTownEngine once
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const engine = new KettleTownEngine(canvasHostRef.current, stateRef.current);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearInput = useCallback(() => {
    keysRef.current = {};
    joyRef.current = { x: 0, y: 0 };
    Object.assign(driveRef.current, { steer: 0, gas: false, brake: false });
  }, []);

  const openMap = useCallback(() => {
    clearInput();
    setActivePhoneApp('map');
    setPhoneOpen(true);
  }, [clearInput]);

  const toggleView = useCallback(() => {
    updateState(p => ({...p, settings: {...p.settings, perspective: p.settings.perspective === false}}));
  }, [updateState]);

  useEffect(() => {
    engineRef.current?.pause(paused || !!mirrorWardrobeMode || state.phase === 'creator');
    clearInput();
    window.addEventListener('blur', clearInput);
    return () => window.removeEventListener('blur', clearInput);
  }, [paused, clearInput, mirrorWardrobeMode, state.phase]);

  // Sync React state & selected furniture highlight into Three.js engine
  useEffect(() => {
    const lp = livePlayerRef.current;
    const sceneChanged = lp.scene !== state.scene || lp.floor !== state.currentFloor || lp.viewingId !== (state.viewingPropertyId ?? null);
    const jumped = Math.hypot(state.playerPos.x - lp.x, state.playerPos.z - lp.z) > 3.2;
    if (state.seatedAt||sceneChanged || jumped || !isMovingRef.current) {
      lp.x = state.playerPos.x;
      lp.z = state.playerPos.z;
      lp.heading = state.playerPos.heading;
      lp.scene = state.scene;
      lp.floor = state.currentFloor;
      lp.viewingId = state.viewingPropertyId ?? null;
      engineRef.current?.setLivePlayerTransform(lp.x, lp.z, lp.heading, driveRef.current.speed * 2.1, isMovingRef.current);
    }
    engineRef.current?.setSelectedFurnitureUid(selectedFurnitureUid);
    engineRef.current?.syncState(state, isMovingRef.current, decoratingMode);
  }, [state, decoratingMode, selectedFurnitureUid]);

  // Enter interior helper (uses true multi-room layout spawn point for home & shop)
  const enterInterior = useCallback(
    (scene: SceneMode, buildingId: string, spawnZ = 2.8) => {
      exitBuildingIdRef.current = buildingId;
      setDecoratingMode(false);
      let sx = 0;
      let sz = spawnZ;
      if (scene === 'home' || scene === 'shop') {
        const layout = buildInteriorLayout(
          scene === 'shop' ? 'business_interior' : 'home',
          stateRef.current.currentHomeId,
          0,
          stateRef.current.business?.trade
        );
        sx = layout.spawnX;
        sz = layout.spawnZ;
      }
      livePlayerRef.current.x = sx;
      livePlayerRef.current.z = sz;
      livePlayerRef.current.heading = Math.PI;
      livePlayerRef.current.scene = scene;
      livePlayerRef.current.floor = 0;
      livePlayerRef.current.viewingId = null;
      updateState((prev) => ({
        ...prev,
        scene,
        currentFloor: 0,
        viewingPropertyId: null,
        vehicleMode: 'foot',
        onboardingStep: scene === 'home' ? Math.max(prev.onboardingStep, 2) : prev.onboardingStep,
        gpsTargetId: scene === 'home' && prev.gpsTargetId === 'home_13' ? null : prev.gpsTargetId,
        playerPos: { x: sx, z: sz, heading: Math.PI },
      }));
      soundEngine.playClick();
    },
    [stateRef, updateState]
  );

  // Start Hopkins Lettings interior viewing mode (with Claire standing inside)
  const handleStartViewingProperty = useCallback(
    (propertyId: string) => {
      setPhoneOpen(false);
      setActiveModal(null);
      setDecoratingMode(false);
      const bId = resolveHomeBuildingId(propertyId);
      exitBuildingIdRef.current = bId;
      const layout = buildInteriorLayout('home', propertyId, 0);
      const bp = findPropertyBlueprint(propertyId);
      livePlayerRef.current.x = layout.spawnX;
      livePlayerRef.current.z = layout.spawnZ;
      livePlayerRef.current.heading = Math.PI;
      livePlayerRef.current.scene = 'home';
      livePlayerRef.current.floor = 0;
      livePlayerRef.current.viewingId = propertyId;
      updateState((prev) => ({
        ...prev,
        scene: 'home',
        currentFloor: 0,
        viewingPropertyId: propertyId,
        vehicleMode: 'foot',
        playerPos: { x: layout.spawnX, z: layout.spawnZ, heading: Math.PI },
      }));
      soundEngine.playClick();
      pushToast(`Viewing ${bp?.name || 'property'} with Claire from Hopkins Lettings.`, 'green', '🏡');
    },
    [pushToast, updateState]
  );

  // Toggle between Downstairs (0) and Upstairs (1) inside 2-storey homes
  const handleToggleFloor = useCallback(() => {
    const s = stateRef.current;
    const propId = s.viewingPropertyId || s.currentHomeId;
    if (s.scene !== 'home' || getPropertyStoreys(propId) < 2) return;
    const nextFloor: 0 | 1 = s.currentFloor === 0 ? 1 : 0;
    const layout = buildInteriorLayout('home', propId, nextFloor);
    const sx = layout.stairsRect ? (layout.stairsRect.minX + layout.stairsRect.maxX) * 0.5 : layout.spawnX;
    const sz = layout.stairsRect ? layout.stairsRect.maxZ + 0.65 : layout.spawnZ;
    lastStairSwapRef.current = performance.now();
    livePlayerRef.current.x = sx;
    livePlayerRef.current.z = sz;
    livePlayerRef.current.heading = nextFloor === 1 ? Math.PI : 0;
    livePlayerRef.current.floor = nextFloor;
    updateState((prev) => ({
      ...prev,
      currentFloor: nextFloor,
      playerPos: { x: sx, z: sz, heading: nextFloor === 1 ? Math.PI : 0 },
    }));
    soundEngine.playFootstep();
    pushToast(nextFloor === 1 ? 'Headed upstairs to the first floor.' : 'Headed downstairs to the ground floor.', 'charcoal', '🪜');
  }, [pushToast, stateRef, updateState]);

  // Step back outside helper (returns to Saundersby if entering Mum's house from Saundersby!)
  const stepOutside = useCallback(() => {
    setDecoratingMode(false);
    if (exitToSaundersbyRef.current) {
      exitToSaundersbyRef.current = false;
      livePlayerRef.current.x = 24;
      livePlayerRef.current.z = -10.5;
      livePlayerRef.current.heading = 0;
      livePlayerRef.current.scene = 'saundersby';
      livePlayerRef.current.floor = 0;
      livePlayerRef.current.viewingId = null;
      updateState((prev) => ({
        ...prev,
        scene: 'saundersby',
        currentFloor: 0,
        viewingPropertyId: null,
        seatedAt: null,
        playerPos: { x: 24, z: -10.5, heading: 0 },
      }));
      soundEngine.playClick();
      return;
    }
    const b = TOWN_BUILDINGS.find((x) => x.id === exitBuildingIdRef.current) || TOWN_BUILDINGS[0];
    livePlayerRef.current.x = b.doorX;
    livePlayerRef.current.z = b.doorZ;
    livePlayerRef.current.heading = 0;
    livePlayerRef.current.scene = 'outdoors';
    livePlayerRef.current.floor = 0;
    livePlayerRef.current.viewingId = null;
    updateState((prev) => ({
      ...prev,
      scene: 'outdoors',
      currentFloor: 0,
      viewingPropertyId: null,
      seatedAt: null,
      playerPos: { x: b.doorX, z: b.doorZ, heading: 0 },
    }));
    soundEngine.playClick();
  }, [updateState]);

  // Scenic Coastway Train Journey between Kindlewick <-> Saundersby!
  const startScenicTrainJourney = useCallback(
    (to: 'saundersby' | 'kindlewick') => {
      const from = to === 'saundersby' ? 'kindlewick' : 'saundersby';
      soundEngine.playStationPA();
      soundEngine.playTrainHorn();
      livePlayerRef.current.scene = 'scenic_train';
      updateState((prev) => ({
        ...prev,
        scene: 'scenic_train',
        vehicleMode: 'foot',
        seatedAt: null,
        scenicTrain: {
          active: true,
          from,
          to,
          progress: 0,
          viewMode: 'inside',
        },
      }));
      pushToast(
        to === 'saundersby'
          ? '🚆 All aboard the Coastway Express to Saundersby-on-Sea! Toggle Inside Carriage View anytime.'
          : '🚆 Coastway Express returning along the coast to Kindlewick Station!',
        'green',
        '🚆'
      );
    },
    [pushToast, updateState]
  );

  const completeScenicTrainArrival = useCallback(() => {
    const sc = stateRef.current.scenicTrain;
    if (!sc) return;
    soundEngine.playStationPA();
    if (sc.to === 'saundersby') {
      livePlayerRef.current.x = -16;
      livePlayerRef.current.z = -13.2;
      livePlayerRef.current.heading = 0;
      livePlayerRef.current.scene = 'saundersby';
      updateState((prev) => ({
        ...prev,
        scene: 'saundersby',
        vehicleMode: 'foot',
        seatedAt: null,
        scenicTrain: null,
        happiness: Math.min(100, prev.happiness + 10),
        playerPos: { x: -16, z: -13.2, heading: 0 },
      }));
      pushToast("🏖️ Welcome to Saundersby-on-Sea! Walk the promenade, visit the beach, or pop into Mum's cottage.", 'green', '🏖️');
    } else {
      livePlayerRef.current.x = 43;
      livePlayerRef.current.z = -47.0;
      livePlayerRef.current.heading = 0;
      livePlayerRef.current.scene = 'outdoors';
      updateState((prev) => ({
        ...prev,
        scene: 'outdoors',
        vehicleMode: 'foot',
        seatedAt: null,
        stationGateOpen: true,
        scenicTrain: null,
        playerPos: { x: 43, z: -47.0, heading: 0 },
      }));
      pushToast('🚉 Arrived back at Kindlewick Station Platform 1!', 'green', '🚆');
    }
  }, [pushToast, stateRef, updateState]);

  // Start driving shift (Swift Parcels or Bus Garage)
  const handleStartDrivingShift = useCallback(
    (jobId: 'swift_parcels' | 'kettleby_buses') => {
      const s=stateRef.current;
      if(s.activeTaxi||s.activeShift||s.activeScranGig||depleted(s)){pushToast('Finish your current trip, eat and rest before taking another route.','red');return}
      const isBus = jobId === 'kettleby_buses';
      const stops = isBus
        ? [
            { name: 'Kindlewick St Stop', x: -28, z: 14, done: false },
            { name: 'High St Centre', x: 10, z: 0, done: false },
            { name: 'Kindlewick Station', x: 34, z: -32, done: false },
            { name: 'Church Lane', x: -12, z: -26, done: false },
            { name: 'Victoria Park', x: -14, z: 28, done: false },
          ]
        : parcels(s);
      driveRef.current.speed=0;
      driveRef.current.gear = 'D';
      setDriveGear('D');
      updateState((prev) => ({
        ...prev,
        scene: 'outdoors',
        vehicleMode: isBus ? 'bus' : 'van',
        activeVehicleId:null,seatedAt:null,gpsTargetId:isBus?null:'swift_parcels',
        playerPos: { x: isBus ? 28 : 37, z: isBus ? 34 : -1.7, heading: isBus?0:Math.PI/2 },
        activeShift: {
          jobId,
          title: isBus ? 'Route 12 Double-Decker' : 'Swift Parcels Van',
          startedHour: prev.hour,
          progress: 0,
          target: stops.length,
          rideScore: 100,
          earningsBase: isBus ? 49 : 44,
          bonus: 10,
          stops,
        },
      }));
      if (!stateRef.current.settings.steeringPicked) {
        setActiveModal({ type: 'steering_picker' });
      }
      pushToast(
        isBus ? 'Boarded Route 12! Drive to each stop around Kindlewick.' : 'Take the van to the Swift loading bay. Stop beside the gold marker.',
        'green',
        isBus ? '🚌' : '🚐'
      );
    },
    [pushToast, stateRef, updateState]
  );

  // Enter Coastway Rail Train Cab
  const handleEnterTrainCab = useCallback(() => {
    soundEngine.playGuardBuzzer();
    updateState((prev) => ({
      ...prev,
      scene: 'train_cab',
      vehicleMode: 'train',
      trainCab: {
        ...prev.trainCab,
        active: true,
        signedOn: true,
        boarded: true,
        stationIndex: 0,
        direction: 1,
        distanceAlongTrack: 0,
        speedMph: 0,
        leverNotch: -2,
        doorsOpen: true,
        boardingCount: 4,
        rideScore: 100,
        stopsCompleted: 0,
      },
    }));
    pushToast('Boarded Platform 2 cab! Close the doors when ready for "Ding ding! Right away."', 'green', '🚆');
  }, [pushToast, updateState]);

  // Complete current active driving/train shift (used both naturally and by Sandbox END SHIFT)
  const finishActiveShift = useCallback(() => {
    const s = stateRef.current;
    if (s.scene === 'train_cab' && s.trainCab.active) {
      const score = s.sandbox.always5Star ? 100 : Math.round(s.trainCab.rideScore);
      const stops = s.trainCab.stopsCompleted;
      const pay = Math.round((stops * 9 + Math.min(1,stops / 5) * score * .22)*rate(s,'coastway_rail'));
      adjustMoney(pay, `Coastway Rail turn (${score}★)`);
      updateState((prev) => {
        const jp = prev.jobs.coastway_rail;
        const shiftsDone = jp.shiftsDone + (stops >= 5 ? 1 : 0);
        return {
          ...prev,
          scene: 'outdoors',
          vehicleMode: 'foot',
          playerPos: { x: 38, z: -36, heading: 0 },
          trainCab: { ...prev.trainCab, active: false, signedOn: false, boarded: false, autopilot: false },
          jobs: {
            ...prev.jobs,
            coastway_rail: { ...jp, hired: true, shiftsDone, rankIndex: shiftsDone >= 5 ? 2 : shiftsDone >= 2 ? 1 : 0, totalEarned: jp.totalEarned + pay },
          },
        };
      });
      pushToast(`Signed off with Sandra! Earned ${formatGBP(pay)} (Ride Score ${score}).`, 'green', '🚆');
      if (score >= 92 && stops >= 5) triggerGoal('top_marks');
      return;
    }

    if (s.activeShift) {
      const sh = s.activeShift;
      if(!s.settings.sandboxEnabled)return;
      const pay = shiftPay(s,sh);
      adjustMoney(pay, `Shift pay: ${sh.title}`);
      updateState((prev) => {
        const jp = prev.jobs[sh.jobId];
        const shiftsDone = (jp?.shiftsDone || 0) + 1;
        return {
          ...prev,
          vehicleMode: 'foot',
          activeShift: null,
          jobs: jp
            ? {
                ...prev.jobs,
                [sh.jobId]: { ...jp, hired: true, shiftsDone, rankIndex: shiftsDone >= 5 ? 2 : shiftsDone >= 2 ? 1 : 0, totalEarned: jp.totalEarned + pay },
              }
            : prev.jobs,
        };
      });
      pushToast(`Shift complete! Earned ${formatGBP(pay)} for ${sh.title}.`, 'green', '💷');
    } else {
      pushToast('No active shift running right now.', 'charcoal');
    }
  }, [adjustMoney, pushToast, stateRef, triggerGoal, updateState]);

  // Train cab controls handler
  const handleTrainControl = useCallback(
    (action: 'lever' | 'doors' | 'eb' | 'reverser' | 'horn' | 'autopilot' | 'end_turn', val?: number) => {
      if (action === 'end_turn') {
        finishActiveShift();
        return;
      }
      if (action === 'horn') {
        soundEngine.playTrainHorn();
        return;
      }
      updateState((prev) => {
        const tc = { ...prev.trainCab };
        if (action === 'lever' && val !== undefined) {
          tc.leverNotch = val;
        } else if (action === 'doors') {
          if (tc.speedMph > 2) {
            pushToast('Stop at the platform before opening doors!', 'red', '🚆');
            return prev;
          }
          tc.doorsOpen = !tc.doorsOpen;
          if (!tc.doorsOpen) {
            soundEngine.playGuardBuzzer();
            pushToast('Guard buzzer: "Ding ding! Right away."', 'green', '🔔');
          } else {
            // Check if near a station
            const nearIdx = COASTWAY_STATIONS.findIndex((st) => Math.abs(st.dist - tc.distanceAlongTrack) < 120);
            if (nearIdx >= 0 && nearIdx !== tc.stationIndex) {
              tc.stationIndex = nearIdx;
              tc.stopsCompleted = Math.min(7, tc.stopsCompleted + 1);
              tc.boardingCount = 3;
              pushToast(`Arrived at ${COASTWAY_STATIONS[nearIdx].name}! Passengers boarding.`, 'green', '🚉');
            }
          }
        } else if (action === 'eb') {
          tc.leverNotch = -4;
          tc.speedMph = Math.max(0, tc.speedMph - 15);
          pushToast('Emergency Brake applied!', 'red', '🛑');
        } else if (action === 'reverser') {
          if (tc.speedMph < 1) tc.direction = tc.direction === 1 ? -1 : 1;
        } else if (action === 'autopilot') {
          tc.autopilot = !tc.autopilot;
          pushToast(tc.autopilot ? 'Train Autopilot engaged!' : 'Manual cab control.', 'charcoal', '🚆');
        }
        return { ...prev, trainCab: tc };
      });
    },
    [finishActiveShift, pushToast, updateState]
  );

  // Real-time movement & driving simulation loop (60Hz smooth decoupled Three.js updates + throttled React sync)
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();

    const step = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const s = stateRef.current;
      const lp = livePlayerRef.current;

      // Advance Scenic Coastway Train journey smoothly (~22 seconds full coastal ride)
      if (s.phase === 'playing' && s.scene === 'scenic_train' && s.scenicTrain?.active) {
        const nextProg = s.scenicTrain.progress + dt / 22;
        if (nextProg >= 1) {
          completeScenicTrainArrival();
        } else {
          updateState((prev) =>
            prev.scenicTrain ? { ...prev, scenicTrain: { ...prev.scenicTrain, progress: nextProg } } : prev
          );
        }
        raf = requestAnimationFrame(step);
        return;
      }

      const blocked =
        s.phase !== 'playing' ||
        phoneOpen ||
        !!activeModal ||
        casinoOpen ||
        !!petrolVehicle ||
        !!inspectUsedCar ||
        !!activeParkStall ||
        showerActive ||
        xmasLightsEditorOpen ||
        shopTillOpen ||
        !!pizzaCutOrder ||
        !!s.kettleNet?.engineerVisitActive ||
        !!s.activeAccident ||
        !!s.activeLifeEvent ||
        !!mirrorWardrobeMode ||
        !!s.sleeping ||
        s.scene === 'train_cab' ||
        s.scene === 'scenic_train';

      if (!blocked) {
        const k = keysRef.current;
        const isVeh =
          s.vehicleMode === 'car' ||
          s.vehicleMode === 'van' ||
          s.vehicleMode === 'bus' ||
          s.vehicleMode === 'moped' ||
          s.vehicleMode === 'motorcycle';
        const speedMult = s.sandbox.speedBoost2x ? 1.85 : 1.0;

        if (isVeh && s.scene === 'outdoors') {
          const activeVeh = s.activeVehicleId ? s.ownedVehicles.find((v) => v.id === s.activeVehicleId) : null;
          const brokenDown = !!(activeVeh && activeVeh.hp <= 0);
          const outOfFuel = !!(activeVeh && (activeVeh.fuel ?? 100) <= 0);
          const engineFactor = activeVeh ? Math.max(0.56, (activeVeh.engineHealth ?? 100) / 100) : 1.0;
          const isNinja = activeVeh?.modelId === 'ninja_650';
          const isEnfield = activeVeh?.modelId === 'enfield_classic_350';
          const baseMaxSpd = isNinja ? 31 : isEnfield ? 23.5 : s.vehicleMode === 'moped' ? 19.5 : 24;
          const accelRate = isNinja ? 23 : isEnfield ? 17.5 : 15;

          const gas = !brokenDown && !outOfFuel && (driveRef.current.gas || !!(k['KeyW'] || k['ArrowUp']));
          const brake = driveRef.current.brake || !!(k['KeyS'] || k['ArrowDown']);
          let steer = driveRef.current.steer;
          if (k['KeyA'] || k['ArrowLeft']) steer = -1;
          if (k['KeyD'] || k['ArrowRight']) steer = 1;

          let spd = brokenDown ? 0 : driveRef.current.speed;
          const gear = driveRef.current.gear;
          if (gear === 'P' || brokenDown) {
            spd = 0;
          } else {
            if (gas) {
              spd += accelRate * dt;
              if (s.vehicleMode === 'motorcycle' && now - lastBikeAudioRef.current > (isNinja ? 650 : 420)) {
                lastBikeAudioRef.current = now;
                if (isNinja) soundEngine.playNinjaRev();
                else soundEngine.playEnfieldThump();
              }
            } else if (brake) spd -= 24 * dt;
            else spd -= Math.sign(spd) * 7.5 * dt;
            spd = Math.max(0, Math.min(baseMaxSpd * engineFactor * speedMult, spd));
            if (!gas && Math.abs(spd) < 0.25) spd = 0;
          }
          driveRef.current.speed = spd;
          const mph = Math.round(spd * 2.1);
          setDriveSpeedMph((prevMph) => (prevMph !== mph ? mph : prevMph));

          // Live traffic signal ahead HUD indicator (state guarded against redundant renders)
          const rawAhead =
            s.settings.trafficSignalsEnabled !== false
              ? engineRef.current?.getTrafficSignalAhead(lp.x, lp.z, lp.heading) ?? null
              : null;
          setAheadSignal((prevSig) => {
            if (!rawAhead && !prevSig) return prevSig;
            if (!rawAhead || !prevSig) return rawAhead ? { ...rawAhead, dist: Math.round(rawAhead.dist) } : null;
            const rd = Math.round(rawAhead.dist);
            if (prevSig.intersectionName === rawAhead.intersectionName && prevSig.color === rawAhead.color && prevSig.dist === rd) {
              return prevSig;
            }
            return { ...rawAhead, dist: rd };
          });

          if (spd > 0.2) {
            isMovingRef.current = true;
            const dirSign = gear === 'R' ? -1 : 1;
            const turnRate = (s.vehicleMode === 'motorcycle' ? 2.45 : 2.1) * s.settings.steeringSensitivity;
            const nextH = lp.heading - steer * turnRate * dt * dirSign;
            const candX = Math.max(-92, Math.min(92, lp.x + Math.sin(nextH) * spd * dt * dirSign));
            const candZ = Math.max(-44.5, Math.min(76.5, lp.z + Math.cos(nextH) * spd * dt * dirSign));
            const colRadius =
              s.vehicleMode === 'bus'
                ? 1.85
                : s.vehicleMode === 'van'
                ? 1.55
                : s.vehicleMode === 'moped' || s.vehicleMode === 'motorcycle'
                ? 0.72
                : 1.35;
            const staticCol = resolveWorldCollision(candX, candZ, colRadius, s.ownedVehicles, s.activeVehicleId, s.stationGateOpen);
            const dynCol = engineRef.current?.resolveDynamicVehiclesCollision(staticCol.x, staticCol.z, colRadius, false);
            const col = dynCol ? { ...staticCol, x: dynCol.x, z: dynCol.z } : staticCol;

            const prevX = lp.x;
            const prevZ = lp.z;
            lp.x = col.x;
            lp.z = col.z;
            lp.heading = nextH;
            engineRef.current?.setLivePlayerTransform(col.x, col.z, nextH, mph, true);

            const stepDist = Math.hypot(col.x - prevX, col.z - prevZ);
            distAccumRef.current.drive += stepDist;
            if (activeVeh && !s.sandbox.freeShopping) {
              fuelAccumRef.current += stepDist * (s.vehicleMode === 'moped' ? 0.022 : s.vehicleMode === 'motorcycle' ? 0.028 : 0.036);
              if (fuelAccumRef.current >= 1) {
                const burn = Math.floor(fuelAccumRef.current);
                fuelAccumRef.current -= burn;
                const nextFuel = Math.max(0, (activeVeh.fuel ?? 100) - burn);
                if (nextFuel <= 15 && nextFuel > 0 && !lowFuelWarnedRef.current) {
                  lowFuelWarnedRef.current = true;
                  pushToast(`⛽ Low fuel (${nextFuel}%) on ${activeVeh.name}! Refuel at Kindlewick Petrol Forecourt.`, 'red', '⛽');
                } else if (nextFuel === 0) {
                  pushToast(`⛽ ${activeVeh.name} ran out of fuel! Visit Kindlewick Petrol Forecourt on Church Lane.`, 'red', '⛽');
                }
                updateState((prev) => ({
                  ...prev,
                  ownedVehicles: prev.ownedVehicles.map((ov) =>
                    ov.id === activeVeh.id ? { ...ov, fuel: Math.max(0, (ov.fuel ?? 100) - burn) } : ov
                  ),
                }));
              }
            }
            let flushDrive = 0;
            if (distAccumRef.current.drive >= 6) {
              flushDrive = Math.round(distAccumRef.current.drive);
              distAccumRef.current.drive = 0;
            }

            // Red-Light e-Challan enforcement at signalized junctions
            if (
              s.settings.trafficSignalsEnabled !== false &&
              !s.sandbox.noRentOrPowerCuts &&
              spd > 2.2 &&
              now - lastChallanTimeRef.current > 6000
            ) {
              const violation = engineRef.current?.checkRedLightViolation(prevX, prevZ, col.x, col.z);
              if (violation) {
                lastChallanTimeRef.current = now;
                soundEngine.playCarHorn();
                const nextPts = Math.min(12, (s.council.penaltyPoints || 0) + 3);
                updateState((prev) => ({
                  ...prev,
                  stress: Math.min(100, prev.stress + 8),
                  council: {
                    ...prev.council,
                    penaltyPoints: Math.min(12, (prev.council.penaltyPoints || 0) + 3),
                    fines: [
                      {
                        id: `challan_red_${Date.now()}`,
                        reason: `Red Light e-Challan · ${violation.intersectionName}`,
                        amount: 60,
                        paid: false,
                        day: prev.day,
                      },
                      ...prev.council.fines,
                    ].slice(0, 20),
                  },
                }));
                pushToast(
                  `🚦 RED LIGHT e-CHALLAN! Ran ${violation.intersectionName} on Red. £60 fine + 3 pts (${nextPts}/12 pts — pay in Council).`,
                  'red',
                  '🚦'
                );
              }
            }

            // Speed Camera e-Challan enforcement (> 38 mph in 30 mph town centre)
            if (
              s.settings.trafficSignalsEnabled !== false &&
              !s.sandbox.noRentOrPowerCuts &&
              mph > 38 &&
              Math.abs(col.z) < 32 &&
              Math.abs(col.x) < 42 &&
              now - lastSpeedChallanTimeRef.current > 18000
            ) {
              lastSpeedChallanTimeRef.current = now;
              soundEngine.playCarHorn();
              updateState((prev) => ({
                ...prev,
                council: {
                  ...prev.council,
                  penaltyPoints: Math.min(12, (prev.council.penaltyPoints || 0) + 3),
                  fines: [
                    {
                      id: `challan_spd_${Date.now()}`,
                      reason: `Speed Camera (${mph} mph in 30 zone)`,
                      amount: 45,
                      paid: false,
                      day: prev.day,
                    },
                    ...prev.council.fines,
                  ].slice(0, 20),
                },
              }));
              pushToast(
                `📸 SPEED CAMERA e-CHALLAN! Clocked at ${mph} mph in a 30 mph zone. £45 fine + 3 licence points.`,
                'red',
                '📸'
              );
            }

            // Check collision with moving NPC traffic cars
            const hitNpcCar =
              spd > 4.2 && now - lastAccidentTimeRef.current > 12000 && !s.activeAccident
                ? engineRef.current?.checkTrafficCollision(col.x, col.z)
                : null;

            if (hitNpcCar) {
              lastAccidentTimeRef.current = now;
              driveRef.current.speed = 0;
              setDriveSpeedMph(0);
              soundEngine.playCarHorn();
              const dmg = Math.min(34, Math.max(12, Math.round(spd * 1.9)));
              const severity = dmg >= 26 ? 'major' : dmg >= 18 ? 'moderate' : 'minor';
              const repairEstimate = Math.round(dmg * 4.5);
              const settlementCash = Math.round(repairEstimate * 0.65);
              const locLabel = col.z < -8 ? 'Station Road' : col.z > 22 ? 'Mill Road' : col.x > 30 ? 'Kindlewick River Bridge' : 'High Street';

              lp.lastReactSyncMs = now;
              updateState((prev) => ({
                ...prev,
                playerPos: { x: col.x, z: col.z, heading: nextH },
                distanceDrivenM: prev.distanceDrivenM + flushDrive,
                stress: Math.min(100, prev.stress + 14),
                health: Math.max(10, Math.round((prev.health ?? 100) - Math.round(dmg * 0.4))),
                activeScranGig:
                  prev.activeScranGig?.phase === 'deliver'
                    ? {
                        ...prev.activeScranGig,
                        foodIntegrity: Math.max(15, (prev.activeScranGig.foodIntegrity ?? 100) - Math.min(26, dmg)),
                      }
                    : prev.activeScranGig,
                ownedVehicles: activeVeh
                  ? prev.ownedVehicles.map((ov) => (ov.id === activeVeh.id ? { ...ov, hp: Math.max(0, Math.round(ov.hp - dmg)) } : ov))
                  : prev.ownedVehicles,
                activeAccident: {
                  id: `acc_${Date.now()}`,
                  otherDriverName: hitNpcCar.driverName,
                  otherCarName: hitNpcCar.carName,
                  severity,
                  damageHp: dmg,
                  repairEstimate,
                  settlementCash,
                  locationLabel: locLabel,
                },
              }));
              pushToast(`Crash with ${hitNpcCar.driverName}'s ${hitNpcCar.carName}! (-${dmg} HP)`, 'red', '💥');
            } else if (col.hit && spd > 2.2 && now - lastCrashTimeRef.current > 750) {
              lastCrashTimeRef.current = now;
              const dmg = Math.min(35, Math.max(4, Math.round(spd * 1.45)));
              driveRef.current.speed = spd * 0.2;
              soundEngine.playCarHorn();
              lp.lastReactSyncMs = now;

              if (activeVeh) {
                const nextHp = Math.max(0, Math.round(activeVeh.hp - dmg));
                updateState((prev) => ({
                  ...prev,
                  playerPos: { x: col.x, z: col.z, heading: nextH },
                  distanceDrivenM: prev.distanceDrivenM + flushDrive,
                  activeScranGig:
                    prev.activeScranGig?.phase === 'deliver'
                      ? {
                          ...prev.activeScranGig,
                          foodIntegrity: Math.max(15, (prev.activeScranGig.foodIntegrity ?? 100) - Math.min(18, Math.max(8, Math.round(dmg * 0.7)))),
                        }
                      : prev.activeScranGig,
                  ownedVehicles: prev.ownedVehicles.map((ov) =>
                    ov.id === activeVeh.id ? { ...ov, hp: nextHp } : ov
                  ),
                }));
                if (nextHp <= 0) {
                  pushToast(`${activeVeh.name} broke down (0% HP)! Call tow or visit Tully's Motors Repair Bay.`, 'red', '💥');
                } else {
                  pushToast(`Hit ${col.hitName || 'obstacle'}! -${dmg} HP (${nextHp}% left).`, 'red', '🚗');
                }
              } else {
                updateState((prev) => ({
                  ...prev,
                  playerPos: { x: col.x, z: col.z, heading: nextH },
                  distanceDrivenM: prev.distanceDrivenM + flushDrive,
                  activeShift: prev.activeShift
                    ? { ...prev.activeShift, rideScore: Math.max(20, prev.activeShift.rideScore - dmg) }
                    : prev.activeShift,
                }));
                pushToast(`Scraped ${col.hitName || 'a wall'}! Ride score -${dmg}.`, 'red', '⚠️');
              }
            } else if (now - lp.lastReactSyncMs >= 130 || flushDrive > 0) {
              lp.lastReactSyncMs = now;
              updateState((prev) => ({
                ...prev,
                playerPos: { x: lp.x, z: lp.z, heading: lp.heading },
                distanceDrivenM: prev.distanceDrivenM + flushDrive,
              }));
            }
          } else {
            if (isMovingRef.current) {
              isMovingRef.current = false;
              engineRef.current?.setLivePlayerTransform(lp.x, lp.z, lp.heading, 0, false);
              lp.lastReactSyncMs = now;
              updateState((prev) => ({
                ...prev,
                playerPos: { x: lp.x, z: lp.z, heading: lp.heading },
              }));
            }
          }
        } else {
          setAheadSignal((prevSig) => (prevSig ? null : prevSig));
          // Walking or Cycling (camera-aligned isometric movement + solid cars + doorway-aware multi-room interiors)
          const applyPedestrianHit = (
            safeX: number,
            safeZ: number,
            headingVal: number,
            driverName: string,
            carName: string,
            carSpeed: number,
            flushWalk: number
          ) => {
            lastPedHitTimeRef.current = now;
            soundEngine.playCarHorn();
            const dmg = Math.min(34, Math.max(14, Math.round(carSpeed * 3.4)));
            const prevHealth = s.health ?? 100;
            const nextHealth = Math.max(0, Math.round(prevHealth - dmg));
            lp.lastReactSyncMs = now;
            if (nextHealth <= 0) {
              const clinicFee = Math.min(25, Math.floor(s.cash));
              lp.x = -16;
              lp.z = -4.6;
              lp.heading = 0;
              engineRef.current?.setLivePlayerTransform(-16, -4.6, 0, 0, false);
              updateState((prev) => ({
                ...prev,
                health: 68,
                energy: Math.max(45, prev.energy - 15),
                stress: Math.min(100, prev.stress + 18),
                cash: +(prev.cash - clinicFee).toFixed(2),
                playerPos: { x: -16, z: -4.6, heading: 0 },
                distanceWalkedM: prev.distanceWalkedM + flushWalk,
              }));
              pushToast(
                `🚑 Hit by ${driverName}'s ${carName}! Treated at Kindlewick Clinic${clinicFee > 0 ? ` (-£${clinicFee})` : ''}.`,
                'red',
                '🚑'
              );
            } else {
              lp.x = safeX;
              lp.z = safeZ;
              lp.heading = headingVal;
              engineRef.current?.setLivePlayerTransform(safeX, safeZ, headingVal, 0, true);
              updateState((prev) => ({
                ...prev,
                health: nextHealth,
                energy: Math.max(5, prev.energy - 8),
                stress: Math.min(100, prev.stress + 14),
                playerPos: { x: safeX, z: safeZ, heading: headingVal },
                bikePos: prev.vehicleMode === 'bike' ? { x: safeX, z: safeZ } : prev.bikePos,
                distanceWalkedM: prev.distanceWalkedM + flushWalk,
              }));
              pushToast(`💥 Hit by ${driverName}'s ${carName}! Health -${dmg} (${nextHealth}% left)`, 'red', '💥');
            }
          };

          let ix = joyRef.current.x;
          let iy = joyRef.current.y;
          if (k['KeyW'] || k['ArrowUp']) iy -= 1;
          if (k['KeyS'] || k['ArrowDown']) iy += 1;
          if (k['KeyA'] || k['ArrowLeft']) ix -= 1;
          if (k['KeyD'] || k['ArrowRight']) ix += 1;

          const mag = Math.hypot(ix, iy);
          if (mag > 0.08 && s.activeTaxi?.phase !== 'in_ride') {
            // Stand up automatically if player starts walking while seated!
            if (s.seatedAt) {
              const exit=s.seatedAt.returnPos;
              if(exit){lp.x=exit.x;lp.z=exit.z}
              updateState((prev) => ({ ...prev, seatedAt: null }));
            }
            const joySprint = Math.hypot(joyRef.current.x, joyRef.current.y) >= 0.82;
            ix /= mag;
            iy /= mag;
            isMovingRef.current = true;

            // Align input vector with current isometric camera yaw
            const camYaw = engineRef.current?.heading ?? Math.PI / 4;
            const fwdX = -Math.sin(camYaw);
            const fwdZ = -Math.cos(camYaw);
            const rightX = Math.cos(camYaw);
            const rightZ = -Math.sin(camYaw);

            const wx = rightX * ix - fwdX * iy;
            const wz = rightZ * ix - fwdZ * iy;
            const heading = Math.atan2(wx, wz);

            const running = !depleted(s) && (!!(k['ShiftLeft'] || k['ShiftRight']) || joySprint);
            const baseSpd = s.vehicleMode === 'bike' ? 12.5 : running ? 9.6 : depleted(s)?4.4:6.2;
            const spd = baseSpd * speedMult;

            const prevX = lp.x;
            const prevZ = lp.z;
            let nx = prevX + wx * spd * dt;
            let nz = prevZ + wz * spd * dt;
            let hitByMovingCar: { driverName: string; carName: string; speed: number } | null = null;
            let triggerFloorSwap = false;

            if (s.scene === 'outdoors') {
              const candX = Math.max(-115, Math.min(115, nx));
              const candZ = Math.max(-65.0, Math.min(86.5, nz));
              const col = resolveWorldCollision(candX, candZ, 0.55, s.ownedVehicles, null, s.stationGateOpen);
              const dyn = engineRef.current?.resolveDynamicVehiclesCollision(col.x, col.z, 0.55, s.activeTaxi?.inCab === true);
              nx = dyn ? dyn.x : col.x;
              nz = dyn ? dyn.z : col.z;
              if (dyn?.movingHit && dyn.driverName && dyn.carName) {
                hitByMovingCar = { driverName: dyn.driverName, carName: dyn.carName, speed: dyn.speed };
              }
            } else if (s.scene === 'saundersby') {
              const sCol = resolveSaundersbyCollision(nx, nz, 0.52);
              nx = sCol.x;
              nz = sCol.z;
            } else if (s.scene === 'home' || s.scene === 'shop') {
              const activePropId = s.viewingPropertyId || s.currentHomeId;
              const layout = buildInteriorLayout(
                s.scene === 'shop' ? 'business_interior' : 'home',
                activePropId,
                s.currentFloor ?? 0,
                s.business?.trade
              );
              const moved = resolveInteriorMovement(prevX, prevZ, nx, nz, layout, 0.38);
              nx = moved.x;
              nz = moved.z;
              if (s.scene === 'home' && moved.hitStairs && layout.storeys === 2 && now - lastStairSwapRef.current > 1900) {
                triggerFloorSwap = true;
              }
            } else {
              const dims = getInteriorRoomDimensions(s.scene, s.currentHomeId);
              const candX = Math.max(-dims.roomW / 2 + 0.45, Math.min(dims.roomW / 2 - 0.45, nx));
              const candZ = Math.max(-dims.roomD / 2 + 0.45, Math.min(dims.roomD / 2 - 0.45, nz));
              const intCol = resolveInteriorCollision(
                s.scene,
                candX,
                candZ,
                0.46,
                s.currentHomeId,
                s.furniturePlaced,
                decoratingMode
              );
              nx = intCol.x;
              nz = intCol.z;
            }

            if(!decoratingMode&&s.scene!=='outdoors'&&s.scene!=='saundersby'&&engineRef.current){
              const slide=engineRef.current.slideFurniture(nx,nz);
              nx=slide.x;nz=slide.z;
            }
            lp.x = nx;
            lp.z = nz;
            lp.heading = heading;
            engineRef.current?.setLivePlayerTransform(nx, nz, heading, 0, true, running);

            const stepDist = Math.hypot(nx - prevX, nz - prevZ);
            distAccumRef.current.walk += stepDist;
            let flushWalk = 0;
            if (distAccumRef.current.walk >= 5) {
              flushWalk = Math.round(distAccumRef.current.walk);
              distAccumRef.current.walk = 0;
            }

            if (now - lastStepTimeRef.current > (running ? 260 : 380) && s.vehicleMode === 'foot') {
              lastStepTimeRef.current = now;
              soundEngine.playFootstep();
            }

            if (triggerFloorSwap) {
              handleToggleFloor();
            } else if (hitByMovingCar && now - lastPedHitTimeRef.current > 2400) {
              applyPedestrianHit(nx, nz, heading, hitByMovingCar.driverName, hitByMovingCar.carName, hitByMovingCar.speed, flushWalk);
            } else if (now - lp.lastReactSyncMs >= 130 || flushWalk > 0) {
              lp.lastReactSyncMs = now;
              updateState((prev) => ({
                ...prev,
                playerPos: { x: lp.x, z: lp.z, heading: lp.heading },
                bikePos: prev.vehicleMode === 'bike' ? { x: lp.x, z: lp.z } : prev.bikePos,
                distanceWalkedM: prev.distanceWalkedM + flushWalk,
                ...exertion(prev,flushWalk,running),
              }));
            }
          } else {
            if (isMovingRef.current) {
              isMovingRef.current = false;
              engineRef.current?.setLivePlayerTransform(lp.x, lp.z, lp.heading, 0, false);
              lp.lastReactSyncMs = now;
              updateState((prev) => ({
                ...prev,
                playerPos: { x: lp.x, z: lp.z, heading: lp.heading },
                bikePos: prev.vehicleMode === 'bike' ? { x: lp.x, z: lp.z } : prev.bikePos,
              }));
            }
            // Even if standing still in the middle of the road, moving traffic cars cannot pass through the player!
            if (s.scene === 'outdoors' && s.activeTaxi?.phase !== 'in_ride') {
              const dyn = engineRef.current?.resolveDynamicVehiclesCollision(
                lp.x,
                lp.z,
                0.55,
                s.activeTaxi?.inCab === true
              );
              if (dyn && dyn.hit) {
                const safe = resolveWorldCollision(dyn.x, dyn.z, 0.55, s.ownedVehicles, null, s.stationGateOpen);
                lp.x = safe.x;
                lp.z = safe.z;
                engineRef.current?.setLivePlayerTransform(safe.x, safe.z, lp.heading, 0, false);
                if (dyn.movingHit && dyn.driverName && dyn.carName && now - lastPedHitTimeRef.current > 2400) {
                  applyPedestrianHit(safe.x, safe.z, lp.heading, dyn.driverName, dyn.carName, dyn.speed, 0);
                } else {
                  lp.lastReactSyncMs = now;
                  updateState((prev) => ({
                    ...prev,
                    playerPos: { ...prev.playerPos, x: safe.x, z: safe.z },
                  }));
                }
              }
            }
          }
        }
      } else {
        if (isMovingRef.current) {
          isMovingRef.current = false;
          engineRef.current?.setLivePlayerTransform(lp.x, lp.z, lp.heading, 0, false);
        }
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [
    paused,
    activeModal,
    activeParkStall,
    casinoOpen,
    completeScenicTrainArrival,
    decoratingMode,
    handleToggleFloor,
    inspectUsedCar,
    mirrorWardrobeMode,
    petrolVehicle,
    phoneOpen,
    pizzaCutOrder,
    pushToast,
    shopTillOpen,
    showerActive,
    stateRef,
    updateState,
    xmasLightsEditorOpen,
  ]);

  // Compute contextual Bottom-Right Red/Grey Action button
  const contextAction: ContextAction | null = useMemo(() => {
    if (state.phase !== 'playing' || state.scene === 'train_cab' || state.scene === 'scenic_train') return null;

    const px = state.playerPos.x;
    const pz = state.playerPos.z;

    // === SAUNDERSBY COASTAL TOWN INTERACTIONS ===
    if (state.scene === 'saundersby') {
      if (Math.hypot(px - -16, pz - -14.5) < 6.4) {
        return {
          label: '🚆 Train to Kindlewick',
          onTrigger: () => startScenicTrainJourney('kindlewick'),
        };
      }
      if (Math.hypot(px - 24, pz - -11.6) < 5.6) {
        return {
          label: "🏡 Visit Mum's House",
          onTrigger: () => {
            exitToSaundersbyRef.current = true;
            enterInterior('mums', 'bus_stop_kettle', 2.6);
            pushToast("Popped into Mum's seaside cottage in Saundersby!", 'green', '🏡');
          },
        };
      }
      if (Math.hypot(px - -4, pz - -12.6) < 5.2) {
        return {
          label: '🐟 Fish & Chips (£6.50)',
          onTrigger: () => {
            if (!adjustMoney(-6.5, 'Harbour Plaice Fish & Chips')) return;
            soundEngine.playCashRegister();
            updateState((prev) => ({
              ...prev,
              hunger: Math.min(100, prev.hunger + 48),
              energy: Math.min(100, prev.energy + 12),
              happiness: Math.min(100, prev.happiness + 15),
              stress: Math.max(0, prev.stress - 14),
            }));
            pushToast('Hot cod & chips on Saundersby promenade! (+48 Hunger, +15 Happiness)', 'green', '🐟');
          },
        };
      }
      if (Math.hypot(px - 8, pz - -12.6) < 5.2) {
        return {
          label: '🍦 Pier Gelato (£3.50)',
          onTrigger: () => {
            if (!adjustMoney(-3.5, 'Saundersby Pier Gelato')) return;
            soundEngine.playCashRegister();
            updateState((prev) => ({
              ...prev,
              hunger: Math.min(100, prev.hunger + 14),
              happiness: Math.min(100, prev.happiness + 18),
              stress: Math.max(0, prev.stress - 12),
            }));
            pushToast('Fresh seaside raspberry ripple gelato! (+18 Happiness)', 'green', '🍦');
          },
        };
      }
      const nearBeachSeat = getNearestSeat(px, pz, 'saundersby', state);
      if (nearBeachSeat && !state.seatedAt) {
        return {
          label: `🪑 Sit on ${nearBeachSeat.label}`,
          onTrigger: () => {
            soundEngine.playClick();
            livePlayerRef.current.x = nearBeachSeat.x;
            livePlayerRef.current.z = nearBeachSeat.z;
            livePlayerRef.current.heading = nearBeachSeat.heading;
            updateState((prev) => ({
              ...prev,
              seatedAt: nearBeachSeat,
              stress: Math.max(0, prev.stress - 10),
              playerPos: { x: nearBeachSeat.x, z: nearBeachSeat.z, heading: nearBeachSeat.heading },
            }));
          },
        };
      }
      if (pz > 8) {
        return {
          label: '🌊 Enjoy Sea Breeze',
          onTrigger: () => {
            soundEngine.playGlintChime();
            updateState((prev) => ({
              ...prev,
              happiness: Math.min(100, prev.happiness + 12),
              stress: Math.max(0, prev.stress - 16),
            }));
            pushToast('Listened to the Saundersby waves and circling gulls (+12 Happiness, -16 Stress).', 'green', '🌊');
          },
        };
      }
      return null;
    }

    // === INDOORS CONTEXT ACTIONS ===
    if (state.scene !== 'outdoors') {
      if (state.scene === 'casino') {
        if (pz > 5.0 && Math.abs(px) < 2.8) {
          return { label: 'Step outside', onTrigger: stepOutside };
        }
        if (px < -4.2) {
          return {
            label: '🎰 Slot Machines',
            onTrigger: () => {
              setCasinoTab('slots');
              setCasinoOpen(true);
            },
          };
        }
        if (px < 0.8 && pz < 0.4) {
          return {
            label: '🃏 Blackjack Table',
            onTrigger: () => {
              setCasinoTab('blackjack');
              setCasinoOpen(true);
            },
          };
        }
        if (px >= 0.8 && pz > -1.0) {
          return {
            label: '🎡 Roulette Wheel',
            onTrigger: () => {
              setCasinoTab('roulette');
              setCasinoOpen(true);
            },
          };
        }
        return {
          label: '💎 Casino Cashier & Games',
          onTrigger: () => {
            setCasinoTab('cashier');
            setCasinoOpen(true);
          },
        };
      }

      if (state.scene === 'home') {
        const activePropId = state.viewingPropertyId || state.currentHomeId;
        const layout = buildInteriorLayout('home', activePropId, state.currentFloor ?? 0);

        // Hopkins Property Viewing Mode (walk around & leave via "Go back outside")
        if (state.viewingPropertyId) {
          if (px < -1.8 && pz > 0.2 && state.currentFloor === 0) {
            return {
              label: 'Chat with Claire',
              onTrigger: () => {
                setPhoneOpen(true);
                setActivePhoneApp('hopkins');
              },
            };
          }
          return { label: 'Go back outside', onTrigger: stepOutside };
        }

        if(state.almanac && state.currentHomeId==='home_13' && state.currentFloor===0 && Math.hypot(px+1.56,pz-3.54)<1.2){
          return {label:'Clara’s Almanac',onTrigger:()=>{clearInput();setJournal(true)}};
        }

        // Near South Exit Doormat (ground floor only)
        if (state.currentFloor === 0 && pz > layout.maxZ - 1.8 && Math.abs(px) < 2.2) {
          return { label: 'Step outside', onTrigger: stepOutside };
        }

        const floorBeds=state.furniturePlaced.filter(f=>f.zone==='home'&&/(^|_)bed$/.test(f.itemId));
        const starterX=layout.tier==='studio'?-3.1:-3.8,starterZ=layout.tier==='studio'?-2.2:-2.6;
        if(floorBeds.some(f=>(f.floor??0)===state.currentFloor&&Math.hypot(f.x-px,f.z-pz)<2.17)||
          (!floorBeds.length&&state.currentFloor===0&&Math.hypot(px-starterX,pz-starterZ)<2.18))
          return {label:'Go to bed',onTrigger:()=>setActiveModal({type:'home_bed'})};

        // Functional Home Washroom: Working Hot Shower + Working Commode (sit properly on toilet & boost hygiene!)
        const bathRoom = layout.rooms.find(
          (r) => r.id.includes('bath') || r.id === 'wc' || r.floorType === 'tile_bath' || r.label.toLowerCase().includes('shower')
        );
        if (
          bathRoom &&
          px >= bathRoom.minX - 0.55 &&
          px <= bathRoom.maxX + 0.55 &&
          pz >= bathRoom.minZ - 0.55 &&
          pz <= bathRoom.maxZ + 0.55
        ) {
          const isUpstairs = layout.floor === 1;
          const showerX = isUpstairs ? bathRoom.maxX - 1.15 : bathRoom.minX + 0.76;
          const showerZ = isUpstairs ? bathRoom.maxZ - 0.85 : bathRoom.minZ + 0.76;
          const toiletX = isUpstairs ? bathRoom.minX + 0.68 : bathRoom.maxX - 0.68;
          const toiletZ = bathRoom.minZ + 0.72;
          const distShower = Math.hypot(px - showerX, pz - showerZ);
          const distToilet = Math.hypot(px - toiletX, pz - toiletZ);

          const startShower = () => {
            soundEngine.playClick();
            livePlayerRef.current.x = showerX;
            livePlayerRef.current.z = showerZ;
            livePlayerRef.current.heading = 0;
            updateState((prev) => ({
              ...prev,
              seatedAt: null,
              showerActive: true,
              playerPos: { x: showerX, z: showerZ, heading: 0 },
            }));
            setShowerActive(true);
          };

          const startToilet = () => {
            soundEngine.playClick();
            const seatX = toiletX;
            const seatZ = toiletZ + 0.04;
            livePlayerRef.current.x = seatX;
            livePlayerRef.current.z = seatZ;
            livePlayerRef.current.heading = 0;
            const toiletSeat = {
              id: 'home_toilet',
              label: 'Commode',
              x: seatX,
              y: 0.44,
              z: seatZ,
              heading: 0,
              scene: 'home' as const,
            };
            updateState((prev) => ({
              ...prev,
              seatedAt: toiletSeat,
              playerPos: { x: seatX, z: seatZ, heading: 0 },
            }));
            pushToast('🚽 Sitting on the commode... relaxing!', 'charcoal', '🚽');
            window.setTimeout(() => {
              soundEngine.playClick();
              const standZ = toiletZ + 0.82;
              livePlayerRef.current.x = toiletX;
              livePlayerRef.current.z = standZ;
              livePlayerRef.current.heading = 0;
              updateState((prev) => {
                if (prev.scene !== 'home' || prev.seatedAt?.id !== 'home_toilet') return prev;
                return {
                  ...prev,
                  seatedAt: null,
                  hygiene: Math.min(100, Math.round(prev.hygiene + 22)),
                  happiness: Math.min(100, Math.round(prev.happiness + 10)),
                  stress: Math.max(0, Math.round(prev.stress - 12)),
                  playerPos: { x: toiletX, z: standZ, heading: 0 },
                };
              });
              pushToast('🚽 Flushed & washed hands! (+22 Hygiene, +10 Happiness)', 'green', '🧼');
            }, 3200);
          };

          if (distToilet < distShower) {
            return { label: '🚽 Use Toilet (Poop)', onTrigger: startToilet };
          }
          return { label: '🚿 Take a Hot Shower', onTrigger: startShower };
        }

        // Functional Living Room Fireplace (On/Off menu, live 3D fire animation & room temperature boost!)
        if (state.currentFloor === 0 && px < layout.minX + 2.65 && pz >= -0.15 && pz <= 3.0) {
          const tempLabel = Math.round(state.roomTempC ?? 16.5);
          return {
            label: state.fireplaceOn ? `🔥 Fireplace ON (${tempLabel}°C)` : `🔥 Fireplace (${tempLabel}°C)`,
            onTrigger: () => setActiveModal({ type: 'home_fireplace' }),
          };
        }

        // Electric Key Meter mounted beside the back window in every apartment!
        if (state.currentFloor === 0 && Math.hypot(px - -1.15, pz - (layout.minZ + 0.65)) < 1.95) {
          return { label: '⚡ Electric meter', onTrigger: () => setActiveModal({ type: 'home_meter' }) };
        }

        // Check nearby interactive placed furniture on this floor
        const nearPlaced = state.furniturePlaced.find((pf) => {
          if (pf.zone !== 'home' || (pf.floor ?? 0) !== state.currentFloor) return false;
          const extraDef = EXTRA_FURNITURE_CATALOG.find((x) => x.id === pf.itemId && x.actionLabel);
          if (!extraDef) return false;
          return Math.hypot(pf.x - px, pf.z - pz) < 2.1;
        });
        if (nearPlaced) {
          const extraDef = EXTRA_FURNITURE_CATALOG.find((x) => x.id === nearPlaced.itemId)!;
          return {
            label: extraDef.actionLabel!,
            onTrigger: () => {
              soundEngine.playClick();
              updateState((prev) => ({
                ...prev,
                energy: Math.max(5, Math.min(100, prev.energy + (extraDef.energyBoost || 0))),
                happiness: Math.min(100, prev.happiness + (extraDef.happinessBoost || 8)),
                fitness: Math.min(100, prev.fitness + (extraDef.fitnessBoost || 0)),
                hygiene: extraDef.id === 'freestanding_bath' ? 100 : prev.hygiene,
                stress: Math.max(0, prev.stress - 12),
              }));
              pushToast(`${extraDef.actionLabel}! Feeling much better.`, 'green', '✨');
            },
          };
        }

        // Back Garden fresh air relaxation
        if (layout.hasGarden && pz < layout.minZ - 0.5) {
          return {
            label: layout.hasPool ? 'Swim in private pool' : 'Relax in back garden',
            onTrigger: () => {
              soundEngine.playClick();
              updateState((prev) => ({
                ...prev,
                happiness: Math.min(100, prev.happiness + 14),
                stress: Math.max(0, prev.stress - 16),
                fitness: layout.hasPool ? Math.min(100, prev.fitness + 6) : prev.fitness,
              }));
              pushToast(
                layout.hasPool ? 'Took a refreshing swim in your private pool! (+14 Happiness)' : 'Enjoyed a peaceful cuppa in your private garden! (+14 Happiness)',
                'green',
                layout.hasPool ? '🏊' : '🌿'
              );
            },
          };
        }

        // Kitchen fridge & hob (ground floor)
        if (state.currentFloor === 0 && px > 0.6 && pz < 1.2) {
          return { label: 'Fridge & hob', onTrigger: () => setActiveModal({ type: 'home_fridge' }) };
        }
        if (state.currentFloor === 0 && state.pets.length > 0 && pz > 0.6 && px > -2.5 && px < 2.5) {
          const pet = state.pets[0];
          return {
            label: `Care for ${pet.name}`,
            onTrigger: () => {
              updateState((prev) => ({
                ...prev,
                pets: prev.pets.map((p) => ({ ...p, food: 100, water: 100, clean: 100, fuss: 100, hearts: Math.min(10, p.hearts + 1) })),
              }));
              pushToast(`Fed, watered & fussed ${pet.name}!`, 'green', '🐹');
            },
          };
        }
        if (state.currentFloor === 0 && state.postLetters.some((l) => !l.read) && pz > 1.0) {
          return { label: 'Read post', onTrigger: () => setActiveModal({ type: 'home_post' }) };
        }
        return { label: 'Wardrobe & mirror', onTrigger: () => setActiveModal({ type: 'home_wardrobe' }) };
      }

      if (state.scene === 'shop') {
        const layout = buildInteriorLayout('business_interior', null, 0, state.business?.trade);
        if (pz > layout.maxZ - 1.8 && Math.abs(px) < 2.4) {
          return { label: 'Step outside', onTrigger: stepOutside };
        }
        return { label: 'The till', onTrigger: () => setShopTillOpen(true) };
      }

      // Near South Exit Doormat for all other interiors
      if (pz > 2.2 && Math.abs(px) < 2.2) {
        return { label: 'Step outside', onTrigger: stepOutside };
      }

      if (state.scene === 'cafe_rosa') return { label: 'Talk to Rosa', onTrigger: () => setActiveModal({ type: 'cafe_rosa' }) };
      if (state.scene === 'red_lion') return { label: 'Bar & Quiz', onTrigger: () => setActiveModal({ type: 'red_lion' }) };
      if (state.scene === 'tandoori') return { label: 'Talk to Nasreen', onTrigger: () => setActiveModal({ type: 'tandoori' }) };
      if (state.scene === 'tullys') return { label: 'Talk to Ray Tully', onTrigger: () => setActiveModal({ type: 'tullys' }) };
      if (state.scene === 'pennyfields') return { label: 'Talk to Bernie', onTrigger: () => setActiveModal({ type: 'pennyfields' }) };
      if (state.scene === 'hutch_hay') return { label: 'Talk to Sheila', onTrigger: () => setActiveModal({ type: 'hutch_hay' }) };
      if (state.scene === 'crew_room') return { label: 'Sign on (Sandra)', onTrigger: () => setActiveModal({ type: 'crew_room' }) };
      if (state.scene === 'mums') return { label: 'Sunday Dinner', onTrigger: () => setActiveModal({ type: 'mums_house' }) };
      return { label: 'Step outside', onTrigger: stepOutside };
    }

    // === OUTDOORS: DRIVING A VEHICLE ===
    const isVeh =
      state.vehicleMode === 'car' ||
      state.vehicleMode === 'van' ||
      state.vehicleMode === 'bus' ||
      state.vehicleMode === 'moped' ||
      state.vehicleMode === 'motorcycle';
    if (isVeh) {
      const sh=state.activeShift;
      if(sh?.stops){
        const stop=atStop(state);
        if(stop){
          const final=sh.progress+1>=sh.target;
          return {label:driveSpeedMph>4?'Brake to stop':stop.action==='pickup'?stop.name:state.vehicleMode==='bus'?'Stop · '+stop.name:'Drop · '+stop.name,
            onTrigger:()=>{
              if(Math.abs(driveRef.current.speed)>2.1){pushToast('Stop at the gold marker first.','charcoal');return}
              driveRef.current.speed=0;setDriveSpeedMph(0);isMovingRef.current=false;
              updateState(p=>visitStop(p,sh.progress));
              if(final){soundEngine.playCashRegister();pushToast('Route complete · '+formatGBP(shiftPay(state,sh))+' earned','green','💷')}
              else pushToast(stop.name+' complete. Follow the next marker.','green','✓')
            }}
        }
        const next=sh.stops.find(t=>!t.done);
        if(next)return {label:next.building?'Show route · '+next.name:next.name+' · '+Math.round(Math.hypot(px-next.x,pz-next.z)*3.8)+' m',
          onTrigger:()=>{if(next.building)updateState(p=>({...p,gpsTargetId:next.building!}));pushToast('Drive to the gold marker and brake to a stop.','charcoal')}};
      }

      const activeVeh = state.activeVehicleId ? state.ownedVehicles.find((v) => v.id === state.activeVehicleId) : null;

      // Drive-up Refuel at Kindlewick Petrol Forecourt!
      if (activeVeh && Math.hypot(px - -14, pz - -19.2) < 9.5) {
        return {
          label: '⛽ Refuel at Forecourt',
          onTrigger: () => {
            driveRef.current.speed = 0;
            setDriveSpeedMph(0);
            lowFuelWarnedRef.current = false;
            setPetrolVehicle(activeVeh);
          },
        };
      }

      if (activeVeh && activeVeh.hp <= 0) {
        const towCost = state.insurance.car ? 0 : 35;
        return {
          label: towCost === 0 ? "Free Tow to Tully's" : "Tow to Tully's (£35)",
          onTrigger: () => {
            if (towCost > 0 && !adjustMoney(-towCost, "Roadside Recovery Tow to Tully's Motors")) return;
            driveRef.current.speed = 0;
            setDriveSpeedMph(0);
            updateState((prev) => ({
              ...prev,
              vehicleMode: 'foot',
              playerPos: { x: -34, z: -2, heading: 0 },
              ownedVehicles: prev.ownedVehicles.map((ov) =>
                ov.id === activeVeh.id ? { ...ov, x: -37, z: -4, heading: 0 } : ov
              ),
              activeVehicleId: null,
            }));
            pushToast(`Towed ${activeVeh.name} to Tully's Motors Repair Bay!`, 'green', '🚛');
          },
        };
      }

      return {
        label: state.vehicleMode === 'motorcycle' || state.vehicleMode === 'moped' ? 'Park & dismount' : 'Get out',
        onTrigger: () => {
          driveRef.current.speed = 0;
          setDriveSpeedMph(0);
          const bay = findFreeParkingBay(px, pz, state.ownedVehicles, state.activeVehicleId);
          const parkX = Math.hypot(bay.x - px, bay.z - pz) < 6.5 ? bay.x : px;
          const parkZ = Math.hypot(bay.x - px, bay.z - pz) < 6.5 ? bay.z : pz;
          const exitX = parkX + Math.cos(state.playerPos.heading) * 2.1;
          const exitZ = parkZ - Math.sin(state.playerPos.heading) * 2.1;
          updateState((prev) => ({
            ...prev,
            vehicleMode: 'foot',
            playerPos: { x: exitX, z: exitZ, heading: prev.playerPos.heading },
            ownedVehicles: prev.ownedVehicles.map((v) =>
              v.id === prev.activeVehicleId ? { ...v, x: parkX, z: parkZ, heading: prev.playerPos.heading } : v
            ),
            activeVehicleId: null,
          }));
        },
      };
    }

    // === OUTDOORS: BOARD ARRIVED KETTLE CAB ===
    if (state.activeTaxi && state.activeTaxi.phase === 'arrived_pickup') {
      const arrivedCab = state.activeTaxi;
      const driverFirst = arrivedCab.driverName.split(' ')[0];
      return {
        label: `Get in ${driverFirst}'s taxi`,
        onTrigger: boardActiveCab,
      };
    }

    // === OUTDOORS: DAILY FIND GLINTS ===
    const nearGlint = state.dailyGlints.find((g) => !g.collected && Math.hypot(g.x - px, g.z - pz) < 3.4);
    if (nearGlint) {
      const fDef = FINDS_LIST.find((f) => f.id === nearGlint.findId);
      return {
        label: 'Pick up glint',
        onTrigger: () => {
          soundEngine.playGlintChime();
          updateState((prev) => ({
            ...prev,
            findsFound: prev.findsFound.includes(nearGlint.findId) ? prev.findsFound : [...prev.findsFound, nearGlint.findId],
            dailyGlints: prev.dailyGlints.map((x) => (x.id === nearGlint.id ? { ...x, collected: true } : x)),
          }));
          pushToast(`Found: ${fDef?.name || 'Curious treasure'}! Added to your Finds app.`, 'green', '✨');
        },
      };
    }

    // === OUTDOORS: WHEELIE BIN (Wed 12:00+ or Thu before 08:00) ===
    const resolvedHomeId = resolveHomeBuildingId(state.currentHomeId);
    const homeB = TOWN_BUILDINGS.find((b) => b.id === resolvedHomeId) || TOWN_BUILDINGS[0];
    const dow = getDayOfWeek(state.day);
    const binX = homeB.doorX + (state.wheelieBinOut ? 2.4 : 0.4);
    const binZ = homeB.doorZ + 2.2;
    if (!state.wheelieBinOut && Math.hypot(binX - px, binZ - pz) < 2.8 && ((dow === 2 && state.hour >= 12) || (dow === 3 && state.hour < 8) || state.sandbox.open247)) {
      return {
        label: 'Put the bin out',
        onTrigger: () => {
          updateState((prev) => ({ ...prev, wheelieBinOut: true }));
          pushToast('Wheeled your bin out to the kerb ready for Thursday 08:00!', 'green', '🗑️');
        },
      };
    }

    // === OUTDOORS: ABRA THE CAT ===
    if (state.abraRescued && Math.hypot(homeB.doorX + 0.3 - px, homeB.doorZ - 1.4 - pz) < 2.4) {
      return {
        label: 'Stroke Abra',
        onTrigger: () => {
          updateState((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 6) }));
          pushToast("Abra purrs loudly on your doorstep! (+6 energy)", 'green', '🐱');
        },
      };
    }

    // === OUTDOORS: PARKED OWNED VEHICLES ===
    const nearCar = state.ownedVehicles.find(
      (v) => v.delivered && v.parkedAt !== 'public_garage' && Math.hypot(v.x - px, v.z - pz) < 3.6
    );
    if (nearCar) {
      return {
        label: `Drive ${nearCar.name}`,
        onTrigger: () => {
          if (!state.idWallet.drivingLicence.issued && !state.sandbox.freeShopping) {
            pushToast('Driving Licence required to drive! Issue it in your ID Wallet app.', 'red', '🚗');
            setPhoneOpen(true);
            setActivePhoneApp('id_wallet');
            return;
          }
          if ((nearCar.pucValidUntilDay ?? state.day + 1) < state.day && !state.sandbox.freeShopping) {
            pushToast(`Warning: ${nearCar.name}'s PUC Pollution Certificate expired! Renew in My Car or Tully's.`, 'red', '🌿');
          }
          driveRef.current.gear = 'D';
          setDriveGear('D');
          updateState((prev) => ({
            ...prev,
            vehicleMode: nearCar.category,
            activeVehicleId: nearCar.id,
            playerPos: { x: nearCar.x, z: nearCar.z, heading: nearCar.heading },
            ownedVehicles: prev.ownedVehicles.map((ov) =>
              ov.id === nearCar.id ? { ...ov, parkedAt: 'curb' as const } : ov
            ),
          }));
          if (!state.settings.steeringPicked) {
            setActiveModal({ type: 'steering_picker' });
          }
        },
      };
    }

    // === OUTDOORS: ACTIVE SCRAN COURIER PICKUP OR WAITING 3D CUSTOMER ===
    if (state.activeScranGig) {
      const gig = state.activeScranGig;
      if (gig.phase === 'pickup' && Math.hypot(gig.pickupX - px, gig.pickupZ - pz) < 6.4) {
        return {
          label: `Pick Up Scran · ${gig.restaurantName}`,
          onTrigger: () => {
            soundEngine.playClick();
            updateState((prev) =>
              prev.activeScranGig
                ? {
                    ...prev,
                    gpsTargetId: prev.activeScranGig.dropBuildingId || null,
                    activeScranGig: { ...prev.activeScranGig, phase: 'deliver' },
                  }
                : prev
            );
            pushToast(`📦 Collected order! Deliver to ${gig.customerName} (${gig.customerAddress}).`, 'green', '🛵');
          },
        };
      }
      if (gig.phase === 'deliver' && Math.hypot(gig.dropX - px, gig.dropZ - pz) < 6.2) {
        return {
          label: `Meet ${gig.customerName} · Scran OTP`,
          onTrigger: () => {
            soundEngine.playClick();
            updateState((prev) =>
              prev.activeScranGig ? { ...prev, activeScranGig: { ...prev.activeScranGig, otpRevealed: true } } : prev
            );
            setActivePhoneApp('scran');
            setPhoneOpen(true);
            pushToast(`💬 ${gig.customerName}: "Cheers mate! My Scran OTP is ${gig.otpCode}"`, 'green', '🛵');
          },
        };
      }
    }

    // === OUTDOORS: VICTORIA PARK SEASONAL LANDMARK & BONFIRE NIGHT INTERACTIONS ===
    if (isBonfireNight(state) && Math.hypot(px - -9.6, pz - 9.0) < 7.2) {
      return {
        label: 'Watch Bonfire & Fireworks',
        onTrigger: () => {
          soundEngine.playGlintChime();
          updateState((prev) => ({
            ...prev,
            happiness: Math.min(100, prev.happiness + 18),
            stress: Math.max(0, prev.stress - 18),
          }));
          pushToast('Watched the crackling 5 November bonfire & Kindlewick fireworks with neighbours! (+18 Happiness)', 'green', '🎆');
        },
      };
    }
    if (!state.seatedAt&&state.vehicleMode==='foot'&&Math.hypot(px+19.2,pz-18.8)<5.8) {
      return {label:'Sit & feed the ducks',onTrigger:()=>{soundEngine.playClick();updateState(feedDucks)}};
    }
    if ((state.season === 'Winter' || state.weather === 'Snowy') && Math.hypot(px - -10.2, pz - 19.8) < 4.8) {
      return {
        label: 'Admire Victoria Park Snowman',
        onTrigger: () => {
          soundEngine.playClick();
          updateState((prev) => ({
            ...prev,
            happiness: Math.min(100, prev.happiness + 12),
            stress: Math.max(0, prev.stress - 10),
          }));
          pushToast('Straightened the snowman’s red scarf & beanie (+12 Happiness, -10 Stress)!', 'green', '⛄');
        },
      };
    }
    // === OUTDOORS: 4 VICTORIA PARK INTERACTIVE MARKET STALLS ===
    const nearParkStall = PARK_MARKET_STALLS.find((st) => Math.hypot(px - st.x, pz - (st.z + 1.2)) < 2.9);
    if (nearParkStall) {
      return {
        label: `🎪 ${nearParkStall.shortLabel}`,
        onTrigger: () => setActiveParkStall(nearParkStall.id),
      };
    }

    // === OUTDOORS: TULLY'S USED CAR LOT INSPECTION ===
    if (Math.hypot(px-carLot.x, pz-carLot.z) < 9.5) {
      const slotCoords=carLot.slots;
      const unsold = (state.usedCarLot || []).filter((c) => !c.sold);
      let bestCar: UsedCarListing | null = null;
      let bestDist = 4.6;
      for (const c of unsold) {
        const sc = slotCoords[c.slotIndex % slotCoords.length];
        const d = Math.hypot(px - (carLot.x + sc[0]), pz - (carLot.z + sc[1]));
        if (d < bestDist) {
          bestDist = d;
          bestCar = c;
        }
      }
      if (bestCar) {
        const targetCar = bestCar;
        return {
          label: `🔍 Inspect ${targetCar.name}`,
          onTrigger: () => setInspectUsedCar(targetCar),
        };
      }
    }

    // === OUTDOORS: ANIMATED STATION PLATFORM TICKET GATES (INSIDE OPEN ARCHWAY AT x=41..45, z=-41.5) ===
    if (px >= 40.0 && px <= 46.0 && pz >= -44.2 && pz <= -38.8) {
      return {
        label: state.stationGateOpen ? '🎫 Close Ticket Gate' : '🎫 Tap & Open Ticket Gate',
        onTrigger: () => {
          soundEngine.playStationPA();
          updateState((prev) => ({ ...prev, stationGateOpen: !prev.stationGateOpen }));
          pushToast(
            state.stationGateOpen ? 'Platform ticket barriers closed.' : '🎫 Ticket barrier opened — proceed onto Platforms 1–3!',
            'green',
            '🎫'
          );
        },
      };
    }

    // === OUTDOORS: STATION GLASS OVERBRIDGE LIFT (PLATFORMS 1, 2 & 3) ===
    const nearLift = engineRef.current?.getStationLiftNear(px, pz);
    if (nearLift) {
      return {
        label: `Take the lift (Platform ${nearLift.platform})`,
        onTrigger: () => setActiveModal({ type: 'station_lift', currentPlatform: nearLift.platform }),
      };
    }

    // === OUTDOORS: PHYSICAL BOARDING OF DOCKED PLATFORM TRAINS ===
    const nearTrain = engineRef.current?.getBoardableTrainNear(px, pz);
    if (nearTrain) {
      return {
        label: `Board Platform ${nearTrain.platform} · ${nearTrain.name.split(' ')[0]}`,
        onTrigger: () =>
          setActiveModal({
            type: 'board_train',
            modelId: nearTrain.modelId,
            platform: nearTrain.platform,
          }),
      };
    }

    // === OUTDOORS: NEARBY TOWN BUILDINGS (ALL INTERACTIVE!) ===
    let closestB = null as (typeof TOWN_BUILDINGS)[number] | null;
    let bestD = 5.4;
    for (const b of TOWN_BUILDINGS) {
      const d = Math.hypot(b.doorX - px, b.doorZ - pz);
      if (d < bestD) {
        bestD = d;
        closestB = b;
      }
    }

    if(state.almanac && !state.almanac.verdict && state.vehicleMode==='foot'&&!state.seatedAt){
      const openStory=()=>{clearInput();setJournal(true)};
      if(state.day>=17&&state.almanac.choice==='pending'&&Math.hypot(px+32.65,pz-16.25)<1.1)
        return {label:'Talk · Mr Vance',onTrigger:openStory};
      if(state.day>=8&&!state.almanac.dog&&Math.hypot(px+15.8,pz-20.5)<1.4)
        return {label:'Meet Pepper',onTrigger:openStory};
      if(state.day>=36&&state.day<=42&&state.almanac.paid>=3200&&closestB?.id==='kettleby_town_hall')
        return {label:'Lantern hearing',onTrigger:openStory};
      if(Math.hypot(px-55,pz+30)<1.3)
        return {label:'Buyout notice',onTrigger:openStory};
    }

    // === OUTDOORS: NAMED WALKING STREET CITIZENS ===
    const nearStreetNpc = engineRef.current?.getNearestStreetNpc(px, pz);
    if (nearStreetNpc && (!closestB || nearStreetNpc.dist < bestD)) {
      return {
        label: `Talk · ${nearStreetNpc.profile.name}`,
        onTrigger: () => setActiveModal({ type: 'street_npc', npcId: nearStreetNpc.profile.id }),
      };
    }

    if (closestB) {
      // Player's current home (resolves both starter and Hopkins properties!)
      if (closestB.id === resolvedHomeId) {
        if (!state.hasKeys) {
          return {
            label: `${closestB.address} · locked`,
            disabled: true,
            onTrigger: () => pushToast('Collect your keys from Hopkins Lettings on the High Street!', 'charcoal', '🔑'),
          };
        }
        return {
          label: closestB.address,
          onTrigger: () => enterInterior('home', closestB!.id, 2.8),
        };
      }

      // Player's own business premises
      if (
        state.business &&
        ((state.business.premises === 'high_street' && closestB.id === 'shop_high_street') ||
          (state.business.premises === 'station' && closestB.id === 'shop_station_road'))
      ) {
        return {
          label: state.business.shopfront.name,
          onTrigger: () => enterInterior('shop', closestB!.id, 2.8),
        };
      }

      // Neighbours
      if (closestB.category === 'neighbour' && closestB.neighbourId) {
        return {
          label: `Knock · ${closestB.name}`,
          onTrigger: () => setActiveModal({ type: 'neighbour', neighbourId: closestB!.neighbourId! }),
        };
      }

      // Bus stops -> Full Kindlewick Bus & X7 Ticket Office
      if (closestB.category === 'bus_stop') {
        return {
          label: 'Kindlewick Bus Stop · Tickets',
          onTrigger: () => setActiveModal({ type: 'public_transport', initialMode: 'bus', fromStopId: closestB!.id }),
        };
      }

      // Kindlewick River Bridge Scenic Overlook
      if (closestB.id === 'river_bridge_overlook') {
        return {
          label: 'Kindlewick River Bridge View',
          onTrigger: () => {
            soundEngine.playClick();
            updateState((prev) => ({
              ...prev,
              happiness: Math.min(100, prev.happiness + 10),
              stress: Math.max(0, prev.stress - 14),
            }));
            pushToast('Paused on the stone arch bridge watching Kindlewick River & northern hills (+10 Happiness, -14 Stress).', 'green', '🏞️');
          },
        };
      }

      // Victoria Park
      if (closestB.id === 'victoria_park') {
        return {
          label: 'Victoria Park',
          onTrigger: () => setActiveModal({ type: 'victoria_park' }),
        };
      }

      // Public Multi-Storey Car Garage (24/7)
      if (closestB.id === 'public_garage') {
        return {
          label: 'Kindlewick Public Garage',
          onTrigger: () => setActiveModal({ type: 'public_garage' }),
        };
      }

      // Kindlewick Dog Park
      if (closestB.id === 'kettle_dog_park') {
        return {
          label: 'Kindlewick Dog Park',
          onTrigger: () => {
            soundEngine.playClick();
            updateState((prev) => ({
              ...prev,
              happiness: Math.min(100, prev.happiness + 10),
              fitness: Math.min(100, prev.fitness + 6),
              stress: Math.max(0, prev.stress - 12),
            }));
            pushToast('Played fetch with friendly local pups in Kindlewick Dog Park! (+10 Happiness, +6 Fitness)', 'green', '🐾');
          },
        };
      }

      // Saturday Market Pitch
      if (closestB.id === 'market_pitch') {
        return {
          label: state.business ? `${state.business.shopfront.name} · Market Stall` : 'Market Pitch · Lease Info',
          onTrigger: () => {
            if (state.business) {
              setActiveModal({ type: 'business_till' });
            } else {
              setPhoneOpen(true);
              setActivePhoneApp('hopkins');
              pushToast('Open a Market Pitch business through Hopkins Lettings!', 'charcoal', '🎪');
            }
          },
        };
      }

      // St Mary's Church
      if (closestB.id === 'st_marys') {
        return {
          label: "St Mary's Church",
          onTrigger: () => {
            updateState((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 10) }));
            pushToast("The bells of St Mary's chime peacefully across Church Lane (+10 energy).", 'green', '🔔');
          },
        };
      }

      // TO LET / FOR SALE boards (once owned or rented, open Hopkins Landlord/Manage instead!)
      if (closestB.category === 'to_let' || closestB.category === 'for_sale') {
        const isOwnedProp = state.ownedProperties.some(
          (p) => p.propertyId === closestB!.id || resolveHomeBuildingId(p.propertyId) === closestB!.id
        );
        if (isOwnedProp) {
          return {
            label: `${closestB.name} · Manage`,
            onTrigger: () => {
              setPhoneOpen(true);
              setActivePhoneApp('hopkins');
            },
          };
        }
        return {
          label: `${closestB.category === 'for_sale' ? 'For Sale' : 'To Let'} · Inspect`,
          onTrigger: () => setActiveModal({ type: 'property_board', buildingId: closestB!.id }),
        };
      }

      // Shops & Workplaces with operating hours check
      const open = isBuildingOpen(closestB, state.hour + state.minute / 60, state.sandbox.open247);
      if (!open) {
        return {
          label: `${closestB.name} · closed`,
          disabled: true,
          onTrigger: () => {},
        };
      }

      if (closestB.id === 'hopkins_lettings') return { label: 'Hopkins Lettings', onTrigger: () => setActiveModal({ type: 'hopkins' }) };
      if (closestB.id === 'grand_casino') {
        return {
          label: '🎰 Grand Kindlewick Casino',
          onTrigger: () => enterInterior('casino', 'grand_casino', 5.4),
        };
      }
      if (closestB.id === 'petrol_station') {
        return {
          label: '⛽ Kindlewick Petrol Forecourt',
          onTrigger: () => {
            const targetVeh = state.ownedVehicles.find((v) => v.delivered);
            if (!targetVeh) {
              pushToast("Drive or own a vehicle from Tully's Motors to refuel here!", 'charcoal', '⛽');
              return;
            }
            setPetrolVehicle(targetVeh);
          },
        };
      }
      if (closestB.id === 'used_car_lot') {
        const firstUnsold = (state.usedCarLot || []).find((c) => !c.sold);
        return {
          label: firstUnsold ? "🚗 Tully's Used Car Yard" : 'Used Lot (Restocking Tomorrow)',
          disabled: !firstUnsold,
          onTrigger: () => {
            if (firstUnsold) setInspectUsedCar(firstUnsold);
          },
        };
      }
      if (closestB.id === 'kettleby_station') {
        return {
          label: 'Kindlewick Station · Rail',
          onTrigger: () => setActiveModal({ type: 'public_transport', initialMode: 'train', fromStopId: 'kettleby_station' }),
        };
      }
      if (closestB.id === 'cafe_rosa') return { label: 'Café Rosa', onTrigger: () => enterInterior('cafe_rosa', 'cafe_rosa', 2.8) };
      if (closestB.id === 'red_lion') return { label: 'The Red Lion', onTrigger: () => enterInterior('red_lion', 'red_lion', 2.8) };
      if (closestB.id === 'kettleby_tandoori') return { label: 'Kindlewick Tandoori', onTrigger: () => enterInterior('tandoori', 'kettleby_tandoori', 2.8) };
      if (closestB.id === 'tullys_motors') return { label: "Tully's Motors", onTrigger: () => enterInterior('tullys', 'tullys_motors', 3.6) };
      if (closestB.id === 'pennyfields') return { label: 'Pennyfields', onTrigger: () => enterInterior('pennyfields', 'pennyfields', 3.6) };
      if (closestB.id === 'hutch_hay') return { label: 'Hutch & Hay', onTrigger: () => enterInterior('hutch_hay', 'hutch_hay', 2.8) };
      if(closestB.id.startsWith('quay_')){
        const scene=closestB.id==='quay_roasters'?'cafe_rosa':closestB.id==='quay_market'?'pennyfields':closestB.id==='quay_kitchen'?'tandoori':'red_lion';
        const shop=closestB;
        return {label:shop.name,onTrigger:()=>enterInterior(scene,shop.id,3.65)};
      }
      if (closestB.id === 'swift_parcels') return { label: 'Swift Parcels Depot', onTrigger: () => setActiveModal({ type: 'swift_parcels' }) };
      if (closestB.id === 'bus_garage') return { label: 'Kindlewick Bus Garage', onTrigger: () => setActiveModal({ type: 'bus_garage' }) };
      if (closestB.id === 'grand_mall') return { label: 'Kindlewick Grand Mall', onTrigger: () => setActiveModal({ type: 'grand_mall' }) };
      if (closestB.id === 'odeon_cinema') return { label: 'Kindlewick Grand Cinema', onTrigger: () => setActiveModal({ type: 'odeon_cinema' }) };
      if (closestB.id === 'savile_boutique') return { label: 'Savile & Thread Boutique', onTrigger: () => setActiveModal({ type: 'clothes_boutique' }) };
      if (
        closestB.id === 'kettleby_gym' ||
        closestB.id === 'kettleby_library' ||
        closestB.id === 'kettleby_clinic' ||
        closestB.id === 'kettleby_town_hall' ||
        closestB.id === 'riverside_bistro' ||
        closestB.id === 'canal_bistro' ||
        closestB.id === 'meadow_bakery' ||
        closestB.id === 'south_sports_club' ||
        closestB.id === 'west_vinyl_books' ||
        closestB.id === 'east_tech_hub'
      ) {
        const venueId = closestB.id;
        return {
          label: closestB.name,
          onTrigger: () => setActiveModal({ type: 'city_venue', venueId }),
        };
      }

      return {
        label: closestB.name,
        onTrigger: () => setActiveModal({ type: 'shop_counter', buildingId: closestB!.id }),
      };
    }

    // === CYCLING BELL OR HOP ON BIKE ===
    if (state.vehicleMode === 'bike') {
      return {
        label: isMovingRef.current ? '🔔 Ring bell' : '🚲 Get off bike',
        onTrigger: () => {
          if (isMovingRef.current) {
            soundEngine.playBikeBell();
          } else {
            updateState((prev) => ({ ...prev, vehicleMode: 'foot', bikePos: { x: px, z: pz } }));
          }
        },
      };
    }
    if (state.hasBike && Math.hypot(state.bikePos.x - px, state.bikePos.z - pz) < 3.6) {
      return {
        label: '🚲 Hop on bike',
        onTrigger: () => {
          soundEngine.playBikeBell();
          updateState((prev) => ({ ...prev, vehicleMode: 'bike', seatedAt: null }));
        },
      };
    }

    return null;
  }, [driveSpeedMph,adjustMoney, boardActiveCab, enterInterior, finishActiveShift, pushToast, startScenicTrainJourney, state, stepOutside, updateState]);

  // Compute optional secondary action pill (e.g., Put Christmas Lights Up, Build a Snowman, Scenic Train to Saundersby, Sit Down, Stairs)
  const secondaryAction: ContextAction | null = useMemo(() => {
    if (state.phase !== 'playing' || state.scene === 'train_cab' || state.scene === 'scenic_train' || decoratingMode) return null;
    const px = state.playerPos.x;
    const pz = state.playerPos.z;

    if(state.activeShift&&state.scene==='outdoors'&&state.vehicleMode!=='foot'&&driveSpeedMph===0&&!atStop(state)){
      return {label:'End route without pay',onTrigger:()=>{
        if(performance.now()>cancelRouteUntil.current){
          cancelRouteUntil.current=performance.now()+3500;
          pushToast('Tap End route again to give up this job and its pay.','charcoal');
          return;
        }
        cancelRouteUntil.current=0;
        driveRef.current.speed=0;
        updateState(p=>({...p,activeShift:null,vehicleMode:'foot',activeVehicleId:null,gpsTargetId:null}));
      }}
    }
    if(state.vehicleMode==='foot'&&!state.seatedAt&&state.scene!=='saundersby'){
      const seat=getNearestSeat(px,pz,state.scene,state);
      if(seat)return {label:'Sit on '+seat.label,onTrigger:()=>{
        soundEngine.playClick();
        updateState(p=>({...p,seatedAt:seat,playerPos:{x:seat.x,z:seat.z,heading:seat.heading}}));
      }};
    }
    if (state.scene === 'home') {
      const propId = state.viewingPropertyId || state.currentHomeId;
      const layout = buildInteriorLayout('home', propId, state.currentFloor ?? 0);
      if (layout.storeys === 2 && layout.stairsRect) {
        const sr = layout.stairsRect;
        if (px >= sr.minX - 1.3 && px <= sr.maxX + 1.3 && pz >= sr.minZ - 1.3 && pz <= sr.maxZ + 1.3) {
          return {
            label: state.currentFloor === 0 ? '🪜 Go upstairs' : '🪜 Go downstairs',
            onTrigger: handleToggleFloor,
          };
        }
      }
      // Secondary Washroom Action (offer Shower when closer to Toilet, and Toilet when closer to Shower!)
      const bathRoom = layout.rooms.find(
        (r) => r.id.includes('bath') || r.id === 'wc' || r.floorType === 'tile_bath' || r.label.toLowerCase().includes('shower')
      );
      if (
        bathRoom &&
        px >= bathRoom.minX - 0.55 &&
        px <= bathRoom.maxX + 0.55 &&
        pz >= bathRoom.minZ - 0.55 &&
        pz <= bathRoom.maxZ + 0.55
      ) {
        const isUpstairs = layout.floor === 1;
        const showerX = isUpstairs ? bathRoom.maxX - 1.15 : bathRoom.minX + 0.76;
        const showerZ = isUpstairs ? bathRoom.maxZ - 0.85 : bathRoom.minZ + 0.76;
        const toiletX = isUpstairs ? bathRoom.minX + 0.68 : bathRoom.maxX - 0.68;
        const toiletZ = bathRoom.minZ + 0.72;
        const distShower = Math.hypot(px - showerX, pz - showerZ);
        const distToilet = Math.hypot(px - toiletX, pz - toiletZ);
        if (distToilet < distShower) {
          return {
            label: '🚿 Take a Hot Shower',
            onTrigger: () => {
              soundEngine.playClick();
              livePlayerRef.current.x = showerX;
              livePlayerRef.current.z = showerZ;
              livePlayerRef.current.heading = 0;
              updateState((prev) => ({
                ...prev,
                seatedAt: null,
                showerActive: true,
                playerPos: { x: showerX, z: showerZ, heading: 0 },
              }));
              setShowerActive(true);
            },
          };
        }
        return {
          label: '🚽 Use Toilet (Poop)',
          onTrigger: () => {
            soundEngine.playClick();
            const seatX = toiletX;
            const seatZ = toiletZ + 0.04;
            livePlayerRef.current.x = seatX;
            livePlayerRef.current.z = seatZ;
            livePlayerRef.current.heading = 0;
            const toiletSeat = {
              id: 'home_toilet',
              label: 'Commode',
              x: seatX,
              y: 0.44,
              z: seatZ,
              heading: 0,
              scene: 'home' as const,
            };
            updateState((prev) => ({
              ...prev,
              seatedAt: toiletSeat,
              playerPos: { x: seatX, z: seatZ, heading: 0 },
            }));
            pushToast('🚽 Sitting on the commode... relaxing!', 'charcoal', '🚽');
            window.setTimeout(() => {
              soundEngine.playClick();
              const standZ = toiletZ + 0.82;
              livePlayerRef.current.x = toiletX;
              livePlayerRef.current.z = standZ;
              livePlayerRef.current.heading = 0;
              updateState((prev) => {
                if (prev.scene !== 'home' || prev.seatedAt?.id !== 'home_toilet') return prev;
                return {
                  ...prev,
                  seatedAt: null,
                  hygiene: Math.min(100, Math.round(prev.hygiene + 22)),
                  happiness: Math.min(100, Math.round(prev.happiness + 10)),
                  stress: Math.max(0, Math.round(prev.stress - 12)),
                  playerPos: { x: toiletX, z: standZ, heading: 0 },
                };
              });
              pushToast('🚽 Flushed & washed hands! (+22 Hygiene, +10 Happiness)', 'green', '🧼');
            }, 3200);
          },
        };
      }

      return null;
    }

    if (state.scene === 'shop' && state.business) {
      if (state.business.trade === 'pizzeria') {
        return {
          label: '🍕 Cut & Serve Pizza',
          onTrigger: () => {
            const names = ['Stan', 'Maureen', 'Priya', 'Bev', 'Gary', 'Claire'];
            const pending = state.business?.pendingOrders[0];
            setPizzaCutOrder({
              customerName: pending?.customerName || names[Math.floor(Math.random() * names.length)],
              toppings: ['Pepperoni', 'Basil', 'Mozzarella'],
              price: pending?.price || 11.5,
              isRegular: pending?.isRegular ?? true,
            });
          },
        };
      }
      return {
        label: '🛋️ Arrange the shop',
        onTrigger: () => setDecoratingMode(true),
      };
    }

    if (state.scene === 'outdoors' && state.vehicleMode === 'bike') {
      return {
        label: '🚲 Park & Get off bike',
        onTrigger: () => {
          soundEngine.playClick();
          updateState((prev) => ({ ...prev, vehicleMode: 'foot', bikePos: { x: px, z: pz } }));
        },
      };
    }

    if (state.scene === 'outdoors' && state.vehicleMode === 'foot') {
      // 1. Scenic Coastway Train to Saundersby (accessible from Kindlewick Station & Platforms 1–3!)
      if (px >= 20 && px <= 56 && pz >= -65 && pz <= -36) {
        return {
          label: '🚆 Scenic Train → Saundersby (£4.80)',
          onTrigger: () => {
            if (!state.sandbox.freeShopping && !adjustMoney(-4.8, 'Coastway Rail Ticket · Kindlewick to Saundersby')) return;
            startScenicTrainJourney('saundersby');
          },
        };
      }

      // 2. Outside home front window -> Put the Christmas lights up / Manage lights
      const resolvedHomeId = resolveHomeBuildingId(state.currentHomeId);
      const homeB = TOWN_BUILDINGS.find((b) => b.id === resolvedHomeId) || TOWN_BUILDINGS[0];
      const hasOutdoorXmas =
        isChristmasSeason(state) ||
        Object.keys(state.christmasLights?.ownedOutdoorItems || {}).length > 0 ||
        (state.christmasLights?.mounted?.length || 0) > 0;
      if (hasOutdoorXmas && Math.hypot(homeB.doorX - px, homeB.doorZ - pz) < 6.5) {
        return {
          label: (state.christmasLights?.mounted?.length || 0) > 0 ? '✨ Christmas lights outside' : '✨ Put the Christmas lights up',
          onTrigger: () => setXmasLightsEditorOpen(true),
        };
      }

      // 3. Victoria Park (North Park & Expanded South Gardens) Winter Snowman Builder
      const inNorthPark = px >= -23.5 && px <= -4.5 && pz >= 6 && pz <= 22.5;
      const inSouthPark = px >= -23.5 && px <= -4.5 && pz >= 32.5 && pz <= 50.5;
      if ((state.season === 'Winter' || state.weather === 'Snowy') && (inNorthPark || inSouthPark)) {
        return {
          label: '⛄ Build a snowman',
          onTrigger: () => {
            const count = state.snowmenBuilt?.length || 0;
            if (count >= 12) {
              pushToast('Victoria Park is already packed with 12 cheerful snowmen!', 'charcoal', '⛄');
              return;
            }
            const scarfColors = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#9333ea'];
            soundEngine.playGlintChime();
            updateState((prev) => ({
              ...prev,
              energy: Math.max(8, prev.energy - 5),
              happiness: Math.min(100, prev.happiness + 14),
              stress: Math.max(0, prev.stress - 12),
              snowmenBuilt: [
                ...(prev.snowmenBuilt || []),
                {
                  id: `snow_${Date.now()}`,
                  x: Math.max(-22, Math.min(-6, px + 0.9)),
                  z: inSouthPark
                    ? Math.max(33.5, Math.min(49.5, pz + 0.7))
                    : Math.max(7.5, Math.min(22.0, pz + 0.7)),
                  scarfColor: scarfColors[count % scarfColors.length],
                  dayBuilt: prev.day,
                },
              ],
            }));
            pushToast('Rolled a fresh snowman with a bright scarf right here in Victoria Park! (+14 Happiness)', 'green', '⛄');
          },
        };
      }

      // 4. Quick Ride Owned Town Bicycle anywhere outdoors!
      if (state.hasBike && !state.seatedAt) {
        return {
          label: '🚲 Ride Town Bicycle',
          onTrigger: () => {
            soundEngine.playBikeBell();
            updateState((prev) => ({
              ...prev,
              vehicleMode: 'bike',
              bikePos: { x: px, z: pz },
              seatedAt: null,
            }));
          },
        };
      }
    }

    return null;
  }, [driveSpeedMph,adjustMoney, decoratingMode, handleToggleFloor, pushToast, startScenicTrainJourney, state, updateState]);

  // Keyboard controls follow the active overlay, including the map search box.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing' || e.metaKey || e.ctrlKey || e.altKey) return;
      if(journal){
        if(e.code==='Escape'||(e.code==='KeyJ'&&!(e.target instanceof HTMLInputElement)))setJournal(false);
        return;
      }
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        clearInput();
        if (paused) setPaused(false);
        else if (phoneOpen) setPhoneOpen(false);
        else if (activeModal) setActiveModal(null);
        else if (mirrorWardrobeMode) setMirrorWardrobeMode(null);
        else if (decoratingMode) setDecoratingMode(false);
        else if (!casinoOpen && !petrolVehicle && !inspectUsedCar && !activeParkStall && !showerActive &&
          !xmasLightsEditorOpen && !shopTillOpen && !pizzaCutOrder) setPaused(true);
        return;
      }
      if (paused || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement || e.repeat || activeModal || mirrorWardrobeMode ||
        casinoOpen || petrolVehicle || inspectUsedCar || activeParkStall || showerActive ||
        xmasLightsEditorOpen || shopTillOpen || pizzaCutOrder) return;
      if(e.code==='KeyJ'&&stateRef.current.almanac&&!phoneOpen&&!stateRef.current.sleeping&&!decoratingMode){
        clearInput();setJournal(true);return
      }
      if (e.code === 'Tab' || e.code === 'KeyP') {
        e.preventDefault();
        clearInput();
        if (!phoneOpen) setActivePhoneApp(null);
        setPhoneOpen(o => !o);
        soundEngine.playClick();
        return;
      }
      if (e.code === 'KeyM' && stateRef.current.scene === 'outdoors') {
        if (phoneOpen && activePhoneApp === 'map') setPhoneOpen(false);
        else if (!phoneOpen) openMap();
        return;
      }
      if (phoneOpen) return;
      if (e.code === 'KeyV') {
        toggleView();
        return;
      }
      keysRef.current[e.code] = true;
      if (e.code === 'KeyQ') {
        engineRef.current?.rotateCamera(-1);
        soundEngine.playClick();
      } else if (e.code === 'KeyR') {
        engineRef.current?.rotateCamera(1);
        soundEngine.playClick();
      } else if (e.code === 'KeyE') {
        if (contextAction && !contextAction.disabled && !phoneOpen && !activeModal) {
          contextAction.onTrigger();
        } else {
          engineRef.current?.rotateCamera(1);
          soundEngine.playClick();
        }
      } else if (e.code === 'Space' && !phoneOpen && !activeModal) {
        if (contextAction && !contextAction.disabled) {
          e.preventDefault();
          contextAction.onTrigger();
        }
      } else if (e.code === 'KeyB' && (stateRef.current.scene === 'home' || stateRef.current.scene === 'shop')) {
        setDecoratingMode((d) => !d);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (paused || phoneOpen || activeModal || stateRef.current.phase !== 'playing') return;
      engineRef.current?.adjustZoom(e.deltaY < 0 ? 0.14 : -0.14);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [activeModal, contextAction, phoneOpen, activePhoneApp, stateRef, paused,journal, openMap, toggleView, clearInput,
    mirrorWardrobeMode, casinoOpen, petrolVehicle, inspectUsedCar, activeParkStall, showerActive, xmasLightsEditorOpen,
    shopTillOpen, pizzaCutOrder, decoratingMode]);

  const lastPayment=useRef(state.almanac?.paid);
  useEffect(()=>{
    const paid=state.almanac?.paid;
    if(paid && paid!==lastPayment.current && !state.almanac?.verdict && !saveNow())
      pushToast('Could not save the payment. Check browser storage.','red');
    lastPayment.current=paid;
  },[state.almanac?.paid,state.almanac?.verdict,saveNow,pushToast]);
  const lastEntry=useRef<string>('');
  const entry=state.almanac?.entries[0]
  useEffect(()=>{
    if(!entry||state.phase!=='playing')return;
    const key=entry.day+entry.text;
    if(lastEntry.current&&key!==lastEntry.current){
      pushToast(entry.who+' · '+entry.text,'charcoal','📖');
      if(!saveNow())pushToast('Could not save the Almanac. Check browser storage.','red')
      if(state.almanac?.grace===52&&entry.day===43&&entry.who==='Arthur, Tully & Maureen')setJournal(true);
      if(state.almanac?.verdict&&entry.who==='Town Hall'){
        if(state.settings.sfxEnabled)soundEngine.playLanterns()
        setJournal(true)
      }
    }
    lastEntry.current=key
  },[entry,state.phase,pushToast,saveNow])
  // Camera app real WebGL screenshot
  const handleCapturePhoto = useCallback(() => {
    setPhoneOpen(false);
    window.setTimeout(() => {
      const dataUrl = engineRef.current?.captureScreenshot();
      if (dataUrl) {
        soundEngine.playClick();
        const shot=subject(stateRef.current)
        updateState((prev) => ({
          ...photograph(prev),
          photos:[{id:'ph_'+Date.now(),dataUrl,caption:shot?subjects[shot]:prev.scene==='outdoors'?'Kindlewick Streets':prev.scene,day:prev.day},...prev.photos].slice(0,24)
        }));
        pushToast('Photo saved to your Camera app!', 'green', '📸');
      }
      setPhoneOpen(true);
      setActivePhoneApp('camera');
    }, 90);
  }, [pushToast, updateState]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1a1f24]">
      {/* Isolated Full-Viewport Three.js WebGL Canvas Container */}
      <div ref={canvasHostRef} className="w-full h-full" />

      {/* Subtle warm miniature tilt-shift frame (no backdrop-blur over WebGL!) */}
      {state.phase === 'playing' && <div className="diorama-vignette" />}

      {/* Phase 1, 2, 4: Loading / Title / Cutscene / How-To-Play */}
      <LoadingAndTitle
        campaign={!!state.almanac}
        phase={state.phase}
        hasExistingSave={hasExistingSave}
        savedMode={state.gameMode}
        muted={!state.settings.sfxEnabled}
        onToggleMute={() =>
          updateState((p) => ({ ...p, settings: { ...p.settings, sfxEnabled: !p.settings.sfxEnabled } }))
        }
        onFinishLoading={() => updateState((p) => ({ ...p, phase: 'title' }))}
        onStartNew={(mode) => {
          setPendingGameMode(mode);
          updateState((p) => ({ ...p, phase: 'creator' }));
        }}
        onContinue={(mode) =>
          updateState((p) => ({
            ...p,
            phase: 'playing',
            gameMode: p.almanac?p.gameMode:mode,
            settings: { ...p.settings, sandboxEnabled: p.almanac?!!p.almanac.verdict:mode === 'sandbox' },
            sandbox: { ...p.sandbox, stealthMode: false },
          }))
        }
        onFinishCutscene={() => updateState((p) => ({ ...p, phase: 'howtoplay' }))}
        onFinishHowToPlay={() => {
          updateState((p) => ({ ...p, phase: 'playing' }));
          saveNow({ ...stateRef.current, phase: 'playing' });
        }}
      />

      {/* Phase 3: 3D Character Creator */}
      {state.phase === 'creator' && (
        <CharacterCreator
          initialConfig={state.character}
          mode="new_life"
          onBack={() => updateState((p) => ({ ...p, phase: 'title' }))}
          onConfirm={(cfg) => startNewLife(cfg, pendingGameMode)}
        />
      )}

      {/* In-Game Mirror / Wardrobe 3D Editor */}
      {mirrorWardrobeMode && (
        <CharacterCreator
          initialConfig={state.character}
          mode={mirrorWardrobeMode}
          onBack={() => setMirrorWardrobeMode(null)}
          onConfirm={(cfg) => {
            updateState((p) => ({ ...p, character: cfg }));
            if (saveNow({...stateRef.current, character:cfg})) pushToast('Look saved!', 'green', '✨');
            else pushToast('Look applied. Browser storage is full or unavailable.', 'red');
            setMirrorWardrobeMode(null);
          }}
        />
      )}

      {/* Phase 5: Gameplay HUD, Smartphone OS, Modals & Sandbox */}
      {state.phase === 'playing' && (
        <>
          {state.almanac&&!paused&&!phoneOpen&&!activeModal&&!decoratingMode&&!mirrorWardrobeMode&&!state.sleeping&&!state.activeLifeEvent&&!state.activeAccident&&state.scene!=='scenic_train'&&state.scene!=='train_cab'&&
           <JournalButton state={state} open={()=>{clearInput();setJournal(true)}}/>}
          {state.almanac&&journal&&<Almanac state={state} update={updateState} close={()=>setJournal(false)} capture={handleCapturePhoto} skip={skipHours}
            drive={()=>{driveRef.current.speed=0;driveRef.current.gear='D';setDriveGear('D');setDriveSpeedMph(0);if(!state.settings.steeringPicked)setActiveModal({type:'steering_picker'})}}/>}
          {pauseMenu && <PauseMenu state={state} updateState={updateState} resume={() => setPaused(false)}
            save={() => saveNow()} toggleView={toggleView}
            studio={() => {setPaused(false); setMirrorWardrobeMode('studio');}}/>}
          <GameHUD
            onPause={() => setPaused(true)}
            onMap={openMap}
            state={state}
            toasts={toasts}
            contextAction={contextAction}
            secondaryAction={secondaryAction}
            onToggleFloor={handleToggleFloor}
            onExitViewing={stepOutside}
            onStandUp={() =>
              updateState((p) => {
                const seat = p.seatedAt;
                if (!seat) return { ...p, seatedAt: null };
                const exit=seat.returnPos??{x:seat.x+Math.sin(seat.heading)*1.1,z:seat.z+Math.cos(seat.heading)*1.1,heading:seat.heading};
                Object.assign(livePlayerRef.current,exit);
                return {...p,seatedAt:null,playerPos:exit};
              })
            }
            onToggleScenicTrainView={() =>
              updateState((p) =>
                p.scenicTrain
                  ? {
                      ...p,
                      scenicTrain: {
                        ...p.scenicTrain,
                        viewMode: p.scenicTrain.viewMode === 'inside' ? 'outside' : 'inside',
                      },
                    }
                  : p
              )
            }
            onSkipScenicTrain={completeScenicTrainArrival}
            decoratingMode={decoratingMode}
            driveSpeedMph={driveSpeedMph}
            driveGear={driveGear}
            onRotateCamera={() => engineRef.current?.rotateCamera(1)}
            onZoom={(d) => engineRef.current?.adjustZoom(d)}
            onOpenPhone={() => {
              setPhoneOpen(true);
              setActivePhoneApp(null);
            }}
            onToggleDecorate={() => setDecoratingMode((d) => !d)}
            onDismissGps={() => updateState((p) => ({ ...p, gpsTargetId: null }))}
            onJoystickMove={(dx, dy) => {
              joyRef.current = { x: dx, y: dy };
            }}
            onDriveInput={(steer, gas, brake) => {
              driveRef.current.steer = steer;
              driveRef.current.gas = gas;
              driveRef.current.brake = brake;
            }}
            onSetGear={(g) => {
              driveRef.current.gear = g;
              setDriveGear(g);
            }}
            onHonk={() => pushToast('Beep beep!', 'charcoal', '📯')}
            onWakeUp={() => {
              updateState((p) => ({ ...p, sleeping: null }));
              saveNow();
            }}
            selectedFurnitureUid={selectedFurnitureUid}
            onSelectFurniture={(uid) => setSelectedFurnitureUid(uid)}
            onMoveSelectedFurniture={(dx, dz) => {
              soundEngine.playClick();
              updateState((prev) => {
                const activeZone = prev.scene === 'shop' ? 'shop' : 'home';
                const zoneItems = prev.furniturePlaced.filter(
                  (f) => f.zone === activeZone && (activeZone === 'shop' || (f.floor ?? 0) === prev.currentFloor)
                );
                if (zoneItems.length === 0) return prev;
                const targetUid =
                  selectedFurnitureUid && zoneItems.some((f) => f.uid === selectedFurnitureUid)
                    ? selectedFurnitureUid
                    : zoneItems[zoneItems.length - 1].uid;
                const layout = buildInteriorLayout(
                  activeZone === 'shop' ? 'business_interior' : 'home',
                  prev.currentHomeId,
                  prev.currentFloor ?? 0,
                  prev.business?.trade
                );
                return {
                  ...prev,
                  furniturePlaced: prev.furniturePlaced.map((f) =>
                    f.uid === targetUid
                      ? {
                          ...f,
                          x: Math.max(layout.walkMinX + 0.2, Math.min(layout.walkMaxX - 0.2, f.x + dx)),
                          z: Math.max(layout.walkMinZ + 0.2, Math.min(layout.walkMaxZ - 0.2, f.z + dz)),
                        }
                      : f
                  ),
                };
              });
            }}
            onSnapSelectedFurniture={() => {
              soundEngine.playClick();
              updateState((prev) => {
                const activeZone = prev.scene === 'shop' ? 'shop' : 'home';
                const zoneItems = prev.furniturePlaced.filter(
                  (f) => f.zone === activeZone && (activeZone === 'shop' || (f.floor ?? 0) === (prev.currentFloor ?? 0))
                );
                if (zoneItems.length === 0) return prev;
                const targetUid =
                  selectedFurnitureUid && zoneItems.some((f) => f.uid === selectedFurnitureUid)
                    ? selectedFurnitureUid
                    : zoneItems[zoneItems.length - 1].uid;
                const layout = buildInteriorLayout(
                  activeZone === 'shop' ? 'business_interior' : 'home',
                  prev.currentHomeId,
                  prev.currentFloor ?? 0,
                  prev.business?.trade
                );
                return {
                  ...prev,
                  furniturePlaced: prev.furniturePlaced.map((f) =>
                    f.uid === targetUid
                      ? {
                          ...f,
                          x: Math.max(layout.walkMinX + 0.2, Math.min(layout.walkMaxX - 0.2, livePlayerRef.current.x)),
                          z: Math.max(layout.walkMinZ + 0.2, Math.min(layout.walkMaxZ - 0.2, livePlayerRef.current.z)),
                        }
                      : f
                  ),
                };
              });
            }}
            onPlaceFurniture={(itemId) => {
              const newUid = `pf_${Date.now()}`;
              setSelectedFurnitureUid(newUid);
              const placedInHome = stateRef.current.scene === 'home';
              updateState((prev) => {
                const activeZone = prev.scene === 'shop' ? 'shop' : 'home';
                const layout = buildInteriorLayout(
                  activeZone === 'shop' ? 'business_interior' : 'home',
                  prev.currentHomeId,
                  prev.currentFloor ?? 0,
                  prev.business?.trade
                );
                const nextKettleNet =
                  itemId === 'kettlenet_router' && activeZone === 'home'
                    ? { ...prev.kettleNet, status: 'connected' as const, routerDelivered: true }
                    : prev.kettleNet;
                return {
                  ...prev,
                  kettleNet: nextKettleNet,
                  furniturePlaced: [
                    ...prev.furniturePlaced,
                    {
                      uid: newUid,
                      itemId,
                      x: Math.max(layout.walkMinX + 0.2, Math.min(layout.walkMaxX - 0.2, livePlayerRef.current.x)),
                      z: Math.max(layout.walkMinZ + 0.2, Math.min(layout.walkMaxZ - 0.2, livePlayerRef.current.z)),
                      rotation: 0,
                      zone: activeZone,
                      floor: activeZone === 'home' ? prev.currentFloor : 0,
                    },
                  ],
                  furnitureStorage: prev.furnitureStorage
                    .map((x) => (x.itemId === itemId ? { ...x, qty: x.qty - 1 } : x))
                    .filter((x) => x.qty > 0),
                };
              });
              if (itemId === 'kettlenet_router' && placedInHome) {
                soundEngine.playGlintChime();
                pushToast('📶 Kettlenet Router plugged in! Home broadband Wi-Fi is now LIVE.', 'green', '📶');
              } else {
                soundEngine.playClick();
              }
            }}
            onRotateLastFurniture={() => {
              updateState((prev) => {
                if (prev.furniturePlaced.length === 0) return prev;
                const targetIdx =
                  selectedFurnitureUid
                    ? prev.furniturePlaced.findIndex((f) => f.uid === selectedFurnitureUid)
                    : -1;
                const idx = targetIdx >= 0 ? targetIdx : prev.furniturePlaced.length - 1;
                const copy = [...prev.furniturePlaced];
                copy[idx] = { ...copy[idx], rotation: (copy[idx].rotation + 1) % 4 };
                return { ...prev, furniturePlaced: copy };
              });
              soundEngine.playClick();
            }}
            onStoreLastFurniture={() => {
              let storedRouter = false;
              updateState((prev) => {
                const activeZone = prev.scene === 'shop' ? 'shop' : 'home';
                const zoneIndices = prev.furniturePlaced
                  .map((f, i) => ({ f, i }))
                  .filter(({ f }) => f.zone === activeZone && (activeZone === 'shop' || (f.floor ?? 0) === prev.currentFloor));
                if (zoneIndices.length === 0) return prev;
                const selMatch = selectedFurnitureUid
                  ? zoneIndices.find(({ f }) => f.uid === selectedFurnitureUid)
                  : undefined;
                const idx = selMatch ? selMatch.i : zoneIndices[zoneIndices.length - 1].i;
                const removed = prev.furniturePlaced[idx];
                const existing = prev.furnitureStorage.find((x) => x.itemId === removed.itemId);
                const nextStorage = existing
                  ? prev.furnitureStorage.map((x) => (x.itemId === removed.itemId ? { ...x, qty: x.qty + 1 } : x))
                  : [...prev.furnitureStorage, { itemId: removed.itemId, qty: 1 }];
                const remaining = prev.furniturePlaced.filter((_, i) => i !== idx);
                const hasRouterLeft = remaining.some((f) => f.itemId === 'kettlenet_router' && f.zone === 'home');
                if (removed.itemId === 'kettlenet_router' && !hasRouterLeft) {
                  storedRouter = true;
                }
                setSelectedFurnitureUid(remaining.length > 0 ? remaining[remaining.length - 1].uid : null);
                return {
                  ...prev,
                  kettleNet:
                    storedRouter && prev.kettleNet.planId
                      ? { ...prev.kettleNet, status: 'awaiting_router_placement' as const }
                      : prev.kettleNet,
                  furniturePlaced: remaining,
                  furnitureStorage: nextStorage,
                };
              });
              if (storedRouter) {
                pushToast('📶 Kettlenet Router packed away — home Wi-Fi offline until you place it again.', 'charcoal', '📶');
              }
              soundEngine.playClick();
            }}
            onTrainControl={handleTrainControl}
            onTopLeftTripleTap={() => {
              if (state.gameMode !== 'normal' && state.sandbox.stealthMode) {
                updateState((p) => ({ ...p, sandbox: { ...p.sandbox, stealthMode: false } }));
                pushToast('Sandbox Studio restored!', 'green', '🛠️');
              }
            }}
            onCancelCab={() => {
              updateState((prev) => ({ ...prev, activeTaxi: null }));
              pushToast('Kettle Cab ride cancelled.', 'charcoal', '🚕');
            }}
            onBoardCab={boardActiveCab}
            onSkipCabRide={() => {
              const cab = stateRef.current.activeTaxi;
              if (!cab) return;
              soundEngine.playCashRegister();
              updateState((prev) => ({
                ...prev,
                scene: 'outdoors',
                playerPos: { x: cab.destX, z: cab.destZ, heading: 0 },
                activeTaxi: {
                  ...cab,
                  inCab: false,
                  phase: 'rating',
                  rideProgress: 1,
                  cabX: cab.destX,
                  cabZ: cab.destZ,
                  rideCompleteToRate: {
                    driverName: cab.driverName,
                    destName: cab.destName,
                    fare: cab.fare,
                    tier: cab.tier,
                  },
                },
              }));
              pushToast(`Arrived at ${cab.destName}! Thanks for riding Kindlewick Cabs.`, 'green', '🚕');
            }}
            onSkipPublicRide={() => {
              const ride = stateRef.current.activePublicRide;
              if (!ride) return;
              soundEngine.playClick();
              updateState((prev) => ({
                ...prev,
                scene: 'outdoors',
                playerPos: { x: ride.destX, z: ride.destZ, heading: 0 },
                activePublicRide: null,
              }));
              pushToast(`${ride.mode === 'train' ? '🚆' : '🚌'} Arrived at ${ride.toName}!`, 'green', ride.mode === 'train' ? '🚆' : '🚌');
            }}
            aheadSignal={aheadSignal}
            onAdvanceScranGig={() => {
              const gig = stateRef.current.activeScranGig;
              if (!gig) return;
              if (gig.phase === 'pickup') {
                if(!nearCourierStop(stateRef.current)){pushToast('Drive to '+gig.restaurantName+' to collect the order.','charcoal');return}
                soundEngine.playClick();
                updateState((prev) =>
                  prev.activeScranGig
                    ? {
                        ...prev,
                        gpsTargetId: prev.activeScranGig.dropBuildingId || null,
                        activeScranGig: { ...prev.activeScranGig, phase: 'deliver' },
                      }
                    : prev
                );
                pushToast(`📦 Picked up order from ${gig.restaurantName}! Deliver to ${gig.customerName} (${gig.customerAddress}).`, 'green', '🛵');
              } else {
                soundEngine.playClick();
                setActivePhoneApp('scran');
                setPhoneOpen(true);
              }
            }}
          />

          {/* Collapsible Sandbox / Dev Tools Menu */}
          <SandboxMenu
            state={state}
            updateState={updateState}
            adjustMoney={adjustMoney}
            pushToast={pushToast}
            teleportToBuilding={teleportToBuilding}
            launchBusiness={launchBusiness}
            spawnVehicleNow={spawnVehicleNow}
            onFinishShiftNow={finishActiveShift}
            onSkipHours={skipHours}
          />

          {/* Full In-Game Smartphone OS */}
          <SmartphoneOS
            isOpen={phoneOpen}
            activeApp={activePhoneApp}
            state={state}
            onClose={() => setPhoneOpen(false)}
            onSelectApp={setActivePhoneApp}
            updateState={updateState}
            adjustMoney={adjustMoney}
            payWithMethod={payWithMethod}
            payCreditCardBill={payCreditCardBill}
            pushToast={pushToast}
            triggerGoal={triggerGoal}
            launchBusiness={launchBusiness}
            onCapturePhoto={handleCapturePhoto}
            onTeleportTo={teleportToBuilding}
            onOpenShopfrontWizard={() => setActiveModal({ type: 'shopfront_wizard' })}
            onStartViewingProperty={handleStartViewingProperty}
          />

          {/* Outdoor House Christmas Lights Facade Editor */}
          <ChristmasLightsEditorModal
            isOpen={xmasLightsEditorOpen}
            state={state}
            onClose={() => setXmasLightsEditorOpen(false)}
            updateState={updateState}
            pushToast={pushToast}
          />

          {/* Kettlenet Broadband Engineer Visit Cutscene (Dev + Van) */}
          <KettlenetEngineerCutscene
            state={state}
            onFinish={() => {
              updateState((prev) => {
                const hasInStorage = prev.furnitureStorage.some((s) => s.itemId === 'kettlenet_router');
                const hasPlaced = prev.furniturePlaced.some((f) => f.itemId === 'kettlenet_router');
                const nextStorage =
                  hasInStorage || hasPlaced
                    ? prev.furnitureStorage
                    : [...prev.furnitureStorage, { itemId: 'kettlenet_router', qty: 1 }];
                return {
                  ...prev,
                  furnitureStorage: nextStorage,
                  kettleNet: {
                    ...prev.kettleNet,
                    engineerVisitActive: false,
                    routerDelivered: true,
                    status: hasPlaced ? 'connected' : 'awaiting_router_placement',
                  },
                };
              });
              pushToast('📦 Dev handed you the Kettlenet Router! Place it inside your home (Decorate) to activate Wi-Fi.', 'green', '📶');
            }}
          />

          {/* Player-Run Shop "The Till" Control Sheet (Bubble Tea & Pizzeria) */}
          <ShopTillModal
            isOpen={shopTillOpen}
            state={state}
            onClose={() => setShopTillOpen(false)}
            updateState={updateState}
            pushToast={pushToast}
            onOpenArrangeShop={() => setDecoratingMode(true)}
            onOpenShopfront={() => setActiveModal({ type: 'shopfront_wizard' })}
            onLaunchPizzaCut={(order) => setPizzaCutOrder(order)}
          />

          {/* Interactive Pizzeria "Cut [Customer]'s Pizza" Minigame */}
          <PizzaCuttingMinigameModal
            order={pizzaCutOrder}
            onCancel={() => setPizzaCutOrder(null)}
            onComplete={(stars, feedback, tip) => {
              const ord = pizzaCutOrder;
              setPizzaCutOrder(null);
              if (!ord) return;
              const earned = Math.round((ord.price + tip) * 100) / 100;
              updateState((prev) => {
                if (!prev.business) return prev;
                const newRep = Math.min(5, Math.max(1, Math.round((prev.business.reputation * 0.85 + stars * 0.15) * 10) / 10));
                return {
                  ...prev,
                  business: {
                    ...prev.business,
                    account: Math.round((prev.business.account + earned) * 100) / 100,
                    weeklyTakings: Math.round((prev.business.weeklyTakings + earned) * 100) / 100,
                    customersServedToday: prev.business.customersServedToday + 1,
                    regulars: prev.business.regulars + (stars >= 4 ? 1 : 0),
                    reputation: newRep,
                    hygiene: Math.max(35, prev.business.hygiene - 4),
                    reviews: [
                      { id: `rev_${Date.now()}`, author: ord.customerName, stars, text: feedback, day: prev.day },
                      ...prev.business.reviews,
                    ].slice(0, 20),
                  },
                };
              });
              pushToast(`🍕 ${ord.customerName} gave your pizza ${stars}★! "${feedback}" (+£${earned.toFixed(2)})`, 'green', '🍕');
            }}
          />

          {/* In-World Building, NPC, Business, Transit, Accident & Life Event Modals */}
          <InteractionModal
            modal={
              activeModal ||
              (state.activeAccident ? { type: 'car_accident' } : state.activeLifeEvent ? { type: 'life_event' } : null)
            }
            state={state}
            onClose={() => setActiveModal(null)}
            updateState={updateState}
            adjustMoney={adjustMoney}
            payWithMethod={payWithMethod}
            pushToast={pushToast}
            triggerGoal={triggerGoal}
            spawnVehicleNow={spawnVehicleNow}
            onOpenPhoneApp={(appId) => {
              setActiveModal(null);
              setPhoneOpen(true);
              setActivePhoneApp(appId);
            }}
            onOpenMirrorOrWardrobe={(m) => setMirrorWardrobeMode(m)}
            onScenicTrip={() => startScenicTrainJourney('saundersby')}
            onSkipWorkHours={skipHours}
            onStartDrivingShift={handleStartDrivingShift}
            onEnterTrainCab={handleEnterTrainCab}
            onEnterCrewRoom={() => {
              setActiveModal(null);
              enterInterior('crew_room', 'kettleby_station', 3.4);
            }}
            onBoardX7ToMums={() => {
              if (!adjustMoney(-5.6, 'X7 Coach return to Pendlebridge')) return;
              enterInterior('mums', 'bus_stop_kettle', 2.6);
              pushToast('Caught the X7 coach to Pendlebridge for Sunday dinner!', 'green', '🚌');
            }}
            onOpenModal={(m) => setActiveModal(m)}
          />

          {/* Grand Kindlewick Casino Modal (Slots, Blackjack, Roulette, Cashier) */}
          <CasinoModal
            isOpen={casinoOpen}
            initialGame={casinoTab}
            state={state}
            onClose={() => setCasinoOpen(false)}
            updateState={updateState}
            adjustMoney={adjustMoney}
            pushToast={pushToast}
          />

          {/* Hyper-Realistic Kindlewick Petrol Forecourt Modal */}
          <PetrolStationModal
            isOpen={!!petrolVehicle}
            vehicle={
              petrolVehicle
                ? state.ownedVehicles.find((v) => v.id === petrolVehicle.id) || petrolVehicle
                : null
            }
            state={state}
            onClose={() => setPetrolVehicle(null)}
            updateState={updateState}
            adjustMoney={adjustMoney}
            pushToast={pushToast}
          />

          {/* Tully's Outdoor Used Car Lot Inspection Modal */}
          <UsedCarInspectModal
            listing={inspectUsedCar}
            state={state}
            onClose={() => setInspectUsedCar(null)}
            updateState={updateState}
            adjustMoney={adjustMoney}
            pushToast={pushToast}
          />

          {/* 4 Victoria Park Striped Market Stalls Modal */}
          <ParkStallModal
            stallId={activeParkStall}
            state={state}
            onClose={() => setActiveParkStall(null)}
            updateState={updateState}
            adjustMoney={adjustMoney}
            pushToast={pushToast}
          />

          {/* Functional Home Shower Privacy & Steam Overlay */}
          <ShowerOverlay
            active={showerActive}
            onFinish={() => {
              setShowerActive(false);
              updateState((prev) => ({
                ...prev,
                showerActive: false,
                hygiene: 100,
                energy: Math.min(100, prev.energy + 18),
                happiness: Math.min(100, prev.happiness + 12),
                stress: Math.max(0, prev.stress - 16),
              }));
              pushToast('🚿 Squeaky clean! Hygiene 100%, +18 Energy & +12 Happiness.', 'green', '🚿');
            }}
          />
        </>
      )}
    </div>
  );
}
