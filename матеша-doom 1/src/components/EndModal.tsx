import React from 'react';
import { Trophy, Skull, RotateCcw, Users } from 'lucide-react';
import { HeroHudSummary, HudSnapshot } from '../game/types';
import { HeroEmblem } from './Icons';

interface EndModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onChangeHero: () => void;
}

const TeamTable: React.FC<{
  title: string;
  team: 'radiant' | 'dire';
  heroes: HeroHudSummary[];
  mvpId: string | null;
}> = ({ title, team, heroes, mvpId }) => {
  const isRad = team === 'radiant';
  return (
    <div className="dota-panel-subtle rounded-[2px] overflow-hidden">
      <div
        className={`px-3.5 py-2 flex items-center justify-between border-b ${
          isRad
            ? 'bg-emerald-950/55 border-emerald-700/45 text-emerald-300'
            : 'bg-rose-950/55 border-rose-800/45 text-rose-300'
        }`}
      >
        <span className="font-display text-sm tracking-wider">{title}</span>
        <span className="font-mono-tabular text-xs text-stone-300">
          {heroes.reduce((acc, h) => acc + h.kills, 0)} убийств ·{' '}
          {heroes.reduce((acc, h) => acc + h.gold, 0)} золота
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm text-left">
          <thead>
            <tr className="text-[11px] text-stone-400 border-b border-stone-800/90 bg-[#0c1015]">
              <th className="py-1.5 pl-3 font-medium">Герой</th>
              <th className="py-1.5 font-medium text-center">Ур.</th>
              <th className="py-1.5 font-medium text-center">У / С / П</th>
              <th className="py-1.5 font-medium text-center">Крипы</th>
              <th className="py-1.5 font-medium text-center">Состояние</th>
              <th className="py-1.5 pr-3 font-medium text-right">Золото</th>
            </tr>
          </thead>
          <tbody>
            {heroes.map((h) => {
              const isMvp = h.id === mvpId;
              return (
                <tr
                  key={h.id}
                  className={`border-b border-stone-800/60 last:border-b-0 ${
                    h.isPlayer ? 'bg-amber-500/12' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <td className="py-2 pl-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-[2px] bg-[#0c1116] border border-stone-700 flex items-center justify-center shrink-0">
                        <HeroEmblem classId={h.classId} team={h.team} className="w-5 h-5" />
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-semibold truncate ${
                            isRad ? 'text-emerald-200' : 'text-rose-200'
                          }`}
                        >
                          {h.name}
                        </span>
                        {h.isPlayer && (
                          <span className="text-[10px] text-amber-300 font-semibold whitespace-nowrap">
                            · Вы
                          </span>
                        )}
                        {isMvp && (
                          <span className="text-[10px] text-amber-400 font-display tracking-wide whitespace-nowrap">
                            · MVP
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2 text-center font-mono-tabular text-stone-200">{h.level}</td>
                  <td className="py-2 text-center font-mono-tabular text-stone-100 whitespace-nowrap">
                    {h.kills} / {h.deaths} / {h.assists}
                  </td>
                  <td className="py-2 text-center font-mono-tabular text-stone-300">{h.cs}</td>
                  <td className="py-2 text-center text-[11px] text-stone-400 whitespace-nowrap">
                    {h.alive ? 'В бою' : `Через ${h.respawnTimer}с`}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono-tabular text-amber-400 font-bold">
                    {h.gold}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const EndModal: React.FC<EndModalProps> = ({ hud, onPlayAgain, onChangeHero }) => {
  const victory = hud.phase === 'victory';
  const radiant = hud.heroes.filter((h) => h.team === 'radiant').sort((a, b) => b.kills - a.kills);
  const dire = hud.heroes.filter((h) => h.team === 'dire').sort((a, b) => b.kills - a.kills);
  const m = Math.floor(hud.matchTime / 60);
  const s = Math.floor(hud.matchTime % 60);

  const winningPool = victory ? radiant : dire;
  const mvpId = winningPool.length
    ? [...winningPool].sort(
        (a, b) =>
          b.kills * 3 +
          b.assists * 1.5 +
          b.cs * 0.1 -
          b.deaths -
          (a.kills * 3 + a.assists * 1.5 + a.cs * 0.1 - a.deaths),
      )[0].id
    : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4 overflow-y-auto">
      <div className="dota-panel w-full max-w-4xl rounded-sm overflow-hidden my-auto">
        <div
          className={`h-1.5 w-full ${
            victory
              ? 'bg-gradient-to-r from-transparent via-emerald-400 to-transparent'
              : 'bg-gradient-to-r from-transparent via-rose-500 to-transparent'
          }`}
        />

        <div className="p-5 sm:p-6">
          {/* Header Banner */}
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3">
              {victory ? (
                <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
              ) : (
                <Skull className="w-7 h-7 text-rose-400 shrink-0" />
              )}
              <h2
                className={`font-display text-3xl sm:text-4xl tracking-[0.08em] dota-title-shadow ${
                  victory ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {victory ? 'ПОБЕДА СИЛ СВЕТА' : 'ПОРАЖЕНИЕ СИЛ СВЕТА'}
              </h2>
            </div>

            <div className="mt-2 flex items-center gap-4 text-sm font-mono-tabular">
              <span className="text-emerald-400 font-extrabold text-lg">{hud.radiantKills}</span>
              <span className="text-stone-400">
                {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
              </span>
              <span className="text-rose-400 font-extrabold text-lg">{hud.direKills}</span>
            </div>
            <div className="mt-1 text-xs text-stone-400 font-mono-tabular">
              Башни: Свет {hud.radiantTowersLeft} · Тьма {hud.direTowersLeft}
            </div>
          </div>

          <div className="dota-divider my-4" />

          {/* Split 5v5 Post-Match Tables */}
          <div className="flex flex-col gap-3">
            <TeamTable title="СИЛЫ СВЕТА" team="radiant" heroes={radiant} mvpId={mvpId} />
            <TeamTable title="СИЛЫ ТЬМЫ" team="dire" heroes={dire} mvpId={mvpId} />
          </div>

          {/* Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onPlayAgain}
              className="dota-play-btn px-10 py-3 rounded-[2px] font-display text-base tracking-[0.12em] cursor-pointer flex items-center gap-2 transition-transform active:scale-[0.985] whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ИГРАТЬ СНОВА</span>
            </button>
            <button
              onClick={onChangeHero}
              className="dota-slot hover:border-amber-400/60 px-6 py-3 rounded-[2px] text-sm font-semibold text-stone-100 cursor-pointer flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-amber-400" />
              <span>Сменить героя</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
