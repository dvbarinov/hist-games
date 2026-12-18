/**
 * Детерминированный RNG на mulberry32. Один экземпляр на партию.
 * Состояние сериализуется в лог/сохранение, чтобы партию можно было повторить.
 */
export class Rng {
  readonly initialSeed: number;
  private state: number;

  constructor(seed: number) {
    this.initialSeed = seed >>> 0;
    this.state = this.initialSeed;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Случайное целое от 1 до max включительно. */
  int(max: number): number {
    if (!Number.isInteger(max) || max < 1) throw new Error('max must be a positive integer');
    return Math.floor(this.next() * max) + 1;
  }

  /** Бросок count кубиков с sides гранями. */
  dice(sides: number, count: number): number[] {
    if (!Number.isInteger(sides) || sides < 2) throw new Error('sides must be >= 2');
    if (!Number.isInteger(count) || count < 0) throw new Error('count must be >= 0');
    const result: number[] = [];
    for (let i = 0; i < count; i += 1) result.push(this.int(sides));
    return result;
  }

  getState(): number {
    return this.state >>> 0;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }
}

export function createRng(seed: number): Rng {
  return new Rng(seed);
}
