import backgroundsJson from '../data/officerBackgrounds.json';
import traitsJson from '../data/officerTraits.json';
import { Rng } from './rng';
import type { BackgroundDef, Officer, OfficerDraft, Player, TraitDef } from './types';

export const backgrounds = backgroundsJson as BackgroundDef[];
export const traits = traitsJson as TraitDef[];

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
    background: draft.background,
    traits: [...draft.traits],
    alive: true,
    wavering: false,
  };
}
