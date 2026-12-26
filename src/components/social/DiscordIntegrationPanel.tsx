import { useState } from 'react';
import {
  CheckCircle2, ExternalLink, Eye, EyeOff, Headphones, Loader2, MessageSquare, Send, Share2,
} from 'lucide-react';
import {
  isValidDiscordInviteOrChannelUrl,
  isValidDiscordWebhookUrl,
  loadDiscordIntegrationConfig,
  saveDiscordIntegrationConfig,
  sendDiscordStudyWebhook,
  type DiscordIntegrationConfig,
  type DiscordStudyEventKind,
} from '../../utils/social/discordIntegration.ts';

export interface DiscordProgressSnapshot {
  readonly completedLessons: number;
  readonly totalLessons: number;
  readonly completedTasks: number;
  readonly totalTasks: number;
  readonly totalFocusedMinutes?: number;
}

export interface DiscordIntegrationPanelProps {
  readonly defaultCourseId?: string;
  readonly defaultDisplayName?: string;
  readonly progressSnapshot?: DiscordProgressSnapshot;
  readonly compact?: boolean;
}

type FeedbackState = { readonly tone: 'success' | 'error'; readonly text: string } | null;

const INPUT_CLASS =
  'w-full px-2.5 py-1.5 rounded bg-surface-panel border border-subtle text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[var(--course-accent)]';

export function DiscordIntegrationPanel({
  defaultCourseId,
  defaultDisplayName = '',
  progressSnapshot,
  compact = false,
}: DiscordIntegrationPanelProps) {
  const [config, setConfig] = useState<DiscordIntegrationConfig>(() => {
    const loaded = loadDiscordIntegrationConfig();
    return loaded.displayName || !defaultDisplayName
      ? loaded
      : { ...loaded, displayName: defaultDisplayName };
  });
  const [showWebhook, setShowWebhook] = useState(false);
  const [sendingKind, setSendingKind] = useState<DiscordStudyEventKind | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const webhookTrimmed = config.webhookUrl.trim();
  const vcTrimmed = config.voiceChannelUrl.trim();
  const webhookValid = webhookTrimmed.length > 0 && isValidDiscordWebhookUrl(webhookTrimmed);
  const webhookInvalid = webhookTrimmed.length > 0 && !webhookValid;
  const vcValid = vcTrimmed.length > 0 && isValidDiscordInviteOrChannelUrl(vcTrimmed);
  const vcInvalid = vcTrimmed.length > 0 && !vcValid;

  const updateField = <K extends keyof DiscordIntegrationConfig>(
    key: K,
    value: DiscordIntegrationConfig[K]
  ) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveDiscordIntegrationConfig(next);
      return next;
    });
    setFeedback(null);
  };

  const handleSend = async (kind: 'test' | 'daily-checkin') => {
    if (!webhookValid || sendingKind) return;
    saveDiscordIntegrationConfig(config);
    setSendingKind(kind);
    setFeedback(null);

    const masteryPct =
      progressSnapshot && progressSnapshot.totalLessons > 0
        ? Math.round((progressSnapshot.completedLessons / progressSnapshot.totalLessons) * 100)
        : undefined;
    const summary =
      kind === 'daily-checkin' && progressSnapshot
        ? `${config.displayName.trim() || 'Learner'} completed ${progressSnapshot.completedLessons}/${progressSnapshot.totalLessons} lessons and ${progressSnapshot.completedTasks}/${progressSnapshot.totalTasks} guided steps.`
        : undefined;

    const result = await sendDiscordStudyWebhook(config, {
      kind,
      courseId: defaultCourseId,
      durationMinutes: kind === 'daily-checkin' ? progressSnapshot?.totalFocusedMinutes : undefined,
      masteryPct: kind === 'daily-checkin' ? masteryPct : undefined,
      summary,
    });

    setSendingKind(null);
    setFeedback(
      result.ok
        ? {
            tone: 'success',
            text: kind === 'test' ? 'Test check-in delivered to Discord!' : 'Progress card posted to Discord!',
          }
        : { tone: 'error', text: result.error }
    );
  };

  return (
    <div data-testid="discord-integration-panel" className={compact ? 'space-y-3 pt-2' : 'space-y-4'}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-semibold text-ink-primary">
              Discord Study Check-Ins &amp; Study VC
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Post rich progress embeds via a server webhook and jump into your Study VC in one click.
            </p>
          </div>
        </div>
        {vcValid && (
          <a
            href={vcTrimmed}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="discord-join-vc-link"
            className="px-3 py-1.5 rounded-[4px] bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Join Study VC on Discord</span>
            <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="discord-display-name" className="block text-[11px] font-medium text-ink-secondary">
          Display Name (optional)
        </label>
        <input
          id="discord-display-name"
          type="text"
          maxLength={64}
          value={config.displayName}
          onChange={(e) => updateField('displayName', e.target.value)}
          placeholder="e.g. Alex · EE-3012"
          className={INPUT_CLASS}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="discord-webhook-url" className="block text-[11px] font-medium text-ink-secondary">
          Discord Webhook URL
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id="discord-webhook-url"
            data-testid="discord-webhook-input"
            type={showWebhook ? 'text' : 'password'}
            value={config.webhookUrl}
            onChange={(e) => updateField('webhookUrl', e.target.value)}
            placeholder="https://discord.com/api/webhooks/123456789/token"
            autoComplete="off"
            spellCheck={false}
            className={`${INPUT_CLASS} flex-1 min-w-0 font-mono`}
          />
          <button
            type="button"
            onClick={() => setShowWebhook((prev) => !prev)}
            aria-label={showWebhook ? 'Hide webhook URL' : 'Show webhook URL'}
            className="px-2 py-1.5 rounded bg-surface-panel hover:bg-surface-elevated border border-subtle text-ink-secondary"
          >
            {showWebhook ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
        {webhookInvalid && (
          <p role="alert" className="text-[11px] text-rose-300">
            Must start with https://discord.com/api/webhooks/ (or discordapp.com) with no query parameters.
          </p>
        )}
        {webhookValid && (
          <p className="text-[11px] text-emerald-400 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            <span>Valid Discord webhook URL (stored locally in your browser)</span>
          </p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="discord-vc-url" className="block text-[11px] font-medium text-ink-secondary">
          Study Server / Voice Channel URL
        </label>
        <input
          id="discord-vc-url"
          data-testid="discord-vc-input"
          type="url"
          value={config.voiceChannelUrl}
          onChange={(e) => updateField('voiceChannelUrl', e.target.value)}
          placeholder="https://discord.gg/your-study-server or https://discord.com/channels/guild/channel"
          spellCheck={false}
          className={`${INPUT_CLASS} font-mono`}
        />
        {vcInvalid && (
          <p role="alert" className="text-[11px] text-rose-300">
            Must be https://discord.gg/&lt;invite&gt;, https://discord.com/invite/&lt;invite&gt;, or https://discord.com/channels/&lt;server&gt;/&lt;channel&gt;.
          </p>
        )}
      </div>

      <div className="p-2.5 rounded bg-surface-panel border border-subtle space-y-2">
        <div className="text-[11px] font-semibold text-ink-secondary">
          Opt-In Auto-Post Triggers (off by default)
        </div>
        <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
          <input
            type="checkbox"
            checked={config.autoPostPomodoro}
            onChange={(e) => updateField('autoPostPomodoro', e.target.checked)}
            className="rounded border-strong bg-surface-canvas accent-[var(--course-accent)]"
          />
          <span>Auto-post completed Pomodoro focus sessions</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
          <input
            type="checkbox"
            checked={config.autoPostExams}
            onChange={(e) => updateField('autoPostExams', e.target.checked)}
            className="rounded border-strong bg-surface-canvas accent-[var(--course-accent)]"
          />
          <span>Auto-post timed Mock Exam summaries</span>
        </label>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          data-testid="discord-send-test-btn"
          disabled={!webhookValid || sendingKind !== null}
          onClick={() => void handleSend('test')}
          className="px-3 py-1.5 rounded-[4px] text-xs font-medium bg-surface-overlay hover:bg-surface-interactive border border-strong text-ink-primary disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
        >
          {sendingKind === 'test' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Send className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>Send Test Check-In</span>
        </button>

        <button
          type="button"
          data-testid="discord-share-progress-btn"
          disabled={!webhookValid || sendingKind !== null}
          onClick={() => void handleSend('daily-checkin')}
          className="px-3 py-1.5 rounded-[4px] text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
        >
          {sendingKind === 'daily-checkin' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Share2 className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>Share Current Progress Card to Discord</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`px-3 py-2 rounded text-xs border ${
            feedback.tone === 'success'
              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}

export default DiscordIntegrationPanel;
