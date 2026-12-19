import React, { useMemo, useState } from 'react';
import { Swords, Shield, Sparkles, Crosshair } from 'lucide-react';
import { HERO_CLASSES, HERO_CLASS_ORDER } from '../game/constants';
import { HeroClassId } from '../game/types';
import { AbilityIcon, AttributeGem, HeroEmblem } from './Icons';

interface TitleScreenProps {
  selectedClass: HeroClassId;
  onSelectClass: (id: HeroClassId) => void;
  onStart: () => void;
}

const ATTR_GROUPS: { key: 'Сила' | 'Ловкость' | 'Интеллект'; label: string; color: string }[] = [
  { key: 'Сила', label: 'Сила', color: '#f87171' },
  { key: 'Ловкость', label: 'Ловкость', color: '#34d399' },
  { key: 'Интеллект', label: 'Интеллект', color: '#60a5fa' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  onSelectClass,
  onStart,
}) => {
  const [hoveredId, setHoveredId] = useState<HeroClassId | null>(null);
  const activeId = hoveredId ?? selectedClass;
  const hero = HERO_CLASSES[activeId];

  const grouped = useMemo(
    () =>
      ATTR_GROUPS.map((grp) => ({
        ...grp,
        heroes: HERO_CLASS_ORDER.filter((id) => HERO_CLASSES[id].attribute === grp.key),
      })),
    [],
  );

  const hpPct = Math.min(100, (hero.maxHp / 920) * 100);
  const dmgPct = Math.min(100, (hero.damage / 78) * 100);
  const armPct = Math.min(100, (hero.armor / 7) * 100);
  const spdPct = Math.min(100, (hero.moveSpeed / 7.2) * 100);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Atmospheric vignette keeping the center 3D bridge duel open */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,10,14,0.88) 0%, rgba(7,10,14,0.22) 28%, rgba(7,10,14,0.18) 54%, rgba(7,10,14,0.92) 100%)',
        }}
      />

      {/* Top Dota 2 Draft Header Bar */}
      <div className="w-full pointer-events-auto">
        <div className="dota-panel border-x-0 border-t-0 px-4 md:px-8 py-2.5 flex items-center justify-between gap-4">
          {/* Radiant Banner */}
          <div className="hidden sm:flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rotate-45 bg-emerald-500 border border-emerald-200 shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-xs md:text-sm tracking-wider text-emerald-400 whitespace-nowrap">
                СИЛЫ СВЕТА
              </div>
              <div className="text-[11px] text-stone-400 font-mono-tabular whitespace-nowrap">
                5 героев · 6 башен
              </div>
            </div>
          </div>

          {/* Center Brand Crest */}
          <div className="flex flex-col items-center text-center mx-auto">
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl tracking-[0.08em] text-stone-100 dota-title-shadow leading-none whitespace-nowrap">
              ДРЕВНИЕ 3D
            </h1>
            <div className="mt-1 text-[11px] text-amber-300/90 tracking-[0.18em] whitespace-nowrap">
              Выбор героя · 5 на 5 · Три линии
            </div>
          </div>

          {/* Dire Banner */}
          <div className="hidden sm:flex items-center gap-2.5 min-w-0 text-right">
            <div className="min-w-0">
              <div className="font-display text-xs md:text-sm tracking-wider text-rose-400 whitespace-nowrap">
                СИЛЫ ТЬМЫ
              </div>
              <div className="text-[11px] text-stone-400 font-mono-tabular whitespace-nowrap">
                5 героев · 6 башен
              </div>
            </div>
            <span className="w-2.5 h-2.5 rotate-45 bg-rose-500 border border-rose-200 shrink-0" />
          </div>
        </div>
      </div>

      {/* Bottom Dota 2 Hero Grid + Hero Spotlight + Launch Button */}
      <div className="w-full px-3 sm:px-6 pb-3 pt-4 flex flex-col gap-3 pointer-events-auto">
        <div className="w-full max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-3 items-end">
          {/* Left: Attribute-grouped Hero Draft Grid (Dota 2 iconic layout) */}
          <div className="dota-panel rounded-sm p-3 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {grouped.map((group) => (
                <div key={group.key} className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 pb-1.5 border-b border-stone-800">
                    <AttributeGem attribute={group.key} className="w-4 h-4 shrink-0" />
                    <span
                      className="font-display text-xs tracking-wider uppercase"
                      style={{ color: group.color }}
                    >
                      {group.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                    {group.heroes.map((id) => {
                      const cfg = HERO_CLASSES[id];
                      const isSelected = selectedClass === id;
                      const isHovered = hoveredId === id;
                      return (
                        <button
                          key={id}
                          onClick={() => onSelectClass(id)}
                          onMouseEnter={() => setHoveredId(id)}
                          onMouseLeave={() => setHoveredId(null)}
                          className={`group flex items-center gap-2.5 p-2 rounded-[2px] text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'dota-slot-active'
                              : isHovered
                                ? 'bg-[#1a222b] border border-stone-500/70'
                                : 'dota-slot hover:border-amber-400/50'
                          }`}
                        >
                          <div
                            className="w-11 h-11 rounded-[2px] flex items-center justify-center shrink-0 border"
                            style={{
                              background: 'linear-gradient(180deg, #131b24 0%, #090d12 100%)',
                              borderColor: isSelected ? '#e8c468' : 'rgba(100,116,139,0.45)',
                            }}
                          >
                            <HeroEmblem classId={id} team="radiant" className="w-8 h-8" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-sm text-stone-100 truncate leading-tight">
                              {cfg.name}
                            </div>
                            <div className="text-[11px] text-stone-400 truncate mt-0.5">
                              {cfg.role}
                            </div>
                            <div className="mt-1 flex items-center gap-1">
                              {cfg.abilities.map((ab) => (
                                <span
                                  key={ab.id}
                                  className="w-4 h-4 rounded-[1px] bg-stone-950/90 border border-stone-700/80 flex items-center justify-center"
                                >
                                  <AbilityIcon id={ab.id} color={ab.color} className="w-3 h-3" />
                                </span>
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Dota 2 Hero Spotlight & Ability Inspector */}
          <div className="dota-panel rounded-sm p-3.5 sm:p-4 flex flex-col gap-3">
            {/* Hero Title Row */}
            <div className="flex items-center gap-3">
              <div
                className="w-14 h-14 rounded-[2px] flex items-center justify-center shrink-0 border"
                style={{
                  background: 'linear-gradient(180deg, #182330 0%, #0b1016 100%)',
                  borderColor: hero.accentColor,
                }}
              >
                <HeroEmblem classId={activeId} team="radiant" className="w-11 h-11" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-300">
                  <AttributeGem attribute={hero.attribute} className="w-3.5 h-3.5 shrink-0" />
                  <span>{hero.attribute}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{hero.role}</span>
                </div>
                <div className="font-display text-xl text-stone-100 leading-tight truncate mt-0.5">
                  {hero.name}
                </div>
                <div className="text-[11px] text-stone-400 font-mono-tabular mt-0.5 flex items-center gap-1.5">
                  <Crosshair className="w-3 h-3 text-stone-400" />
                  <span>{hero.isRanged ? `Дальний бой · ${hero.attackRange}` : 'Ближний бой'}</span>
                </div>
              </div>
            </div>

            <div className="dota-divider" />

            {/* Compact Attribute & Stat Bars */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] font-mono-tabular">
              <div>
                <div className="flex justify-between text-stone-300 mb-0.5">
                  <span>Здоровье</span>
                  <span className="text-emerald-300">{hero.maxHp}</span>
                </div>
                <div className="h-1.5 bg-stone-900 overflow-hidden">
                  <div className="h-full dota-hp-bar" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-stone-300 mb-0.5">
                  <span>Урон</span>
                  <span className="text-amber-300">{hero.damage}</span>
                </div>
                <div className="h-1.5 bg-stone-900 overflow-hidden">
                  <div className="h-full bg-amber-500" style={{ width: `${dmgPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-stone-300 mb-0.5">
                  <span>Броня</span>
                  <span className="text-stone-100">{hero.armor.toFixed(1)}</span>
                </div>
                <div className="h-1.5 bg-stone-900 overflow-hidden">
                  <div className="h-full bg-slate-400" style={{ width: `${armPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-stone-300 mb-0.5">
                  <span>Скорость</span>
                  <span className="text-sky-300">{hero.moveSpeed.toFixed(1)}</span>
                </div>
                <div className="h-1.5 bg-stone-900 overflow-hidden">
                  <div className="h-full dota-mp-bar" style={{ width: `${spdPct}%` }} />
                </div>
              </div>
            </div>

            {/* 4 Ability Inspector Cards */}
            <div className="grid grid-cols-1 gap-1.5">
              {hero.abilities.map((ab) => (
                <div
                  key={ab.id}
                  className="flex items-start gap-2.5 px-2 py-1.5 rounded-[2px] bg-[#0d1218]/90 border border-stone-800/90"
                >
                  <div className="relative w-8 h-8 rounded-[2px] shrink-0 bg-[#141d27] border border-stone-700 flex items-center justify-center">
                    <AbilityIcon id={ab.id} color={ab.color} className="w-5 h-5" />
                    <span className="absolute -top-1 -left-1 px-1 text-[9px] font-mono-tabular font-bold bg-[#0a0e13] border border-stone-600 text-amber-300 leading-tight">
                      {ab.key}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-100 truncate">{ab.name}</span>
                      <span className="text-[10px] font-mono-tabular text-stone-400 whitespace-nowrap shrink-0">
                        {ab.manaCost} MP · {ab.cooldown}с
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 leading-snug line-clamp-1 mt-0.5">
                      {ab.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Primary Play Action */}
            <button
              onClick={onStart}
              className="dota-play-btn w-full py-3 px-6 rounded-[2px] font-display text-lg tracking-[0.14em] cursor-pointer transition-transform active:scale-[0.985] flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <Swords className="w-5 h-5" />
              <span>В БОЙ</span>
            </button>
          </div>
        </div>

        {/* Bottom Quiet Controls Strip */}
        <div className="text-[11px] text-stone-300/85 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1">
            <Shield className="w-3 h-3 text-amber-400/80" />
            ПКМ — идти и атаковать
          </span>
          <span aria-hidden="true">·</span>
          <span>Q / W / E / R — навыки</span>
          <span aria-hidden="true">·</span>
          <span>1–4 — улучшить навык</span>
          <span aria-hidden="true">·</span>
          <span>Края / СКМ — камера</span>
          <span aria-hidden="true">·</span>
          <span>Пробел — к герою</span>
          <span aria-hidden="true">·</span>
          <span>Tab — счёт</span>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-400/80" />
            B — лавка
          </span>
        </div>
      </div>
    </div>
  );
};
