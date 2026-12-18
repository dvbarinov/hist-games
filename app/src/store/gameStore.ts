import { create } from 'zustand';
import { createInitialGameState, makeLogEntry } from '../engine';
import type { GameState, LogInput } from '../engine';

export type GameStore = {
  state: GameState;
  reset: (seed?: number) => void;
  log: (input: LogInput) => void;
};

export const useGameStore = create<GameStore>((set) => ({
  state: createInitialGameState(1),
  reset: (seed = 1) => set({ state: createInitialGameState(seed) }),
  log: (input) =>
    set((s) => ({
      state: { ...s.state, log: [...s.state.log, makeLogEntry({ ...input, turn: s.state.turn, phase: s.state.phase })] },
    })),
}));
