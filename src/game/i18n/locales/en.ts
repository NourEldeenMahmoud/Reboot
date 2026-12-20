import type { TranslationDict } from '../types';
import { enContent } from './en/content';
import { enLibrary } from './en/library';
import { enMissions } from './en/missions';
import { enUi } from './en/ui';

export const en: TranslationDict = {
  ...enUi,
  ...enContent,
  ...enLibrary,
  ...enMissions,
};
