import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const sourceDir = join(projectRoot, 'node_modules', '@mediapipe', 'hands');
const targetDir = join(projectRoot, 'public', 'mediapipe', 'hands');

if (!existsSync(sourceDir)) {
  console.warn('[sync-mediapipe] @mediapipe/hands not found in node_modules, skipping.');
  process.exit(0);
}

mkdirSync(targetDir, { recursive: true });

const allowedExt = new Set(['.js', '.wasm', '.tflite', '.binarypb', '.data']);
let copiedCount = 0;

for (const entry of readdirSync(sourceDir)) {
  const fullSrc = join(sourceDir, entry);
  if (!statSync(fullSrc).isFile()) continue;
  const dotIdx = entry.lastIndexOf('.');
  const ext = dotIdx >= 0 ? entry.slice(dotIdx) : '';
  if (!allowedExt.has(ext)) continue;
  cpSync(fullSrc, join(targetDir, entry), { force: true });
  copiedCount += 1;
}

console.log(`[sync-mediapipe] Synced ${copiedCount} MediaPipe Hands runtime assets to public/mediapipe/hands.`);
