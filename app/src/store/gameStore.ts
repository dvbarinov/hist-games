import { create } from 'zustand';
import {
  Rng,
  advanceOfficer,
  applyActivationDouble,
  applyModelMove,
  applyMoraleOutcome,
  applyOfficerInjury,
  applyRally,
  autoDeployUnits,
  applyLuckyBlow,
  acceptChallenge,
  canCounterCharge,
  canEvade,
  canIssueChallenge,
  checkMissionAEnd,
  createInitialGameState,
  createOfficer,
  entriesFromTemplate,
  getProfile,
  instantiateCompany,
  makeLogEntry,
  markActivated,
  missionAResult,
  moraleTest,
  nearestEnemyUnit,
  moveUnitAwayFrom,
  moveUnitToward,
  officerLuckyBlowCheck,
  officerUnitDestroyed,
  orderedActivation,
  rallyTest,
  removeCasualties,
  refuseChallenge,
  resolveAttack,
  attackContactCheck,
  resolveShoot,
  rollEvadeSkirmish,
  rollOfficerDraft,
  rollOfficerInjury,
  sampleCompanies,
  shootRangeCheck,
  test2d6,
  validateCompany,
  wildChargeRequired,
  wildChargeTest,
} from '../engine';
import type { MissionResult } from '../engine/missionA';
import type { OfficerCasualtyCheck } from '../engine/hazard';
import type {
  CompanyDraft,
  GameState,
  LogInput,
  Officer,
  Player,
  SetupDraft,
  SpecialOrder,
  TerrainPiece,
  UnitType,
} from '../engine';
import type { Lang } from '../i18n';
import {
  clearSaveSnapshot,
  loadSavedLang,
  loadSnapshot,
  saveLang,
  saveSnapshot,
  snapshotFromStore,
} from './persistence';

export type Screen = 'setup' | 'table' | 'end';

export type TableUi = {
  selectedUnitId: string | null;
  selectedModelId: string | null;
  selectedTargetId: string | null;
  gridOn: boolean;
  measureOn: boolean;
  rulerStart: { x: number; y: number } | null;
  rulerEnd: { x: number; y: number } | null;
};

const defaultUi = (): TableUi => ({
  selectedUnitId: null,
  selectedModelId: null,
  selectedTargetId: null,
  gridOn: true,
  measureOn: false,
  rulerStart: null,
  rulerEnd: null,
});

let rng = new Rng(1);

function defaultCompany(player: Player): CompanyDraft {
  const template = sampleCompanies[player === 0 ? 0 : 3];
  return {
    entries: entriesFromTemplate(template),
    officer: {
      name: template.name.replace(/'s.*$/, ''),
      background: '',
      traits: [],
    },
  };
}

type AttackFlowOptions = { terrain?: 'open' | 'rough' | 'cover' | 'roughCover' };

/** Общий поток Attack: контакт → бой → мораль → флаг «уже атаковал». */
function resolveAttackFlow(
  state: GameState,
  attackerId: string,
  defenderId: string,
  roll: Rng,
  options: AttackFlowOptions,
): { state: GameState; logs: ReturnType<typeof makeLogEntry>[]; blocked?: string } {
  const contact = attackContactCheck(state, attackerId, defenderId);
  if (!contact.ok) return { state, logs: [], blocked: contact.reason };

  try {
    const { state: afterAttack, result } = resolveAttack(state, attackerId, defenderId, roll, options);
    let next = afterAttack;
    const followUp = result.attackerFollowUp ? ' FOLLOW-UP required!' : '';
    const evadeNote = result.evadeCasualties > 0 ? ` Evade skirmish +${result.evadeCasualties} to attacker.` : '';
    const logs: ReturnType<typeof makeLogEntry>[] = [
      makeLogEntry({
        turn: next.turn,
        phase: next.phase,
        kind: 'attack',
        unitId: attackerId,
        result: `Attack: A hits ${result.attackHits} (cas ${result.defenderCasualties}), D hits ${result.defenceHits} (cas ${result.attackerCasualties})${evadeNote}, ${result.attackerWon ? 'attacker wins' : 'defender wins/tie'}.${followUp}`,
      }),
    ];
    logs.push(...officerCasualtyLogs(next, result.officerChecks ?? []));

    if (result.defenderCasualties > 0 && next.units.some((u) => u.id === defenderId && u.models.length > 0)) {
      const outcome = moraleTest(next, defenderId, roll);
      next = applyMoraleOutcome(next, defenderId, outcome);
      logs.push(makeLogEntry({
        turn: next.turn,
        phase: next.phase,
        kind: 'morale',
        unitId: defenderId,
        dice: outcome.dice,
        total: outcome.score,
        target: outcome.target,
        result: `Morale(defender): ${outcome.outcome}`,
      }));
    }
    if (result.attackerCasualties > 0 && next.units.some((u) => u.id === attackerId && u.models.length > 0)) {
      const outcome = moraleTest(next, attackerId, roll);
      next = applyMoraleOutcome(next, attackerId, outcome);
      logs.push(makeLogEntry({
        turn: next.turn,
        phase: next.phase,
        kind: 'morale',
        unitId: attackerId,
        dice: outcome.dice,
        total: outcome.score,
        target: outcome.target,
        result: `Morale(attacker): ${outcome.outcome}`,
      }));
    }

    next = {
      ...next,
      units: next.units.map((u) => (u.id === attackerId ? { ...u, attackResolvedThisPhase: true } : u)),
    };
    return { state: next, logs };
  } catch (err) {
    return { state, logs: [], blocked: err instanceof Error ? err.message : 'Attack failed' };
  }
}

/** §13.5: отложенный Skirmish-урон при Evade разрешается в конце Attack, даже если контакт потерян. */
function applyPendingEvadeCasualties(
  state: GameState,
  unitId: string,
  logs: ReturnType<typeof makeLogEntry>[],
): GameState {
  const count = state.units.find((u) => u.id === unitId)?.pendingEvadeCasualties ?? 0;
  if (count <= 0) return state;
  const officer = officerLuckyBlowCheck(state, unitId, count, rng);
  let next = removeCasualties(officer.state, unitId, officer.normalCasualties);
  next = {
    ...next,
    units: next.units.map((u) => (u.id === unitId ? { ...u, pendingEvadeCasualties: 0 } : u)),
  };
  logs.push(...officerCasualtyLogs(next, officer.checks));
  if (next.units.some((u) => u.id === unitId && u.models.length > 0)) {
    const outcome = moraleTest(next, unitId, rng);
    next = applyMoraleOutcome(next, unitId, outcome);
    logs.push(makeLogEntry({
      turn: next.turn,
      phase: next.phase,
      kind: 'morale',
      unitId,
      dice: outcome.dice,
      total: outcome.score,
      target: outcome.target,
      result: `Morale(evade skirmish): ${outcome.outcome}`,
    }));
  }
  return next;
}

function officerCasualtyLogs(state: GameState, checks: OfficerCasualtyCheck[]): ReturnType<typeof makeLogEntry>[] {
  return checks.map((check) => makeLogEntry({
    turn: state.turn,
    phase: state.phase,
    kind: 'event',
    unitId: check.unitId,
    result: `Officer ${check.player === 0 ? 'A' : 'B'} — ${check.effect}${check.dice.length ? ` (2d6=${check.dice.join('+')}=${check.total})` : ''}`,
  }));
}

export function createInitialSetup(seed = 1): SetupDraft {
  return {
    seed,
    attacker: 0,
    post1678: false,
    companies: { 0: defaultCompany(0), 1: defaultCompany(1) },
    terrain: [],
    specialOrders: { 0: [], 1: [] },
    deployment: { 0: [], 1: [] },
  };
}

export type CampaignState = {
  battle: number;
  totalHonour: Record<Player, number>;
  history: MissionResult[];
};

export type PendingAttack = {
  attackerId: string;
  defenderId: string;
  terrain: 'open' | 'rough' | 'cover' | 'roughCover';
  evadeDeclared: boolean;
  counterDeclared: boolean;
  bonus?: boolean;
};

export type PendingChallenge = { challenger: Player } | null;

export type GameStore = {
  screen: Screen;
  lang: Lang;
  setup: SetupDraft;
  setupError: string | null;
  state: GameState;
  ui: TableUi;
  campaign: CampaignState;
  pendingAttack: PendingAttack | null;
  /** Дабл-1 → 4: один дополнительный Attack для этого юнита. */
  bonusAttackUnitId: string | null;
  pendingChallenge: PendingChallenge;
  /** Экран передачи устройства перед фазой Player B (или при загрузке сохранения с активным B). */
  privacyGate: Player | null;
  savedAt: string | null;
  hasSave: boolean;
  saveError: boolean;

  setLang: (lang: Lang) => void;
  confirmPrivacyGate: () => void;
  requestPrivacyGate: () => void;
  saveNow: () => boolean;
  loadSaved: () => boolean;
  clearSaved: () => void;
  setSeed: (seed: number) => void;
  setAttacker: (player: Player) => void;
  setPost1678: (value: boolean) => void;

  applyTemplate: (player: Player, templateId: string) => void;
  addUnit: (player: Player, type: UnitType, upgrades?: string[]) => void;
  removeUnit: (player: Player, index: number) => void;
  setOfficerName: (player: Player, name: string) => void;
  setOfficerBackground: (player: Player, backgroundId: string) => void;
  toggleOfficerTrait: (player: Player, traitId: string) => void;
  rollOfficer: (player: Player) => void;

  setTerrain: (pieces: TerrainPiece[]) => void;
  addTerrain: (piece: TerrainPiece) => void;
  removeTerrain: (id: string) => void;
  autoDeploy: (player: Player) => void;

  setSpecialOrders: (player: Player, orders: SpecialOrder[]) => void;
  addSpecialOrder: (player: Player, order: SpecialOrder) => void;
  removeSpecialOrder: (player: Player, index: number) => void;

  startGame: () => boolean;
  backToSetup: () => void;
  reset: (seed?: number) => void;
  log: (input: Omit<LogInput, 'turn' | 'phase'>) => void;

  selectUnit: (unitId: string | null) => void;
  selectModel: (modelId: string | null) => void;
  selectTarget: (unitId: string | null) => void;
  toggleGrid: () => void;
  toggleMeasure: () => void;
  setRuler: (start: { x: number; y: number } | null, end: { x: number; y: number } | null) => void;
  moveModel: (unitId: string, modelId: string, x: number, y: number) => void;
  setPhase: (phase: GameState['phase']) => void;

  attemptActivation: (kind: 'move' | 'attack' | 'shoot' | 'skirmish') => void;
  doShoot: (options?: { longRange?: boolean; targetInCover?: boolean }) => void;
  doAttack: (options?: { terrain?: 'open' | 'rough' | 'cover' | 'roughCover' }) => void;
  resolvePendingAttack: () => void;
  cancelAttack: () => void;
  issueChallenge: () => void;
  acceptChallengeAction: () => void;
  refuseChallengeAction: () => void;
  doRally: () => void;
  doWildCharge: () => void;
  doCounterCharge: () => void;
  doEvade: () => void;
  doLuckyBlow: () => void;
  autoRetreat: () => void;
  autoFollowUp: () => void;
  autoEvadeMove: () => void;
  endActivation: () => void;
  endTurn: () => void;
  checkEnd: () => void;
  endBattle: () => void;
  nextBattle: () => void;
};

export const useGameStore = create<GameStore>((set) => {
  const updateCompany = (
    player: Player,
    updater: (company: CompanyDraft) => CompanyDraft,
  ) => {
    set((s) => {
      const companies = { ...s.setup.companies } as Record<Player, CompanyDraft>;
      companies[player] = updater(companies[player]);
      return { setup: { ...s.setup, companies }, setupError: null };
    });
  };

  return {
    screen: 'setup',
    lang: 'ru',
    setup: createInitialSetup(1),
    setupError: null,
    state: createInitialGameState(1),
    ui: defaultUi(),
    campaign: { battle: 1, totalHonour: { 0: 0, 1: 0 }, history: [] },
    pendingAttack: null,
    bonusAttackUnitId: null,
    pendingChallenge: null,
    privacyGate: null,
    savedAt: null,
    hasSave: false,
    saveError: false,

    setLang: (lang) => {
      saveLang(lang);
      set({ lang });
    },
    confirmPrivacyGate: () => set({ privacyGate: null }),
    requestPrivacyGate: () => set((s) => ({ privacyGate: s.state.activePlayer })),
    saveNow: () => writeSave(true),
    loadSaved: () => {
      const snapshot = loadSnapshot();
      if (!snapshot) return false;
      rng = new Rng(snapshot.state.rngSeed);
      rng.setState(snapshot.rngState);
      set({
        screen: snapshot.screen,
        lang: snapshot.lang,
        setup: snapshot.setup,
        setupError: null,
        state: snapshot.state,
        ui: snapshot.ui,
        campaign: snapshot.campaign,
        pendingAttack: snapshot.pendingAttack,
        bonusAttackUnitId: snapshot.bonusAttackUnitId,
        pendingChallenge: snapshot.pendingChallenge,
        privacyGate: snapshot.state.activePlayer === 1 && snapshot.screen === 'table' ? 1 : null,
        savedAt: snapshot.savedAt,
        hasSave: true,
        saveError: false,
      });
      return true;
    },
    clearSaved: () => {
      clearSaveSnapshot();
      set({ savedAt: null, hasSave: false, saveError: false });
    },
    setSeed: (seed) => set((s) => ({ setup: { ...s.setup, seed }, setupError: null })),
    setAttacker: (attacker) => set((s) => ({ setup: { ...s.setup, attacker } })),
    setPost1678: (post1678) => set((s) => ({ setup: { ...s.setup, post1678 } })),

    applyTemplate: (player, templateId) => {
      const template = sampleCompanies.find((candidate) => candidate.id === templateId);
      if (!template) return;
      updateCompany(player, (company) => ({
        ...company,
        entries: entriesFromTemplate(template),
      }));
      set((s) => ({
        setup: {
          ...s.setup,
          deployment: { ...s.setup.deployment, [player]: [] },
        },
      }));
    },

    addUnit: (player, type, upgrades = []) => {
      updateCompany(player, (company) => ({
        ...company,
        entries: [...company.entries, { type, upgrades: [...upgrades] }],
      }));
      set((s) => ({
        setup: {
          ...s.setup,
          deployment: { ...s.setup.deployment, [player]: [] },
        },
      }));
    },

    removeUnit: (player, index) => {
      updateCompany(player, (company) => ({
        ...company,
        entries: company.entries.filter((_, i) => i !== index),
      }));
      set((s) => ({
        setup: {
          ...s.setup,
          deployment: { ...s.setup.deployment, [player]: [] },
        },
      }));
    },

    setOfficerName: (player, name) =>
      updateCompany(player, (company) => ({
        ...company,
        officer: { ...company.officer, name },
      })),

    setOfficerBackground: (player, backgroundId) =>
      updateCompany(player, (company) => ({
        ...company,
        officer: { ...company.officer, background: backgroundId },
      })),

    toggleOfficerTrait: (player, traitId) =>
      updateCompany(player, (company) => {
        const has = company.officer.traits.includes(traitId);
        return {
          ...company,
          officer: {
            ...company.officer,
            traits: has
              ? company.officer.traits.filter((id) => id !== traitId)
              : [...company.officer.traits, traitId],
          },
        };
      }),

    rollOfficer: (player) =>
      set((s) => {
        const company = s.setup.companies[player];
        const rng = new Rng(s.setup.seed + player * 997 + 1);
        const draft = rollOfficerDraft(rng, company.officer.name);
        const companies = { ...s.setup.companies } as Record<Player, CompanyDraft>;
        companies[player] = { ...company, officer: draft };
        return { setup: { ...s.setup, companies } };
      }),

    setTerrain: (terrain) => set((s) => ({ setup: { ...s.setup, terrain } })),
    addTerrain: (piece) =>
      set((s) => ({ setup: { ...s.setup, terrain: [...s.setup.terrain, piece] } })),
    removeTerrain: (id) =>
      set((s) => ({
        setup: { ...s.setup, terrain: s.setup.terrain.filter((piece) => piece.id !== id) },
      })),

    autoDeploy: (player) =>
      set((s) => {
        const entries = s.setup.companies[player].entries;
        const units = autoDeployUnits(instantiateCompany(entries, player, `p${player}`), player);
        const deployment = { ...s.setup.deployment } as SetupDraft['deployment'];
        deployment[player] = units.map((unit) => unit.models.map(({ x, y }) => ({ x, y })));
        return { setup: { ...s.setup, deployment } };
      }),

    setSpecialOrders: (player, orders) =>
      set((s) => ({
        setup: { ...s.setup, specialOrders: { ...s.setup.specialOrders, [player]: orders } },
      })),

    addSpecialOrder: (player, order) =>
      set((s) => {
        const current = s.setup.specialOrders[player];
        if (current.length >= 3) return {};
        return {
          setup: {
            ...s.setup,
            specialOrders: { ...s.setup.specialOrders, [player]: [...current, order] },
          },
        };
      }),

    removeSpecialOrder: (player, index) =>
      set((s) => ({
        setup: {
          ...s.setup,
          specialOrders: {
            ...s.setup.specialOrders,
            [player]: s.setup.specialOrders[player].filter((_, i) => i !== index),
          },
        },
      })),

    startGame: () => {
      const setup = useGameStore.getState().setup;
      const errors = [
        ...validateCompany(setup.companies[0].entries).errors.map((e) => `A: ${e}`),
        ...validateCompany(setup.companies[1].entries).errors.map((e) => `B: ${e}`),
      ];
      if (errors.length > 0) {
        set({ setupError: errors.join('; ') });
        return false;
      }
      rng = new Rng(setup.seed);

      const units = ([0, 1] as Player[]).flatMap((player) => {
        const entries = setup.companies[player].entries;
        const instantiated = instantiateCompany(entries, player, `p${player}`);
        const positions = setup.deployment[player];
        return instantiated.map((unit, index) => {
          const saved = positions[index];
          if (!saved) return unit;
          return {
            ...unit,
            models: unit.models.map((model, modelIndex) => ({
              ...model,
              ...(saved[modelIndex] ?? {}),
            })),
          };
        });
      });

      const officers = {} as Record<Player, Officer>;
      for (const player of [0, 1] as Player[]) {
        const firstUnit = units.find((unit) => unit.player === player);
        officers[player] = createOfficer(
          player,
          setup.companies[player].officer,
          firstUnit?.id ?? '',
        );
      }

      const base = createInitialGameState(setup.seed);
      const state: GameState = {
        ...base,
        scenarioFlags: { post1678: setup.post1678 },
        activePlayer: setup.attacker,
        units,
        officers,
        terrain: setup.terrain,
        specialOrders: {
          0: setup.specialOrders[0].map((order) => ({ ...order })),
          1: setup.specialOrders[1].map((order) => ({ ...order })),
        },
        log: [
          makeLogEntry({
            turn: 1,
            phase: 'challenge',
            kind: 'event',
            result: 'Game started · Mission A: Gå På!',
          }),
        ],
      };

      set({
        state,
        screen: 'table',
        setupError: null,
        ui: defaultUi(),
        campaign: { battle: 1, totalHonour: { 0: 0, 1: 0 }, history: [] },
        pendingAttack: null,
        bonusAttackUnitId: null,
        pendingChallenge: null,
        privacyGate: state.activePlayer === 1 ? 1 : null,
      });
      return true;
    },

    backToSetup: () => set({ screen: 'setup', pendingAttack: null, bonusAttackUnitId: null, pendingChallenge: null, privacyGate: null }),

    reset: (seed = 1) => {
      rng = new Rng(seed);
      set({
        screen: 'setup',
        setup: createInitialSetup(seed),
        setupError: null,
        state: createInitialGameState(seed),
        ui: defaultUi(),
        campaign: { battle: 1, totalHonour: { 0: 0, 1: 0 }, history: [] },
        pendingAttack: null,
        bonusAttackUnitId: null,
        pendingChallenge: null,
        privacyGate: null,
      });
    },

    log: (input) =>
      set((s) => ({
        state: {
          ...s.state,
          log: [
            ...s.state.log,
            makeLogEntry({ ...input, turn: s.state.turn, phase: s.state.phase }),
          ],
        },
      })),

    selectUnit: (selectedUnitId) => set((s) => ({ ui: { ...s.ui, selectedUnitId } })),
    selectModel: (selectedModelId) => set((s) => ({ ui: { ...s.ui, selectedModelId } })),
    selectTarget: (selectedTargetId) => set((s) => ({ ui: { ...s.ui, selectedTargetId } })),
    toggleGrid: () => set((s) => ({ ui: { ...s.ui, gridOn: !s.ui.gridOn } })),
    toggleMeasure: () =>
      set((s) => ({
        ui: {
          ...s.ui,
          measureOn: !s.ui.measureOn,
          rulerStart: null,
          rulerEnd: null,
        },
      })),
    setRuler: (rulerStart, rulerEnd) => set((s) => ({ ui: { ...s.ui, rulerStart, rulerEnd } })),
    moveModel: (unitId, modelId, x, y) =>
      set((s) => {
        const next = applyModelMove(s.state, unitId, modelId, { x, y });
        return { state: next };
      }),
    setPhase: (phase) => set((s) => ({ state: { ...s.state, phase } })),

    attemptActivation: (kind) =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        if (!unitId) return s;
        const unit = s.state.units.find((u) => u.id === unitId);
        if (!unit) return s;
        if (unit.wavering) {
          return {
            state: {
              ...s.state,
              log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Wavering unit cannot be ordered (Rally only)' })],
            },
          };
        }
        if (unit.challengeIssuedThisPhase) {
          return {
            state: {
              ...s.state,
              log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Officer issued a challenge: unit cannot receive orders this phase' })],
            },
          };
        }
        if (unit.wildChargeFailedThisPhase && kind !== 'move') {
          return {
            state: {
              ...s.state,
              log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: `Only Move allowed after failed Wild Charge (${kind} blocked)` })],
            },
          };
        }
        if (s.bonusAttackUnitId && (s.bonusAttackUnitId !== unitId || kind !== 'attack')) {
          return {
            state: {
              ...s.state,
              log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: `Double 1 → Attack! bonus order is pending for ${s.bonusAttackUnitId}` })],
            },
          };
        }
        const result = orderedActivation(s.state, unitId, kind, rng);
        const msg = result.auto
          ? `${kind}: auto success`
          : `${kind}: ${result.success ? 'PASS' : 'FAIL'} (${result.dice.join('+')}${result.total !== result.dice[0] + result.dice[1] ? '' : ''}=${result.total} vs ${result.target}+)${result.doubles ? ` DOUBLE ${result.doubles}` : ''}`;
        let nextState = result.success ? s.state : markActivated(s.state, unitId);
        let bonusAttackUnitId = s.bonusAttackUnitId;
        const logs = [makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'activation', unitId, dice: result.dice, total: result.total, target: result.target, result: msg })];
        if (result.doubles) {
          const dbl = applyActivationDouble(nextState, unitId, result.doubles, rng);
          nextState = dbl.state;
          if (dbl.endPhase) nextState = markActivated(nextState, unitId);
          if (dbl.extraOrder === 'attack') {
            bonusAttackUnitId = unitId;
            logs.push(makeLogEntry({
              turn: nextState.turn,
              phase: nextState.phase,
              kind: 'activation',
              unitId,
              result: 'Double 1 → 4: bonus Attack order granted — select target and Declare Attack',
            }));
          }
          logs.push(makeLogEntry({
            turn: nextState.turn,
            phase: nextState.phase,
            kind: 'event',
            unitId,
            dice: [dbl.roll],
            result: `DOUBLE ${result.doubles} → ${dbl.roll}: ${dbl.message}`,
          }));
        }
        return {
          state: {
            ...nextState,
            log: [...nextState.log, ...logs],
          },
          bonusAttackUnitId,
        };
      }),

    doShoot: (options) =>
      set((s) => {
        const shooterId = s.ui.selectedUnitId;
        const targetId = s.ui.selectedTargetId;
        if (s.bonusAttackUnitId) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'shoot', unitId: shooterId ?? undefined, result: `Double 1 → Attack! bonus order is pending for ${s.bonusAttackUnitId}` })] } };
        }
        if (!shooterId || !targetId) return s;
        try {
          const rc = shootRangeCheck(s.state, shooterId, targetId);
          if (!rc.ok) {
            return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'shoot', unitId: shooterId, result: `Shoot blocked: ${rc.reason}` })] } };
          }
          const { state: afterShoot, result } = resolveShoot(s.state, shooterId, targetId, rng, options ?? {});
          let nextState = afterShoot;
          const logs = [
            makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'shoot', unitId: shooterId, dice: result.dice, result: `Shoot: ${result.hits} hits, ${result.casualties} casualties to ${targetId}` }),
          ];
          logs.push(...officerCasualtyLogs(nextState, result.officerChecks ?? []));
          if (result.casualties > 0) {
            const outcome = moraleTest(nextState, targetId, rng);
            nextState = applyMoraleOutcome(nextState, targetId, outcome);
            logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'morale', unitId: targetId, dice: outcome.dice, total: outcome.score, target: outcome.target, result: `Morale: ${outcome.outcome} (score ${outcome.score} vs ${outcome.target}+)` }));
          }
          return { state: { ...nextState, log: [...nextState.log, ...logs] } };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Shoot failed';
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'shoot', unitId: shooterId, result: `Error: ${msg}` })] } };
        }
      }),

    /** Объявляем атаку и открываем окно реакций; бой разрешается отдельно. */
    doAttack: (options) =>
      set((s) => {
        if (s.pendingAttack) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', result: 'Attack already declared — resolve or cancel it first' })] } };
        }
        const attackerId = s.ui.selectedUnitId;
        const defenderId = s.ui.selectedTargetId;
        if (!attackerId || !defenderId) return s;
        const isBonus = s.bonusAttackUnitId === attackerId;
        if (s.bonusAttackUnitId && !isBonus) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', unitId: attackerId, result: `Double 1 → Attack! bonus order belongs to ${s.bonusAttackUnitId}` })] } };
        }
        const attacker = s.state.units.find((u) => u.id === attackerId);
        if (attacker?.attackResolvedThisPhase && !isBonus) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', unitId: attackerId, result: 'Attack already resolved this phase' })] } };
        }
        const contact = attackContactCheck(s.state, attackerId, defenderId);
        if (!contact.ok) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', unitId: attackerId, result: `Attack blocked: ${contact.reason}` })] } };
        }
        const pending: PendingAttack = {
          attackerId,
          defenderId,
          terrain: options?.terrain ?? 'open',
          evadeDeclared: false,
          counterDeclared: false,
          bonus: isBonus,
        };
        return {
          state: {
            ...s.state,
            log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', unitId: attackerId, result: `${isBonus ? 'Bonus ' : ''}Attack declared against ${defenderId} — reaction window (Evade / Counter-charge). Resolve Attack to continue.` })],
          },
          pendingAttack: pending,
          ui: { ...s.ui, selectedTargetId: defenderId },
        };
      }),

    resolvePendingAttack: () =>
      set((s) => {
        const pending = s.pendingAttack;
        if (!pending) return s;
        let nextState = s.state;
        const logs: ReturnType<typeof makeLogEntry>[] = [];
        const consumeBonus = !!pending.bonus && s.bonusAttackUnitId === pending.attackerId;
        const bonusAttackUnitId = consumeBonus ? null : s.bonusAttackUnitId;

        if (pending.evadeDeclared) {
          const contact = attackContactCheck(nextState, pending.attackerId, pending.defenderId);
          if (!contact.ok) {
            nextState = markActivated(nextState, pending.attackerId);
            logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId: pending.attackerId, result: `Evade: target out of contact (${contact.reason}) — attack fizzles` }));
            const pendingCasualties = nextState.units.find((u) => u.id === pending.attackerId)?.pendingEvadeCasualties ?? 0;
            if (pendingCasualties > 0) {
              logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'shoot', unitId: pending.attackerId, result: `Evade skirmish +${pendingCasualties} to attacker (resolved at end of Attack)` }));
            }
            nextState = applyPendingEvadeCasualties(nextState, pending.attackerId, logs);
            if (consumeBonus) logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'event', unitId: pending.attackerId, result: 'Double 1 → 4: bonus Attack order consumed, phase ends' }));
            return { state: { ...nextState, log: [...nextState.log, ...logs] }, pendingAttack: null, bonusAttackUnitId };
          }
        }
        if (pending.counterDeclared) {
          logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'activation', unitId: pending.defenderId, result: 'Counter-charge declared — defender also counts as attacker' }));
        }

        const flow = resolveAttackFlow(nextState, pending.attackerId, pending.defenderId, rng, { terrain: pending.terrain });
        if (flow.blocked) {
          logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId: pending.attackerId, result: `Attack blocked: ${flow.blocked}` }));
        } else {
          nextState = flow.state;
          logs.push(...flow.logs);

          // Counter-charge: защитник после объявления атаки тоже наносит удар, если выжил и остался в контакте.
          if (pending.counterDeclared) {
            const counterAttacker = nextState.units.find((u) => u.id === pending.defenderId);
            const counterTarget = nextState.units.find((u) => u.id === pending.attackerId);
            if ((counterAttacker?.models.length ?? 0) > 0 && (counterTarget?.models.length ?? 0) > 0 && !counterAttacker?.attackResolvedThisPhase) {
              const contact = attackContactCheck(nextState, pending.defenderId, pending.attackerId);
              if (contact.ok) {
                logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId: pending.defenderId, result: 'Counter-charge Attack: defender strikes back' }));
                const counterFlow = resolveAttackFlow(nextState, pending.defenderId, pending.attackerId, rng, { terrain: pending.terrain });
                if (counterFlow.blocked) {
                  logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId: pending.defenderId, result: `Counter-charge Attack blocked: ${counterFlow.blocked}` }));
                } else {
                  nextState = counterFlow.state;
                  logs.push(...counterFlow.logs);
                }
              } else {
                logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId: pending.defenderId, result: `Counter-charge: no contact after enemy Attack (${contact.reason})` }));
              }
            }
          }
        }
        if (consumeBonus) logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'event', unitId: pending.attackerId, result: 'Double 1 → 4: bonus Attack order consumed, phase ends' }));
        return { state: { ...nextState, log: [...nextState.log, ...logs] }, pendingAttack: null, bonusAttackUnitId };
      }),

    cancelAttack: () =>
      set((s) => s.pendingAttack
        ? {
            state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'attack', unitId: s.pendingAttack.attackerId, result: 'Attack cancelled' })] },
            pendingAttack: null,
            bonusAttackUnitId: s.pendingAttack.bonus ? null : s.bonusAttackUnitId,
          }
        : s),

    issueChallenge: () =>
      set((s) => {
        const player = s.state.activePlayer;
        const check = canIssueChallenge(s.state, player);
        if (!check.ok) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'event', result: `Challenge unavailable: ${check.reason}` })] } };
        }
        const officerUnitId = s.state.officers[player].unitId;
        const nextState: GameState = {
          ...s.state,
          units: s.state.units.map((u) => (u.id === officerUnitId ? { ...u, challengeIssuedThisPhase: true } : u)),
          log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'event', result: `Officer ${player === 0 ? 'A' : 'B'} issues a Challenge — accept or refuse` })],
        };
        return { state: nextState, pendingChallenge: { challenger: player } };
      }),

    acceptChallengeAction: () =>
      set((s) => {
        if (!s.pendingChallenge) return s;
        const outcome = acceptChallenge(s.state, s.pendingChallenge.challenger, rng);
        const logs = outcome.logs.map((result) => makeLogEntry({ turn: outcome.state.turn, phase: outcome.state.phase, kind: 'event', result }));
        return {
          state: { ...outcome.state, log: [...outcome.state.log, ...logs] },
          pendingChallenge: null,
        };
      }),

    refuseChallengeAction: () =>
      set((s) => {
        if (!s.pendingChallenge) return s;
        const outcome = refuseChallenge(s.state, s.pendingChallenge.challenger, rng);
        const logs = outcome.logs.map((result) => makeLogEntry({ turn: outcome.state.turn, phase: outcome.state.phase, kind: 'event', result }));
        return {
          state: { ...outcome.state, log: [...outcome.state.log, ...logs] },
          pendingChallenge: null,
        };
      }),

    doRally: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        if (!unitId) return s;
        if (s.bonusAttackUnitId) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'rally', unitId, result: `Double 1 → Attack! bonus order is pending for ${s.bonusAttackUnitId}` })] } };
        }
        const result = rallyTest(s.state, unitId, rng);
        const nextState = applyRally(s.state, unitId, result);
        return {
          state: {
            ...nextState,
            log: [...nextState.log, makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'rally', unitId, dice: result.dice, total: result.score, target: result.target, result: `Rally: ${result.success ? 'SUCCESS' : 'FAIL'} (${result.score} vs ${result.target}+)` })],
          },
        };
      }),

    doWildCharge: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        if (!unitId) return s;
        const unit = s.state.units.find((u) => u.id === unitId);
        if (!unit) return s;
        if (s.bonusAttackUnitId) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: `Double 1 → Attack! bonus order is pending for ${s.bonusAttackUnitId}` })] } };
        }
        if (unit.challengeIssuedThisPhase) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Officer issued a challenge: unit cannot Wild Charge this phase' })] } };
        }
        if (unit.wildChargeTestedThisPhase) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Wild Charge: already tested this phase' })] } };
        }
        const check = wildChargeRequired(s.state, unitId);
        if (!check.required) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: `Wild Charge: not required (${check.reason})` })] } };
        }
        const target = nearestEnemyUnit(s.state, unitId);
        if (!target) return s;

        const logs = [];
        let nextState: GameState = {
          ...s.state,
          units: s.state.units.map((u) => (u.id === unitId ? { ...u, wildChargeTestedThisPhase: true } : u)),
        };
        let mustCharge = check.auto;
        if (check.auto) {
          logs.push(makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: `Wild Charge: AUTO (${check.reason}) — target forced: ${target.type}` }));
        } else {
          const result = wildChargeTest(s.state, unitId, rng);
          mustCharge = result.success;
          logs.push(makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, dice: result.dice, total: result.total, target: result.target, result: `Wild Charge test: ${result.success ? 'PASS — must charge' : 'FAIL — holds'} (${result.dice.join('+')}=${result.total} vs ${result.target}+); target forced: ${target.type}` }));
          if (!result.success) {
            nextState = {
              ...nextState,
              units: nextState.units.map((u) => (u.id === unitId ? { ...u, wildChargeFailedThisPhase: true } : u)),
            };
            return { state: { ...nextState, log: [...nextState.log, ...logs] }, ui: { ...s.ui, selectedTargetId: target.id } };
          }
        }

        if (mustCharge) {
          const inches = getProfile(unit.type).maxMovement;
          const moved = moveUnitToward(nextState, unitId, target.id, inches, { contactUnitId: target.id });
          nextState = moved;
          const contact = attackContactCheck(nextState, unitId, target.id);
          if (contact.ok) {
            logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'move', unitId, result: `Wild Charge: reached ${target.type} in contact — resolving Attack` }));
            const flow = resolveAttackFlow(nextState, unitId, target.id, rng, {});
            if (flow.blocked) {
              logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId, result: `Charge Attack blocked: ${flow.blocked}` }));
            } else {
              nextState = flow.state;
              logs.push(...flow.logs);
            }
          } else {
            logs.push(makeLogEntry({
              turn: nextState.turn,
              phase: nextState.phase,
              kind: 'move',
              unitId,
              result: moved === nextState
                ? 'Wild Charge: no legal charge path'
                : `Wild Charge: advanced up to ${inches}" (${contact.reason})`,
            }));
          }
        }
        return { state: { ...nextState, log: [...nextState.log, ...logs] }, ui: { ...s.ui, selectedTargetId: target.id } };
      }),

    doCounterCharge: () =>
      set((s) => {
        // В окне реакций контратака принадлежит цели объявленной атаки и не разрешает бой сразу.
        const pending = s.pendingAttack;
        const unitId = pending ? pending.defenderId : s.ui.selectedUnitId;
        if (!unitId) return s;
        const unit = s.state.units.find((u) => u.id === unitId);
        if (!unit) return s;
        if (pending?.evadeDeclared) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Counter-charge: Evade already declared for this attack' })] } };
        }
        if (!canCounterCharge(unit)) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Counter-charge: unit cannot counter-charge' })] } };
        }
        const target = pending
          ? s.state.units.find((u) => u.id === pending.attackerId && u.models.length > 0) ?? null
          : s.ui.selectedTargetId
            ? s.state.units.find((u) => u.id === s.ui.selectedTargetId && u.player !== unit.player && u.models.length > 0) ?? null
            : null;
        const chosen = target ?? nearestEnemyUnit(s.state, unitId);
        if (!chosen) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, result: 'Counter-charge: no target' })] } };
        }
        const result = wildChargeTest(s.state, unitId, rng);
        let nextState: GameState = {
          ...s.state,
          units: s.state.units.map((u) => (u.id === unitId ? { ...u, wildChargeTestedThisPhase: true } : u)),
        };
        const logs = [makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'activation', unitId, dice: result.dice, total: result.total, target: result.target, result: `Counter-charge: ${result.success ? 'PASS' : 'FAIL'} (${result.dice.join('+')}=${result.total} vs ${result.target}+) vs ${chosen.type}` })];
        if (result.success) {
          const inches = getProfile(unit.type).maxMovement;
          nextState = moveUnitToward(nextState, unitId, chosen.id, inches, { contactUnitId: chosen.id });
          const contact = attackContactCheck(nextState, unitId, chosen.id);
          if (contact.ok) {
            if (pending) {
              logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'move', unitId, result: `Counter-charge: in contact with ${chosen.type} — queued for declared Attack` }));
              return {
                state: { ...nextState, log: [...nextState.log, ...logs] },
                pendingAttack: { ...pending, counterDeclared: true },
                ui: { ...s.ui, selectedTargetId: chosen.id },
              };
            }
            logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'move', unitId, result: `Counter-charge: in contact with ${chosen.type} — resolving Attack` }));
            const flow = resolveAttackFlow(nextState, unitId, chosen.id, rng, {});
            if (flow.blocked) {
              logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'attack', unitId, result: `Counter-charge Attack blocked: ${flow.blocked}` }));
            } else {
              nextState = flow.state;
              logs.push(...flow.logs);
            }
          } else {
            logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'move', unitId, result: `Counter-charge: advanced but no contact (${contact.reason})` }));
          }
        } else if (pending) {
          nextState = {
            ...nextState,
            units: nextState.units.map((u) => (u.id === unitId ? { ...u, wildChargeFailedThisPhase: true } : u)),
          };
          logs.push(makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'activation', unitId, result: 'Counter-charge failed — declared Attack resolves normally' }));
        }
        return {
          state: { ...nextState, log: [...nextState.log, ...logs] },
          ui: { ...s.ui, selectedTargetId: chosen.id },
          ...(pending ? { pendingAttack: pending } : {}),
        };
      }),

    doEvade: () =>
      set((s) => {
        // В окне реакций Evade выполняет цель объявленной атаки.
        const pending = s.pendingAttack;
        const unitId = pending ? pending.defenderId : s.ui.selectedUnitId;
        if (!unitId) return s;
        const unit = s.state.units.find((u) => u.id === unitId);
        if (!unit) return s;
        if (pending?.counterDeclared) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'move', unitId, result: 'Evade: Counter-charge already declared for this attack' })] } };
        }
        if (!canEvade(unit) || unit.wavering) {
          return { state: { ...s.state, log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'move', unitId, result: 'Evade: unit cannot evade' })] } };
        }
        const fromId = pending ? pending.attackerId : s.ui.selectedTargetId;
        if (!fromId) return s;
        if (pending) {
          const evadeTest = test2d6(rng, 7);
          if (!evadeTest.success) {
            return {
              state: {
                ...s.state,
                log: [...s.state.log, makeLogEntry({
                  turn: s.state.turn,
                  phase: s.state.phase,
                  kind: 'move',
                  unitId,
                  dice: evadeTest.dice,
                  total: evadeTest.total,
                  target: 7,
                  result: `Evade: FAIL (${evadeTest.dice.join('+')}=${evadeTest.total} vs 7+) — stands and awaits attack`,
                })],
              },
              pendingAttack: { ...pending, evadeDeclared: false },
              ui: { ...s.ui, selectedTargetId: fromId },
            };
          }
        }
        const inches = Math.max(1, Math.floor(getProfile(unit.type).maxMovement / 2));
        const before = unit.models[0];
        let nextState = moveUnitAwayFrom(s.state, unitId, fromId, inches, {});
        const after = nextState.units.find((u) => u.id === unitId)?.models[0];
        const actuallyMoved = !!before && !!after && (before.x !== after.x || before.y !== after.y);
        const logs = [makeLogEntry({
          turn: nextState.turn,
          phase: nextState.phase,
          kind: 'move',
          unitId,
          result: actuallyMoved
            ? `Evade declared: moved up to ${inches}" away${pending ? ' — resolve Attack to check contact' : '; attacker may redirect if eligible'}`
            : 'Evade declared: no legal path, unit remains in place',
        })];

        // §13.5: Skirmish-урон при Evade откладывается до конца Attack.
        if (pending && actuallyMoved) {
          const skirmish = rollEvadeSkirmish(nextState, unitId, pending.attackerId, rng);
          if (skirmish.eligible) {
            nextState = {
              ...nextState,
              units: nextState.units.map((u) =>
                u.id === pending.attackerId
                  ? { ...u, pendingEvadeCasualties: (u.pendingEvadeCasualties ?? 0) + skirmish.casualties }
                  : u,
              ),
            };
            logs.push(makeLogEntry({
              turn: nextState.turn,
              phase: nextState.phase,
              kind: 'shoot',
              unitId,
              dice: skirmish.dice,
              result: `Evade Skirmish: ${skirmish.hits} hits, ${skirmish.casualties} casualties pending against ${pending.attackerId} (resolved at end of Attack)`,
            }));
          }
        }

        if (pending) {
          return {
            state: { ...nextState, log: [...nextState.log, ...logs] },
            pendingAttack: { ...pending, evadeDeclared: actuallyMoved },
            ui: { ...s.ui, selectedTargetId: fromId },
          };
        }
        const finalState = markActivated(nextState, unitId);
        return { state: { ...finalState, log: [...finalState.log, ...logs] } };
      }),

    doLuckyBlow: () =>
      set((s) => {
        const targetId = s.ui.selectedTargetId;
        if (!targetId) return s;
        const officer = officerLuckyBlowCheck(s.state, targetId, 1, rng);
        const nextState = officer.normalCasualties > 0 ? applyLuckyBlow(officer.state, targetId) : officer.state;
        const logs = [
          makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'event', unitId: targetId, result: 'Lucky Blow: 1 model removed from target' }),
          ...officerCasualtyLogs(nextState, officer.checks),
        ];
        return { state: { ...nextState, log: [...nextState.log, ...logs] } };
      }),

    autoRetreat: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        const fromId = s.ui.selectedTargetId;
        if (!unitId || !fromId) return s;
        const next = moveUnitAwayFrom(s.state, unitId, fromId, 3, {});
        return { state: { ...next, log: [...next.log, makeLogEntry({ turn: next.turn, phase: next.phase, kind: 'move', unitId, result: 'Auto retreat 3" away from target' })] } };
      }),

    autoFollowUp: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        const toId = s.ui.selectedTargetId;
        if (!unitId || !toId) return s;
        const next = moveUnitToward(s.state, unitId, toId, 3, { contactUnitId: toId });
        return { state: { ...next, log: [...next.log, makeLogEntry({ turn: next.turn, phase: next.phase, kind: 'move', unitId, result: 'Auto follow-up up to 3" toward target' })] } };
      }),

    autoEvadeMove: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        const fromId = s.ui.selectedTargetId;
        if (!unitId || !fromId) return s;
        const unit = s.state.units.find((u) => u.id === unitId);
        if (!unit) return s;
        const inches = Math.max(1, Math.floor(getProfile(unit.type).maxMovement / 2));
        const next = moveUnitAwayFrom(s.state, unitId, fromId, inches, {});
        return { state: { ...next, log: [...next.log, makeLogEntry({ turn: next.turn, phase: next.phase, kind: 'move', unitId, result: `Auto evade ${inches}\" away from target` })] } };
      }),

    endActivation: () =>
      set((s) => {
        const unitId = s.ui.selectedUnitId;
        if (!unitId) return s;
        return { state: markActivated(s.state, unitId) };
      }),

    endTurn: () =>
      set((s) => {
        const nextPlayer: 0 | 1 = s.state.activePlayer === 0 ? 1 : 0;
        const nextTurn = nextPlayer === 0 ? s.state.turn + 1 : s.state.turn;
        return {
          state: {
            ...s.state,
            activePlayer: nextPlayer,
            turn: nextTurn,
            phase: 'challenge',
            units: s.state.units.map((u) => ({
              ...u,
              activatedThisPhase: false,
              rallyTestedThisPhase: false,
              wildChargeTestedThisPhase: false,
              wildChargeFailedThisPhase: false,
              attackResolvedThisPhase: false,
              challengeIssuedThisPhase: false,
            })),
            log: [...s.state.log, makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'event', result: `End turn. Active -> Player ${nextPlayer === 0 ? 'A' : 'B'}` })],
          },
          pendingAttack: null,
          bonusAttackUnitId: null,
          pendingChallenge: null,
          privacyGate: nextPlayer === 1 ? 1 : null,
        };
      }),

    checkEnd: () =>
      set((s) => {
        const end = checkMissionAEnd(s.state, rng);
        const logEntry = makeLogEntry({ turn: s.state.turn, phase: s.state.phase, kind: 'event', result: `End check: ${end.reason}` });
        return {
          state: {
            ...s.state,
            ended: end.ended,
            flags: { ...s.state.flags, finalTurn: end.finalTurn },
            log: [...s.state.log, logEntry],
          },
        };
      }),

    endBattle: () =>
      set((s) => {
        const result = missionAResult(s.state);
        let nextState = { ...s.state, ended: true };

        // Послебоевое ранение 2d6, если офицер/его юнит выбыл.
        const logs = [makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'event', result: `Battle ended: ${result.reason} (A ${result.scoreA} / B ${result.scoreB})` })];
        const injuryHonour: Record<Player, number> = { 0: 0, 1: 0 };
        for (const player of [0, 1] as Player[]) {
          const officer = nextState.officers[player];
          if (officerUnitDestroyed(nextState, player) || !officer.alive || officer.captured) {
            const injury = rollOfficerInjury(rng);
            const updated = applyOfficerInjury(officer, injury, rng);
            injuryHonour[player] += injury.injury.honourDelta;
            nextState = {
              ...nextState,
              officers: { ...nextState.officers, [player]: updated },
            };
            logs.push(makeLogEntry({
              turn: nextState.turn,
              phase: nextState.phase,
              kind: 'event',
              unitId: officer.unitId,
              result: `Officer ${player === 0 ? 'A' : 'B'} injury: ${injury.injury.name} — ${injury.injury.effect} (2d6=${injury.dice.join('+')}=${injury.total}, Honour ${injury.injury.honourDelta >= 0 ? '+' : ''}${injury.injury.honourDelta})`,
            }));
          }
        }

        const honourA = result.honourA + injuryHonour[0];
        const honourB = result.honourB + injuryHonour[1];
        nextState = {
          ...nextState,
          honour: {
            0: nextState.honour[0] + honourA,
            1: nextState.honour[1] + honourB,
          },
          log: [...nextState.log, ...logs, makeLogEntry({ turn: nextState.turn, phase: nextState.phase, kind: 'honour', result: `Honour this battle: A +${honourA}, B +${honourB}` })],
        };

        return {
          state: nextState,
          campaign: {
            battle: s.campaign.battle,
            totalHonour: {
              0: s.campaign.totalHonour[0] + honourA,
              1: s.campaign.totalHonour[1] + honourB,
            },
            history: [...s.campaign.history, result],
          },
          screen: 'end',
        };
      }),

    nextBattle: () =>
      set((s) => {
        // restart battle with same setup but keep campaign totals
        const setup = s.setup;
        rng = new Rng(setup.seed + s.campaign.battle);
        const units = ([0, 1] as Player[]).flatMap((player) => {
          const entries = setup.companies[player].entries;
          const instantiated = instantiateCompany(entries, player, `p${player}`);
          const positions = setup.deployment[player];
          return instantiated.map((unit, index) => {
            const saved = positions[index];
            if (!saved) return unit;
            return { ...unit, models: unit.models.map((model, modelIndex) => ({ ...model, ...(saved[modelIndex] ?? {}) })) };
          });
        });
        const officers = {} as Record<Player, ReturnType<typeof advanceOfficer>>;
        for (const player of [0, 1] as Player[]) {
          const firstUnit = units.find((unit) => unit.player === player);
          const prev = s.state.officers[player];
          const advanced = advanceOfficer(prev, setup.companies[player].officer, rng);
          officers[player] = { ...advanced, unitId: firstUnit?.id ?? '' };
        }
        const base = createInitialGameState(setup.seed + s.campaign.battle);
        const state: GameState = {
          ...base,
          scenarioFlags: { post1678: setup.post1678 },
          activePlayer: setup.attacker,
          units,
          officers,
          terrain: setup.terrain,
          specialOrders: {
            0: setup.specialOrders[0].map((order) => ({ ...order })),
            1: setup.specialOrders[1].map((order) => ({ ...order })),
          },
          log: [makeLogEntry({ turn: 1, phase: 'challenge', kind: 'event', result: `Campaign battle ${s.campaign.battle + 1} started` })],
        };
        return {
          state,
          screen: 'table',
          ui: defaultUi(),
          campaign: { ...s.campaign, battle: s.campaign.battle + 1 },
          pendingAttack: null,
          bonusAttackUnitId: null,
          pendingChallenge: null,
          privacyGate: state.activePlayer === 1 ? 1 : null,
        };
      }),
  };
});

let lastSavedFingerprint: string | null = null;

/** Записывает версионированное сохранение, не перезаписывая его при неизменном состоянии. */
function writeSave(force = false): boolean {
  const current = useGameStore.getState();
  const snapshot = snapshotFromStore(current, rng.getState());
  const fingerprint = JSON.stringify({ ...snapshot, savedAt: '' });
  if (!force && fingerprint === lastSavedFingerprint) return true;
  const ok = saveSnapshot(snapshot);
  if (ok) {
    lastSavedFingerprint = fingerprint;
    useGameStore.setState({ savedAt: snapshot.savedAt, hasSave: true, saveError: false });
  } else {
    useGameStore.setState({ saveError: true });
  }
  return ok;
}

/** Подключает автосохранение и загружает язык/флаг наличия сохранения при старте приложения. */
export function attachAutoSave(): () => void {
  const restored = loadSnapshot();
  const lang = loadSavedLang();
  lastSavedFingerprint = restored ? JSON.stringify({ ...restored, savedAt: '' }) : null;
  useGameStore.setState({
    lang: lang ?? useGameStore.getState().lang,
    hasSave: restored !== null,
    savedAt: restored?.savedAt ?? null,
  });
  let timer: ReturnType<typeof setTimeout> | null = null;
  return useGameStore.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => writeSave(), 400);
  });
}
