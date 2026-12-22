import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState, createOfficer } from '../../engine';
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
    models: Array.from({ length: 6 }, (_, index) => ({
      id: `${id}-m${index + 1}`,
      x,
      y: 10,
      baseRadius: 0.98,
    })),
  } as Unit;
}

function setupStore() {
  const base = createInitialGameState(1);
  const state: GameState = {
    ...base,
    activePlayer: 0,
    phase: 'challenge',
    units: [
      makeUnit('a1', 0, 'Pike', 10),
      makeUnit('a2', 0, 'Shot', 12),
      makeUnit('b1', 1, 'Pike', 16),
      makeUnit('b2', 1, 'Shot', 18),
    ],
    officers: {
      0: createOfficer(0, { name: 'A', background: 'LadiesMan', traits: [] }, 'a1'),
      1: createOfficer(1, { name: 'B', background: 'LadiesMan', traits: [] }, 'b1'),
    },
    honour: { 0: 10, 1: 10 },
  };
  useGameStore.setState({
    state,
    ui: {
      selectedUnitId: 'a1',
      selectedModelId: null,
      selectedTargetId: 'b1',
      gridOn: true,
      measureOn: false,
      rulerStart: null,
      rulerEnd: null,
    },
    pendingAttack: null,
    bonusAttackUnitId: null,
    pendingChallenge: null,
  });
}

describe('challenge flow in store (§13.4)', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
    setupStore();
  });

  it('issueChallenge opens the decision and locks the officer unit from orders', () => {
    useGameStore.getState().issueChallenge();
    const s = useGameStore.getState();
    expect(s.pendingChallenge).toEqual({ challenger: 0 });
    expect(s.state.units.find((u) => u.id === 'a1')?.challengeIssuedThisPhase).toBe(true);

    useGameStore.getState().attemptActivation('move');
    expect(useGameStore.getState().state.log.some((e) => e.result.includes('Officer issued a challenge'))).toBe(true);
    useGameStore.getState().doWildCharge();
    expect(useGameStore.getState().state.log.some((e) => e.result.includes('cannot Wild Charge'))).toBe(true);

    useGameStore.getState().endTurn();
    expect(useGameStore.getState().pendingChallenge).toBeNull();
    expect(useGameStore.getState().state.units.find((u) => u.id === 'a1')?.challengeIssuedThisPhase).toBe(false);
    expect(useGameStore.getState().state.phase).toBe('challenge');
  });

  it('refusal deducts Honour, runs morale and marks challenge used once per game', () => {
    useGameStore.getState().issueChallenge();
    useGameStore.getState().refuseChallengeAction();
    const s = useGameStore.getState();
    expect(s.pendingChallenge).toBeNull();
    expect(s.state.honour[1]).toBe(9);
    expect(s.state.flags.challengeUsed[0]).toBe(true);
    expect(s.state.log.some((e) => e.result.includes('Refusal morale'))).toBe(true);

    // Игрок B ещё не использовал вызов, а игрок A — уже да.
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().state.activePlayer).toBe(1);
    useGameStore.getState().issueChallenge();
    expect(useGameStore.getState().pendingChallenge).toEqual({ challenger: 1 });
    useGameStore.getState().acceptChallengeAction();

    useGameStore.getState().endTurn();
    useGameStore.getState().issueChallenge();
    expect(useGameStore.getState().pendingChallenge).toBeNull();
    expect(useGameStore.getState().state.log.some((e) => e.result.includes('Challenge unavailable'))).toBe(true);
  });

  it('acceptance resolves the duel and logs the outcome', () => {
    useGameStore.getState().issueChallenge();
    useGameStore.getState().acceptChallengeAction();
    const s = useGameStore.getState();
    expect(s.pendingChallenge).toBeNull();
    expect(s.state.flags.challengeUsed[0]).toBe(true);
    expect(s.state.log.some((e) => e.result.startsWith('Duel: A'))).toBe(true);
  });
});
