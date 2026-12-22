import type { Lang } from '../i18n';
import type {
  CampaignState,
  GameStore,
  PendingAttack,
  PendingChallenge,
  Screen,
  TableUi,
} from './gameStore';
import type { GameState, SetupDraft } from '../engine';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'pikemans-lament.save';
export const LANG_KEY = 'pikemans-lament.lang';

export type SaveSnapshot = {
  version: typeof SAVE_VERSION;
  savedAt: string;
  screen: Screen;
  lang: Lang;
  setup: SetupDraft;
  state: GameState;
  ui: TableUi;
  campaign: CampaignState;
  pendingAttack: PendingAttack | null;
  bonusAttackUnitId: string | null;
  pendingChallenge: PendingChallenge;
  /** Состояние детерминированного RNG, чтобы продолжить серию бросков. */
  rngState: number;
};

export function snapshotFromStore(s: GameStore, rngState: number): SaveSnapshot {
  return {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    screen: s.screen,
    lang: s.lang,
    setup: s.setup,
    state: s.state,
    ui: s.ui,
    campaign: s.campaign,
    pendingAttack: s.pendingAttack,
    bonusAttackUnitId: s.bonusAttackUnitId,
    pendingChallenge: s.pendingChallenge,
    rngState,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Проверяет версию и минимальную структуру; несовместимые или битые сохранения Отклоняются. */
export function isSaveSnapshot(value: unknown): value is SaveSnapshot {
  if (!isObject(value)) return false;
  if (value.version !== SAVE_VERSION) return false;
  if (typeof value.savedAt !== 'string') return false;
  if (value.screen !== 'setup' && value.screen !== 'table' && value.screen !== 'end') return false;
  if (value.lang !== 'ru' && value.lang !== 'en') return false;
  if (typeof value.rngState !== 'number') return false;
  if (!isObject(value.setup) || !isObject(value.setup.companies)) return false;
  if (!isObject(value.state) || !Array.isArray(value.state.units) || !Array.isArray(value.state.log)) return false;
  if (!isObject(value.state.officers) || !isObject(value.state.flags)) return false;
  if (!isObject(value.campaign) || !Array.isArray(value.campaign.history)) return false;
  return true;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function saveSnapshot(snapshot: SaveSnapshot): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadSnapshot(): SaveSnapshot | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSaveSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function hasSaveSnapshot(): boolean {
  return loadSnapshot() !== null;
}

export function clearSaveSnapshot(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    // Игнорируем недоступное хранилище.
  }
}

export function loadSavedLang(): Lang | null {
  const store = storage();
  if (!store) return null;
  try {
    const value = store.getItem(LANG_KEY);
    return value === 'ru' || value === 'en' ? value : null;
  } catch {
    return null;
  }
}

export function saveLang(lang: Lang): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(LANG_KEY, lang);
  } catch {
    // Игнорируем недоступное хранилище.
  }
}
