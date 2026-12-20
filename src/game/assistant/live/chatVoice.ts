/**
 * Decides which HUB chat replies are read aloud. A reply to a spoken question is
 * always spoken (while HUB's voice is on); replies to typed questions only when
 * the player opted in. Old history is never read: only replies that streamed in
 * during this page session.
 */
import { getHubVoice } from '../../audio/hubVoice';
import { useGame } from '../../store';
import { getAssistantBridge, type ChatMessage } from '../assistantBridge';
import { LiveSpeaker } from './liveSpeaker';
import { speakableReply } from './speakable';

export interface ReplyTracker {
  /** Replies seen while streaming, mapped to whether the question was spoken. */
  pending: Map<string, boolean>;
  nextVoiced: boolean;
}

export interface VoicePrefs {
  hubVoice: boolean;
  hubChatVoice: boolean;
}

/**
 * Feed one snapshot of chat messages; returns the replies that just finished and
 * should be spoken, in order.
 */
export function finishedReplies(tracker: ReplyTracker, messages: readonly ChatMessage[], prefs: VoicePrefs): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of messages) {
    if (m.role !== 'assistant') continue;
    if (m.streaming) {
      if (!tracker.pending.has(m.id)) {
        tracker.pending.set(m.id, tracker.nextVoiced);
        tracker.nextVoiced = false;
      }
      continue;
    }
    if (!tracker.pending.has(m.id)) continue;
    const voiced = tracker.pending.get(m.id)!;
    tracker.pending.delete(m.id);
    if (m.error || !m.text.trim() || !prefs.hubVoice) continue;
    if (voiced || prefs.hubChatVoice) out.push(m);
  }
  return out;
}

class ChatVoice {
  readonly speaker = new LiveSpeaker();
  private tracker: ReplyTracker = { pending: new Map(), nextVoiced: false };
  private installed = false;
  private lastCount = 0;

  install(): void {
    if (this.installed) return;
    this.installed = true;
    const bridge = getAssistantBridge();
    bridge.subscribe(() => this.onSnapshot(bridge.getSnapshot().messages));
    this.onSnapshot(bridge.getSnapshot().messages);
  }

  /** The next question was spoken, so its reply is spoken too. */
  markNextReplyVoiced(): void {
    this.tracker.nextVoiced = true;
  }

  stop(): void {
    this.speaker.stop();
  }

  private onSnapshot(messages: readonly ChatMessage[]): void {
    // A new question cuts off whatever HUB was still saying.
    if (messages.length > this.lastCount && messages.some((m, i) => i >= this.lastCount && m.role === 'user')) {
      this.speaker.stop();
    }
    this.lastCount = messages.length;
    const { settings } = useGame.getState();
    const replies = finishedReplies(this.tracker, messages, settings);
    const reply = replies[replies.length - 1];
    if (!reply) return;
    const text = speakableReply(reply.text);
    if (!text) return;
    getHubVoice().stop();
    void this.speaker.speak(text, settings.volume);
  }
}

let instance: ChatVoice | null = null;

export function getChatVoice(): ChatVoice {
  instance ??= new ChatVoice();
  return instance;
}
