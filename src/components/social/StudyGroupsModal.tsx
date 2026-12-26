import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, MessageSquare, Plus, Trophy, UserPlus, Users } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CloudUserInfo } from '../../utils/cloudSyncMerge';
import {
  createStudyGroup,
  fetchStudyGroupLeaderboard,
  joinStudyGroup,
  listMyStudyGroups,
  type StudyGroupLeaderboard,
  type StudyGroupRecord,
} from '../../utils/storage/supabaseCommunityClient';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

const DiscordIntegrationPanel = lazy(() => import('./DiscordIntegrationPanel.tsx'));

export interface StudyGroupsModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly user: CloudUserInfo | null;
  readonly isAuthBusy?: boolean;
  readonly onSignIn: () => void;
  readonly defaultCourseId?: string;
}

type ModalTab = 'groups' | 'create' | 'join' | 'discord';
const COURSE_TITLES = new Map<string, string>(COURSE_CATALOG.map((c) => [c.id, c.shortTitle]));

export function StudyGroupsModal({
  isOpen,
  onClose,
  user,
  isAuthBusy = false,
  onSignIn,
  defaultCourseId = 'microprocessor',
}: StudyGroupsModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('groups');
  const [groups, setGroups] = useState<readonly StudyGroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<StudyGroupLeaderboard | null>(null);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [courseId, setCourseId] = useState(defaultCourseId);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const displayName = user?.displayName || user?.email || 'Learner';

  const loadGroups = useCallback(async (preferId?: string) => {
    setLoadingGroups(true);
    setErrorMsg(null);
    try {
      const next = await listMyStudyGroups();
      setGroups(next);
      setSelectedGroupId((prev) =>
        preferId && next.some((g) => g.id === preferId)
          ? preferId
          : prev && next.some((g) => g.id === prev)
            ? prev
            : (next[0]?.id ?? null)
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load study groups.');
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && user) void loadGroups();
  }, [isOpen, user, loadGroups]);

  useEffect(() => {
    if (!isOpen || !user || !selectedGroupId) { setLeaderboard(null); return; }
    let cancelled = false;
    setLoadingBoard(true);
    void fetchStudyGroupLeaderboard(selectedGroupId)
      .then((board) => !cancelled && setLeaderboard(board))
      .catch((err) => !cancelled && setErrorMsg(err instanceof Error ? err.message : 'Unable to load leaderboard.'))
      .finally(() => !cancelled && setLoadingBoard(false));
    return () => { cancelled = true; };
  }, [isOpen, user, selectedGroupId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedGroup = useMemo(() => groups.find((g) => g.id === selectedGroupId) ?? null, [groups, selectedGroupId]);

  const rosterRows = useMemo(() => {
    if (!leaderboard) return [];
    const scoreByUser = new Map(leaderboard.scores.map((s) => [s.userId, s]));
    return leaderboard.members
      .map((m) => {
        const s = scoreByUser.get(m.userId);
        return { userId: m.userId, displayName: s?.displayName || m.displayName, role: m.role, avgMasteryPct: s?.avgMasteryPct ?? null, passed7d: s?.passed7d ?? 0 };
      })
      .sort((a, b) => (b.avgMasteryPct ?? -1) - (a.avgMasteryPct ?? -1) || b.passed7d - a.passed7d);
  }, [leaderboard]);

  if (!isOpen) return null;

  const copyInvite = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) void navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 2000);
  };

  const runGroupMutation = async (fn: () => Promise<string>, fallbackErr: string) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const targetId = await fn();
      await loadGroups(targetId);
      setActiveTab('groups');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : fallbackErr);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (groupName.trim().length < 2) return setErrorMsg('Group name must be at least 2 characters.');
    void runGroupMutation(async () => {
      const created = await createStudyGroup({ name: groupName.trim(), courseId, displayName });
      setGroupName('');
      return created.id;
    }, 'Unable to create study group.');
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return setErrorMsg('Enter a 12-character invite code.');
    void runGroupMutation(async () => {
      const joinedId = await joinStudyGroup({ inviteCode: inviteCodeInput.trim(), displayName });
      setInviteCodeInput('');
      return joinedId;
    }, 'Invalid study group invite code.');
  };

  const switchTab = (tab: ModalTab) => { setErrorMsg(null); setActiveTab(tab); };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Study Groups"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <OverlayShell
        data-testid="study-groups-modal"
        title="Study Groups"
        icon={<Users className="w-4 h-4 text-ink-secondary" aria-hidden="true" />}
        onClose={onClose}
        closeAriaLabel="Close Study Groups"
        className="w-full max-w-2xl max-h-[85vh]"
      >
        {!user ? (
          <div data-testid="study-groups-signed-out" className="flex flex-col min-h-0 flex-1">
            <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-subtle bg-surface-panel">
              <Button variant="ghost" size="sm" active={activeTab !== 'discord'} onClick={() => switchTab('groups')}>
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Study Groups</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-testid="study-groups-tab-discord"
                active={activeTab === 'discord'}
                onClick={() => switchTab('discord')}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Discord</span>
              </Button>
            </div>
            {activeTab === 'discord' ? (
              <div className="p-4 overflow-y-auto min-h-0 flex-1">
                <Suspense fallback={<p className="text-xs text-ink-muted py-4">Loading Discord integration…</p>}>
                  <DiscordIntegrationPanel defaultCourseId={defaultCourseId} />
                </Suspense>
              </div>
            ) : (
              <div className="p-6 text-center space-y-4">
                <div className="mx-auto w-10 h-10 rounded-xl bg-surface-elevated border border-subtle flex items-center justify-center">
                  <Users className="w-5 h-5 text-ink-secondary" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="text-sm font-semibold text-ink-primary">Sign in to join Study Groups</h2>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    Study Groups sync securely with Cloud Sync so you can share invite codes, track weekly mastery, and study with classmates.
                  </p>
                </div>
                <Button variant="primary" onClick={onSignIn} disabled={isAuthBusy}>
                  {isAuthBusy ? 'Signing in...' : 'Sign in with Cloud Sync'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div data-testid="study-groups-signed-in" className="flex flex-col min-h-0 flex-1">
            <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-subtle bg-surface-panel flex-wrap">
              <Button variant="ghost" size="sm" active={activeTab === 'groups'} onClick={() => switchTab('groups')}>
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>My Groups ({groups.length})</span>
              </Button>
              <Button variant="ghost" size="sm" active={activeTab === 'create'} onClick={() => switchTab('create')}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Group</span>
              </Button>
              <Button variant="ghost" size="sm" active={activeTab === 'join'} onClick={() => switchTab('join')}>
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Join Group</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-testid="study-groups-tab-discord"
                active={activeTab === 'discord'}
                onClick={() => switchTab('discord')}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Discord</span>
              </Button>
            </div>
            {errorMsg && (
              <div role="alert" className="mx-4 mt-3 px-3 py-2 rounded-lg bg-rose-500/12 border border-rose-400/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
            <div className="p-4 overflow-y-auto min-h-0 flex-1">
              {activeTab === 'groups' && (
                loadingGroups && groups.length === 0 ? (
                  <p className="text-xs text-ink-muted py-6 text-center">Loading study groups...</p>
                ) : groups.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-xs text-ink-secondary">
                      No study groups yet. Create one for an invite code or join a classmate&apos;s group.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <Button variant="primary" size="sm" onClick={() => switchTab('create')}>Create Group</Button>
                      <Button variant="secondary" size="sm" onClick={() => switchTab('join')}>Join with Code</Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-4">
                    <div className="space-y-1.5">
                      {groups.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGroupId(g.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                            g.id === selectedGroup?.id
                              ? 'bg-surface-elevated border-strong text-ink-primary'
                              : 'bg-surface-panel border-subtle text-ink-secondary hover:bg-surface-elevated'
                          }`}
                        >
                          <div className="font-semibold truncate">{g.name}</div>
                          <div className="text-ink-muted truncate mt-0.5">{COURSE_TITLES.get(g.courseId) ?? g.courseId}</div>
                        </button>
                      ))}
                    </div>
                    {selectedGroup && (
                      <div className="rounded-xl bg-surface-panel border border-subtle p-3.5 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-2.5">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-ink-primary truncate">{selectedGroup.name}</h3>
                            <p className="text-xs text-ink-muted">{COURSE_TITLES.get(selectedGroup.courseId) ?? selectedGroup.courseId}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <code className="px-2 py-1 rounded bg-surface-elevated border border-subtle text-xs font-mono text-ink-primary">
                              {selectedGroup.inviteCode}
                            </code>
                            <Button variant="secondary" size="sm" onClick={() => copyInvite(selectedGroup.inviteCode)}>
                              {copiedCode === selectedGroup.inviteCode ? (
                                <><Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /><span>Copied</span></>
                              ) : (
                                <><Copy className="w-3.5 h-3.5" aria-hidden="true" /><span>Copy</span></>
                              )}
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-ink-secondary">Weekly Leaderboard &amp; Roster</div>
                          {loadingBoard ? (
                            <p className="text-xs text-ink-muted py-3">Loading members...</p>
                          ) : rosterRows.length === 0 ? (
                            <p className="text-xs text-ink-muted py-3">No members found yet.</p>
                          ) : (
                            <div className="divide-y divide-subtle rounded-lg border border-subtle bg-surface-canvas overflow-hidden">
                              {rosterRows.map((row, idx) => (
                                <div key={row.userId} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono text-ink-muted w-4 shrink-0">{idx + 1}.</span>
                                    <span className="font-medium text-ink-primary truncate">{row.displayName}</span>
                                    {row.role === 'owner' && (
                                      <span className="px-1.5 py-0.5 rounded bg-surface-elevated border border-subtle text-ink-muted">Owner</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0 font-mono text-ink-secondary">
                                    <span>{row.avgMasteryPct !== null ? `${row.avgMasteryPct}%` : '—'}</span>
                                    <span className="text-ink-muted">{row.passed7d} / 7d</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
              {activeTab === 'create' && (
                <form onSubmit={handleCreate} className="space-y-4 max-w-md">
                  <div className="space-y-1.5">
                    <label htmlFor="study-group-name" className="block text-xs font-medium text-ink-secondary">Group Name</label>
                    <input id="study-group-name" type="text" required minLength={2} maxLength={80} value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="e.g. Week 8 Microprocessor Crew" className="w-full px-3 py-2 rounded-lg bg-surface-panel border border-strong text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="study-group-course" className="block text-xs font-medium text-ink-secondary">Course</label>
                    <select id="study-group-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-panel border border-strong text-xs text-ink-primary focus:outline-none">
                      {COURSE_CATALOG.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
                    </select>
                  </div>
                  <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Creating...' : 'Create Study Group'}</Button>
                </form>
              )}
              {activeTab === 'join' && (
                <form onSubmit={handleJoin} className="space-y-4 max-w-md">
                  <div className="space-y-1.5">
                    <label htmlFor="study-group-invite-code" className="block text-xs font-medium text-ink-secondary">12-Character Invite Code</label>
                    <input id="study-group-invite-code" type="text" required value={inviteCodeInput} onChange={(e) => setInviteCodeInput(e.target.value)} placeholder="Paste invite code" className="w-full px-3 py-2 rounded-lg bg-surface-panel border border-strong text-xs font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none" />
                  </div>
                  <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Joining...' : 'Join Study Group'}</Button>
                </form>
              )}
              {activeTab === 'discord' && (
                <Suspense fallback={<p className="text-xs text-ink-muted py-4">Loading Discord integration…</p>}>
                  <DiscordIntegrationPanel defaultCourseId={defaultCourseId} defaultDisplayName={displayName} />
                </Suspense>
              )}
            </div>
          </div>
        )}
      </OverlayShell>
    </div>
  );
}
