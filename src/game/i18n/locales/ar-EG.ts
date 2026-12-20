import type { TranslationDict } from '../types';
import { arEgContent } from './ar-EG/content';
import { arEgLibrary } from './ar-EG/library';
import { arEgMissions } from './ar-EG/missions';
import { arEgUi } from './ar-EG/ui';

export const arEG: TranslationDict = {
  ...arEgUi,
  ...arEgContent,
  ...arEgLibrary,
  ...arEgMissions,
};
