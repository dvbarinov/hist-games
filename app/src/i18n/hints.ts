import { getProfile, getUpgrade } from '../engine';
import type { GameState, Unit } from '../engine';
import { translate, type Lang, type MessageKey } from './index';
import { translateText } from './text';

export type Hint = {
  id: string;
  tone: 'action' | 'warning' | 'info';
  text: string;
};

export type HintContext = {
  state: GameState;
  selectedUnitId: string | null;
  selectedTargetId: string | null;
  pendingAttack: { defenderId: string } | null;
  pendingChallenge: { challenger: 0 | 1 } | null;
  bonusAttackUnitId: string | null;
};

const SPECIAL_RULES_RU: Record<string, string> = {
  'Counter-charge': 'Counter-charge (ответный рывок)',
  'Counter-charge vs Foot': 'Counter-charge против пехоты',
  Caracole: 'Caracole (полуоборот)',
  Skirmish: 'Skirmish (перестрелка)',
  Evade: 'Evade (уклонение)',
  Ferocious: 'Ferocious (ярость)',
  'Close Order': 'Close Order (плотный строй)',
  'First Salvo': 'First Salvo (первый залп)',
  'Hard to Target': 'Hard to Target (трудно поразить)',
  'Fleet Footed': 'Fleet Footed (быстроногие)',
  'Wild Charge': 'Wild Charge (дикий рывок)',
  '90-degree fire arc': 'Сектор обстрела 90°',
  'Crew casualties': 'Потери расчёта',
};

function ruleLabel(rule: string, lang: Lang): string {
  return lang === 'ru' ? (SPECIAL_RULES_RU[rule] ?? translateText(rule, 'ru')) : rule;
}

const RULE_SECTIONS: { key: MessageKey; body: MessageKey }[] = [
  { key: 'rules.phaseTitle', body: 'rules.phaseBody' },
  { key: 'rules.activationTitle', body: 'rules.activationBody' },
  { key: 'rules.doublesTitle', body: 'rules.doublesBody' },
  { key: 'rules.halfTitle', body: 'rules.halfBody' },
  { key: 'rules.salvoTitle', body: 'rules.salvoBody' },
  { key: 'rules.shootTitle', body: 'rules.shootBody' },
  { key: 'rules.attackTitle', body: 'rules.attackBody' },
  { key: 'rules.reactionsTitle', body: 'rules.reactionsBody' },
  { key: 'rules.challengeTitle', body: 'rules.challengeBody' },
  { key: 'rules.wildChargeTitle', body: 'rules.wildChargeBody' },
  { key: 'rules.moraleTitle', body: 'rules.moraleBody' },
  { key: 'rules.closeOrderTitle', body: 'rules.closeOrderBody' },
  { key: 'rules.terrainTitle', body: 'rules.terrainBody' },
  { key: 'rules.officerTitle', body: 'rules.officerBody' },
  { key: 'rules.missionTitle', body: 'rules.missionBody' },
];

export function getRuleSections(lang: Lang): { title: string; body: string }[] {
  return RULE_SECTIONS.map(({ key, body }) => ({
    title: translate(lang, key),
    body: translate(lang, body),
  }));
}

/** Контекстные подсказки по текущему состоянию стола, от самой срочной к общей. */
export function getContextualHints(ctx: HintContext, lang: Lang): Hint[] {
  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);
  const hints: Hint[] = [];
  const { state } = ctx;

  if (ctx.pendingChallenge) {
    hints.push({ id: 'challenge', tone: 'warning', text: t('hints.pendingChallenge') });
  }
  if (ctx.pendingAttack) {
    hints.push({ id: 'attack', tone: 'warning', text: t('hints.pendingAttack') });
  }
  if (ctx.bonusAttackUnitId) {
    hints.push({ id: 'bonus', tone: 'warning', text: t('hints.bonusAttack') });
  }

  const selected = state.units.find((u) => u.id === ctx.selectedUnitId) ?? null;
  if (selected) {
    if (selected.wavering) {
      hints.push({ id: 'wavering', tone: 'warning', text: t('hints.wavering') });
    } else if (selected.challengeIssuedThisPhase) {
      hints.push({ id: 'challengeBlocked', tone: 'warning', text: t('hints.challengeUnitBlocked') });
    } else if (selected.wildChargeFailedThisPhase) {
      hints.push({ id: 'wildChargeFailed', tone: 'warning', text: t('hints.failedWildCharge') });
    } else if (selected.activatedThisPhase) {
      hints.push({ id: 'activated', tone: 'info', text: t('hints.activated') });
    }
    if (selected.models.length > 0 && !ctx.pendingAttack && !ctx.pendingChallenge) {
      const profile = getProfile(selected.type);
      const rules = profile.specialRules.map((rule) => ruleLabel(rule, lang)).join(', ');
      hints.push({
        id: 'unitRules',
        tone: 'info',
        text: t('hints.unitRules', { rules: rules || t('common.none') }),
      });
      if (selected.upgrades.length > 0) {
        const upgrades = selected.upgrades
          .map((id) => {
            const def = getUpgrade(id);
            return def ? `${id} (${def.cost >= 0 ? `+${def.cost}` : def.cost})` : id;
          })
          .join(', ');
        hints.push({ id: 'unitUpgrades', tone: 'info', text: t('hints.unitUpgrades', { upgrades }) });
      }
      hints.push({
        id: 'firstSalvo',
        tone: 'info',
        text: t('hints.firstSalvoStatus', { status: selected.firstSalvoUsed ? t('common.no') : t('common.yes') }),
      });
      if (!ctx.selectedTargetId) {
        hints.push({ id: 'selectTarget', tone: 'action', text: t('hints.selectTarget') });
      } else {
        hints.push({ id: 'ready', tone: 'action', text: t('hints.ready') });
      }
    }
  } else {
    hints.push({ id: 'noSelection', tone: 'action', text: t('hints.noSelection') });
  }

  const officer = state.officers[state.activePlayer];
  if (officer.alive && !officer.wavering && !officer.captured) {
    hints.push({ id: 'officerBonus', tone: 'info', text: t('hints.officerBonus') });
  }

  const phaseHints: Record<GameState['phase'], MessageKey> = {
    challenge: 'rules.challengeBody',
    rally: 'hints.wavering',
    wildCharge: 'rules.wildChargeBody',
    ordered: 'hints.phaseOrder',
    reaction: 'hints.pendingAttack',
    resolve: 'hints.pendingAttack',
    end: 'hints.missionEnd',
  };
  hints.push({ id: 'phase', tone: 'info', text: t(phaseHints[state.phase]) });
  hints.push({ id: 'ruler', tone: 'info', text: t('hints.rulerHint') });
  hints.push({ id: 'terrain', tone: 'info', text: t('hints.terrainHint') });
  hints.push({ id: 'mission', tone: 'info', text: t('hints.missionEnd') });
  hints.push({ id: 'gate', tone: 'info', text: t('hints.gateHint') });

  // Убираем дубликаты текста, сохраняя приоритет.
  const seen = new Set<string>();
  return hints.filter((hint) => {
    if (seen.has(hint.text)) return false;
    seen.add(hint.text);
    return true;
  });
}

export function unitSummary(unit: Unit, lang: Lang): string {
  const profile = getProfile(unit.type);
  const rules = profile.specialRules.map((rule) => ruleLabel(rule, lang)).join(', ');
  return `${unit.label ?? profile.name}: ${rules || translate(lang, 'common.none')}`;
}
