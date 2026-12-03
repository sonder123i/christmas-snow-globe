export interface SerializedPhoto {
  name: string;
  mime: string;
  b64: string;
}

interface PlaintextBundleV1 {
  v: 1;
  photos: SerializedPhoto[];
}

export interface EncryptedBundleResult {
  payload: Uint8Array;
  urlKey: string;
  hasPasscode: boolean;
  photoCount: number;
}

export interface DecryptedPhotoItem {
  name: string;
  blob: Blob;
}

export const MAX_BUNDLE_BYTES = 2 * 1024 * 1024;
const HEADER_LEN = 35; // 6B magic + 1B flags + 16B salt + 12B iv
const MIN_BUNDLE_BYTES = 48;
const MAGIC_STR = 'CTENC1';
const FLAG_NONE = 0x00;
const FLAG_PASSCODE = 0x01;
const PBKDF2_ITERATIONS = 120_000;
const MAX_SHARED_PHOTOS = 9;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getCrypto(): Crypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('当前浏览器不支持 Web Crypto 端到端加密');
  }
  return globalThis.crypto;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x4000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(b64Url: string): Uint8Array {
  const normalized = b64Url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad === 0 ? normalized : normalized + '='.repeat(4 - pad);
  return base64ToBytes(padded);
}

async function deriveAesKey(
  urlKeyBytes: Uint8Array,
  salt: Uint8Array,
  passcode: string | undefined,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const subtle = getCrypto().subtle;
  const trimmedPasscode = passcode?.trim() ?? '';

  if (!trimmedPasscode) {
    const baseKey = await subtle.importKey('raw', toArrayBuffer(urlKeyBytes), 'HKDF', false, [
      'deriveKey',
    ]);
    return subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: toArrayBuffer(salt),
        info: toArrayBuffer(textEncoder.encode('christmas-tree-photo-vault-v1')),
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      [usage]
    );
  }

  const passBytes = textEncoder.encode(`:${trimmedPasscode}`);
  const combined = new Uint8Array(urlKeyBytes.length + passBytes.length);
  combined.set(urlKeyBytes, 0);
  combined.set(passBytes, urlKeyBytes.length);

  const pbkdf2Key = await subtle.importKey('raw', toArrayBuffer(combined), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
    },
    pbkdf2Key,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

function validateBundleHeader(bytes: Uint8Array): { flags: number; salt: Uint8Array; iv: Uint8Array } {
  if (bytes.byteLength < MIN_BUNDLE_BYTES) {
    throw new Error('加密数据包不完整或已损坏');
  }
  const magic = textDecoder.decode(bytes.subarray(0, 6));
  if (magic !== MAGIC_STR) {
    throw new Error('不支持的加密数据包格式');
  }
  const flags = bytes[6];
  if (flags !== FLAG_NONE && flags !== FLAG_PASSCODE) {
    throw new Error('未知的加密版本标记');
  }
  return {
    flags,
    salt: bytes.subarray(7, 23),
    iv: bytes.subarray(23, 35),
  };
}

export function peekBundleNeedsPasscode(buf: ArrayBuffer): boolean {
  const header = validateBundleHeader(new Uint8Array(buf));
  return header.flags === FLAG_PASSCODE;
}

export async function encryptPhotoBundle(
  photos: SerializedPhoto[],
  passcode?: string
): Promise<EncryptedBundleResult> {
  if (photos.length === 0) {
    throw new Error('请先至少上传 1 张照片');
  }

  const cryptoApi = getCrypto();
  const trimmedPass = passcode?.trim() ?? '';
  const hasPasscode = trimmedPass.length > 0;

  const urlKeyBytes = cryptoApi.getRandomValues(new Uint8Array(16));
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));

  const bodyObj: PlaintextBundleV1 = { v: 1, photos };
  const plaintext = textEncoder.encode(JSON.stringify(bodyObj));
  const aesKey = await deriveAesKey(urlKeyBytes, salt, trimmedPass, 'encrypt');

  const cipherBuf = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    aesKey,
    toArrayBuffer(plaintext)
  );
  const cipherBytes = new Uint8Array(cipherBuf);

  const payload = new Uint8Array(HEADER_LEN + cipherBytes.byteLength);
  payload.set(textEncoder.encode(MAGIC_STR), 0);
  payload[6] = hasPasscode ? FLAG_PASSCODE : FLAG_NONE;
  payload.set(salt, 7);
  payload.set(iv, 23);
  payload.set(cipherBytes, HEADER_LEN);

  if (payload.byteLength > MAX_BUNDLE_BYTES) {
    throw new Error('照片加密包超过 2MB 上限，请减少照片数量后重试');
  }

  return {
    payload,
    urlKey: bytesToBase64Url(urlKeyBytes),
    hasPasscode,
    photoCount: photos.length,
  };
}

export async function decryptPhotoBundle(
  buf: ArrayBuffer,
  urlKey: string,
  passcode?: string
): Promise<DecryptedPhotoItem[]> {
  const bytes = new Uint8Array(buf);
  const { flags, salt, iv } = validateBundleHeader(bytes);

  if (!urlKey || !urlKey.trim()) {
    throw new Error('分享链接缺少解密密钥');
  }

  let urlKeyBytes: Uint8Array;
  try {
    urlKeyBytes = base64UrlToBytes(urlKey.trim());
  } catch {
    throw new Error('分享链接中的解密密钥格式无效');
  }

  if (urlKeyBytes.byteLength < 16) {
    throw new Error('分享链接中的解密密钥长度无效');
  }

  const trimmedPass = passcode?.trim() ?? '';
  if (flags === FLAG_PASSCODE && !trimmedPass) {
    throw new Error('需要输入解锁暗号');
  }

  const aesKey = await deriveAesKey(
    urlKeyBytes,
    salt,
    flags === FLAG_PASSCODE ? trimmedPass : undefined,
    'decrypt'
  );

  let plaintextBuf: ArrayBuffer;
  try {
    const cipherSlice = bytes.subarray(HEADER_LEN);
    plaintextBuf = await getCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      aesKey,
      toArrayBuffer(cipherSlice)
    );
  } catch {
    throw new Error(flags === FLAG_PASSCODE ? '暗号不正确或链接密钥无效' : '无法解密照片，链接可能已损坏');
  }

  const decoded = JSON.parse(textDecoder.decode(plaintextBuf)) as Partial<PlaintextBundleV1>;
  if (decoded.v !== 1 || !Array.isArray(decoded.photos)) {
    throw new Error('照片包数据结构无效');
  }

  return decoded.photos
    .filter(
      (item): item is SerializedPhoto =>
        Boolean(item) &&
        typeof item.name === 'string' &&
        typeof item.mime === 'string' &&
        typeof item.b64 === 'string'
    )
    .map((item) => {
      const safeMime = item.mime.startsWith('image/') ? item.mime : 'image/jpeg';
      const raw = base64ToBytes(item.b64);
      return {
        name: item.name.slice(0, 64) || '回忆照片',
        blob: new Blob([toArrayBuffer(raw)], { type: safeMime }),
      };
    });
}

function loadHtmlImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取图片内容'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function compressImageBlob(
  blob: Blob,
  name: string,
  options: { maxEdge?: number; quality?: number } = {}
): Promise<SerializedPhoto> {
  const maxEdge = options.maxEdge ?? 900;
  const quality = options.quality ?? 0.78;
  const img = await loadHtmlImage(blob);

  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('浏览器画布初始化失败');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let encoded = await canvasToBlob(canvas, 'image/webp', quality);
  let mime = 'image/webp';
  if (!encoded || encoded.type !== 'image/webp') {
    encoded = await canvasToBlob(canvas, 'image/jpeg', quality);
    mime = 'image/jpeg';
  }
  if (!encoded) {
    throw new Error('照片压缩失败');
  }

  const bytes = new Uint8Array(await encoded.arrayBuffer());
  return {
    name: name.slice(0, 64),
    mime,
    b64: bytesToBase64(bytes),
  };
}

export async function buildEncryptedPhotoBundleFromBlobs(
  items: Array<{ blob: Blob; name: string }>,
  passcode?: string
): Promise<EncryptedBundleResult> {
  const capped = items.slice(0, MAX_SHARED_PHOTOS);
  if (capped.length === 0) {
    throw new Error('请先在下方上传至少 1 张照片');
  }

  const standard = await Promise.all(
    capped.map((item) => compressImageBlob(item.blob, item.name, { maxEdge: 900, quality: 0.78 }))
  );

  try {
    return await encryptPhotoBundle(standard, passcode);
  } catch {
    // Retry with tighter budget if user uploaded a large multi-photo batch
    const compact = await Promise.all(
      capped.map((item) => compressImageBlob(item.blob, item.name, { maxEdge: 620, quality: 0.64 }))
    );
    return encryptPhotoBundle(compact, passcode);
  }
}

export async function uploadEncryptedBundle(
  apiBaseUrl: string,
  payload: Uint8Array,
  ttlDays: 7 | 30 = 30
): Promise<{ id: string; ttlDays: number }> {
  if (!apiBaseUrl) {
    throw new Error('尚未配置私密照片暂存服务地址');
  }
  const url = `${apiBaseUrl.replace(/\/+$/, '')}/api/bundle?ttl=${ttlDays}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: toArrayBuffer(payload),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) detail = `：${data.error}`;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(`加密上传失败 (${res.status})${detail}`);
  }
  return (await res.json()) as { id: string; ttlDays: number };
}

export async function fetchEncryptedBundle(apiBaseUrl: string, id: string): Promise<ArrayBuffer> {
  if (!apiBaseUrl) {
    throw new Error('尚未配置私密照片读取服务地址');
  }
  const url = `${apiBaseUrl.replace(/\/+$/, '')}/api/bundle/${encodeURIComponent(id)}`;
  const res = await fetch(url, { method: 'GET' });
  if (res.status === 404) {
    throw new Error('私密照片包已过期或不存在（可能已超过保留期）');
  }
  if (!res.ok) {
    throw new Error(`读取加密照片失败 (${res.status})`);
  }
  return res.arrayBuffer();
}
