import { backgroundById, backgrounds, traits } from '../engine';
import type { OfficerDraft, Player } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';

type Props = {
  lang: Lang;
  player: Player;
  draft: OfficerDraft;
  onName: (name: string) => void;
  onBackground: (id: string) => void;
  onToggleTrait: (id: string) => void;
  onRoll: () => void;
};

export default function OfficerEditor({
  lang,
  player,
  draft,
  onName,
  onBackground,
  onToggleTrait,
  onRoll,
}: Props) {
  const t = (key: MessageKey) => translate(lang, key);
  const honour = backgroundById(draft.background)?.honour ?? 10;

  return (
    <section className="card">
      <h2>
        {t('officer.title')} — {t(player === 0 ? 'setup.player0' : 'setup.player1')}
      </h2>

      <div className="row">
        <label className="field">
          {t('officer.name')}
          <input value={draft.name} onChange={(event) => onName(event.target.value)} />
        </label>
        <button type="button" onClick={onRoll}>
          {t('officer.roll')}
        </button>
      </div>

      <label className="field">
        {t('officer.background')}
        <select value={draft.background} onChange={(event) => onBackground(event.target.value)}>
          <option value="">— (Honour 10)</option>
          {backgrounds.map((background) => (
            <option key={background.id} value={background.id}>
              {background.dice}: {background.name} ({background.honour}) — {translateText(background.effect, lang)}
            </option>
          ))}
        </select>
      </label>

      <p className="points">
        {t('officer.honour')}: <strong>{honour}</strong>
      </p>

      <h3>{t('officer.traits')}</h3>
      <div className="traits">
        {traits.map((trait) => (
          <label key={trait.id} title={translateText(trait.effect, lang)}>
            <input
              type="checkbox"
              checked={draft.traits.includes(trait.id)}
              onChange={() => onToggleTrait(trait.id)}
            />
            <span>{trait.dice}: {trait.name} — {translateText(trait.effect, lang)}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
