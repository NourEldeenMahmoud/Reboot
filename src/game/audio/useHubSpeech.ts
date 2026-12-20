import { useEffect } from 'react';
import { useGame } from '../store';
import { getHubVoice, type VoiceLang } from './hubVoice';

/**
 * Speak HUB clips while `key` stays the same. A new key replaces the line, and null
 * (or unmounting) stops it. Volume and the HUB voice setting apply live.
 */
export function useHubSpeech(
  ids: Array<string | null | undefined>,
  key: string | null,
  lang: VoiceLang = 'en',
): void {
  const volume = useGame((s) => s.settings.volume);
  const enabled = useGame((s) => s.settings.hubVoice);
  const ageBand = useGame((s) => s.profile.age_band);
  const idList = ids.join('|');

  useEffect(() => {
    if (!key) return;
    const voice = getHubVoice();
    const { settings } = useGame.getState();
    const token = voice.speak(idList.split('|'), {
      lang,
      ageBand,
      volume: settings.volume,
      enabled: settings.hubVoice,
    });
    return () => voice.stop(token);
  }, [key, lang, idList, ageBand]);

  useEffect(() => {
    if (!enabled) getHubVoice().stop();
    else getHubVoice().setVolume(volume);
  }, [volume, enabled]);
}
