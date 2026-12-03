import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  decodeSharePayload,
  DEFAULT_GIFT_CONFIG,
  encodeSharePayload,
  readBundleRefFromLocation,
  readGiftConfigFromSearch,
} from './shareCodec';

describe('shareCodec', () => {
  it('round-trips Chinese blessings, emojis, theme, counts, and custom colors cleanly', () => {
    const original = {
      ...DEFAULT_GIFT_CONFIG,
      to: '小鹿同学 🦌',
      from: '林深',
      msg: '愿今夜的星光落在你身旁，万事胜意，圣诞快乐！🎄✨',
      theme: 'aurora-ice' as const,
      track: 2,
      particleCount: 8000,
      boxCount: 320,
      bellCount: 180,
      particleColor1: '#aabbcc',
      particleColor2: '#112233',
      boxColor1: '#445566',
      boxColor2: '#778899',
      bellColor: '#eeddcc',
    };

    const encoded = encodeSharePayload(original);
    const decoded = decodeSharePayload(encoded);

    expect(decoded).toEqual(original);
  });

  it('builds and parses full share URLs cleanly', () => {
    const cfg = {
      ...DEFAULT_GIFT_CONFIG,
      to: 'Alice',
      theme: 'rose-twilight' as const,
      track: 1,
      particleColor1: '#ffc6d9',
      particleColor2: '#ffe1a1',
      boxColor1: '#bd456e',
      boxColor2: '#ffe1a1',
      bellColor: '#ffd4e4',
    };
    const urlStr = buildShareUrl(cfg, 'https://example.github.io/christmas-tree/?lite=1');
    const url = new URL(urlStr);

    expect(url.searchParams.has('lite')).toBe(false);
    expect(readGiftConfigFromSearch(url.search)).toEqual(cfg);
  });

  it('falls back safely on corrupted or tampered payloads', () => {
    expect(decodeSharePayload('not-valid-lz-data!!!')).toEqual(DEFAULT_GIFT_CONFIG);
    expect(readGiftConfigFromSearch('')).toEqual(DEFAULT_GIFT_CONFIG);
  });

  it('clamps oversized strings, invalid colors, and out-of-range counts', () => {
    const encoded = encodeSharePayload({
      to: 'A'.repeat(60),
      from: 'B'.repeat(60),
      msg: 'C'.repeat(400),
      theme: 'emerald-forest',
      track: 99,
      particleCount: 99999,
      boxCount: -10,
      bellCount: 9000,
      particleColor1: 'javascript:alert(1)',
      particleColor2: '#f5d384',
      boxColor1: '#1d6b44',
      boxColor2: '#e55852',
      bellColor: '#f5d384',
    });
    const decoded = decodeSharePayload(encoded);

    expect(decoded.to.length).toBe(24);
    expect(decoded.from.length).toBe(24);
    expect(decoded.msg.length).toBe(280);
    expect(decoded.track).toBe(0);
    expect(decoded.particleCount).toBe(10000);
    expect(decoded.boxCount).toBe(0);
    expect(decoded.bellCount).toBe(600);
    expect(decoded.particleColor1).toBe('#9bf0bc');
  });

  it('places encrypted bundle id in ?g and decryption key strictly in #k fragment', () => {
    const bundleRef = {
      id: 'AbCdEfGh12345678_-',
      key: 'secretUrlKey_1234567890abcd',
    };
    const shareUrl = buildShareUrl(
      DEFAULT_GIFT_CONFIG,
      'https://example.github.io/christmas-tree/?s=old&g=stale#k=oldkey',
      bundleRef
    );
    const parsed = new URL(shareUrl);

    expect(parsed.searchParams.get('g')).toBe(bundleRef.id);
    expect(parsed.searchParams.has('k')).toBe(false);
    expect(parsed.hash).toBe(`#k=${bundleRef.key}`);
    expect(readBundleRefFromLocation(parsed.search, parsed.hash)).toEqual(bundleRef);

    const strippedUrl = buildShareUrl(DEFAULT_GIFT_CONFIG, shareUrl);
    const parsedStripped = new URL(strippedUrl);
    expect(parsedStripped.searchParams.has('g')).toBe(false);
    expect(parsedStripped.hash).toBe('');
    expect(readBundleRefFromLocation(parsedStripped.search, parsedStripped.hash)).toBeNull();
  });
});
