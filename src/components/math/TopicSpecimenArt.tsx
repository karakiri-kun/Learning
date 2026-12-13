import { memo } from 'react';
import { Sliders } from 'lucide-react';
import type { MathVisualizerKind } from '../../types/course';
import { renderTopicSpecimenSvg } from './topicSpecimenSvgs';

interface TopicSpecimenArtProps {
  kind: MathVisualizerKind;
  moduleId?: string;
  variant?: 'card' | 'hero';
  locked?: boolean;
  isLabOpen?: boolean;
  onToggleLab?: () => void;
}

export const TopicSpecimenArt = memo(function TopicSpecimenArt({
  kind,
  moduleId,
  variant = 'card',
  locked = false,
  isLabOpen = false,
  onToggleLab,
}: TopicSpecimenArtProps) {
  const heightClass = variant === 'hero' ? 'h-32 sm:h-36' : 'h-[108px]';
  const surfaceStyle = {
    background: locked
      ? 'radial-gradient(circle at 80% 18%, color-mix(in srgb, var(--course-accent) 9%, transparent), transparent 70%), #090C12'
      : 'radial-gradient(circle at 80% 18%, color-mix(in srgb, var(--course-accent) 16%, transparent), transparent 70%), #090C12',
  };

  if (variant === 'hero' && onToggleLab) {
    return (
      <button
        type="button"
        onClick={onToggleLab}
        aria-expanded={isLabOpen}
        data-testid="topic-specimen-lab-trigger"
        className={`group relative w-full ${heightClass} rounded-lg overflow-hidden border border-white/[0.07] hover:border-[var(--border-strong)] text-[var(--text-primary)] text-left transition-colors`}
        style={surfaceStyle}
      >
        <div className="w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.02]">
          {renderTopicSpecimenSvg(kind, moduleId)}
        </div>
        <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 bg-[#0B0D11]/85 text-[11px] font-medium text-[var(--text-primary)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150">
          <Sliders className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
          <span>{isLabOpen ? 'Hide lab' : 'Interactive lab'}</span>
        </span>
      </button>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-lg overflow-hidden border border-white/[0.06] text-[var(--text-primary)]`}
      style={surfaceStyle}
    >
      <div
        className={`w-full h-full transition-transform duration-200 ease-out ${
          locked ? '' : 'group-hover:scale-[1.02]'
        }`}
      >
        {renderTopicSpecimenSvg(kind, moduleId)}
      </div>
      {locked && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#090C12]/48"
        />
      )}
    </div>
  );
});
