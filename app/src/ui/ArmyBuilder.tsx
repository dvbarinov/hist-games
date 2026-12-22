import { useState } from 'react';
import {
  allUpgrades,
  companyPoints,
  getProfile,
  sampleCompanies,
  unitCost,
  unitProfiles,
  validateCompany,
} from '../engine';
import type { CompanyEntry, Player, UnitType } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';

type Props = {
  lang: Lang;
  player: Player;
  entries: CompanyEntry[];
  onTemplate: (templateId: string) => void;
  onAdd: (type: UnitType, upgrades: string[]) => void;
  onRemove: (index: number) => void;
};

export default function ArmyBuilder({
  lang,
  player,
  entries,
  onTemplate,
  onAdd,
  onRemove,
}: Props) {
  const t = (key: MessageKey) => translate(lang, key);
  const [type, setType] = useState<UnitType>('Pike');
  const [upgrade, setUpgrade] = useState('');
  const validation = validateCompany(entries);
  const availableUpgrades = allUpgrades.filter((candidate) => candidate.appliesTo.includes(type));

  return (
    <section className="card">
      <h2>
        {t('company.title')} — {t(player === 0 ? 'setup.player0' : 'setup.player1')}
      </h2>

      <label className="field">
        {t('company.template')}
        <select defaultValue="" onChange={(event) => onTemplate(event.target.value)}>
          <option value="">—</option>
          {sampleCompanies.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name} ({template.points})
            </option>
          ))}
        </select>
      </label>

      <div className="row">
        <select value={type} onChange={(event) => {
          setType(event.target.value as UnitType);
          setUpgrade('');
        }}>
          {unitProfiles.map((profile) => (
            <option key={profile.type} value={profile.type}>
              {profile.name}
            </option>
          ))}
        </select>
        <select value={upgrade} onChange={(event) => setUpgrade(event.target.value)}>
          <option value="">{t('company.upgrades')}: —</option>
          {availableUpgrades.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.id} ({candidate.cost > 0 ? `+${candidate.cost}` : candidate.cost})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            onAdd(type, upgrade ? [upgrade] : []);
            setUpgrade('');
          }}
        >
          {t('company.add')}
        </button>
      </div>

      <p className="points">
        {t('company.points')}: <strong>{companyPoints(entries)}</strong> / 24
      </p>

      <h3>{t('company.list')}</h3>
      {entries.length === 0 ? (
        <p className="muted">{t('company.empty')}</p>
      ) : (
        <ul className="unit-list">
          {entries.map((entry, index) => (
            <li key={`${entry.type}-${index}`}>
              <span>
                {entry.label ?? getProfile(entry.type).name}
                {entry.upgrades.length > 0 && (
                  <small> — {entry.upgrades.join(', ')}</small>
                )}
              </span>
              <span>{unitCost(entry)}</span>
              <button type="button" onClick={() => onRemove(index)}>
                {t('company.remove')}
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3>{t('company.validation')}</h3>
      {validation.valid ? (
        <p className="ok">{t('company.valid')}</p>
      ) : (
        <ul className="errors">
          {validation.errors.map((error) => (
            <li key={error}>{translateText(error, lang)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
