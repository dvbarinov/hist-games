import { describe, expect, it } from 'vitest';
import { attackContactCheck, createInitialGameState, shootRangeCheck } from '../../engine';
import type { GameState, Unit } from '../../engine/types';

function makeUnit(id: string, player: 0 | 1, type: Unit['type'], x: number): Unit {
  return {
    id, player, type, upgrades: [], wavering: false, closeOrder: false,
    firstSalvoUsed: false, activatedThisPhase: false, rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false, cumulativeCasualties: 0,
    models: [{ id: `${id}-m1`, x, y: 10, baseRadius: 1 }],
  } as Unit;
}

function state(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units };
}

describe('range/contact checks', () => {
  it('shootRangeCheck allows in-range and blocks out-of-range', () => {
    const shooter = makeUnit('s', 0, 'Shot', 10); // range 18
    const near = makeUnit('n', 1, 'Pike', 20); // edge distance 8
    const far = makeUnit('f', 1, 'Pike', 40); // edge distance 28
    expect(shootRangeCheck(state([shooter, near]), 's', 'n').ok).toBe(true);
    expect(shootRangeCheck(state([shooter, far]), 's', 'f').ok).toBe(false);
  });

  it('attackContactCheck requires contact', () => {
    const a = makeUnit('a', 0, 'Pike', 10);
    const contact = makeUnit('c', 1, 'Pike', 12); // edge distance 0
    const far = makeUnit('f', 1, 'Pike', 15); // edge distance 3
    expect(attackContactCheck(state([a, contact]), 'a', 'c').ok).toBe(true);
    expect(attackContactCheck(state([a, far]), 'a', 'f').ok).toBe(false);
  });
});
