import { useGameStore } from './store/gameStore';
import EndScreen from './ui/EndScreen';
import SetupScreen from './ui/SetupScreen';
import TableScreen from './ui/TableScreen';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  if (screen === 'table') return <TableScreen />;
  if (screen === 'end') return <EndScreen />;
  return <SetupScreen />;
}
