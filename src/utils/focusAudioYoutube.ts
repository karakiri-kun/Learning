import { reorderQueueItem } from './focusAudioQueue.ts';

export interface YoutubeMediaTarget {
  kind: 'video' | 'playlist';
  videoId?: string;
  playlistId?: string;
  embedUrl: string;
  mixListStripped?: boolean;
}

export interface FocusAudioPreset {
  id: string;
  title: string;
  url: string;
  createdAt: number;
}

export const FOCUS_AUDIO_PRESETS_KEY = 'rbw_focus_audio_presets_v1';
export const FOCUS_AUDIO_PRESETS_CHANGED_EVENT = 'rbw-focus-audio-presets-changed';
const MAX_PRESETS = 20;
const MAX_TITLE_LENGTH = 120;

export type FocusAudioPresetsChangeSource = 'local' | 'cloud';

function isFallbackYoutubeTitle(title: string): boolean {
  const trimmed = title.trim();
  return !trimmed || trimmed === 'YouTube Playlist' || trimmed.startsWith('YouTube (');
}

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;
const YOUTUBE_MIX_LIST_RE = /^RD/i;

const YOUTUBE_HOSTS = new Set([
  'youtu.be',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

function buildEmbedUrl(videoId?: string, playlistId?: string): string {
  const base = 'https://www.youtube-nocookie.com/embed/';
  if (videoId && playlistId) {
    return `${base}${videoId}?list=${playlistId}&rel=0&modestbranding=1`;
  }
  if (videoId) {
    return `${base}${videoId}?rel=0&modestbranding=1`;
  }
  return `${base}videoseries?list=${playlistId}&rel=0&modestbranding=1`;
}

export function parseYoutubeMediaInput(raw: string): YoutubeMediaTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (YOUTUBE_VIDEO_ID_RE.test(trimmed)) {
    return {
      kind: 'video',
      videoId: trimmed,
      embedUrl: buildEmbedUrl(trimmed),
    };
  }

  let parsed: URL;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;

  const pathSegments = parsed.pathname.split('/').filter(Boolean);
  const rawList = parsed.searchParams.get('list')?.trim();
  const validList = rawList && YOUTUBE_PLAYLIST_ID_RE.test(rawList) ? rawList : undefined;

  let videoId: string | undefined;

  if (host === 'youtu.be') {
    const candidateId = pathSegments[0];
    if (candidateId && YOUTUBE_VIDEO_ID_RE.test(candidateId)) {
      videoId = candidateId;
    }
  } else if (pathSegments[0] === 'watch') {
    const candidateId = parsed.searchParams.get('v')?.trim();
    if (candidateId && YOUTUBE_VIDEO_ID_RE.test(candidateId)) {
      videoId = candidateId;
    }
  } else if (pathSegments[0] === 'shorts' || pathSegments[0] === 'embed') {
    const candidateId = pathSegments[1];
    if (candidateId && candidateId !== 'videoseries' && YOUTUBE_VIDEO_ID_RE.test(candidateId)) {
      videoId = candidateId;
    }
  } else if (pathSegments[0] === 'playlist') {
    if (validList && !YOUTUBE_MIX_LIST_RE.test(validList)) {
      return {
        kind: 'playlist',
        playlistId: validList,
        embedUrl: buildEmbedUrl(undefined, validList),
      };
    }
    return null;
  } else {
    const fallbackV = parsed.searchParams.get('v')?.trim();
    if (fallbackV && YOUTUBE_VIDEO_ID_RE.test(fallbackV)) {
      videoId = fallbackV;
    }
  }

  if (validList && YOUTUBE_MIX_LIST_RE.test(validList)) {
    if (videoId) {
      return {
        kind: 'video',
        videoId,
        embedUrl: buildEmbedUrl(videoId),
        mixListStripped: true,
      };
    }
    return null;
  }

  if (videoId && validList) {
    return {
      kind: 'playlist',
      videoId,
      playlistId: validList,
      embedUrl: buildEmbedUrl(videoId, validList),
    };
  }
  if (videoId) {
    return {
      kind: 'video',
      videoId,
      embedUrl: buildEmbedUrl(videoId),
    };
  }
  if (validList) {
    return {
      kind: 'playlist',
      playlistId: validList,
      embedUrl: buildEmbedUrl(undefined, validList),
    };
  }
  return null;
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function sanitizeFocusAudioPresets(raw: unknown): FocusAudioPreset[] {
  if (!Array.isArray(raw)) return [];
  const seenEmbedUrls = new Set<string>();
  const out: FocusAudioPreset[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<FocusAudioPreset>;
    if (
      typeof candidate.id !== 'string' ||
      !candidate.id.trim() ||
      typeof candidate.title !== 'string' ||
      typeof candidate.url !== 'string' ||
      typeof candidate.createdAt !== 'number' ||
      !Number.isFinite(candidate.createdAt)
    ) {
      continue;
    }

    const trimmedUrl = candidate.url.trim();
    const target = parseYoutubeMediaInput(trimmedUrl);
    if (!target || seenEmbedUrls.has(target.embedUrl)) continue;
    seenEmbedUrls.add(target.embedUrl);

    const fallbackTitle =
      target.kind === 'playlist' ? 'YouTube Playlist' : `YouTube (${target.videoId})`;
    const cleanTitle = (candidate.title.trim() || fallbackTitle).slice(0, MAX_TITLE_LENGTH);

    out.push({
      id: candidate.id.trim().slice(0, 128),
      title: cleanTitle,
      url: trimmedUrl,
      createdAt: candidate.createdAt,
    });

    if (out.length >= MAX_PRESETS) break;
  }

  return out;
}

export function mergeFocusAudioPresets(
  local: readonly FocusAudioPreset[],
  cloud: readonly FocusAudioPreset[]
): FocusAudioPreset[] {
  const byEmbedUrl = new Map<string, FocusAudioPreset>();

  const consider = (preset: FocusAudioPreset) => {
    const target = parseYoutubeMediaInput(preset.url);
    if (!target) return;
    const existing = byEmbedUrl.get(target.embedUrl);
    if (!existing) {
      byEmbedUrl.set(target.embedUrl, preset);
      return;
    }

    const existingIsFallback = isFallbackYoutubeTitle(existing.title);
    const incomingIsFallback = isFallbackYoutubeTitle(preset.title);
    if (existingIsFallback && !incomingIsFallback) {
      byEmbedUrl.set(target.embedUrl, {
        ...preset,
        createdAt: Math.max(existing.createdAt, preset.createdAt),
      });
      return;
    }
    if (!existingIsFallback && incomingIsFallback) {
      byEmbedUrl.set(target.embedUrl, {
        ...existing,
        createdAt: Math.max(existing.createdAt, preset.createdAt),
      });
      return;
    }
    if (preset.createdAt > existing.createdAt) {
      byEmbedUrl.set(target.embedUrl, preset);
    }
  };

  for (const preset of sanitizeFocusAudioPresets(local)) consider(preset);
  for (const preset of sanitizeFocusAudioPresets(cloud)) consider(preset);

  return Array.from(byEmbedUrl.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_PRESETS);
}

export function loadFocusAudioPresets(): FocusAudioPreset[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(FOCUS_AUDIO_PRESETS_KEY);
    if (!raw) return [];
    return sanitizeFocusAudioPresets(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveFocusAudioPresets(
  presets: FocusAudioPreset[],
  source: FocusAudioPresetsChangeSource = 'local'
): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(FOCUS_AUDIO_PRESETS_KEY, JSON.stringify(presets.slice(0, MAX_PRESETS)));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(FOCUS_AUDIO_PRESETS_CHANGED_EVENT, { detail: { source } })
      );
    }
  } catch {
    // Ignore quota or storage errors
  }
}

export function addFocusAudioPreset(title: string, url: string): FocusAudioPreset[] {
  const target = parseYoutubeMediaInput(url);
  if (!target) return loadFocusAudioPresets();

  const existing = loadFocusAudioPresets();
  const deduped = existing.filter((preset) => {
    const parsed = parseYoutubeMediaInput(preset.url);
    return parsed?.embedUrl !== target.embedUrl;
  });

  const cleanTitle =
    title.trim() ||
    (target.kind === 'playlist' ? 'YouTube Playlist' : `YouTube (${target.videoId})`);

  const nextPreset: FocusAudioPreset = {
    id: `yt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle.slice(0, 80),
    url: url.trim(),
    createdAt: Date.now(),
  };

  const next = [nextPreset, ...deduped].slice(0, MAX_PRESETS);
  saveFocusAudioPresets(next);
  return next;
}

export function removeFocusAudioPreset(id: string): FocusAudioPreset[] {
  const next = loadFocusAudioPresets().filter((preset) => preset.id !== id);
  saveFocusAudioPresets(next);
  return next;
}

export function updateFocusAudioPresetTitle(id: string, title: string): FocusAudioPreset[] {
  const cleanTitle = title.trim().slice(0, 80);
  const existing = loadFocusAudioPresets();
  if (!cleanTitle) return existing;

  let changed = false;
  const next = existing.map((preset) => {
    if (preset.id !== id || preset.title === cleanTitle) return preset;
    changed = true;
    return { ...preset, title: cleanTitle };
  });

  if (changed) {
    saveFocusAudioPresets(next);
  }
  return next;
}

export function reorderFocusAudioPresets(
  fromIndex: number,
  toIndex: number
): FocusAudioPreset[] {
  const next = reorderQueueItem(loadFocusAudioPresets(), fromIndex, toIndex);
  saveFocusAudioPresets(next);
  return next;
}
