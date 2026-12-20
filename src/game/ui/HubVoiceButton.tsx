/**
 * Compact hands-free HUB voice button positioned next to "Ask HUB" (and kept
 * visible as a non-blocking active pill inside an IDE terminal when active).
 *
 * Explicit opt-in per session. One click starts listening; one click on Stop
 * immediately releases the microphone, audio graph, sockets, and playback.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { getHandsFreeVoice, type HandsFreePhase, type HandsFreeReason } from '../assistant/live/handsFreeVoice';
import { play } from '../audio/sfx';
import { useGame } from '../store';

const ERROR_TEXT: Record<Exclude<HandsFreeReason, null>, { en: string; ar: string }> = {
  denied: {
    en: 'Mic blocked — allow microphone access',
    ar: 'المايك مقفول — اسمح باستخدامه',
  },
  'no-mic': {
    en: 'No microphone found',
    ar: 'مفيش مايك متصل',
  },
  offline: {
    en: 'HUB voice is busy right now',
    ar: 'صوت HUB مشغول دلوقتي',
  },
  'no-speech': {
    en: 'No speech detected',
    ar: 'مسمعتش كلام واضح',
  },
  'permission-revoked': {
    en: 'Microphone disconnected',
    ar: 'المايك اتفصل',
  },
  disabled: {
    en: 'Enable HUB mic & voice in Settings',
    ar: 'فعّل مايك وصوت HUB من الإعدادات',
  },
  disconnected: {
    en: 'HUB disconnected',
    ar: 'الاتصال بـ HUB انقطع',
  },
  hidden: {
    en: 'Voice paused',
    ar: 'الصوت اتوقف',
  },
};

function phaseLabel(phase: HandsFreePhase, inSpeech: boolean): { en: string; ar: string } {
  switch (phase) {
    case 'connecting':
      return { en: 'Connecting…', ar: 'بيتصل…' };
    case 'listening':
      return inSpeech ? { en: 'Hearing you…', ar: 'سامعك…' } : { en: 'Listening', ar: 'بيسمع' };
    case 'finalizing':
      return { en: 'Sending…', ar: 'بيبعت…' };
    case 'thinking':
      return { en: 'Thinking…', ar: 'بيفكر…' };
    case 'speaking':
      return { en: 'Speaking', ar: 'بيتكلم' };
    case 'error':
      return { en: 'Voice error', ar: 'خطأ في الصوت' };
    default:
      return { en: 'Voice mode', ar: 'الوضع الصوتي' };
  }
}

export function HubVoiceButton({
  connected,
  inTerminal,
}: {
  connected: boolean;
  inTerminal: boolean;
}) {
  const controller = getHandsFreeVoice();
  const snap = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const micEnabled = useGame((s) => s.settings.hubMic);
  const voiceEnabled = useGame((s) => s.settings.hubVoice);
  const canStart = connected && micEnabled && voiceEnabled;

  useEffect(() => {
    controller.syncSettings();
  }, [controller, micEnabled, voiceEnabled]);

  useEffect(() => {
    if (!connected && snap.active) {
      controller.stop('disconnected');
    }
  }, [controller, connected, snap.active]);

  // Inside an IDE terminal we only render the control if voice mode is active or showing an error.
  if (inTerminal && !snap.active && snap.phase !== 'error') {
    return null;
  }

  const label = phaseLabel(snap.phase, snap.inSpeech);
  const meterScale = snap.active ? 1 + Math.min(1, snap.level) * 0.75 : 1;

  if (snap.active) {
    return (
      <div
        className={`hub-voice-pill kit kit-cream is-${snap.phase}${inTerminal ? ' is-in-terminal' : ''}`}
        data-testid="hub-voice-active"
        role="status"
        aria-live="polite"
      >
        <span className="hub-voice-meter" aria-hidden="true">
          <span className="hub-voice-ring" style={{ transform: `scale(${meterScale})` }} />
          <MicIcon />
        </span>
        <span className="hub-voice-state">
          <span className="hub-voice-state-en">{label.en}</span>
          <span className="hub-voice-state-ar" lang="ar" dir="rtl">
            {label.ar}
          </span>
        </span>
        <button
          type="button"
          className="kit kit-rust hub-voice-stop"
          data-testid="hub-voice-stop"
          aria-label="Stop HUB voice mode / إيقاف الصوت"
          title="Stop voice mode (release mic)"
          onClick={() => {
            controller.stop();
            play('click');
          }}
        >
          Stop
        </button>
      </div>
    );
  }

  const errorInfo = snap.error ? ERROR_TEXT[snap.error] : null;

  return (
    <>
      {errorInfo && (
        <div
          className={`hub-voice-error card${inTerminal ? ' is-in-terminal' : ''}`}
          role="alert"
          data-testid="hub-voice-error"
        >
          <span>{errorInfo.en}</span>
          <span lang="ar" dir="rtl">
            {errorInfo.ar}
          </span>
          <button
            type="button"
            className="hub-voice-error-close"
            aria-label="Dismiss voice error"
            onClick={() => controller.clearError()}
          >
            ✕
          </button>
        </div>
      )}
      {!inTerminal && (
        <button
          type="button"
          className={`hub-voice-fab kit ${canStart ? 'kit-steel' : 'kit-steel is-offline'}`}
          data-testid="hub-voice-toggle"
          disabled={!canStart}
          aria-pressed={false}
          aria-label={
            canStart
              ? 'Start hands-free HUB voice conversation / بدء محادثة صوتية'
              : !connected
                ? 'HUB voice offline'
                : 'Enable HUB mic and voice in Settings'
          }
          title={
            canStart
              ? 'Hands-free voice conversation with HUB'
              : !connected
                ? 'HUB Assistant is offline'
                : 'Enable HUB mic and voice in Settings'
          }
          onClick={() => {
            play('click');
            void controller.start();
          }}
        >
          <MicIcon />
        </button>
      )}
    </>
  );
}

function MicIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v5M9 22h6" />
    </svg>
  );
}
