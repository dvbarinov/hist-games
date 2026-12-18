import { describe, expect, it } from 'vitest';
import { createRng } from '../../engine/rng';

describe('Rng', () => {
  it('одинаковый seed даёт одинаковую последовательность', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    expect(a.dice(6, 30)).toEqual(b.dice(6, 30));
  });

  it('разный seed даёт разные последовательности', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.dice(6, 20)).not.toEqual(b.dice(6, 20));
  });

  it('int возвращает значения 1..max', () => {
    const rng = createRng(7);
    for (let i = 0; i < 200; i += 1) {
      const value = rng.int(6);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  it('dice возвращает запрошенное число кубиков', () => {
    const rng = createRng(99);
    expect(rng.dice(6, 12)).toHaveLength(12);
    expect(rng.dice(6, 0)).toEqual([]);
  });

  it('состояние можно сохранить и восстановить', () => {
    const rng = createRng(42);
    rng.dice(6, 5);
    const saved = rng.getState();
    const expected = rng.dice(6, 3);

    rng.setState(saved);
    expect(rng.dice(6, 3)).toEqual(expected);
  });

  it('сохраняет исходный seed', () => {
    expect(createRng(777).initialSeed).toBe(777);
  });
});
