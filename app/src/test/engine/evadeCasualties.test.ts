import { beforeEach, describe, expect, it } from 'vitest';
import {
  Rng,
  countHits,
  createInitialGameState,
  resolveAttack,
  rollEvadeSkirmish,
} from '../../engine';
import type { GameState, Unit, UnitType } from '../../engine/types';
import { useGameStore } from '../../store/gameStore';

function makeUnit(id: string, player: 0 | 1, type: UnitType, x: number, upgrades: string[] = []): Unit {
  return {
    id,
    player,
    type,
    upgrades,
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

function stateWith(units: Unit[]): GameState {
  return { ...createInitialGameState(1), units, activePlayer: 0 };
}

describe('Evade skirmish casualties (§13.5)', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('rolls Skirmish with -1 penalty unless the unit has the Veteran upgrade', () => {
    const plain = stateWith([makeUnit('d', 1, 'Dragoons', 12), makeUnit('a', 0, 'CommandedShot', 10)]);
    for (let seed = 1; seed < 30; seed += 1) {
      const plainResult = rollEvadeSkirmish(plain, 'd', 'a', new Rng(seed));
      const veteranState = stateWith([
        makeUnit('d', 1, 'Dragoons', 12, ['Veteran-Dragoons']),
        makeUnit('a', 0, 'CommandedShot', 10),
      ]);
      const veteranResult = rollEvadeSkirmish(veteranState, 'd', 'a', new Rng(seed));
      expect(plainResult.dice).toEqual(veteranResult.dice);
      expect(plainResult.hits).toBe(countHits(plainResult.dice, 5, -1));
      expect(veteranResult.hits).toBe(countHits(veteranResult.dice, 5, 0));
      expect(veteranResult.hits).toBeGreaterThanOrEqual(plainResult.hits);
    }
    const noEvader = stateWith([makeUnit('p', 1, 'Pike', 12), makeUnit('a', 0, 'CommandedShot', 10)]);
    expect(rollEvadeSkirmish(noEvader, 'p', 'a', new Rng(1)).eligible).toBe(false);
  });

  it('applies pendingEvadeCasualties at the end of Attack and includes them in who-lost-more', () => {
    const attacker = { ...makeUnit('a', 0, 'Pike', 10), pendingEvadeCasualties: 2 };
    const defender = makeUnit('d', 1, 'Pike', 12);
    const { state: next, result } = resolveAttack(
      stateWith([attacker, defender]),
      'a',
      'd',
      new Rng(1),
      { attackerHitModifier: -6, defenderHitModifier: -6 },
    );
    expect(result.attackHits).toBe(0);
    expect(result.defenceHits).toBe(0);
    expect(result.evadeCasualties).toBe(2);
    expect(result.attackerCasualties).toBe(2);
    expect(result.attackerWon).toBe(false);
    expect(next.units.find((u) => u.id === 'a')?.models.length).toBe(4);
    expect(next.units.find((u) => u.id === 'a')?.pendingEvadeCasualties).toBe(0);
  });

  it('Evade reaction accumulates skirmish damage and applies it once on Attack resolution', () => {
    let seed = 1;
    for (; seed < 300; seed += 1) {
      useGameStore.getState().reset(seed);
      useGameStore.setState({
        state: stateWith([makeUnit('a', 0, 'CommandedShot', 10), makeUnit('d', 1, 'Dragoons', 12)]),
        ui: {
          selectedUnitId: 'a',
          selectedModelId: null,
          selectedTargetId: 'd',
          gridOn: true,
          measureOn: false,
          rulerStart: null,
          rulerEnd: null,
        },
      });
      useGameStore.getState().doAttack();
      useGameStore.getState().doEvade();
      const pending = useGameStore.getState();
      if (pending.pendingAttack?.evadeDeclared && (pending.state.units[0].pendingEvadeCasualties ?? 0) > 0) break;
    }
    expect(seed).toBeLessThan(300);
    const declared = useGameStore.getState();
    expect(declared.state.units[0].pendingEvadeCasualties).toBeGreaterThan(0);
    expect(declared.state.log.some((e) => e.result.includes('casualties pending against a'))).toBe(true);

    useGameStore.getState().resolvePendingAttack();
    const after = useGameStore.getState();
    expect(after.pendingAttack).toBeNull();
    expect(after.state.units[0].pendingEvadeCasualties).toBe(0);
    expect(after.state.log.some((e) => e.result.includes('Evade skirmish +'))).toBe(true);
    expect(after.state.log.some((e) => e.result.startsWith('Morale('))).toBe(true);
  });
});
