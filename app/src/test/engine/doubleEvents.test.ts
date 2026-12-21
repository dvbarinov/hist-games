import { describe, expect, it } from 'vitest';
import { applyActivationDouble, createInitialGameState } from '../../engine';
import type { Rng } from '../../engine';
import type { GameState, Unit, UnitType } from '../../engine/types';

const fixedRng = (roll: number) => ({ int: () => roll }) as unknown as Rng;

function makeUnit(id: string, player: 0 | 1, type: UnitType, x: number, overrides: Partial<Unit> = {}): Unit {
  return {
    id,
    player,
    type,
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: [{ id: `${id}-m1`, x, y: 10, baseRadius: 1 }],
    ...overrides,
  } as Unit;
}

function state(units: Unit[], overrides: Partial<GameState> = {}): GameState {
  const base = createInitialGameState(1);
  return { ...base, units, ...overrides };
}

describe('double 1/6 event table (§13.9)', () => {
  it('double 1 -> 1 removes a 4+ pt enemy once per game', () => {
    const s = state([
      makeUnit('own', 0, 'Pike', 10),
      makeUnit('enemy', 1, 'Pike', 14),
    ]);
    const result = applyActivationDouble(s, 'own', 1, fixedRng(1));
    expect(result.roll).toBe(1);
    expect(result.effect).toBe('removeUnits');
    expect(result.endPhase).toBe(true);
    expect(result.state.units.find((u) => u.id === 'enemy')?.models).toHaveLength(0);
    expect(result.state.flags.doubleOneRemovalUsed[0]).toBe(true);
  });

  it('double 1 -> 1 repeated makes the unit Wavering', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10)], {
      flags: { ...createInitialGameState(1).flags, doubleOneRemovalUsed: { 0: true, 1: false } },
    });
    const result = applyActivationDouble(s, 'own', 1, fixedRng(1));
    expect(result.state.units[0].wavering).toBe(true);
    expect(result.message).toContain('already used');
  });

  it('double 1 -> 5 makes the unit Wavering', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10)]);
    const result = applyActivationDouble(s, 'own', 1, fixedRng(5));
    expect(result.effect).toBe('autoWaver');
    expect(result.state.units[0].wavering).toBe(true);
  });

  it('double 1 -> 4 exposes a separate bonus Attack order', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10)]);
    const result = applyActivationDouble(s, 'own', 1, fixedRng(4));
    expect(result.effect).toBe('attack');
    expect(result.extraOrder).toBe('attack');
    expect(result.endPhase).toBe(true);
    expect(result.message).toContain('Attack!');
  });

  it('double 6 -> 1 auto-rallies a friendly Wavering unit', () => {
    const s = state([
      makeUnit('own', 0, 'Pike', 10, { wavering: true }),
      makeUnit('other', 0, 'Shot', 12),
    ]);
    const result = applyActivationDouble(s, 'own', 6, fixedRng(1));
    expect(result.effect).toBe('autoRally');
    expect(result.endPhase).toBe(false);
    expect(result.state.units[0].wavering).toBe(false);
  });

  it('double 6 -> 2 grants 1 Honour', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10)]);
    const result = applyActivationDouble(s, 'own', 6, fixedRng(2));
    expect(result.effect).toBe('honour');
    expect(result.state.honour[0]).toBe(1);
  });

  it('double 6 -> 4 grants an extra activation', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10, { activatedThisPhase: true })]);
    const result = applyActivationDouble(s, 'own', 6, fixedRng(4));
    expect(result.effect).toBe('extraActivation');
    expect(result.state.units[0].activatedThisPhase).toBe(false);
  });

  it('double 6 -> 6 deploys 4 pts of reinforcements once per game', () => {
    const s = state([makeUnit('own', 0, 'Pike', 10)]);
    const result = applyActivationDouble(s, 'own', 6, fixedRng(6));
    expect(result.effect).toBe('reinforcements');
    expect(result.state.units).toHaveLength(2);
    expect(result.state.flags.doubleSixReinforcementUsed[0]).toBe(true);
  });
});
