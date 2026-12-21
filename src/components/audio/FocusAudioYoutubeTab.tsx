import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import {
  FOCUS_AUDIO_PRESETS_CHANGED_EVENT,
  addFocusAudioPreset,
  loadFocusAudioPresets,
  parseYoutubeMediaInput,
  removeFocusAudioPreset,
  reorderFocusAudioPresets,
  updateFocusAudioPresetTitle,
  type FocusAudioPreset,
  type FocusAudioPresetsChangeSource,
  type YoutubeMediaTarget,
} from '../../utils/focusAudioYoutube';
import {
  cycleRepeatMode,
  resolveNextTrackIndex,
  resolvePrevTrackIndex,
  type FocusAudioRepeatMode,
} from '../../utils/focusAudioQueue';
import { useYoutubeFocusPlayer } from './useYoutubeFocusPlayer';

interface FocusAudioYoutubeTabProps {
  onActiveChange: (isActive: boolean) => void;
}

const REPEAT_LABELS: Record<FocusAudioRepeatMode, string> = {
  off: 'Repeat: Off',
  all: 'Repeat: All',
  one: 'Repeat: One',
};

export function FocusAudioYoutubeTab({ onActiveChange }: FocusAudioYoutubeTabProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [activeTarget, setActiveTarget] = useState<YoutubeMediaTarget | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [mixNotice, setMixNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<FocusAudioPreset[]>(() => loadFocusAudioPresets());
  const [repeatMode, setRepeatMode] = useState<FocusAudioRepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const presetsRef = useRef<FocusAudioPreset[]>(presets);
  const activePresetIdRef = useRef<string | null>(activePresetId);
  const repeatModeRef = useRef<FocusAudioRepeatMode>(repeatMode);
  const shuffleRef = useRef(shuffle);
  const loadPresetItemRef = useRef<(preset: FocusAudioPreset) => boolean>(() => false);

  useEffect(() => {
    presetsRef.current = presets;
  }, [presets]);

  useEffect(() => {
    activePresetIdRef.current = activePresetId;
  }, [activePresetId]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  useEffect(() => {
    onActiveChange(Boolean(activeTarget));
  }, [activeTarget, onActiveChange]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPresetsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: FocusAudioPresetsChangeSource }>).detail;
      if (detail?.source === 'cloud') {
        const refreshed = loadFocusAudioPresets();
        setPresets(refreshed);
        presetsRef.current = refreshed;
      }
    };
    window.addEventListener(FOCUS_AUDIO_PRESETS_CHANGED_EVENT, onPresetsChanged);
    return () => {
      window.removeEventListener(FOCUS_AUDIO_PRESETS_CHANGED_EVENT, onPresetsChanged);
    };
  }, []);

  const handleTrackEnded = useCallback(() => {
    const queue = presetsRef.current;
    if (queue.length === 0) return;

    const currentIndex = queue.findIndex((p) => p.id === activePresetIdRef.current);
    const nextIndex = resolveNextTrackIndex({
      currentIndex,
      total: queue.length,
      repeatMode: repeatModeRef.current,
      shuffle: shuffleRef.current,
    });
    if (nextIndex !== null && queue[nextIndex]) {
      loadPresetItemRef.current(queue[nextIndex]);
    }
  }, []);

  const handleTitleResolved = useCallback((realTitle: string) => {
    const cleanTitle = realTitle.trim();
    if (!cleanTitle) return;
    setActiveLabel(cleanTitle);

    const activeId = activePresetIdRef.current;
    if (!activeId) return;
    const currentPreset = presetsRef.current.find((preset) => preset.id === activeId);
    if (!currentPreset) return;

    const isFallbackTitle =
      currentPreset.title.startsWith('YouTube (') || currentPreset.title === 'YouTube Playlist';
    if (!isFallbackTitle) return;

    const next = updateFocusAudioPresetTitle(activeId, cleanTitle);
    setPresets(next);
    presetsRef.current = next;
  }, []);

  const handlePlayingStateChange = useCallback((playing: boolean) => {
    setIsPlaying(playing);
  }, []);

  const {
    playerHostRef,
    playerError,
    setPlayerError,
    applyTarget,
    destroyPlayer,
    stepPlaylist,
    togglePlayPause,
  } = useYoutubeFocusPlayer({
    activeTarget,
    repeatMode,
    shuffle,
    onTrackEnded: handleTrackEnded,
    onTitleResolved: handleTitleResolved,
    onPlayingStateChange: handlePlayingStateChange,
  });

  const loadPresetItem = useCallback(
    (preset: FocusAudioPreset) => {
      const parsed = parseYoutubeMediaInput(preset.url);
      if (!parsed) {
        setError('This queued YouTube link is no longer valid.');
        return false;
      }
      setError(null);
      setPlayerError(null);
      setMixNotice(Boolean(parsed.mixListStripped));
      setActiveTarget(parsed);
      setActiveLabel(preset.title);
      setActivePresetId(preset.id);
      applyTarget(parsed);
      return true;
    },
    [applyTarget, setPlayerError]
  );

  useEffect(() => {
    loadPresetItemRef.current = loadPresetItem;
  }, [loadPresetItem]);

  const handleStop = () => {
    destroyPlayer();
    setActiveTarget(null);
    setActiveLabel(null);
    setActivePresetId(null);
    setIsPlaying(false);
    setMixNotice(false);
  };

  const handleLoadSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseYoutubeMediaInput(urlInput);
    if (!parsed) {
      setError('Enter a valid YouTube video URL, playlist URL, or 11-character video ID.');
      return;
    }
    setError(null);
    setPlayerError(null);
    setMixNotice(Boolean(parsed.mixListStripped));
    setActiveTarget(parsed);

    const existing = presetsRef.current.find(
      (item) => parseYoutubeMediaInput(item.url)?.embedUrl === parsed.embedUrl
    );
    if (existing) {
      setActivePresetId(existing.id);
      setActiveLabel(titleInput.trim() || existing.title);
    } else {
      const next = addFocusAudioPreset(titleInput, urlInput);
      setPresets(next);
      presetsRef.current = next;
      setActivePresetId(next[0]?.id ?? null);
      setActiveLabel(
        titleInput.trim() ||
          next[0]?.title ||
          (parsed.kind === 'playlist' ? 'YouTube Playlist' : `Video ${parsed.videoId}`)
      );
    }
    setUrlInput('');
    setTitleInput('');
    applyTarget(parsed);
  };

  const handleAddToQueue = () => {
    const parsed = parseYoutubeMediaInput(urlInput);
    if (!parsed) {
      setError('Enter a valid YouTube URL before adding to queue.');
      return;
    }
    setError(null);
    setMixNotice(Boolean(parsed.mixListStripped));
    setPresets(addFocusAudioPreset(titleInput, urlInput));
    setUrlInput('');
    setTitleInput('');
  };

  const handleRemovePreset = (id: string) => {
    setPresets(removeFocusAudioPreset(id));
    if (activePresetId === id) {
      setActivePresetId(null);
    }
  };

  const handleMovePreset = (fromIndex: number, toIndex: number) => {
    setPresets(reorderFocusAudioPresets(fromIndex, toIndex));
  };

  const handlePrev = () => {
    if (activeTarget?.kind === 'playlist' && presets.length <= 1) {
      stepPlaylist('prev');
      return;
    }
    const currentIndex = presets.findIndex((p) => p.id === activePresetId);
    const prevIndex = resolvePrevTrackIndex({
      currentIndex,
      total: presets.length,
      repeatMode,
    });
    if (prevIndex !== null && presets[prevIndex]) {
      loadPresetItem(presets[prevIndex]);
    }
  };

  const handleNext = () => {
    if (activeTarget?.kind === 'playlist' && presets.length <= 1) {
      stepPlaylist('next');
      return;
    }
    const currentIndex = presets.findIndex((p) => p.id === activePresetId);
    const nextIndex = resolveNextTrackIndex({
      currentIndex,
      total: presets.length,
      repeatMode: repeatMode === 'one' ? 'all' : repeatMode,
      shuffle,
    });
    if (nextIndex !== null && presets[nextIndex]) {
      loadPresetItem(presets[nextIndex]);
    }
  };

  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;
  const canStepQueue =
    presets.length > 1 || (activeTarget?.kind === 'playlist' && presets.length <= 1);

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
            onClick={handleAddToQueue}
            title="Add to queue"
            aria-label="Add YouTube track to queue"
            className="h-8 px-2 rounded-md text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Queue
          </button>
        </div>
        {error && <p className="text-[11px] text-rose-300">{error}</p>}
        {mixNotice && (
          <p className="text-[11px] rounded-md border border-sky-400/25 bg-sky-400/10 px-2 py-1 text-sky-200">
            YouTube Mixes aren&apos;t embeddable — playing this track instead. Add tracks below to
            build a queue.
          </p>
        )}
      </form>

      {activeTarget && (
        <div className="space-y-1.5">
          <div className="w-full aspect-video rounded-md overflow-hidden border border-[var(--border-subtle)] bg-black">
            <div ref={playerHostRef} className="w-full h-full" />
          </div>
          {playerError && <p className="text-[11px] text-rose-300">{playerError}</p>}
          <span
            className="block text-[11px] text-[var(--text-secondary)] truncate"
            title={activeLabel ?? undefined}
          >
            {activeLabel}
          </span>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                disabled={!canStepQueue}
                aria-label="Previous YouTube track"
                title="Previous"
                className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-white/[0.08] text-[var(--text-secondary)] disabled:opacity-40"
              >
                <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause YouTube track' : 'Play YouTube track'}
                title={isPlaying ? 'Pause' : 'Play'}
                className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-white/[0.08] text-[var(--text-primary)]"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={!canStepQueue}
                aria-label="Next YouTube track"
                title="Next"
                className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-white/[0.08] text-[var(--text-secondary)] disabled:opacity-40"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShuffle((prev) => !prev)}
                aria-pressed={shuffle}
                aria-label="Toggle shuffle"
                title={shuffle ? 'Shuffle: On' : 'Shuffle: Off'}
                className={`h-7 w-7 inline-flex items-center justify-center rounded transition-colors ${
                  shuffle
                    ? 'bg-white/[0.12] text-[var(--course-accent)]'
                    : 'text-[var(--text-muted)] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setRepeatMode((prev) => cycleRepeatMode(prev))}
                aria-label={REPEAT_LABELS[repeatMode]}
                title={REPEAT_LABELS[repeatMode]}
                className={`h-7 w-7 inline-flex items-center justify-center rounded transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-white/[0.12] text-[var(--course-accent)]'
                    : 'text-[var(--text-muted)] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <RepeatIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleStop}
              className="h-7 px-2 rounded text-[11px] text-[var(--text-muted)] hover:text-rose-300 hover:bg-white/[0.06] inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              Stop
            </button>
          </div>
        </div>
      )}

      {presets.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            Queue ({presets.length})
          </div>
          <ul className="max-h-36 overflow-y-auto space-y-0.5 pr-0.5">
            {presets.map((preset, index) => {
              const isCurrent = preset.id === activePresetId;
              return (
                <li
                  key={preset.id}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${
                    isCurrent
                      ? 'bg-white/[0.09] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-white/[0.06]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadPresetItem(preset)}
                    className="flex-1 min-w-0 truncate text-left hover:text-white transition-colors"
                    title={preset.title}
                  >
                    {preset.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMovePreset(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move ${preset.title} up`}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1] disabled:opacity-30"
                  >
                    <ChevronUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMovePreset(index, index + 1)}
                    disabled={index === presets.length - 1}
                    aria-label={`Move ${preset.title} down`}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1] disabled:opacity-30"
                  >
                    <ChevronDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemovePreset(preset.id)}
                    aria-label={`Remove ${preset.title}`}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1]"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
