import type { GameState, Officer, Player } from './types';

function emptyOfficer(player: Player): Officer {
  return {
    id: `officer-${player}`,
    name: '',
    player,
    unitId: '',
    honour: 10,
    background: '',
    traits: [],
    alive: false,
    wavering: false,
  };
}

export function createInitialGameState(seed = 1): GameState {
  return {
    mission: 'A',
    scenarioFlags: { post1678: false },
    turn: 1,
    activePlayer: 0,
    phase: 'challenge',
    units: [],
    officers: { 0: emptyOfficer(0), 1: emptyOfficer(1) },
    terrain: [],
    rngSeed: seed >>> 0,
    log: [],
    honour: { 0: 0, 1: 0 },
    specialOrders: { 0: [], 1: [] },
    flags: {
      challengeUsed: { 0: false, 1: false },
      doubleOneRemovalUsed: { 0: false, 1: false },
      doubleSixReinforcementUsed: { 0: false, 1: false },
      finalTurn: false,
    },
    ended: false,
  };
}
