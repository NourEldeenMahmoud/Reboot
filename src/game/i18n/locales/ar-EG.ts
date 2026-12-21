import type { TranslationDict } from '../types';
import { arEgContent } from './ar-EG/content';
import { arEgUi } from './ar-EG/ui';

export const arEG: TranslationDict = {
  ...arEgUi,
  ...arEgContent,
};
