import { describe, expect, it } from 'vitest';
import { Rng, createInitialGameState, resolveShoot } from '../../engine';
import type { GameState, Unit } from '../../engine/types';

function makeUnit(overrides: Partial<Unit> & Pick<Unit, 'id' | 'player' | 'type'>): Unit {
  const defaults: Record<string, number> = { Pike: 12, Shot: 12, CommandedShot: 6, Dragoons: 6, Gallopers: 6 };
  const count = overrides.models?.length ?? (defaults[overrides.type] ?? 6);
  return {
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: Array.from({ length: count }, (_, i) => ({ id: `${overrides.id}-m${i}`, x: 10, y: 10, baseRadius: 1 })),
    ...overrides,
  } as Unit;
}

function state(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units };
}

describe('shoot', () => {
  it('rolls one die per model and can cause casualties', () => {
    const shooter = makeUnit({ id: 's', player: 0, type: 'Shot' }); // 12 dice, shoot 6+
    const target = makeUnit({ id: 't', player: 1, type: 'Pike' }); // stamina 3
    // find a seed that yields at least some hits
    let found: ReturnType<typeof resolveShoot> | null = null;
    for (let seed = 1; seed < 100; seed++) {
      const r = resolveShoot(state([shooter, target]), 's', 't', new Rng(seed));
      if (r.result.hits > 0) { found = r; break; }
    }
    expect(found).not.toBeNull();
    expect(found!.result.diceRolled).toBe(12);
    expect(found!.result.hits).toBeGreaterThan(0);
  });

  it('long range and cover reduce effective hits', () => {
    const shooter = makeUnit({ id: 's', player: 0, type: 'Shot' });
    const target = makeUnit({ id: 't', player: 1, type: 'Pike' });
    // Compare same seed with/without penalties
    const seed = 7;
    const plain = resolveShoot(state([shooter, target]), 's', 't', new Rng(seed));
    const penalized = resolveShoot(state([shooter, target]), 's', 't', new Rng(seed), { longRange: true, targetInCover: true });
    expect(penalized.result.hits).toBeLessThanOrEqual(plain.result.hits);
  });

  it('cover gives +1 stamina to target', () => {
    const shooter = makeUnit({ id: 's', player: 0, type: 'Shot' });
    const target = makeUnit({ id: 't', player: 1, type: 'Shot' }); // stamina 2 normally
    // find a seed with some hits
    for (let seed = 1; seed < 100; seed++) {
      const plain = resolveShoot(state([shooter, target]), 's', 't', new Rng(seed));
      const covered = resolveShoot(state([shooter, target]), 's', 't', new Rng(seed), { targetInCover: true });
      if (plain.result.hits >= 2) {
        // stamina 2 vs 3 means fewer or equal casualties
        expect(covered.result.casualties).toBeLessThanOrEqual(plain.result.casualties);
        return;
      }
    }
    throw new Error('no suitable seed found');
  });
});
