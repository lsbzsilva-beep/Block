import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Droplets,
  Feather,
  Flame,
  Flashlight,
  Home,
  KeyRound,
  Maximize2,
  Minimize2,
  Moon,
  Package,
  Play,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Shuffle,
  Skull,
  Sparkles,
  Sun,
  Utensils,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GameEngine } from './game/engine';
import {
  KEY_LABELS,
  WEAPON_STATS,
  type BannerMessage,
  type DifficultyMode,
  type HudSnapshot,
  type LootType,
  type StartTimePreset,
  type WeaponId,
} from './game/types';

const WEAPON_ORDER: WeaponId[] = ['m4', 'shotgun', 'rifle', 'crowbar'];

const SEED_PREFIXES = ['ZONA', 'SECOIA', 'RUINA', 'CINZA', 'BRUMA', 'NORTE', 'FERRO', 'ABRIGO'];

function createRandomSeedCode(): string {
  const prefix = SEED_PREFIXES[Math.floor(Math.random() * SEED_PREFIXES.length)];
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `${prefix}-${num}`;
}

const DIFFICULTY_INFO: Record<DifficultyMode, { label: string; summary: string }> = {
  normal: {
    label: 'Normal',
    summary: 'Suprimentos equilibrados (120 balas, 1 kit médico) e dano padrão.',
  },
  hard: {
    label: 'Difícil',
    summary: 'Munição reduzida (95 balas) e infectados mais rápidos e resistentes.',
  },
  nightmare: {
    label: 'Pesadelo',
    summary: 'Sem kit médico inicial (75 balas), hordas frequentes e dano letal.',
  },
};

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  stamina: 100,
  hunger: 100,
  thirst: 100,
  bleeding: false,
  scrap: 3,
  kills: 0,
  grenades: 2,
  weaponLevel: 1,
  activeWeapon: 'm4',
  unlockedWeapons: ['m4'],
  keys: [],
  ammoClip: 30,
  maxClip: 30,
  ammoReserve: 120,
  reloading: false,
  sprinting: false,
  ads: false,
  flashlightOn: false,
  flyMode: false,
  hour: 17.4,
  day: 1,
  isNight: false,
  zoneName: 'Praça Central · Abrigo',
  nearWorkbench: false,
  interactPrompt: null,
  threatAlert: null,
  bashReady: true,
  backpack: {
    food: 1,
    water: 1,
    medkit: 1,
    ammo: 0,
    scrap: 3,
    grenade: 2,
  },
  backpackUsed: 8,
  backpackMax: 24,
};

function VoxelHeart({ state }: { state: 'full' | 'half' | 'empty' }) {
  return (
    <svg viewBox="0 0 9 9" className="w-3.5 h-3.5 sm:w-4 sm:h-4 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
      {/* Dark pixel border */}
      <path
        d="M1 1h2v1h1v1h1V2h1V1h2v1h1v3H8v1H7v1H6v1H5v1H4V8H3V7H2V6H1V5H0V2h1V1z"
        fill="#140c0c"
      />
      {/* Empty inner */}
      <path
        d="M1 2h2v1h1v1h1V3h1V2h2v3H7v1H6v1H5v1H4V7H3V6H2V5H1V2z"
        fill="#2e1818"
      />
      {state === 'full' && (
        <>
          <path d="M1 2h2v1h1v1h1V3h1V2h2v3H7v1H6v1H5v1H4V7H3V6H2V5H1V2z" fill="#e11d48" />
          <rect x="2" y="2" width="1" height="1" fill="#fda4af" />
        </>
      )}
      {state === 'half' && (
        <>
          <path d="M1 2h2v1h1v5H4V7H3V6H2V5H1V2z" fill="#e11d48" />
          <rect x="2" y="2" width="1" height="1" fill="#fda4af" />
        </>
      )}
    </svg>
  );
}

function VoxelItemIcon({ type }: { type: LootType }) {
  switch (type) {
    case 'medkit':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="5" y="2" width="6" height="2" fill="#475569" />
          <rect x="2" y="4" width="12" height="10" fill="#1e293b" />
          <rect x="3" y="5" width="10" height="8" fill="#e2e8f0" />
          <rect x="3" y="11" width="10" height="2" fill="#cbd5e1" />
          <rect x="7" y="6" width="2" height="6" fill="#dc2626" />
          <rect x="5" y="8" width="6" height="2" fill="#dc2626" />
        </svg>
      );
    case 'food':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="3" y="2" width="10" height="12" fill="#292524" />
          <rect x="4" y="3" width="8" height="2" fill="#94a3b8" />
          <rect x="4" y="5" width="8" height="6" fill="#d97706" />
          <rect x="4" y="7" width="8" height="2" fill="#f59e0b" />
          <rect x="4" y="11" width="8" height="2" fill="#64748b" />
          <rect x="6" y="6" width="4" height="3" fill="#fef3c7" />
        </svg>
      );
    case 'water':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="6" y="1" width="4" height="2" fill="#1d4ed8" />
          <rect x="5" y="3" width="6" height="2" fill="#bae6fd" />
          <rect x="4" y="5" width="8" height="9" fill="#0c4a6e" />
          <rect x="5" y="6" width="6" height="7" fill="#38bdf8" />
          <rect x="5" y="8" width="6" height="2" fill="#0284c7" />
          <rect x="6" y="6" width="1" height="5" fill="#e0f2fe" />
        </svg>
      );
    case 'ammo':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="2" y="4" width="12" height="10" fill="#1c1917" />
          <rect x="3" y="5" width="10" height="8" fill="#4d7c0f" />
          <rect x="3" y="5" width="10" height="2" fill="#65a30d" />
          <rect x="5" y="8" width="2" height="4" fill="#facc15" />
          <rect x="8" y="8" width="2" height="4" fill="#facc15" />
          <rect x="11" y="8" width="1" height="4" fill="#eab308" />
          <rect x="5" y="7" width="2" height="1" fill="#ca8a04" />
          <rect x="8" y="7" width="2" height="1" fill="#ca8a04" />
        </svg>
      );
    case 'grenade':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="6" y="2" width="4" height="2" fill="#78716c" />
          <rect x="9" y="3" width="3" height="2" fill="#ef4444" />
          <rect x="4" y="4" width="8" height="10" fill="#1a2e05" />
          <rect x="5" y="5" width="6" height="8" fill="#4d7c0f" />
          <rect x="5" y="7" width="6" height="1" fill="#365314" />
          <rect x="5" y="10" width="6" height="1" fill="#365314" />
          <rect x="7" y="5" width="1" height="8" fill="#365314" />
          <rect x="6" y="6" width="1" height="1" fill="#a3e635" />
        </svg>
      );
    case 'scrap':
      return (
        <svg viewBox="0 0 16 16" className="w-10 h-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          <rect x="3" y="3" width="10" height="10" fill="#1e293b" />
          <rect x="4" y="4" width="8" height="8" fill="#64748b" />
          <rect x="5" y="5" width="6" height="2" fill="#94a3b8" />
          <rect x="4" y="9" width="8" height="3" fill="#475569" />
          <rect x="6" y="6" width="4" height="4" fill="#cbd5e1" />
          <rect x="7" y="7" width="2" height="2" fill="#334155" />
        </svg>
      );
  }
}

function InteractPromptIcon({ kind }: { kind: NonNullable<HudSnapshot['interactPrompt']>['kind'] }) {
  if (kind === 'workbench') return <Wrench className="w-4 h-4 shrink-0" />;
  if (kind === 'loot') return <Package className="w-4 h-4 shrink-0" />;
  if (kind === 'campfire') return <Flame className="w-4 h-4 shrink-0 text-amber-300" />;
  if (kind === 'weapon_pickup') return <Crosshair className="w-4 h-4 shrink-0 text-purple-200" />;
  if (kind === 'key_pickup') return <KeyRound className="w-4 h-4 shrink-0 text-amber-300" />;
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0 fill-current">
      {kind === 'door' ? (
        <>
          <rect x="3" y="1" width="10" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <rect x="5" y="3" width="6" height="10" opacity="0.35" />
          <rect x="9" y="7" width="2" height="2" />
        </>
      ) : kind === 'safe' ? (
        <>
          <rect x="2" y="2" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="8" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <rect x="11" y="6" width="1.5" height="4" />
        </>
      ) : (
        <>
          <rect x="2" y="3" width="12" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3" y="7" width="10" height="1.5" />
          <rect x="6" y="5" width="4" height="1.2" />
          <rect x="6" y="9.5" width="4" height="1.2" />
        </>
      )}
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickTouchIdRef = useRef<number | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPointerTapRef = useRef<number>(0);

  const [screen, setScreen] = useState<'start' | 'playing' | 'gameover'>('start');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [seedInput, setSeedInput] = useState<string>('ZONA-4829');
  const [startTime, setStartTime] = useState<StartTimePreset>('sunset');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('normal');
  const [showGuide, setShowGuide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [banner, setBanner] = useState<BannerMessage | null>(null);
  const [flashKind, setFlashKind] = useState<'none' | 'damage' | 'pickup' | 'toxic'>('none');
  const [hitState, setHitState] = useState<'none' | 'hit' | 'crit'>('none');
  const [gameOverInfo, setGameOverInfo] = useState<{ reason: string; day: number; kills: number }>({
    reason: 'Os infectados cercaram você na cidade...',
    day: 1,
    kills: 0,
  });
  const [initError, setInitError] = useState<string | null>(null);
  const [fps, setFps] = useState<number>(60);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let bannerTimeout: number | undefined;
    let flashTimeout: number | undefined;
    let hitTimeout: number | undefined;

    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(mount, {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onBanner: (msg) => {
          setBanner(msg);
          window.clearTimeout(bannerTimeout);
          bannerTimeout = window.setTimeout(() => setBanner(null), 3000);
        },
        onScreenFlash: (kind) => {
          setFlashKind(kind);
          window.clearTimeout(flashTimeout);
          flashTimeout = window.setTimeout(() => setFlashKind('none'), 220);
        },
        onHitMarker: (crit) => {
          setHitState(crit ? 'crit' : 'hit');
          window.clearTimeout(hitTimeout);
          hitTimeout = window.setTimeout(() => setHitState('none'), 120);
        },
        onGameOver: (reason, day, kills) => {
          setBackpackOpen(false);
          setWorkbenchOpen(false);
          setGameOverInfo({ reason, day, kills });
          setScreen('gameover');
        },
        onWorkbenchToggle: (open) => {
          if (open) setBackpackOpen(false);
          setWorkbenchOpen(open);
        },
        onBackpackToggle: (open) => {
          setWorkbenchOpen(false);
          setBackpackOpen(open);
          engine?.setPauseOverlay(open);
        },
        onFpsUpdate: (nextFps) => setFps(nextFps),
      });

      engineRef.current = engine;
      if (minimapRef.current) {
        engine.setMinimapCanvas(minimapRef.current);
      }
      setInitError(null);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Falha ao inicializar renderização WebGL 3D.');
    }

    return () => {
      window.clearTimeout(bannerTimeout);
      window.clearTimeout(flashTimeout);
      window.clearTimeout(hitTimeout);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current && minimapRef.current) {
      engineRef.current.setMinimapCanvas(minimapRef.current);
    }
  }, [screen]);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement;
      if (!fsEl) {
        if (root.requestFullscreen) {
          await root.requestFullscreen();
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        } else {
          setIsFullscreen((v) => !v);
          return;
        }
        try {
          const ori = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
          await ori?.lock?.('landscape');
        } catch {
          // Orientation lock is optional
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        } else {
          setIsFullscreen(false);
        }
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const toggleBackpackModal = (force?: boolean) => {
    const next = force ?? !backpackOpen;
    if (next) setWorkbenchOpen(false);
    setBackpackOpen(next);
    engineRef.current?.setPauseOverlay(next);
  };

  const handleRandomizeSeed = () => {
    const nextSeed = createRandomSeedCode();
    setSeedInput(nextSeed);
    engineRef.current?.previewProceduralSeed(nextSeed);
  };

  const handleStartGame = () => {
    setBackpackOpen(false);
    setWorkbenchOpen(false);
    const activeSeed = seedInput.trim() || 'ZONA-4829';
    setSeedInput(activeSeed);
    setScreen('playing');
    engineRef.current?.startProceduralMatch({
      seed: activeSeed,
      startTime,
      difficulty,
    });
  };

  const handleRestartWithNewSeed = () => {
    const nextSeed = createRandomSeedCode();
    setSeedInput(nextSeed);
    setBackpackOpen(false);
    setWorkbenchOpen(false);
    setScreen('playing');
    engineRef.current?.startProceduralMatch({
      seed: nextSeed,
      startTime,
      difficulty,
    });
  };

  const handleReturnToMenu = () => {
    setBackpackOpen(false);
    setWorkbenchOpen(false);
    engineRef.current?.returnToMenu();
    setScreen('start');
  };

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    engineRef.current.sound.init();
    setMuted(engineRef.current.sound.toggleMute());
  };

  const tapHandlers = (action: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      lastPointerTapRef.current = performance.now();
      action();
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (e.detail === 0 || performance.now() - lastPointerTapRef.current > 650) {
        action();
      }
    },
  });

  // Virtual Joystick handlers
  const updateJoystick = (clientX: number, clientY: number) => {
    const zone = joystickZoneRef.current;
    const knob = joystickKnobRef.current;
    const engine = engineRef.current;
    if (!zone || !knob || !engine) return;

    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const maxR = 36;
    const dist = Math.hypot(dx, dy);
    if (dist < maxR * 0.12) {
      knob.style.transform = 'translate(0px, 0px)';
      engine.input.moveX = 0;
      engine.input.moveY = 0;
      return;
    }
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    engine.input.moveX = dx / maxR;
    engine.input.moveY = dy / maxR;
  };

  const resetJoystick = () => {
    joystickTouchIdRef.current = null;
    joystickPointerIdRef.current = null;
    if (joystickKnobRef.current) joystickKnobRef.current.style.transform = 'translate(0px, 0px)';
    if (engineRef.current) {
      engineRef.current.input.moveX = 0;
      engineRef.current.input.moveY = 0;
    }
  };

  useEffect(() => {
    if (screen !== 'playing' || workbenchOpen || backpackOpen) {
      resetJoystick();
      lookTouchIdRef.current = null;
    }
  }, [screen, workbenchOpen, backpackOpen]);

  useEffect(() => {
    const handleGlobalReset = () => {
      resetJoystick();
      lookTouchIdRef.current = null;
    };
    const handleVisibility = () => {
      if (document.hidden) handleGlobalReset();
    };
    const handleTouchReset = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        handleGlobalReset();
      }
    };
    window.addEventListener('blur', handleGlobalReset);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('touchend', handleTouchReset, { passive: true });
    window.addEventListener('touchcancel', handleTouchReset, { passive: true });
    return () => {
      window.removeEventListener('blur', handleGlobalReset);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('touchend', handleTouchReset);
      window.removeEventListener('touchcancel', handleTouchReset);
    };
  }, []);

  const hrs = Math.floor(hud.hour);
  const mins = Math.floor((hud.hour - hrs) * 60);
  const clockStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const upgradeCost = 3 + hud.weaponLevel * 2;
  const hpUnits = (hud.hp / hud.maxHp) * 20;

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-950">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="fixed inset-0 z-0 touch-none select-none"
        onWheel={(e) => {
          if (screen === 'playing' && !workbenchOpen && !backpackOpen) {
            engineRef.current?.adjustGameplayZoom(e.deltaY > 0 ? 5 : -5);
          }
        }}
        onTouchStart={(e) => {
          if (screen !== 'playing' || workbenchOpen || backpackOpen) return;
          const vw = window.innerWidth || 1;
          const vh = window.innerHeight || 1;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === joystickTouchIdRef.current) continue;
            // Reserve bottom-left quadrant for movement thumb so slips around the joystick never steal camera look
            const inBottomLeftJoystickZone = t.clientX < vw * 0.35 && t.clientY > vh * 0.48;
            if (inBottomLeftJoystickZone) continue;
            if (lookTouchIdRef.current === null) {
              lookTouchIdRef.current = t.identifier;
              lastLookRef.current = { x: t.clientX, y: t.clientY };
              break;
            }
          }
        }}
        onTouchMove={(e) => {
          if (screen !== 'playing' || workbenchOpen || backpackOpen) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchIdRef.current) {
              const dx = t.clientX - lastLookRef.current.x;
              const dy = t.clientY - lastLookRef.current.y;
              lastLookRef.current = { x: t.clientX, y: t.clientY };
              engineRef.current?.applyLookDelta(dx, dy);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
              lookTouchIdRef.current = null;
              break;
            }
          }
        }}
        onTouchCancel={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
              lookTouchIdRef.current = null;
              break;
            }
          }
        }}
      />

      {/* Screen Vignette Flashes */}
      <div
        className="fixed inset-0 pointer-events-none z-10 transition-opacity duration-200"
        style={{
          opacity: flashKind === 'damage' ? 1 : 0,
          background: 'radial-gradient(circle, rgba(220,38,38,0) 48%, rgba(185,28,28,0.72) 100%)',
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-10 transition-opacity duration-200"
        style={{
          opacity: flashKind === 'toxic' ? 1 : 0,
          background: 'radial-gradient(circle, rgba(132,204,22,0) 50%, rgba(101,163,13,0.65) 100%)',
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-10 transition-opacity duration-200"
        style={{
          opacity: flashKind === 'pickup' ? 1 : 0,
          background: 'radial-gradient(circle, rgba(34,197,94,0) 60%, rgba(22,163,74,0.42) 100%)',
        }}
      />
      {(hud.hp <= 35 || hud.bleeding) && screen === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: 'radial-gradient(circle, rgba(127,29,29,0) 62%, rgba(127,29,29,0.42) 100%)',
          }}
        />
      )}

      {/* Center Reticle */}
      {screen === 'playing' && !workbenchOpen && !backpackOpen && (
        <div
          className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 pointer-events-none z-10 transition-opacity duration-150 ${
            hitState === 'crit' ? 'hit-crit' : hitState === 'hit' ? 'hit-active' : ''
          }`}
          style={{ opacity: hud.ads ? 0.2 : 0.95 }}
        >
          <div className="crosshair-line absolute top-[11px] left-[2px] w-[7px] h-[2px] bg-stone-100" />
          <div className="crosshair-line absolute top-[11px] right-[2px] w-[7px] h-[2px] bg-stone-100" />
          <div className="crosshair-line absolute left-[11px] top-[2px] w-[2px] h-[7px] bg-stone-100" />
          <div className="crosshair-line absolute left-[11px] bottom-[2px] w-[2px] h-[7px] bg-stone-100" />
          <div className="absolute top-[11px] left-[11px] w-[2px] h-[2px] bg-amber-300" />
        </div>
      )}

      {/* Active Gameplay HUD — Clean & Screenshot-faithful */}
      {screen === 'playing' && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          {/* Top-Left: FPS Counter + Compact Mission Card + Unboxed Inline Telemetry */}
          <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 max-w-[168px] sm:max-w-[270px]">
            <div className="self-start bg-black/70 border border-stone-600/80 rounded-sm px-2 py-0.5 shadow-md flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-hud font-bold">
              <span className="text-stone-400">FPS</span>
              <span className={fps >= 45 ? 'text-emerald-400' : fps >= 25 ? 'text-amber-300' : 'text-red-400'}>
                {fps}
              </span>
            </div>
            <div className="bg-black/60 border border-stone-600/80 rounded-sm px-2.5 py-1.5 shadow-md">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-stone-100 leading-tight">
                <span className="text-amber-400 font-black">!</span>
                <span>{hud.isNight ? 'Sobreviva à noite' : 'Sobreviva na cidade'}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-stone-300 mt-0.5 leading-tight">
                <span className="inline-block w-2.5 h-2.5 border border-stone-400 shrink-0" />
                <span className="truncate">
                  {hud.interactPrompt ? `${hud.interactPrompt.label} (E)` : 'Explore e encontre abrigo'}
                </span>
              </div>
            </div>

            <div className="px-0.5 text-[11px] font-mono-hud text-stone-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.cycleTimePreset())}
                className={`pointer-events-auto touch-none cursor-pointer hover:underline ${
                  hud.isNight ? 'text-red-300 font-semibold' : 'text-amber-200 font-semibold'
                }`}
                title="Clique para alternar Pôr do Sol / Dia / Noite"
              >
                {clockStr}
              </button>
              <span className="text-stone-400">·</span>
              <span>Dia {hud.day}</span>
              <span className="text-stone-400">·</span>
              <span className="text-amber-300">Sucata {hud.scrap}</span>
              <span className="text-stone-400">·</span>
              <span className="text-red-300">Abates {hud.kills}</span>
            </div>
            <div className="px-0.5 text-[11px] text-stone-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] truncate">
              {hud.zoneName}
            </div>
            {hud.keys.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 px-0.5">
                {hud.keys.map((k) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 bg-amber-950/80 border border-amber-500/70 px-1.5 py-0.5 rounded-sm text-[10px] font-mono-hud text-amber-200"
                  >
                    <KeyRound className="w-2.5 h-2.5 text-amber-300" />
                    {KEY_LABELS[k]}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right: Day/Night + Fullscreen + Editor + Audio Toggle + Minimap + Gameplay Zoom +/- */}
          <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-1.5">
            <div className="flex items-start gap-1.5">
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.toggleFlyMode())}
                className={`pointer-events-auto touch-none border rounded-sm px-2 py-2 flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                  hud.flyMode
                    ? 'bg-sky-700/90 hover:bg-sky-600 border-sky-300 text-white'
                    : 'bg-black/60 hover:bg-black/85 border-stone-600/80 text-sky-200'
                }`}
                title="Alternar Modo Voo (H)"
              >
                <Feather className="w-4 h-4 text-sky-300" />
                <span className="hidden sm:inline">{hud.flyMode ? 'Voando' : 'Voar'}</span>
              </button>

              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.toggleDayNight())}
                className={`pointer-events-auto touch-none border rounded-sm px-2 py-2 flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                  hud.isNight
                    ? 'bg-amber-900/80 hover:bg-amber-800 border-amber-400/80 text-amber-200'
                    : 'bg-indigo-950/85 hover:bg-indigo-900 border-indigo-400/80 text-indigo-100'
                }`}
                title={hud.isNight ? 'Mudar para Dia' : 'Mudar para Noite'}
              >
                {hud.isNight ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-300" />}
                <span className="hidden sm:inline">{hud.isNight ? 'Dia' : 'Noite'}</span>
              </button>

              <button
                type="button"
                {...tapHandlers(handleToggleFullscreen)}
                className="pointer-events-auto touch-none bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm p-2 text-stone-100 cursor-pointer"
                title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia mobile'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4 text-amber-300" /> : <Maximize2 className="w-4 h-4 text-stone-200" />}
              </button>

              <button
                type="button"
                {...tapHandlers(handleReturnToMenu)}
                className="pointer-events-auto touch-none bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm p-2 text-stone-200 cursor-pointer"
                title="Voltar ao Menu de Partida"
              >
                <Home className="w-4 h-4" />
              </button>

              <button
                type="button"
                {...tapHandlers(handleToggleMute)}
                className="pointer-events-auto touch-none bg-black/55 hover:bg-black/80 border border-stone-600/80 rounded-sm p-2 text-stone-100 cursor-pointer"
                title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              </button>

              <div className="relative w-[80px] h-[80px] sm:w-[100px] sm:h-[100px] border-2 border-stone-500 bg-stone-950/90 shadow-lg shrink-0">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-stone-900 border border-stone-500 px-1 text-[10px] font-mono-hud font-bold text-stone-100 leading-none py-0.5">
                  N
                </span>
                <canvas ref={minimapRef} width={104} height={104} className="w-full h-full block" />
              </div>
            </div>

            {/* Compact Zoom Controls below Minimap */}
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.adjustGameplayZoom(7))}
                className="touch-none bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-2 py-1 text-stone-200 flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
                title="Diminuir Zoom (FOV mais aberto)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
                <span>-</span>
              </button>
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.resetGameplayZoom())}
                className="touch-none bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-1.5 py-1 text-stone-300 text-[10px] font-mono-hud cursor-pointer"
                title="Resetar Zoom"
              >
                1x
              </button>
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.adjustGameplayZoom(-7))}
                className="touch-none bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-2 py-1 text-stone-200 flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
                title="Aumentar Zoom"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>+</span>
              </button>
            </div>
          </div>

          {/* Fly Mode Hint */}
          {hud.flyMode && !banner && (
            <div className="fixed top-[104px] sm:top-3 left-1/2 -translate-x-1/2 bg-sky-950/90 border border-sky-400/80 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold text-sky-100 whitespace-nowrap shadow-md">
              MODO VOO · [Espaço] Subir · [C/Ctrl] Descer · [Shift] Turbo · [H] Pousar
            </div>
          )}

          {/* Threat Alert */}
          {hud.threatAlert && !banner && !hud.flyMode && (
            <div className="fixed top-[104px] sm:top-3 left-1/2 -translate-x-1/2 bg-red-950/85 border border-red-600/90 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold text-red-200 whitespace-nowrap shadow-md">
              Perigo: {hud.threatAlert}
            </div>
          )}

          {/* Center Event Banner */}
          {banner && (
            <div className="fixed top-24 sm:top-14 left-1/2 -translate-x-1/2 text-center pointer-events-none max-w-md px-4">
              <div className="font-display text-sm sm:text-xl font-bold text-amber-300 tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                {banner.title}
              </div>
              <div className="text-[11px] sm:text-sm font-medium text-stone-100 bg-black/75 border border-stone-600 px-3 py-1 rounded-sm mt-1">
                {banner.sub}
              </div>
            </div>
          )}

          {/* Unified Contextual Interact Button (Loot / Door / Drawer / Trunk / Workbench) */}
          {hud.interactPrompt && !workbenchOpen && !backpackOpen && (
            <div className="fixed bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 pointer-events-auto">
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.interact())}
                className={`touch-none border-2 text-white px-4 py-2 rounded-sm font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-xl cursor-pointer whitespace-nowrap active:scale-95 ${
                  hud.interactPrompt.kind === 'loot' || hud.interactPrompt.kind === 'key_pickup'
                    ? 'bg-amber-700/95 hover:bg-amber-600 border-amber-300'
                    : hud.interactPrompt.kind === 'workbench' || hud.interactPrompt.kind === 'campfire'
                      ? 'bg-emerald-700/95 hover:bg-emerald-600 border-emerald-300'
                      : hud.interactPrompt.kind === 'weapon_pickup'
                        ? 'bg-purple-800/95 hover:bg-purple-700 border-purple-300'
                        : 'bg-sky-800/95 hover:bg-sky-700 border-sky-300'
                }`}
              >
                <InteractPromptIcon kind={hud.interactPrompt.kind} />
                <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/30 font-mono-hud text-[11px] font-bold">
                  E
                </span>
                <span>{hud.interactPrompt.label}</span>
              </button>
            </div>
          )}

          {/* Bottom-Center: Voxel Hearts + Hunger/Thirst + Interactive Survival Hotbar */}
          <div className="fixed bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 z-20">
            {hud.bleeding && (
              <div className="flex items-center gap-1 text-[11px] font-bold text-red-400 bg-black/70 px-2 py-0.5 rounded-sm border border-red-700/70">
                <ShieldAlert className="w-3 h-3" />
                Sangramento ativo
              </div>
            )}

            {/* Compact Weapon Switcher Chips (1-4) */}
            <div className="pointer-events-auto flex items-center gap-1">
              {WEAPON_ORDER.map((wid, idx) => {
                const unlocked = hud.unlockedWeapons.includes(wid);
                const active = hud.activeWeapon === wid;
                const wInfo = WEAPON_STATS[wid];
                return (
                  <button
                    key={wid}
                    type="button"
                    disabled={!unlocked}
                    {...tapHandlers(() => unlocked && engineRef.current?.switchWeapon(wid))}
                    className={`touch-none px-1.5 py-0.5 rounded-sm border text-[9px] font-mono-hud font-bold transition-colors ${
                      active
                        ? 'bg-amber-600/90 border-amber-200 text-white cursor-pointer'
                        : unlocked
                          ? 'bg-stone-900/85 hover:bg-stone-800 border-stone-600 text-stone-200 cursor-pointer'
                          : 'bg-stone-950/60 border-stone-800 text-stone-600 opacity-45 cursor-not-allowed'
                    }`}
                    title={unlocked ? `${wInfo.label} (${idx + 1})` : `${wInfo.label} — Encontre no mapa`}
                  >
                    {idx + 1}·{wInfo.shortName}
                  </button>
                );
              })}
            </div>

            {/* Vitals row directly above hotbar */}
            <div className="w-full flex items-center justify-between gap-3 px-0.5">
              {/* 10 Voxel Hearts */}
              <div className="flex items-center gap-[1px]">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const fullThresh = (idx + 1) * 2;
                  const halfThresh = idx * 2 + 1;
                  const state = hpUnits >= fullThresh ? 'full' : hpUnits >= halfThresh ? 'half' : 'empty';
                  return <VoxelHeart key={idx} state={state} />;
                })}
              </div>

              {/* Compact Hunger & Thirst */}
              <div className="flex items-center gap-2 text-[10px] font-mono-hud drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                <span className="flex items-center gap-0.5 text-orange-300 font-semibold">
                  <Utensils className="w-3 h-3" />
                  {Math.ceil(hud.hunger)}%
                </span>
                <span className="flex items-center gap-0.5 text-sky-300 font-semibold">
                  <Droplets className="w-3 h-3" />
                  {Math.ceil(hud.thirst)}%
                </span>
              </div>
            </div>

            {/* Voxel Survival Hotbar (tappable quick actions for mobile + desktop) */}
            <div className="pointer-events-auto flex items-center bg-stone-900/90 border-2 border-stone-600 p-0.5 gap-0.5 shadow-xl">
              {/* Slot 1: Active Weapon (Reload tap) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.triggerReload())}
                className="touch-none relative w-9 h-10 sm:w-11 sm:h-11 bg-stone-800 border-2 border-stone-200 flex flex-col items-center justify-center text-stone-100 cursor-pointer"
                title={`${WEAPON_STATS[hud.activeWeapon].label} · Recarregar (R)`}
              >
                <RotateCw className={`w-4 h-4 ${hud.reloading ? 'text-amber-400 animate-spin' : 'text-stone-100'}`} />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">
                  {WEAPON_STATS[hud.activeWeapon].shortName}·N{hud.weaponLevel}
                </span>
                {!WEAPON_STATS[hud.activeWeapon].melee && (
                  <div
                    className="absolute bottom-0.5 left-1 right-1 h-0.5 bg-emerald-400"
                    style={{ width: `${Math.max(8, (hud.ammoClip / Math.max(1, hud.maxClip)) * 80)}%` }}
                  />
                )}
              </button>

              {/* Slot 2: Empurrar (Melee Bash V) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.meleeBash())}
                className={`touch-none relative w-9 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  hud.bashReady
                    ? 'bg-stone-800/90 border-stone-600 text-stone-100 hover:bg-stone-700'
                    : 'bg-stone-950/90 border-stone-800 text-stone-500'
                }`}
                title="Empurrar Zumbis (V)"
              >
                <ShieldAlert className="w-4 h-4 text-orange-300" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">EMP</span>
              </button>

              {/* Slot 3: Granada (G) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.throwGrenade())}
                className="touch-none relative w-9 h-10 sm:w-11 sm:h-11 bg-stone-800/90 hover:bg-stone-700 border border-stone-600 flex flex-col items-center justify-center text-lime-300 cursor-pointer"
                title="Granada (G)"
              >
                <Sparkles className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">GRN</span>
                <span className="absolute bottom-0.5 right-1 text-[9px] font-mono-hud font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
                  {hud.grenades}
                </span>
              </button>

              {/* Slot 4: Lanterna (F) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.toggleFlashlight())}
                className={`touch-none relative w-9 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  hud.flashlightOn
                    ? 'bg-amber-700/90 border-amber-300 text-amber-100'
                    : 'bg-stone-800/90 border-stone-600 text-stone-200 hover:bg-stone-700'
                }`}
                title="Lanterna (F)"
              >
                <Flashlight className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">LUZ</span>
              </button>

              {/* Slot 5: Mirar (Q) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.toggleAds())}
                className={`touch-none relative w-9 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  hud.ads
                    ? 'bg-indigo-700/90 border-indigo-300 text-white'
                    : 'bg-stone-800/90 border-stone-600 text-stone-200 hover:bg-stone-700'
                }`}
                title="Mirar (Q / Botão Direito)"
              >
                <Crosshair className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">MIRA</span>
              </button>

              {/* Slot 6: Correr (Shift) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.toggleSprint())}
                className={`touch-none relative w-9 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  hud.sprinting
                    ? 'bg-sky-700/90 border-sky-300 text-white'
                    : 'bg-stone-800/90 border-stone-600 text-stone-200 hover:bg-stone-700'
                }`}
                title="Correr (Shift)"
              >
                <Zap className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">COR</span>
              </button>

              {/* Slot 7: Mochila (B) */}
              <button
                type="button"
                {...tapHandlers(() => toggleBackpackModal())}
                className={`touch-none relative w-9 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  backpackOpen
                    ? 'bg-amber-700 border-amber-300 text-white'
                    : 'bg-stone-800/90 border-amber-600/70 text-amber-200 hover:bg-stone-700'
                }`}
                title="Abrir Mochila (B / I)"
              >
                <Backpack className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">BAG</span>
                <span className="absolute top-0.5 right-0.5 text-[8px] font-mono-hud font-bold text-amber-300 leading-none">
                  {hud.backpackUsed}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Left: Single Clean Virtual Joystick */}
          <div
            ref={joystickZoneRef}
            className="touch-none select-none fixed bottom-4 left-4 sm:bottom-6 sm:left-6 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white/10 border-2 border-white/30 flex items-center justify-center pointer-events-auto lg:opacity-65"
            onTouchStart={(e) => {
              e.stopPropagation();
              if (joystickTouchIdRef.current === null && e.changedTouches.length > 0) {
                joystickTouchIdRef.current = e.changedTouches[0].identifier;
              }
            }}
            onTouchEnd={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
                  joystickTouchIdRef.current = null;
                  break;
                }
              }
            }}
            onTouchCancel={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
                  joystickTouchIdRef.current = null;
                  break;
                }
              }
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (joystickPointerIdRef.current === null) {
                joystickPointerIdRef.current = e.pointerId;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore pointer capture errors on synthetic pointers
                }
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerMove={(e) => {
              e.stopPropagation();
              if (e.pointerId === joystickPointerIdRef.current) {
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (e.pointerId === joystickPointerIdRef.current) {
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore release failure
                }
                resetJoystick();
              }
            }}
            onPointerCancel={(e) => {
              if (e.pointerId === joystickPointerIdRef.current) {
                resetJoystick();
              }
            }}
            onLostPointerCapture={(e) => {
              if (e.pointerId === joystickPointerIdRef.current) {
                resetJoystick();
              }
            }}
          >
            <div
              ref={joystickKnobRef}
              className="w-12 h-12 rounded-full bg-white/50 border border-white/80 pointer-events-none shadow-md"
            />
          </div>

          {/* Mobile Right: ONLY 2 Clean Action Buttons (Jump + Shoot) + Clean Ammo Counter */}
          <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 flex flex-col items-end gap-3 pointer-events-none">
            {/* Jump or Fly Ascend/Descend Buttons */}
            {hud.flyMode ? (
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (engineRef.current) engineRef.current.input.flyDown = true;
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (engineRef.current) engineRef.current.input.flyDown = false;
                  }}
                  onPointerCancel={() => {
                    if (engineRef.current) engineRef.current.input.flyDown = false;
                  }}
                  onPointerLeave={() => {
                    if (engineRef.current) engineRef.current.input.flyDown = false;
                  }}
                  className="touch-none w-14 h-14 rounded-full bg-sky-900/75 hover:bg-sky-800 border-2 border-sky-300/80 flex flex-col items-center justify-center text-white cursor-pointer active:scale-95 shadow-lg"
                  title="Descer (C / Ctrl)"
                >
                  <ChevronDown className="w-4 h-4 text-sky-200" />
                  <span className="text-[10px] font-bold tracking-wide">DESCER</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (engineRef.current) engineRef.current.input.flyUp = true;
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (engineRef.current) engineRef.current.input.flyUp = false;
                  }}
                  onPointerCancel={() => {
                    if (engineRef.current) engineRef.current.input.flyUp = false;
                  }}
                  onPointerLeave={() => {
                    if (engineRef.current) engineRef.current.input.flyUp = false;
                  }}
                  className="touch-none w-14 h-14 rounded-full bg-sky-700/80 hover:bg-sky-600 border-2 border-sky-200 flex flex-col items-center justify-center text-white cursor-pointer active:scale-95 shadow-lg"
                  title="Subir (Espaço)"
                >
                  <ChevronUp className="w-4 h-4 text-white" />
                  <span className="text-[10px] font-bold tracking-wide">SUBIR</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.jump())}
                className="pointer-events-auto touch-none w-14 h-14 rounded-full bg-white/15 hover:bg-white/25 border-2 border-white/40 flex flex-col items-center justify-center text-white cursor-pointer active:scale-95 shadow-lg lg:opacity-75"
                title="Pular (Espaço)"
              >
                <span className="text-xs font-bold tracking-wide">PULAR</span>
              </button>
            )}

            <div className="flex items-end gap-3">
              {/* Compact Ammo Readout (tap to reload) */}
              <button
                type="button"
                {...tapHandlers(() => engineRef.current?.triggerReload())}
                className="pointer-events-auto touch-none text-right font-mono-hud drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] cursor-pointer pb-1"
                title={WEAPON_STATS[hud.activeWeapon].melee ? 'Arma Corpo a Corpo' : 'Recarregar (R)'}
              >
                {WEAPON_STATS[hud.activeWeapon].melee ? (
                  <div className="text-xs sm:text-sm font-bold text-amber-300">PÉ DE CABRA</div>
                ) : (
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-xl sm:text-2xl font-bold text-white">{hud.ammoClip}</span>
                    <span className="text-xs sm:text-sm text-stone-300">/ {hud.ammoReserve}</span>
                  </div>
                )}
                {hud.reloading && <div className="text-[10px] font-bold text-amber-300">Recarregando...</div>}
              </button>

              {/* Shoot Button */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (engineRef.current) {
                    engineRef.current.input.isShooting = true;
                    engineRef.current.shootWeapon();
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                onPointerCancel={() => {
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                onPointerLeave={() => {
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                onContextMenu={(e) => e.preventDefault()}
                className="pointer-events-auto touch-none w-20 h-20 rounded-full bg-white/20 hover:bg-red-700/70 active:bg-red-600/80 border-2 border-white/60 flex flex-col items-center justify-center text-white shadow-xl cursor-pointer active:scale-95 lg:opacity-80"
                title="Atirar (Click)"
              >
                <Flame className="w-7 h-7 text-amber-200" />
                <span className="text-[10px] font-bold tracking-wider mt-0.5">ATIRAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mochila (Backpack) Modal — Visual Voxel Grid */}
      {backpackOpen && screen === 'playing' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 touch-manipulation">
          <div className="touch-scroll-y bg-stone-900 border-2 border-amber-500 rounded-xl max-w-md w-full p-4 text-stone-100 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-700 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-900/50 border border-amber-500/60 text-amber-300">
                  <Backpack className="w-4 h-4" />
                </div>
                <span className="font-display text-base font-bold text-amber-300">Mochila</span>
                <span
                  className={`px-2 py-0.5 rounded bg-stone-950 border border-stone-700 font-mono-hud text-xs font-bold ${
                    hud.backpackUsed >= hud.backpackMax ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {hud.backpackUsed}/{hud.backpackMax}
                </span>
              </div>
              <button
                onClick={() => toggleBackpackModal(false)}
                className="bg-stone-800 hover:bg-stone-700 border border-stone-600 px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Fechar</span>
              </button>
            </div>

            {/* Capacity bar */}
            <div className="w-full h-1.5 bg-stone-950 rounded-full overflow-hidden border border-stone-700 mb-3">
              <div
                className={`h-full transition-all ${hud.backpackUsed >= hud.backpackMax ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.min(100, (hud.backpackUsed / Math.max(1, hud.backpackMax)) * 100)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    type: 'medkit' as LootType,
                    title: 'Kit Médico',
                    stat: '+45 Vida',
                    action: 'Usar',
                    frame: 'border-red-600/70 bg-red-950/35',
                  },
                  {
                    type: 'food' as LootType,
                    title: 'Ração',
                    stat: '+35% Fome',
                    action: 'Comer',
                    frame: 'border-orange-600/70 bg-orange-950/35',
                  },
                  {
                    type: 'water' as LootType,
                    title: 'Água',
                    stat: '+40% Sede',
                    action: 'Beber',
                    frame: 'border-sky-600/70 bg-sky-950/35',
                  },
                  {
                    type: 'ammo' as LootType,
                    title: 'Munição',
                    stat: '+45 Balas',
                    action: 'Abrir',
                    frame: 'border-amber-600/70 bg-amber-950/35',
                  },
                  {
                    type: 'grenade' as LootType,
                    title: 'Granada',
                    stat: 'Explosivo',
                    action: 'Lançar',
                    frame: 'border-lime-600/70 bg-lime-950/35',
                  },
                  {
                    type: 'scrap' as LootType,
                    title: 'Sucata',
                    stat: 'Bancada',
                    action: hud.nearWorkbench ? 'Usar' : 'Bancada',
                    frame: 'border-stone-500/70 bg-stone-950/60',
                  },
                ]
              ).map((entry) => {
                const count = hud.backpack[entry.type] ?? 0;
                return (
                  <div
                    key={entry.type}
                    className={`rounded-lg border-2 p-2.5 flex flex-col items-center justify-between gap-2 relative transition-opacity ${
                      count > 0 ? `${entry.frame}` : 'bg-stone-950/75 border-stone-800 opacity-50'
                    }`}
                  >
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-stone-600 font-mono-hud text-[11px] font-bold text-amber-300 leading-none">
                      x{count}
                    </span>

                    <div className="pt-1">
                      <VoxelItemIcon type={entry.type} />
                    </div>

                    <div className="text-center leading-tight">
                      <div className="text-xs font-bold text-stone-100">{entry.title}</div>
                      <div className="text-[10px] font-mono-hud text-stone-400 mt-0.5">{entry.stat}</div>
                    </div>

                    <div className="w-full flex items-center gap-1">
                      <button
                        disabled={count <= 0}
                        onClick={() => engineRef.current?.useBackpackItem(entry.type)}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 disabled:bg-stone-800 disabled:text-stone-500 border border-emerald-400/70 disabled:border-stone-700 text-[11px] font-bold text-white cursor-pointer"
                      >
                        {entry.action}
                      </button>
                      <button
                        disabled={count <= 0}
                        onClick={() => engineRef.current?.dropBackpackItem(entry.type)}
                        className="px-1.5 py-1 rounded bg-stone-800 hover:bg-red-800 disabled:bg-stone-900 disabled:text-stone-600 border border-stone-600 disabled:border-stone-800 text-[10px] font-semibold text-stone-200 cursor-pointer"
                        title="Soltar 1 unidade no chão"
                      >
                        Soltar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Workbench Modal */}
      {workbenchOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 touch-manipulation">
          <div className="touch-scroll-y bg-stone-900 border-2 border-amber-500 rounded-xl max-w-md w-full p-5 text-stone-100 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-amber-300">Bancada de Sobrevivência</h2>
                <p className="text-xs text-stone-400 font-mono-hud mt-0.5">Sucata disponível: {hud.scrap}</p>
              </div>
              <button
                onClick={() => engineRef.current?.setModalOpen(false)}
                className="bg-stone-800 hover:bg-stone-700 border border-stone-600 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <button
                onClick={() => engineRef.current?.craftAmmo()}
                className="w-full bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-amber-300">Fabricar Munição (+60 balas)</div>
                  <div className="text-xs text-stone-400">Reabastece sua reserva tática</div>
                </div>
                <span className="font-mono-hud text-xs font-bold text-amber-300">2 Sucata</span>
              </button>

              <button
                onClick={() => engineRef.current?.craftMedkit()}
                className="w-full bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-emerald-400">Kit Médico & Ração (+55 Vida / Cura Sangramento)</div>
                  <div className="text-xs text-stone-400">Recupera saúde, fome e sede</div>
                </div>
                <span className="font-mono-hud text-xs font-bold text-amber-300">3 Sucata</span>
              </button>

              <button
                onClick={() => engineRef.current?.craftGrenade()}
                className="w-full bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-lime-400">Granada Improvisada (+1 Granada)</div>
                  <div className="text-xs text-stone-400">Explosivo para dispersar hordas</div>
                </div>
                <span className="font-mono-hud text-xs font-bold text-amber-300">2 Sucata</span>
              </button>

              <button
                onClick={() => engineRef.current?.craftUpgrade()}
                className="w-full bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sky-300">Melhorar Armamento (Nível {hud.weaponLevel})</div>
                  <div className="text-xs text-stone-400">+22% Dano em todas as armas e maior pente</div>
                </div>
                <span className="font-mono-hud text-xs font-bold text-amber-300">{upgradeCost} Sucata</span>
              </button>

              <button
                onClick={() => engineRef.current?.restUntilDawn()}
                className="w-full bg-sky-900/70 hover:bg-sky-800/80 border border-sky-500 rounded-lg p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sky-200">Descansar até o Amanhecer (06:30)</div>
                  <div className="text-xs text-sky-300/80">Disponível após 18:00 · Restaura energia</div>
                </div>
                <span className="font-mono-hud text-xs font-bold text-sky-200">Grátis</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FPS Counter on Start / Game Over */}
      {(screen === 'start' || screen === 'gameover') && (
        <div className="fixed top-3 left-3 z-40 pointer-events-none bg-black/75 border border-stone-600/80 rounded-sm px-2 py-0.5 shadow-md flex items-center gap-1.5 text-[11px] font-mono-hud font-bold">
          <span className="text-stone-400">FPS</span>
          <span className={fps >= 45 ? 'text-emerald-400' : fps >= 25 ? 'text-amber-300' : 'text-red-400'}>
            {fps}
          </span>
        </div>
      )}

      {/* Start Match Menu */}
      {screen === 'start' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/70 p-4 touch-manipulation">
          <div className="touch-scroll-y bg-stone-900/95 border border-stone-700 rounded-xl max-w-lg w-full p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-mono-hud text-amber-400 tracking-wider uppercase">
                Sobrevivência 3D · Mundo Procedural
              </div>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-[11px] font-semibold text-stone-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Tela cheia"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-amber-300" /> : <Maximize2 className="w-3.5 h-3.5 text-sky-300" />}
                <span>{isFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}</span>
              </button>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-stone-100 leading-tight mb-2">
              BlockCraft: Dead City
            </h1>

            {initError && (
              <div className="mb-4 rounded-lg border border-red-500/80 bg-red-950/70 px-3 py-2 text-xs text-red-200">
                Erro WebGL: {initError}
              </div>
            )}

            <p className="text-stone-300 text-sm leading-relaxed mb-4">
              Cada partida gera uma nova cidade em ruínas cercada por floresta de secoias, colinas, riacho com cachoeira e abrigos secretos.
            </p>

            {/* Procedural Match Configuration */}
            <div className="bg-stone-950/85 border border-stone-800 rounded-lg p-4 mb-4 space-y-4">
              {/* World Seed */}
              <div>
                <label className="block text-[11px] font-mono-hud uppercase tracking-wider text-stone-400 mb-1.5">
                  Semente do Mundo (Seed)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
                    onBlur={() => engineRef.current?.previewProceduralSeed(seedInput)}
                    maxLength={24}
                    placeholder="ZONA-4829"
                    className="flex-1 min-w-0 bg-stone-900 border border-stone-700 focus:border-amber-400 focus:outline-none rounded-lg px-3 py-2 text-sm font-mono-hud font-bold text-amber-200 tracking-wider"
                  />
                  <button
                    type="button"
                    onClick={handleRandomizeSeed}
                    className="px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Gerar nova cidade procedural agora"
                  >
                    <Shuffle className="w-4 h-4 text-amber-300" />
                    <span>Aleatória</span>
                  </button>
                </div>
              </div>

              {/* Start Time */}
              <div>
                <div className="text-[11px] font-mono-hud uppercase tracking-wider text-stone-400 mb-1.5">
                  Horário Inicial
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'sunset' as StartTimePreset, label: 'Pôr do Sol', icon: <Flame className="w-3.5 h-3.5 text-amber-400" /> },
                    { id: 'day' as StartTimePreset, label: 'Dia (07h)', icon: <Sun className="w-3.5 h-3.5 text-yellow-300" /> },
                    { id: 'night' as StartTimePreset, label: 'Noite', icon: <Moon className="w-3.5 h-3.5 text-indigo-300" /> },
                  ].map((opt) => {
                    const active = startTime === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setStartTime(opt.id);
                          engineRef.current?.previewStartTime(opt.id);
                        }}
                        className={`py-2 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-900/50 border-amber-400 text-amber-100'
                            : 'bg-stone-900 hover:bg-stone-800 border-stone-700 text-stone-300'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty */}
              <div>
                <div className="text-[11px] font-mono-hud uppercase tracking-wider text-stone-400 mb-1.5">
                  Dificuldade
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['normal', 'hard', 'nightmare'] as DifficultyMode[]).map((mode) => {
                    const active = difficulty === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDifficulty(mode)}
                        className={`py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? mode === 'nightmare'
                              ? 'bg-red-900/60 border-red-400 text-red-100'
                              : mode === 'hard'
                                ? 'bg-orange-900/55 border-orange-400 text-orange-100'
                                : 'bg-emerald-900/55 border-emerald-400 text-emerald-100'
                            : 'bg-stone-900 hover:bg-stone-800 border-stone-700 text-stone-300'
                        }`}
                      >
                        {DIFFICULTY_INFO[mode].label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-stone-400 mt-1.5 leading-snug">
                  {DIFFICULTY_INFO[difficulty].summary}
                </p>
              </div>
            </div>

            {/* Collapsible Controls & Survival Guide */}
            <div className="mb-5">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-stone-950/70 hover:bg-stone-800/80 border border-stone-800 text-xs font-semibold text-stone-200 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                  Guia Rápido e Controles
                </span>
                {showGuide ? <ChevronUp className="w-4 h-4 text-stone-400" /> : <ChevronDown className="w-4 h-4 text-stone-400" />}
              </button>
              {showGuide && (
                <div className="mt-2 bg-stone-950/85 border border-stone-800 rounded-lg p-3.5 text-xs text-stone-300 space-y-1.5">
                  <div>· [E] ou botão na tela: pegar itens, chaves, abrir portas, cofres e descansar em fogueiras.</div>
                  <div>· [1-4]: alternar entre M4, Escopeta 12G, Rifle e Pé de Cabra (arromba portas).</div>
                  <div>· PC: WASD mover · Click atirar · R recarregar · B/I mochila · V empurrar · G granada · F lanterna · Q mirar · H voar.</div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleStartGame}
              className="w-full py-3.5 px-5 rounded-lg bg-red-700 hover:bg-red-600 border border-red-400 text-white font-display font-bold text-base tracking-wide transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Iniciar Partida</span>
            </button>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {screen === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-red-950/85 p-4">
          <div className="bg-stone-900 border-2 border-red-600 rounded-xl max-w-md w-full p-6 text-center shadow-2xl">
            <Skull className="w-10 h-10 text-red-500 mx-auto mb-2" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-red-400 mb-1.5">Você Não Sobreviveu</h2>
            <p className="text-stone-300 text-sm mb-1">{gameOverInfo.reason}</p>
            <div className="text-[11px] font-mono-hud text-stone-400 mb-5">
              Seed: {seedInput} · {DIFFICULTY_INFO[difficulty].label}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-6 font-mono-hud">
              <div className="bg-stone-950 border border-stone-800 rounded-lg p-3">
                <div className="text-xs text-stone-400">Dias Sobrevividos</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">{gameOverInfo.day}</div>
              </div>
              <div className="bg-stone-950 border border-stone-800 rounded-lg p-3">
                <div className="text-xs text-stone-400">Zumbis Abatidos</div>
                <div className="text-xl font-bold text-amber-300 mt-1">{gameOverInfo.kills}</div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleRestartWithNewSeed}
                className="w-full py-3.5 px-6 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 text-white font-display font-bold text-base cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Nova Partida (Nova Seed)</span>
              </button>
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="w-full py-2.5 px-6 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 font-semibold text-sm cursor-pointer"
              >
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
