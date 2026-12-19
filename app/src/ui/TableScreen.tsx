import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import RulerOverlay from '../components/RulerOverlay';
import Token from '../components/Token';
import ZoneOverlay from '../components/ZoneOverlay';
import { missionA, validateUnitPlacement } from '../engine';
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
  const toggleGrid = useGameStore((s) => s.toggleGrid);
  const toggleMeasure = useGameStore((s) => s.toggleMeasure);
  const setRuler = useGameStore((s) => s.setRuler);
  const moveModel = useGameStore((s) => s.moveModel);
  const log = useGameStore((s) => s.log);
  const backToSetup = useGameStore((s) => s.backToSetup);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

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

    const validation = validateUnitPlacement(useGameStore.getState().state, drag.unitId);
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

  return (
    <main className="table-screen">
      <header className="table-header">
        <div>
          <h1>The Pikeman’s Lament — Mission A: Gå På!</h1>
          <p className="muted">Ход {state.turn} · активный игрок {state.activePlayer === 0 ? 'A' : 'B'}</p>
        </div>
        <div className="table-tools">
          <button type="button" className={ui.gridOn ? 'active' : ''} onClick={toggleGrid}>
            Grid 1"
          </button>
          <button type="button" className={ui.measureOn ? 'active' : ''} onClick={toggleMeasure}>
            Линейка
          </button>
          <button type="button" onClick={backToSetup}>Setup</button>
        </div>
      </header>

      <PhaseStepper />

      <div className="table-layout">
        <div className="table-board card">
          <div className="board-meta">
            <span>4×3' (48×36")</span>
            {rulerDistance !== null && <span>Расстояние: <strong>{rulerDistance.toFixed(2)}"</strong></span>}
            {ui.measureOn && <span className="muted">Режим линейки: кликни две точки</span>}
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
                return (
                  <circle
                    key={piece.id}
                    cx={piece.shape.x}
                    cy={piece.shape.y}
                    r={piece.shape.radius}
                    fill="#7a8a63"
                    fillOpacity={0.28}
                    stroke="#5e6a4a"
                    strokeWidth={0.1}
                  />
                );
              }
              if (piece.shape.kind === 'rect') {
                return (
                  <rect
                    key={piece.id}
                    x={piece.shape.x}
                    y={piece.shape.y}
                    width={piece.shape.width}
                    height={piece.shape.height}
                    fill="#7a8a63"
                    fillOpacity={0.28}
                    stroke="#5e6a4a"
                    strokeWidth={0.1}
                  />
                );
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
                    selectUnit(unit.id);
                    selectModel(model.id);
                    if (ui.measureOn || !svgRef.current) return;
                    const point = svgPoint(svgRef.current, event.clientX, event.clientY);
                    setDrag({ unitId: unit.id, modelId: model.id, pointerId: event.pointerId });
                    setDragStart({ x: model.x, y: model.y });
                    (event.target as Element).setPointerCapture?.(event.pointerId);
                    // prevent click creating ruler point
                    void point;
                  }}
                />
              )),
            )}
          </svg>
        </div>

        <div className="side-panel">
          <UnitInspector />
          <section className="card">
            <h2>Подсказка</h2>
            <ul className="hint-list">
              <li>Тяни модели мышью.</li>
              <li>Сцепление: в 3" от центральной модели (для пушки — сама пушка).</li>
              <li>Зоны: 1" между союзниками, 3" до врагов.</li>
              <li>Линейка: включи режим и кликни две точки.</li>
            </ul>
          </section>
          <section className="card">
            <h2>Лог</h2>
            <ul className="log-list">
              {state.log.slice(-8).map((entry, index) => (
                <li key={`${entry.turn}-${index}`}>{entry.kind}: {entry.result}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
