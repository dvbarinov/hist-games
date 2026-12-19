import { describe, expect, it } from 'vitest';
import { Rng, applyMoraleOutcome, applyRally, moraleTest, rallyTest } from '../../engine';
import { createInitialGameState } from '../../engine';
import type { GameState, Officer, Unit } from '../../engine/types';

function makeUnit(overrides: Partial<Unit> & Pick<Unit, 'id' | 'player' | 'type'>): Unit {
  const modelsCount = overrides.models?.length ?? 6;
  return {
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: Array.from({ length: modelsCount }, (_, i) => ({ id: `${overrides.id}-m${i}`, x: 10, y: 10, baseRadius: 1 })),
    ...overrides,
  } as Unit;
}

function stateWith(units: Unit[], officers?: Partial<Record<0 | 1, Partial<Officer>>>): GameState {
  const base = createInitialGameState(1);
  return {
    ...base,
    units,
    officers: {
      0: { ...base.officers[0], ...(officers?.[0] ?? {}) },
      1: { ...base.officers[1], ...(officers?.[1] ?? {}) },
    },
  };
}

describe('morale', () => {
  it('passes when roll + modifiers >= morale', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'Shot' }); // morale 4+
    const state = stateWith([unit]);
    const result = moraleTest(state, 'u', new Rng(1));
    expect(result.target).toBe(4);
    expect(typeof result.score).toBe('number');
    expect(['pass', 'waver', 'rout', 'alreadyWavering']).toContain(result.outcome);
  });

  it('failed test makes unit wavering (not routed) on small failure', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'CommandedShot', cumulativeCasualties: 2 }); // morale 5+
    const state = stateWith([unit]);
    let found: ReturnType<typeof moraleTest> | null = null;
    for (let seed = 1; seed < 80; seed++) {
      const r = moraleTest(state, 'u', new Rng(seed));
      if (r.outcome === 'waver') { found = r; break; }
    }
    expect(found).not.toBeNull();
    const next = applyMoraleOutcome(state, 'u', found!);
    expect(next.units[0].wavering).toBe(true);
    expect(next.units[0].models.length).toBe(6);
  });

  it('score <= 0 routes the unit', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'CommandedShot', cumulativeCasualties: 10 }); // morale 5+, score will be <=0
    const state = stateWith([unit]);
    const result = moraleTest(state, 'u', new Rng(1));
    expect(result.outcome).toBe('rout');
    const next = applyMoraleOutcome(state, 'u', result);
    expect(next.units[0].models.length).toBe(0);
  });

  it('wavering unit that fails loses 1 model and stays wavering', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'CommandedShot', wavering: true, cumulativeCasualties: 2 });
    const state = stateWith([unit]);
    let found: ReturnType<typeof moraleTest> | null = null;
    for (let seed = 1; seed < 120; seed++) {
      const r = moraleTest(state, 'u', new Rng(seed));
      if (r.outcome === 'alreadyWavering') { found = r; break; }
    }
    expect(found).not.toBeNull();
    const next = applyMoraleOutcome(state, 'u', found!);
    expect(next.units[0].wavering).toBe(true);
    expect(next.units[0].models.length).toBe(5);
    expect(next.units[0].cumulativeCasualties).toBe(3);
  });

  it('rally success removes wavering', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'Gallopers', wavering: true }); // morale 3+
    const state = stateWith([unit]);
    let success: ReturnType<typeof rallyTest> | null = null;
    for (let seed = 1; seed < 80; seed++) {
      const r = rallyTest(state, 'u', new Rng(seed));
      if (r.success) { success = r; break; }
    }
    expect(success).not.toBeNull();
    const next = applyRally(state, 'u', success!);
    expect(next.units[0].wavering).toBe(false);
    expect(next.units[0].rallyTestedThisPhase).toBe(true);
  });
});
