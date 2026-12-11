import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { HudState } from '../types/game';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseModal({ onResume, onRestart, onHome }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06090f]/65 p-6">
      <div className="w-full max-w-sm rounded-2xl border border-amber-300/25 bg-[#0f1622] p-7 text-center shadow-2xl">
        <h2 className="font-display text-2xl font-bold tracking-wide text-amber-200">
          Vol en pause
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Appuyez sur <span className="font-mono-tabular text-amber-200">Échap</span> ou{' '}
          <span className="font-mono-tabular text-amber-200">P</span> pour reprendre le cap.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>Reprendre</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/80 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Recommencer</span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-transparent px-5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Home className="h-4 w-4" />
            <span>Accueil</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudState;
  onRestart: () => void;
  onHome: () => void;
}

export function GameOverModal({ hud, onRestart, onHome }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06090f]/70 p-6">
      <div className="w-full max-w-md rounded-2xl border border-amber-300/25 bg-[#0f1622] p-7 shadow-2xl">
        <div className="text-center">
          {hud.isNewBest && (
            <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Trophy className="h-4 w-4" />
              <span>Nouveau record personnel</span>
            </div>
          )}
          <h2 className="font-display text-3xl font-bold tracking-wide text-amber-100">
            Fin de traversée
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Zone atteinte : {hud.zoneName}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#0a0f18] p-4">
          <div>
            <div className="text-xs text-slate-400">Score final</div>
            <div className="font-mono-tabular mt-0.5 text-2xl font-semibold text-amber-300">
              {hud.score.toLocaleString('fr-FR')}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Meilleur score</div>
            <div className="font-mono-tabular mt-0.5 text-2xl font-semibold text-slate-100">
              {hud.bestScore.toLocaleString('fr-FR')}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Distance</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-medium text-slate-200">
              {hud.distance.toLocaleString('fr-FR')} m
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Anneaux · Combo max</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-medium text-cyan-300">
              {hud.ringsPassed} · ×{hud.maxCombo}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Rejouer</span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/80 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Home className="h-4 w-4" />
            <span>Accueil</span>
          </button>
        </div>
      </div>
    </div>
  );
}
