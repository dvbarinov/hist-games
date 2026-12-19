import type { PointerEvent } from 'react';
import type { Model, Unit } from '../engine';

type Props = {
  unit: Unit;
  model: Model;
  selected: boolean;
  onPointerDown: (e: PointerEvent<SVGGElement>) => void;
};

const playerColor: Record<number, string> = {
  0: '#4f7fb0',
  1: '#b06a5a',
};

export default function Token({ unit, model, selected, onPointerDown }: Props) {
  const fill = playerColor[unit.player] ?? '#777';
  return (
    <g
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      data-unit-id={unit.id}
      data-model-id={model.id}
    >
      <circle
        cx={model.x}
        cy={model.y}
        r={model.baseRadius}
        fill={fill}
        fillOpacity={selected ? 0.9 : 0.7}
        stroke={selected ? '#f4d35e' : '#2b2b2b'}
        strokeWidth={selected ? 0.18 : 0.08}
      />
      {model.kind === 'gun' && (
        <circle cx={model.x} cy={model.y} r={model.baseRadius * 0.45} fill="#333" fillOpacity={0.5} />
      )}
      {selected && (
        <circle cx={model.x} cy={model.y} r={model.baseRadius + 0.3} fill="none" stroke="#f4d35e" strokeWidth={0.08} />
      )}
    </g>
  );
}
