/** Количество исходов 2d6, дающих сумму >= threshold. */
export function twoD6SuccessCount(threshold: number): number {
  if (!Number.isInteger(threshold) || threshold < 2 || threshold > 13) {
    throw new Error('threshold must be an integer between 2 and 13');
  }
  let count = 0;
  for (let a = 1; a <= 6; a += 1) {
    for (let b = 1; b <= 6; b += 1) {
      if (a + b >= threshold) count += 1;
    }
  }
  return count;
}

export function twoD6SuccessProbability(threshold: number): number {
  return twoD6SuccessCount(threshold) / 36;
}

/** Ожидаемое число успешных активаций до первого провала. */
export function expectedSuccessesBeforeFailure(probability: number): number {
  if (probability <= 0 || probability >= 1) throw new Error('probability must be in (0, 1)');
  return probability / (1 - probability);
}
