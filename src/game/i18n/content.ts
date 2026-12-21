import type { LibraryCategory } from '../content/library';
import type { ChapterId } from '../session';
import type { BuildingType } from '../sim/defs';
import { hasTranslation, t } from './index';

export function missionAct(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.act`, undefined, fallback);
}

export function missionTitle(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.title`, undefined, fallback);
}

export function missionPitch(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.pitch`, undefined, fallback);
}

export function missionBriefProblem(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.brief.problem`, undefined, fallback);
}

export function missionBriefGoal(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.brief.goal`, undefined, fallback);
}

export function missionBriefLearn(missionId: string, fallback: string): string {
  return t(`mission.${missionId}.brief.learn`, undefined, fallback);
}

export function missionIntroText(missionId: string, index: number, fallback: string): string {
  return t(`mission.${missionId}.intro.${index}`, undefined, fallback);
}

export function missionOutroText(missionId: string, index: number, fallback: string): string {
  return t(`mission.${missionId}.outro.${index}`, undefined, fallback);
}

export function objectiveText(objectiveId: string, fallback: string): string {
  return t(`mission.obj.${objectiveId}.text`, undefined, fallback);
}

export function objectiveHowTo(objectiveId: string, fallback: string): string {
  if (!fallback) return '';
  const howToKey = `mission.obj.${objectiveId}.howTo`;
  if (hasTranslation(howToKey)) return t(howToKey, undefined, fallback);
  return t(`mission.obj.${objectiveId}.hint.0`, undefined, fallback);
}

export function objectiveHint(objectiveId: string, index: number, fallback: string): string {
  return t(`mission.obj.${objectiveId}.hint.${index}`, undefined, fallback);
}

export function objectiveActionLabel(objectiveId: string, fallback: string): string {
  return t(`mission.obj.${objectiveId}.actionLabel`, undefined, fallback);
}

export function requestTitle(requestId: string, fallback: string): string {
  return t(`request.${requestId}.title`, undefined, fallback);
}

export function requestText(requestId: string, fallback: string): string {
  return t(`request.${requestId}.text`, undefined, fallback);
}

export function requestReward(requestId: string, fallback: string): string {
  return t(`request.${requestId}.reward`, undefined, fallback);
}

export function libraryCategoryLabel(category: LibraryCategory, fallback: string): string {
  return t(`library.category.${category}`, undefined, fallback);
}

export function libraryTitle(entryId: string, fallback: string): string {
  return t(`library.${entryId}.title`, undefined, fallback);
}

export function librarySummary(entryId: string, fallback: string): string {
  return t(`library.${entryId}.summary`, undefined, fallback);
}

export function libraryWhen(entryId: string, fallback: string): string {
  return t(`library.${entryId}.when`, undefined, fallback);
}

export function librarySource(entryId: string, fallback: string): string {
  return t(`library.${entryId}.source`, undefined, fallback);
}

export function libraryBody(entryId: string, index: number, fallback: string): string {
  return t(`library.${entryId}.body.${index}`, undefined, fallback);
}

export function libraryExampleLabel(entryId: string, index: number, fallback: string): string {
  return t(`library.${entryId}.ex.${index}`, undefined, fallback);
}

export function libraryMistake(entryId: string, index: number, fallback: string): string {
  return t(`library.${entryId}.mistake.${index}`, undefined, fallback);
}

export function libraryMoreTitle(entryId: string, fallback: string): string {
  return t(`library.${entryId}.more.title`, undefined, fallback);
}

export function libraryMoreBody(entryId: string, index: number, fallback: string): string {
  return t(`library.${entryId}.more.body.${index}`, undefined, fallback);
}

export function libraryMoreExampleLabel(entryId: string, index: number, fallback: string): string {
  return t(`library.${entryId}.more.ex.${index}`, undefined, fallback);
}

export function campBuildingIfStopped(type: BuildingType, fallback: string): string {
  return t(`campPage.${type}.ifStopped`, undefined, fallback);
}

export function secondExampleLabel(entryId: string, fallback: string): string {
  return t(`codeExplainer.second.${entryId}.label`, undefined, fallback);
}

export function buildOnFromLabel(entryId: string, fallback: string): string {
  return t(`codeExplainer.buildOn.${entryId}.fromLabel`, undefined, fallback);
}

export function buildOnTip(entryId: string, fallback: string): string {
  return t(`codeExplainer.buildOn.${entryId}.tip`, undefined, fallback);
}

export function buildOnWatchOut(entryId: string, fallback: string): string {
  return t(`codeExplainer.buildOn.${entryId}.watchOut`, undefined, fallback);
}

export function chapterPresetLabel(id: ChapterId, fallback: string): string {
  return t(`chapterPreset.${id}.label`, undefined, fallback);
}

export function chapterPresetDesc(id: ChapterId, fallback: string): string {
  return t(`chapterPreset.${id}.desc`, undefined, fallback);
}
