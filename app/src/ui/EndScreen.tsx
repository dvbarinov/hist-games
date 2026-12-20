import { useGameStore } from '../store/gameStore';

export default function EndScreen() {
  const campaign = useGameStore((s) => s.campaign);
  const state = useGameStore((s) => s.state);
  const nextBattle = useGameStore((s) => s.nextBattle);
  const backToSetup = useGameStore((s) => s.backToSetup);
  const last = campaign.history[campaign.history.length - 1];

  return (
    <main className="setup-screen">
      <header className="setup-header">
        <div>
          <p className="eyebrow">The Pikeman's Lament</p>
          <h1>Battle result</h1>
          <p className="muted">Mission A: Ga Pa! · Battle {campaign.battle}</p>
        </div>
      </header>

      <section className="card">
        {last ? (
          <>
            <h2>{last.reason}</h2>
            <p>Routed points score: A {last.scoreA} — B {last.scoreB}</p>
            <p>Honour this battle: A +{last.honourA}, B +{last.honourB}</p>
          </>
        ) : (
          <p>No battle result.</p>
        )}
        <p><strong>Campaign honour total:</strong> A {campaign.totalHonour[0]} — B {campaign.totalHonour[1]}</p>
        <p className="muted">Officer A: {state.officers[0].alive ? (state.officers[0].wavering ? 'wounded' : 'alive') : 'dead'} · Officer B: {state.officers[1].alive ? (state.officers[1].wavering ? 'wounded' : 'alive') : 'dead'}</p>
      </section>

      <section className="card">
        <h2>Campaign history</h2>
        <ul className="log-list">
          {campaign.history.map((r, i) => (
            <li key={i}>Battle {i + 1}: {r.reason} (A {r.scoreA}/B {r.scoreB}, honour +{r.honourA}/+{r.honourB})</li>
          ))}
        </ul>
      </section>

      <div className="setup-footer">
        <button type="button" className="primary" onClick={nextBattle}>Next battle (keep campaign)</button>
        <button type="button" onClick={backToSetup}>Back to setup</button>
      </div>
    </main>
  );
}
