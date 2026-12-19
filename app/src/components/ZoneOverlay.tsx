import { missionA } from '../engine';

export default function ZoneOverlay() {
  const { width, height } = missionA.table;
  const depth = missionA.zones.north.depth;
  return (
    <g className="zones">
      <rect x={0} y={0} width={width} height={depth} fill="#7aa0c8" fillOpacity={0.12} />
      <rect x={0} y={height - depth} width={width} height={depth} fill="#c88a7a" fillOpacity={0.12} />
      <rect
        x={missionA.zones.central.x}
        y={missionA.zones.central.y}
        width={missionA.zones.central.width}
        height={missionA.zones.central.height}
        fill="none"
        stroke="#999"
        strokeDasharray="0.4 0.4"
        strokeWidth={0.08}
      />
      <text x={2} y={2.2} fontSize={1.4} fill="#567">
        NORTH / Attacker
      </text>
      <text x={2} y={height - 1} fontSize={1.4} fill="#765">
        SOUTH / Defender
      </text>
    </g>
  );
}
