import { getProfile, getUpgrade, validateUnitPlacement } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';
import { useGameStore } from '../store/gameStore';

export default function UnitInspector() {
  const state = useGameStore((s) => s.state);
  const lang = useGameStore((s) => s.lang);
  const selectedUnitId = useGameStore((s) => s.ui.selectedUnitId);
  const unit = state.units.find((candidate) => candidate.id === selectedUnitId);
  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);

  if (!unit) {
    return (
      <section className="card inspector">
        <h2>{t('inspector.title')}</h2>
        <p className="muted">{t('inspector.selectPrompt')}</p>
      </section>
    );
  }

  const profile = getProfile(unit.type);
  const validation = validateUnitPlacement(state, unit.id);

  return (
    <section className="card inspector">
      <h2>{unit.label ?? profile.name}</h2>
      <p className="muted">{t('inspector.player', { player: unit.player === 0 ? 'A' : 'B', type: unit.type })}</p>
      <dl className="stats">
        <div><dt>{t('inspector.models')}</dt><dd>{unit.models.length}</dd></div>
        <div><dt>{t('inspector.move')}</dt><dd>{profile.maxMovement}"</dd></div>
        <div><dt>{t('inspector.attack')}</dt><dd>{profile.attack ?? '—'}</dd></div>
        <div><dt>{t('inspector.shoot')}</dt><dd>{profile.shoot ?? '—'} / {profile.range ?? '—'}"</dd></div>
        <div><dt>{t('inspector.morale')}</dt><dd>{profile.morale}+</dd></div>
        <div><dt>{t('inspector.stamina')}</dt><dd>{profile.stamina}</dd></div>
      </dl>
      <p className="small">
        {t('inspector.status')}: {t('inspector.wavering')} <strong>{unit.wavering ? t('common.yes') : t('common.no')}</strong> ·{' '}
        {t('inspector.closeOrder')} <strong>{unit.closeOrder ? t('common.yes') : t('common.no')}</strong> ·{' '}
        {t('inspector.firstSalvo')} <strong>{unit.firstSalvoUsed ? t('common.no') : t('common.yes')}</strong> ·{' '}
        {t('inspector.activated')} <strong>{unit.activatedThisPhase ? t('common.yes') : t('common.no')}</strong>
      </p>
      {profile.specialRules.length > 0 && (
        <p className="small">
          <strong>{t('inspector.rules')}:</strong>{' '}
          {profile.specialRules.map((rule) => translateText(rule, lang)).join(', ')}
        </p>
      )}
      {unit.upgrades.length > 0 && (
        <p className="small">
          <strong>{t('inspector.upgrades')}:</strong>{' '}
          {unit.upgrades.map((id) => {
            const def = getUpgrade(id);
            return def ? `${id} (${def.cost >= 0 ? `+${def.cost}` : def.cost})` : id;
          }).join(', ')}
        </p>
      )}
      <p className="small">
        {t('inspector.cohesion')}:{' '}
        <strong className={validation.ok ? 'ok-text' : 'error-text'}>
          {validation.ok ? t('inspector.ok') : translateText(validation.errors[0], lang)}
        </strong>
      </p>
    </section>
  );
}
