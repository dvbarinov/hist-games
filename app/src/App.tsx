import { useGameStore } from './store/gameStore';

export default function App() {
  const seed = useGameStore((s) => s.state.rngSeed);
  const units = useGameStore((s) => s.state.units.length);

  return (
    <main className="m0">
      <h1>The Pikeman’s Lament — цифровой стол</h1>
      <p>М0: каркас, типы, данные и движок кубиков готовы.</p>
      <ul>
        <li>Seed RNG: <code>{seed}</code></li>
        <li>Юнитов в партии: <code>{units}</code></li>
      </ul>
      <p>Следующий шаг — M1: Army builder и настройка миссии A.</p>
    </main>
  );
}
