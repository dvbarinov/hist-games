import { useGameStore } from '../store/gameStore';
import { translate, type MessageKey } from '../i18n';

export default function TableScreen() {
  const { lang, state, backToSetup } = useGameStore();
  const t = (key: MessageKey) => translate(lang, key);

  const exportLog = () => {
    const blob = new Blob([JSON.stringify(state.log, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'game-log.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const playerName = (player: 0 | 1) =>
    player === 0 ? t('setup.player0') : t('setup.player1');

  return (
    <main className="setup">
      <header className="setup-header">
        <h1>{t('table.title')}</h1>
        <p className="muted">{t('table.summary')}</p>
      </header>

      <section className="card">
        <div className="review-row">
          <strong>{t('table.mission')}</strong>
          <span>A: Gå På!</span>
        </div>
        <div className="review-row">
          <strong>{t('table.turn')}</strong>
          <span>{state.turn} · {playerName(state.activePlayer)}</span>
        </div>
        <div className="review-row">
          <strong>{t('table.units')}</strong>
          <span>
            A: {state.units.filter((unit) => unit.player === 0).length} ·{' '}
            B: {state.units.filter((unit) => unit.player === 1).length}
          </span>
        </div>
        <div className="review-row">
          <strong>{t('table.terrain')}</strong>
          <span>{state.terrain.length}</span>
        </div>
        <div className="review-row">
          <strong>{t('table.orders')}</strong>
          <span>
            A: {state.specialOrders[0].length} · B: {state.specialOrders[1].length}
          </span>
        </div>
        {([0, 1] as const).map((player) => (
          <div key={player} className="review-row">
            <strong>{t('table.officer')} — {playerName(player)}</strong>
            <span>
              {state.officers[player].name || '—'} · Honour {state.officers[player].honour}
            </span>
          </div>
        ))}
        <p className="note">{t('table.m2')}</p>

        <div className="row">
          <button type="button" onClick={exportLog}>
            {t('table.export')}
          </button>
          <button type="button" onClick={backToSetup}>
            {t('table.back')}
          </button>
        </div>
      </section>
    </main>
  );
}
