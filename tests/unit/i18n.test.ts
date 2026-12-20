import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  detectInitialLocale,
  getLocale,
  getLocaleOption,
  isRtl,
  isValidLocale,
  setLocale,
  t,
  tc,
  tp,
  registerTranslations,
} from '../../src/game/i18n';
import { en } from '../../src/game/i18n/locales/en';
import { ar } from '../../src/game/i18n/locales/ar';
import { arEG } from '../../src/game/i18n/locales/ar-EG';
import { LOCALE_OPTIONS, type TranslationValue } from '../../src/game/i18n/types';
import { useGame } from '../../src/game/store';

function extractPlaceholders(val: TranslationValue): Set<string> {
  const vars = new Set<string>();
  const collect = (str: string) => {
    for (const m of str.matchAll(/\{(\w+)\}/g)) vars.add(m[1]);
  };
  if (typeof val === 'string') {
    collect(val);
  } else {
    for (const s of Object.values(val)) {
      if (typeof s === 'string') collect(s);
    }
  }
  return vars;
}

describe('i18n translation dictionaries', () => {
  const enKeys = Object.keys(en);
  const arKeys = Object.keys(ar);
  const arEgKeys = Object.keys(arEG);

  it('has identical key sets across en, ar, and ar-EG', () => {
    const missingInAr = enKeys.filter((k) => !(k in ar));
    const missingInArEg = enKeys.filter((k) => !(k in arEG));
    const extraInAr = arKeys.filter((k) => !(k in en));
    const extraInArEg = arEgKeys.filter((k) => !(k in en));

    expect(missingInAr).toEqual([]);
    expect(missingInArEg).toEqual([]);
    expect(extraInAr).toEqual([]);
    expect(extraInArEg).toEqual([]);
  });

  it('contains no empty strings or TODO placeholders in any locale (except intentionally empty en keys)', () => {
    for (const [name, dict] of [
      ['en', en],
      ['ar', ar],
      ['ar-EG', arEG],
    ] as const) {
      for (const [k, v] of Object.entries(dict)) {
        if (typeof v === 'string') {
          if (en[k] === '') {
            expect(v, `${name}:${k} should match empty en`).toBe('');
          } else {
            expect(v.trim().length, `${name}:${k} is empty`).toBeGreaterThan(0);
          }
          expect(v, `${name}:${k} has TODO`).not.toMatch(/\bTODO\b/);
        } else {
          expect(v.other.trim().length, `${name}:${k}.other is empty`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('preserves interpolation placeholders across all locales', () => {
    const mismatches: string[] = [];
    for (const k of enKeys) {
      const enVars = [...extractPlaceholders(en[k])].sort();
      const arVars = [...extractPlaceholders(ar[k])].sort();
      const egVars = [...extractPlaceholders(arEG[k])].sort();
      if (JSON.stringify(enVars) !== JSON.stringify(arVars)) {
        mismatches.push(`ar:${k} (${arVars.join(',')}) != en (${enVars.join(',')})`);
      }
      if (JSON.stringify(enVars) !== JSON.stringify(egVars)) {
        mismatches.push(`ar-EG:${k} (${egVars.join(',')}) != en (${enVars.join(',')})`);
      }
    }
    expect(mismatches).toEqual([]);
  });
});

describe('i18n runtime behavior', () => {
  beforeEach(() => {
    setLocale('en');
  });

  afterEach(() => {
    setLocale('en');
    vi.unstubAllGlobals();
  });

  it('switches locales and reports RTL metadata accurately', () => {
    expect(LOCALE_OPTIONS.map((o) => o.label)).toEqual([
      'English',
      'العربية (الفصحى)',
      'العربية (المصرية)',
    ]);
    expect(isRtl('en')).toBe(false);
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('ar-EG')).toBe(true);
    expect(isValidLocale('ar-EG')).toBe(true);
    expect(isValidLocale('fr')).toBe(false);

    setLocale('ar');
    expect(getLocale()).toBe('ar');
    expect(getLocaleOption('ar').dir).toBe('rtl');
    expect(t('title.newGame')).toBe(ar['title.newGame']);

    setLocale('ar-EG');
    expect(getLocale()).toBe('ar-EG');
    expect(t('title.newGame')).toBe(arEG['title.newGame']);
  });

  it('interpolates dynamic variables and falls back to English when a key is missing', () => {
    registerTranslations('en', { 'test.onlyEn': 'Hello {name}!' });
    setLocale('ar');
    expect(t('test.onlyEn', { name: 'Nadia' })).toBe('Hello Nadia!');
    expect(t('test.nonExistentKey', undefined, 'Fallback text')).toBe('Fallback text');
    expect(t('test.nonExistentKey')).toBe('test.nonExistentKey');
  });

  it('handles English and Arabic pluralization rules', () => {
    setLocale('en');
    expect(tp('libraryPanel.workers', 1)).toBe('1 Worker');
    expect(tp('libraryPanel.workers', 3)).toBe('3 Workers');

    setLocale('ar');
    expect(tp('libraryPanel.workers', 1)).toBe('عامل واحد');
    expect(tp('libraryPanel.workers', 2)).toBe('عاملان');
    expect(tp('libraryPanel.workers', 5)).toBe('5 عمال');

    setLocale('ar-EG');
    expect(tp('libraryPanel.workers', 2)).toBe('عاملين');
    expect(tp('libraryPanel.workers', 5)).toBe('5 عمال');
  });

  it('resolves contextual keys and falls back to base key', () => {
    registerTranslations('en', {
      'test.greet': 'Welcome',
      'test.greet.formal': 'Greetings',
    });
    expect(tc('test.greet', 'formal')).toBe('Greetings');
    expect(tc('test.greet', 'casual')).toBe('Welcome');
  });

  it('detects browser locale on first visit and falls back to en', () => {
    vi.stubGlobal('navigator', { languages: ['ar-EG', 'ar', 'en-US'], language: 'ar-EG' });
    expect(detectInitialLocale()).toBe('ar-EG');

    vi.stubGlobal('navigator', { languages: ['ar-SA'], language: 'ar-SA' });
    expect(detectInitialLocale()).toBe('ar');

    vi.stubGlobal('navigator', { languages: ['fr-FR'], language: 'fr-FR' });
    expect(detectInitialLocale()).toBe('en');
  });

  it('persists locale in settings separately from gameplay save data', () => {
    const storeMap = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => storeMap.set(k, v),
      removeItem: (k: string) => storeMap.delete(k),
      clear: () => storeMap.clear(),
    };
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('window', { localStorage: mockStorage });

    useGame.getState().updateSettings({ locale: 'ar-EG' });
    expect(getLocale()).toBe('ar-EG');

    const rawSettings = JSON.parse(storeMap.get('reboot-game-settings') ?? '{}');
    expect(rawSettings.locale).toBe('ar-EG');
    expect(storeMap.has('reboot-save-v2-slot-1')).toBe(false);
  });
});
