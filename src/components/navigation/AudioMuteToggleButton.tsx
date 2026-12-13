import { memo } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useAudioMute } from '../../hooks/useAudioMute.ts';
import { useLanguage } from '../../hooks/useLanguage.ts';

interface AudioMuteToggleButtonProps {
  variant: 'rail' | 'topbar';
  collapsed?: boolean;
}

export const AudioMuteToggleButton = memo(function AudioMuteToggleButton({
  variant,
  collapsed = false,
}: AudioMuteToggleButtonProps) {
  const { isMuted, toggleMute } = useAudioMute();
  const { t } = useLanguage();
  const label = isMuted ? t('nav.soundOff') : t('nav.soundOn');
  const title = isMuted ? t('nav.unmuteTitle') : t('nav.muteTitle');

  if (variant === 'topbar') {
    return (
      <button
        type="button"
        data-testid="topbar-audio-mute-toggle"
        onClick={toggleMute}
        aria-pressed={isMuted}
        aria-label={title}
        title={title}
        className={`min-h-8 sm:min-h-9 px-2 py-1 rounded-md text-xs font-medium inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)] ${
          isMuted
            ? 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
            : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
        }`}
      >
        {isMuted ? (
          <VolumeX className="w-3.5 h-3.5 text-amber-300/90" aria-hidden="true" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid="nav-rail-audio-mute-toggle"
      onClick={toggleMute}
      aria-pressed={isMuted}
      aria-label={title}
      title={title}
      className={`w-full min-h-9 px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2.5 transition-colors ${
        isMuted
          ? 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
          : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.05]'
      } ${collapsed ? 'justify-center px-0' : ''}`}
    >
      {isMuted ? (
        <VolumeX className="w-4 h-4 shrink-0 text-amber-300/90" aria-hidden="true" />
      ) : (
        <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
});
