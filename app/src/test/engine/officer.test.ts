import { describe, expect, it } from 'vitest';
import {
  backgroundById,
  createOfficer,
  getBackground,
  getTrait,
  rollOfficerDraft,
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
});
