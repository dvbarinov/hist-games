import { useState } from 'react';
import { companyPoints, validateCompany } from '../engine';
import type { Player } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';
import { useGameStore } from '../store/gameStore';
import ArmyBuilder from './ArmyBuilder';
import DeploymentPanel from './DeploymentPanel';
import OfficerEditor from './OfficerEditor';
import PrivacyGate from './PrivacyGate';
import SpecialOrdersPanel from './SpecialOrdersPanel';
import TerrainEditor from './TerrainEditor';

const TOTAL_STEPS = 8;

const STEP_HINTS: MessageKey[] = [
  'setup.hint.seed',
  'setup.hint.company',
  'setup.hint.company',
  'setup.hint.terrain',
  'setup.hint.deploy',
  'setup.hint.orders',
  'setup.hint.orders',
  'setup.hint.review',
];

export default function SetupScreen() {
  const store = useGameStore();
  const { lang, setup, setupError, hasSave, savedAt } = store;
  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);
  const [step, setStep] = useState(0);
  const [gate, setGate] = useState<Player | null>(null);
  const [pendingStep, setPendingStep] = useState<number | null>(null);

  const goThroughGate = (next: number, player: Player) => {
    setGate(player);
    setPendingStep(next);
  };

  const confirmGate = () => {
    if (pendingStep !== null) setStep(pendingStep);
    setGate(null);
    setPendingStep(null);
  };

  const next = () => {
    if (step === 0) setStep(1);
    else if (step === 1) goThroughGate(2, 1);
    else if (step === 2) setStep(3);
    else if (step === 3) setStep(4);
    else if (step === 4) goThroughGate(5, 0);
    else if (step === 5) goThroughGate(6, 1);
    else if (step === 6) setStep(7);
  };

  const back = () => {
    if (step > 0) setStep(step - 1);
  };

  const renderStep = () => {
    if (gate !== null) {
      return <PrivacyGate lang={lang} player={gate} onConfirm={confirmGate} />;
    }

    if (step === 0) {
      return (
        <section className="card">
          <h2>{t('setup.title')}</h2>
          <p className="muted">{t('setup.subtitle')}</p>
          <label className="field">
            {t('setup.seed')}
            <input
              type="number"
              value={setup.seed}
              onChange={(event) => store.setSeed(Number(event.target.value))}
            />
          </label>
          <label className="field">
            {t('setup.attacker')}
            <select
              value={setup.attacker}
              onChange={(event) => store.setAttacker(Number(event.target.value) as Player)}
            >
              <option value={0}>{t('setup.player0')}</option>
              <option value={1}>{t('setup.player1')}</option>
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={setup.post1678}
              onChange={(event) => store.setPost1678(event.target.checked)}
            />
            {t('setup.post1678')}
          </label>
          <p className="note">{t('setup.missionNote')}</p>
          {hasSave && (
            <div className="save-row">
              <p className="muted small">
                {savedAt
                  ? t('setup.savedAt', {
                      time: new Date(savedAt).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
                    })
                  : t('common.saved')}
              </p>
              <button type="button" className="primary" onClick={() => store.loadSaved()}>
                {t('common.continue')}
              </button>
              <button type="button" onClick={() => store.clearSaved()}>
                {t('common.clearSave')}
              </button>
            </div>
          )}
          <p className="muted small">{t('setup.saveHint')}</p>
        </section>
      );
    }

    if (step === 1 || step === 2) {
      const player = (step === 1 ? 0 : 1) as Player;
      const company = setup.companies[player];
      return (
        <>
          <ArmyBuilder
            lang={lang}
            player={player}
            entries={company.entries}
            onTemplate={(templateId) => store.applyTemplate(player, templateId)}
            onAdd={(type, upgrades) => store.addUnit(player, type, upgrades)}
            onRemove={(index) => store.removeUnit(player, index)}
          />
          <OfficerEditor
            lang={lang}
            player={player}
            draft={company.officer}
            onName={(name) => store.setOfficerName(player, name)}
            onBackground={(id) => store.setOfficerBackground(player, id)}
            onToggleTrait={(id) => store.toggleOfficerTrait(player, id)}
            onRoll={() => store.rollOfficer(player)}
          />
        </>
      );
    }

    if (step === 3) {
      return (
        <TerrainEditor
          lang={lang}
          pieces={setup.terrain}
          onAdd={store.addTerrain}
          onRemove={store.removeTerrain}
        />
      );
    }

    if (step === 4) {
      return (
        <>
          {([0, 1] as Player[]).map((player) => (
            <DeploymentPanel
              key={player}
              lang={lang}
              player={player}
              entries={setup.companies[player].entries}
              positions={setup.deployment[player]}
              onAuto={() => store.autoDeploy(player)}
            />
          ))}
        </>
      );
    }

    if (step === 5 || step === 6) {
      const player = (step === 5 ? 0 : 1) as Player;
      return (
        <SpecialOrdersPanel
          lang={lang}
          player={player}
          orders={setup.specialOrders[player]}
          onAdd={(order) => store.addSpecialOrder(player, order)}
          onRemove={(index) => store.removeSpecialOrder(player, index)}
        />
      );
    }

    return (
      <section className="card">
        <h2>{t('review.title')}</h2>
        {([0, 1] as Player[]).map((player) => {
          const entries = setup.companies[player].entries;
          const validation = validateCompany(entries);
          return (
            <div key={player} className="review-row">
              <strong>{t(player === 0 ? 'setup.player0' : 'setup.player1')}</strong>
              <span>
                {entries.length} · {companyPoints(entries)} / 24
              </span>
              <span className={validation.valid ? 'ok-text' : 'error-text'}>
                {validation.valid ? '✓' : validation.errors.map((e) => translateText(e, lang)).join('; ')}
              </span>
            </div>
          );
        })}
        {setupError && (
          <p className="errors">
            {t('setup.error')} {setupError.split('; ').map((part) => translateText(part, lang)).join('; ')}
          </p>
        )}
        <button type="button" className="primary" onClick={() => store.startGame()}>
          {t('setup.start')}
        </button>
      </section>
    );
  };

  return (
    <main className="setup">
      <header className="setup-header">
        <h1>{t('app.title')}</h1>
        <label className="field lang-field">
          {t('lang.label')}
          <select value={lang} onChange={(event) => store.setLang(event.target.value as Lang)}>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </label>
        <div className="stepper">
          {t('setup.step')} {step + 1} / {TOTAL_STEPS}
        </div>
      </header>

      {gate === null && <p className="note setup-hint">{t(STEP_HINTS[step])}</p>}

      <div className="setup-body">{renderStep()}</div>

      {gate === null && step < 7 && (
        <footer className="setup-footer">
          <button type="button" disabled={step === 0} onClick={back}>
            {t('setup.back')}
          </button>
          <button type="button" onClick={next}>
            {t('setup.next')}
          </button>
        </footer>
      )}
    </main>
  );
}
