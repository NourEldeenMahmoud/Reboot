import { describe, expect, it } from 'vitest';
import {
  canSpawnIncident,
  evaluateIncidentCode,
  INCIDENTS,
  pickSettlerReaction,
} from '../../src/game/incidents/incidents';

describe('World Incidents (Simplified Debugging Plan)', () => {
  it('validates Runaway Irrigation with any valid EN or AR conditional + stop/limit solution', () => {
    expect(evaluateIncidentCode('runaway-irrigation', INCIDENTS['runaway-irrigation'].brokenCode).ok).toBe(false);
    expect(evaluateIncidentCode('runaway-irrigation', INCIDENTS['runaway-irrigation'].suggestedFix).ok).toBe(true);
    expect(evaluateIncidentCode('runaway-irrigation', 'if moisture >= 100:\n    stop').ok).toBe(true);
    expect(evaluateIncidentCode('runaway-irrigation', 'لو رطوبة 100:\n    توقف').ok).toBe(true);
  });

  it('validates Unauthorized Access with any valid authorization guard', () => {
    expect(evaluateIncidentCode('unauthorized-access', INCIDENTS['unauthorized-access'].brokenCode).ok).toBe(false);
    expect(evaluateIncidentCode('unauthorized-access', INCIDENTS['unauthorized-access'].suggestedFix).ok).toBe(true);
    expect(evaluateIncidentCode('unauthorized-access', 'if trusted:\n    open\nelse:\n    deny').ok).toBe(true);
  });

  it('validates Signal Intrusion with any valid source/checksum check', () => {
    expect(evaluateIncidentCode('signal-intrusion', INCIDENTS['signal-intrusion'].brokenCode).ok).toBe(false);
    expect(evaluateIncidentCode('signal-intrusion', INCIDENTS['signal-intrusion'].suggestedFix).ok).toBe(true);
    expect(evaluateIncidentCode('signal-intrusion', 'if sender is valid:\n    run cmd\nelse:\n    reject').ok).toBe(true);
  });

  it('never spawns incidents during mini-games, cinematics, modals, or another active incident', () => {
    const base = {
      screen: 'game',
      minigame: null,
      cinematic: null,
      onboardingOpen: false,
      briefOpen: false,
      chapterComplete: null,
      activeIncident: null,
    };
    expect(canSpawnIncident(base)).toBe(true);
    expect(canSpawnIncident({ ...base, minigame: 'scrap' })).toBe(false);
    expect(canSpawnIncident({ ...base, activeIncident: 'runaway-irrigation' })).toBe(false);
    expect(canSpawnIncident({ ...base, onboardingOpen: true })).toBe(false);
    expect(canSpawnIncident({ ...base, screen: 'title' })).toBe(false);
  });

  it('cycles non-repeating settler reactions', () => {
    const a = pickSettlerReaction('runaway-irrigation', 'problem');
    const b = pickSettlerReaction('runaway-irrigation', 'problem');
    expect(a).not.toBe(b);
  });
});
