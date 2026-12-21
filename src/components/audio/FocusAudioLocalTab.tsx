import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  cycleRepeatMode,
  reorderQueueItem,
  resolveNextTrackIndex,
  resolvePrevTrackIndex,
  type FocusAudioRepeatMode,
} from '../../utils/focusAudioQueue';

interface LocalTrack {
  id: string;
  name: string;
  url: string;
}

interface FocusAudioLocalTabProps {
  onPlayingChange: (isPlaying: boolean) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function FocusAudioLocalTab({ onPlayingChange }: FocusAudioLocalTabProps) {
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [repeatMode, setRepeatMode] = useState<FocusAudioRepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const activeIndex = tracks.findIndex((t) => t.id === activeTrackId);
  const activeTrack = activeIndex >= 0 ? tracks[activeIndex] : null;

  useEffect(() => {
    onPlayingChange(isPlaying && Boolean(activeTrack));
  }, [activeTrack, isPlaying, onPlayingChange]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [isMuted, volume]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const addFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const added: LocalTrack[] = [];
      for (const file of Array.from(fileList)) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(file.name)) {
          continue;
        }
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.add(url);
        added.push({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name.replace(/\.[^/.]+$/, ''),
          url,
        });
      }
      if (added.length === 0) return;
      setTracks((prev) => [...prev, ...added]);
      setActiveTrackId((prev) => prev ?? added[0].id);
    },
    []
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  const handleTogglePlay = async () => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    if (isPlaying) {
      el.pause();
    } else {
      try {
        await el.play();
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleSelectTrack = (id: string) => {
    setActiveTrackId(id);
    setCurrentTime(0);
    setDuration(0);
  };

  const handlePrevTrack = () => {
    const prevIdx = resolvePrevTrackIndex({
      currentIndex: activeIndex,
      total: tracks.length,
      repeatMode,
    });
    if (prevIdx !== null && tracks[prevIdx]) {
      handleSelectTrack(tracks[prevIdx].id);
    }
  };

  const handleNextTrack = (options?: { auto?: boolean }) => {
    const effectiveMode = !options?.auto && repeatMode === 'one' ? 'all' : repeatMode;
    const nextIdx = resolveNextTrackIndex({
      currentIndex: activeIndex,
      total: tracks.length,
      repeatMode: effectiveMode,
      shuffle,
    });
    if (nextIdx !== null && tracks[nextIdx]) {
      handleSelectTrack(tracks[nextIdx].id);
    } else if (options?.auto) {
      setIsPlaying(false);
    }
  };

  const handleMoveTrack = (fromIndex: number, toIndex: number) => {
    setTracks((prev) => reorderQueueItem(prev, fromIndex, toIndex));
  };

  const handleRemoveTrack = (id: string) => {
    setTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
        objectUrlsRef.current.delete(target.url);
      }
      const next = prev.filter((t) => t.id !== id);
      if (activeTrackId === id) {
        setActiveTrackId(next[0]?.id ?? null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
      }
      return next;
    });
  };

  const handleClearQueue = () => {
    tracks.forEach((t) => {
      URL.revokeObjectURL(t.url);
      objectUrlsRef.current.delete(t.url);
    });
    setTracks([]);
    setActiveTrackId(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    el.load();
    if (isPlaying) {
      void el.play().catch(() => setIsPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrack?.url]);

  return (
    <div className="space-y-3">
      <audio
        ref={audioRef}
        src={activeTrack?.url}
        loop={repeatMode === 'one'}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => {
          if (repeatMode !== 'one') {
            handleNextTrack({ auto: true });
          }
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-md border border-dashed p-3 text-center transition-colors ${
          isDragOver
            ? 'border-[var(--course-accent)] bg-white/[0.06]'
            : 'border-[var(--border-subtle)] bg-white/[0.02]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
          aria-label="Add local audio files"
        />
        <p className="text-[11px] text-[var(--text-muted)] mb-2">
          Drop audio files here (never uploaded or cached)
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-7 px-2.5 rounded-md text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] border border-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add audio files
        </button>
      </div>

      {activeTrack && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-white/[0.03] p-2.5 space-y-2">
          <div className="text-xs font-medium text-[var(--text-primary)] truncate" title={activeTrack.name}>
            {activeTrack.name}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] w-8">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={Math.min(currentTime, duration || 0)}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCurrentTime(next);
                if (audioRef.current) audioRef.current.currentTime = next;
              }}
              aria-label="Seek track position"
              className="flex-1 h-1 accent-[var(--course-accent)] cursor-pointer"
            />
            <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] w-8 text-right">
              {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevTrack}
                disabled={tracks.length < 2}
                aria-label="Previous track"
                className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-white/[0.08] text-[var(--text-secondary)] disabled:opacity-40"
              >
                <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={isPlaying ? 'Pause local audio' : 'Play local audio'}
                className="h-7 w-7 inline-flex items-center justify-center rounded bg-[var(--course-accent)] text-[var(--course-accent-fg)] hover:opacity-90 transition-opacity"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNextTrack()}
                disabled={tracks.length < 2}
                aria-label="Next track"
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
                aria-label={
                  repeatMode === 'off'
                    ? 'Repeat: Off'
                    : repeatMode === 'all'
                      ? 'Repeat: All'
                      : 'Repeat: One'
                }
                title={
                  repeatMode === 'off'
                    ? 'Repeat: Off'
                    : repeatMode === 'all'
                      ? 'Repeat: All'
                      : 'Repeat: One'
                }
                className={`h-7 w-7 inline-flex items-center justify-center rounded transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-white/[0.12] text-[var(--course-accent)]'
                    : 'text-[var(--text-muted)] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-label={isMuted ? 'Unmute local player' : 'Mute local player'}
                className="h-6 w-6 inline-flex items-center justify-center rounded hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-white"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setVolume(next);
                  if (next > 0 && isMuted) setIsMuted(false);
                }}
                aria-label="Local audio volume"
                className="w-16 h-1 accent-[var(--course-accent)] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {tracks.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Queue ({tracks.length})
            </span>
            <button
              type="button"
              onClick={handleClearQueue}
              className="text-[11px] text-[var(--text-muted)] hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              Clear
            </button>
          </div>
          <ul className="max-h-36 overflow-y-auto space-y-0.5 pr-0.5">
            {tracks.map((track, index) => {
              const isCurrent = track.id === activeTrackId;
              return (
                <li
                  key={track.id}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${
                    isCurrent
                      ? 'bg-white/[0.09] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-white/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectTrack(track.id)}
                    className="flex-1 min-w-0 truncate text-left"
                    title={track.name}
                  >
                    {track.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveTrack(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move ${track.name} up`}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1] disabled:opacity-30"
                  >
                    <ChevronUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveTrack(index, index + 1)}
                    disabled={index === tracks.length - 1}
                    aria-label={`Move ${track.name} down`}
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.1] disabled:opacity-30"
                  >
                    <ChevronDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveTrack(track.id)}
                    aria-label={`Remove ${track.name}`}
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
