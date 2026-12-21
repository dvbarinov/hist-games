import { removeCasualties, unitById } from './combat';
import { roll2d6, rollD6 } from './dice';
import type { GameState, Player } from './types';
import type { Rng } from './rng';

export type OfficerWoundResult = {
  wounded: boolean;
  dead: boolean;
  roll: number;
  effect: string;
};

export type OfficerCasualtyCheck = {
  unitId: string;
  player: Player;
  dice: number[];
  total: number;
  killed: boolean;
  cause: 'double1' | 'oldWound' | 'none' | 'blessed' | 'lastModel';
  effect: string;
};

export type OfficerLuckyBlowOutcome = {
  state: GameState;
  checks: OfficerCasualtyCheck[];
  /** Обычные модели, которые нужно убрать (офицер, если убит, считается одной из потерь). */
  normalCasualties: number;
  officerKilled: boolean;
};

/** Lucky Blow (double 6 on activation): pick a target unit; it loses 1 model. If officer's unit, officer may be at risk. */
export function applyLuckyBlow(state: GameState, targetUnitId: string): GameState {
  return removeCasualties(state, targetUnitId, 1);
}

/**
 * §13.3: Lucky Blow проверяется до удаления моделей при каждой потере от Shooting/Attack.
 * Офицер умирает последним; если он последняя модель в юните, проверки нет.
 * Blessed immune; Old Wound погибает totals 2 или 3; дабл-1 убивает всегда.
 */
export function officerLuckyBlowCheck(
  state: GameState,
  unitId: string,
  casualties: number,
  rng: Rng,
): OfficerLuckyBlowOutcome {
  const officer = Object.values(state.officers).find((o) => o.alive && !o.captured && o.unitId === unitId);
  const noCheck = (cause: OfficerCasualtyCheck['cause']): OfficerLuckyBlowOutcome => ({
    state,
    checks: cause === 'none' ? [] : [{
      unitId,
      player: officer?.player ?? 0,
      dice: [],
      total: 0,
      killed: false,
      cause,
      effect: cause === 'blessed' ? 'Blessed: immune to Lucky Blow' : 'Officer is the last model — no Lucky Blow check',
    }],
    normalCasualties: casualties,
    officerKilled: false,
  });

  if (!officer || casualties <= 0) return noCheck('none');
  const unit = unitById(state, unitId);
  if (unit.models.length <= casualties) return noCheck('lastModel');
  if (officer.background === 'Blessed' || officer.traits.includes('Blessed')) return noCheck('blessed');

  const checks: OfficerCasualtyCheck[] = [];
  let next = state;
  for (let i = 0; i < casualties; i += 1) {
    const roll = roll2d6(rng);
    const doubleOne = roll.doubles === 1;
    const oldWound = officer.background === 'OldWound' && (roll.total === 2 || roll.total === 3);
    const killed = doubleOne || oldWound;
    checks.push({
      unitId,
      player: officer.player,
      dice: roll.dice,
      total: roll.total,
      killed,
      cause: doubleOne ? 'double1' : oldWound ? 'oldWound' : 'none',
      effect: killed
        ? `Officer killed by Lucky Blow (${doubleOne ? 'double 1' : 'Old Wound'})`
        : `Lucky Blow safe (${roll.dice.join('+')}=${roll.total})`,
    });
    if (killed) {
      next = {
        ...next,
        officers: {
          ...next.officers,
          [officer.player]: { ...next.officers[officer.player], alive: false },
        },
      };
      return { state: next, checks, normalCasualties: casualties - 1, officerKilled: true };
    }
  }
  return { state: next, checks, normalCasualties: casualties, officerKilled: false };
}

/** When officer's unit is routed or officer is specifically hit, roll for wound (simple MVP): 1-2 dead, 3-4 wounded, 5-6 ok. */
export function rollOfficerWound(rng: Rng): OfficerWoundResult {
  const roll = rollD6(rng, 1)[0];
  if (roll <= 2) return { wounded: false, dead: true, roll, effect: 'Officer killed' };
  if (roll <= 4) return { wounded: true, dead: false, roll, effect: 'Officer wounded (-1 to tests next battle)' };
  return { wounded: false, dead: false, roll, effect: 'Officer escapes unharmed' };
}

export function applyOfficerWound(state: GameState, player: 0 | 1, result: OfficerWoundResult): GameState {
  return {
    ...state,
    officers: {
      ...state.officers,
      [player]: {
        ...state.officers[player],
        alive: !result.dead,
        wavering: result.wounded ? true : state.officers[player].wavering,
      },
    },
  };
}

/** Check if officer's attached unit was destroyed this resolution. */
export function officerUnitDestroyed(state: GameState, player: 0 | 1): boolean {
  const officer = state.officers[player];
  const unit = state.units.find((u) => u.id === officer.unitId);
  return !unit || unit.models.length === 0;
}
