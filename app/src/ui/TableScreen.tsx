import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import RulerOverlay from '../components/RulerOverlay';
import Token from '../components/Token';
import ZoneOverlay from '../components/ZoneOverlay';
import { canIssueChallenge, missionA, validateUnitPlacement } from '../engine';
import { useGameStore } from '../store/gameStore';
import PhaseStepper from './PhaseStepper';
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
  const campaign = useGameStore((s) => s.campaign);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [longRange, setLongRange] = useState(false);
  const [targetInCover, setTargetInCover] = useState(false);
  const [attackTerrain, setAttackTerrain] = useState<'open' | 'rough' | 'cover' | 'roughCover'>('open');

  const { width, height } = missionA.table;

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

  return (
    <main className="table-screen">
      <header className="table-header">
        <div>
          <h1>The Pikeman's Lament - Mission A: Ga Pa!</h1>
          <p className="muted">Turn {state.turn} · active player {state.activePlayer === 0 ? 'A' : 'B'} · Battle {campaign.battle} · Honour A:{campaign.totalHonour[0]} B:{campaign.totalHonour[1]}</p>
        </div>
        <div className="table-tools">
          <button type="button" className={ui.gridOn ? 'active' : ''} onClick={toggleGrid}>Grid 1"</button>
          <button type="button" className={ui.measureOn ? 'active' : ''} onClick={toggleMeasure}>Ruler</button>
          <button type="button" onClick={endTurn}>End turn</button>
          <button type="button" onClick={checkEnd}>Check end</button>
          <button type="button" onClick={endBattle}>End battle</button>
          <button type="button" onClick={backToSetup}>Setup</button>
        </div>
      </header>

      <PhaseStepper />

      <div className="table-layout">
        <div className="table-board card">
          <div className="board-meta">
            <span>4x3' (48x36")</span>
            {rulerDistance !== null && <span>Distance: <strong>{rulerDistance.toFixed(2)}"</strong></span>}
            {ui.measureOn && <span className="muted">Ruler mode: click two points</span>}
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

          <section className="card">
            <h2>Challenge</h2>
            <p className="muted small">Issue once per game at the start of your activation phase if officer units are within 12" and your unit is not Wavering. The challenging officer's unit takes no Wild Charge or ordered activation this phase.</p>
            {pendingChallenge ? (
              <>
                <p><strong>Officer {pendingChallenge.challenger === 0 ? 'A' : 'B'} challenges Officer {pendingChallenge.challenger === 0 ? 'B' : 'A'}.</strong> Accept duel or refuse (−1 Honour + Morale tests unless Sly)?</p>
                <div className="button-row wrap">
                  <button type="button" onClick={acceptChallengeAction}>Accept duel</button>
                  <button type="button" onClick={refuseChallengeAction}>Refuse challenge</button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={issueChallenge}
                disabled={!canIssueChallenge(state, state.activePlayer).ok}
                title={canIssueChallenge(state, state.activePlayer).reason}
              >
                Issue Challenge
              </button>
            )}
          </section>

          <section className="card">
            <h2>Combat</h2>
            <p className="muted">Active: {selectedUnit ? (selectedUnit.label ?? selectedUnit.type) : 'none'}</p>
            <div className="field">
              <label>Target</label>
              <select value={ui.selectedTargetId ?? ''} onChange={(e) => selectTarget(e.target.value || null)}>
                <option value="">(none)</option>
                {enemyUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.label ?? u.type} ({u.models.length})</option>
                ))}
              </select>
            </div>

            <div className="button-row wrap">
              <button type="button" onClick={() => attemptActivation('move')}>Test Move</button>
              <button type="button" onClick={() => attemptActivation('shoot')}>Test Shoot</button>
              <button type="button" onClick={() => attemptActivation('attack')}>Test Attack</button>
            </div>

            <div className="options-row">
              <label><input type="checkbox" checked={longRange} onChange={(e) => setLongRange(e.target.checked)} /> Long range (-1)</label>
              <label><input type="checkbox" checked={targetInCover} onChange={(e) => setTargetInCover(e.target.checked)} /> Target in cover</label>
            </div>

            <div className="field">
              <label>Attack terrain</label>
              <select value={attackTerrain} onChange={(e) => setAttackTerrain(e.target.value as any)}>
                <option value="open">Open</option>
                <option value="rough">Rough (A/D 5+, Stamina 2)</option>
                <option value="cover">Cover (+1 stamina)</option>
                <option value="roughCover">Rough+Cover</option>
              </select>
            </div>

            {bonusAttackUnitId && !pendingAttack && (
              <p className="muted small">
                <strong>Double 1 → 4: Attack!</strong> Bonus order pending for <strong>{bonusAttackUnitId}</strong> — select an enemy target, then declare the bonus Attack. The phase ends after it.
              </p>
            )}

            {pendingAttack && (
              <p className="muted small">
                {pendingAttack.bonus && <strong>Bonus Attack. </strong>}
                Reaction window: <strong>{pendingAttack.defenderId}</strong> may Evade or Counter-charge before the declared Attack is resolved.
                {pendingAttack.evadeDeclared && ' Evade declared.'}
                {pendingAttack.counterDeclared && ' Counter-charge declared.'}
              </p>
            )}

            <div className="button-row wrap">
              <button type="button" onClick={() => doShoot({ longRange, targetInCover })}>Resolve Shoot</button>
              <button type="button" onClick={() => doAttack({ terrain: attackTerrain })} disabled={!!pendingAttack}>{bonusAttackUnitId ? 'Declare bonus Attack' : 'Declare Attack'}</button>
              {pendingAttack && <button type="button" onClick={resolvePendingAttack}>Resolve declared Attack</button>}
              {pendingAttack && <button type="button" onClick={cancelAttack}>Cancel Attack</button>}
              <button type="button" onClick={doRally}>Rally</button>
              <button type="button" onClick={endActivation}>End activation</button>
            </div>

            <div className="button-row wrap">
              <button type="button" onClick={doWildCharge} disabled={!!pendingAttack}>Wild Charge</button>
              <button type="button" onClick={doCounterCharge}>Counter-charge{pendingAttack ? ` (defender ${pendingAttack.defenderId})` : ''}</button>
              <button type="button" onClick={doEvade}>Evade{pendingAttack ? ` (defender ${pendingAttack.defenderId})` : ''}</button>
              <button type="button" onClick={doLuckyBlow}>Lucky Blow (-1)</button>
            </div>
            <div className="button-row wrap">
              <button type="button" onClick={autoRetreat}>Retreat 3"</button>
              <button type="button" onClick={autoFollowUp}>Follow-up 3"</button>
              <button type="button" onClick={autoEvadeMove}>Evade move</button>
            </div>
            <p className="muted small">Tip: Shift+click a model to set target. Declare Attack opens a reaction window; the defender may Evade or Counter-charge, then Resolve declared Attack finishes the combat. Wild Charge forces the nearest enemy, moves into contact and resolves Attack automatically; a failed test allows only Move. Double 1 → 4 grants one bonus Attack order to the same unit. One Attack per activation.</p>
          </section>

          <section className="card">
            <h2>Log</h2>
            <ul className="log-list">
              {state.log.slice(-10).map((entry, index) => (
                <li key={`${entry.turn}-${index}-${entry.kind}`}>T{entry.turn} [{entry.kind}] {entry.result}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
