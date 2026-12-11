import { Camera, Pause, Volume2, VolumeX, Zap } from 'lucide-react';
import { useRef } from 'react';
import { HudState, TouchSteerInput } from '../types/game';

interface GameHudProps {
  hud: HudState;
  isMuted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onTouchSteer: (input: TouchSteerInput) => void;
  onTouchTurbo: () => void;
}

function HullShieldIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 28 24"
      className="h-6 w-7 transition-opacity duration-150"
      style={{ opacity: active ? 1 : 0.24 }}
      aria-hidden="true"
    >
      <path
        d="M14 2 L26 8 L21 20 L14 22 L7 20 L2 8 Z"
        fill={active ? '#f5b841' : '#334155'}
        stroke={active ? '#fef3c7' : '#64748b'}
        strokeWidth="1.6"
      />
      <path
        d="M14 6 L19 10 L14 17 L9 10 Z"
        fill={active ? '#0d131d' : '#1e293b'}
      />
    </svg>
  );
}

export function GameHud({
  hud,
  isMuted,
  onPause,
  onToggleMute,
  onToggleCamera,
  onTouchSteer,
  onTouchTurbo,
}: GameHudProps) {
  const padRef = useRef<HTMLDivElement | null>(null);

  const handlePointer = (e: React.PointerEvent<HTMLDivElement>, active: boolean) => {
    if (!padRef.current) return;
    if (!active) {
      onTouchSteer({ x: 0, y: 0, active: false });
      return;
    }
    const rect = padRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.42)));
    const ny = Math.max(-1, Math.min(1, -(e.clientY - cy) / (rect.height * 0.42)));
    onTouchSteer({ x: nx, y: ny, active: true });
  };

  return (
    <>
      {/* Tactile red edge flash on obstacle collision */}
      {hud.damageFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: `inset 0 0 90px rgba(239, 68, 68, ${hud.damageFlash * 0.65})`,
          }}
        />
      )}

      {/* Low-occlusion HUD wrapper (pointer-events: none, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
        {/* TOP PERIMETER BAR */}
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left: Score, Distance, Zone, Combo */}
          <div className="flex flex-col gap-1.5 rounded-xl border border-amber-300/20 bg-[#0d131d]/82 px-4 py-3">
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tabular text-2xl font-semibold leading-none text-amber-300 sm:text-3xl">
                {hud.score.toLocaleString('fr-FR')}
              </span>
              {hud.combo > 1 && (
                <span className="font-display text-base font-bold text-cyan-300 sm:text-lg">
                  ×{hud.combo}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-mono-tabular">{hud.distance} m</span>
              <span aria-hidden="true">·</span>
              <span>{hud.ringsPassed} anneaux</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-200/90">{hud.zoneName}</span>
            </div>

            {hud.combo > 1 && (
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.comboTimer * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* Top-Right: Hull Shields + Utility Actions */}
          <div className="flex items-center gap-2.5">
            <div
              className="flex items-center gap-1.5 rounded-xl border border-amber-300/20 bg-[#0d131d]/82 px-3 py-2.5"
              aria-label={`Coque : ${hud.hull} sur ${hud.maxHull}`}
            >
              {Array.from({ length: hud.maxHull }).map((_, idx) => (
                <HullShieldIcon key={idx} active={idx < hud.hull} />
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleCamera}
              title="Changer de caméra (C)"
              aria-label="Changer de caméra"
              className="pointer-events-auto flex h-11 items-center gap-2 rounded-xl border border-amber-300/20 bg-[#0d131d]/82 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-300/50 hover:bg-[#17202e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap shrink-0"
            >
              <Camera className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">
                {hud.cameraMode === 'chase' ? 'Chasse' : 'Cockpit'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title="Couper / Activer le son (M)"
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/20 bg-[#0d131d]/82 text-slate-200 transition-colors hover:border-amber-300/50 hover:bg-[#17202e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Pause (P ou Échap)"
              aria-label="Mettre en pause"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/20 bg-[#0d131d]/82 text-slate-200 transition-colors hover:border-amber-300/50 hover:bg-[#17202e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Pause className="h-4 w-4 text-amber-300" />
            </button>
          </div>
        </div>

        {/* BOTTOM COMPACT INSTRUMENT BAR + MOBILE TOUCH STEERING */}
        <div className="flex items-end justify-between gap-4">
          {/* Mobile / Touch Virtual Joystick (shown only on coarse pointers) */}
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handlePointer(e, true);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0) handlePointer(e, true);
            }}
            onPointerUp={(e) => handlePointer(e, false)}
            onPointerCancel={(e) => handlePointer(e, false)}
            className="pointer-events-auto flex h-24 w-24 touch-none items-center justify-center rounded-full border border-amber-300/30 bg-[#0d131d]/75 sm:hidden"
            aria-label="Zone de pilotage tactile"
          >
            <div className="h-8 w-8 rounded-full border border-amber-300/60 bg-amber-300/25" />
          </div>

          {/* Center Turbo & Airspeed Strip */}
          <div className="mx-auto flex items-center gap-4 rounded-xl border border-amber-300/20 bg-[#0d131d]/82 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Zap
                className={`h-4 w-4 ${
                  hud.isTurboActive ? 'text-cyan-300' : 'text-amber-300'
                }`}
              />
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4 text-[11px] font-medium text-slate-300">
                  <span>Turbo</span>
                  <span className="font-mono-tabular text-slate-200">{hud.turbo}%</span>
                </div>
                <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-800 sm:w-44">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.isTurboActive ? 'bg-cyan-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${hud.turbo}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-white/10" aria-hidden="true" />

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-lg font-semibold text-slate-100">
                {hud.speedKmh}
              </span>
              <span className="text-xs text-slate-400">km/h</span>
            </div>
          </div>

          {/* Mobile Touch Turbo Button */}
          <button
            type="button"
            onPointerDown={onTouchTurbo}
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full border border-cyan-300/40 bg-cyan-500/20 text-cyan-200 active:scale-95 sm:hidden"
            aria-label="Activer le turbo"
          >
            <Zap className="h-6 w-6" />
          </button>
        </div>
      </div>
    </>
  );
}
