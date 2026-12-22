import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/gameStore';

describe('M5 in-game privacy gate', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('не показывает экран передачи в начале хода Player A', () => {
    expect(useGameStore.getState().startGame()).toBe(true);
    expect(useGameStore.getState().state.activePlayer).toBe(0);
    expect(useGameStore.getState().privacyGate).toBeNull();
  });

  it('закрывает экран перед фазой Player B и открывает после подтверждения', () => {
    useGameStore.getState().startGame();
    useGameStore.getState().endTurn();

    expect(useGameStore.getState().state.activePlayer).toBe(1);
    expect(useGameStore.getState().state.phase).toBe('challenge');
    expect(useGameStore.getState().privacyGate).toBe(1);

    useGameStore.getState().confirmPrivacyGate();
    expect(useGameStore.getState().privacyGate).toBeNull();
  });

  it('показывает экран при старте, если атакующий — Player B', () => {
    useGameStore.getState().setAttacker(1);
    expect(useGameStore.getState().startGame()).toBe(true);
    expect(useGameStore.getState().state.activePlayer).toBe(1);
    expect(useGameStore.getState().privacyGate).toBe(1);
  });

  it('позволяет вручную передать устройство и снимает шторку при возврате в настройку', () => {
    useGameStore.getState().startGame();
    useGameStore.getState().requestPrivacyGate();
    expect(useGameStore.getState().privacyGate).toBe(0);

    useGameStore.getState().backToSetup();
    expect(useGameStore.getState().privacyGate).toBeNull();
  });

  it('снимает pendingAttack и pendingChallenge при передаче хода', () => {
    useGameStore.getState().startGame();
    useGameStore.setState({
      pendingAttack: {
        attackerId: 'p0-u1',
        defenderId: 'p1-u1',
        terrain: 'open',
        evadeDeclared: false,
        counterDeclared: false,
      },
      pendingChallenge: { challenger: 0 },
    });
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().pendingAttack).toBeNull();
    expect(useGameStore.getState().pendingChallenge).toBeNull();
    expect(useGameStore.getState().privacyGate).toBe(1);
  });
});
