import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import RulerOverlay from '../components/RulerOverlay';
import Token from '../components/Token';
import ZoneOverlay from '../components/ZoneOverlay';
import { canIssueChallenge, missionA, validateUnitPlacement } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { translateText } from '../i18n/text';
import { useGameStore } from '../store/gameStore';
import HintsPanel from './HintsPanel';
import PhaseStepper from './PhaseStepper';
import PrivacyGate from './PrivacyGate';
import UnitInspector from './UnitInspector';

type DragState = { unitId: string; modelId: string; pointerId: number } | null;

function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

export default function TableScreen() {
  const state = useGameStore((s) => s.state);
  const ui = useGameStore((s) => s.ui);
  const lang = useGameStore((s) => s.lang);
  const campaign = useGameStore((s) => s.campaign);
  const privacyGate = useGameStore((s) => s.privacyGate);
  const savedAt = useGameStore((s) => s.savedAt);
  const saveError = useGameStore((s) => s.saveError);
  const setLang = useGameStore((s) => s.setLang);
  const confirmPrivacyGate = useGameStore((s) => s.confirmPrivacyGate);
  const requestPrivacyGate = useGameStore((s) => s.requestPrivacyGate);
  const saveNow = useGameStore((s) => s.saveNow);
  const selectUnit = useGameStore((s) => s.selectUnit);
  const selectModel = useGameStore((s) => s.selectModel);
  const selectTarget = useGameStore((s) => s.selectTarget);
  const toggleGrid = useGameStore((s) => s.toggleGrid);
  const toggleMeasure = useGameStore((s) => s.toggleMeasure);
  const setRuler = useGameStore((s) => s.setRuler);
  const moveModel = useGameStore((s) => s.moveModel);
  const log = useGameStore((s) => s.log);
  const backToSetup = useGameStore((s) => s.backToSetup);
  const attemptActivation = useGameStore((s) => s.attemptActivation);
  const doShoot = useGameStore((s) => s.doShoot);
  const doAttack = useGameStore((s) => s.doAttack);
  const pendingAttack = useGameStore((s) => s.pendingAttack);
  const bonusAttackUnitId = useGameStore((s) => s.bonusAttackUnitId);
  const resolvePendingAttack = useGameStore((s) => s.resolvePendingAttack);
  const cancelAttack = useGameStore((s) => s.cancelAttack);
  const pendingChallenge = useGameStore((s) => s.pendingChallenge);
  const issueChallenge = useGameStore((s) => s.issueChallenge);
  const acceptChallengeAction = useGameStore((s) => s.acceptChallengeAction);
  const refuseChallengeAction = useGameStore((s) => s.refuseChallengeAction);
  const doRally = useGameStore((s) => s.doRally);
  const doWildCharge = useGameStore((s) => s.doWildCharge);
  const doCounterCharge = useGameStore((s) => s.doCounterCharge);
  const doEvade = useGameStore((s) => s.doEvade);
  const doLuckyBlow = useGameStore((s) => s.doLuckyBlow);
  const autoRetreat = useGameStore((s) => s.autoRetreat);
  const autoFollowUp = useGameStore((s) => s.autoFollowUp);
  const autoEvadeMove = useGameStore((s) => s.autoEvadeMove);
  const endActivation = useGameStore((s) => s.endActivation);
  const endTurn = useGameStore((s) => s.endTurn);
  const checkEnd = useGameStore((s) => s.checkEnd);
  const endBattle = useGameStore((s) => s.endBattle);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [longRange, setLongRange] = useState(false);
  const [targetInCover, setTargetInCover] = useState(false);
  const [attackTerrain, setAttackTerrain] = useState<'open' | 'rough' | 'cover' | 'roughCover'>('open');

  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);
  const { width, height } = missionA.table;

  if (privacyGate !== null) {
    return (
      <main className="table-screen">
        <PrivacyGate
          lang={lang}
          player={privacyGate}
          variant="table"
          turn={state.turn}
          phase={state.phase}
          onLang={setLang}
          onConfirm={confirmPrivacyGate}
        />
      </main>
    );
  }

  const unitName = (id: string) => state.units.find((u) => u.id === id)?.label
    ?? state.units.find((u) => u.id === id)?.type
    ?? id;

  const onSvgPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag || !svgRef.current) return;
    if (event.pointerId !== drag.pointerId) return;
    const point = svgPoint(svgRef.current, event.clientX, event.clientY);
    moveModel(drag.unitId, drag.modelId, point.x, point.y);
  };

  const finishDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag || event.pointerId !== drag.pointerId || !svgRef.current) return;
    const point = svgPoint(svgRef.current, event.clientX, event.clientY);
    moveModel(drag.unitId, drag.modelId, point.x, point.y);

    const contactUnitId =
      ui.selectedUnitId === drag.unitId ? ui.selectedTargetId ?? undefined : undefined;
    const validation = validateUnitPlacement(
      useGameStore.getState().state,
      drag.unitId,
      { contactUnitId },
    );
    if (!validation.ok && dragStart) {
      moveModel(drag.unitId, drag.modelId, dragStart.x, dragStart.y);
      log({ kind: 'move', unitId: drag.unitId, result: `Move blocked: ${validation.errors[0]}` });
    } else if (dragStart) {
      const dist = Math.hypot(point.x - dragStart.x, point.y - dragStart.y);
      if (dist > 0.05) {
        log({ kind: 'move', unitId: drag.unitId, result: `Moved model ${drag.modelId} ${dist.toFixed(2)}"` });
      }
    }
    setDrag(null);
    setDragStart(null);
  };

  const onSvgClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!ui.measureOn || !svgRef.current) return;
    const point = svgPoint(svgRef.current, event.clientX, event.clientY);
    if (!ui.rulerStart || ui.rulerEnd) {
      setRuler(point, null);
    } else {
      setRuler(ui.rulerStart, point);
    }
  };

  const rulerDistance =
    ui.rulerStart && ui.rulerEnd
      ? Math.hypot(ui.rulerEnd.x - ui.rulerStart.x, ui.rulerEnd.y - ui.rulerStart.y)
      : null;

  const enemyUnits = state.units.filter((u) => u.player !== state.activePlayer && u.models.length > 0);
  const selectedUnit = state.units.find((u) => u.id === ui.selectedUnitId) ?? null;
  const challengeCheck = canIssueChallenge(state, state.activePlayer);

  return (
    <main className="table-screen">
      <header className="table-header">
        <div>
          <h1>{t('table.headerTitle')}</h1>
          <p className="muted">
            {t('table.headerLine', {
              turn: state.turn,
              player: t(state.activePlayer === 0 ? 'setup.player0' : 'setup.player1'),
              battle: campaign.battle,
              honourA: campaign.totalHonour[0],
              honourB: campaign.totalHonour[1],
            })}
          </p>
          {(savedAt || saveError) && (
            <p className={`muted small ${saveError ? 'error-text' : ''}`}>
              {saveError
                ? t('common.saveError')
                : savedAt
                  ? t('setup.savedAt', {
                      time: new Date(savedAt).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
                    })
                  : ''}
            </p>
          )}
        </div>
        <div className="table-tools">
          <label className="field lang-field table-lang">
            {t('lang.label')}
            <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
              <option value="ru">RU</option>
              <option value="en">EN</option>
            </select>
          </label>
          <button
            type="button"
            className={ui.gridOn ? 'active' : ''}
            onClick={toggleGrid}
            title={t('hints.rulerHint')}
          >
            {t('table.grid')}
          </button>
          <button
            type="button"
            className={ui.measureOn ? 'active' : ''}
            onClick={toggleMeasure}
            title={t('table.rulerMode')}
          >
            {t('table.ruler')}
          </button>
          <button type="button" onClick={saveNow} title={t('setup.saveHint')}>
            {t('common.save')}
          </button>
          <button type="button" onClick={requestPrivacyGate} title={t('hints.gateHint')}>
            {t('common.passDevice')}
          </button>
          <button type="button" onClick={endTurn} title={t('hints.phaseOrder')}>
            {t('table.endTurn')}
          </button>
          <button type="button" onClick={checkEnd} title={t('hints.missionEnd')}>
            {t('table.checkEnd')}
          </button>
          <button type="button" onClick={endBattle} title={t('hints.missionEnd')}>
            {t('table.endBattle')}
          </button>
          <button type="button" onClick={backToSetup} title={t('table.back')}>
            {t('table.setup')}
          </button>
        </div>
      </header>

      <PhaseStepper />

      <div className="table-layout">
        <div className="table-board card">
          <div className="board-meta">
            <span>{t('table.boardSize')}</span>
            {rulerDistance !== null && (
              <span>{t('table.distance', { distance: rulerDistance.toFixed(2) })}</span>
            )}
            {ui.measureOn && <span className="muted">{t('table.rulerMode')}</span>}
          </div>
          <svg
            ref={svgRef}
            className="battle-svg"
            viewBox={`0 0 ${width} ${height}`}
            onPointerMove={onSvgPointerMove}
            onPointerUp={finishDrag}
            onPointerLeave={(e) => drag && finishDrag(e)}
            onClick={onSvgClick}
          >
            <rect x={0} y={0} width={width} height={height} fill="#efe7d4" />
            <ZoneOverlay />
            {ui.gridOn && (
              <g className="grid">
                {Array.from({ length: width + 1 }, (_, i) => (
                  <line key={`v${i}`} x1={i} y1={0} x2={i} y2={height} stroke="#000" strokeOpacity={0.08} strokeWidth={0.04} />
                ))}
                {Array.from({ length: height + 1 }, (_, i) => (
                  <line key={`h${i}`} x1={0} y1={i} x2={width} y2={i} stroke="#000" strokeOpacity={0.08} strokeWidth={0.04} />
                ))}
              </g>
            )}

            {state.terrain.map((piece) => {
              if (piece.shape.kind === 'circle') {
                return <circle key={piece.id} cx={piece.shape.x} cy={piece.shape.y} r={piece.shape.radius} fill="#7a8a63" fillOpacity={0.28} stroke="#5e6a4a" strokeWidth={0.1} />;
              }
              if (piece.shape.kind === 'rect') {
                return <rect key={piece.id} x={piece.shape.x} y={piece.shape.y} width={piece.shape.width} height={piece.shape.height} fill="#7a8a63" fillOpacity={0.28} stroke="#5e6a4a" strokeWidth={0.1} />;
              }
              const points = piece.shape.points.map((p) => `${p.x},${p.y}`).join(' ');
              return <polygon key={piece.id} points={points} fill="#7a8a63" fillOpacity={0.28} stroke="#5e6a4a" strokeWidth={0.1} />;
            })}

            <RulerOverlay start={ui.rulerStart} end={ui.rulerEnd} />

            {state.units.map((unit) =>
              unit.models.map((model) => (
                <Token
                  key={model.id}
                  unit={unit}
                  model={model}
                  selected={ui.selectedUnitId === unit.id && ui.selectedModelId === model.id}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    if (event.shiftKey && ui.selectedUnitId && ui.selectedUnitId !== unit.id) {
                      selectTarget(unit.id);
                      return;
                    }
                    selectUnit(unit.id);
                    selectModel(model.id);
                    if (ui.measureOn || !svgRef.current) return;
                    const point = svgPoint(svgRef.current, event.clientX, event.clientY);
                    setDrag({ unitId: unit.id, modelId: model.id, pointerId: event.pointerId });
                    setDragStart({ x: model.x, y: model.y });
                    (event.target as Element).setPointerCapture?.(event.pointerId);
                    void point;
                  }}
                />
              )),
            )}

            {ui.selectedTargetId && (() => {
              const target = state.units.find((u) => u.id === ui.selectedTargetId);
              if (!target || target.models.length === 0) return null;
              const m = target.models[0];
              return <circle cx={m.x} cy={m.y} r={m.baseRadius + 0.6} fill="none" stroke="#d64545" strokeWidth={0.14} strokeDasharray="0.4 0.2" />;
            })()}
          </svg>
        </div>

        <div className="side-panel">
          <UnitInspector />

          <HintsPanel
            lang={lang}
            ctx={{
              state,
              selectedUnitId: ui.selectedUnitId,
              selectedTargetId: ui.selectedTargetId,
              pendingAttack,
              pendingChallenge,
              bonusAttackUnitId,
            }}
          />

          <section className="card">
            <h2>{t('table.challenge')}</h2>
            <p className="muted small">{t('table.challengeRule')}</p>
            {pendingChallenge ? (
              <>
                <p>
                  <strong>
                    {t('table.challengePrompt', {
                      challenger: pendingChallenge.challenger === 0 ? 'A' : 'B',
                      defender: pendingChallenge.challenger === 0 ? 'B' : 'A',
                    })}
                  </strong>
                </p>
                <div className="button-row wrap">
                  <button type="button" onClick={acceptChallengeAction}>{t('table.acceptDuel')}</button>
                  <button type="button" onClick={refuseChallengeAction}>{t('table.refuseChallenge')}</button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={issueChallenge}
                disabled={!challengeCheck.ok}
                title={translateText(challengeCheck.reason, lang)}
              >
                {t('table.issueChallenge')}
              </button>
            )}
          </section>

          <section className="card">
            <h2>{t('table.combat')}</h2>
            <p className="muted">
              {t('table.activeUnit', { unit: selectedUnit ? (selectedUnit.label ?? selectedUnit.type) : t('common.none') })}
            </p>
            <div className="field">
              <label>{t('table.target')}</label>
              <select value={ui.selectedTargetId ?? ''} onChange={(e) => selectTarget(e.target.value || null)}>
                <option value="">{t('table.noTarget')}</option>
                {enemyUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.label ?? u.type} ({u.models.length})</option>
                ))}
              </select>
            </div>

            <div className="button-row wrap">
              <button type="button" onClick={() => attemptActivation('move')} title={t('rules.activationBody')}>{t('table.testMove')}</button>
              <button type="button" onClick={() => attemptActivation('shoot')} title={t('rules.shootBody')}>{t('table.testShoot')}</button>
              <button type="button" onClick={() => attemptActivation('attack')} title={t('rules.attackBody')}>{t('table.testAttack')}</button>
            </div>

            <div className="options-row">
              <label>
                <input type="checkbox" checked={longRange} onChange={(e) => setLongRange(e.target.checked)} />
                {t('table.longRange')}
              </label>
              <label>
                <input type="checkbox" checked={targetInCover} onChange={(e) => setTargetInCover(e.target.checked)} />
                {t('table.targetInCover')}
              </label>
            </div>

            <div className="field">
              <label>{t('table.attackTerrain')}</label>
              <select value={attackTerrain} onChange={(e) => setAttackTerrain(e.target.value as 'open' | 'rough' | 'cover' | 'roughCover')}>
                <option value="open">{t('table.terrain.open')}</option>
                <option value="rough">{t('table.terrain.rough')}</option>
                <option value="cover">{t('table.terrain.cover')}</option>
                <option value="roughCover">{t('table.terrain.roughCover')}</option>
              </select>
            </div>

            {bonusAttackUnitId && !pendingAttack && (
              <p className="muted small">
                {t('table.bonusAttack', { unit: unitName(bonusAttackUnitId) })}
              </p>
            )}

            {pendingAttack && (
              <p className="muted small">
                {pendingAttack.bonus && <strong>{t('table.bonusTag')}</strong>}
                {t('table.reactionWindow', { defender: unitName(pendingAttack.defenderId) })}
                {pendingAttack.evadeDeclared && t('table.evadeDeclared')}
                {pendingAttack.counterDeclared && t('table.counterDeclared')}
              </p>
            )}

            <div className="button-row wrap">
              <button type="button" onClick={() => doShoot({ longRange, targetInCover })} title={t('rules.shootBody')}>
                {t('table.resolveShoot')}
              </button>
              <button
                type="button"
                onClick={() => doAttack({ terrain: attackTerrain })}
                disabled={!!pendingAttack}
                title={t('rules.attackBody')}
              >
                {bonusAttackUnitId ? t('table.declareBonusAttack') : t('table.declareAttack')}
              </button>
              {pendingAttack && (
                <button type="button" onClick={resolvePendingAttack} title={t('hints.pendingAttack')}>
                  {t('table.resolveAttack')}
                </button>
              )}
              {pendingAttack && (
                <button type="button" onClick={cancelAttack}>
                  {t('table.cancelAttack')}
                </button>
              )}
              <button type="button" onClick={doRally} title={t('rules.moraleBody')}>{t('table.rally')}</button>
              <button type="button" onClick={endActivation}>{t('table.endActivation')}</button>
            </div>

            <div className="button-row wrap">
              <button type="button" onClick={doWildCharge} disabled={!!pendingAttack} title={t('rules.wildChargeBody')}>
                {t('table.wildCharge')}
              </button>
              <button type="button" onClick={doCounterCharge} title={t('rules.reactionsBody')}>
                {t('table.counterCharge', {
                  defender: pendingAttack
                    ? t('table.defenderSuffix', { defender: unitName(pendingAttack.defenderId) })
                    : '',
                })}
              </button>
              <button type="button" onClick={doEvade} title={t('rules.reactionsBody')}>
                {t('table.evade', {
                  defender: pendingAttack
                    ? t('table.defenderSuffix', { defender: unitName(pendingAttack.defenderId) })
                    : '',
                })}
              </button>
              <button type="button" onClick={doLuckyBlow} title={t('rules.moraleBody')}>
                {t('table.luckyBlow')}
              </button>
            </div>
            <div className="button-row wrap">
              <button type="button" onClick={autoRetreat}>{t('table.retreat')}</button>
              <button type="button" onClick={autoFollowUp}>{t('table.followUp')}</button>
              <button type="button" onClick={autoEvadeMove}>{t('table.evadeMove')}</button>
            </div>
            <p className="muted small">{t('table.combatTip')}</p>
          </section>

          <section className="card">
            <h2>{t('table.log')}</h2>
            {state.log.length === 0 ? (
              <p className="muted">{t('table.logEmpty')}</p>
            ) : (
              <ul className="log-list">
                {state.log.slice(-10).map((entry, index) => (
                  <li key={`${entry.turn}-${index}-${entry.kind}`}>
                    {t('table.logEntry', {
                      turn: entry.turn,
                      kind: t(`table.logKind.${entry.kind}` as MessageKey),
                      result: translateText(entry.result, lang),
                    })}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
