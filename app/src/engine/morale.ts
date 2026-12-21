import { getProfile } from './company';
import { distance } from './geometry';
import { removeCasualties, unitById } from './combat';
import { test2d6 } from './dice';
import type { GameState, Player, Unit } from './types';
import type { Rng } from './rng';

export type MoraleOutcome =
  | { outcome: 'pass'; score: number; target: number; dice: number[] }
  | { outcome: 'waver'; score: number; target: number; dice: number[]; retreatInches: number }
  | { outcome: 'rout'; score: number; target: number; dice: number[] }
  | { outcome: 'alreadyWavering'; score: number; target: number; dice: number[]; casualty: number; retreatInches: number };

export function companyLostHalfPoints(state: GameState, player: Player): boolean {
  const owned = state.units.filter((u) => u.player === player);
  const starting = owned.reduce((sum, u) => sum + getProfile(u.type).points, 0);
  const living = owned
    .filter((u) => u.models.length > 0)
    .reduce((sum, u) => sum + getProfile(u.type).points, 0);
  const lost = starting - living;
  return lost >= starting / 2;
}

export function officerMoraleBonus(state: GameState, unit: Unit): number {
  const officer = state.officers[unit.player];
  if (!officer.alive || officer.captured || officer.wavering) return 0;
  const officerUnit = state.units.find((candidate) => candidate.id === officer.unitId);
  if (!officerUnit || officerUnit.models.length === 0) return 0;
  // within 12" of officer's unit (any model to any model)
  const close = officerUnit.models.some((om) =>
    unit.models.some((m) => distance(om, m) - om.baseRadius - m.baseRadius <= 12),
  );
  if (!close) return 0;
  // Brave: +2 instead of +1
  const brave = officer.traits.includes('Brave');
  return brave ? 2 : 1;
}

export function moraleTest(state: GameState, unitId: string, rng: Rng, extraModifier = 0): MoraleOutcome {
  const unit = unitById(state, unitId);
  const profile = getProfile(unit.type);
  const roll = test2d6(rng, profile.morale, 0);

  let score = roll.total;
  score -= unit.cumulativeCasualties;
  if (companyLostHalfPoints(state, unit.player)) score -= 1;
  score += officerMoraleBonus(state, unit);
  score += extraModifier;

  const target = profile.morale;
  const pass = score >= target;

  if (pass) {
    return { outcome: 'pass', score, target, dice: roll.dice };
  }

  if (unit.wavering) {
    return {
      outcome: 'alreadyWavering',
      score,
      target,
      dice: roll.dice,
      casualty: 1,
      retreatInches: profile.maxMovement / 2,
    };
  }

  if (score <= 0) {
    return { outcome: 'rout', score, target, dice: roll.dice };
  }

  return {
    outcome: 'waver',
    score,
    target,
    dice: roll.dice,
    retreatInches: profile.maxMovement / 2,
  };
}

export function applyMoraleOutcome(state: GameState, unitId: string, outcome: MoraleOutcome): GameState {
  const unit = unitById(state, unitId);
  if (outcome.outcome === 'pass') {
    return state;
  }
  if (outcome.outcome === 'rout') {
    // remove all models (routed)
    return removeCasualties(state, unitId, unit.models.length);
  }
  if (outcome.outcome === 'alreadyWavering') {
    // lose 1 model + retreat (retreat position handled by UI; mark wavering stays)
    const next = removeCasualties(state, unitId, 1);
    return {
      ...next,
      units: next.units.map((candidate) =>
        candidate.id === unitId ? { ...candidate, wavering: true } : candidate,
      ),
    };
  }
  // waver
  return {
    ...state,
    units: state.units.map((candidate) =>
      candidate.id === unitId ? { ...candidate, wavering: true } : candidate,
    ),
  };
}

export function rallyTest(state: GameState, unitId: string, rng: Rng): { success: boolean; dice: number[]; score: number; target: number } {
  const unit = unitById(state, unitId);
  const profile = getProfile(unit.type);
  const roll = test2d6(rng, profile.morale, 0);
  let score = roll.total;
  score -= unit.cumulativeCasualties;
  if (companyLostHalfPoints(state, unit.player)) score -= 1;
  score += officerMoraleBonus(state, unit);
  return { success: score >= profile.morale, dice: roll.dice, score, target: profile.morale };
}

export function applyRally(state: GameState, unitId: string, result: { success: boolean }): GameState {
  const unit = unitById(state, unitId);
  if (result.success) {
    return {
      ...state,
      units: state.units.map((candidate) =>
        candidate.id === unitId
          ? { ...candidate, wavering: false, rallyTestedThisPhase: true, activatedThisPhase: true }
          : candidate,
      ),
    };
  }
  // fail: -1 model + retreat, remains wavering
  const next = removeCasualties(state, unitId, 1);
  return {
    ...next,
    units: next.units.map((candidate) =>
      candidate.id === unitId
        ? { ...candidate, wavering: true, rallyTestedThisPhase: true }
        : candidate,
    ),
  };
}
