import { describe, expect, it } from 'vitest';
import { Rng, applyLuckyBlow, applyOfficerWound, createInitialGameState, officerUnitDestroyed, rollOfficerWound } from '../../engine';
import type { GameState, Unit } from '../../engine/types';

function makeUnit(id: string, player: 0 | 1): Unit {
  return {
    id,
    player,
    type: 'Pike',
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: [
      { id: `${id}-m1`, x: 0, y: 0, baseRadius: 1 },
      { id: `${id}-m2`, x: 1, y: 0, baseRadius: 1 },
    ],
  } as Unit;
}

function state(units: Unit[]): GameState {
  const s = createInitialGameState(1);
  return { ...s, units, officers: { ...s.officers, 0: { ...s.officers[0], unitId: 'u1' } } };
}

describe('hazard / officer wounds', () => {
  it('lucky blow removes 1 model', () => {
    const s = state([makeUnit('u1', 0)]);
    const next = applyLuckyBlow(s, 'u1');
    expect(next.units[0].models).toHaveLength(1);
    expect(next.units[0].cumulativeCasualties).toBe(1);
  });

  it('officer wound roll returns a valid outcome', () => {
    for (let seed = 1; seed < 30; seed++) {
      const r = rollOfficerWound(new Rng(seed));
      expect([1, 2, 3, 4, 5, 6]).toContain(r.roll);
      expect(r.dead || r.wounded || r.effect.includes('unharmed')).toBe(true);
    }
  });

  it('applies officer wound and detects destroyed officer unit', () => {
    const s = state([makeUnit('u1', 0)]);
    const destroyed = { ...s, units: [{ ...s.units[0], models: [] }] };
    expect(officerUnitDestroyed(destroyed, 0)).toBe(true);

    const wound = { wounded: true, dead: false, roll: 3, effect: 'Officer wounded (-1 to tests next battle)' };
    const next = applyOfficerWound(s, 0, wound);
    expect(next.officers[0].alive).toBe(true);
    expect(next.officers[0].wavering).toBe(true);
  });
});
