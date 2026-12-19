type Props = {
  start: { x: number; y: number } | null;
  end: { x: number; y: number } | null;
};

export default function RulerOverlay({ start, end }: Props) {
  if (!start) return null;
  const finish = end ?? start;
  const dx = finish.x - start.x;
  const dy = finish.y - start.y;
  const dist = Math.hypot(dx, dy);
  const midX = (start.x + finish.x) / 2;
  const midY = (start.y + finish.y) / 2;

  return (
    <g className="ruler">
      <circle cx={start.x} cy={start.y} r={3} fill="none" stroke="#2e6b3c" strokeWidth={0.08} strokeDasharray="0.3 0.2" />
      <circle cx={start.x} cy={start.y} r={1} fill="none" stroke="#2e6b3c" strokeWidth={0.08} strokeDasharray="0.2 0.2" />
      <line x1={start.x} y1={start.y} x2={finish.x} y2={finish.y} stroke="#2e6b3c" strokeWidth={0.12} />
      <circle cx={start.x} cy={start.y} r={0.35} fill="#2e6b3c" />
      <circle cx={finish.x} cy={finish.y} r={0.35} fill="#2e6b3c" />
      <text x={midX + 0.5} y={midY - 0.5} fontSize={1.2} fill="#1f4a29">
        {dist.toFixed(2)}"
      </text>
    </g>
  );
}
