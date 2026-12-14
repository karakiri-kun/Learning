import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type { PlannerState } from '../types/workbench';
import type { CloudCustomProblemRecord, CloudUserInfo } from '../utils/cloudSyncMerge';
import { setActiveGovernanceFeatureFlags } from '../utils/governance/governanceFlagRuntime';
import {
  DEFAULT_GOVERNANCE_CONFIG,
  sanitizeGovernanceRuntimeConfig,
  type GovernanceRuntimeConfig,
} from '../utils/governance/governancePolicy';
import {
  COURSE_RELEASE_MANIFEST,
  detectPendingLearnerUpdates,
  getCurrentSeenCourseRevisions,
  sanitizeSeenCourseRevisions,
  WORKBENCH_APP_VERSION,
  type PendingCourseUpdateNotice,
  type SeenCourseRevisions,
} from '../utils/governance/releaseManifest';
import type { GovernanceHealthReport } from '../utils/governance/runtimeIntegrityAudit';
import { createLazyModuleLoader } from '../utils/lazyClientModule';
import { fetchGovernanceRuntimeViaRest } from '../utils/governance/governanceRestClient';
import {
  loadGovernancePersistenceAdapter,
  type GovernancePersistenceAdapter,
} from '../utils/storage/cloudPersistenceAdapter';
import { clearNonEssentialStorageCaches } from '../utils/storageRegistry';

export type GovernanceConsoleTab = 'releases' | 'health' | 'controls';

const SEEN_REVISIONS_STORAGE_KEY = 'mastery-workbench:seen-course-revisions:v1';
const GOVERNANCE_CACHE_STORAGE_KEY = 'mastery-workbench:governance-runtime-cache:v1';
const GOVERNANCE_CACHE_TTL_MS = 15 * 60 * 1000;

const governanceCloudLoader: { load: () => Promise<GovernancePersistenceAdapter> } = {
  load: loadGovernancePersistenceAdapter,
};
const runtimeAuditLoader = createLazyModuleLoader(
  () => import('../utils/governance/runtimeIntegrityAudit')
);

const INITIAL_GOVERNANCE_QUERY: { open: boolean; tab: GovernanceConsoleTab } = (() => {
  if (typeof window === 'undefined') return { open: false, tab: 'releases' };
  const params = new URLSearchParams(window.location.search);
  const open = params.get('governance') === '1';
  const rawTab = params.get('govTab');
  const tab: GovernanceConsoleTab =
    rawTab === 'health' || rawTab === 'controls' || rawTab === 'releases' ? rawTab : 'releases';
  return { open, tab };
})();

interface CachedGovernanceEnvelope {
  fetchedAtMs: number;
  config: GovernanceRuntimeConfig;
}

function readSeenRevisionsFromStorage(): {
  revisions: SeenCourseRevisions;
  hasStored: boolean;
} {
  if (typeof window === 'undefined') {
    return { revisions: getCurrentSeenCourseRevisions(), hasStored: false };
  }
  try {
    const raw = window.localStorage.getItem(SEEN_REVISIONS_STORAGE_KEY);
    if (!raw) {
      return { revisions: {}, hasStored: false };
    }
    return {
      revisions: sanitizeSeenCourseRevisions(JSON.parse(raw)),
      hasStored: true,
    };
  } catch {
    return { revisions: {}, hasStored: false };
  }
}

function writeSeenRevisionsToStorage(revisions: SeenCourseRevisions): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEEN_REVISIONS_STORAGE_KEY, JSON.stringify(revisions));
  } catch {
    // Ignore quota errors on private browsing
  }
}

function readCachedGovernanceConfig(): CachedGovernanceEnvelope | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GOVERNANCE_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedGovernanceEnvelope>;
    if (typeof parsed.fetchedAtMs !== 'number' || !parsed.config) return null;
    return {
      fetchedAtMs: parsed.fetchedAtMs,
      config: sanitizeGovernanceRuntimeConfig(parsed.config),
    };
  } catch {
    return null;
  }
}

function writeCachedGovernanceConfig(config: GovernanceRuntimeConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const envelope: CachedGovernanceEnvelope = {
      fetchedAtMs: Date.now(),
      config,
    };
    window.localStorage.setItem(GOVERNANCE_CACHE_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage failures
  }
}

function isLocalhostPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export interface UseGovernanceRuntimeOptions {
  cloudUser: CloudUserInfo | null;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  plannerState: Pick<PlannerState, 'blocks'>;
  rustCompletedCount: number;
  ieeeCompletedCount?: number;
  staleTaskCount: number;
  customProblems: readonly CloudCustomProblemRecord[];
  tombstoneCount: number;
}

export function useGovernanceRuntime(options: UseGovernanceRuntimeOptions) {
  const {
    cloudUser,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    plannerState,
    rustCompletedCount,
    ieeeCompletedCount = 0,
    staleTaskCount,
    customProblems,
    tombstoneCount,
  } = options;

  const [cloudConfig, setCloudConfig] = useState<GovernanceRuntimeConfig>(() => {
    const cached = readCachedGovernanceConfig();
    return cached ? cached.config : DEFAULT_GOVERNANCE_CONFIG;
  });
  const [localPreviewConfig, setLocalPreviewConfig] = useState<GovernanceRuntimeConfig | null>(
    null
  );
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'loading' | 'synced' | 'saving' | 'error'>(
    'idle'
  );
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastMaintenanceMessage, setLastMaintenanceMessage] = useState<string | null>(null);

  const [seenState, setSeenState] = useState(() => readSeenRevisionsFromStorage());
  const [isConsoleOpen, setIsConsoleOpen] = useState<boolean>(INITIAL_GOVERNANCE_QUERY.open);
  const [consoleTab, setConsoleTab] = useState<GovernanceConsoleTab>(INITIAL_GOVERNANCE_QUERY.tab);
  const [healthReport, setHealthReport] = useState<GovernanceHealthReport | null>(null);

  const [isCloudMaintainer, setIsCloudMaintainer] = useState(false);

  useEffect(() => {
    const uid = cloudUser?.uid;
    if (!uid) {
      setIsCloudMaintainer(false);
      return;
    }
    let cancelled = false;
    void governanceCloudLoader
      .load()
      .then((mod) => mod.checkCloudMaintainerAccess(uid))
      .then((allowed) => {
        if (!cancelled) setIsCloudMaintainer(allowed);
      })
      .catch(() => {
        if (!cancelled) setIsCloudMaintainer(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cloudUser?.uid]);

  const isMaintainer = isCloudMaintainer;
  const isDevPreview = useMemo(() => isLocalhostPreview(), []);
  const canInspectGovernance = isMaintainer || isDevPreview;

  const effectiveConfig = localPreviewConfig ?? cloudConfig;

  // Initialize seen revisions silently for brand-new learners so they never see stale update banners
  useEffect(() => {
    if (seenState.hasStored) return;
    const mathTracks = [
      ...Object.values(mathProgressByCourse ?? {}),
      probabilityProgress,
      signalsProgress,
      linalgProgress,
      ieee754Progress,
    ];
    const hasPriorMath =
      mathTracks.some(
        (prog) =>
          (prog?.completedProblemIds.length ?? 0) > 0 || (prog?.passedTrapIds.length ?? 0) > 0
      ) ||
      plannerState.blocks.some((b) => Boolean(b.courseId && b.courseId !== 'rust'));
    if (!hasPriorMath && rustCompletedCount === 0 && ieeeCompletedCount === 0) {
      const current = getCurrentSeenCourseRevisions();
      writeSeenRevisionsToStorage(current);
      setSeenState({ revisions: current, hasStored: true });
    }
  }, [
    seenState.hasStored,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    plannerState.blocks,
    rustCompletedCount,
    ieeeCompletedCount,
  ]);

  const pendingUpdates = useMemo<PendingCourseUpdateNotice[]>(
    () =>
      detectPendingLearnerUpdates({
        seenRevisions: seenState.revisions,
        hasStoredSeenRevisions: seenState.hasStored,
        mathProgressByCourse,
        probabilityProgress,
        signalsProgress,
        linalgProgress,
        ieee754Progress,
        plannerState,
        rustCompletedCount,
        ieeeCompletedCount,
      }),
    [
      seenState,
      mathProgressByCourse,
      probabilityProgress,
      signalsProgress,
      linalgProgress,
      ieee754Progress,
      plannerState,
      rustCompletedCount,
      ieeeCompletedCount,
    ]
  );

  const refreshCloudGovernance = useCallback(async (force = false) => {
    const cached = readCachedGovernanceConfig();
    if (!force && cached && Date.now() - cached.fetchedAtMs < GOVERNANCE_CACHE_TTL_MS) {
      setCloudConfig(cached.config);
      setCloudStatus('synced');
      return;
    }
    setCloudStatus('loading');
    setCloudError(null);
    try {
      const remote = await fetchGovernanceRuntimeViaRest();
      const resolved = remote ?? DEFAULT_GOVERNANCE_CONFIG;
      setCloudConfig(resolved);
      writeCachedGovernanceConfig(resolved);
      setCloudStatus('synced');
    } catch (err) {
      setCloudStatus('error');
      setCloudError(
        err instanceof Error ? err.message.slice(0, 220) : 'Could not load cloud governance config.'
      );
    }
  }, []);

  // Lazy one-time fetch after initial paint only if cache is absent or expired
  useEffect(() => {
    const cached = readCachedGovernanceConfig();
    if (cached && Date.now() - cached.fetchedAtMs < GOVERNANCE_CACHE_TTL_MS) {
      return;
    }
    const timer = window.setTimeout(() => {
      void refreshCloudGovernance(false);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [refreshCloudGovernance]);

  // Support `Ctrl+Shift+G` shortcut exclusively for maintainers or local dev inspection
  useEffect(() => {
    if (typeof window === 'undefined' || !canInspectGovernance) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setIsConsoleOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInspectGovernance]);

  const runLiveHealthAudit = useCallback(async (): Promise<GovernanceHealthReport> => {
    const mod = await runtimeAuditLoader.load();
    const report = mod.runRuntimeIntegrityAudit({
      governanceConfig: effectiveConfig,
      customProblems,
      staleTaskCount,
      tombstoneCount,
      storageEntries: mod.readBrowserLocalStorageEntries(),
    });
    setHealthReport(report);
    return report;
  }, [effectiveConfig, customProblems, staleTaskCount, tombstoneCount]);

  useEffect(() => {
    setActiveGovernanceFeatureFlags(effectiveConfig.featureFlags);
  }, [effectiveConfig.featureFlags]);

  useEffect(() => {
    if (isConsoleOpen && canInspectGovernance) {
      void runLiveHealthAudit();
    }
  }, [canInspectGovernance, isConsoleOpen, runLiveHealthAudit]);

  const openConsole = useCallback((tab: GovernanceConsoleTab = 'releases') => {
    setConsoleTab(tab);
    setIsConsoleOpen(true);
  }, []);

  const closeConsole = useCallback(() => {
    setIsConsoleOpen(false);
  }, []);

  const dismissUpdateNotice = useCallback((courseId: CourseId) => {
    setSeenState((prev) => {
      const next: SeenCourseRevisions = {
        ...prev.revisions,
        [courseId]: COURSE_RELEASE_MANIFEST[courseId].contentRevision,
      };
      writeSeenRevisionsToStorage(next);
      return { revisions: next, hasStored: true };
    });
  }, []);

  const acknowledgeAllUpdates = useCallback(() => {
    const current = getCurrentSeenCourseRevisions();
    writeSeenRevisionsToStorage(current);
    setSeenState({ revisions: current, hasStored: true });
  }, []);

  const publishGovernanceConfig = useCallback(
    async (draft: GovernanceRuntimeConfig): Promise<boolean> => {
      if (!cloudUser || !isMaintainer) {
        setCloudError('Sign in with the verified maintainer account to publish cloud changes.');
        return false;
      }
      setCloudStatus('saving');
      setCloudError(null);
      try {
        const mod = await governanceCloudLoader.load();
        const saved = await mod.saveGovernanceRuntimeConfig(cloudUser.uid, draft);
        setCloudConfig(saved);
        setLocalPreviewConfig(null);
        writeCachedGovernanceConfig(saved);
        setCloudStatus('synced');
        setLastMaintenanceMessage('Published governance configuration to Firestore (/governance/runtime).');
        return true;
      } catch (err) {
        setCloudStatus('error');
        setCloudError(
          err instanceof Error
            ? err.message.slice(0, 220)
            : 'Failed to publish governance configuration.'
        );
        return false;
      }
    },
    [cloudUser, isMaintainer]
  );

  const applyLocalPreviewConfig = useCallback((draft: GovernanceRuntimeConfig | null) => {
    setLocalPreviewConfig(draft ? sanitizeGovernanceRuntimeConfig(draft) : null);
    setLastMaintenanceMessage(
      draft
        ? 'Applied local preview override (browser-only; cloud config unchanged).'
        : 'Cleared local preview override and restored active config.'
    );
  }, []);

  const clearNonEssentialCaches = useCallback(() => {
    if (typeof window === 'undefined') return;
    const cleared = clearNonEssentialStorageCaches();
    setLastMaintenanceMessage(
      cleared > 0
        ? `Cleared ${cleared} non-essential cache key(s). Learner progress was untouched.`
        : 'No stale cache entries required cleanup.'
    );
    void runLiveHealthAudit();
  }, [runLiveHealthAudit]);

  const exportDiagnosticBundle = useCallback(async () => {
    const report = await runLiveHealthAudit();
    const bundle = {
      exportedAtIso: new Date().toISOString(),
      appVersion: WORKBENCH_APP_VERSION,
      governanceConfig: effectiveConfig,
      isLocalPreview: Boolean(localPreviewConfig),
      pendingUpdates,
      healthReport: report,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workbench-diagnostics-v${WORKBENCH_APP_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLastMaintenanceMessage('Downloaded diagnostic JSON bundle.');
  }, [effectiveConfig, localPreviewConfig, pendingUpdates, runLiveHealthAudit]);

  return useMemo(
    () => ({
      appVersion: WORKBENCH_APP_VERSION,
      config: effectiveConfig,
      isLocalPreview: Boolean(localPreviewConfig),
      isMaintainer,
      canInspectGovernance,
      cloudStatus,
      cloudError,
      lastMaintenanceMessage,
      pendingUpdates,
      isConsoleOpen,
      consoleTab,
      setConsoleTab,
      healthReport,
      openConsole,
      closeConsole,
      dismissUpdateNotice,
      acknowledgeAllUpdates,
      refreshCloudGovernance,
      publishGovernanceConfig,
      applyLocalPreviewConfig,
      runLiveHealthAudit,
      clearNonEssentialCaches,
      exportDiagnosticBundle,
    }),
    [
      effectiveConfig,
      localPreviewConfig,
      isMaintainer,
      canInspectGovernance,
      cloudStatus,
      cloudError,
      lastMaintenanceMessage,
      pendingUpdates,
      isConsoleOpen,
      consoleTab,
      healthReport,
      openConsole,
      closeConsole,
      dismissUpdateNotice,
      acknowledgeAllUpdates,
      refreshCloudGovernance,
      publishGovernanceConfig,
      applyLocalPreviewConfig,
      runLiveHealthAudit,
      clearNonEssentialCaches,
      exportDiagnosticBundle,
    ]
  );
}
