import { create } from 'zustand';
import {
  Rng,
  applyModelMove,
  autoDeployUnits,
  createInitialGameState,
  createOfficer,
  entriesFromTemplate,
  instantiateCompany,
  makeLogEntry,
  rollOfficerDraft,
  sampleCompanies,
  validateCompany,
} from '../engine';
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

export type Screen = 'setup' | 'table' | 'end';

export type TableUi = {
  selectedUnitId: string | null;
  selectedModelId: string | null;
  gridOn: boolean;
  measureOn: boolean;
  rulerStart: { x: number; y: number } | null;
  rulerEnd: { x: number; y: number } | null;
};

const defaultUi = (): TableUi => ({
  selectedUnitId: null,
  selectedModelId: null,
  gridOn: true,
  measureOn: false,
  rulerStart: null,
  rulerEnd: null,
});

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

export type GameStore = {
  screen: Screen;
  lang: Lang;
  setup: SetupDraft;
  setupError: string | null;
  state: GameState;
  ui: TableUi;

  setLang: (lang: Lang) => void;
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
  toggleGrid: () => void;
  toggleMeasure: () => void;
  setRuler: (start: { x: number; y: number } | null, end: { x: number; y: number } | null) => void;
  moveModel: (unitId: string, modelId: string, x: number, y: number) => void;
  setPhase: (phase: GameState['phase']) => void;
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

    setLang: (lang) => set({ lang }),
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

      set({ state, screen: 'table', setupError: null, ui: defaultUi() });
      return true;
    },

    backToSetup: () => set({ screen: 'setup' }),

    reset: (seed = 1) =>
      set({
        screen: 'setup',
        setup: createInitialSetup(seed),
        setupError: null,
        state: createInitialGameState(seed),
        ui: defaultUi(),
      }),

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
  };
});
