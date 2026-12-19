import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../store/gameStore';

describe('M1 setup flow', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('стартует игру с двумя готовыми компаниями по 24 очка', () => {
    const store = useGameStore.getState();
    expect(store.startGame()).toBe(true);

    const started = useGameStore.getState();
    expect(started.screen).toBe('table');
    expect(started.setupError).toBeNull();
    expect(started.state.activePlayer).toBe(0);
    expect(started.state.log).toHaveLength(1);
    expect(started.state.units.length).toBeGreaterThanOrEqual(6);
    expect(started.state.officers[0].alive).toBe(true);
    expect(started.state.officers[1].alive).toBe(true);
  });

  it('не даёт начать игру с невалидной компанией', () => {
    useGameStore.getState().removeUnit(0, 0);
    expect(useGameStore.getState().startGame()).toBe(false);

    const failed = useGameStore.getState();
    expect(failed.screen).toBe('setup');
    expect(failed.setupError).toContain('24 очка');
  });

  it('авто-расстановка сохраняет позиции моделей для старта', () => {
    useGameStore.getState().autoDeploy(0);
    expect(useGameStore.getState().startGame()).toBe(true);

    const firstUnit = useGameStore.getState().state.units[0];
    expect(firstUnit.models[0].x).toBeGreaterThan(0);
    expect(firstUnit.models[0].y).toBeGreaterThan(0);
  });
});
