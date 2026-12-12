import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useGovernanceRuntime } from '../hooks/useGovernanceRuntime';
import { readDeletedCustomProblemIds } from '../utils/cloudSyncLocalStore';
import { DEFAULT_GOVERNANCE_CONFIG } from '../utils/governance/governancePolicy';
import { WORKBENCH_APP_VERSION } from '../utils/governance/releaseManifest';
import { useCourseHubState } from './courseHubContext';
import {
  useCloudAccountState,
  usePlannerBlocksForGovernance,
  useProblemBankCloudState,
  useShellState,
} from './WorkbenchContext';

export type GovernanceContextValue = ReturnType<typeof useGovernanceRuntime>;

const noop = () => {};
const asyncFalse = async () => false;
const asyncVoid = async () => {};

const FALLBACK_GOVERNANCE_STATE: GovernanceContextValue = {
  appVersion: WORKBENCH_APP_VERSION,
  config: DEFAULT_GOVERNANCE_CONFIG,
  isLocalPreview: false,
  isMaintainer: false,
  canInspectGovernance: false,
  cloudStatus: 'idle',
  cloudError: null,
  lastMaintenanceMessage: null,
  pendingUpdates: [],
  isConsoleOpen: false,
  consoleTab: 'releases',
  setConsoleTab: noop,
  healthReport: null,
  openConsole: noop,
  closeConsole: noop,
  dismissUpdateNotice: noop,
  acknowledgeAllUpdates: noop,
  refreshCloudGovernance: asyncVoid,
  publishGovernanceConfig: asyncFalse,
  applyLocalPreviewConfig: noop,
  runLiveHealthAudit: async () => {
    throw new Error('GovernanceProvider not mounted');
  },
  clearNonEssentialCaches: noop,
  exportDiagnosticBundle: asyncVoid,
};

const GovernanceContext = createContext<GovernanceContextValue>(FALLBACK_GOVERNANCE_STATE);

export function GovernanceProvider({ children }: { children: ReactNode }) {
  const { user } = useCloudAccountState();
  const { customProblems } = useProblemBankCloudState();
  const { rustCompletedLessonsCount, ieeeCompletedLessonsCount, staleTaskCount } = useShellState();
  const { blocks: plannerBlocks } = usePlannerBlocksForGovernance();
  const {
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
  } = useCourseHubState();

  const tombstoneCount = useMemo(() => readDeletedCustomProblemIds().length, [customProblems]);
  const plannerSliceForGov = useMemo(() => ({ blocks: plannerBlocks }), [plannerBlocks]);

  const governance = useGovernanceRuntime({
    cloudUser: user,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    plannerState: plannerSliceForGov,
    rustCompletedCount: rustCompletedLessonsCount,
    ieeeCompletedCount: ieeeCompletedLessonsCount,
    staleTaskCount,
    customProblems,
    tombstoneCount,
  });

  return (
    <GovernanceContext.Provider value={governance}>
      {children}
    </GovernanceContext.Provider>
  );
}

export function useGovernanceState(): GovernanceContextValue {
  return useContext(GovernanceContext);
}
