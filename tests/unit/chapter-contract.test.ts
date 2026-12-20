import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/game/content/missions';
import { OBJECTIVE_SPECS, objectiveSpec, ordersTask, pilotTask } from '../../src/game/learningPath';

// Explicitly account for world interactions, even when the HUD has no highlight.
const worldOnly: Record<string, string> = {
  '1/gather-hub': 'Collect resources',
  '1/boot-hub': 'Boot sequence mini-game',
  '2/gather-gen': 'Collect resources',
  '2/start-gen': 'Generator mini-game',
  '3/stop': 'Stop the runaway hauler',
  '3/repair': 'Repair the hauler',
  '6/fix-cart2': 'Use the repair kit',
  'logs/open-report': 'Inspect the report',
  'radio/build-comms': 'Build the tower',
  'radio/nadia-dawn': 'Wait for arrival',
  'explore/build-truck': 'Build the scout vehicle',
};

// Existing gaps only. Remove these as the corresponding editors ship.
const pendingEditors = new Set(['6/program-workshop', 'logs/log-machine', 'logs/log-building']);
const presentationOnly = new Set(['5/night-lamp', 'radio/decode-radio']);

describe('campaign learning contract (see docs/chapter-authoring.md)', () => {
  it('keeps mission, objective and learning registry IDs unambiguous', () => {
    const chapters = MISSIONS.map((m) => m.id);
    expect(new Set(chapters).size).toBe(chapters.length);
    const ids = MISSIONS.flatMap((m) => m.objectives.map((o) => o.id));
    expect(new Set(ids).size).toBe(ids.length);
    const specs = OBJECTIVE_SPECS.map((s) => s.id);
    expect(new Set(specs).size).toBe(specs.length);
    const keys = MISSIONS.flatMap((m) => m.objectives.map((o) => m.id + '/' + o.id));
    for (const key of [
      ...OBJECTIVE_SPECS.map((s) => s.chapter + '/' + s.id),
      ...Object.keys(worldOnly),
      ...pendingEditors,
      ...presentationOnly,
    ]) {
      expect(keys, 'Stale chapter registration: ' + key).toContain(key);
    }
  });

  for (const mission of MISSIONS) {
    it('classifies every objective in ' + mission.id + ' and routes programming tasks', () => {
      expect(mission.objectives.length).toBeGreaterThan(0);
      for (const obj of mission.objectives) {
        const key = mission.id + '/' + obj.id;
        const spec = objectiveSpec(obj.id);
        if (worldOnly[key] || pendingEditors.has(key)) {
          expect(spec, key + ' now has a spec, remove the old classification').toBeUndefined();
          if (worldOnly[key]) expect(obj.highlight, key).not.toBe('code');
          continue;
        }
        expect(spec, key + ' needs a learning route. See docs/chapter-authoring.md').toBeDefined();
        expect(spec?.chapter, key).toBe(mission.id);
        if (presentationOnly.has(key)) continue;
        const routes = [pilotTask(mission.id, obj.id), ordersTask(mission.id, obj.id)];
        expect(routes.filter(Boolean), key + ' needs exactly one active editor route').toEqual([obj.id]);
      }
    });
  }
});
