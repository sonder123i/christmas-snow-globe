export type ThemeId = 'classic-gold' | 'aurora-ice' | 'rose-twilight' | 'emerald-forest';

export type TreeDisplayMode = 'tree' | 'float';

export type GestureKind = 'idle' | 'open' | 'pinch' | 'heart';

export interface GiftConfig {
  to: string;
  from: string;
  msg: string;
  theme: ThemeId;
  track: number;
  particleCount: number;
  boxCount: number;
  bellCount: number;
  particleColor1: string;
  particleColor2: string;
  boxColor1: string;
  boxColor2: string;
  bellColor: string;
}

export interface AudioMetrics {
  average: number;
  bass: number;
  mid: number;
  high: number;
}

export interface HandTrackerState {
  enabled: boolean;
  status: 'off' | 'loading' | 'ready' | 'error';
  errorMessage: string | null;
  gesture: GestureKind;
  pointerX: number;
  pointerY: number;
  isPresent: boolean;
}

export interface LocalPhoto {
  id: string;
  name: string;
  createdAt: number;
  url: string;
}
