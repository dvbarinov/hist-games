import type { Phase } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';
import { useGameStore } from '../store/gameStore';

const phases: Phase[] = ['challenge', 'rally', 'wildCharge', 'ordered', 'end'];

export default function PhaseStepper() {
  const phase = useGameStore((s) => s.state.phase);
  const lang = useGameStore((s) => s.lang);
  const setPhase = useGameStore((s) => s.setPhase);

  return (
    <div className="phase-stepper" role="group" aria-label={translate(lang, 'phase.ordered')}>
      {phases.map((item) => (
        <button
          key={item}
          type="button"
          className={item === phase ? 'phase active' : 'phase'}
          onClick={() => setPhase(item)}
          title={translate(lang, `phase.${item}` as MessageKey)}
        >
          {translate(lang, `phase.${item}` as MessageKey)}
        </button>
      ))}
    </div>
  );
}
