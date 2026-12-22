import { beforeEach, describe, expect, it } from 'vitest';
import { getContextualHints, getRuleSections, type HintContext } from '../../i18n/hints';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/gameStore';

function gameState() {
  useGameStore.getState().reset(1);
  useGameStore.getState().startGame();
  return useGameStore.getState().state;
}

function ctx(overrides: Partial<HintContext> = {}): HintContext {
  return {
    state: gameState(),
    selectedUnitId: null,
    selectedTargetId: null,
    pendingAttack: null,
    pendingChallenge: null,
    bonusAttackUnitId: null,
    ...overrides,
  };
}

describe('M5 contextual hints', () => {
  beforeEach(() => {
    useGameStore.getState().reset(1);
  });

  it('подсказывает выбрать юнит, когда ничего не выбрано', () => {
    for (const lang of ['ru', 'en'] as const) {
      const hints = getContextualHints(ctx(), lang);
      expect(hints[0].id).toBe('noSelection');
      expect(hints[0].text).toBe(translate(lang, 'hints.noSelection'));
      expect(hints.some((h) => h.id === 'phase')).toBe(true);
      expect(hints.some((h) => h.id === 'mission')).toBe(true);
    }
  });

  it('выводит срочные подсказки при ожидании вызова, окне реакций и бонусном Attack', () => {
    const base = ctx({
      pendingChallenge: { challenger: 0 },
      pendingAttack: { defenderId: 'p1-u1' },
      bonusAttackUnitId: 'p0-u1',
    });
    const ids = getContextualHints(base, 'en').map((h) => h.id);
    expect(ids.slice(0, 3)).toEqual(['challenge', 'attack', 'bonus']);
    expect(getContextualHints(base, 'ru').every((h) => h.text.length > 0)).toBe(true);
  });

  it('учитывает блокирующие состояния выбранного юнита', () => {
    const state = gameState();
    state.units[0].wavering = true;
    expect(getContextualHints(ctx({ state, selectedUnitId: state.units[0].id }), 'ru')
      .some((h) => h.id === 'wavering')).toBe(true);

    state.units[0].wavering = false;
    state.units[0].wildChargeFailedThisPhase = true;
    expect(getContextualHints(ctx({ state, selectedUnitId: state.units[0].id }), 'en')
      .some((h) => h.id === 'wildChargeFailed')).toBe(true);

    state.units[0].wildChargeFailedThisPhase = false;
    state.units[0].challengeIssuedThisPhase = true;
    expect(getContextualHints(ctx({ state, selectedUnitId: state.units[0].id }), 'ru')
      .some((h) => h.id === 'challengeBlocked')).toBe(true);
  });

  it('предлагает выбрать цель и показывает правила юнита', () => {
    const state = gameState();
    const unitId = state.units[0].id;
    const withoutTarget = getContextualHints(ctx({ state, selectedUnitId: unitId }), 'ru');
    expect(withoutTarget.some((h) => h.id === 'selectTarget')).toBe(true);
    expect(withoutTarget.some((h) => h.id === 'unitRules')).toBe(true);
    expect(withoutTarget.some((h) => h.id === 'firstSalvo')).toBe(true);

    const withTarget = getContextualHints(ctx({ state, selectedUnitId: unitId, selectedTargetId: state.units[1].id }), 'ru');
    expect(withTarget.some((h) => h.id === 'selectTarget')).toBe(false);
    expect(withTarget.some((h) => h.id === 'ready')).toBe(true);
  });

  it('даёт полный набор разделов шпаргалки на обоих языках', () => {
    expect(getRuleSections('ru')).toHaveLength(15);
    expect(getRuleSections('en')).toHaveLength(15);
    const ruTitles = getRuleSections('ru').map((s) => s.title);
    const enTitles = getRuleSections('en').map((s) => s.title);
    expect(ruTitles).not.toEqual(enTitles);
    expect(getRuleSections('en').every((s) => s.body.length > 20)).toBe(true);
  });
});
