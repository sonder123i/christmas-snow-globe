import { describe, expect, it } from 'vitest';
import { getChristmasCountdown } from './countdown';

describe('getChristmasCountdown', () => {
  it('computes exact remaining days, hours, minutes, seconds before Dec 25', () => {
    const sample = new Date(2026, 11, 20, 12, 30, 15);
    const res = getChristmasCountdown(sample);

    expect(res.isChristmasDay).toBe(false);
    expect(res.targetYear).toBe(2026);
    expect(res.days).toBe(4);
    expect(res.hours).toBe(11);
    expect(res.minutes).toBe(29);
    expect(res.seconds).toBe(45);
  });

  it('marks Dec 25 as Christmas Day regardless of hour', () => {
    const dec25 = new Date(2026, 11, 25, 18, 45, 0);
    const res = getChristmasCountdown(dec25);

    expect(res.isChristmasDay).toBe(true);
    expect(res.days).toBe(0);
    expect(res.hours).toBe(0);
  });

  it('rolls target year forward on Dec 26+', () => {
    const dec26 = new Date(2026, 11, 26, 0, 0, 0);
    const res = getChristmasCountdown(dec26);

    expect(res.isChristmasDay).toBe(false);
    expect(res.targetYear).toBe(2027);
    expect(res.days).toBe(364);
  });
});
