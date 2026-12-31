import { COURSE_CATALOG } from '../../data/courseSummaryCatalog.ts';

export const DISCORD_INTEGRATION_STORAGE_KEY = 'rbw.discordIntegration.v1';

export interface DiscordIntegrationConfig {
  readonly webhookUrl: string;
  readonly voiceChannelUrl: string;
  readonly displayName: string;
  readonly autoPostPomodoro: boolean;
  readonly autoPostExams: boolean;
}

export const DEFAULT_DISCORD_INTEGRATION_CONFIG: DiscordIntegrationConfig = {
  webhookUrl: '',
  voiceChannelUrl: '',
  displayName: '',
  autoPostPomodoro: false,
  autoPostExams: false,
};

export type DiscordStudyEventKind = 'test' | 'pomodoro' | 'exam' | 'milestone' | 'daily-checkin';

export interface DiscordStudyEvent {
  readonly kind: DiscordStudyEventKind;
  readonly courseId?: string;
  readonly courseTitle?: string;
  readonly displayName?: string;
  readonly durationMinutes?: number;
  readonly scorePct?: number;
  readonly streakDays?: number;
  readonly masteryPct?: number;
  readonly summary?: string;
  readonly timestampIso?: string;
}

export interface DiscordEmbedField {
  readonly name: string;
  readonly value: string;
  readonly inline?: boolean;
}

export interface DiscordEmbed {
  readonly title: string;
  readonly description: string;
  readonly color: number;
  readonly fields: readonly DiscordEmbedField[];
  readonly footer: { readonly text: string };
  readonly timestamp: string;
}

export interface DiscordWebhookPayload {
  readonly username: string;
  readonly embeds: readonly [DiscordEmbed];
}

export type DiscordWebhookResult =
  | { readonly ok: true; readonly status: number }
  | { readonly ok: false; readonly status: number; readonly error: string };

const WEBHOOK_HOSTS = new Set(['discord.com', 'discordapp.com']);
const WEBHOOK_PATH_RE = /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]{8,128}$/;
const INVITE_SLUG_RE = /^\/[A-Za-z0-9-]{2,64}$/;
const DISCORD_INVITE_PATH_RE = /^\/invite\/[A-Za-z0-9-]{2,64}$/;
const DISCORD_CHANNEL_PATH_RE = /^\/channels\/\d+\/\d+$/;
const DEFAULT_EMBED_COLOR = 0x5865f2;

function parseStrictHttpsUrl(raw: string): URL | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) return null;
    return parsed.search || parsed.hash ? null : parsed;
  } catch {
    return null;
  }
}

/** Strictly allows ONLY `https://discord.com/api/webhooks/<digits>/<token>` or `discordapp.com`. */
export function isValidDiscordWebhookUrl(url: string): boolean {
  const parsed = parseStrictHttpsUrl(url);
  if (!parsed || !WEBHOOK_HOSTS.has(parsed.hostname.toLowerCase())) return false;
  return !parsed.pathname.includes('..') && WEBHOOK_PATH_RE.test(parsed.pathname);
}

/** Strictly allows ONLY `discord.gg/<slug>`, `discord.com/invite/<slug>`, or `discord.com/channels/<g>/<c>`. */
export function isValidDiscordInviteOrChannelUrl(url: string): boolean {
  const parsed = parseStrictHttpsUrl(url);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 'discord.gg') return INVITE_SLUG_RE.test(parsed.pathname);
  return (
    host === 'discord.com' &&
    (DISCORD_INVITE_PATH_RE.test(parsed.pathname) || DISCORD_CHANNEL_PATH_RE.test(parsed.pathname))
  );
}

function getBrowserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadDiscordIntegrationConfig(
  storage?: Pick<Storage, 'getItem'> | null
): DiscordIntegrationConfig {
  const store = storage !== undefined ? storage : getBrowserStorage();
  if (!store) return DEFAULT_DISCORD_INTEGRATION_CONFIG;
  try {
    const raw = store.getItem(DISCORD_INTEGRATION_STORAGE_KEY);
    if (!raw) return DEFAULT_DISCORD_INTEGRATION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<DiscordIntegrationConfig>;
    return {
      webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl.trim() : '',
      voiceChannelUrl: typeof parsed.voiceChannelUrl === 'string' ? parsed.voiceChannelUrl.trim() : '',
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.trim().slice(0, 64) : '',
      autoPostPomodoro: parsed.autoPostPomodoro === true,
      autoPostExams: parsed.autoPostExams === true,
    };
  } catch {
    return DEFAULT_DISCORD_INTEGRATION_CONFIG;
  }
}

export function saveDiscordIntegrationConfig(
  config: DiscordIntegrationConfig,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage !== undefined ? storage : getBrowserStorage();
  if (!store) return;
  const normalized: DiscordIntegrationConfig = {
    webhookUrl: config.webhookUrl.trim(),
    voiceChannelUrl: config.voiceChannelUrl.trim(),
    displayName: config.displayName.trim().slice(0, 64),
    autoPostPomodoro: Boolean(config.autoPostPomodoro),
    autoPostExams: Boolean(config.autoPostExams),
  };
  try {
    store.setItem(DISCORD_INTEGRATION_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function resolveCourseColor(courseId?: string): { title: string; color: number } {
  const entry = courseId ? COURSE_CATALOG.find((c) => c.id === courseId) : undefined;
  if (!entry) return { title: 'All Courses', color: DEFAULT_EMBED_COLOR };
  const hex = entry.accentColor.replace(/^#/, '');
  return { title: entry.title, color: /^[0-9a-fA-F]{6}$/.test(hex) ? parseInt(hex, 16) : DEFAULT_EMBED_COLOR };
}

const EVENT_TITLES: Readonly<Record<DiscordStudyEventKind, string>> = {
  test: 'Discord Study Check-In Connected',
  pomodoro: 'Pomodoro Focus Session Completed',
  exam: 'Mock Exam Summary',
  milestone: 'Course Milestone Unlocked',
  'daily-checkin': 'Daily Study Check-In',
};

export function buildDiscordStudyEmbed(event: DiscordStudyEvent): DiscordWebhookPayload {
  const courseMeta = resolveCourseColor(event.courseId);
  const learner = event.displayName?.trim() || 'Learner';
  const fields: DiscordEmbedField[] = [
    { name: 'Course', value: event.courseTitle?.trim() || courseMeta.title, inline: true },
  ];
  if (typeof event.durationMinutes === 'number' && Number.isFinite(event.durationMinutes)) {
    fields.push({ name: 'Duration', value: `${Math.max(0, Math.round(event.durationMinutes))} min`, inline: true });
  }
  if (typeof event.scorePct === 'number' && Number.isFinite(event.scorePct)) {
    fields.push({ name: 'Score', value: `${Math.round(event.scorePct)}%`, inline: true });
  }
  if (typeof event.streakDays === 'number' && Number.isFinite(event.streakDays)) {
    fields.push({ name: 'Streak', value: `${Math.max(0, Math.round(event.streakDays))}d`, inline: true });
  }
  if (typeof event.masteryPct === 'number' && Number.isFinite(event.masteryPct)) {
    fields.push({ name: 'Mastery', value: `${Math.round(event.masteryPct)}%`, inline: true });
  }

  const descriptions: Readonly<Record<DiscordStudyEventKind, string>> = {
    test: `${learner} connected Mastery Workbench study check-ins to this channel.`,
    pomodoro: `${learner} wrapped up a focused study block.`,
    exam: `${learner} completed a timed mock exam.`,
    milestone: `${learner} reached a new mastery milestone.`,
    'daily-checkin': `${learner} shared a live progress check-in.`,
  };

  return {
    username: 'Mastery Workbench',
    embeds: [{
      title: EVENT_TITLES[event.kind],
      description: event.summary?.trim() || descriptions[event.kind],
      color: courseMeta.color,
      fields,
      footer: { text: 'Mastery Workbench' },
      timestamp: event.timestampIso ?? new Date().toISOString(),
    }],
  };
}

export async function sendDiscordStudyWebhook(
  config: Pick<DiscordIntegrationConfig, 'webhookUrl' | 'displayName'>,
  event: DiscordStudyEvent,
  fetchImpl: typeof fetch = fetch
): Promise<DiscordWebhookResult> {
  const url = config.webhookUrl.trim();
  if (!isValidDiscordWebhookUrl(url)) {
    return {
      ok: false,
      status: 0,
      error: 'Invalid Discord webhook URL. Must use https://discord.com/api/webhooks/<id>/<token>.',
    };
  }
  const payload = buildDiscordStudyEmbed({
    ...event,
    displayName: event.displayName?.trim() || config.displayName.trim() || undefined,
  });
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 204 || res.status === 200 || res.ok) return { ok: true, status: res.status };
    if (res.status === 429) {
      const retryAfter = res.headers?.get?.('Retry-After');
      return {
        ok: false,
        status: 429,
        error: retryAfter
          ? `Discord rate limit reached. Retry after ${retryAfter}s.`
          : 'Discord rate limit reached. Please wait a moment and try again.',
      };
    }
    return {
      ok: false,
      status: res.status,
      error: `Discord webhook rejected request (HTTP ${res.status}). Check that the webhook URL is active.`,
    };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : 'Network error sending Discord webhook.' };
  }
}
