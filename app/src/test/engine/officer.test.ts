import { describe, expect, it } from 'vitest';
import {
  advanceOfficer,
  applyOfficerInjury,
  backgroundById,
  createOfficer,
  getBackground,
  getInjury,
  getTrait,
  officerRank,
  rollOfficerDraft,
  rollOfficerInjury,
} from '../../engine/officer';
import { Rng } from '../../engine/rng';

describe('officer generator', () => {
  it('читает таблицы 2d6 и 3d6', () => {
    expect(getBackground(2).id).toBe('Careless');
    expect(getBackground(12).id).toBe('NaturalLeader');
    expect(getTrait(3).id).toBe('Cautious');
    expect(getTrait(18).id).toBe('Commanding');
    expect(getTrait(9).name).toBe('Gå På!');
  });

  it('бросает офицера детерминированно', () => {
    const a = rollOfficerDraft(new Rng(4242), 'Gustav');
    const b = rollOfficerDraft(new Rng(4242), 'Gustav');
    expect(a).toEqual(b);
    expect(backgroundById(a.background)).toBeDefined();
    expect(a.traits).toHaveLength(1);
  });

  it('стартовый Honour берётся из background', () => {
    const officer = createOfficer(0, {
      name: 'Oxenstierna',
      background: 'OldWound',
      traits: ['Brave'],
    }, 'p0-u1');
    expect(officer.honour).toBe(18);
    expect(officer.unitId).toBe('p0-u1');
    expect(officer.alive).toBe(true);
    expect(officer.traits).toEqual(['Brave']);
  });

  it('для пустого background используется Honour 10', () => {
    expect(createOfficer(1, { name: '', background: '', traits: [] }, 'p1-u1').honour).toBe(10);
  });

  it('ранг по Honour: Ensign → Lieutenant → Captain → Major → новый офицер', () => {
    expect(officerRank(0).replacement).toBe(true);
    expect(officerRank(20).rank).toBe('Ensign');
    expect(officerRank(21).traitSlots).toBe(2);
    expect(officerRank(45).rank).toBe('Captain');
    expect(officerRank(46).traitSlots).toBe(4);
    expect(officerRank(61).replacement).toBe(true);
  });

  it('2d6 ранение: смерть, потеря трейта и плен', () => {
    const roll = rollOfficerInjury(new Rng(7));
    expect(roll.dice).toEqual([1, 1]);
    expect(roll.injury.id).toBe('cowardice');
    expect(roll.injury.dead).toBe(true);

    const base = createOfficer(0, { name: 'Gustav', background: 'Careless', traits: ['Brave'] }, 'p0-u1');
    base.honour = 20;
    const dead = applyOfficerInjury(base, roll, new Rng(1));
    expect(dead.alive).toBe(false);
    expect(dead.honour).toBe(15);

    const wounded = applyOfficerInjury(
      { ...base, traits: ['Brave', 'Cautious'] },
      { dice: [2, 1], total: 3, injury: getInjury(3) },
      new Rng(1),
    );
    expect(wounded.wavering).toBe(true);
    expect(wounded.traits).toHaveLength(1);

    const captured = applyOfficerInjury(base, { dice: [2, 4], total: 6, injury: getInjury(6) }, new Rng(1));
    expect(captured.captured).toBe(true);
    expect(captured.honour).toBe(16);
  });

  it('повышение ранга добавляет трейты, а смерть заменяет офицера', () => {
    const draft = { name: 'Gustav', background: 'Careless', traits: ['Brave'] };
    const captain = createOfficer(0, draft, 'p0-u1');
    captain.honour = 35;
    const promoted = advanceOfficer(captain, draft, new Rng(9));
    expect(promoted.rank).toBe('Captain');
    expect(promoted.traits.length).toBeGreaterThanOrEqual(3);
    expect(promoted.alive).toBe(true);

    const killed = { ...captain, alive: false };
    const replacement = advanceOfficer(killed, draft, new Rng(9));
    expect(replacement.alive).toBe(true);
    expect(replacement.id).toBe(killed.id);
  });
});
