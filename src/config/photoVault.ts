const DEFAULT_PHOTO_VAULT_URL = 'https://christmas-tree-photo-vault.kleinsonder565.workers.dev';

/**
 * Returns the public base URL of the Cloudflare Worker storing encrypted photo bundles.
 * Only ciphertext + random IV/salt are ever sent to this endpoint; decryption keys live
 * strictly in the URL #k= fragment and never reach the server.
 */
export function getPhotoVaultBaseUrl(): string {
  const override = (import.meta.env.VITE_PHOTO_VAULT_URL as string | undefined)?.trim();
  const raw = override || DEFAULT_PHOTO_VAULT_URL;
  return raw.replace(/\/+$/, '');
}
