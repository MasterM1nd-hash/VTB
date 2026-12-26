import type { HudSnapshot, KeyId } from '../game/types';
import { DVINA_EXIT_BEACON, KEY_LABELS } from '../game/types';

interface HudOverlayProps {
  snap: HudSnapshot;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onTogglePhone: () => void;
}

const KEY_ORDER: KeyId[] = ['luchesa_key', 'bayonet_seal', 'ratusha_key'];

function MiniMap({ snap }: { snap: HudSnapshot }) {
  // Each chapter spans roughly x in [-36, 36], z in [-62, 54]
  const mapX = (wx: number) => ((wx + 36) / 72) * 86;
  const mapY = (wz: number) => ((wz + 62) / 116) * 116;
  const px = Math.max(4, Math.min(82, mapX(snap.playerX)));
  const py = Math.max(4, Math.min(112, mapY(snap.playerZ)));
  const deg = (-snap.playerYaw * 180) / Math.PI;

  const hasTunnel = snap.chapterId !== 'dvina';
  const targetX = hasTunnel ? mapX(0) : mapX(DVINA_EXIT_BEACON.x);
  const targetY = hasTunnel ? mapY(snap.chapterId === 'tri_shtyka' ? -57 : -53) : mapY(DVINA_EXIT_BEACON.z);

  return (
    <div
      className="relative w-[86px] h-[116px] bg-[#080a0c]/88 border border-[#d6d2c8]/18 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle chapter layout tint */}
      <div className="absolute inset-0 bg-[#14171a]/65" />
      {hasTunnel && (
        <div className="absolute left-[38%] right-[38%] top-0 h-[18%] bg-[#2c301e]/75 border-x border-b border-[#5b633c]/40" />
      )}
      {/* Exit / tunnel target marker */}
      <div
        className={`absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] ${
          hasTunnel ? 'bg-[#a9b37c]' : 'rounded-full bg-[#e6bd6b]'
        }`}
        style={{ left: targetX, top: targetY }}
      />
      {/* Player heading arrow */}
      <svg
        viewBox="0 0 12 12"
        className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px]"
        style={{ left: px, top: py, transform: `rotate(${deg}deg)` }}
      >
        <polygon points="6,1 10.5,11 6,8.2 1.5,11" fill="#dedad0" />
      </svg>
    </div>
  );
}

export function HudOverlay({ snap, onPause, onRestart, onToggleMute, onTogglePhone }: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (snap.ghostHp / snap.maxHp) * 100));
  const lowHpOpacity = snap.hp < 40 ? ((40 - snap.hp) / 40) * 0.62 : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Damage / low-HP peripheral vignette */}
      {(snap.damagePulse > 0.02 || lowHpOpacity > 0.02) && (
        <div
          className="fixed inset-0 blood-vignette pointer-events-none"
          style={{ opacity: Math.min(0.95, Math.max(lowHpOpacity, snap.damagePulse * 0.82)) }}
        />
      )}

      {/* Center reticle & contextual E prompt */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div
          className={`w-1.5 h-1.5 rounded-full transition-transform ${
            snap.prompt ? 'bg-[#d9782e] scale-150' : 'bg-[#d8d4ca]/72'
          }`}
        />
        {snap.prompt && (
          <div className="mt-4 px-3 py-1.5 bg-[#090b0d]/92 border border-[#d6d2c8]/22 flex items-center gap-2 text-xs text-[#dfdacf] whitespace-nowrap">
            {snap.prompt.sublabel && (
              <span className="font-mono-tech font-semibold text-[#d9782e]">
                [{snap.prompt.sublabel}]
              </span>
            )}
            <span>{snap.prompt.label}</span>
          </div>
        )}
      </div>

      {/* Top-left: Chapter label, name & bleak single-line objective */}
      <div className="fixed top-4 left-4 md:top-5 md:left-6 max-w-[60vw] md:max-w-md hud-text-shadow">
        <div className="text-[10px] font-mono-tech uppercase tracking-[0.2em] text-[#9c9990]">
          {snap.chapterLabel}
        </div>
        <div className="font-display text-lg md:text-2xl tracking-wide text-[#e2ded4] leading-tight">
          {snap.chapterName}
        </div>
        <div className="text-[11px] md:text-xs text-[#aaa69b]/90 mt-0.5 leading-snug">
          {snap.objective}
        </div>
      </div>

      {/* Top-right: utility buttons + SMS trigger + chapter minimap */}
      <div className="fixed top-4 right-4 md:top-5 md:right-6 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePhone();
            }}
            aria-label="Открыть телефон SMS"
            className={`pointer-events-auto h-9 px-2.5 flex items-center gap-1.5 bg-[#090b0d]/88 border text-[11px] font-mono-tech cursor-pointer ${
              snap.unreadSms
                ? 'border-[#d9782e] text-[#f0a55e]'
                : 'border-[#d6d2c8]/20 text-[#cfc9bd] hover:border-[#d9782e]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="6" y="2" width="12" height="20" rx="1.5" />
              <line x1="10" y1="18" x2="14" y2="18" />
            </svg>
            <span className="hidden sm:inline">{snap.unreadSms ? 'SMS · TAB' : 'TAB'}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={snap.muted ? 'Включить звук' : 'Выключить звук'}
            className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-[#090b0d]/88 border border-[#d6d2c8]/20 text-[#d6d2c8] hover:border-[#d9782e] cursor-pointer"
          >
            {snap.muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M23 9l-6 6M17 9l6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              </svg>
            )}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Начать заново"
            className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-[#090b0d]/88 border border-[#d6d2c8]/20 text-[#d6d2c8] hover:border-[#d9782e] cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Пауза"
            className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-[#090b0d]/88 border border-[#d6d2c8]/20 text-[#d6d2c8] hover:border-[#d9782e] cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 5v14M16 5v14" />
            </svg>
          </button>
        </div>
        <div className="hidden sm:block">
          <MiniMap snap={snap} />
        </div>
      </div>

      {/* Transient toast message */}
      {snap.toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#090b0d]/92 border border-[#d9782e]/42 text-xs md:text-sm text-[#e3ded3] whitespace-nowrap max-w-[90vw] truncate">
          {snap.toast}
        </div>
      )}

      {/* Bottom-left: Health (trailing ghost bar), Stamina & Flashlight */}
      <div className="fixed bottom-4 left-3 sm:left-4 md:bottom-6 md:left-6 w-36 sm:w-48 md:w-60 space-y-1.5 sm:space-y-2 hud-text-shadow">
        <div>
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[10px] font-mono-tech uppercase tracking-widest text-[#9d9990]">
              Здоровье
            </span>
            <span className="font-display text-xl sm:text-2xl leading-none tabular-nums text-[#e2ded4]">
              {snap.hp}
            </span>
          </div>
          <div className="relative h-2.5 bg-[#0f1114]/92 border border-[#d6d2c8]/20 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#c96f2e]/65 transition-all duration-150"
              style={{ width: `${ghostPct}%` }}
            />
            <div
              className={`absolute inset-y-0 left-0 ${
                snap.hp < 35 ? 'bg-[#b82020]' : 'bg-[#8a2323]'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-[9px] sm:text-[10px] font-mono-tech text-[#b4b0a5]">
          <div className="flex-1">
            <div className="flex justify-between mb-0.5">
              <span>БЕГ</span>
              <span className="tabular-nums">{snap.stamina}</span>
            </div>
            <div className="h-1 bg-[#0f1114]/92">
              <div className="h-full bg-[#b6b2a6]" style={{ width: `${snap.stamina}%` }} />
            </div>
          </div>
          <div className="flex-1">
            <div className="flex justify-between mb-0.5">
              <span>СВЕТ</span>
              <span className="tabular-nums">
                {snap.flashlightOn ? `${snap.battery}%` : 'ВЫКЛ'}
              </span>
            </div>
            <div className="h-1 bg-[#0f1114]/92">
              <div
                className={`h-full ${snap.flashlightOn ? 'bg-[#c9953c]' : 'bg-[#46494f]'}`}
                style={{ width: `${snap.battery}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-right: Keys, syringes, active weapon & ammo */}
      <div className="fixed bottom-4 right-3 sm:right-4 md:bottom-6 md:right-6 flex flex-col items-end gap-1.5 sm:gap-2 hud-text-shadow">
        {snap.keys.length > 0 && (
          <div className="flex items-center gap-2 text-[11px] text-[#cfa242]">
            {KEY_ORDER.filter((k) => snap.keys.includes(k)).map((k) => (
              <span key={k} className="inline-flex items-center gap-1" title={KEY_LABELS[k]}>
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="8" cy="12" r="4" />
                  <path d="M12 12h9M18 12v3M15 12v2" />
                </svg>
                <span className="hidden md:inline">{KEY_LABELS[k]}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2.5 sm:gap-4">
          <div className="text-right">
            <div className="text-[9px] sm:text-[10px] font-mono-tech text-[#9d9990] uppercase">Шприцы</div>
            <div className="font-display text-xl sm:text-2xl leading-none tabular-nums text-[#e2ded4]">
              {snap.medkits}
            </div>
          </div>

          <div className="text-right min-w-[74px] sm:min-w-[100px]">
            <div className="text-[9px] sm:text-[10px] font-mono-tech text-[#9d9990] uppercase">
              {snap.weapon === 'pistol' && snap.hasPistol
                ? snap.reloading
                  ? 'ЗАРЯДКА...'
                  : 'ПМ 9мм [2]'
                : snap.hasPipe
                ? 'ТРУБА [1]'
                : 'РУКИ'}
            </div>
            <div className="font-display text-xl sm:text-2xl leading-none tabular-nums text-[#e2ded4]">
              {snap.weapon === 'pistol' && snap.hasPistol
                ? `${snap.magAmmo} / ${snap.reserveAmmo}`
                : snap.hasPipe
                ? '∞'
                : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
