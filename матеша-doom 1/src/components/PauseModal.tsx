import React from 'react';
import { Play, RotateCcw, Users } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

const CONTROLS_LIST: { key: string; desc: string }[] = [
  { key: 'ПКМ', desc: 'Движение / атака цели' },
  { key: 'Q W E R', desc: 'Способности героя' },
  { key: '1 2 3 4', desc: 'Прокачка способности' },
  { key: 'B', desc: 'Лавка артефактов' },
  { key: 'Tab', desc: 'Таблица счёта 5 на 5' },
  { key: 'Пробел', desc: 'Центр на герое' },
  { key: 'Y', desc: 'Привязка камеры' },
  { key: 'СКМ / Края', desc: 'Обзор карты' },
];

export const PauseModal: React.FC<PauseModalProps> = ({ onResume, onRestart, onQuitToTitle }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
      <div className="dota-panel w-full max-w-md rounded-sm overflow-hidden">
        {/* Top bronze accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />

        <div className="p-6 text-center">
          <div className="text-[11px] tracking-[0.22em] text-amber-300/85 mb-1">
            МАТЧ ПРИОСТАНОВЛЕН
          </div>
          <h2 className="font-display text-3xl text-stone-100 dota-title-shadow tracking-wider">
            ПАУЗА
          </h2>

          <div className="dota-divider my-5" />

          {/* Actions */}
          <div className="flex flex-col gap-2.5">
            <button
              onClick={onResume}
              className="dota-play-btn py-3 px-5 rounded-[2px] font-display text-base tracking-[0.12em] cursor-pointer flex items-center justify-center gap-2 transition-transform active:scale-[0.985]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ПРОДОЛЖИТЬ</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={onRestart}
                className="dota-slot hover:border-amber-400/60 py-2.5 px-3 rounded-[2px] text-sm font-semibold text-stone-100 cursor-pointer flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-amber-400" />
                <span>Заново</span>
              </button>
              <button
                onClick={onQuitToTitle}
                className="dota-slot hover:border-amber-400/60 py-2.5 px-3 rounded-[2px] text-sm font-semibold text-stone-100 cursor-pointer flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-sky-400" />
                <span>Герои</span>
              </button>
            </div>
          </div>

          <div className="dota-divider my-5" />

          {/* Compact Controls Legend */}
          <div className="text-left">
            <div className="text-[11px] font-display tracking-[0.14em] text-stone-400 mb-2.5 text-center">
              УПРАВЛЕНИЕ
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {CONTROLS_LIST.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-2 py-0.5 border-b border-stone-800/70">
                  <span className="font-mono-tabular font-bold text-amber-300 whitespace-nowrap">
                    {c.key}
                  </span>
                  <span className="text-stone-300 text-right truncate">{c.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
