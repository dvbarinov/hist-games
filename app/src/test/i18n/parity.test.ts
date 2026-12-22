import { describe, expect, it } from 'vitest';
import { dictionaries, translate, type Lang, type MessageKey } from '../../i18n';
import { localizeDoubleText, translateText } from '../../i18n/text';

const paramNames = (template: string) =>
  [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('RU/EN i18n parity', () => {
  it('содержит одинаковые ключи и непустые строки в обоих словарях', () => {
    const ruKeys = Object.keys(dictionaries.ru).sort();
    const enKeys = Object.keys(dictionaries.en).sort();
    expect(enKeys).toEqual(ruKeys);
    for (const key of ruKeys as MessageKey[]) {
      expect(dictionaries.ru[key].trim().length).toBeGreaterThan(0);
      expect(dictionaries.en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('совпадает набор подстановок в каждом сообщении RU и EN', () => {
    for (const key of Object.keys(dictionaries.ru) as MessageKey[]) {
      expect(paramNames(dictionaries.en[key]), key).toEqual(paramNames(dictionaries.ru[key]));
    }
  });

  it('подставляет параметры и не оставляет неизвестных плейсхолдеров', () => {
    expect(translate('ru', 'table.headerLine', {
      turn: 3,
      player: 'Игрок B',
      battle: 2,
      honourA: 5,
      honourB: 1,
    })).toContain('Ход 3 · активен Игрок B · Бой 2 · Honour A:5 B:1');
    expect(translate('en', 'table.headerLine', {
      turn: 3,
      player: 'Player B',
      battle: 2,
      honourA: 5,
      honourB: 1,
    })).toContain('Turn 3 · active Player B · Battle 2 · Honour A:5 B:1');
    expect(translate('ru', 'end.score', { scoreA: 4, scoreB: 2 })).toBe('Очки разгрома: A 4 — B 2');
  });

  it('переводит канонические сообщения движка и данных в обе стороны', () => {
    const cases: [string, string][] = [
      ['Game started · Mission A: Gå På!', 'Игра началась · Миссия A: Gå På!'],
      ['Target not in contact (2.4" edge gap, need contact)', 'Цель не в контакте (зазор 2.4", нужен контакт)'],
      ['Coward’s Death', 'Позорная смерть'],
      ['Too close to an enemy (minimum 3", contact only via Attack)',
        'Слишком близко к врагу (минимум 3", контакт только атакой)'],
      ['End roll 5 > 2 living units', 'Бросок конца 5 > 2 живых юнитов'],
      ['Officer A — Officer killed', 'Офицер A — Офицер убит'],
    ];
    for (const [enText, ruText] of cases) {
      expect(translateText(ruText, 'en'), ruText).toBe(enText);
      expect(translateText(enText, 'ru'), enText).toBe(ruText);
    }
  });

  it('переводит текст таблицы даблов и сохраняет неизвестные строки', () => {
    expect(localizeDoubleText('Юнит автоматически Wavering', 'en')).toBe('Unit automatically becomes Wavering');
    expect(localizeDoubleText('Unit automatically becomes Wavering', 'ru')).toBe('Юнит автоматически Wavering');
    expect(translateText('неизвестная строка', 'en')).toBe('неизвестная строка');
  });

  it('имеет переводы для всех фаз и типов записей лога', () => {
    const phases: Lang[] = ['ru', 'en'];
    for (const lang of phases) {
      for (const phase of ['challenge', 'rally', 'wildCharge', 'ordered', 'reaction', 'resolve', 'end']) {
        expect(translate(lang, `phase.${phase}` as MessageKey)).toBeTruthy();
      }
      for (const kind of ['activation', 'shoot', 'attack', 'morale', 'rally', 'move', 'dice', 'event', 'honour']) {
        expect(translate(lang, `table.logKind.${kind}` as MessageKey)).toBeTruthy();
      }
    }
  });
});
