import { describe, expect, it } from 'vitest';
import { CAST } from '../../src/game/content/cast';
import { BUILDING_IF_STOPPED } from '../../src/game/content/campPages';
import { TOOL_GROUP_LABEL, TOOLBOX } from '../../src/game/content/toolbox';
import { en } from '../../src/game/i18n/locales/en';
import { BUILDING_DEFS, PROFESSION_META } from '../../src/game/sim/defs';
import { TEXT_LESSONS } from '../../src/game/ui/concepts/lessons';

/**
 * The English in the game's code is the source of truth. An `en` entry that no longer matches it
 * means the Arabic next to it was translated from an old text, so it has to be reviewed.
 */
describe('dictionary entries match the English in the code', () => {
  const pairs: Array<[string, string | undefined]> = [
    ...Object.entries(CAST).map(([k, c]): [string, string] => [`cast.${k}.name`, c.name]),
    ...Object.entries(BUILDING_DEFS).flatMap(([k, d]): Array<[string, string]> => [
      [`building.${k}.label`, d.label],
      [`building.${k}.io.outputs`, d.io.outputs],
    ]),
    ...Object.entries(PROFESSION_META).flatMap(([k, m]): Array<[string, string]> => [
      [`profession.${k}.label`, m.label],
      [`profession.${k}.roleDesc`, m.roleDesc],
    ]),
    ...Object.entries(TOOL_GROUP_LABEL).map(([k, v]): [string, string] => [`toolbox.group.${k}`, v]),
    ...TOOLBOX.map((i): [string, string] => [`toolbox.item.${i.id}.meaning`, i.meaning]),
    ...Object.entries(BUILDING_IF_STOPPED).map(([k, v]): [string, string] => [`campPage.${k}.ifStopped`, v]),
    ...Object.entries(TEXT_LESSONS).flatMap(([k, l]): Array<[string, string | undefined]> => [
      [`lessons.text.${k}.why`, l.why],
      [`lessons.text.${k}.fix`, l.fix],
      [`lessons.text.${k}.watch`, l.watch],
      [`lessons.text.${k}.finishedQuote`, l.finishedQuote],
    ]),
  ];

  it('has a matching entry for every source text', () => {
    const wrong = pairs
      .filter(([, source]) => source !== undefined)
      .filter(([key, source]) => en[key] !== source)
      .map(([key, source]) => `${key}\n  code: ${source}\n  dict: ${String(en[key])}`);
    expect(wrong.join('\n')).toBe('');
  });
});
