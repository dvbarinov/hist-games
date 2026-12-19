import { useGameStore } from './store/gameStore';
import SetupScreen from './ui/SetupScreen';
import TableScreen from './ui/TableScreen';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  return screen === 'table' ? <TableScreen /> : <SetupScreen />;
}
