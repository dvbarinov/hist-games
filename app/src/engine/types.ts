export type Player = 0 | 1;

export type Phase =
  | 'challenge'
  | 'rally'
  | 'wildCharge'
  | 'ordered'
  | 'reaction'
  | 'resolve'
  | 'end';

export type UnitType =
  | 'Gallopers'
  | 'Trotters'
  | 'Dragoons'
  | 'ForlornHope'
  | 'Pike'
  | 'Shot'
  | 'CommandedShot'
  | 'Clubmen'
  | 'Clansmen'
  | 'RegimentalGun';

export type TerrainCategory =
  | 'rough'
  | 'obstacle'
  | 'obscuring'
  | 'cover'
  | 'impassable';

export type Rect = { kind: 'rect'; x: number; y: number; width: number; height: number };
export type Circle = { kind: 'circle'; x: number; y: number; radius: number };
export type Poly = { kind: 'poly'; points: { x: number; y: number }[] };
export type TerrainShape = Rect | Circle | Poly;

export type Model = {
  id: string;
  x: number;
  y: number;
  baseRadius: number;
  obstacleHalted?: boolean;
  kind?: 'crew' | 'gun';
};

export type Unit = {
  id: string;
  player: Player;
  type: UnitType;
  label?: string;
  upgrades: string[];
  models: Model[];
  wavering: boolean;
  closeOrder: boolean;
  firstSalvoUsed: boolean;
  specialCharacter?: boolean;
  activatedThisPhase: boolean;
  rallyTestedThisPhase: boolean;
  wildChargeTestedThisPhase: boolean;
  /** Провал Wild Charge: позже в фазе разрешён только Move (§rules: fail ≠ end phase). */
  wildChargeFailedThisPhase?: boolean;
  /** Один Attack на фазу/активацию; ставится и при авто-атаке после рывка. */
  attackResolvedThisPhase?: boolean;
  /** Офицер объявил вызов: его юнит не делает Wild Charge / Ordered activation в этой фазе. */
  challengeIssuedThisPhase?: boolean;
  cumulativeCasualties: number;
  pendingEvadeCasualties?: number;
  fireArcDegrees?: number;
};

export type Officer = {
  id: string;
  name: string;
  player: Player;
  unitId: string;
  honour: number;
  background: string;
  traits: string[];
  alive: boolean;
  wavering: boolean;
  captured?: boolean;
  rank?: string;
};

export type OfficerInjuryDef = {
  dice: number;
  id: string;
  name: string;
  effect: string;
  honourDelta: number;
  dead: boolean;
  wounded: boolean;
  captured: boolean;
  traitLoss: boolean;
};

export type TerrainPiece = {
  id: string;
  shape: TerrainShape;
  categories: TerrainCategory[];
};

export type LogKind =
  | 'activation'
  | 'shoot'
  | 'attack'
  | 'morale'
  | 'rally'
  | 'move'
  | 'dice'
  | 'event'
  | 'honour';

export type LogEntry = {
  turn: number;
  phase: Phase;
  kind: LogKind;
  unitId?: string;
  dice: number[];
  modifier?: number;
  total?: number;
  target?: number;
  result: string;
};

export type SpecialOrder = {
  text: string;
  value: number;
  done: boolean | null;
};

export type GameState = {
  mission: 'A';
  scenarioFlags: { post1678: boolean };
  turn: number;
  activePlayer: Player;
  phase: Phase;
  units: Unit[];
  officers: Record<Player, Officer>;
  terrain: TerrainPiece[];
  rngSeed: number;
  log: LogEntry[];
  honour: Record<Player, number>;
  specialOrders: Record<Player, SpecialOrder[]>;
  flags: {
    challengeUsed: Record<Player, boolean>;
    doubleOneRemovalUsed: Record<Player, boolean>;
    doubleSixReinforcementUsed: Record<Player, boolean>;
    finalTurn: boolean;
  };
  ended: boolean;
};

export type UnitProfile = {
  type: UnitType;
  name: string;
  points: number;
  models: number;
  baseRadius: number;
  crew?: number;
  guns?: number;
  attack: number | null;
  move: number;
  shoot: number | null;
  morale: number;
  stamina: number;
  attackValue: number | null;
  defenceValue: number;
  shootValue: number | null;
  range: number | null;
  maxMovement: number;
  specialRules: string[];
};

export type UpgradeDef = {
  id: string;
  cost: number;
  appliesTo: UnitType[];
  effects: Record<string, string | number | boolean>;
};

export type DoubleEffect = {
  effect: string;
  text: string;
  amount?: number;
  points?: number;
  minPoints?: number;
  oncePerGame?: boolean;
};

export type DoubleTableRow = {
  roll: number;
  doubleOne: DoubleEffect;
  doubleSix: DoubleEffect;
};

export type BackgroundDef = {
  dice: number;
  id: string;
  name: string;
  honour: number;
  effect: string;
};

export type TraitDef = {
  dice: number;
  id: string;
  name: string;
  effect: string;
};

export type TestResult = {
  success: boolean;
  dice: number[];
  total: number;
  target: number;
  doubles: 1 | 6 | null;
};

export type CompanyEntry = {
  type: UnitType;
  upgrades: string[];
  label?: string;
};

export type CompanyValidation = {
  valid: boolean;
  errors: string[];
};

export type OfficerDraft = {
  name: string;
  background: string;
  traits: string[];
};

export type CompanyDraft = {
  entries: CompanyEntry[];
  officer: OfficerDraft;
};

export type SetupDraft = {
  seed: number;
  attacker: Player;
  post1678: boolean;
  companies: Record<Player, CompanyDraft>;
  terrain: TerrainPiece[];
  specialOrders: Record<Player, SpecialOrder[]>;
  deployment: Record<Player, { x: number; y: number }[][]>;
};
