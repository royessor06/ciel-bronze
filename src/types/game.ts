export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'chase' | 'cockpit';

export interface HudState {
  phase: GamePhase;
  score: number;
  bestScore: number;
  distance: number;
  ringsPassed: number;
  combo: number;
  maxCombo: number;
  comboTimer: number; // 0 to 1
  hull: number; // 0 to 3
  maxHull: number;
  turbo: number; // 0 to 100
  isTurboActive: boolean;
  speedKmh: number;
  zoneIndex: number;
  zoneName: string;
  cameraMode: CameraMode;
  isNewBest: boolean;
  damageFlash: number; // 0 to 1
}

export interface TouchSteerInput {
  x: number; // -1 to 1
  y: number; // -1 to 1
  active: boolean;
}

export const ZONE_NAMES = [
  'Aube Dorée',
  'Archipel d’Azur',
  'Crépuscule Cuivre',
  'Cimes Nocturnes',
] as const;
