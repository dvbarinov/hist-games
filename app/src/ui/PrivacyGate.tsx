import { translate, type Lang, type MessageKey } from '../i18n';
import type { Phase, Player } from '../engine';

type Props = {
  lang: Lang;
  player: Player;
  onConfirm: () => void;
  variant?: 'setup' | 'table';
  turn?: number;
  phase?: Phase;
  onLang?: (lang: Lang) => void;
};

export default function PrivacyGate({
  lang,
  player,
  onConfirm,
  variant = 'setup',
  turn,
  phase,
  onLang,
}: Props) {
  const playerKey: MessageKey = player === 0 ? 'setup.player0' : 'setup.player1';
  const isTable = variant === 'table';

  return (
    <section className={isTable ? 'card gate gate-overlay' : 'card gate'} role="dialog" aria-modal="true">
      <h2>
        {isTable
          ? translate(lang, 'gate.tableTitle', { player: translate(lang, playerKey) })
          : translate(lang, 'gate.title')}
      </h2>
      <p className="gate-player">{translate(lang, playerKey)}</p>
      <p>
        {isTable
          ? translate(lang, 'gate.tableText', {
              player: translate(lang, playerKey),
              turn: turn ?? 1,
              phase: phase ? translate(lang, `phase.${phase}` as MessageKey) : '',
            })
          : translate(lang, 'gate.text')}
      </p>
      {onLang && (
        <label className="field gate-lang">
          {translate(lang, 'gate.langLabel')}
          <select value={lang} onChange={(event) => onLang(event.target.value as Lang)}>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </label>
      )}
      <button type="button" className="primary" onClick={onConfirm}>
        {translate(lang, 'gate.confirm')}
      </button>
    </section>
  );
}
