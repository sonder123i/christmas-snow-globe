import LZString from 'lz-string';
import { AUDIO_TRACKS } from '../config/audioTracks';
import { getThemeDecorDefaults, isThemeId } from '../config/themes';
import type { GiftConfig, ThemeId } from '../types/gift';

const BASE_DEFAULTS = getThemeDecorDefaults('classic-gold');

export const DEFAULT_GIFT_CONFIG: GiftConfig = {
  to: '亲爱的你',
  from: '远方的朋友',
  msg: '愿今夜的星光落在你身旁，穿过漫长冬夜带来暖意与好运。新岁常安，万事顺遂，圣诞快乐。',
  theme: 'classic-gold',
  track: 0,
  particleCount: 6000,
  boxCount: 220,
  bellCount: 240,
  ...BASE_DEFAULTS,
};

interface CompactSharePayload {
  v: 2;
  to: string;
  from: string;
  msg: string;
  theme: ThemeId;
  track: number;
  pc?: number;
  bc?: number;
  lc?: number;
  c1?: string;
  c2?: string;
  b1?: string;
  b2?: string;
  bl?: string;
}

const MAX_NAME_LEN = 24;
const MAX_MSG_LEN = 280;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return Array.from(trimmed).slice(0, maxLen).join('');
}

function sanitizeColor(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HEX_COLOR_RE.test(raw) ? raw.toLowerCase() : fallback;
}

function clampTrackIndex(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return 0;
  if (raw < 0 || raw >= AUDIO_TRACKS.length) return 0;
  return raw;
}

function clampCount(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, Math.round(raw)));
}

export function normalizeGiftConfig(input: Partial<GiftConfig>): GiftConfig {
  const theme: ThemeId = isThemeId(input.theme) ? input.theme : DEFAULT_GIFT_CONFIG.theme;
  const themeColors = getThemeDecorDefaults(theme);

  return {
    to: sanitizeText(input.to, DEFAULT_GIFT_CONFIG.to, MAX_NAME_LEN),
    from: sanitizeText(input.from, DEFAULT_GIFT_CONFIG.from, MAX_NAME_LEN),
    msg: sanitizeText(input.msg, DEFAULT_GIFT_CONFIG.msg, MAX_MSG_LEN),
    theme,
    track: clampTrackIndex(input.track),
    particleCount: clampCount(input.particleCount, 1000, 10000, DEFAULT_GIFT_CONFIG.particleCount),
    boxCount: clampCount(input.boxCount, 0, 600, DEFAULT_GIFT_CONFIG.boxCount),
    bellCount: clampCount(input.bellCount, 0, 600, DEFAULT_GIFT_CONFIG.bellCount),
    particleColor1: sanitizeColor(input.particleColor1, themeColors.particleColor1),
    particleColor2: sanitizeColor(input.particleColor2, themeColors.particleColor2),
    boxColor1: sanitizeColor(input.boxColor1, themeColors.boxColor1),
    boxColor2: sanitizeColor(input.boxColor2, themeColors.boxColor2),
    bellColor: sanitizeColor(input.bellColor, themeColors.bellColor),
  };
}

export function encodeSharePayload(config: GiftConfig): string {
  const n = normalizeGiftConfig(config);
  const themeDefaults = getThemeDecorDefaults(n.theme);
  const compact: CompactSharePayload = {
    v: 2,
    to: n.to,
    from: n.from,
    msg: n.msg,
    theme: n.theme,
    track: n.track,
    ...(n.particleCount !== DEFAULT_GIFT_CONFIG.particleCount ? { pc: n.particleCount } : {}),
    ...(n.boxCount !== DEFAULT_GIFT_CONFIG.boxCount ? { bc: n.boxCount } : {}),
    ...(n.bellCount !== DEFAULT_GIFT_CONFIG.bellCount ? { lc: n.bellCount } : {}),
    ...(n.particleColor1 !== themeDefaults.particleColor1 ? { c1: n.particleColor1 } : {}),
    ...(n.particleColor2 !== themeDefaults.particleColor2 ? { c2: n.particleColor2 } : {}),
    ...(n.boxColor1 !== themeDefaults.boxColor1 ? { b1: n.boxColor1 } : {}),
    ...(n.boxColor2 !== themeDefaults.boxColor2 ? { b2: n.boxColor2 } : {}),
    ...(n.bellColor !== themeDefaults.bellColor ? { bl: n.bellColor } : {}),
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(compact));
}

export function decodeSharePayload(encoded: string): GiftConfig {
  if (!encoded || typeof encoded !== 'string') {
    return { ...DEFAULT_GIFT_CONFIG };
  }
  try {
    const jsonText = LZString.decompressFromEncodedURIComponent(encoded);
    if (!jsonText) return { ...DEFAULT_GIFT_CONFIG };
    const parsed = JSON.parse(jsonText) as Partial<CompactSharePayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_GIFT_CONFIG };
    }
    return normalizeGiftConfig({
      to: parsed.to,
      from: parsed.from,
      msg: parsed.msg,
      theme: parsed.theme,
      track: parsed.track,
      particleCount: parsed.pc,
      boxCount: parsed.bc,
      bellCount: parsed.lc,
      particleColor1: parsed.c1,
      particleColor2: parsed.c2,
      boxColor1: parsed.b1,
      boxColor2: parsed.b2,
      bellColor: parsed.bl,
    });
  } catch {
    return { ...DEFAULT_GIFT_CONFIG };
  }
}

export function readGiftConfigFromSearch(search: string): GiftConfig {
  const params = new URLSearchParams(search);
  const encoded = params.get('s');
  if (!encoded) return { ...DEFAULT_GIFT_CONFIG };
  return decodeSharePayload(encoded);
}

export interface EncryptedBundleRef {
  id: string;
  key: string;
}

const BUNDLE_ID_RE = /^[A-Za-z0-9_-]{16,32}$/;
const BUNDLE_KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;

export function readBundleRefFromLocation(
  search: string,
  hash: string
): EncryptedBundleRef | null {
  const params = new URLSearchParams(search);
  const id = params.get('g')?.trim() ?? '';
  if (!BUNDLE_ID_RE.test(id)) return null;

  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(cleanHash);
  const key = hashParams.get('k')?.trim() ?? '';
  if (!BUNDLE_KEY_RE.test(key)) return null;

  return { id, key };
}

export function buildShareUrl(
  config: GiftConfig,
  currentHref: string,
  bundleRef?: EncryptedBundleRef | null
): string {
  const url = new URL(currentHref);
  url.searchParams.set('s', encodeSharePayload(config));
  url.searchParams.delete('lite');
  if (bundleRef && BUNDLE_ID_RE.test(bundleRef.id) && BUNDLE_KEY_RE.test(bundleRef.key)) {
    url.searchParams.set('g', bundleRef.id);
    url.hash = `k=${bundleRef.key}`;
  } else {
    url.searchParams.delete('g');
    url.hash = '';
  }
  return url.toString();
}
