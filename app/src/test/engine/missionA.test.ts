import { describe, expect, it } from 'vitest';
import { instantiateCompany } from '../../engine/company';
import { autoDeployUnits, isInDeploymentZone, missionA } from '../../engine/missionA';
import type { CompanyEntry, Player } from '../../engine/types';

const entries: CompanyEntry[] = [
  { type: 'Pike', upgrades: [] },
  { type: 'Gallopers', upgrades: [] },
  { type: 'CommandedShot', upgrades: [] },
];

describe('mission A setup', () => {
  it('использует стол 4×3 и фиксированные зоны North/South', () => {
    expect(missionA.table).toMatchObject({ width: 48, height: 36, unit: 'in' });
    expect(missionA.zones.attacker).toBe('north');
    expect(missionA.zones.defender).toBe('south');
    expect(missionA.ending.unitThreshold).toBe(5);
    expect(missionA.victory).toMatchObject({ winnerHonour: 5, drawHonour: 3 });
  });

  it('проверяет зоны развёртывания', () => {
    expect(isInDeploymentZone({ x: 24, y: 6 }, 0)).toBe(true);
    expect(isInDeploymentZone({ x: 24, y: 20 }, 0)).toBe(false);
    expect(isInDeploymentZone({ x: 24, y: 30 }, 1)).toBe(true);
    expect(isInDeploymentZone({ x: 24, y: 10 }, 1)).toBe(false);
  });

  it('авто-расстановка считает позиции по порядку Foot → Horse → Skirmishers, но сохраняет порядок списка', () => {
    const units = autoDeployUnits(instantiateCompany(entries, 0, 'p0'), 0 as Player);
    expect(units.map((u) => u.type)).toEqual(['Pike', 'Gallopers', 'CommandedShot']);

    const firstModelY = (type: string) =>
      units.find((unit) => unit.type === type)?.models[0].y ?? 0;
    expect(firstModelY('Pike')).toBeLessThan(firstModelY('Gallopers'));
    expect(firstModelY('Gallopers')).toBeLessThan(firstModelY('CommandedShot'));
  });

  it('все модели после расстановки остаются в своей зоне', () => {
    for (const player of [0, 1] as Player[]) {
      const units = autoDeployUnits(instantiateCompany(entries, player, `p${player}`), player);
      for (const unit of units) {
        for (const model of unit.models) {
          expect(isInDeploymentZone({ x: model.x, y: model.y }, player)).toBe(true);
        }
      }
    }
  });
});
