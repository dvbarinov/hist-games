import { describe, expect, it } from 'vitest';
import { createInitialGameState, canCounterCharge, canEvade, enemiesWithin, mustFollowUp, wildChargeRequired } from '../../engine';
import type { GameState, Unit } from '../../engine/types';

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

function state(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units };
}

describe('reactions', () => {
  it('detects evade/counter-charge/follow-up from unit rules', () => {
    const dragoons = makeUnit({ id: 'd', player: 0, type: 'Dragoons', models: [] });
    const gallopers = makeUnit({ id: 'g', player: 0, type: 'Gallopers', models: [] });
    const pike = makeUnit({ id: 'p', player: 0, type: 'Pike', models: [] });
    expect(canEvade(dragoons)).toBe(true);
    expect(canCounterCharge(gallopers)).toBe(true);
    expect(mustFollowUp(gallopers)).toBe(true);
    expect(canEvade(pike)).toBe(false);
    expect(canCounterCharge(pike)).toBe(false);
  });

  it('wild charge is auto within 3" and required within 12"', () => {
    const clansmen = makeUnit({ id: 'c', player: 0, type: 'Clansmen', models: [{ id: 'c1', x: 10, y: 10, baseRadius: 1 }] });
    const enemyNear = makeUnit({ id: 'e', player: 1, type: 'Pike', models: [{ id: 'e1', x: 14, y: 10, baseRadius: 1 }] }); // edge gap 2"
    const enemyFar = makeUnit({ id: 'e2', player: 1, type: 'Pike', models: [{ id: 'e2m', x: 25, y: 10, baseRadius: 1 }] }); // edge gap 13"
    const enemyMid = makeUnit({ id: 'e3', player: 1, type: 'Pike', models: [{ id: 'e3m', x: 20, y: 10, baseRadius: 1 }] }); // edge gap 8"

    expect(wildChargeRequired(state([clansmen, enemyNear]), 'c')).toEqual({ required: true, auto: true, reason: 'Enemy within 3"' });
    expect(wildChargeRequired(state([clansmen, enemyMid]), 'c')).toEqual({ required: true, auto: false, reason: 'Enemy within 12"' });
    expect(wildChargeRequired(state([clansmen, enemyFar]), 'c')).toEqual({ required: false, auto: false, reason: 'No enemy within 12"' });
  });

  it('enemiesWithin finds enemies by edge distance', () => {
    const unit = makeUnit({ id: 'u', player: 0, type: 'Pike', models: [{ id: 'u1', x: 10, y: 10, baseRadius: 1 }] });
    const enemy = makeUnit({ id: 'e', player: 1, type: 'Pike', models: [{ id: 'e1', x: 15, y: 10, baseRadius: 1 }] }); // edge 3
    expect(enemiesWithin(state([unit, enemy]), 'u', 3).map((u) => u.id)).toEqual(['e']);
    expect(enemiesWithin(state([unit, enemy]), 'u', 2.9)).toEqual([]);
  });
});
