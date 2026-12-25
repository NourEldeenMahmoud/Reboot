import { describe, expect, it } from 'vitest';
import {
  CYBER_INCIDENT_ORDER,
  CYBER_INCIDENTS,
  evaluateCyberFix,
  pickCyberReaction,
  protectionTierForSolved,
} from '../../src/game/cyber/cyberDefense';

describe('REBOOT Cyber Defense System', () => {
  it('rejects broken starter code and accepts valid EN & AR fixes across all 6 incidents', () => {
    for (const id of CYBER_INCIDENT_ORDER) {
      const spec = CYBER_INCIDENTS[id];
      expect(evaluateCyberFix(id, spec.brokenCode).ok).toBe(false);
      expect(evaluateCyberFix(id, spec.suggestedFix).ok).toBe(true);
    }

    // Alternative Arabic solutions
    expect(evaluateCyberFix('impostor-device', 'لو موثوق:\n    اسمح\nوإلا:\n    امنع').ok).toBe(true);
    expect(evaluateCyberFix('signal-spoofing', 'لو مصدر صحيح:\n    نفذ\nوإلا:\n    ارفض').ok).toBe(true);
    expect(evaluateCyberFix('data-tampering', 'لو مسجل != فعلي:\n    صحح').ok).toBe(true);
    expect(evaluateCyberFix('remote-takeover', 'لو تحكم غريب:\n    اعزل').ok).toBe(true);
    expect(evaluateCyberFix('corrupted-network', 'لكل عقدة:\n    لو مصاب:\n        اعزل\n    وإلا:\n        افحص').ok).toBe(true);
    expect(evaluateCyberFix('replay-attack', 'لو مكرر في سجل:\n    ارفض').ok).toBe(true);
  });

  it('progresses protection tiers from 1 to 4 as incidents are resolved', () => {
    expect(protectionTierForSolved(0)).toBe(1);
    expect(protectionTierForSolved(1)).toBe(2);
    expect(protectionTierForSolved(3)).toBe(3);
    expect(protectionTierForSolved(5)).toBe(4);
  });

  it('cycles non-repeating settler reactions', () => {
    const a = pickCyberReaction('problem');
    const b = pickCyberReaction('problem');
    expect(a).not.toBe(b);
  });
});
