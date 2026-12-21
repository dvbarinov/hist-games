import doubleTableJson from '../data/doubleTable.json';
import { getProfile, instantiateCompany, sampleCompanies, unitProfiles } from './company';
import { test2d6 } from './dice';
import type { DoubleTableRow, GameState, TestResult, Unit } from './types';
import type { Rng } from './rng';
import { removeCasualties, unitById } from './combat';
import { autoDeployUnits } from './missionA';
import { centroid, edgeDistance, moveUnitAwayFrom } from './geometry';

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
  if (!officer.alive || officer.captured || officer.wavering) return 0;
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


export type DoubleResolution = {
  state: GameState;
  message: string;
  roll: number;
  effect: string;
  endPhase: boolean;
  /** Дабл-1 → 4 даёт один дополнительный приказ Attack тому же юниту. */
  extraOrder?: 'attack';
};

function nearestEnemy(state: GameState, unit: Unit): Unit | null {
  let best: Unit | null = null;
  let bestDistance = Infinity;
  for (const other of state.units) {
    if (other.player === unit.player || other.models.length === 0) continue;
    for (const m of unit.models) {
      for (const om of other.models) {
        const d = edgeDistance(m, om);
        if (d < bestDistance) {
          bestDistance = d;
          best = other;
        }
      }
    }
  }
  return best;
}

/** §13.9: дабл-1/6 бросает d6 и применяет строку из doubleTable.json. */
export function applyActivationDouble(
  state: GameState,
  unitId: string,
  doubles: 1 | 6,
  rng: Rng,
): DoubleResolution {
  const roll = rng.int(6);
  const row = (doubleTableJson as DoubleTableRow[]).find((candidate) => candidate.roll === roll);
  if (!row) {
    return { state, message: 'Double event table row missing', roll, effect: 'none', endPhase: doubles === 1 };
  }
  const def = doubles === 1 ? row.doubleOne : row.doubleSix;
  const effect = def.effect;
  const player = unitById(state, unitId).player;
  let next = state;
  let message = `Double ${doubles} → ${roll}: ${effect}`;

  switch (`${doubles}:${effect}`) {
    case '1:removeUnits': {
      const alreadyUsed = next.flags.doubleOneRemovalUsed[player];
      const victim = alreadyUsed
        ? undefined
        : next.units
            .filter((u) => u.player !== player && u.models.length > 0 && getProfile(u.type).points >= (def.minPoints ?? 4))
            .sort((a, b) => getProfile(b.type).points - getProfile(a.type).points)[0];
      if (victim) {
        next = removeCasualties(next, victim.id, victim.models.length);
        next = {
          ...next,
          flags: {
            ...next.flags,
            doubleOneRemovalUsed: { ...next.flags.doubleOneRemovalUsed, [player]: true },
          },
        };
        message = `Double 1 → 1: removed ${victim.type} (${getProfile(victim.type).points} pts), once per game`;
      } else {
        next = setWavering(next, unitId, true);
        message = alreadyUsed
          ? 'Double 1 → 1: removal already used; unit is Wavering'
          : 'Double 1 → 1: no 4+ pt enemy; unit is Wavering';
      }
      break;
    }
    case '1:retreatFull':
    case '1:retreatHalf': {
      const unit = unitById(next, unitId);
      const enemy = nearestEnemy(next, unit);
      if (!enemy) {
        message = `Double 1 → ${roll}: no enemy to retreat from`;
      } else {
        const profile = getProfile(unit.type);
        const inches = effect === 'retreatFull' ? profile.maxMovement : profile.maxMovement / 2;
        const moved = moveUnitAwayFrom(next, unitId, enemy.id, inches);
        next = moved;
        message = moved === next
          ? `Double 1 → ${roll}: retreat blocked, no legal position`
          : `Double 1 → ${roll}: retreat ${inches}" from ${enemy.type}`;
      }
      break;
    }
    case '1:attack':
      message = 'Double 1 → 4: Attack! extra order — resolve Attack now, then phase ends';
      return { state: next, message, roll, effect, endPhase: true, extraOrder: 'attack' };
    case '1:autoWaver':
      next = setWavering(next, unitId, true);
      message = 'Double 1 → 5: unit becomes Wavering';
      break;
    case '1:loseHonour':
      next = { ...next, honour: { ...next.honour, [player]: next.honour[player] - 1 } };
      message = 'Double 1 → 6: lose 1 Honour';
      break;
    case '6:autoRally': {
      const waverers = next.units.filter((u) => u.player === player && u.wavering && u.models.length > 0);
      const target = waverers.find((u) => u.id === unitId) ?? waverers[0];
      if (target) {
        next = setWavering(next, target.id, false);
        message = `Double 6 → 1: ${target.type} rallies automatically`;
      } else {
        message = 'Double 6 → 1: no Wavering unit to rally';
      }
      break;
    }
    case '6:honour':
      next = { ...next, honour: { ...next.honour, [player]: next.honour[player] + 1 } };
      message = 'Double 6 → 2: gain 1 Honour';
      break;
    case '6:reuseFirstSalvo':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === unitId ? { ...u, firstSalvoUsed: false } : u)),
      };
      message = 'Double 6 → 3: First Salvo restored';
      break;
    case '6:extraActivation':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === unitId ? { ...u, activatedThisPhase: false } : u)),
      };
      message = 'Double 6 → 4: extra activation for this unit';
      break;
    case '6:gainSpecialCharacter':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === unitId ? { ...u, specialCharacter: true } : u)),
      };
      message = 'Double 6 → 5: unit gains a special character';
      break;
    case '6:reinforcements': {
      if (next.flags.doubleSixReinforcementUsed[player]) {
        next = { ...next, honour: { ...next.honour, [player]: next.honour[player] + 1 } };
        message = 'Double 6 → 6: reinforcements already used; gain 1 Honour instead';
      } else {
        const template = sampleCompanies[player === 0 ? 0 : 3];
        const fromCompany = template.entries
          .map((entry) => entry.type)
          .map((type) => unitProfiles.find((p) => p.type === type))
          .filter((p) => p !== undefined && p.points <= (def.points ?? 4))
          .sort((a, b) => b!.points - a!.points)[0];
        const type = fromCompany?.type ?? unitProfiles.filter((p) => p.points <= (def.points ?? 4)).sort((a, b) => b.points - a.points)[0]?.type;
        if (!type) {
          next = { ...next, honour: { ...next.honour, [player]: next.honour[player] + 1 } };
          message = 'Double 6 → 6: no reinforcement available; gain 1 Honour instead';
        } else {
          const spawned = instantiateCompany([{ type, upgrades: [] }], player, `reinforce-${player}-${next.turn}`);
          const deployed = autoDeployUnits(spawned, player);
          next = {
            ...next,
            units: [...next.units, ...deployed],
            flags: {
              ...next.flags,
              doubleSixReinforcementUsed: { ...next.flags.doubleSixReinforcementUsed, [player]: true },
            },
          };
          message = `Double 6 → 6: ${type} reinforcements deployed once per game`;
        }
      }
      break;
    }
    default:
      break;
  }

  return { state: next, message, roll, effect, endPhase: doubles === 1 };
}
