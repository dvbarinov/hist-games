import { getProfile, validateUnitPlacement } from '../engine';
import { useGameStore } from '../store/gameStore';

export default function UnitInspector() {
  const state = useGameStore((s) => s.state);
  const selectedUnitId = useGameStore((s) => s.ui.selectedUnitId);
  const unit = state.units.find((candidate) => candidate.id === selectedUnitId);

  if (!unit) {
    return (
      <section className="card inspector">
        <h2>Unit inspector</h2>
        <p className="muted">Выбери модель на столе.</p>
      </section>
    );
  }

  const profile = getProfile(unit.type);
  const validation = validateUnitPlacement(state, unit.id);

  return (
    <section className="card inspector">
      <h2>{unit.label ?? profile.name}</h2>
      <p className="muted">
        Игрок {unit.player === 0 ? 'A' : 'B'} · {unit.type}
      </p>
      <dl className="stats">
        <div><dt>Models</dt><dd>{unit.models.length}</dd></div>
        <div><dt>Move</dt><dd>{profile.maxMovement}"</dd></div>
        <div><dt>Attack</dt><dd>{profile.attack ?? '—'}</dd></div>
        <div><dt>Shoot</dt><dd>{profile.shoot ?? '—'} / {profile.range ?? '—'}"</dd></div>
        <div><dt>Morale</dt><dd>{profile.morale}+</dd></div>
        <div><dt>Stamina</dt><dd>{profile.stamina}</dd></div>
      </dl>
      <p>
        Wavering: <strong>{unit.wavering ? 'yes' : 'no'}</strong> · Close Order:{' '}
        <strong>{unit.closeOrder ? 'yes' : 'no'}</strong>
      </p>
      <p>
        Cohesion/spacing:{' '}
        <strong className={validation.ok ? 'ok-text' : 'error-text'}>
          {validation.ok ? 'OK' : validation.errors[0]}
        </strong>
      </p>
    </section>
  );
}
