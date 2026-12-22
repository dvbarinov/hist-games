import { describe, expect, it } from 'vitest';
import {
  Rng,
  acceptChallenge,
  canIssueChallenge,
  createInitialGameState,
  createOfficer,
  refuseChallenge,
} from '../../engine';
import type { GameState, Unit, UnitType } from '../../engine/types';

function makeUnit(id: string, player: 0 | 1, type: UnitType, x: number): Unit {
  return {
    id,
    player,
    type,
    upgrades: [],
    wavering: false,
    closeOrder: false,
    firstSalvoUsed: false,
    activatedThisPhase: false,
    rallyTestedThisPhase: false,
    wildChargeTestedThisPhase: false,
    cumulativeCasualties: 0,
    models: Array.from({ length: 6 }, (_, index) => ({
      id: `${id}-m${index + 1}`,
      x,
      y: 10,
      baseRadius: 0.98,
    })),
  } as Unit;
}

function makeState(options: { distance?: number; backgroundA?: string; backgroundB?: string; traitA?: string } = {}): GameState {
  const base = createInitialGameState(1);
  const units = [
    makeUnit('a1', 0, 'Pike', 10),
    makeUnit('a2', 0, 'Shot', 12),
    makeUnit('b1', 1, 'Pike', 10 + (options.distance ?? 6)),
    makeUnit('b2', 1, 'Shot', 12 + (options.distance ?? 6)),
  ];
  return {
    ...base,
    units,
    officers: {
      0: createOfficer(0, { name: 'A', background: options.backgroundA ?? 'LadiesMan', traits: options.traitA ? [options.traitA] : [] }, 'a1'),
      1: createOfficer(1, { name: 'B', background: options.backgroundB ?? 'LadiesMan', traits: [] }, 'b1'),
    },
    honour: { 0: 10, 1: 10 },
  };
}

describe('challenge (§13.4)', () => {
  it('eligibility requires officers alive, within 12", not Wavering, and challenge unused', () => {
    const state = makeState();
    expect(canIssueChallenge(state, 0).ok).toBe(true);

    const far = makeState({ distance: 20 });
    expect(canIssueChallenge(far, 0).ok).toBe(false);

    const wavering = { ...state, units: state.units.map((u) => (u.id === 'a1' ? { ...u, wavering: true } : u)) };
    expect(canIssueChallenge(wavering, 0).ok).toBe(false);

    const used = { ...state, flags: { ...state.flags, challengeUsed: { 0: true, 1: false } } };
    expect(canIssueChallenge(used, 0).ok).toBe(false);

    const dead = { ...state, officers: { ...state.officers, 1: { ...state.officers[1], alive: false } } };
    expect(canIssueChallenge(dead, 0).ok).toBe(false);
  });

  it('normal refusal costs 1 Honour and triggers a Morale test for every unit', () => {
    const state = makeState();
    const outcome = refuseChallenge(state, 0, new Rng(1));
    expect(outcome.accepted).toBe(false);
    expect(outcome.state.honour[1]).toBe(9);
    expect(outcome.state.flags.challengeUsed[0]).toBe(true);
    expect(outcome.logs.filter((l) => l.includes('Refusal morale'))).toHaveLength(2);
  });

  it('Sly refuses without Morale tests but still loses 1 Honour', () => {
    const state = makeState({ backgroundB: 'Sly' });
    const outcome = refuseChallenge(state, 0, new Rng(1));
    expect(outcome.state.honour[1]).toBe(9);
    expect(outcome.state.flags.challengeUsed[0]).toBe(true);
    expect(outcome.logs.filter((l) => l.includes('Refusal morale'))).toHaveLength(0);
    expect(outcome.logs.some((l) => l.includes('Sly'))).toBe(true);
  });

  it('duel uses 3 dice each, winner gains 1 Honour, loser officer is removed and his Company tests morale', () => {
    let found = false;
    for (let seed = 1; seed < 100; seed += 1) {
      const base = makeState();
      const initialTotal = base.honour[0] + base.honour[1];
      const outcome = acceptChallenge(base, 0, new Rng(seed));
      if (!outcome.state.officers[0].alive || !outcome.state.officers[1].alive) {
        expect(outcome.state.honour[0] + outcome.state.honour[1]).toBe(initialTotal + 1);
        expect(outcome.state.flags.challengeUsed[0]).toBe(true);
        expect(outcome.logs.some((l) => l.includes('Officer defeated'))).toBe(true);
        expect(outcome.logs.some((l) => l.includes('Officer defeated morale'))).toBe(true);
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('draw leaves both officers alive and Honour unchanged', () => {
    let found = false;
    for (let seed = 1; seed < 100; seed += 1) {
      const base = makeState();
      const outcome = acceptChallenge(base, 0, new Rng(seed));
      if (outcome.state.officers[0].alive && outcome.state.officers[1].alive) {
        expect(outcome.state.honour).toEqual(base.honour);
        expect(outcome.logs.some((l) => l.includes('Duel draw'))).toBe(true);
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('Fencing Master hits on 4+ and Duellist is only hit on 6', () => {
    const fencing = makeState({ traitA: 'FencingMaster', backgroundB: 'Blessed' });
    let fourPlusWin = false;
    for (let seed = 1; seed < 100; seed += 1) {
      const outcome = acceptChallenge(fencing, 0, new Rng(seed));
      if (!outcome.state.officers[1].alive) {
        expect(outcome.logs.some((l) => l.includes('A '))).toBe(true);
        fourPlusWin = true;
        break;
      }
    }
    expect(fourPlusWin).toBe(true);

    const duellist = makeState({ backgroundA: 'Duellist' });
    let duellistSurvivesNonSix = true;
    for (let seed = 1; seed < 50; seed += 1) {
      const outcome = acceptChallenge(duellist, 0, new Rng(seed));
      const rollLine = outcome.logs.find((l) => l.startsWith('Duel: A'));
      const bDice = rollLine?.match(/B ([\d, ]+) →/)?.[1].split(',').map((n) => Number(n.trim())) ?? [];
      if (!bDice.some((d) => d === 6) && !outcome.state.officers[0].alive) {
        duellistSurvivesNonSix = false;
        break;
      }
    }
    expect(duellistSurvivesNonSix).toBe(true);
  });
});
