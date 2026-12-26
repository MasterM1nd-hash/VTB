import { useEffect, useRef, useState } from 'react';
import { VitebskGameEngine } from './game/engine';
import type { HudSnapshot } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { HudOverlay } from './components/HudOverlay';
import { EndModal, KeypadModal, NoteModal, PauseModal, PhoneModal, TransitionOverlay } from './components/Modals';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  chapterId: 'luchesa',
  chapterLabel: 'ГЛАВА I',
  chapterName: 'Станция Лучёса',
  chapterSubtitle: 'Пустые пути, сырой лес и подземный переход',
  transitionTargetName: '',
  transitionTargetNumber: '',
  transitionProgress: 0,
  hp: 100,
  maxHp: 100,
  ghostHp: 100,
  stamina: 100,
  battery: 100,
  flashlightOn: true,
  weapon: 'pipe',
  hasPipe: false,
  hasPistol: false,
  magAmmo: 8,
  magSize: 8,
  reserveAmmo: 8,
  medkits: 1,
  keys: [],
  reloading: false,
  prompt: null,
  toast: null,
  activeNote: null,
  activeDoorId: null,
  keypadInput: '',
  keypadError: null,
  objective: 'Найдите ключ дежурного у поста ЭЦ на восточной стороне путей',
  smsMessages: [],
  unreadSms: false,
  muted: false,
  pointerLocked: false,
  elapsedSec: 0,
  kills: 0,
  endSnapshot: null,
  damagePulse: 0,
  playerX: 2.2,
  playerZ: 36,
  playerYaw: 0.14,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VitebskGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const engine = new VitebskGameEngine(el, (next) => setSnap(next), autostart);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#07080a]">
      {/* Isolated WebGL canvas container (never re-created on React HUD updates) */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Raw Cry of Fear atmosphere overlays (zero blur, pointer-events-none) */}
      <div className="fixed inset-0 horror-vignette pointer-events-none z-[5]" />
      <div className="fixed inset-0 horror-scanlines pointer-events-none z-[6]" />
      <div className="fixed inset-0 horror-grain pointer-events-none z-[7]" />

      {snap.mode === 'title' && (
        <TitleScreen
          onStart={() => engineRef.current?.startNewGame()}
          muted={snap.muted}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {snap.mode === 'playing' && (
        <HudOverlay
          snap={snap}
          onPause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startNewGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePhone={() => engineRef.current?.togglePhone()}
        />
      )}

      {snap.mode === 'transition' && (
        <TransitionOverlay
          numberLabel={snap.transitionTargetNumber}
          name={snap.transitionTargetName}
          progress={snap.transitionProgress}
        />
      )}

      {snap.mode === 'phone' && (
        <PhoneModal
          messages={snap.smsMessages}
          battery={snap.battery}
          onClose={() => engineRef.current?.resumeGame()}
        />
      )}

      {snap.mode === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.startNewGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {snap.mode === 'note' && snap.activeNote && (
        <NoteModal
          note={snap.activeNote}
          onClose={() => engineRef.current?.closeNote()}
        />
      )}

      {snap.mode === 'keypad' && (
        <KeypadModal
          input={snap.keypadInput}
          error={snap.keypadError}
          onPress={(key) => engineRef.current?.keypadPress(key)}
          onClose={() => engineRef.current?.resumeGame()}
        />
      )}

      {snap.mode === 'gameover' && snap.endSnapshot && (
        <EndModal
          snapshot={snap.endSnapshot}
          onRestart={() => engineRef.current?.startNewGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
