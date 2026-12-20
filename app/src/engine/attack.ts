import { getProfile } from './company';
import { casualtiesFromHits, removeCasualties, unitById } from './combat';
import { countHits, rollD6 } from './dice';
import type { GameState } from './types';
import type { Rng } from './rng';
import { mustFollowUp } from './reactions';

export type AttackResult = {
  attackHits: number;
  defenceHits: number;
  attackerCasualties: number;
  defenderCasualties: number;
  attackerWon: boolean;
  defenderRouted: boolean;
  attackerFollowUp: boolean;
};

export type AttackOptions = {
  terrain?: 'open' | 'rough' | 'cover' | 'roughCover';
  attackerDiceOverride?: number;
  defenderDiceOverride?: number;
  attackerHitModifier?: number;
  defenderHitModifier?: number;
};

export function resolveAttack(
  state: GameState,
  attackerId: string,
  defenderId: string,
  rng: Rng,
  options: AttackOptions = {},
): { state: GameState; result: AttackResult } {
  const attacker = unitById(state, attackerId);
  const defender = unitById(state, defenderId);
  const attackerProfile = getProfile(attacker.type);
  const defenderProfile = getProfile(defender.type);

  if (attackerProfile.attack === null || attackerProfile.attackValue === null) {
    throw new Error(`${attacker.type} cannot attack`);
  }
  if (defenderProfile.defenceValue === null) {
    throw new Error(`${defender.type} cannot defend`);
  }

  const terrain = options.terrain ?? 'open';
  const rough = terrain === 'rough' || terrain === 'roughCover';
  const cover = terrain === 'cover' || terrain === 'roughCover';

  const attackValue = rough ? 5 : attackerProfile.attackValue;
  const defenceValue = rough ? 5 : defenderProfile.defenceValue;

  const attackerDiceCount = options.attackerDiceOverride ?? attacker.models.length;
  const defenderDiceCount = options.defenderDiceOverride ?? defender.models.length;

  const attackerDice = rollD6(rng, attackerDiceCount);
  const defenderDice = rollD6(rng, defenderDiceCount);

  const attackHits = countHits(attackerDice, attackValue, options.attackerHitModifier ?? 0);
  const defenceHits = countHits(defenderDice, defenceValue, options.defenderHitModifier ?? 0);

  // Stamina in combat: rough rewrites to 2 for both sides; cover gives +1
  const defenderStamina = (rough ? 2 : defenderProfile.stamina) + (cover ? 1 : 0);
  const attackerStamina = (rough ? 2 : attackerProfile.stamina) + (cover ? 1 : 0);

  const attackerCasualtiesDealt = casualtiesFromHits(attackHits, defenderStamina).casualties;
  const defenderCasualtiesDealt = casualtiesFromHits(defenceHits, attackerStamina).casualties;

  let next = removeCasualties(state, defenderId, attackerCasualtiesDealt);
  next = removeCasualties(next, attackerId, defenderCasualtiesDealt);

  // Winner: attacker wins only if inflicted more casualties; equal or less => defender wins (attacker retreats)
  const attackerWon = attackerCasualtiesDealt > defenderCasualtiesDealt;

  // Mark attacker as activated
  next = {
    ...next,
    units: next.units.map((unit) =>
      unit.id === attackerId ? { ...unit, activatedThisPhase: true } : unit,
    ),
  };

  const attackerSurvives = (next.units.find((u) => u.id === attackerId)?.models.length ?? 0) > 0;
  const result: AttackResult = {
    attackHits,
    defenceHits,
    attackerCasualties: defenderCasualtiesDealt,
    defenderCasualties: attackerCasualtiesDealt,
    attackerWon,
    defenderRouted: (next.units.find((u) => u.id === defenderId)?.models.length ?? 0) === 0,
    attackerFollowUp: attackerWon && attackerSurvives && mustFollowUp(attacker),
  };

  return { state: next, result };
}
