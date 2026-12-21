import { getProfile } from './company';
import { casualtiesFromHits, removeCasualties, unitById } from './combat';
import { countHits, rollD6 } from './dice';
import { edgeDistance, hasLineOfSight } from './geometry';
import { officerLuckyBlowCheck } from './hazard';
import type { OfficerCasualtyCheck } from './hazard';
import type { GameState } from './types';
import type { Rng } from './rng';

export type ShootResult = {
  hits: number;
  diceRolled: number;
  dice: number[];
  casualties: number;
  moraleTestTriggered: boolean;
  officerChecks: OfficerCasualtyCheck[];
};

export type ShootOptions = {
  longRange?: boolean;
  targetInCover?: boolean;
  targetObstacle?: boolean;
  firstSalvo?: boolean; // Pike/Shot/Commanded Shot/Dragoons get +1 on first salvo
  skirmishTargetAtLongRange?: boolean;
  extraHitModifier?: number; // e.g. officer trait
  diceCountOverride?: number;
};

export function resolveShoot(
  state: GameState,
  shooterId: string,
  targetId: string,
  rng: Rng,
  options: ShootOptions = {},
): { state: GameState; result: ShootResult } {
  const shooter = unitById(state, shooterId);
  const target = unitById(state, targetId);
  const shooterProfile = getProfile(shooter.type);
  const targetProfile = getProfile(target.type);

  if (shooterProfile.shootValue === null || shooterProfile.shoot === null) {
    throw new Error(`${shooter.type} cannot shoot`);
  }

  const diceCount = options.diceCountOverride ?? shooter.models.length;
  const dice = rollD6(rng, diceCount);

  let hitModifier = 0;
  if (options.longRange) hitModifier -= 1;
  if (options.targetInCover) hitModifier -= 1;
  if (options.targetObstacle) hitModifier -= 1;
  if (options.skirmishTargetAtLongRange) hitModifier -= 1;
  if (options.firstSalvo && shooterProfile.specialRules.some((r) => r.toLowerCase().includes('first salvo'))) {
    hitModifier += 1;
  }
  if (options.extraHitModifier) hitModifier += options.extraHitModifier;

  const hits = countHits(dice, shooterProfile.shootValue, hitModifier);

  let stamina = targetProfile.stamina;
  if (options.targetInCover) stamina += 1;

  const { casualties } = casualtiesFromHits(hits, stamina);
  const officer = officerLuckyBlowCheck(state, targetId, casualties, rng);
  const next = removeCasualties(officer.state, targetId, officer.normalCasualties);

  const result: ShootResult = {
    hits,
    diceRolled: diceCount,
    dice,
    casualties,
    moraleTestTriggered: casualties > 0,
    officerChecks: officer.checks,
  };

  // mark first salvo used
  const finalState = {
    ...next,
    units: next.units.map((unit) =>
      unit.id === shooterId ? { ...unit, firstSalvoUsed: true, activatedThisPhase: true } : unit,
    ),
  };

  return { state: finalState, result };
}

export function canShoot(unitType: string): boolean {
  const profile = getProfile(unitType as any);
  return profile.shoot !== null && profile.shootValue !== null;
}

export function shootRangeCheck(state: GameState, shooterId: string, targetId: string): { ok: boolean; reason: string; distance: number } {
  const shooter = unitById(state, shooterId);
  const target = unitById(state, targetId);
  const profile = getProfile(shooter.type);
  const range = profile.range ?? 0;
  let min = Infinity;
  for (const sm of shooter.models) {
    for (const tm of target.models) {
      min = Math.min(min, edgeDistance(sm, tm));
    }
  }
  const distance = Number.isFinite(min) ? min : Infinity;
  if (distance > range) return { ok: false, reason: 'Target out of range (' + distance.toFixed(1) + '" > ' + range + '")', distance };
  if (!hasLineOfSight(state, shooter, target)) return { ok: false, reason: 'No line of sight (blocked by terrain)', distance };
  return { ok: true, reason: 'In range', distance };
}
