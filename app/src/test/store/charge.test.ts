import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../engine';
import type { GameState, Unit, UnitType } from '../../engine/types';
import { useGameStore } from '../../store/gameStore';

function makeUnit(id: string, player: 0 | 1, type: UnitType, x: number): Unit {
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
    models: [{ id: `${id}-m1`, x, y: 10, baseRadius: 0.98 }],
  } as Unit;
}

function setTable(units: Unit[]) {
  const state: GameState = { ...createInitialGameState(1), units, activePlayer: 0 };
  useGameStore.setState({
    state,
    ui: {
      selectedUnitId: units[0].id,
      selectedModelId: null,
      selectedTargetId: null,
      gridOn: true,
      measureOn: false,
      rulerStart: null,
      rulerEnd: null,
    },
  });
}

describe('wild charge flow', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('forces nearest enemy as target and resolves Attack immediately after contact', () => {
    setTable([makeUnit('own', 0, 'Pike', 10), makeUnit('enemy', 1, 'Pike', 13)]);

    useGameStore.getState().doWildCharge();

    const after = useGameStore.getState();
    expect(after.ui.selectedTargetId).toBe('enemy');
    expect(after.state.units[0].models[0].x).toBeGreaterThan(10);
    expect(after.state.units[0].wildChargeTestedThisPhase).toBe(true);
    expect(after.state.units[0].wildChargeFailedThisPhase).toBeFalsy();
    expect(after.state.units[0].attackResolvedThisPhase).toBe(true);
    expect(after.state.log.filter((e) => e.kind === 'attack' && e.result.startsWith('Attack:'))).toHaveLength(1);
    expect(after.state.log.some((e) => e.result === 'Wild Charge: reached Pike in contact — resolving Attack')).toBe(true);

    useGameStore.getState().doAttack();
    expect(useGameStore.getState().state.log.at(-1)?.result).toBe('Attack already resolved this phase');
    expect(useGameStore.getState().state.log.filter((e) => e.kind === 'attack' && e.result.startsWith('Attack:'))).toHaveLength(1);
  });

  it('failed test does not end the phase but restricts later orders to Move', () => {
    setTable([makeUnit('own', 0, 'Shot', 10), makeUnit('enemy', 1, 'Pike', 20)]);

    useGameStore.getState().doWildCharge();

    const charged = useGameStore.getState();
    expect(charged.ui.selectedTargetId).toBe('enemy');
    expect(charged.state.units[0].wildChargeFailedThisPhase).toBe(true);
    expect(charged.state.units[0].activatedThisPhase).toBe(false);
    expect(charged.state.units[0].models[0].x).toBe(10);

    useGameStore.getState().attemptActivation('shoot');
    expect(useGameStore.getState().state.log.at(-1)?.result).toContain('Only Move allowed after failed Wild Charge');
  });

  it('counter-charge resolves Attack immediately when its test passes', () => {
    useGameStore.getState().reset(2);
    setTable([makeUnit('own', 0, 'Gallopers', 10), makeUnit('enemy', 1, 'Pike', 15)]);

    useGameStore.getState().doCounterCharge();

    const after = useGameStore.getState();
    expect(after.state.log.some((e) => e.result.includes('Counter-charge: PASS'))).toBe(true);
    expect(after.state.log.filter((e) => e.kind === 'attack' && e.result.startsWith('Attack:'))).toHaveLength(1);
    expect(after.state.units[0].attackResolvedThisPhase).toBe(true);
  });
});
