import { en } from './en';
import { ru } from './ru';

export type Lang = 'ru' | 'en';
export type MessageKey = keyof typeof ru;
export type MessageParams = Record<string, string | number>;

export const dictionaries = { ru, en };

export function translate(lang: Lang, key: MessageKey, params?: MessageParams): string {
  const template: string = dictionaries[lang][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
