import type { Phase } from '../engine';
import { useGameStore } from '../store/gameStore';

const phases: Phase[] = ['challenge', 'rally', 'wildCharge', 'ordered', 'end'];
const labels: Record<Phase, string> = {
  challenge: 'Challenge',
  rally: 'Rally',
  wildCharge: 'Wild Charge',
  ordered: 'Ordered',
  reaction: 'Reaction',
  resolve: 'Resolve',
  end: 'End',
};

export default function PhaseStepper() {
  const phase = useGameStore((s) => s.state.phase);
  const setPhase = useGameStore((s) => s.setPhase);

  return (
    <div className="phase-stepper">
      {phases.map((item) => (
        <button
          key={item}
          type="button"
          className={item === phase ? 'phase active' : 'phase'}
          onClick={() => setPhase(item)}
        >
          {labels[item]}
        </button>
      ))}
    </div>
  );
}
