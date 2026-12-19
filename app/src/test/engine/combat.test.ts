import { describe, expect, it } from 'vitest';
import { casualtiesFromHits, isAboveHalf, removeCasualties, unitStamina } from '../../engine';
import type { GameState, Unit } from '../../engine/types';
import { createInitialGameState } from '../../engine';

function makeUnit(overrides: Partial<Unit> & Pick<Unit, 'id' | 'player' | 'type' | 'models'>): Unit {
  return {
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    ...overrides,
  } as Unit;
}

describe('combat helpers', () => {
  it('isAboveHalf uses 7+ for 12 models and 4+ for 6', () => {
    const pike = makeUnit({ id: 'p', player: 0, type: 'Pike', models: Array.from({ length: 7 }, (_, i) => ({ id: `m${i}`, x: 0, y: 0, baseRadius: 1 })) });
    const pike6 = makeUnit({ id: 'p2', player: 0, type: 'Pike', models: Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, x: 0, y: 0, baseRadius: 1 })) });
    const commanded = makeUnit({ id: 's', player: 0, type: 'CommandedShot', models: Array.from({ length: 4 }, (_, i) => ({ id: `m${i}`, x: 0, y: 0, baseRadius: 1 })) });
    const commanded3 = makeUnit({ id: 's2', player: 0, type: 'CommandedShot', models: Array.from({ length: 3 }, (_, i) => ({ id: `m${i}`, x: 0, y: 0, baseRadius: 1 })) });
    expect(isAboveHalf(pike)).toBe(true);
    expect(isAboveHalf(pike6)).toBe(false);
    expect(isAboveHalf(commanded)).toBe(true);
    expect(isAboveHalf(commanded3)).toBe(false);
  });

  it('casualtiesFromHits uses stamina threshold, excess ignored', () => {
    expect(casualtiesFromHits(5, 3)).toEqual({ casualties: 1, excess: 2 });
    expect(casualtiesFromHits(6, 3)).toEqual({ casualties: 2, excess: 0 });
    expect(casualtiesFromHits(2, 3)).toEqual({ casualties: 0, excess: 2 });
  });

  it('rough terrain in combat rewrites stamina to 2 (cover gives +1)', () => {
    const trotters = makeUnit({ id: 't', player: 0, type: 'Trotters', models: [] });
    expect(unitStamina(trotters, { terrain: 'open', vsShooting: false })).toBe(3);
    expect(unitStamina(trotters, { terrain: 'rough', vsShooting: false })).toBe(2);
    expect(unitStamina(trotters, { terrain: 'cover', vsShooting: false })).toBe(4);
    expect(unitStamina(trotters, { terrain: 'roughCover', vsShooting: false })).toBe(3);
  });

  it('shooting uses only cover bonus, not rough rewrite', () => {
    const trotters = makeUnit({ id: 't', player: 0, type: 'Trotters', models: [] });
    expect(unitStamina(trotters, { terrain: 'open', vsShooting: true })).toBe(3);
    expect(unitStamina(trotters, { terrain: 'rough', vsShooting: true })).toBe(3);
    expect(unitStamina(trotters, { terrain: 'cover', vsShooting: true })).toBe(4);
  });

  it('removeCasualties removes models and increments cumulativeCasualties', () => {
    const state: GameState = {
      ...createInitialGameState(1),
      units: [
        makeUnit({
          id: 'u',
          player: 0,
          type: 'Shot',
          models: [
            { id: 'm1', x: 0, y: 0, baseRadius: 1 },
            { id: 'm2', x: 0, y: 0, baseRadius: 1 },
            { id: 'm3', x: 0, y: 0, baseRadius: 1 },
          ],
        }),
      ],
    };
    const next = removeCasualties(state, 'u', 2);
    expect(next.units[0].models).toHaveLength(1);
    expect(next.units[0].cumulativeCasualties).toBe(2);
  });
});
