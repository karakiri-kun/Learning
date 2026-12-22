import { memo } from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage.ts';

interface LanguageToggleButtonProps {
  variant?: 'topbar' | 'segmented';
}

export const LanguageToggleButton = memo(function LanguageToggleButton({
  variant = 'topbar',
}: LanguageToggleButtonProps) {
  const { lang, isId, setLang, toggleLang, t } = useLanguage();

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label={t('nav.languageLabel')}
        data-testid="preferences-language-toggle"
        className="inline-flex items-center rounded-lg bg-white/[0.04] border border-[var(--border-subtle)] p-0.5"
      >
        <button
          type="button"
          onClick={() => setLang('en')}
          aria-pressed={!isId}
          data-testid="lang-option-en"
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            !isId
              ? 'bg-[var(--course-accent)] text-surface-canvas font-semibold'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          English
        </button>
        <button
          type="button"
          onClick={() => setLang('id')}
          aria-pressed={isId}
          data-testid="lang-option-id"
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            isId
              ? 'bg-[var(--course-accent)] text-surface-canvas font-semibold'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          Bahasa Indonesia
        </button>
      </div>
    );
  }

  const title = isId ? t('nav.switchToEn') : t('nav.switchToId');

  return (
    <button
      type="button"
      data-testid="topbar-language-toggle"
      onClick={toggleLang}
      aria-label={title}
      title={title}
      className="h-8 px-2 rounded-md text-xs font-mono font-semibold text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-[var(--border-subtle)] inline-flex items-center gap-1 shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
    >
      <Languages className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
      <span>{lang.toUpperCase()}</span>
    </button>
  );
});
