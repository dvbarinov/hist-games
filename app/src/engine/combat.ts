import { getProfile } from './company';
import type { GameState, Player, Unit } from './types';

export function isAboveHalf(unit: Unit): boolean {
  const profile = getProfile(unit.type);
  const max = profile.models;
  const alive = unit.models.length;
  // 12 -> 7+, 6 -> 4+
  const threshold = max === 12 ? 7 : 4;
  return alive >= threshold;
}

export function unitStamina(unit: Unit, context: { terrain: 'open' | 'rough' | 'cover' | 'roughCover'; vsShooting: boolean }): number {
  const profile = getProfile(unit.type);
  if (context.vsShooting) {
    // shooting: rough terrain doesn't change stamina, only cover +1
    return profile.stamina + (context.terrain === 'cover' || context.terrain === 'roughCover' ? 1 : 0);
  }
  // close combat
  if (context.terrain === 'rough' || context.terrain === 'roughCover') {
    // §13.6: rough in combat rewrites to 2 for both sides (Ferocious keeps A/D, not stamina)
    const base = 2;
    return base + (context.terrain === 'roughCover' ? 1 : 0);
  }
  if (context.terrain === 'cover') return profile.stamina + 1;
  return profile.stamina;
}

export function casualtiesFromHits(hits: number, stamina: number): { casualties: number; excess: number } {
  if (stamina <= 0) return { casualties: hits, excess: 0 };
  const casualties = Math.floor(hits / stamina);
  const excess = hits % stamina;
  return { casualties, excess };
}

export function removeCasualties(state: GameState, unitId: string, count: number): GameState {
  if (count <= 0) return state;
  return {
    ...state,
    units: state.units.map((unit) => {
      if (unit.id !== unitId) return unit;
      const removed = Math.min(count, unit.models.length);
      return {
        ...unit,
        models: unit.models.slice(removed),
        cumulativeCasualties: unit.cumulativeCasualties + removed,
      };
    }),
  };
}

export function isRouted(unit: Unit): boolean {
  return unit.models.length === 0;
}

export function livingUnits(state: GameState, player?: Player): Unit[] {
  return state.units.filter((unit) => unit.models.length > 0 && (player === undefined || unit.player === player));
}

export function unitById(state: GameState, unitId: string): Unit {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit) throw new Error(`Unit not found: ${unitId}`);
  return unit;
}
