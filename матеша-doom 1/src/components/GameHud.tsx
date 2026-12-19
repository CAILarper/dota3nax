import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Lock, Unlock, Pause, ShoppingBag, Coins, List, X, Trees } from 'lucide-react';
import { HERO_CLASSES, ITEMS, ITEMS_BY_ID } from '../game/constants';
import { HudSnapshot } from '../game/types';
import { AbilityIcon, AttributeGem, HeroEmblem, ItemIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onBindMinimap: (canvas: HTMLCanvasElement | null) => void;
  onMinimapPointer: (normX: number, normY: number, isRightClick: boolean) => void;
  onCastAbility: (idx: number) => void;
  onLevelUpAbility: (idx: number) => void;
  onBuyItem: (itemId: string) => void;
  onSellItem: (slotIdx: number) => void;
  onToggleCameraLock: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleTango: () => void;
}

type ShopCategory = 'all' | 'attack' | 'defense' | 'magic';

const SHOP_CATEGORIES: { id: ShopCategory; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'attack', label: 'Атака' },
  { id: 'defense', label: 'Защита' },
  { id: 'magic', label: 'Магия' },
];

function itemCategory(id: string): ShopCategory {
  if (id === 'blade' || id === 'crit' || id === 'vamp') return 'attack';
  if (id === 'shield' || id === 'boots') return 'defense';
  return 'magic';
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onBindMinimap,
  onMinimapPointer,
  onCastAbility,
  onLevelUpAbility,
  onBuyItem,
  onSellItem,
  onToggleCameraLock,
  onToggleMute,
  onTogglePause,
  onToggleTango,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopCat, setShopCat] = useState<ShopCategory>('all');
  const [boardOpen, setBoardOpen] = useState(false);

  useEffect(() => {
    onBindMinimap(minimapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.phase !== 'playing') return;
      if (e.code === 'KeyB') {
        setShopOpen((v) => !v);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        setBoardOpen((v) => !v);
      } else if (e.code === 'Escape') {
        if (shopOpen) setShopOpen(false);
        else if (boardOpen) setBoardOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, shopOpen, boardOpen]);

  const radiantHeroes = hud.heroes.filter((h) => h.team === 'radiant');
  const direHeroes = hud.heroes.filter((h) => h.team === 'dire');
  const p = hud.player;
  const pHpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const pMpPct = Math.max(0, Math.min(100, (p.mana / Math.max(1, p.maxMana)) * 100));
  const pXpPct = Math.max(0, Math.min(100, (p.xp / Math.max(1, p.xpNext)) * 100));
  const pClassCfg = HERO_CLASSES[p.classId];

  const filteredItems = useMemo(
    () => (shopCat === 'all' ? ITEMS : ITEMS.filter((it) => itemCategory(it.id) === shopCat)),
    [shopCat],
  );

  const handleMinimapEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    onMinimapPointer(nx, ny, e.button === 2);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Top-Left Scoreboard Toggle (Dota 2 style compact corner button) */}
      <div className="absolute top-2 left-2.5 flex items-center gap-1.5 pointer-events-auto">
        <button
          onClick={() => setBoardOpen((v) => !v)}
          title="Таблица счёта (Tab)"
          className={`h-8 px-2.5 rounded-[2px] flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
            boardOpen ? 'dota-slot-active text-amber-300' : 'dota-panel-subtle text-stone-200 hover:border-amber-400/60'
          }`}
        >
          <List className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Счёт (Tab)</span>
        </button>
      </div>

      {/* Top Scoreboard Bar (Dota 2 Beveled Bridge with Live Mini HP/MP Strips) */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 flex items-start pointer-events-auto">
        <div className="dota-panel border-t-0 rounded-b-[4px] px-2.5 sm:px-4 py-1.5 flex items-center gap-2 sm:gap-3">
          {/* Radiant 5 portraits */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {radiantHeroes.map((h) => {
              const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100));
              const mpPct = Math.max(0, Math.min(100, (h.mana / Math.max(1, h.maxMana)) * 100));
              return (
                <div
                  key={h.id}
                  title={`${h.name} · Ур. ${h.level} · ${h.kills}/${h.deaths}/${h.assists}`}
                  className="flex flex-col items-center gap-[2px]"
                >
                  <div
                    className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-[2px] border flex items-center justify-center bg-[#101815] ${
                      h.isPlayer ? 'border-amber-400 shadow-[0_0_8px_rgba(245,197,66,0.35)]' : 'border-emerald-700/70'
                    } ${!h.alive ? 'opacity-45 grayscale' : ''}`}
                  >
                    <HeroEmblem classId={h.classId} team="radiant" className="w-5 h-5 sm:w-6 sm:h-6" />
                    {!h.alive && (
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono-tabular font-bold text-white bg-black/70">
                        {h.respawnTimer}
                      </span>
                    )}
                  </div>
                  <div className="w-7 sm:w-8 h-[3px] bg-stone-950 overflow-hidden">
                    <div className="h-full dota-hp-bar" style={{ width: `${h.alive ? hpPct : 0}%` }} />
                  </div>
                  <div className="w-7 sm:w-8 h-[2px] bg-stone-950 overflow-hidden">
                    <div className="h-full dota-mp-bar" style={{ width: `${h.alive ? mpPct : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <span className="font-mono-tabular text-lg sm:text-2xl font-extrabold text-emerald-400 min-w-[24px] text-center drop-shadow">
            {hud.radiantKills}
          </span>

          {/* Center Clock Shield */}
          <div className="px-2.5 sm:px-3 py-0.5 rounded-[2px] bg-[#090d11] border border-amber-500/30 text-center">
            <div className="font-mono-tabular text-xs sm:text-sm font-bold text-stone-100 leading-tight">
              {formatClock(hud.matchTime)}
            </div>
            <div className="text-[10px] text-stone-400 font-mono-tabular leading-tight whitespace-nowrap" title="Башни · Казармы">
              Б {hud.radiantTowersLeft}:{hud.direTowersLeft} · К {hud.radiantBarracksLeft}:{hud.direBarracksLeft}
            </div>
          </div>

          <span className="font-mono-tabular text-lg sm:text-2xl font-extrabold text-rose-400 min-w-[24px] text-center drop-shadow">
            {hud.direKills}
          </span>

          {/* Dire 5 portraits */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {direHeroes.map((h) => {
              const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100));
              const mpPct = Math.max(0, Math.min(100, (h.mana / Math.max(1, h.maxMana)) * 100));
              return (
                <div
                  key={h.id}
                  title={`${h.name} · Ур. ${h.level} · ${h.kills}/${h.deaths}/${h.assists}`}
                  className="flex flex-col items-center gap-[2px]"
                >
                  <div
                    className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-[2px] border border-rose-800/75 flex items-center justify-center bg-[#1b1113] ${
                      !h.alive ? 'opacity-45 grayscale' : ''
                    }`}
                  >
                    <HeroEmblem classId={h.classId} team="dire" className="w-5 h-5 sm:w-6 sm:h-6" />
                    {!h.alive && (
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono-tabular font-bold text-white bg-black/70">
                        {h.respawnTimer}
                      </span>
                    )}
                  </div>
                  <div className="w-7 sm:w-8 h-[3px] bg-stone-950 overflow-hidden">
                    <div className="h-full dota-hp-enemy" style={{ width: `${h.alive ? hpPct : 0}%` }} />
                  </div>
                  <div className="w-7 sm:w-8 h-[2px] bg-stone-950 overflow-hidden">
                    <div className="h-full dota-mp-bar" style={{ width: `${h.alive ? mpPct : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top-Right Compact Utility Buttons */}
      <div className="absolute top-2 right-2.5 flex items-center gap-1.5 pointer-events-auto">
        <button
          onClick={onToggleCameraLock}
          title={hud.cameraLocked ? 'Камера привязана (Y)' : 'Свободная камера (Y)'}
          className="dota-panel-subtle w-8 h-8 rounded-[2px] hover:border-amber-400/70 flex items-center justify-center text-stone-200 cursor-pointer"
        >
          {hud.cameraLocked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4" />}
        </button>
        <button
          onClick={onToggleMute}
          title={hud.muted ? 'Включить звук' : 'Выключить звук'}
          className="dota-panel-subtle w-8 h-8 rounded-[2px] hover:border-amber-400/70 flex items-center justify-center text-stone-200 cursor-pointer"
        >
          {hud.muted ? <VolumeX className="w-4 h-4 text-stone-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          onClick={onTogglePause}
          title="Пауза (Esc)"
          className="dota-panel-subtle w-8 h-8 rounded-[2px] hover:border-amber-400/70 flex items-center justify-center text-stone-200 cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Live Dota 2 Tab Scoreboard Overlay */}
      {boardOpen && (
        <div className="fixed inset-x-0 top-20 z-30 flex justify-center px-4 pointer-events-auto">
          <div className="dota-panel w-full max-w-3xl rounded-sm overflow-hidden">
            <div className="px-4 py-2 flex items-center justify-between border-b border-stone-800 bg-[#0d1218]">
              <span className="font-display text-sm tracking-wider text-amber-300">
                ТАБЛИЦА МАТЧА · {formatClock(hud.matchTime)}
              </span>
              <button
                onClick={() => setBoardOpen(false)}
                className="text-stone-400 hover:text-stone-100 cursor-pointer"
                aria-label="Закрыть счёт"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-stone-800">
              {([
                { title: 'СИЛЫ СВЕТА', list: radiantHeroes, rad: true },
                { title: 'СИЛЫ ТЬМЫ', list: direHeroes, rad: false },
              ] as const).map(({ title, list, rad }) => (
                <div key={title} className="p-2.5">
                  <div
                    className={`text-[11px] font-display tracking-wider mb-1.5 px-1.5 ${
                      rad ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {title}
                  </div>
                  <div className="flex flex-col gap-1">
                    {list.map((h) => (
                      <div
                        key={h.id}
                        className={`flex items-center gap-2 px-1.5 py-1 rounded-[2px] text-xs ${
                          h.isPlayer ? 'bg-amber-500/15 border border-amber-500/35' : 'bg-[#0b0f14]/70'
                        }`}
                      >
                        <div className="relative w-6 h-6 rounded-[2px] bg-stone-900 border border-stone-700 flex items-center justify-center shrink-0">
                          <HeroEmblem classId={h.classId} team={h.team} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`font-semibold truncate ${rad ? 'text-emerald-200' : 'text-rose-200'}`}>
                            {h.name}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-stone-400 w-7 text-center">
                          {h.level}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-stone-100 w-16 text-center whitespace-nowrap">
                          {h.kills}/{h.deaths}/{h.assists}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-stone-300 w-8 text-center">
                          {h.cs}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-amber-400 font-bold w-11 text-right">
                          {h.gold}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Event / Kill Announcement Banner */}
      {hud.announcement && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <div
            className={`dota-panel px-6 py-2 rounded-[2px] ${
              hud.announcement.team === 'radiant'
                ? 'border-emerald-500/65 text-emerald-300'
                : hud.announcement.team === 'dire'
                  ? 'border-rose-500/65 text-rose-300'
                  : 'border-amber-400/65 text-amber-300'
            }`}
          >
            <div className="font-display text-lg tracking-wider dota-title-shadow whitespace-nowrap">
              {hud.announcement.text}
            </div>
            {hud.announcement.subtext && (
              <div className="text-xs text-stone-300 mt-0.5 whitespace-nowrap">
                {hud.announcement.subtext}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Respawn overlay banner when dead */}
      {!p.alive && (
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 text-center dota-panel border-rose-500/70 px-7 py-3.5 rounded-[2px]">
          <div className="font-display text-xl text-rose-400 tracking-wider">ВЫ ПОВЕРЖЕНЫ</div>
          <div className="text-sm text-stone-300 font-mono-tabular mt-1">
            Возрождение через {p.respawnTimer} сек.
          </div>
        </div>
      )}

      {/* Bottom-Left Forged Dota 2 Minimap */}
      <div className="absolute bottom-2.5 left-2.5 dota-panel p-1.5 rounded-[3px] pointer-events-auto">
        <canvas
          ref={minimapRef}
          width={162}
          height={162}
          onMouseDown={handleMinimapEvent}
          onContextMenu={(e) => e.preventDefault()}
          className="block rounded-[2px] cursor-crosshair border border-stone-800"
        />
        <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400 px-0.5 font-mono-tabular">
          <span>ЛКМ обзор</span>
          <span>ПКМ идти</span>
        </div>
      </div>

      {/* Dota-style Hero / Announcer Voice Subtitle Toast */}
      {hud.voiceSubtitle && (
        <div className="absolute bottom-[168px] left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[92vw]">
          <div
            className={`dota-panel px-3.5 py-2 rounded-[3px] flex items-center gap-2.5 shadow-xl ${
              hud.voiceSubtitle.team === 'radiant'
                ? 'border-emerald-500/60'
                : hud.voiceSubtitle.team === 'dire'
                  ? 'border-rose-500/60'
                  : 'border-amber-400/65'
            }`}
          >
            <div className="w-8 h-8 rounded-[2px] bg-[#0b1016] border border-stone-700/90 flex items-center justify-center shrink-0">
              {hud.voiceSubtitle.classId ? (
                <HeroEmblem
                  classId={hud.voiceSubtitle.classId}
                  team={hud.voiceSubtitle.team === 'dire' ? 'dire' : 'radiant'}
                  className="w-5 h-5"
                />
              ) : (
                <Volume2
                  className={`w-4 h-4 ${
                    hud.voiceSubtitle.team === 'radiant'
                      ? 'text-emerald-400'
                      : hud.voiceSubtitle.team === 'dire'
                        ? 'text-rose-400'
                        : 'text-amber-300'
                  }`}
                />
              )}
            </div>
            <div className="min-w-0 leading-snug">
              <div
                className={`text-[10px] font-display tracking-wider uppercase ${
                  hud.voiceSubtitle.team === 'radiant'
                    ? 'text-emerald-300'
                    : hud.voiceSubtitle.team === 'dire'
                      ? 'text-rose-300'
                      : 'text-amber-300'
                }`}
              >
                {hud.voiceSubtitle.speaker}
              </div>
              <div className="text-xs sm:text-[13px] text-stone-100 font-medium">
                «{hud.voiceSubtitle.text}»
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Sculpted Dota 2 Hero Action Console */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-end pointer-events-auto">
        <div className="dota-panel rounded-[3px] px-3 py-2.5 flex items-center gap-3">
          {/* Hero Portrait with Gold Level Shield + Attribute Gem */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="relative w-16 h-16 rounded-[2px] dota-slot-active flex items-center justify-center">
              <HeroEmblem classId={p.classId} team="radiant" className="w-11 h-11" />
              <div className="absolute -bottom-2 -right-1.5 min-w-[24px] h-6 px-1 rounded-[2px] bg-[#0b0f14] border border-amber-400 text-[11px] font-mono-tabular font-extrabold text-amber-300 flex items-center justify-center shadow">
                {p.level}
              </div>
              <div className="absolute -top-1.5 -left-1.5">
                <AttributeGem attribute={pClassCfg.attribute} className="w-4 h-4" />
              </div>
            </div>
            <div className="text-[10px] font-display text-amber-200/90 max-w-[76px] truncate leading-none mt-1">
              {pClassCfg.name}
            </div>
          </div>

          {/* Core numeric stats column (Dota 2 portrait side-strip) */}
          <div className="hidden md:flex flex-col justify-center gap-1 px-2.5 border-x border-stone-800/90 text-[11px] font-mono-tabular text-stone-300 min-w-[84px]">
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Урон</span>
              <span className="text-amber-200 font-semibold">{p.damage}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Броня</span>
              <span className="text-stone-100">{p.armor}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Скор.</span>
              <span className="text-sky-300">{p.moveSpeed}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Атк%</span>
              <span className="text-emerald-300">{p.attackSpeedPct}</span>
            </div>
          </div>

          {/* Abilities + Dota 2 Health/Mana/XP Stack */}
          <div className="flex flex-col gap-1.5">
            {p.activeBuffs.length > 0 && (
              <div className="flex items-center gap-2 text-[10px] font-mono-tabular mb-0.5">
                {p.activeBuffs.map((b) => (
                  <span key={b.label} style={{ color: b.color }} className="whitespace-nowrap">
                    {b.label} {b.timeLeft}с
                  </span>
                ))}
              </div>
            )}

            {/* 4 Beveled Ability Slots with Floating Golden '+' Upgrade Banner */}
            <div className="flex items-center gap-2">
              {p.abilities.map((ab, idx) => {
                const cdPct = ab.cooldownTotal > 0 ? Math.min(100, (ab.cooldownLeft / ab.cooldownTotal) * 100) : 0;
                return (
                  <div key={ab.id} className="relative flex flex-col items-center">
                    {ab.canLevelUp && (
                      <button
                        onClick={() => onLevelUpAbility(idx)}
                        title={`Улучшить ${ab.name} (${idx + 1})`}
                        className="dota-gold-btn absolute -top-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-[2px] font-mono-tabular font-extrabold text-[10px] leading-none cursor-pointer whitespace-nowrap"
                      >
                        + {idx + 1}
                      </button>
                    )}
                    <button
                      onClick={() => onCastAbility(idx)}
                      title={`${ab.key}: ${ab.name} — ${ab.description} (Мана: ${ab.manaCost})`}
                      className={`relative w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-[2px] overflow-hidden flex items-center justify-center transition-all cursor-pointer ${
                        ab.canCast
                          ? 'dota-slot hover:border-amber-400'
                          : 'bg-[#090d12] border border-stone-800/90 opacity-60'
                      }`}
                    >
                      <AbilityIcon id={ab.id} color={ab.level > 0 ? ab.color : '#64748b'} className="w-7 h-7" />
                      {ab.cooldownLeft > 0 && (
                        <>
                          <div
                            className="absolute bottom-0 left-0 right-0 bg-black/78"
                            style={{ height: `${cdPct}%` }}
                          />
                          <span className="relative z-10 font-mono-tabular text-xs font-extrabold text-white drop-shadow">
                            {ab.cooldownLeft.toFixed(ab.cooldownLeft < 3 ? 1 : 0)}
                          </span>
                        </>
                      )}
                      <span className="absolute top-0.5 left-1 text-[10px] font-mono-tabular font-bold text-stone-200 drop-shadow">
                        {ab.key}
                      </span>
                      <span className="absolute bottom-0.5 right-1 text-[9px] font-mono-tabular font-bold text-sky-400">
                        {ab.manaCost}
                      </span>
                    </button>
                    <div className="flex items-center gap-0.5 mt-1">
                      {Array.from({ length: ab.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-2.5 h-1 rounded-[1px] ${
                            i < ab.level
                              ? 'bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_0_4px_rgba(245,197,66,0.5)]'
                              : 'bg-stone-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dota 2 Emerald HP Bar */}
            <div className="relative w-full h-[18px] bg-[#0e1511] rounded-[1px] overflow-hidden border border-stone-800">
              <div
                className="h-full dota-hp-bar transition-[width] duration-75"
                style={{ width: `${pHpPct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono-tabular font-bold text-white drop-shadow">
                <span>
                  {p.hp} / {p.maxHp}
                  {p.shield > 0 ? ` (+${p.shield})` : ''}
                </span>
                <span className="text-emerald-100">+{p.hpRegen}</span>
              </div>
            </div>

            {/* Dota 2 Azure Mana Bar */}
            <div className="relative w-full h-[15px] bg-[#0c121b] rounded-[1px] overflow-hidden border border-stone-800">
              <div
                className="h-full dota-mp-bar transition-[width] duration-75"
                style={{ width: `${pMpPct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono-tabular font-bold text-white drop-shadow">
                <span>
                  {p.mana} / {p.maxMana}
                </span>
                <span className="text-sky-100">+{p.manaRegen}</span>
              </div>
            </div>

            {/* Thin Gold XP Strip */}
            <div className="w-full h-[3px] bg-stone-950 overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${pXpPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Right Dota 2 Inventory, Gold Well & Side-Drawer Artifact Shop */}
      <div className="absolute bottom-2.5 right-2.5 flex flex-col items-end gap-2 pointer-events-auto">
        {shopOpen && (
          <div className="dota-panel w-[328px] rounded-[3px] overflow-hidden">
            <div className="px-3 py-2 flex items-center justify-between border-b border-stone-800 bg-[#0d1218]">
              <div className="flex items-center gap-1.5 font-display text-sm text-amber-300 tracking-wide">
                <ShoppingBag className="w-4 h-4" />
                <span>ЛАВКА АРТЕФАКТОВ</span>
              </div>
              <button
                onClick={() => setShopOpen(false)}
                className="text-stone-400 hover:text-stone-100 cursor-pointer"
                aria-label="Закрыть лавку"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category filter tabs */}
            <div className="grid grid-cols-4 gap-1 p-2 pb-1.5 border-b border-stone-800/80 bg-[#0b0f14]">
              {SHOP_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setShopCat(cat.id)}
                  className={`py-1 rounded-[2px] text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    shopCat === cat.id
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                      : 'text-stone-400 hover:text-stone-100 border border-transparent'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="p-2 grid grid-cols-1 gap-1.5 max-h-[300px] overflow-y-auto">
              {filteredItems.map((item) => {
                const hasSlot = p.items.some((s) => s === null);
                const canBuy = p.gold >= item.cost && hasSlot;
                return (
                  <button
                    key={item.id}
                    onClick={() => onBuyItem(item.id)}
                    disabled={!canBuy}
                    className={`flex items-center gap-2.5 p-2 rounded-[2px] text-left transition-all ${
                      canBuy
                        ? 'dota-slot hover:border-amber-400/80 cursor-pointer'
                        : 'bg-[#0b0f13] border border-stone-800/75 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-[2px] flex items-center justify-center bg-stone-950 border border-stone-700 shrink-0">
                      <ItemIcon id={item.id} color={item.color} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-stone-100 truncate">{item.name}</div>
                      <div className="text-[10px] text-stone-400 truncate mt-0.5">{item.shortDesc}</div>
                    </div>
                    <div className="flex items-center gap-1 font-mono-tabular text-xs font-bold text-amber-400 shrink-0">
                      <Coins className="w-3.5 h-3.5" />
                      {item.cost}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inventory & Gold Console */}
        <div className="dota-panel p-2.5 rounded-[3px] flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1">
            {p.items.map((itemId, idx) => {
              const item = itemId ? ITEMS_BY_ID[itemId] : null;
              return (
                <button
                  key={idx}
                  onClick={() => item && onSellItem(idx)}
                  title={item ? `${item.name} (${item.shortDesc}) — клик: продать` : 'Пустой слот'}
                  className={`w-10 h-10 rounded-[2px] flex items-center justify-center transition-colors ${
                    item
                      ? 'dota-slot hover:border-rose-400/80 cursor-pointer'
                      : 'bg-[#0a0e13] border border-stone-800/90'
                  }`}
                >
                  {item && <ItemIcon id={item.id} color={item.color} className="w-5 h-5" />}
                </button>
              );
            })}
          </div>

          <button
            onClick={onToggleTango}
            disabled={p.tangoCooldownLeft > 0}
            title="Танго (T): срубить дерево и получить +22 HP/сек на 8 сек."
            className={`relative flex items-center justify-between gap-2 px-2.5 py-1 rounded-[2px] font-mono-tabular text-[11px] font-bold transition-colors whitespace-nowrap ${
              p.tangoPending
                ? 'bg-emerald-600/35 border border-emerald-400 text-emerald-200 cursor-pointer'
                : p.tangoCooldownLeft > 0
                  ? 'bg-[#0a0e13] border border-stone-800 text-stone-500 cursor-not-allowed'
                  : 'dota-slot text-emerald-300 hover:border-emerald-400/80 cursor-pointer'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Trees className="w-3.5 h-3.5" />
              Танго
            </span>
            <span>{p.tangoCooldownLeft > 0 ? `${Math.ceil(p.tangoCooldownLeft)}с` : 'T'}</span>
          </button>

          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-stone-300 border-t border-stone-800/90 pt-1.5 px-0.5">
            <span>
              {p.kills}/{p.deaths}/{p.assists}
            </span>
            <span className="text-stone-400">CS {p.cs}</span>
          </div>

          <button
            onClick={() => setShopOpen((v) => !v)}
            className="dota-gold-btn flex items-center justify-between gap-2 px-3 py-1.5 rounded-[2px] font-mono-tabular text-sm font-extrabold cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
          >
            <span className="flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              {p.gold}
            </span>
            <span className="text-[10px] font-display tracking-wider">ЛАВКА (B)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
