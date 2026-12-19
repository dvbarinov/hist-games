import { describe, expect, it } from 'vitest';
import { Rng, countHits, test2d6 } from '../../engine';

describe('dice', () => {
  it('test2d6 returns dice, total, target and success', () => {
    const rng = new Rng(1);
    const result = test2d6(rng, 7, 0);
    expect(result.dice).toHaveLength(2);
    expect(result.total).toBe(result.dice[0] + result.dice[1]);
    expect(result.target).toBe(7);
    expect(result.success).toBe(result.total >= 7);
  });

  it('applies modifier to total but keeps raw dice', () => {
    const rng = new Rng(2);
    const result = test2d6(rng, 7, 2);
    expect(result.total).toBe(result.dice[0] + result.dice[1] + 2);
  });

  it('countHits applies per-die modifier', () => {
    expect(countHits([1, 2, 5, 6], 5, 0)).toBe(2);
    expect(countHits([1, 2, 5, 6], 5, -1)).toBe(1); // long range: 1,1,4,5
    expect(countHits([4, 4], 5, 1)).toBe(2); // close range
  });
});
