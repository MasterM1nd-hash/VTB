interface TitleScreenProps {
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function TitleScreen({ onStart, muted, onToggleMute }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Heavy depressive slate-black gradient scrim matching storm night atmosphere */}
      <div
        className="fixed inset-0 pointer-events-none -z-10"
        style={{
          background:
            'linear-gradient(96deg, rgba(6,7,9,0.92) 0%, rgba(7,9,11,0.58) 48%, rgba(6,7,9,0.22) 100%)',
        }}
      />

      {/* Top corner mute control */}
      <div className="flex items-start justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          className="pointer-events-auto w-10 h-10 flex items-center justify-center border border-[#d6d2c8]/22 bg-[#090b0d]/90 text-[#d6d2c8] hover:border-[#b84a32] hover:text-[#b84a32] transition-colors cursor-pointer"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M23 9l-6 6M17 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M19 5a9 9 0 0 1 0 14" />
            </svg>
          )}
        </button>
      </div>

      {/* Main bleak title lockup */}
      <div className="max-w-xl my-auto">
        <svg
          viewBox="0 0 560 132"
          className="w-full max-w-[520px] h-auto mb-5"
          role="img"
          aria-label="ВИТЕБСК: 03:14"
        >
          {/* Minimalist weathered silhouette of Three Bayonets */}
          <g fill="#7d7a72" opacity="0.92">
            <polygon points="10,92 16,18 22,92" />
            <polygon points="24,92 29,8 34,92" fill="#9c988e" />
            <polygon points="36,92 41,22 47,92" />
            <rect x="6" y="92" width="46" height="5" fill="#464540" />
          </g>
          <text
            x="68"
            y="68"
            fill="#d8d4ca"
            fontFamily="Oswald, sans-serif"
            fontSize="66"
            fontWeight="700"
            letterSpacing="4"
          >
            ВИТЕБСК
          </text>
          <line x1="68" y1="81" x2="536" y2="81" stroke="#d8d4ca" strokeOpacity="0.22" strokeWidth="1.5" />
          <text
            x="69"
            y="112"
            fill="#c92922"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="28"
            fontWeight="600"
            letterSpacing="7"
          >
            03:14
          </text>
          <text
            x="208"
            y="110"
            fill="#8d8a82"
            fontFamily="Manrope, sans-serif"
            fontSize="12.5"
            fontWeight="600"
            letterSpacing="1.6"
          >
            ЛУЧЁСА · ТРИ ШТЫКА · РАТУША · ДВИНА
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-4 mt-2">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="pointer-events-auto px-9 py-3.5 bg-[#8f2a22] text-[#e6e1d6] border border-[#b8463c]/55 font-display text-xl font-semibold tracking-wider uppercase hover:bg-[#a83329] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8d4ca] transition-colors cursor-pointer"
          >
            Войти в 03:14
          </button>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div className="text-[11px] sm:text-xs text-[#8f8c84]/85 font-mono-tech tracking-wide hud-text-shadow leading-relaxed">
        <span>WASD Движение · Мышь / ← → Обзор · F Фонарик · Tab Телефон/SMS · E Взаимодействие · ЛКМ / Пробел Удар · R Перезарядка · H Шприц · P Пауза</span>
      </div>
    </div>
  );
}
