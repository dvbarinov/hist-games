import { translate, type Lang } from '../i18n';
import type { Player } from '../engine';

type Props = {
  lang: Lang;
  player: Player;
  onConfirm: () => void;
};

export default function PrivacyGate({ lang, player, onConfirm }: Props) {
  return (
    <section className="card gate">
      <h2>{translate(lang, 'gate.title')}</h2>
      <p className="gate-player">{translate(lang, player === 0 ? 'setup.player0' : 'setup.player1')}</p>
      <p>{translate(lang, 'gate.text')}</p>
      <button type="button" onClick={onConfirm}>
        {translate(lang, 'gate.confirm')}
      </button>
    </section>
  );
}
