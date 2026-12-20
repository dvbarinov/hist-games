import { removeCasualties, unitById } from './combat';
import { rollD6 } from './dice';
import type { GameState } from './types';
import type { Rng } from './rng';

export type OfficerWoundResult = {
  wounded: boolean;
  dead: boolean;
  roll: number;
  effect: string;
};

/** Lucky Blow (double 6 on activation): pick a target unit; it loses 1 model. If officer's unit, officer may be at risk. */
export function applyLuckyBlow(state: GameState, targetUnitId: string): GameState {
  return removeCasualties(state, targetUnitId, 1);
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
