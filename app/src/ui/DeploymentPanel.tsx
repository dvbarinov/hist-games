import { deploymentGroup, getProfile, instantiateCompany } from '../engine';
import type { CompanyEntry, Player } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';

type Props = {
  lang: Lang;
  player: Player;
  entries: CompanyEntry[];
  positions: { x: number; y: number }[][];
  onAuto: () => void;
};

const rankKey: Record<'foot' | 'horse' | 'skirmishers', MessageKey> = {
  foot: 'deploy.rank.foot',
  horse: 'deploy.rank.horse',
  skirmishers: 'deploy.rank.skirmishers',
};

export default function DeploymentPanel({ lang, player, entries, positions, onAuto }: Props) {
  const units = instantiateCompany(entries, player, `preview-${player}`);
  const rows = entries
    .map((entry, index) => ({
      entry,
      index,
      rank: deploymentGroup(entry),
      models: units[index]?.models.length ?? 0,
    }))
    .sort((a, b) => {
      const order = ['foot', 'horse', 'skirmishers'];
      return order.indexOf(a.rank) - order.indexOf(b.rank) || a.index - b.index;
    });

  return (
    <section className="card">
      <h2>
        {translate(lang, 'deploy.title')} —{' '}
        {translate(lang, player === 0 ? 'setup.player0' : 'setup.player1')}
      </h2>
      <p className="muted">{translate(lang, 'deploy.note')}</p>
      <button type="button" onClick={onAuto}>
        {translate(lang, 'deploy.auto')}
      </button>

      <h3>{translate(lang, 'deploy.order')}</h3>
      <ul className="unit-list">
        {rows.map((row) => {
          const placed = positions[row.index]?.length === row.models;
          return (
            <li key={`${row.entry.type}-${row.index}`}>
              <span>
                <small>{translate(lang, rankKey[row.rank])}</small> —{' '}
                {row.entry.label ?? getProfile(row.entry.type).name}
              </span>
              <span>
                {translate(lang, 'deploy.models')}: {row.models} ·{' '}
                {placed ? '✓' : '—'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
