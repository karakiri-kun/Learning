import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import { LogOut, Shield, Sparkles, User, Users } from 'lucide-react';
import { useCloudAccountState } from '../../context/WorkbenchContext';
import { useCourseHubState } from '../../context/courseHubContext';
import { useGovernanceState } from '../../context/governanceContext';
import { useLanguage } from '../../hooks/useLanguage';
import {
  useOfflineSyncStatus,
  type SyncConfidenceTone,
} from '../../hooks/useOfflineSyncStatus';
import { handleMenuKeyDown } from '../../utils/tablistKeyboard';

const SYNC_PILL_TONE_CLASSES: Record<SyncConfidenceTone, string> = {
  emerald: 'bg-tone-ok/10 text-tone-ok border-tone-ok/25',
  amber: 'bg-tone-warn/10 text-tone-warn border-tone-warn/25',
  neutral: 'bg-surface-interactive text-ink-secondary border-subtle',
};

const SYNC_DOT_TONE_CLASSES: Record<SyncConfidenceTone, string> = {
  emerald: 'bg-tone-ok',
  amber: 'bg-tone-warn',
  neutral: 'bg-ink-muted',
};

const StudyGroupsModal = lazy(() =>
  import('../social/StudyGroupsModal').then((m) => ({ default: m.StudyGroupsModal }))
);

export const TopBarAccountControl = memo(function TopBarAccountControl() {
  const { user, isBusy, authError, signIn, signOut } = useCloudAccountState();
  const { activeCourseId } = useCourseHubState();
  const { appVersion, isMaintainer, openConsole } = useGovernanceState();
  const { t, pick } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [studyGroupsOpen, setStudyGroupsOpen] = useState(false);
  const syncStatus = useOfflineSyncStatus(Boolean(user), menuOpen);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  if (!user) {
    return (
      <button
        type="button"
        data-testid="topbar-account-signin"
        onClick={() => void signIn()}
        disabled={isBusy}
        title={authError ?? t('nav.signInTooltip')}
        aria-label={t('nav.signInWithGoogle')}
        className="h-8 px-2.5 sm:px-3 text-xs font-medium text-ink-secondary hover:text-ink-primary bg-surface-interactive hover:bg-white/[0.08] border border-strong rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <User className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
        <span className="hidden sm:inline">{isBusy ? t('nav.signingIn') : t('nav.signIn')}</span>
      </button>
    );
  }

  const initial = (user.displayName || user.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-testid="topbar-account-menu"
        onClick={() => setMenuOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !menuOpen) {
            e.preventDefault();
            setMenuOpen(true);
            requestAnimationFrame(() => {
              menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
            });
          }
        }}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={t('nav.accountMenu')}
        title={user.displayName || user.email}
        className="h-8 px-2.5 text-xs font-medium text-ink-primary bg-surface-interactive hover:bg-white/[0.08] border border-strong rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        {user.photoUrl ? (
          <img
            src={user.photoUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-4 h-4 rounded-full object-cover shrink-0"
          />
        ) : (
          <span
            className="w-4 h-4 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'color-mix(in srgb, var(--course-accent) 45%, var(--surface-panel))' }}
          >
            {initial}
          </span>
        )}
        <span className="hidden lg:inline max-w-[110px] truncate">
          {user.displayName || user.email}
        </span>
      </button>

      {menuOpen && (
        <div
          role="menu"
          onKeyDown={(e) => handleMenuKeyDown(e, () => setMenuOpen(false), triggerRef.current)}
          className="absolute right-0 top-full mt-1.5 w-56 rounded-lg bg-surface-elevated border border-strong shadow-xl p-2 z-50"
        >
          <div className="px-2 py-1.5 border-b border-subtle mb-1">
            <p className="text-xs font-medium text-ink-primary truncate">
              {user.displayName || t('nav.signedIn')}
            </p>
            <p className="text-xs text-ink-muted truncate">{user.email}</p>
            <div
              role="status"
              data-testid="account-sync-status-pill"
              className={`mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${SYNC_PILL_TONE_CLASSES[syncStatus.tone]}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${SYNC_DOT_TONE_CLASSES[syncStatus.tone]}`}
                aria-hidden="true"
              />
              <span className="truncate">{syncStatus.label}</span>
            </div>
          </div>
          {authError && <p className="px-2 py-1 text-xs text-amber-300">{authError}</p>}
          <button
            type="button"
            role="menuitem"
            data-testid="account-menu-study-groups"
            onClick={() => {
              setMenuOpen(false);
              setStudyGroupsOpen(true);
            }}
            className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-ink-secondary hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>{pick('Study Groups', 'Grup Belajar')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="account-menu-whats-new"
            onClick={() => {
              setMenuOpen(false);
              openConsole('releases');
            }}
            className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-ink-secondary hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t('nav.whatsNew', { version: appVersion })}</span>
          </button>
          {isMaintainer && (
            <button
              type="button"
              role="menuitem"
              data-testid="account-menu-maintainer-console"
              onClick={() => {
                setMenuOpen(false);
                openConsole('health');
              }}
              className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-ink-secondary hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
            >
              <Shield
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>{pick('Maintainer Console', 'Konsol Pengelola')}</span>
            </button>
          )}
          <div className="my-1 border-t border-subtle" />
          <button
            type="button"
            role="menuitem"
            disabled={isBusy}
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
            className="w-full min-h-8 px-2 py-1.5 rounded text-left text-xs text-ink-secondary hover:bg-white/[0.06] hover:text-white flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>{t('nav.signOut')}</span>
          </button>
        </div>
      )}
      {studyGroupsOpen && (
        <Suspense fallback={null}>
          <StudyGroupsModal
            isOpen={studyGroupsOpen}
            onClose={() => setStudyGroupsOpen(false)}
            user={user}
            isAuthBusy={isBusy}
            onSignIn={() => void signIn()}
            defaultCourseId={activeCourseId}
          />
        </Suspense>
      )}
    </div>
  );
});
