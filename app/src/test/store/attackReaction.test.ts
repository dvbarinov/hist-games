import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../engine';
import type { GameState, Unit, UnitType } from '../../engine/types';
import { useGameStore } from '../../store/gameStore';

function makeUnit(id: string, player: 0 | 1, type: UnitType, x: number, count = 6): Unit {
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
    models: Array.from({ length: count }, (_, index) => ({
      id: `${id}-m${index + 1}`,
      x,
      y: 10,
      baseRadius: 0.98,
    })),
  } as Unit;
}

function setReactionTable(units: Unit[]) {
  const state: GameState = { ...createInitialGameState(1), units, activePlayer: 0 };
  useGameStore.setState({
    state,
    ui: {
      selectedUnitId: 'attacker',
      selectedModelId: null,
      selectedTargetId: 'defender',
      gridOn: true,
      measureOn: false,
      rulerStart: null,
      rulerEnd: null,
    },
  });
}

function attackLogs() {
  return useGameStore.getState().state.log.filter((entry) => entry.kind === 'attack' && entry.result.startsWith('Attack:'));
}

describe('declared Attack reaction window', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('declares first, then resolves once', () => {
    setReactionTable([makeUnit('attacker', 0, 'Pike', 10), makeUnit('defender', 1, 'Pike', 12)]);

    useGameStore.getState().doAttack();
    expect(useGameStore.getState().pendingAttack).toMatchObject({ attackerId: 'attacker', defenderId: 'defender' });
    expect(attackLogs()).toHaveLength(0);

    useGameStore.getState().resolvePendingAttack();
    expect(useGameStore.getState().pendingAttack).toBeNull();
    expect(attackLogs()).toHaveLength(1);
  });

  it('Evade moves the defender and cancels the attack when contact is lost', () => {
    // Evade требует тест 7+ (книга), поэтому подбираем сид с успешным броском.
    let seed = 1;
    for (; seed < 100; seed += 1) {
      useGameStore.getState().reset(seed);
      setReactionTable([makeUnit('attacker', 0, 'Pike', 10), makeUnit('defender', 1, 'Dragoons', 12)]);
      useGameStore.getState().doAttack();
      useGameStore.getState().doEvade();
      if (useGameStore.getState().pendingAttack?.evadeDeclared) break;
    }
    expect(seed).toBeLessThan(100);

    const declared = useGameStore.getState();
    expect(declared.pendingAttack?.evadeDeclared).toBe(true);
    expect(declared.state.units[1].models[0].x).toBeGreaterThan(12);
    expect(attackLogs()).toHaveLength(0);

    useGameStore.getState().resolvePendingAttack();
    const after = useGameStore.getState();
    expect(after.pendingAttack).toBeNull();
    expect(after.state.log.some((entry) => entry.result.includes('attack fizzles'))).toBe(true);
    expect(attackLogs()).toHaveLength(0);
    expect(after.state.units[0].activatedThisPhase).toBe(true);
  });

  it('Counter-charge is queued during the window and strikes back on resolution', () => {
    useGameStore.getState().reset(2);
    setReactionTable([makeUnit('attacker', 0, 'Pike', 10), makeUnit('defender', 1, 'Gallopers', 12)]);

    useGameStore.getState().doAttack();
    useGameStore.getState().doCounterCharge();
    expect(useGameStore.getState().pendingAttack?.counterDeclared).toBe(true);
    expect(attackLogs()).toHaveLength(0);

    useGameStore.getState().resolvePendingAttack();
    const after = useGameStore.getState();
    expect(after.pendingAttack).toBeNull();
    expect(after.state.log.some((entry) => entry.result.includes('Counter-charge declared — defender also counts as attacker'))).toBe(true);
    expect(attackLogs()).toHaveLength(2);
  });

  it('Cancel clears the declaration without resolving combat', () => {
    setReactionTable([makeUnit('attacker', 0, 'Pike', 10), makeUnit('defender', 1, 'Pike', 12)]);

    useGameStore.getState().doAttack();
    useGameStore.getState().cancelAttack();

    expect(useGameStore.getState().pendingAttack).toBeNull();
    expect(attackLogs()).toHaveLength(0);
    expect(useGameStore.getState().state.log.some((entry) => entry.result === 'Attack cancelled')).toBe(true);
  });

  it('double 1 -> 4 grants a separate bonus Attack that ends after resolution', () => {
    let seed = 1;
    for (; seed < 500; seed += 1) {
      useGameStore.getState().reset(seed);
      setReactionTable([makeUnit('attacker', 0, 'Pike', 10), makeUnit('defender', 1, 'Pike', 12)]);
      useGameStore.getState().attemptActivation('attack');
      if (useGameStore.getState().bonusAttackUnitId === 'attacker') break;
    }
    expect(seed).toBeLessThan(500);
    expect(useGameStore.getState().state.log.some((entry) => entry.result.includes('bonus Attack order granted'))).toBe(true);

    useGameStore.getState().doAttack();
    expect(useGameStore.getState().pendingAttack?.bonus).toBe(true);
    expect(attackLogs()).toHaveLength(0);

    useGameStore.getState().resolvePendingAttack();
    const after = useGameStore.getState();
    expect(after.bonusAttackUnitId).toBeNull();
    expect(attackLogs()).toHaveLength(1);
    expect(after.state.log.some((entry) => entry.result.includes('bonus Attack order consumed, phase ends'))).toBe(true);
  });
});
