import { describe, expect, it } from 'vitest';
import unitsJson from '../../data/units.json';
import thresholdsJson from '../../data/thresholds.json';
import doubleTableJson from '../../data/doubleTable.json';
import backgroundsJson from '../../data/officerBackgrounds.json';
import traitsJson from '../../data/officerTraits.json';
import type {
  BackgroundDef,
  DoubleTableRow,
  TraitDef,
  UnitProfile,
} from '../../engine/types';

const profiles = unitsJson as UnitProfile[];
const thresholds = thresholdsJson;
const doubleTable = doubleTableJson as DoubleTableRow[];
const backgrounds = backgroundsJson as BackgroundDef[];
const traits = traitsJson as TraitDef[];

describe('каталог данных M0', () => {
  it('содержит все 10 типов юнитов без дублей', () => {
    expect(profiles).toHaveLength(10);
    expect(new Set(profiles.map((p) => p.type)).size).toBe(10);
  });

  it('профили соответствуют книге', () => {
    const byType = Object.fromEntries(profiles.map((p) => [p.type, p]));

    expect(byType.Gallopers).toMatchObject({
      points: 4, models: 6, attack: 5, morale: 3, stamina: 3,
      attackValue: 4, defenceValue: 5, maxMovement: 10,
    });
    expect(byType.Dragoons).toMatchObject({
      points: 4, models: 6, attack: 7, shoot: 6, morale: 5,
      defenceValue: 6, shootValue: 5, range: 12, maxMovement: 12,
    });
    expect(byType.Pike).toMatchObject({
      models: 12, attack: 7, stamina: 3, attackValue: 5, defenceValue: 4,
    });
    expect(byType.Clansmen).toMatchObject({
      attackValue: 3, defenceValue: 6, stamina: 2,
    });
    expect(byType.RegimentalGun).toMatchObject({
      shoot: 8, shootValue: 4, range: 18, crew: 6, guns: 1,
    });
  });

  it('у всех профилей есть радиус базы в дюймах', () => {
    for (const profile of profiles) {
      expect(profile.baseRadius).toBeGreaterThan(0);
      expect(profile.baseRadius).toBeLessThanOrEqual(2);
    }
  });

  it('пороги половины состава зафиксированы по §13.1', () => {
    expect(thresholds.aboveHalfModels['12']).toBe(7);
    expect(thresholds.aboveHalfModels['6']).toBe(4);
    expect(thresholds.gunCrewAboveHalf).toBe(4);
    expect(thresholds.cohesionInches).toBe(3);
    expect(thresholds.longRangeInches).toBe(12);
  });

  it('таблица дабл-1/дабл-6 содержит все 6 строк', () => {
    expect(doubleTable).toHaveLength(6);
    expect(doubleTable.map((row) => row.roll)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const row of doubleTable) {
      expect(row.doubleOne.effect).toBeTruthy();
      expect(row.doubleSix.effect).toBeTruthy();
    }
  });

  it('таблицы офицера полны', () => {
    expect(backgrounds.map((row) => row.dice)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(traits.map((row) => row.dice)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(backgrounds.find((row) => row.id === 'OldWound')?.honour).toBe(18);
    expect(traits.find((row) => row.id === 'GaPa')?.name).toBe('Gå På!');
  });
});
