import { describe, expect, it } from 'vitest';
import { classifyHandLandmarks, type HandLandmark } from './gestureClassifier';

function makeBaseHand(offsetX = 0): HandLandmark[] {
  const pts: HandLandmark[] = Array.from({ length: 21 }, () => ({ x: 0.5 + offsetX, y: 0.5 }));
  pts[0] = { x: 0.5 + offsetX, y: 0.8 };   // wrist
  pts[9] = { x: 0.5 + offsetX, y: 0.5 };   // middle MCP (palm height = 0.3)
  pts[17] = { x: 0.6 + offsetX, y: 0.55 }; // pinky MCP
  return pts;
}

describe('classifyHandLandmarks', () => {
  it('returns idle when no hands are detected', () => {
    expect(classifyHandLandmarks([]).gesture).toBe('idle');
  });

  it('detects open palm when fingers extend outward from wrist', () => {
    const hand = makeBaseHand();
    // Extended thumb & 4 fingers
    hand[3] = { x: 0.42, y: 0.62 };
    hand[4] = { x: 0.32, y: 0.58 };
    hand[6] = { x: 0.44, y: 0.45 };
    hand[8] = { x: 0.42, y: 0.25 };
    hand[10] = { x: 0.5, y: 0.42 };
    hand[12] = { x: 0.5, y: 0.2 };
    hand[14] = { x: 0.56, y: 0.44 };
    hand[16] = { x: 0.58, y: 0.23 };
    hand[18] = { x: 0.62, y: 0.48 };
    hand[20] = { x: 0.65, y: 0.3 };

    const res = classifyHandLandmarks([hand]);
    expect(res.gesture).toBe('open');
  });

  it('detects pinch when thumb tip meets index tip', () => {
    const hand = makeBaseHand();
    hand[4] = { x: 0.44, y: 0.38 };
    hand[8] = { x: 0.46, y: 0.39 };

    const res = classifyHandLandmarks([hand]);
    expect(res.gesture).toBe('pinch');
  });

  it('detects two-hand heart when both hands meet at thumb & index tips', () => {
    const left = makeBaseHand(-0.08);
    const right = makeBaseHand(0.08);

    left[4] = { x: 0.49, y: 0.55 };
    left[8] = { x: 0.48, y: 0.32 };
    right[4] = { x: 0.52, y: 0.55 };
    right[8] = { x: 0.51, y: 0.32 };

    const res = classifyHandLandmarks([left, right]);
    expect(res.gesture).toBe('heart');
  });
});
