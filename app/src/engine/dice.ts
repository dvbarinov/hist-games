import { Rng } from './rng';
import type { TestResult } from './types';

export function roll2d6(rng: Rng): TestResult {
  const dice = rng.dice(6, 2);
  const total = dice[0] + dice[1];
  const doubles = dice[0] === dice[1] && (dice[0] === 1 || dice[0] === 6) ? (dice[0] as 1 | 6) : null;
  return { success: false, dice, total, target: 0, doubles };
}

export function test2d6(rng: Rng, target: number, modifier = 0): TestResult {
  const roll = roll2d6(rng);
  const total = roll.total + modifier;
  return {
    ...roll,
    total,
    target,
    success: total >= target,
  };
}

export function rollD6(rng: Rng, count: number): number[] {
  return rng.dice(6, count);
}

export function countHits(dice: number[], hitValue: number, modifierPerDie = 0): number {
  return dice.filter((die) => die + modifierPerDie >= hitValue).length;
}
