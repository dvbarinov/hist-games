import backgroundsJson from '../data/officerBackgrounds.json';
import injuriesJson from '../data/officerInjuries.json';
import traitsJson from '../data/officerTraits.json';
import { Rng } from './rng';
import type { BackgroundDef, Officer, OfficerDraft, OfficerInjuryDef, Player, TraitDef } from './types';

export const backgrounds = backgroundsJson as BackgroundDef[];
export const injuries = injuriesJson as OfficerInjuryDef[];
export const traits = traitsJson as TraitDef[];

export type OfficerRank = { rank: string; traitSlots: number; replacement: boolean };

export type OfficerInjuryResult = {
  dice: number[];
  total: number;
  injury: OfficerInjuryDef;
};

export function getBackground(dice: number): BackgroundDef {
  const row = backgrounds.find((b) => b.dice === dice);
  if (!row) throw new Error(`Background roll out of range: ${dice}`);
  return row;
}

export function getTrait(dice: number): TraitDef {
  const row = traits.find((t) => t.dice === dice);
  if (!row) throw new Error(`Trait roll out of range: ${dice}`);
  return row;
}

export function backgroundById(id: string): BackgroundDef | undefined {
  return backgrounds.find((b) => b.id === id);
}

export function traitById(id: string): TraitDef | undefined {
  return traits.find((t) => t.id === id);
}

export function getInjury(dice: number): OfficerInjuryDef {
  const row = injuries.find((i) => i.dice === dice);
  if (!row) throw new Error(`Injury roll out of range: ${dice}`);
  return row;
}

export function rollOfficerInjury(rng: Rng): OfficerInjuryResult {
  const dice = rng.dice(6, 2);
  const total = dice[0] + dice[1];
  return { dice, total, injury: getInjury(total) };
}

export function officerRank(honour: number): OfficerRank {
  if (honour <= 0) return { rank: 'Новый офицер', traitSlots: 1, replacement: true };
  if (honour <= 20) return { rank: 'Ensign', traitSlots: 1, replacement: false };
  if (honour <= 30) return { rank: 'Lieutenant', traitSlots: 2, replacement: false };
  if (honour <= 45) return { rank: 'Captain', traitSlots: 3, replacement: false };
  if (honour <= 60) return { rank: 'Major', traitSlots: 4, replacement: false };
  return { rank: 'Командир полка', traitSlots: 4, replacement: true };
}

export function applyOfficerInjury(officer: Officer, result: OfficerInjuryResult, rng: Rng): Officer {
  const { injury } = result;
  const removeIndex = injury.traitLoss && officer.traits.length > 0
    ? rng.int(officer.traits.length) - 1
    : -1;
  const traitsAfterLoss = removeIndex >= 0
    ? officer.traits.filter((_, index) => index !== removeIndex)
    : [...officer.traits];
  const honour = officer.honour + injury.honourDelta;
  return {
    ...officer,
    honour,
    rank: officerRank(honour).rank,
    alive: injury.dead ? false : officer.alive,
    captured: injury.captured ? true : false,
    wavering: injury.wounded || injury.captured ? true : officer.wavering,
    traits: traitsAfterLoss,
  };
}

/** Повышение ранга: +1 трейт за каждый новый ранг; смерть/плен/предел Honour — новый офицер. */
export function advanceOfficer(officer: Officer, draft: OfficerDraft, rng: Rng): Officer {
  const rank = officerRank(officer.honour);
  if (!officer.alive || officer.captured || rank.replacement) {
    return createOfficer(officer.player, rollOfficerDraft(rng, draft.name || officer.name), officer.unitId);
  }
  const nextTraits = [...officer.traits];
  let attempts = 0;
  while (nextTraits.length < rank.traitSlots && attempts < 20) {
    const trait = getTrait(rng.dice(6, 3).reduce((sum, die) => sum + die, 0));
    attempts += 1;
    if (!nextTraits.includes(trait.id)) nextTraits.push(trait.id);
  }
  return { ...officer, traits: nextTraits, rank: rank.rank };
}

export function rollOfficerDraft(rng: Rng, name: string): OfficerDraft {
  const background = getBackground(rng.int(6) + rng.int(6));
  const trait = getTrait(rng.dice(6, 3).reduce((sum, die) => sum + die, 0));
  return { name, background: background.id, traits: [trait.id] };
}

export function createOfficer(
  player: Player,
  draft: OfficerDraft,
  unitId: string,
): Officer {
  const background = backgroundById(draft.background);
  return {
    id: `officer-${player}`,
    name: draft.name || `Officer ${player === 0 ? 'A' : 'B'}`,
    player,
    unitId,
    honour: background?.honour ?? 10,
    rank: officerRank(background?.honour ?? 10).rank,
    background: draft.background,
    traits: [...draft.traits],
    alive: true,
    wavering: false,
    captured: false,
  };
}
