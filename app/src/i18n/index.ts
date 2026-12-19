import { en } from './en';
import { ru } from './ru';

export type Lang = 'ru' | 'en';
export type MessageKey = keyof typeof ru;

export const dictionaries = { ru, en };

export function translate(lang: Lang, key: MessageKey): string {
  return dictionaries[lang][key];
}
