import { describe, expect, it } from 'vitest';
import {
  appendLog,
  createInitialGameState,
  createSnapshot,
  deserializeLog,
  makeLogEntry,
  serializeLog,
} from '../../engine';

describe('лог партии', () => {
  it('создаёт запись со значениями по умолчанию', () => {
    const entry = makeLogEntry({
      turn: 3,
      phase: 'ordered',
      kind: 'activation',
      result: 'Pike Move 6+ успех',
    });
    expect(entry).toEqual({
      turn: 3,
      phase: 'ordered',
      kind: 'activation',
      unitId: undefined,
      dice: [],
      modifier: undefined,
      total: undefined,
      target: undefined,
      result: 'Pike Move 6+ успех',
    });
  });

  it('appendLog не мутирует исходное состояние', () => {
    const state = createInitialGameState(5);
    const entry = makeLogEntry({ turn: 1, phase: 'challenge', kind: 'event', result: 'start' });
    const next = appendLog(state, entry);

    expect(state.log).toHaveLength(0);
    expect(next.log).toHaveLength(1);
    expect(next.log[0].result).toBe('start');
  });

  it('сериализуется и восстанавливается без потерь', () => {
    const entries = [
      makeLogEntry({ turn: 1, phase: 'rally', kind: 'rally', dice: [3, 4], total: 7, result: 'rallied' }),
      makeLogEntry({ turn: 2, phase: 'resolve', kind: 'attack', dice: [6, 6, 4], result: '3 hits' }),
    ];
    expect(deserializeLog(serializeLog(entries))).toEqual(entries);
  });

  it('снапшот содержит seed и лог', () => {
    const state = createInitialGameState(1234);
    const snapshot = createSnapshot(state, '2026-01-01T00:00:00.000Z');
    expect(snapshot.rngSeed).toBe(1234);
    expect(snapshot.log).toEqual([]);
    expect(snapshot.savedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('начальное состояние соответствует §5', () => {
    const state = createInitialGameState(7);
    expect(state).toMatchObject({
      mission: 'A',
      turn: 1,
      activePlayer: 0,
      phase: 'challenge',
      ended: false,
      scenarioFlags: { post1678: false },
      honour: { 0: 0, 1: 0 },
    });
    expect(state.flags.doubleOneRemovalUsed).toEqual({ 0: false, 1: false });
    expect(state.officers[0].honour).toBe(10);
  });
});
