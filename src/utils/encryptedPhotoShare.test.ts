import { describe, expect, it } from 'vitest';
import {
  base64UrlToBytes,
  bytesToBase64,
  bytesToBase64Url,
  decryptPhotoBundle,
  encryptPhotoBundle,
  peekBundleNeedsPasscode,
  type SerializedPhoto,
} from './encryptedPhotoShare';

function makeSamplePhotos(): SerializedPhoto[] {
  const bytesA = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x01, 0x02, 0x03, 0x04]);
  const bytesB = new Uint8Array(32_768);
  for (let i = 0; i < bytesB.length; i += 1) {
    bytesB[i] = i % 251;
  }
  return [
    { name: '雪夜合照.webp', mime: 'image/webp', b64: bytesToBase64(bytesA) },
    { name: 'christmas-2026.jpg', mime: 'image/jpeg', b64: bytesToBase64(bytesB) },
  ];
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

describe('encryptedPhotoShare', () => {
  it('round-trips base64url encoding cleanly without padding', () => {
    const raw = new Uint8Array([0, 1, 255, 128, 63, 62, 10, 20, 30, 40]);
    const encoded = bytesToBase64Url(raw);
    expect(encoded.includes('=')).toBe(false);
    expect(encoded.includes('+')).toBe(false);
    expect(encoded.includes('/')).toBe(false);
    expect(base64UrlToBytes(encoded)).toEqual(raw);
  });

  it('encrypts and decrypts photos using URL key alone when no passcode is set', async () => {
    const samples = makeSamplePhotos();
    const { payload, urlKey, hasPasscode, photoCount } = await encryptPhotoBundle(samples);

    expect(hasPasscode).toBe(false);
    expect(photoCount).toBe(2);
    expect(urlKey.length).toBeGreaterThanOrEqual(22);

    const buf = toArrayBuffer(payload);
    expect(peekBundleNeedsPasscode(buf)).toBe(false);

    const decrypted = await decryptPhotoBundle(buf, urlKey);
    expect(decrypted.map((p) => p.name)).toEqual(['雪夜合照.webp', 'christmas-2026.jpg']);
    expect(decrypted[0].blob.type).toBe('image/webp');
    expect(decrypted[1].blob.type).toBe('image/jpeg');
    expect(new Uint8Array(await decrypted[1].blob.arrayBuffer()).byteLength).toBe(32_768);
  });

  it('requires and verifies the passcode when passcode protection is enabled', async () => {
    const samples = makeSamplePhotos();
    const { payload, urlKey, hasPasscode } = await encryptPhotoBundle(samples, '1225平安夜');
    expect(hasPasscode).toBe(true);

    const buf = toArrayBuffer(payload);
    expect(peekBundleNeedsPasscode(buf)).toBe(true);

    await expect(decryptPhotoBundle(buf, urlKey)).rejects.toThrow('需要输入解锁暗号');
    await expect(decryptPhotoBundle(buf, urlKey, '错误暗号')).rejects.toThrow('暗号不正确');

    const decrypted = await decryptPhotoBundle(buf, urlKey, '1225平安夜');
    expect(decrypted).toHaveLength(2);
    expect(decrypted[0].name).toBe('雪夜合照.webp');
  });

  it('rejects wrong URL key, tampered ciphertext, or invalid headers', async () => {
    const samples = makeSamplePhotos();
    const { payload, urlKey } = await encryptPhotoBundle(samples);

    const wrongKey = bytesToBase64Url(new Uint8Array(16).fill(7));
    await expect(decryptPhotoBundle(toArrayBuffer(payload), wrongKey)).rejects.toThrow('无法解密照片');

    const tampered = new Uint8Array(payload);
    tampered[tampered.length - 1] ^= 0xff;
    await expect(decryptPhotoBundle(toArrayBuffer(tampered), urlKey)).rejects.toThrow('无法解密照片');

    const badHeader = new Uint8Array(64).fill(0);
    expect(() => peekBundleNeedsPasscode(toArrayBuffer(badHeader))).toThrow('不支持的加密数据包格式');
  });
});
