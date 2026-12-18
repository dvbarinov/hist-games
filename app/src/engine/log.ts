import type { GameState, LogEntry, LogKind, Phase } from './types';

export type LogInput = {
  turn: number;
  phase: Phase;
  kind: LogKind;
  unitId?: string;
  dice?: number[];
  modifier?: number;
  total?: number;
  target?: number;
  result: string;
};

export function makeLogEntry(input: LogInput): LogEntry {
  return {
    turn: input.turn,
    phase: input.phase,
    kind: input.kind,
    unitId: input.unitId,
    dice: input.dice ?? [],
    modifier: input.modifier,
    total: input.total,
    target: input.target,
    result: input.result,
  };
}

export function appendLog(state: GameState, entry: LogEntry): GameState {
  return { ...state, log: [...state.log, entry] };
}

export function serializeLog(log: LogEntry[]): string {
  return JSON.stringify(log);
}

export function deserializeLog(json: string): LogEntry[] {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed)) throw new Error('Log must be an array');
  return parsed as LogEntry[];
}

/** Полный след партии для replay: состояние + лог. */
export type GameSnapshot = {
  rngSeed: number;
  log: LogEntry[];
  savedAt: string;
};

export function createSnapshot(state: GameState, savedAt = new Date().toISOString()): GameSnapshot {
  return { rngSeed: state.rngSeed, log: state.log, savedAt };
}
