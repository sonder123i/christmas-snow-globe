import type { ThemeId } from '../types/gift';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  tagline: string;
  bgColor: string;
  bgGradient: string;
  panelBg: string;
  borderSubtle: string;
  textPrimary: string;
  textMuted: string;
  accentPrimary: string;
  accentSecondary: string;
  iceAccent: string;
  particleColor1: string;
  particleColor2: string;
  boxColor1: string;
  boxColor2: string;
  bellColor: string;
  strandColors: [string, string, string];
  ribbonColor1: string;
  ribbonColor2: string;
  haloColor: string;
  snowTint: string;
  titleGradient: string;
  posterGradient: [string, string, string];
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  'classic-gold': {
    id: 'classic-gold',
    name: '黑金绯红',
    tagline: '经典星光 · 暖金与圣诞红',
    bgColor: '#070b18',
    bgGradient: 'radial-gradient(circle at 50% 42%, #131c38 0%, #070b18 65%, #03050c 100%)',
    panelBg: 'rgba(11, 16, 34, 0.80)',
    borderSubtle: 'rgba(255, 217, 138, 0.28)',
    textPrimary: '#fff8ec',
    textMuted: 'rgba(255, 248, 236, 0.68)',
    accentPrimary: '#ffd98a',
    accentSecondary: '#ff5964',
    iceAccent: '#9fd8ff',
    particleColor1: '#ffd98a',
    particleColor2: '#ff5964',
    boxColor1: '#c82d42',
    boxColor2: '#ffd98a',
    bellColor: '#ffd478',
    strandColors: ['#ffd98a', '#ff5964', '#9fd8ff'],
    ribbonColor1: '#ffd98a',
    ribbonColor2: '#ff7a8a',
    haloColor: '#ffce7a',
    snowTint: '#ffffff',
    titleGradient: 'from-amber-200 via-yellow-300 to-red-300',
    posterGradient: ['#162040', '#090e20', '#04060f'],
  },
  'aurora-ice': {
    id: 'aurora-ice',
    name: '极光冰蓝',
    tagline: '极夜星轨 · 冰晶与幻紫',
    bgColor: '#050d1c',
    bgGradient: 'radial-gradient(circle at 50% 40%, #0e2747 0%, #050d1c 65%, #02060f 100%)',
    panelBg: 'rgba(9, 20, 38, 0.82)',
    borderSubtle: 'rgba(147, 226, 255, 0.28)',
    textPrimary: '#eef8ff',
    textMuted: 'rgba(238, 248, 255, 0.68)',
    accentPrimary: '#93e2ff',
    accentSecondary: '#b694ff',
    iceAccent: '#ffffff',
    particleColor1: '#93e2ff',
    particleColor2: '#b694ff',
    boxColor1: '#2f6ea8',
    boxColor2: '#9ee8ff',
    bellColor: '#d9f0ff',
    strandColors: ['#93e2ff', '#b694ff', '#ffffff'],
    ribbonColor1: '#8ee5ff',
    ribbonColor2: '#b694ff',
    haloColor: '#8ee5ff',
    snowTint: '#eaf7ff',
    titleGradient: 'from-cyan-200 via-sky-300 to-violet-300',
    posterGradient: ['#102a49', '#071529', '#030812'],
  },
  'rose-twilight': {
    id: 'rose-twilight',
    name: '暮色粉金',
    tagline: '浪漫星河 · 玫瑰金与甜梦粉',
    bgColor: '#130814',
    bgGradient: 'radial-gradient(circle at 50% 40%, #311530 0%, #130814 66%, #070308 100%)',
    panelBg: 'rgba(28, 12, 29, 0.82)',
    borderSubtle: 'rgba(255, 198, 217, 0.28)',
    textPrimary: '#fff2f7',
    textMuted: 'rgba(255, 242, 247, 0.68)',
    accentPrimary: '#ffc6d9',
    accentSecondary: '#ffe1a1',
    iceAccent: '#fff6fa',
    particleColor1: '#ffc6d9',
    particleColor2: '#ffe1a1',
    boxColor1: '#bd456e',
    boxColor2: '#ffe1a1',
    bellColor: '#ffd4e4',
    strandColors: ['#ffc6d9', '#ffe1a1', '#ffffff'],
    ribbonColor1: '#ffc6d9',
    ribbonColor2: '#ffe1a1',
    haloColor: '#ffb8d2',
    snowTint: '#fff3f8',
    titleGradient: 'from-pink-200 via-rose-200 to-amber-200',
    posterGradient: ['#331631', '#180a19', '#09030a'],
  },
  'emerald-forest': {
    id: 'emerald-forest',
    name: '冷杉翡翠',
    tagline: '森林圣诞 · 祖母绿与流金',
    bgColor: '#05120c',
    bgGradient: 'radial-gradient(circle at 50% 42%, #113324 0%, #05120c 66%, #020805 100%)',
    panelBg: 'rgba(9, 24, 17, 0.82)',
    borderSubtle: 'rgba(245, 211, 132, 0.28)',
    textPrimary: '#f3f8f1',
    textMuted: 'rgba(243, 248, 241, 0.68)',
    accentPrimary: '#f5d384',
    accentSecondary: '#e55852',
    iceAccent: '#9bf0bc',
    particleColor1: '#9bf0bc',
    particleColor2: '#f5d384',
    boxColor1: '#1d6b44',
    boxColor2: '#e55852',
    bellColor: '#f5d384',
    strandColors: ['#f5d384', '#e55852', '#9bf0bc'],
    ribbonColor1: '#f5d384',
    ribbonColor2: '#7ee6a8',
    haloColor: '#f5d384',
    snowTint: '#eef8f1',
    titleGradient: 'from-emerald-200 via-amber-200 to-rose-300',
    posterGradient: ['#123324', '#081911', '#030a07'],
  },
};

export const THEME_LIST: ThemePalette[] = Object.values(THEMES);

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}

export function getThemeDecorDefaults(themeId: ThemeId) {
  const t = THEMES[themeId];
  return {
    particleColor1: t.particleColor1,
    particleColor2: t.particleColor2,
    boxColor1: t.boxColor1,
    boxColor2: t.boxColor2,
    bellColor: t.bellColor,
  };
}
