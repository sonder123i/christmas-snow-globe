import type { GestureKind } from '../types/gift';

export interface HandLandmark {
  x: number;
  y: number;
  z?: number;
}

function dist2D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function countExtendedFingers(hand: HandLandmark[]): number {
  const wrist = hand[0];
  const fingerPairs: Array<[number, number]> = [
    [8, 6],   // index
    [12, 10], // middle
    [16, 14], // ring
    [20, 18], // pinky
  ];
  let extended = 0;
  for (const [tipIdx, pipIdx] of fingerPairs) {
    if (dist2D(wrist, hand[tipIdx]) > dist2D(wrist, hand[pipIdx]) * 1.12) {
      extended += 1;
    }
  }
  // Thumb extension relative to pinky base
  if (dist2D(hand[4], hand[17]) > dist2D(hand[3], hand[17]) * 1.1) {
    extended += 1;
  }
  return extended;
}

/**
 * Classifies MediaPipe Hands normalized landmarks into scale-invariant app gestures:
 * - 'heart': two hands forming an arch with index & thumb tips meeting
 * - 'pinch': thumb tip (4) and index tip (8) pinched relative to palm size
 * - 'open': four or more fingers extended
 * - 'idle': neutral / resting hand
 */
export function classifyHandLandmarks(hands: HandLandmark[][]): {
  gesture: GestureKind;
  pointerX: number;
  pointerY: number;
} {
  if (!hands || hands.length === 0 || hands[0].length < 21) {
    return { gesture: 'idle', pointerX: 0.5, pointerY: 0.5 };
  }

  const primary = hands[0];
  // Mirror X for natural selfie interaction
  const pointerX = Math.min(1, Math.max(0, 1 - primary[8].x));
  const pointerY = Math.min(1, Math.max(0, primary[8].y));

  // Two-hand heart detection
  if (hands.length >= 2 && hands[1].length >= 21) {
    const second = hands[1];
    const palmA = Math.max(0.05, dist2D(primary[0], primary[9]));
    const palmB = Math.max(0.05, dist2D(second[0], second[9]));
    const avgPalm = (palmA + palmB) * 0.5;
    const indexGap = dist2D(primary[8], second[8]) / avgPalm;
    const thumbGap = dist2D(primary[4], second[4]) / avgPalm;
    if (indexGap < 0.72 && thumbGap < 0.72) {
      return {
        gesture: 'heart',
        pointerX: Math.min(1, Math.max(0, 1 - (primary[8].x + second[8].x) * 0.5)),
        pointerY: Math.min(1, Math.max(0, (primary[8].y + second[8].y) * 0.5)),
      };
    }
  }

  const palmSize = Math.max(0.05, dist2D(primary[0], primary[9]));
  const pinchRatio = dist2D(primary[4], primary[8]) / palmSize;
  if (pinchRatio < 0.38) {
    return { gesture: 'pinch', pointerX, pointerY };
  }

  const extendedCount = countExtendedFingers(primary);
  if (extendedCount >= 4) {
    return { gesture: 'open', pointerX, pointerY };
  }

  return { gesture: 'idle', pointerX, pointerY };
}
