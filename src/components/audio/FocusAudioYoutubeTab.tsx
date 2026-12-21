import { useEffect, useState, type FormEvent } from 'react';
import { BookmarkPlus, Play, Square, X } from 'lucide-react';
import {
  addFocusAudioPreset,
  loadFocusAudioPresets,
  parseYoutubeMediaInput,
  removeFocusAudioPreset,
  type FocusAudioPreset,
} from '../../utils/focusAudioYoutube';

interface FocusAudioYoutubeTabProps {
  onActiveChange: (isActive: boolean) => void;
}

export function FocusAudioYoutubeTab({ onActiveChange }: FocusAudioYoutubeTabProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<FocusAudioPreset[]>(() => loadFocusAudioPresets());

  useEffect(() => {
    onActiveChange(Boolean(activeEmbedUrl));
  }, [activeEmbedUrl, onActiveChange]);

  const loadTarget = (rawUrl: string, label?: string) => {
    const parsed = parseYoutubeMediaInput(rawUrl);
    if (!parsed) {
      setError('Enter a valid YouTube video URL, playlist URL, or 11-character video ID.');
      return false;
    }
    setError(null);
    setActiveEmbedUrl(parsed.embedUrl);
    setActiveLabel(
      label?.trim() || (parsed.kind === 'playlist' ? 'YouTube Playlist' : `Video ${parsed.videoId}`)
    );
    return true;
  };

  const handleLoadSubmit = (e: FormEvent) => {
    e.preventDefault();
    loadTarget(urlInput, titleInput);
  };

  const handleSavePreset = () => {
    const parsed = parseYoutubeMediaInput(urlInput);
    if (!parsed) {
      setError('Enter a valid YouTube URL before saving a preset.');
      return;
    }
    setError(null);
    const next = addFocusAudioPreset(titleInput, urlInput);
    setPresets(next);
    setTitleInput('');
  };

  const handleRemovePreset = (id: string) => {
    setPresets(removeFocusAudioPreset(id));
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleLoadSubmit} className="space-y-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Paste a YouTube video or playlist URL..."
          aria-label="YouTube video or playlist URL"
          className="w-full h-8 px-2.5 rounded-md bg-white/[0.04] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
        />
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Optional label"
            aria-label="Optional preset label"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-white/[0.04] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
          />
          <button
            type="submit"
            className="h-8 px-2.5 rounded-md text-xs font-medium bg-[var(--course-accent)] text-[var(--course-accent-fg)] hover:opacity-90 inline-flex items-center gap-1 shrink-0 transition-opacity"
          >
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            Load
          </button>
          <button
            type="button"
            onClick={handleSavePreset}
            title="Save as preset"
            aria-label="Save YouTube preset"
            className="h-8 w-8 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        {error && <p className="text-[11px] text-rose-300">{error}</p>}
      </form>

      {activeEmbedUrl && (
        <div className="space-y-1.5">
          <iframe
            src={activeEmbedUrl}
            title="Focus Audio YouTube Player"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full aspect-video rounded-md border border-[var(--border-subtle)] bg-black"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-secondary)] truncate" title={activeLabel ?? undefined}>
              {activeLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveEmbedUrl(null);
                setActiveLabel(null);
              }}
              className="text-[11px] text-[var(--text-muted)] hover:text-rose-300 inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              Stop
            </button>
          </div>
        </div>
      )}

      {presets.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Saved presets</div>
          <ul className="max-h-32 overflow-y-auto space-y-0.5 pr-0.5">
            {presets.map((preset) => (
              <li
                key={preset.id}
                className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput(preset.url);
                    loadTarget(preset.url, preset.title);
                  }}
                  className="flex-1 min-w-0 truncate text-left hover:text-white transition-colors"
                  title={preset.title}
                >
                  {preset.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemovePreset(preset.id)}
                  aria-label={`Delete preset ${preset.title}`}
                  className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1]"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
