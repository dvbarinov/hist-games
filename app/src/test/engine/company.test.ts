import { describe, expect, it } from 'vitest';
import {
  companyPoints,
  deploymentGroup,
  entriesFromTemplate,
  getUpgrade,
  instantiateCompany,
  sampleCompanies,
  unitCost,
  validateCompany,
} from '../../engine/company';
import type { CompanyEntry } from '../../engine/types';

const pike: CompanyEntry = { type: 'Pike', upgrades: [] };
const shot: CompanyEntry = { type: 'Shot', upgrades: [] };
const gun: CompanyEntry = { type: 'RegimentalGun', upgrades: [] };

describe('company builder', () => {
  it('все 14 компаний из книги стоят ровно 24 очка и проходят валидацию', () => {
    expect(sampleCompanies).toHaveLength(14);
    for (const template of sampleCompanies) {
      const entries = entriesFromTemplate(template);
      expect(companyPoints(entries)).toBe(24);
      expect(validateCompany(entries).valid).toBe(true);
    }
  });

  it('учитывает стоимость апгрейдов вплоть до 6 очков за юнит', () => {
    const hussars = entriesFromTemplate(sampleCompanies[6]);
    expect(hussars).toHaveLength(4);
    expect(unitCost(hussars[0])).toBe(6);
    expect(getUpgrade('Elite')?.cost).toBe(2);
    expect(getUpgrade('Aggressive-Gallopers')?.cost).toBe(0);
  });

  it('отвергает неверное число очков и юнитов', () => {
    const tooCheap = validateCompany([pike, shot, { type: 'Clubmen', upgrades: [] }]);
    expect(tooCheap.valid).toBe(false);
    expect(tooCheap.errors.some((e) => e.includes('24 очка'))).toBe(true);

    const tooFew = validateCompany([pike, shot]);
    expect(tooFew.errors.some((e) => e.includes('минимум 3'))).toBe(true);
  });

  it('ограничивает число пушек и проверяет совместимость апгрейдов', () => {
    expect(validateCompany([gun, gun, pike]).errors.some((e) => e.includes('Regimental Gun'))).toBe(true);

    const badUpgrade: CompanyEntry = { type: 'Pike', upgrades: ['Veteran-Shot'] };
    expect(validateCompany([pike, shot, badUpgrade]).errors.some((e) => e.includes('не подходит'))).toBe(true);

    const duplicate: CompanyEntry = { type: 'Shot', upgrades: ['Veteran-Shot', 'Veteran-Shot'] };
    expect(validateCompany([pike, shot, duplicate]).errors.some((e) => e.includes('дублируется'))).toBe(true);
  });

  it('создаёт модели с базами и сектором обстрела пушки', () => {
    const units = instantiateCompany([pike, gun], 0, 'p0');
    expect(units[0].models).toHaveLength(12);
    expect(units[0].models[0].baseRadius).toBeCloseTo(0.98, 2);
    expect(units[1].models).toHaveLength(7);
    expect(units[1].models[0].kind).toBe('gun');
    expect(units[1].models[1].kind).toBe('crew');
    expect(units[1].fireArcDegrees).toBe(90);
    expect(units[0].wavering).toBe(false);
    expect(units[0].cumulativeCasualties).toBe(0);
  });

  it('определяет порядок развёртывания по §4.1', () => {
    expect(deploymentGroup({ type: 'Pike', upgrades: [] })).toBe('foot');
    expect(deploymentGroup({ type: 'RegimentalGun', upgrades: [] })).toBe('foot');
    expect(deploymentGroup({ type: 'Trotters', upgrades: [] })).toBe('horse');
    expect(deploymentGroup({ type: 'Dragoons', upgrades: [] })).toBe('skirmishers');
    expect(deploymentGroup({ type: 'CommandedShot', upgrades: [] })).toBe('skirmishers');
  });
});
