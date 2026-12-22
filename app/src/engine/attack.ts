import { getProfile } from './company';
import { casualtiesFromHits, removeCasualties, unitById } from './combat';
import { countHits, rollD6 } from './dice';
import type { GameState } from './types';
import type { Rng } from './rng';
import { mustFollowUp } from './reactions';
import { officerLuckyBlowCheck } from './hazard';
import type { OfficerCasualtyCheck } from './hazard';

export type AttackResult = {
  attackHits: number;
  defenceHits: number;
  /** Потери атакующего, включая Skirmish-урон при Evade (§13.5). */
  attackerCasualties: number;
  defenderCasualties: number;
  evadeCasualties: number;
  attackerWon: boolean;
  defenderRouted: boolean;
  attackerFollowUp: boolean;
  officerChecks: OfficerCasualtyCheck[];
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
  const defenderCasualtiesDealtMain = casualtiesFromHits(defenceHits, attackerStamina).casualties;
  // §13.5: Skirmish-урон при Evade накапливается и применяется в конце Attack.
  const evadeCasualties = attacker.pendingEvadeCasualties ?? 0;
  const defenderCasualtiesDealt = defenderCasualtiesDealtMain + evadeCasualties;

  // §13.3: Lucky Blow officer checks happen before models are removed.
  const defenderOfficer = officerLuckyBlowCheck(state, defenderId, attackerCasualtiesDealt, rng);
  let next = defenderOfficer.state;
  const attackerOfficer = officerLuckyBlowCheck(next, attackerId, defenderCasualtiesDealtMain, rng);
  next = attackerOfficer.state;
  // Pending Evade casualties also trigger Lucky Blow at end of attack.
  const evadeOfficer = evadeCasualties > 0
    ? officerLuckyBlowCheck(next, attackerId, evadeCasualties, rng)
    : { state: next, checks: [], normalCasualties: 0, officerKilled: false };
  next = evadeOfficer.state;
  next = removeCasualties(next, defenderId, defenderOfficer.normalCasualties);
  next = removeCasualties(next, attackerId, attackerOfficer.normalCasualties + evadeOfficer.normalCasualties);

  // Winner: attacker wins only if inflicted more casualties; equal or less => defender wins (attacker retreats)
  const attackerWon = attackerCasualtiesDealt > defenderCasualtiesDealt;

  // Mark attacker as activated and clear pending evade casualties.
  next = {
    ...next,
    units: next.units.map((unit) => {
      if (unit.id === attackerId) return { ...unit, activatedThisPhase: true, pendingEvadeCasualties: 0 };
      return unit;
    }),
  };

  const attackerSurvives = (next.units.find((u) => u.id === attackerId)?.models.length ?? 0) > 0;
  const result: AttackResult = {
    attackHits,
    defenceHits,
    attackerCasualties: defenderCasualtiesDealt,
    defenderCasualties: attackerCasualtiesDealt,
    evadeCasualties,
    attackerWon,
    defenderRouted: (next.units.find((u) => u.id === defenderId)?.models.length ?? 0) === 0,
    attackerFollowUp: attackerWon && attackerSurvives && mustFollowUp(attacker),
    officerChecks: [...defenderOfficer.checks, ...attackerOfficer.checks, ...evadeOfficer.checks],
  };

  return { state: next, result };
}

export function attackContactCheck(state: GameState, attackerId: string, defenderId: string): { ok: boolean; reason: string; distance: number } {
  const attacker = unitById(state, attackerId);
  const defender = unitById(state, defenderId);
  let min = Infinity;
  for (const am of attacker.models) {
    for (const dm of defender.models) {
      min = Math.min(min, Math.hypot(am.x - dm.x, am.y - dm.y) - am.baseRadius - dm.baseRadius);
    }
  }
  const distance = Number.isFinite(min) ? min : Infinity;
  if (distance > 1) return { ok: false, reason: 'Target not in contact (' + distance.toFixed(1) + '" edge gap, need contact)', distance };
  return { ok: true, reason: 'In contact', distance };
}
