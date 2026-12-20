import { getProfile } from './company';
import { test2d6 } from './dice';
import type { GameState, TestResult, Unit } from './types';
import type { Rng } from './rng';
import { unitById } from './combat';

export type ActivationResult = TestResult & { diceRolled: number; auto: boolean };

export type ActivationKind = 'move' | 'attack' | 'shoot' | 'skirmish' | 'changeFormation';

const BASE_TARGET: Record<ActivationKind, keyof ReturnType<typeof getProfile> | null> = {
  move: 'move',
  attack: 'attack',
  shoot: 'shoot',
  skirmish: null, // uses shoot (Dragoons) or move
  changeFormation: null, // auto
};

export function activationTarget(unit: Unit, kind: ActivationKind): number | 'auto' {
  const profile = getProfile(unit.type);
  if (kind === 'changeFormation') return 'auto';
  if (kind === 'skirmish') {
    // Dragoons: shoot 7+ (or move 5+); we expose as shoot target by default
    return profile.shoot ?? profile.move;
  }
  const key = BASE_TARGET[kind];
  const value = key ? profile[key] : null;
  if (value === null || value === undefined) return 'auto';
  return value as number;
}

export function orderedActivation(
  state: GameState,
  unitId: string,
  kind: ActivationKind,
  rng: Rng,
  extraModifier = 0,
): ActivationResult {
  const unit = unitById(state, unitId);
  const target = activationTarget(unit, kind);
  if (target === 'auto') {
    return { success: true, dice: [], total: 0, target: 0, doubles: null, diceRolled: 0, auto: true };
  }

  // Officer +1 to ordered activations within 12"
  const officerBonus = officerActivationBonus(state, unit);
  const roll = test2d6(rng, target, officerBonus + extraModifier);
  return { ...roll, diceRolled: 2, auto: false };
}

export function wildChargeTest(state: GameState, unitId: string, rng: Rng): ActivationResult {
  const roll = test2d6(rng, 7, 0);
  return { ...roll, diceRolled: 2, auto: false };
}

export function officerActivationBonus(state: GameState, unit: Unit): number {
  // reuse proximity check; Brave gives +2 to morale but activation says +1 (book states +1 to ordered activations). 
  // Keep +1 for activations.
  const officer = state.officers[unit.player];
  if (!officer.alive || officer.wavering) return 0;
  const officerUnit = state.units.find((candidate) => candidate.id === officer.unitId);
  if (!officerUnit || officerUnit.models.length === 0) return 0;
  const close = officerUnit.models.some((om) =>
    unit.models.some((m) => Math.hypot(om.x - m.x, om.y - m.y) - om.baseRadius - m.baseRadius <= 12),
  );
  return close ? 1 : 0;
}

export function markActivated(state: GameState, unitId: string): GameState {
  return {
    ...state,
    units: state.units.map((unit) => (unit.id === unitId ? { ...unit, activatedThisPhase: true } : unit)),
  };
}

export function setWavering(state: GameState, unitId: string, wavering: boolean): GameState {
  return {
    ...state,
    units: state.units.map((unit) => (unit.id === unitId ? { ...unit, wavering } : unit)),
  };
}


export type DoubleResolution = { state: GameState; message: string };

export function applyActivationDouble(state: GameState, unitId: string, doubles: 1 | 6): DoubleResolution {
  if (doubles === 1) {
    return { state, message: 'DOUBLE 1: Wild Charge! Unit must charge nearest visible enemy (if none, no effect).' };
  }
  return { state, message: 'DOUBLE 6: Lucky Blow! Choose an enemy unit and remove 1 model (then check morale/officer risk as needed).' };
}
