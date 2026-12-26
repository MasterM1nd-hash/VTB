import type { EndSnapshot, NoteDef, SmsMessage } from '../game/types';

function formatTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function TransitionOverlay({
  numberLabel,
  name,
  progress,
}: {
  numberLabel: string;
  name: string;
  progress: number;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black pointer-events-none"
      style={{ opacity: Math.max(0, Math.min(1, progress)) }}
    >
      <div className="text-center px-6" style={{ opacity: progress > 0.72 ? 1 : 0 }}>
        <div className="text-xs font-mono-tech uppercase tracking-[0.3em] text-[#8d8a80] mb-2">
          {numberLabel}
        </div>
        <h2 className="font-display text-4xl md:text-5xl uppercase tracking-wider text-[#dcd8ce]">
          {name}
        </h2>
      </div>
    </div>
  );
}

export function PhoneModal({
  messages,
  battery,
  onClose,
}: {
  messages: SmsMessage[];
  battery: number;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040507]/82 p-4">
      {/* Authentic Sony Ericsson W610i dark bezel + pale green-gray backlit LCD */}
      <div className="w-full max-w-[340px] bg-[#141619] border-2 border-[#383d44] p-4 shadow-2xl">
        <div className="text-center text-[10px] font-mono-tech uppercase tracking-[0.26em] text-[#7c8088] mb-2">
          Sony Ericsson · W610
        </div>

        <div className="bg-[#bcc4ba] text-[#181c17] border-2 border-[#252924] p-4 font-mono-tech min-h-[290px] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold border-b border-[#5b6659] pb-1.5 mb-3">
              <span>03:14</span>
              <span>Входящие ({messages.length})</span>
              <span>{battery}%</span>
            </div>

            <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
              {[...messages].reverse().map((m) => (
                <div key={m.id} className="border-b border-[#7a8478]/60 pb-2.5 last:border-b-0">
                  <div className="flex items-baseline justify-between text-[12px] font-bold mb-1">
                    <span>{m.sender}</span>
                    <span className="text-[10px] opacity-75">{m.time}</span>
                  </div>
                  <p className="text-[12px] leading-snug">{m.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 mt-3 border-t border-[#5b6659] text-[11px] font-bold">
            <span>Сообщения</span>
            <button
              type="button"
              onClick={onClose}
              className="underline cursor-pointer hover:opacity-70"
            >
              Назад [Tab]
            </button>
          </div>
        </div>

        {/* Glowing orange keypad hint matching ref #3 */}
        <div className="mt-4 flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-full border-4 border-[#e07b22] flex items-center justify-center">
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть телефон"
              className="w-4 h-4 rounded-full bg-[#e07b22] cursor-pointer"
            />
          </div>
          <div className="text-[10px] font-mono-tech text-[#d9782e]/90 tracking-widest uppercase">
            Tab / Esc — убрать телефон
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onTitle,
}: {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/82 p-4">
      <div className="w-full max-w-sm bg-[#0f1216] border border-[#d6d2c8]/22 p-7 text-center">
        <h2 className="font-display text-3xl tracking-wider uppercase text-[#e2ded4] mb-6">
          Пауза
        </h2>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="py-3 bg-[#8f2a22] text-[#e6e1d6] font-display text-lg font-semibold tracking-wider uppercase hover:bg-[#a83329] cursor-pointer"
          >
            Продолжить
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="py-2.5 border border-[#d6d2c8]/22 text-[#d6d2c8] text-sm hover:border-[#d9782e] cursor-pointer"
          >
            Начать заново
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="py-2.5 border border-[#d6d2c8]/15 text-[#9c9990] text-sm hover:text-[#e2ded4] cursor-pointer"
          >
            В главное меню
          </button>
        </div>
      </div>
    </div>
  );
}

export function NoteModal({ note, onClose }: { note: NoteDef; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/84 p-4">
      <div className="note-paper w-full max-w-lg p-7 md:p-9 relative">
        <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#584e3d] mb-2">
          {note.location}
        </div>
        <h2 className="font-display text-2xl md:text-3xl text-[#1b1813] mb-4">
          {note.title}
        </h2>
        <div className="space-y-3 text-sm md:text-[15px] leading-relaxed text-[#262119]">
          {note.body.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-7 w-full py-2.5 bg-[#1b1814] text-[#e2dbcc] font-display text-base tracking-wider uppercase hover:bg-[#2e2922] cursor-pointer"
        >
          Закрыть [E / Esc]
        </button>
      </div>
    </div>
  );
}

export function KeypadModal({
  input,
  error,
  onPress,
  onClose,
}: {
  input: string;
  error: string | null;
  onPress: (key: string) => void;
  onClose: () => void;
}) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/84 p-4">
      <div className="w-full max-w-xs bg-[#14171c] border border-[#d6d2c8]/22 p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl tracking-wider uppercase text-[#e2ded4]">
            Кодовый замок
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть замок"
            className="text-xs font-mono-tech text-[#949087] hover:text-[#e2ded4] cursor-pointer"
          >
            [Esc]
          </button>
        </div>

        <div className="bg-[#090a0c] border border-[#d6d2c8]/16 h-14 flex items-center justify-center font-mono-tech text-3xl tracking-[0.45em] text-[#d9362e] mb-2">
          {input.padEnd(4, '–')}
        </div>
        <div className="h-5 text-center text-xs text-[#cf4c4c] mb-3">
          {error || 'Время, когда город замер'}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {digits.map((label) => {
            const action = label === 'C' ? 'clear' : label === 'OK' ? 'enter' : label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onPress(action)}
                className={`h-12 font-mono-tech text-lg font-semibold border cursor-pointer transition-colors ${
                  label === 'OK'
                    ? 'bg-[#264f38] border-[#3d7857] text-[#e6f2eb] hover:bg-[#316649]'
                    : label === 'C'
                    ? 'bg-[#4f2020] border-[#753030] text-[#f2d8d8] hover:bg-[#662828]'
                    : 'bg-[#1f232a] border-[#d6d2c8]/16 text-[#e2ded4] hover:border-[#d9782e]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function EndModal({
  snapshot,
  onRestart,
  onTitle,
}: {
  snapshot: EndSnapshot;
  onRestart: () => void;
  onTitle: () => void;
}) {
  const isWin = snapshot.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040507]/88 p-4">
      <div className="w-full max-w-md bg-[#0e1014] border border-[#d6d2c8]/22 p-8 text-center">
        <div className={`text-xs font-mono-tech uppercase tracking-widest mb-2 ${isWin ? 'text-[#c99e46]' : 'text-[#b83232]'}`}>
          {isWin ? 'Успенская горка · Туман отступил' : `Остановился: ${snapshot.chapterReached}`}
        </div>
        <h2 className="font-display text-4xl tracking-wider uppercase text-[#e2ded4] mb-6">
          {isWin ? 'Вы вышли к реке' : 'Вы остались в 03:14'}
        </h2>

        <div className="grid grid-cols-3 gap-3 py-4 border-y border-[#d6d2c8]/15 mb-6">
          <div>
            <div className="text-[10px] font-mono-tech text-[#949087] uppercase">Время</div>
            <div className="font-display text-2xl tabular-nums text-[#e2ded4]">
              {formatTime(snapshot.clearTimeSec)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono-tech text-[#949087] uppercase">Повержено</div>
            <div className="font-display text-2xl tabular-nums text-[#e2ded4]">
              {snapshot.kills}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono-tech text-[#949087] uppercase">Ключи</div>
            <div className="font-display text-2xl tabular-nums text-[#e2ded4]">
              {snapshot.keysFound}/3
            </div>
          </div>
        </div>

        {isWin && snapshot.bestTimeSec !== null && (
          <div className="text-xs font-mono-tech text-[#a6a296] mb-5">
            Лучшее время: {formatTime(snapshot.bestTimeSec)}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="py-3 bg-[#8f2a22] text-[#e6e1d6] font-display text-lg font-semibold tracking-wider uppercase hover:bg-[#a83329] cursor-pointer"
          >
            {isWin ? 'Пройти снова' : 'Попробовать снова'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="py-2.5 border border-[#d6d2c8]/20 text-[#a6a296] text-sm hover:text-[#e2ded4] cursor-pointer"
          >
            В главное меню
          </button>
        </div>
      </div>
    </div>
  );
}
