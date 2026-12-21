import type { TranslationDict } from '../types';
import { enContent } from './en/content';
import { enUi } from './en/ui';

export const en: TranslationDict = {
  ...enUi,
  ...enContent,
};
