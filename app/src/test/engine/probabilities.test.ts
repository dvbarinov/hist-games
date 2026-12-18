import { describe, expect, it } from 'vitest';
import {
  expectedSuccessesBeforeFailure,
  twoD6SuccessCount,
  twoD6SuccessProbability,
} from '../../engine/probabilities';

describe('2d6 probabilities', () => {
  it('считает успешные исходы для порогов 5+/6+/7+/8+', () => {
    expect(twoD6SuccessCount(5)).toBe(30);
    expect(twoD6SuccessCount(6)).toBe(26);
    expect(twoD6SuccessCount(7)).toBe(21);
    expect(twoD6SuccessCount(8)).toBe(15);
  });

  it('бонус офицера +1 снижает требуемую сумму на единицу', () => {
    expect(twoD6SuccessCount(4)).toBe(33);
    expect(twoD6SuccessCount(5)).toBe(30);
    expect(twoD6SuccessCount(6)).toBe(26);
    expect(twoD6SuccessCount(7)).toBe(21);
  });

  it('вероятности совпадают с ожидаемыми долями', () => {
    expect(twoD6SuccessProbability(7)).toBeCloseTo(21 / 36, 6);
    expect(twoD6SuccessProbability(4)).toBeCloseTo(33 / 36, 6);
  });

  it('ожидаемое число успехов до провала', () => {
    expect(expectedSuccessesBeforeFailure(30 / 36)).toBeCloseTo(5.0, 1);
    expect(expectedSuccessesBeforeFailure(26 / 36)).toBeCloseTo(2.6, 1);
    expect(expectedSuccessesBeforeFailure(21 / 36)).toBeCloseTo(1.4, 1);
    expect(expectedSuccessesBeforeFailure(33 / 36)).toBeCloseTo(11.0, 1);
  });

  it('отвергает некорректные пороги', () => {
    expect(() => twoD6SuccessCount(1)).toThrow();
    expect(() => twoD6SuccessCount(14)).toThrow();
  });
});
