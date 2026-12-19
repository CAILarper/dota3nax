import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MobaEngine } from './game/engine';
import { HeroClassId, HudSnapshot } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { EndModal } from './components/EndModal';

export function App() {
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MobaEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [selectedClass, setSelectedClass] = useState<HeroClassId>('paladin');

  useEffect(() => {
    if (!webglMountRef.current || !overlayCanvasRef.current) return;
    const engine = new MobaEngine(webglMountRef.current, overlayCanvasRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectClass = useCallback((id: HeroClassId) => {
    setSelectedClass(id);
    engineRef.current?.selectHeroClass(id);
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startMatch(selectedClass);
  }, [selectedClass]);

  const handleBindMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleMinimapPointer = useCallback((nx: number, ny: number, isRightClick: boolean) => {
    engineRef.current?.handleMinimapPointer(nx, ny, isRightClick);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0e11]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={webglMountRef} className="absolute inset-0 w-full h-full" />

      {/* Crisp 2D Canvas overlay for world-space health/mana bars & damage popups */}
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {hud?.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e11] p-6 text-center">
          <div className="max-w-md p-6 border border-rose-500/40 bg-[#121820] rounded-md">
            <h2 className="font-display text-xl text-rose-400">Ошибка WebGL</h2>
            <p className="mt-2 text-sm text-stone-300">{hud.webglError}</p>
          </div>
        </div>
      )}

      {!hud?.webglError && hud?.phase === 'title' && (
        <TitleScreen
          selectedClass={selectedClass}
          onSelectClass={handleSelectClass}
          onStart={handleStart}
        />
      )}

      {!hud?.webglError && hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onBindMinimap={handleBindMinimap}
          onMinimapPointer={handleMinimapPointer}
          onCastAbility={(idx) => engineRef.current?.triggerAbilityFromUi(idx)}
          onLevelUpAbility={(idx) => engineRef.current?.levelUpAbility(idx)}
          onBuyItem={(id) => engineRef.current?.buyItem(id)}
          onSellItem={(slot) => engineRef.current?.sellItem(slot)}
          onToggleCameraLock={() => engineRef.current?.toggleCameraLock()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleTango={() => engineRef.current?.toggleTangoMode()}
        />
      )}

      {hud?.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startMatch(selectedClass)}
          onQuitToTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud && (hud.phase === 'victory' || hud.phase === 'defeat') && (
        <EndModal
          hud={hud}
          onPlayAgain={() => engineRef.current?.startMatch(selectedClass)}
          onChangeHero={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}

export default App;
