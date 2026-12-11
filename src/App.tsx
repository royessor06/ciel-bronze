/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/GameEngine';
import { HudState, TouchSteerInput, ZONE_NAMES } from './types/game';

const INITIAL_HUD: HudState = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  distance: 0,
  ringsPassed: 0,
  combo: 1,
  maxCombo: 1,
  comboTimer: 0,
  hull: 3,
  maxHull: 3,
  turbo: 100,
  isTurboActive: false,
  speedKmh: 182,
  zoneIndex: 0,
  zoneName: ZONE_NAMES[0],
  cameraMode: 'chase',
  isNewBest: false,
  damageFlash: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    const muted = soundEngine.toggleMute();
    setIsMuted(muted);
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat) {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [handleToggleMute]);

  const handleStart = useCallback(() => {
    engineRef.current?.startNewRun();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleHome = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleTouchSteer = useCallback((input: TouchSteerInput) => {
    engineRef.current?.setTouchSteer(input);
  }, []);

  const handleTouchTurbo = useCallback(() => {
    engineRef.current?.triggerTouchTurbo();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0d131d]">
      {/* Isolated WebGL mount container — never unmounted or re-rendered by HUD state */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Scène de vol 3D Ciel de Bronze"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          isMuted={isMuted}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          isMuted={isMuted}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleCamera={handleToggleCamera}
          onTouchSteer={handleTouchSteer}
          onTouchTurbo={handleTouchTurbo}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={handlePause}
          onRestart={handleStart}
          onHome={handleHome}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={handleStart}
          onHome={handleHome}
        />
      )}
    </main>
  );
}
