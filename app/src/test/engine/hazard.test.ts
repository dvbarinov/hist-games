import { describe, expect, it } from 'vitest';
import { Rng, applyLuckyBlow, applyOfficerWound, createInitialGameState, officerLuckyBlowCheck, officerUnitDestroyed, rollOfficerWound } from '../../engine';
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
  return { ...s, units, officers: { ...s.officers, 0: { ...s.officers[0], unitId: 'u1', alive: true } } };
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

  it('Lucky Blow double 1 kills officer and counts him as one casualty', () => {
    const s = state([makeUnit('u1', 0)]);
    const out = officerLuckyBlowCheck(s, 'u1', 1, new Rng(7));
    expect(out.checks[0].cause).toBe('double1');
    expect(out.checks[0].dice).toEqual([1, 1]);
    expect(out.checks[0].killed).toBe(true);
    expect(out.normalCasualties).toBe(0);
    expect(out.state.officers[0].alive).toBe(false);
  });

  it('Blessed is immune and Old Wound dies on total 3', () => {
    const s = state([makeUnit('u1', 0)]);
    const blessed = { ...s, officers: { ...s.officers, 0: { ...s.officers[0], background: 'Blessed' } } };
    const immune = officerLuckyBlowCheck(blessed, 'u1', 1, new Rng(7));
    expect(immune.checks[0].cause).toBe('blessed');
    expect(immune.normalCasualties).toBe(1);
    expect(immune.state.officers[0].alive).toBe(true);

    const oldWound = { ...s, officers: { ...s.officers, 0: { ...s.officers[0], background: 'OldWound' } } };
    const killed = officerLuckyBlowCheck(oldWound, 'u1', 1, new Rng(12));
    expect(killed.checks[0].cause).toBe('oldWound');
    expect(killed.checks[0].total).toBe(3);
    expect(killed.normalCasualties).toBe(0);
    expect(killed.state.officers[0].alive).toBe(false);
  });

  it('skips check when officer is the last model in the unit', () => {
    const s = state([{ ...makeUnit('u1', 0), models: [{ id: 'u1-m1', x: 0, y: 0, baseRadius: 1 }] }]);
    const out = officerLuckyBlowCheck(s, 'u1', 1, new Rng(7));
    expect(out.checks[0].cause).toBe('lastModel');
    expect(out.checks[0].dice).toEqual([]);
    expect(out.normalCasualties).toBe(1);
    expect(out.state.officers[0].alive).toBe(true);
  });
});
