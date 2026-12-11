import { Play, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  bestScore: number;
  isMuted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  bestScore,
  isMuted,
  onStart,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
      {/* Top-right sound toggle */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-amber-300/25 bg-[#101620]/85 text-amber-100 transition-colors hover:border-amber-300/60 hover:bg-[#17202e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Left-aligned bespoke SVG Title Lockup over calm negative space */}
      <div className="my-auto max-w-xl">
        <div
          className="rounded-2xl border border-amber-300/20 bg-[#0d131d]/78 p-7 sm:p-9"
          style={{ boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)' }}
        >
          {/* Bespoke Winged Compass / Astrolabe Emblem + Title Lockup */}
          <svg
            viewBox="0 0 460 116"
            className="mb-4 w-full max-w-[420px]"
            role="img"
            aria-label="Ciel de Bronze"
          >
            <defs>
              <linearGradient id="brassTitleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#e3b458" />
                <stop offset="100%" stopColor="#b8762c" />
              </linearGradient>
            </defs>

            {/* Winged Astrolabe Crest */}
            <g transform="translate(8, 12)">
              <circle
                cx="44"
                cy="44"
                r="32"
                fill="none"
                stroke="url(#brassTitleGrad)"
                strokeWidth="2.5"
              />
              <circle
                cx="44"
                cy="44"
                r="22"
                fill="none"
                stroke="#67e8f9"
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
              {/* Stylized glider wings & compass needle */}
              <path
                d="M6 44 L34 38 L44 12 L54 38 L82 44 L54 50 L44 76 L34 50 Z"
                fill="url(#brassTitleGrad)"
              />
              <circle cx="44" cy="44" r="5" fill="#0d131d" stroke="#fde68a" strokeWidth="2" />
            </g>

            {/* Typographic Wordmark */}
            <text
              x="108"
              y="58"
              fill="url(#brassTitleGrad)"
              fontFamily="'Chakra Petch', sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="2"
            >
              CIEL DE BRONZE
            </text>
            <line
              x1="108"
              y1="72"
              x2="444"
              y2="72"
              stroke="#e3b458"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <text
              x="109"
              y="94"
              fill="#cbd5e1"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontWeight="500"
              fontSize="15"
              letterSpacing="1.6"
            >
              ARCHIPEL DES CIMES · VOL HORLOGER
            </text>
          </svg>

          <p className="mb-6 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
            Slalomez entre les anneaux chronométriques, captez les éclats d’éther
            et esquivez les pylônes éoliens au-dessus de la mer de nuages.
          </p>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onStart}
              className="pointer-events-auto inline-flex min-h-12 items-center gap-3 rounded-xl bg-amber-400 px-7 py-3 font-display text-base font-bold tracking-wide text-slate-950 transition-transform hover:scale-[1.02] hover:bg-amber-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>Jouer</span>
            </button>

            {bestScore > 0 && (
              <div className="flex flex-col text-left">
                <span className="text-xs font-medium text-amber-200/75">
                  Meilleur score
                </span>
                <span className="font-mono-tabular text-xl font-semibold text-amber-300">
                  {bestScore.toLocaleString('fr-FR')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="flex items-center justify-center">
        <div className="rounded-lg border border-white/10 bg-[#0d131d]/80 px-4 py-2 text-center text-xs font-medium text-slate-200 sm:text-sm">
          ZQSD / Flèches Piloter · Espace Turbo · Maj Frein · C Caméra · P Pause
        </div>
      </div>
    </div>
  );
}
