import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';
import { useGameStore } from '../store/gameStore';

function officerStatus(officer: { alive: boolean; wavering: boolean; captured?: boolean }, lang: Lang): string {
  const key: MessageKey = !officer.alive
    ? 'end.dead'
    : officer.captured
      ? 'end.captured'
      : officer.wavering
        ? 'end.wounded'
        : 'end.alive';
  return translate(lang, key);
}

export default function EndScreen() {
  const campaign = useGameStore((s) => s.campaign);
  const state = useGameStore((s) => s.state);
  const lang = useGameStore((s) => s.lang);
  const setLang = useGameStore((s) => s.setLang);
  const nextBattle = useGameStore((s) => s.nextBattle);
  const backToSetup = useGameStore((s) => s.backToSetup);
  const saveNow = useGameStore((s) => s.saveNow);
  const last = campaign.history[campaign.history.length - 1];
  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);

  return (
    <main className="setup-screen setup">
      <header className="setup-header">
        <div>
          <p className="eyebrow">The Pikeman's Lament</p>
          <h1>{t('end.title')}</h1>
          <p className="muted">{t('end.subtitle', { battle: campaign.battle })}</p>
        </div>
        <label className="field lang-field">
          {t('lang.label')}
          <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </label>
      </header>

      <section className="card">
        {last ? (
          <>
            <h2>{translateText(last.reason, lang)}</h2>
            <p>{t('end.score', { scoreA: last.scoreA, scoreB: last.scoreB })}</p>
            <p>{t('end.honourBattle', { honourA: last.honourA, honourB: last.honourB })}</p>
          </>
        ) : (
          <p>{t('end.noResult')}</p>
        )}
        <p>
          <strong>{t('end.campaignTotal', { a: campaign.totalHonour[0], b: campaign.totalHonour[1] })}</strong>
        </p>
        <p className="muted">
          {t('end.officerStatus', {
            officerA: officerStatus(state.officers[0], lang),
            officerB: officerStatus(state.officers[1], lang),
          })}
        </p>
      </section>

      <section className="card">
        <h2>{t('end.history')}</h2>
        <ul className="log-list">
          {campaign.history.map((r, i) => (
            <li key={i}>
              {t('end.historyRow', {
                battle: i + 1,
                reason: translateText(r.reason, lang),
                scoreA: r.scoreA,
                scoreB: r.scoreB,
                honourA: r.honourA,
                honourB: r.honourB,
              })}
            </li>
          ))}
        </ul>
      </section>

      <div className="setup-footer">
        <button type="button" className="primary" onClick={nextBattle}>
          {t('end.nextBattle')}
        </button>
        <button type="button" onClick={saveNow}>
          {t('common.save')}
        </button>
        <button type="button" onClick={backToSetup}>
          {t('end.backToSetup')}
        </button>
      </div>
    </main>
  );
}
