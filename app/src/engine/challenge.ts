import { edgeDistance } from './geometry';
import { applyMoraleOutcome, moraleTest } from './morale';
import { rollD6 } from './dice';
import { unitById } from './combat';
import type { GameState, Player } from './types';
import type { Rng } from './rng';

export type ChallengeOutcome = {
  state: GameState;
  logs: string[];
  accepted: boolean;
};

/** Все юниты компании проходят один тест морали (потеря офицера / отказ от вызова). */
export function companyMoraleTest(
  state: GameState,
  player: Player,
  rng: Rng,
  label: string,
): { state: GameState; logs: string[] } {
  let next = state;
  const logs: string[] = [];
  for (const unit of next.units.filter((u) => u.player === player && u.models.length > 0)) {
    const outcome = moraleTest(next, unit.id, rng);
    next = applyMoraleOutcome(next, unit.id, outcome);
    logs.push(`${label} morale ${unit.type}: ${outcome.outcome} (${outcome.score} vs ${outcome.target}+)`);
  }
  return { state: next, logs };
}

function hasTraitOrBackground(state: GameState, player: Player, id: string): boolean {
  const officer = state.officers[player];
  return officer.background === id || officer.traits.includes(id);
}

function officerUnitsWithin12(state: GameState): boolean {
  const officerA = unitById(state, state.officers[0].unitId);
  const officerB = unitById(state, state.officers[1].unitId);
  if (!officerA.models.length || !officerB.models.length) return false;
  return officerA.models.some((a) => officerB.models.some((b) => edgeDistance(a, b) <= 12));
}

/** Вызов возможен в начале фазы активации: офицеры живы, не в бегстве, юниты в 12", юнит вызывающего не Wavering. */
export function canIssueChallenge(state: GameState, player: Player): { ok: boolean; reason: string } {
  if (state.flags.challengeUsed[player]) return { ok: false, reason: 'Challenge already used this game' };
  const officer = state.officers[player];
  const enemy = state.officers[player === 0 ? 1 : 0];
  if (!officer.alive || officer.captured) return { ok: false, reason: 'Officer unavailable' };
  if (!enemy.alive || enemy.captured) return { ok: false, reason: 'Enemy officer unavailable' };
  if (officer.wavering) return { ok: false, reason: 'Officer is Wavering' };
  const ownUnit = unitById(state, officer.unitId);
  if (ownUnit.wavering || ownUnit.models.length === 0) return { ok: false, reason: 'Officer unit is Wavering or destroyed' };
  if (!officerUnitsWithin12(state)) return { ok: false, reason: 'Officer units are not within 12"' };
  return { ok: true, reason: 'ok' };
}

/** Отказ: −1 Honour сразу; Sly не делает Morale test, остальные — тест на каждый юнит компании. */
export function refuseChallenge(state: GameState, challenger: Player, rng: Rng): ChallengeOutcome {
  const defender: Player = challenger === 0 ? 1 : 0;
  const sly = hasTraitOrBackground(state, defender, 'Sly');
  let next: GameState = {
    ...state,
    flags: { ...state.flags, challengeUsed: { ...state.flags.challengeUsed, [challenger]: true } },
    honour: { ...state.honour, [defender]: state.honour[defender] - 1 },
  };
  const logs: string[] = [`Challenge refused by ${defender === 0 ? 'A' : 'B'}: -1 Honour${sly ? ' (Sly: no Morale tests)' : ''}`];
  if (!sly) {
    const morale = companyMoraleTest(next, defender, rng, 'Refusal');
    next = morale.state;
    logs.push(...morale.logs);
  }
  return { state: next, logs, accepted: false };
}

/** Дуэль: 3 кубика одновременно, попадание на 5+ (Fencing Master 4+; Duellist получает попадания только на 6). */
export function acceptChallenge(state: GameState, challenger: Player, rng: Rng): ChallengeOutcome {
  let next: GameState = {
    ...state,
    flags: { ...state.flags, challengeUsed: { ...state.flags.challengeUsed, [challenger]: true } },
  };
  const logs: string[] = ['Challenge accepted: duel, 3 dice each (no upgrades or Stamina)'];

  const diceA = rollD6(rng, 3);
  const diceB = rollD6(rng, 3);
  const hitsAgainst = (roller: Player, target: Player, dice: number[]): number => {
    // Duellist可以被击中只有6; Fencing Master自己命中4–6; 基础5–6。
    if (hasTraitOrBackground(next, target, 'Duellist')) return dice.filter((d) => d >= 6).length;
    const targetNumber = hasTraitOrBackground(next, roller, 'FencingMaster') ? 4 : 5;
    return dice.filter((d) => d >= targetNumber).length;
  };

  const hitsOnB = hitsAgainst(0, 1, diceA);
  const hitsOnA = hitsAgainst(1, 0, diceB);
  logs.push(`Duel: A ${diceA.join(',')} → ${hitsOnB} hits; B ${diceB.join(',')} → ${hitsOnA} hits`);

  if (hitsOnA === hitsOnB) {
    logs.push('Duel draw: both officers return to their units');
    return { state: next, logs, accepted: true };
  }

  const loser: Player = hitsOnB > hitsOnA ? 1 : 0;
  const winner: Player = loser === 0 ? 1 : 0;
  next = {
    ...next,
    officers: { ...next.officers, [loser]: { ...next.officers[loser], alive: false } },
    honour: { ...next.honour, [winner]: next.honour[winner] + 1 },
  };
  logs.push(`Officer ${loser === 0 ? 'A' : 'B'} defeated and removed; Officer ${winner === 0 ? 'A' : 'B'} +1 Honour`);
  const morale = companyMoraleTest(next, loser, rng, 'Officer defeated');
  next = morale.state;
  logs.push(...morale.logs);
  return { state: next, logs, accepted: true };
}
