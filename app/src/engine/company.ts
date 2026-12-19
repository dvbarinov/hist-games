import profilesJson from '../data/units.json';
import upgradesJson from '../data/upgrades.json';
import sampleCompaniesJson from '../data/sampleCompanies.json';
import type {
  CompanyEntry,
  CompanyValidation,
  Player,
  Unit,
  UnitProfile,
  UnitType,
  UpgradeDef,
} from './types';

export type SampleCompany = {
  id: string;
  name: string;
  era: string;
  battle: string;
  points: number;
  entries: {
    type: UnitType;
    count: number;
    upgrades: string[];
    label?: string;
  }[];
};

export const sampleCompanies = sampleCompaniesJson as SampleCompany[];
const profiles = profilesJson as UnitProfile[];
const upgrades = upgradesJson as unknown as UpgradeDef[];

export const unitProfiles = profiles;
export const allUpgrades = upgrades;

export function getProfile(type: UnitType): UnitProfile {
  const profile = profiles.find((p) => p.type === type);
  if (!profile) throw new Error(`Unknown unit type: ${type}`);
  return profile;
}

export function getUpgrade(id: string): UpgradeDef | undefined {
  return upgrades.find((u) => u.id === id);
}

export function unitCost(entry: CompanyEntry): number {
  const upgradeCost = entry.upgrades.reduce((sum, id) => sum + (getUpgrade(id)?.cost ?? 0), 0);
  return getProfile(entry.type).points + upgradeCost;
}

export function companyPoints(entries: CompanyEntry[]): number {
  return entries.reduce((sum, entry) => sum + unitCost(entry), 0);
}

export function validateCompany(entries: CompanyEntry[]): CompanyValidation {
  const errors: string[] = [];

  if (entries.length < 3) errors.push('Нужно минимум 3 юнита');
  if (entries.length > 10) errors.push('Максимум 10 юнитов');

  const points = companyPoints(entries);
  if (points !== 24) errors.push(`Компания должна стоить ровно 24 очка, сейчас ${points}`);

  if (entries.filter((entry) => entry.type === 'RegimentalGun').length > 1) {
    errors.push('Разрешена только одна Regimental Gun');
  }

  entries.forEach((entry, index) => {
    const seen = new Set<string>();
    entry.upgrades.forEach((id) => {
      const upgrade = getUpgrade(id);
      if (!upgrade) {
        errors.push(`Юнит ${index + 1}: неизвестный апгрейд ${id}`);
      } else if (!upgrade.appliesTo.includes(entry.type)) {
        errors.push(`Юнит ${index + 1}: апгрейд ${id} не подходит для ${entry.type}`);
      }
      if (seen.has(id)) errors.push(`Юнит ${index + 1}: апгрейд ${id} дублируется`);
      seen.add(id);
    });
  });

  return { valid: errors.length === 0, errors };
}

export function entriesFromTemplate(template: SampleCompany): CompanyEntry[] {
  return template.entries.flatMap((entry) =>
    Array.from({ length: entry.count }, () => ({
      type: entry.type,
      upgrades: [...entry.upgrades],
      label: entry.label,
    })),
  );
}

export function deploymentGroup(entry: CompanyEntry): 'foot' | 'horse' | 'skirmishers' {
  if (entry.type === 'Dragoons' || entry.type === 'CommandedShot') return 'skirmishers';
  if (entry.type === 'Gallopers' || entry.type === 'Trotters') return 'horse';
  return 'foot';
}

export function instantiateCompany(
  entries: CompanyEntry[],
  player: Player,
  idPrefix: string,
): Unit[] {
  return entries.map((entry, index) => {
    const profile = getProfile(entry.type);
    const id = `${idPrefix}-u${index + 1}`;
    const models = Array.from({ length: profile.models }, (_, modelIndex) => ({
      id: `${id}-m${modelIndex + 1}`,
      x: 0,
      y: 0,
      baseRadius: profile.baseRadius,
      ...(entry.type === 'RegimentalGun'
        ? { kind: (modelIndex === 0 ? 'gun' : 'crew') as 'gun' | 'crew' }
        : {}),
    }));
    return {
      id,
      player,
      type: entry.type,
      label: entry.label,
      upgrades: [...entry.upgrades],
      models,
      wavering: false,
      closeOrder: false,
      firstSalvoUsed: false,
      activatedThisPhase: false,
      rallyTestedThisPhase: false,
      wildChargeTestedThisPhase: false,
      cumulativeCasualties: 0,
      ...(entry.type === 'RegimentalGun' ? { fireArcDegrees: 90 } : {}),
    };
  });
}
