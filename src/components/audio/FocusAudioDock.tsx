import { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, Minus } from 'lucide-react';
import { FocusAudioLocalTab } from './FocusAudioLocalTab';
import { FocusAudioYoutubeTab } from './FocusAudioYoutubeTab';

interface FocusAudioDockProps {
  isOpen: boolean;
  onClose: () => void;
  onActiveChange: (isActive: boolean) => void;
}

type AudioMode = 'youtube' | 'local';

export function FocusAudioDock({ isOpen, onClose, onActiveChange }: FocusAudioDockProps) {
  const [mode, setMode] = useState<AudioMode>('youtube');
  const [isYoutubeActive, setIsYoutubeActive] = useState(false);
  const [isLocalPlaying, setIsLocalPlaying] = useState(false);
  const dockRef = useRef<HTMLElement | null>(null);

  const handleYoutubeActiveChange = useCallback((active: boolean) => {
    setIsYoutubeActive(active);
  }, []);

  const handleLocalPlayingChange = useCallback((playing: boolean) => {
    setIsLocalPlaying(playing);
  }, []);

  useEffect(() => {
    onActiveChange(isYoutubeActive || isLocalPlaying);
  }, [isLocalPlaying, isYoutubeActive, onActiveChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target) return;
      if (dockRef.current?.contains(target)) return;
      if (
        target.closest('[data-testid="topbar-focus-audio-btn"]') ||
        target.closest('[data-testid="topic-mode-focus-audio-btn"]')
      ) {
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          className="sm:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
        />
      )}
      <aside
        ref={dockRef}
        data-testid="focus-audio-dock"
        aria-label="Focus Audio Player"
        aria-hidden={!isOpen}
        className={`fixed top-12 sm:top-14 right-3 sm:right-4 lg:right-[calc(var(--workbench-right-drawer-px,0px)+1rem)] z-50 w-[340px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] ring-1 ring-white/10 shadow-2xl transition-all duration-150 ${
          isOpen
            ? 'opacity-100 pointer-events-auto translate-y-0 visible'
            : 'opacity-0 pointer-events-none -translate-y-1 invisible'
        }`}
      >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Headphones
            className="w-3.5 h-3.5"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span>Focus Audio</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse Focus Audio panel"
          title="Collapse (audio keeps playing)"
          className="h-6 w-6 rounded inline-flex items-center justify-center text-[var(--text-muted)] hover:text-white hover:bg-white/[0.08] transition-colors"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-3 space-y-3">
        <div
          role="tablist"
          aria-label="Focus Audio source"
          className="grid grid-cols-2 p-0.5 rounded-md bg-white/[0.04] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'youtube'}
            onClick={() => setMode('youtube')}
            className={`h-7 rounded text-xs font-medium transition-colors ${
              mode === 'youtube'
                ? 'bg-white/[0.1] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            YouTube
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'local'}
            onClick={() => setMode('local')}
            className={`h-7 rounded text-xs font-medium transition-colors ${
              mode === 'local'
                ? 'bg-white/[0.1] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Local Files
          </button>
        </div>

        {/* Keep both tabs mounted so switching modes or collapsing does not kill active playback */}
        <div className={mode === 'youtube' ? 'block' : 'hidden'}>
          <FocusAudioYoutubeTab onActiveChange={handleYoutubeActiveChange} />
        </div>
        <div className={mode === 'local' ? 'block' : 'hidden'}>
          <FocusAudioLocalTab onPlayingChange={handleLocalPlayingChange} />
        </div>
      </div>
      </aside>
    </>
  );
}
