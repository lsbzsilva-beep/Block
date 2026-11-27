import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Download,
  Droplets,
  Eraser,
  Flame,
  Flashlight,
  Grid,
  Hammer,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  MousePointer2,
  Move,
  Pencil,
  Play,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Skull,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Utensils,
  Volume2,
  VolumeX,
  Wand2,
  Wrench,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GameEngine } from './game/engine';
import {
  MAP_CATALOG,
  type BannerMessage,
  type EditorStateSnapshot,
  type HudSnapshot,
  type MapItemCategory,
} from './game/types';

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
  ammoClip: 30,
  maxClip: 30,
  ammoReserve: 120,
  reloading: false,
  sprinting: false,
  ads: false,
  flashlightOn: false,
  hour: 17.4,
  day: 1,
  isNight: false,
  zoneName: 'Praça Central · Abrigo',
  nearWorkbench: false,
  threatAlert: null,
  bashReady: true,
};

const INITIAL_EDITOR: EditorStateSnapshot = {
  active: false,
  tool: 'place',
  selectedCatalogType: 'house_1',
  rotationDeg: 0,
  gridSnap: 2,
  itemCount: 0,
  canUndo: false,
  selectedPlacedItem: null,
  hoverCoord: null,
  zoomPct: 100,
};

const EDITOR_CATEGORIES: Array<{ id: MapItemCategory; label: string }> = [
  { id: 'roads', label: 'Vias & Asfalto' },
  { id: 'buildings', label: 'Casas & Prédios' },
  { id: 'services', label: 'Hospital & Serviços' },
  { id: 'vehicles', label: 'Veículos' },
  { id: 'signs', label: 'Placas & Sinais' },
  { id: 'nature', label: 'Árvores & Rua' },
];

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

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickTouchIdRef = useRef<number | null>(null);
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const editorTouchIdRef = useRef<number | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const zoomHoldTimerRef = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [screen, setScreen] = useState<'start' | 'playing' | 'gameover' | 'editor'>('start');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [editorState, setEditorState] = useState<EditorStateSnapshot>(INITIAL_EDITOR);
  const [editorCategory, setEditorCategory] = useState<MapItemCategory>('roads');
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [confirmAction, setConfirmAction] = useState<'clear' | 'reset' | null>(null);
  const [editorToast, setEditorToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [banner, setBanner] = useState<BannerMessage | null>(null);
  const [flashKind, setFlashKind] = useState<'none' | 'damage' | 'pickup' | 'toxic'>('none');
  const [hitState, setHitState] = useState<'none' | 'hit' | 'crit'>('none');
  const [gameOverInfo, setGameOverInfo] = useState<{ reason: string; day: number; kills: number }>({
    reason: 'Os infectados cercaram você na cidade...',
    day: 1,
    kills: 0,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let bannerTimeout: number | undefined;
    let flashTimeout: number | undefined;
    let hitTimeout: number | undefined;

    const engine = new GameEngine(mount, {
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
        setGameOverInfo({ reason, day, kills });
        setScreen('gameover');
      },
      onWorkbenchToggle: (open) => setWorkbenchOpen(open),
      onEditorChange: (nextEditor) => setEditorState(nextEditor),
    });

    engineRef.current = engine;
    if (minimapRef.current) {
      engine.setMinimapCanvas(minimapRef.current);
    }

    return () => {
      window.clearTimeout(bannerTimeout);
      window.clearTimeout(flashTimeout);
      window.clearTimeout(hitTimeout);
      engine.dispose();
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

  const showEditorToast = (msg: string) => {
    setEditorToast(msg);
    window.setTimeout(() => setEditorToast((prev) => (prev === msg ? null : prev)), 2500);
  };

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
      showEditorToast('Modo tela cheia mobile alternado');
    }
  };

  const startZoomHold = (delta: number) => {
    engineRef.current?.editorZoom(delta);
    if (zoomHoldTimerRef.current) window.clearInterval(zoomHoldTimerRef.current);
    zoomHoldTimerRef.current = window.setInterval(() => {
      engineRef.current?.editorZoom(delta * 0.65);
    }, 90);
  };

  const stopZoomHold = () => {
    if (zoomHoldTimerRef.current) {
      window.clearInterval(zoomHoldTimerRef.current);
      zoomHoldTimerRef.current = null;
    }
  };

  const handleStartGame = () => {
    setScreen('playing');
    engineRef.current?.startNewGame();
  };

  const handleOpenEditor = () => {
    setConfirmAction(null);
    setWorkbenchOpen(false);
    setScreen('editor');
    engineRef.current?.enterMapEditor();
  };

  const handleExitEditorToStart = () => {
    setConfirmAction(null);
    stopZoomHold();
    engineRef.current?.exitMapEditor(false);
    setScreen('start');
  };

  const handlePlayFromEditor = () => {
    setConfirmAction(null);
    stopZoomHold();
    engineRef.current?.exitMapEditor(true);
    setScreen('playing');
  };

  const handleGenerateRandomCity = () => {
    setConfirmAction(null);
    engineRef.current?.generateRandomCity();
    showEditorToast('Nova cidade gerada automaticamente!');
  };

  const handleExportMap = () => {
    if (!engineRef.current) return;
    const json = engineRef.current.exportMapJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blockcraft-cidade.json';
    a.click();
    URL.revokeObjectURL(url);
    showEditorToast('Mapa exportado em JSON');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !engineRef.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = engineRef.current?.importMapJson(String(reader.result || ''));
      showEditorToast(ok ? 'Mapa importado com sucesso!' : 'Arquivo JSON inválido');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCycleSnap = () => {
    const snaps = [6, 2, 1, 0];
    const idx = snaps.indexOf(editorState.gridSnap);
    const next = snaps[(idx + 1) % snaps.length];
    engineRef.current?.setEditorSnap(next);
  };

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    engineRef.current.sound.init();
    setMuted(engineRef.current.sound.toggleMute());
  };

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
    if (joystickKnobRef.current) joystickKnobRef.current.style.transform = 'translate(0px, 0px)';
    if (engineRef.current) {
      engineRef.current.input.moveX = 0;
      engineRef.current.input.moveY = 0;
    }
  };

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
        className="fixed inset-0 z-0"
        onMouseDown={(e) => {
          if (screen === 'editor') {
            engineRef.current?.onEditorPointerDown(e.clientX, e.clientY, e.button, e.shiftKey);
          }
        }}
        onMouseMove={(e) => {
          if (screen === 'editor') {
            engineRef.current?.onEditorPointerMove(e.clientX, e.clientY);
          }
        }}
        onMouseUp={() => {
          if (screen === 'editor') {
            engineRef.current?.onEditorPointerUp();
          }
        }}
        onWheel={(e) => {
          if (screen === 'editor') {
            engineRef.current?.onEditorWheel(e.deltaY);
          } else if (screen === 'playing' && !workbenchOpen) {
            engineRef.current?.adjustGameplayZoom(e.deltaY > 0 ? 5 : -5);
          }
        }}
        onTouchStart={(e) => {
          if (screen === 'editor') {
            if (e.touches.length === 2) {
              const t0 = e.touches[0];
              const t1 = e.touches[1];
              pinchDistRef.current = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
              editorTouchIdRef.current = null;
              engineRef.current?.onEditorPointerUp();
              return;
            }
            if (editorTouchIdRef.current === null && e.changedTouches.length > 0) {
              const t = e.changedTouches[0];
              editorTouchIdRef.current = t.identifier;
              engineRef.current?.onEditorPointerDown(t.clientX, t.clientY, 0, false);
            }
            return;
          }
          if (screen !== 'playing' || workbenchOpen) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (lookTouchIdRef.current === null && t.identifier !== joystickTouchIdRef.current) {
              lookTouchIdRef.current = t.identifier;
              lastLookRef.current = { x: t.clientX, y: t.clientY };
              break;
            }
          }
        }}
        onTouchMove={(e) => {
          if (screen === 'editor') {
            if (e.touches.length === 2 && pinchDistRef.current !== null) {
              const t0 = e.touches[0];
              const t1 = e.touches[1];
              const nextDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
              if (nextDist > 5 && pinchDistRef.current > 5) {
                engineRef.current?.onEditorPinchZoom(nextDist / pinchDistRef.current);
              }
              pinchDistRef.current = nextDist;
              return;
            }
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === editorTouchIdRef.current) {
                engineRef.current?.onEditorPointerMove(t.clientX, t.clientY);
                break;
              }
            }
            return;
          }
          if (screen !== 'playing' || workbenchOpen) return;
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
          if (screen === 'editor') {
            if (e.touches.length < 2) pinchDistRef.current = null;
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === editorTouchIdRef.current) {
                editorTouchIdRef.current = null;
                engineRef.current?.onEditorPointerUp();
                break;
              }
            }
            return;
          }
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
              lookTouchIdRef.current = null;
              break;
            }
          }
        }}
        onTouchCancel={() => {
          lookTouchIdRef.current = null;
          editorTouchIdRef.current = null;
          pinchDistRef.current = null;
          if (screen === 'editor') engineRef.current?.onEditorPointerUp();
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
      {screen === 'playing' && !workbenchOpen && (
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
          {/* Top-Left: Compact Mission Card + Unboxed Inline Telemetry */}
          <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 max-w-[168px] sm:max-w-[270px]">
            <div className="bg-black/60 border border-stone-600/80 rounded-sm px-2.5 py-1.5 shadow-md">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-stone-100 leading-tight">
                <span className="text-amber-400 font-black">!</span>
                <span>{hud.isNight ? 'Sobreviva à noite' : 'Sobreviva na cidade'}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-stone-300 mt-0.5 leading-tight">
                <span className="inline-block w-2.5 h-2.5 border border-stone-400 shrink-0" />
                <span className="truncate">
                  {hud.nearWorkbench ? 'Use a Bancada (E)' : 'Explore e encontre abrigo'}
                </span>
              </div>
            </div>

            <div className="px-0.5 text-[11px] font-mono-hud text-stone-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleTimePreset()}
                className={`pointer-events-auto cursor-pointer hover:underline ${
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
          </div>

          {/* Top-Right: Fullscreen + Editor + Audio Toggle + Minimap + Gameplay Zoom +/- */}
          <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-1.5">
            <div className="flex items-start gap-1.5">
              <button
                onClick={handleToggleFullscreen}
                className="pointer-events-auto bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm p-2 text-stone-100 cursor-pointer"
                title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia mobile'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4 text-amber-300" /> : <Maximize2 className="w-4 h-4 text-stone-200" />}
              </button>

              <button
                onClick={handleOpenEditor}
                className="pointer-events-auto bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm p-2 text-sky-300 cursor-pointer"
                title="Editor de Mapa"
              >
                <Pencil className="w-4 h-4" />
              </button>

              <button
                onClick={handleToggleMute}
                className="pointer-events-auto bg-black/55 hover:bg-black/80 border border-stone-600/80 rounded-sm p-2 text-stone-100 cursor-pointer"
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
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.adjustGameplayZoom(7);
                }}
                onClick={() => engineRef.current?.adjustGameplayZoom(7)}
                className="bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-2 py-1 text-stone-200 flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
                title="Diminuir Zoom (FOV mais aberto)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
                <span>-</span>
              </button>
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.resetGameplayZoom();
                }}
                onClick={() => engineRef.current?.resetGameplayZoom()}
                className="bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-1.5 py-1 text-stone-300 text-[10px] font-mono-hud cursor-pointer"
                title="Resetar Zoom"
              >
                1x
              </button>
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.adjustGameplayZoom(-7);
                }}
                onClick={() => engineRef.current?.adjustGameplayZoom(-7)}
                className="bg-black/60 hover:bg-black/85 border border-stone-600/80 rounded-sm px-2 py-1 text-stone-200 flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
                title="Aumentar Zoom"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>+</span>
              </button>
            </div>
          </div>

          {/* Threat Alert */}
          {hud.threatAlert && !banner && (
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

          {/* Workbench Contextual Button */}
          {hud.nearWorkbench && !workbenchOpen && (
            <div className="fixed bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 pointer-events-auto">
              <button
                onClick={() => engineRef.current?.setModalOpen(true)}
                className="bg-emerald-700 hover:bg-emerald-600 border-2 border-emerald-300 text-white px-3.5 py-1.5 rounded-sm font-semibold text-xs sm:text-sm flex items-center gap-1.5 shadow-xl cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                Bancada (E)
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
              {/* Slot 1: Carabina M4 (Reload tap) */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.triggerReload();
                }}
                onClick={() => engineRef.current?.triggerReload()}
                className="relative w-10 h-10 sm:w-11 sm:h-11 bg-stone-800 border-2 border-stone-200 flex flex-col items-center justify-center text-stone-100 cursor-pointer"
                title="Carabina M4 · Toque para Recarregar (R)"
              >
                <RotateCw className={`w-4 h-4 ${hud.reloading ? 'text-amber-400 animate-spin' : 'text-stone-100'}`} />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">M4·N{hud.weaponLevel}</span>
                <div
                  className="absolute bottom-0.5 left-1 right-1 h-0.5 bg-emerald-400"
                  style={{ width: `${Math.max(8, (hud.ammoClip / Math.max(1, hud.maxClip)) * 80)}%` }}
                />
              </button>

              {/* Slot 2: Empurrar (Melee Bash V) */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.meleeBash();
                }}
                onClick={() => engineRef.current?.meleeBash()}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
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
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.throwGrenade();
                }}
                onClick={() => engineRef.current?.throwGrenade()}
                className="relative w-10 h-10 sm:w-11 sm:h-11 bg-stone-800/90 hover:bg-stone-700 border border-stone-600 flex flex-col items-center justify-center text-lime-300 cursor-pointer"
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
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.toggleFlashlight();
                }}
                onClick={() => engineRef.current?.toggleFlashlight()}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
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
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.toggleAds();
                }}
                onClick={() => engineRef.current?.toggleAds()}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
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
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.toggleSprint();
                }}
                onClick={() => engineRef.current?.toggleSprint()}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 border flex flex-col items-center justify-center cursor-pointer ${
                  hud.sprinting
                    ? 'bg-sky-700/90 border-sky-300 text-white'
                    : 'bg-stone-800/90 border-stone-600 text-stone-200 hover:bg-stone-700'
                }`}
                title="Correr (Shift)"
              >
                <Zap className="w-4 h-4" />
                <span className="text-[8px] font-mono-hud font-bold mt-0.5">COR</span>
              </button>
            </div>
          </div>

          {/* Mobile Left: Single Clean Virtual Joystick */}
          <div
            ref={joystickZoneRef}
            className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white/10 border-2 border-white/30 flex items-center justify-center pointer-events-auto lg:opacity-65"
            onTouchStart={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (joystickTouchIdRef.current === null && e.changedTouches.length > 0) {
                const t = e.changedTouches[0];
                joystickTouchIdRef.current = t.identifier;
                updateJoystick(t.clientX, t.clientY);
              }
            }}
            onTouchMove={(e) => {
              e.preventDefault();
              e.stopPropagation();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joystickTouchIdRef.current) {
                  updateJoystick(t.clientX, t.clientY);
                  break;
                }
              }
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
                  resetJoystick();
                  break;
                }
              }
            }}
            onTouchCancel={resetJoystick}
          >
            <div
              ref={joystickKnobRef}
              className="w-12 h-12 rounded-full bg-white/50 border border-white/80 pointer-events-none shadow-md"
            />
          </div>

          {/* Mobile Right: ONLY 2 Clean Action Buttons (Jump + Shoot) + Clean Ammo Counter */}
          <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 flex flex-col items-end gap-3 pointer-events-auto">
            {/* Jump Button */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.jump();
              }}
              onClick={() => engineRef.current?.jump()}
              className="w-14 h-14 rounded-full bg-white/15 hover:bg-white/25 border-2 border-white/40 flex flex-col items-center justify-center text-white cursor-pointer active:scale-95 shadow-lg lg:opacity-75"
              title="Pular (Espaço)"
            >
              <span className="text-xs font-bold tracking-wide">PULAR</span>
            </button>

            <div className="flex items-end gap-3">
              {/* Compact Ammo Readout (tap to reload) */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.triggerReload();
                }}
                onClick={() => engineRef.current?.triggerReload()}
                className="text-right font-mono-hud drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] cursor-pointer pb-1"
                title="Recarregar (R)"
              >
                <div className="flex items-baseline justify-end gap-1">
                  <span className="text-xl sm:text-2xl font-bold text-white">{hud.ammoClip}</span>
                  <span className="text-xs sm:text-sm text-stone-300">/ {hud.ammoReserve}</span>
                </div>
                {hud.reloading && <div className="text-[10px] font-bold text-amber-300">Recarregando...</div>}
              </button>

              {/* Shoot Button */}
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (engineRef.current) {
                    engineRef.current.input.isShooting = true;
                    engineRef.current.shootWeapon();
                  }
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                onTouchCancel={() => {
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                onMouseDown={() => {
                  if (engineRef.current) {
                    engineRef.current.input.isShooting = true;
                    engineRef.current.shootWeapon();
                  }
                }}
                onMouseUp={() => {
                  if (engineRef.current) engineRef.current.input.isShooting = false;
                }}
                className="w-20 h-20 rounded-full bg-white/20 hover:bg-red-700/70 active:bg-red-600/80 border-2 border-white/60 flex flex-col items-center justify-center text-white shadow-xl cursor-pointer active:scale-95 lg:opacity-80"
                title="Atirar (Click)"
              >
                <Flame className="w-7 h-7 text-amber-200" />
                <span className="text-[10px] font-bold tracking-wider mt-0.5">ATIRAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workbench Modal */}
      {workbenchOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-stone-900 border-2 border-amber-500 rounded-xl max-w-md w-full p-5 text-stone-100 shadow-2xl">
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
                  <div className="font-semibold text-sky-300">Melhorar Carabina M4 (Nível {hud.weaponLevel})</div>
                  <div className="text-xs text-stone-400">+22% Dano e +5 Capacidade do Pente</div>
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

      {/* Start Menu */}
      {screen === 'start' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-4">
          <div className="bg-stone-900/95 border border-stone-700 rounded-xl max-w-lg w-full p-5 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-mono-hud text-amber-400 tracking-wider uppercase">
                Zona de Quarentena · Mundo Aberto 3D
              </div>
              <button
                onClick={handleToggleFullscreen}
                className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-[11px] font-semibold text-stone-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Tela cheia mobile"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-amber-300" /> : <Maximize2 className="w-3.5 h-3.5 text-sky-300" />}
                <span>{isFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}</span>
              </button>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-stone-100 leading-tight mb-3">
              BlockCraft: Dead City
            </h1>
            <p className="text-stone-300 text-sm leading-relaxed mb-4">
              Explore uma cidade devastada com torres biohazard, viaduto, igreja gótica em ruínas, casas invadidas por vegetação e carros enferrujados. Sobreviva ao vento cortante, à escuridão e às hordas letais.
            </p>

            <div className="bg-stone-950/80 border border-stone-800 rounded-lg p-3.5 mb-5 text-xs text-stone-300 space-y-1.5">
              <div className="font-semibold text-amber-300">Guia de Sobrevivência</div>
              <div>· Tiros atraem infectados próximos — mire na cabeça para abates críticos.</div>
              <div>· No celular: use o analógico esquerdo, deslize a tela para mirar e toque em Tela Cheia para melhor visão.</div>
              <div>· No PC: WASD mover, Click atirar, R recarregar, V empurrar, G granada, F lanterna, Q mirar, Scroll zoom.</div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={handleStartGame}
                className="flex-1 py-3 px-4 rounded-lg bg-red-700 hover:bg-red-600 border border-red-400 text-white font-display font-bold text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                Entrar na Cidade
              </button>
              <button
                onClick={handleOpenEditor}
                className="py-3 px-4 rounded-lg bg-stone-800 hover:bg-stone-700 border border-sky-500/80 text-sky-200 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <MapIcon className="w-4 h-4 text-sky-400" />
                Editor de Mapa
              </button>
              <button
                onClick={() => {
                  engineRef.current?.generateRandomCity();
                  handleStartGame();
                }}
                className="py-3 px-4 rounded-lg bg-indigo-800 hover:bg-indigo-700 border border-indigo-400 text-indigo-100 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                title="Gerar uma nova cidade procedural e jogar imediatamente"
              >
                <Wand2 className="w-4 h-4 text-indigo-300" />
                Mapa Aleatório
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive 3D City Map Editor HUD */}
      {screen === 'editor' && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          {/* Top Editor Bar */}
          <div className="fixed top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
            <div className="flex flex-wrap items-center gap-1.5 bg-stone-950/92 border border-stone-700 rounded-lg px-2 py-1.5 shadow-xl">
              <button
                onClick={handleExitEditorToStart}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap"
              >
                Voltar
              </button>

              <button
                onClick={() => engineRef.current?.undoEditor()}
                disabled={!editorState.canUndo}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 disabled:opacity-40 border border-stone-600 text-xs font-semibold text-stone-100 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Desfazer (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Desfazer</span>
              </button>

              <button
                onClick={handleCycleSnap}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-mono-hud font-semibold text-sky-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Alternar encaixe na grade"
              >
                <Grid className="w-3.5 h-3.5" />
                <span>{editorState.gridSnap > 0 ? `Grade ${editorState.gridSnap}m` : 'Livre'}</span>
              </button>

              <span className="px-2 text-[11px] font-mono-hud text-stone-400 whitespace-nowrap">
                {editorState.itemCount} itens
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-stone-950/92 border border-stone-700 rounded-lg px-2 py-1.5 shadow-xl">
              <button
                onClick={handleGenerateRandomCity}
                className="px-2.5 py-1.5 rounded bg-indigo-700 hover:bg-indigo-600 border border-indigo-400 text-xs font-bold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Gerar cidade automaticamente (pode desfazer com Ctrl+Z)"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Gerar Mapa</span>
              </button>

              <button
                onClick={() => {
                  if (confirmAction === 'clear') {
                    engineRef.current?.clearCityToEmpty();
                    setConfirmAction(null);
                    showEditorToast('Terreno limpo — pronto para planejar do zero');
                  } else {
                    setConfirmAction('clear');
                  }
                }}
                className={`px-2.5 py-1.5 rounded border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  confirmAction === 'clear'
                    ? 'bg-red-700 border-red-400 text-white'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-stone-200'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{confirmAction === 'clear' ? 'Confirmar Limpar?' : 'Limpar'}</span>
              </button>

              <button
                onClick={() => {
                  if (confirmAction === 'reset') {
                    engineRef.current?.resetCityToDefault();
                    setConfirmAction(null);
                    showEditorToast('Cidade padrão restaurada');
                  } else {
                    setConfirmAction('reset');
                  }
                }}
                className={`px-2.5 py-1.5 rounded border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  confirmAction === 'reset'
                    ? 'bg-amber-700 border-amber-400 text-white'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-stone-200'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{confirmAction === 'reset' ? 'Confirmar Padrão?' : 'Padrão'}</span>
              </button>

              <button
                onClick={handleExportMap}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Exportar mapa JSON"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Exportar</span>
              </button>

              <button
                onClick={() => importInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Importar mapa JSON"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Importar</span>
              </button>

              <button
                onClick={handleToggleFullscreen}
                className="px-2 py-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 flex items-center justify-center cursor-pointer"
                title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia mobile'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-amber-300" /> : <Maximize2 className="w-3.5 h-3.5 text-sky-300" />}
              </button>

              <button
                onClick={handlePlayFromEditor}
                className="px-3.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Jogar neste Mapa</span>
              </button>
            </div>
          </div>

          {editorToast && (
            <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-stone-900 border border-amber-400 text-amber-200 text-xs font-semibold px-3 py-1.5 rounded shadow-lg">
              {editorToast}
            </div>
          )}

          {/* Left Compact Tool Strip */}
          <div className="fixed left-2.5 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 bg-stone-950/92 border border-stone-700 rounded-lg p-1.5 pointer-events-auto shadow-xl">
            <button
              onClick={() => engineRef.current?.setEditorTool('place')}
              className={`w-10 h-10 rounded flex flex-col items-center justify-center border text-[9px] font-bold cursor-pointer ${
                editorState.tool === 'place'
                  ? 'bg-emerald-700 border-emerald-400 text-white'
                  : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
              }`}
              title="Colocar item selecionado"
            >
              <Hammer className="w-4 h-4" />
              <span>Criar</span>
            </button>

            <button
              onClick={() => engineRef.current?.setEditorTool('select')}
              className={`w-10 h-10 rounded flex flex-col items-center justify-center border text-[9px] font-bold cursor-pointer ${
                editorState.tool === 'select'
                  ? 'bg-sky-700 border-sky-400 text-white'
                  : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
              }`}
              title="Selecionar e mover item"
            >
              <MousePointer2 className="w-4 h-4" />
              <span>Mover</span>
            </button>

            <button
              onClick={() => engineRef.current?.setEditorTool('erase')}
              className={`w-10 h-10 rounded flex flex-col items-center justify-center border text-[9px] font-bold cursor-pointer ${
                editorState.tool === 'erase'
                  ? 'bg-red-700 border-red-400 text-white'
                  : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
              }`}
              title="Apagar itens"
            >
              <Eraser className="w-4 h-4" />
              <span>Apagar</span>
            </button>

            <button
              onClick={() => engineRef.current?.setEditorTool('pan')}
              className={`w-10 h-10 rounded flex flex-col items-center justify-center border text-[9px] font-bold cursor-pointer ${
                editorState.tool === 'pan'
                  ? 'bg-amber-700 border-amber-400 text-white'
                  : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
              }`}
              title="Arrastar câmera (ou use WASD / Botão Direito para girar)"
            >
              <Move className="w-4 h-4" />
              <span>Câmera</span>
            </button>

            <button
              onClick={() => engineRef.current?.setEditorTool('zoom')}
              className={`w-10 h-10 rounded flex flex-col items-center justify-center border text-[9px] font-bold cursor-pointer ${
                editorState.tool === 'zoom'
                  ? 'bg-indigo-700 border-indigo-400 text-white'
                  : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
              }`}
              title="Modo Zoom: arraste para cima para aumentar ou para baixo para diminuir"
            >
              <ZoomIn className="w-4 h-4" />
              <span>Zoom</span>
            </button>

            <div className="h-px bg-stone-700 my-0.5" />

            <button
              onClick={() => engineRef.current?.rotateEditorPreview()}
              className="w-10 h-10 rounded bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 flex flex-col items-center justify-center text-[9px] font-mono-hud font-bold cursor-pointer"
              title="Girar peça 90° (R)"
            >
              <RotateCw className="w-4 h-4" />
              <span>{editorState.rotationDeg}°</span>
            </button>

            <button
              onMouseDown={() => startZoomHold(-10)}
              onMouseUp={stopZoomHold}
              onMouseLeave={stopZoomHold}
              onTouchStart={(e) => {
                e.preventDefault();
                startZoomHold(-10);
              }}
              onTouchEnd={stopZoomHold}
              onTouchCancel={stopZoomHold}
              className="w-10 h-8 rounded bg-stone-800 hover:bg-stone-700 border border-stone-700 text-emerald-300 flex items-center justify-center cursor-pointer"
              title="Aumentar Zoom (+)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="text-[9px] font-mono-hud text-center text-stone-300 leading-none">
              {editorState.zoomPct}%
            </div>

            <button
              onMouseDown={() => startZoomHold(10)}
              onMouseUp={stopZoomHold}
              onMouseLeave={stopZoomHold}
              onTouchStart={(e) => {
                e.preventDefault();
                startZoomHold(10);
              }}
              onTouchEnd={stopZoomHold}
              onTouchCancel={stopZoomHold}
              className="w-10 h-8 rounded bg-stone-800 hover:bg-stone-700 border border-stone-700 text-sky-300 flex items-center justify-center cursor-pointer"
              title="Diminuir Zoom (-)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              onClick={() => engineRef.current?.editorRotateCamera(Math.PI / 4)}
              className="w-10 h-8 rounded bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
              title="Girar ângulo da câmera"
            >
              <Compass className="w-4 h-4" />
            </button>
          </div>

          {/* Selected Placed Item Inspector */}
          {editorState.selectedPlacedItem && (
            <div className="fixed right-3 bottom-44 sm:bottom-40 bg-stone-950/95 border border-amber-400/80 rounded-lg p-3 w-56 pointer-events-auto shadow-2xl">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-amber-300">Item Selecionado</div>
              <div className="text-sm font-bold text-stone-100 mt-0.5 truncate">
                {MAP_CATALOG.find((c) => c.type === editorState.selectedPlacedItem?.type)?.label ??
                  editorState.selectedPlacedItem.type}
              </div>
              <div className="text-[11px] font-mono-hud text-stone-400 mt-0.5">
                X: {Math.round(editorState.selectedPlacedItem.x)}m · Z: {Math.round(editorState.selectedPlacedItem.z)}m
              </div>
              <div className="flex gap-1.5 mt-2.5">
                <button
                  onClick={() => engineRef.current?.rotateSelectedMapItem()}
                  className="flex-1 py-1.5 px-2 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-stone-100 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                  Girar
                </button>
                <button
                  onClick={() => engineRef.current?.deleteSelectedMapItem()}
                  className="flex-1 py-1.5 px-2 rounded bg-red-900/80 hover:bg-red-800 border border-red-500 text-xs font-semibold text-red-100 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Apagar
                </button>
              </div>
            </div>
          )}

          {/* Bottom Collapsible Asset Palette Dock */}
          <div className="fixed bottom-2.5 left-2.5 right-2.5 pointer-events-auto">
            <div className="bg-stone-950/94 border border-stone-700 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-stone-800 px-2 py-1.5 gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {EDITOR_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setEditorCategory(cat.id);
                        setPaletteOpen(true);
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        editorCategory === cat.id
                          ? 'bg-emerald-700 text-white border border-emerald-400'
                          : 'bg-stone-800/90 hover:bg-stone-700 text-stone-300 border border-stone-700'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden lg:inline text-[11px] text-stone-400 whitespace-nowrap">
                    WASD mover · Botão dir. orbitar · R girar
                  </span>
                  <button
                    onClick={() => setPaletteOpen((v) => !v)}
                    className="p-1.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 cursor-pointer"
                    title={paletteOpen ? 'Recolher catálogo' : 'Expandir catálogo'}
                  >
                    {paletteOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {paletteOpen && (
                <div className="flex items-center gap-2 p-2 overflow-x-auto">
                  {MAP_CATALOG.filter((item) => item.category === editorCategory).map((item) => {
                    const selected =
                      editorState.tool === 'place' && editorState.selectedCatalogType === item.type;
                    return (
                      <button
                        key={item.type}
                        onClick={() => engineRef.current?.setSelectedCatalogType(item.type)}
                        className={`shrink-0 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer min-w-[118px] ${
                          selected
                            ? 'bg-emerald-900/70 border-emerald-400 text-white'
                            : 'bg-stone-900 hover:bg-stone-800 border-stone-700 text-stone-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/40 shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-xs font-semibold whitespace-nowrap">{item.label}</span>
                        </div>
                        <div className="text-[10px] font-mono-hud text-stone-400 mt-1 whitespace-nowrap">
                          {item.w}×{item.d}m {item.paintable ? '· Pintável' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {screen === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-red-950/85 p-4">
          <div className="bg-stone-900 border-2 border-red-600 rounded-xl max-w-md w-full p-6 text-center shadow-2xl">
            <Skull className="w-10 h-10 text-red-500 mx-auto mb-2" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-red-400 mb-2">Você Não Sobreviveu</h2>
            <p className="text-stone-300 text-sm mb-6">{gameOverInfo.reason}</p>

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

            <button
              onClick={handleStartGame}
              className="w-full py-3.5 px-6 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 text-white font-display font-bold text-base cursor-pointer"
            >
              Renascer na Cidade
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
