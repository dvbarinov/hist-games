import { getProfile } from './company';
import { edgeDistance } from './geometry';
import { unitById } from './combat';
import type { GameState, Unit } from './types';

/** Ближайший живой враг по минимальному зазору между базами. */
export function nearestEnemyUnit(state: GameState, unitId: string): Unit | null {
  const unit = unitById(state, unitId);
  let best: Unit | null = null;
  let bestDistance = Infinity;
  for (const other of state.units) {
    if (other.player === unit.player || other.models.length === 0) continue;
    for (const m of unit.models) {
      for (const om of other.models) {
        const gap = edgeDistance(m, om);
        if (gap < bestDistance) {
          bestDistance = gap;
          best = other;
        }
      }
    }
  }
  return best;
}

export function hasRule(unit: Unit, needle: string): boolean {
  const profile = getProfile(unit.type);
  return profile.specialRules.some((r) => r.toLowerCase().includes(needle.toLowerCase()));
}

export function canCounterCharge(unit: Unit): boolean {
  return hasRule(unit, 'Counter-charge') || hasRule(unit, 'Wild Charge');
}

export function canEvade(unit: Unit): boolean {
  return hasRule(unit, 'Evade');
}

export function mustFollowUp(unit: Unit): boolean {
  // Gallopers, Clansmen, and Wild Charge units must follow up when they win
  return unit.type === 'Gallopers' || unit.type === 'Clansmen' || hasRule(unit, 'Wild Charge');
}

export function isWildChargeUnit(unit: Unit): boolean {
  return hasRule(unit, 'Wild Charge') || unit.type === 'Gallopers' || unit.type === 'Clansmen';
}

export function enemiesWithin(state: GameState, unitId: string, inches: number): Unit[] {
  const unit = unitById(state, unitId);
  return state.units.filter((other) => {
    if (other.player === unit.player || other.models.length === 0) return false;
    return unit.models.some((m) => other.models.some((om) => edgeDistance(m, om) <= inches));
  });
}

export function wildChargeRequired(state: GameState, unitId: string): { required: boolean; auto: boolean; reason: string } {
  const unit = unitById(state, unitId);
  if (unit.models.length === 0) return { required: false, auto: false, reason: 'unit routed' };
  const within3 = enemiesWithin(state, unitId, 3);
  if (within3.length > 0) return { required: true, auto: true, reason: 'Enemy within 3"' };
  const within12 = enemiesWithin(state, unitId, 12);
  if (within12.length > 0) return { required: true, auto: false, reason: 'Enemy within 12"' };
  return { required: false, auto: false, reason: 'No enemy within 12"' };
}

export function canSkirmish(unit: Unit): boolean {
  return hasRule(unit, 'Skirmish');
}
