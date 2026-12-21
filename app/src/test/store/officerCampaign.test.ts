import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState, createOfficer } from '../../engine';
import type { GameState, Unit } from '../../engine/types';
import { useGameStore } from '../../store/gameStore';

function emptyOfficerUnit(): Unit {
  return {
    id: 'u1',
    player: 0,
    type: 'Pike',
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 12,
    models: [],
  } as Unit;
}

describe('officer campaign flow', () => {
  beforeEach(() => {
    useGameStore.getState().reset(7);
  });

  it('endBattle rolls 2d6 injury and applies its honour delta', () => {
    const base = createInitialGameState(7);
    const officer = createOfficer(0, { name: 'Gustav', background: 'Careless', traits: ['Brave'] }, 'u1');
    officer.honour = 20;
    const state: GameState = { ...base, units: [emptyOfficerUnit()], officers: { ...base.officers, 0: officer } };
    useGameStore.setState({
      state,
      campaign: { battle: 0, totalHonour: { 0: 0, 1: 0 }, history: [] },
      screen: 'table',
    });

    useGameStore.getState().endBattle();

    const after = useGameStore.getState();
    expect(after.state.officers[0].alive).toBe(false);
    expect(after.state.log.some((e) => e.result.includes('Позорная смерть'))).toBe(true);
    expect(after.state.log.some((e) => e.result.includes('Honour -5'))).toBe(true);
    expect(after.screen).toBe('end');
  });
});
