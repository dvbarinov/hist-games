import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Rng } from '../../engine';
import { useGameStore } from '../../store/gameStore';
import {
  LANG_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  clearSaveSnapshot,
  hasSaveSnapshot,
  isSaveSnapshot,
  loadSavedLang,
  loadSnapshot,
} from '../../store/persistence';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

describe('M5 versioned localStorage persistence', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    useGameStore.getState().reset(1);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('сохраняет и восстанавливает партию вместе с состоянием RNG', () => {
    useGameStore.getState().startGame();
    const unitId = useGameStore.getState().state.units[0].id;
    useGameStore.getState().selectUnit(unitId);
    useGameStore.getState().doRally();

    expect(useGameStore.getState().saveNow()).toBe(true);
    const snapshot = loadSnapshot();
    expect(snapshot).not.toBeNull();
    expect(snapshot?.version).toBe(SAVE_VERSION);
    expect(snapshot?.state.units.length).toBe(useGameStore.getState().state.units.length);

    const expectedRng = new Rng(snapshot!.state.rngSeed);
    expectedRng.setState(snapshot!.rngState);
    const nextRoll = expectedRng.int(6);
    expect(nextRoll).toBeGreaterThanOrEqual(1);

    // Бросаем после сохранения, затем откатываемся и повторяем тот же тест — кубики совпадают.
    useGameStore.getState().doRally();
    const afterSaveDice = useGameStore.getState().state.log.at(-1)?.dice;
    expect(useGameStore.getState().loadSaved()).toBe(true);
    useGameStore.getState().doRally();
    expect(useGameStore.getState().state.log.at(-1)?.dice).toEqual(afterSaveDice);
  });

  it('ставит privacy gate при загрузке сохранения с активным Player B', () => {
    useGameStore.getState().startGame();
    useGameStore.getState().endTurn();
    useGameStore.getState().confirmPrivacyGate();
    useGameStore.getState().saveNow();

    useGameStore.getState().backToSetup();
    expect(useGameStore.getState().loadSaved()).toBe(true);
    expect(useGameStore.getState().screen).toBe('table');
    expect(useGameStore.getState().state.activePlayer).toBe(1);
    expect(useGameStore.getState().privacyGate).toBe(1);
  });

  it('сохраняет выбранный язык отдельно от партии', () => {
    useGameStore.getState().setLang('en');
    expect(localStorage.getItem(LANG_KEY)).toBe('en');
    expect(loadSavedLang()).toBe('en');
  });

  it('отклоняет сохранения другой версии и повреждённый JSON', () => {
    expect(useGameStore.getState().startGame()).toBe(true);
    useGameStore.getState().saveNow();

    const raw = localStorage.getItem(SAVE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(isSaveSnapshot(parsed)).toBe(true);

    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...parsed, version: 999 }));
    expect(isSaveSnapshot(loadSnapshot())).toBe(false);
    expect(hasSaveSnapshot()).toBe(false);
    expect(useGameStore.getState().loadSaved()).toBe(false);

    localStorage.setItem(SAVE_KEY, '{broken');
    expect(useGameStore.getState().loadSaved()).toBe(false);

    useGameStore.getState().clearSaved();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(useGameStore.getState().hasSave).toBe(false);
  });
});
