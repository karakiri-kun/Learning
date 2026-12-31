import { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { OverlayShell } from '../ui/OverlayShell';
import { SegmentedControl, type SegmentedControlOption } from '../ui/SegmentedControl';
import { FocusAudioLocalTab } from './FocusAudioLocalTab';
import { FocusAudioYoutubeTab } from './FocusAudioYoutubeTab';

interface FocusAudioDockProps {
  isOpen: boolean;
  onClose: () => void;
  onActiveChange: (isActive: boolean) => void;
}

type AudioMode = 'youtube' | 'local';

const AUDIO_MODE_OPTIONS: readonly SegmentedControlOption<AudioMode>[] = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'local', label: 'Local Files' },
];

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
      <ModalDialog
        isOpen={isOpen}
        role="presentation"
        bare
        backdropClassName="sm:hidden z-40 bg-black/45 backdrop-blur-[1px]"
        onClose={onClose}
        dismissOnEscape={false}
      >
        <span className="sr-only">Close audio dock</span>
      </ModalDialog>
      <aside
        ref={dockRef}
        data-testid="focus-audio-dock"
        aria-label="Focus Audio Player"
        aria-hidden={!isOpen}
        className={`fixed top-12 sm:top-14 right-3 sm:right-4 lg:right-[calc(var(--workbench-right-drawer-px,0px)+1rem)] z-50 w-[340px] max-w-[calc(100vw-2rem)] transition-all duration-150 ${
          isOpen
            ? 'opacity-100 pointer-events-auto translate-y-0 visible'
            : 'opacity-0 pointer-events-none -translate-y-1 invisible'
        }`}
      >
        <OverlayShell
          title="Focus Audio"
          icon={
            <Headphones
              className="w-3.5 h-3.5"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
          }
          onClose={onClose}
          closeAriaLabel="Collapse Focus Audio panel"
          className="max-h-[calc(100vh-4.5rem)]"
        >
          <div className="p-3 space-y-3 overflow-y-auto">
            <SegmentedControl
              ariaLabel="Focus Audio source"
              options={AUDIO_MODE_OPTIONS}
              value={mode}
              onChange={setMode}
              size="sm"
              className="w-full grid grid-cols-2"
            />

            {/* Keep both tabs mounted so switching modes or collapsing does not kill active playback */}
            <div className={mode === 'youtube' ? 'block' : 'hidden'}>
              <FocusAudioYoutubeTab onActiveChange={handleYoutubeActiveChange} />
            </div>
            <div className={mode === 'local' ? 'block' : 'hidden'}>
              <FocusAudioLocalTab onPlayingChange={handleLocalPlayingChange} />
            </div>
          </div>
        </OverlayShell>
      </aside>
    </>
  );
}
