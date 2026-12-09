import { DEFAULT_GOVERNANCE_CONFIG, type WorkbenchFeatureFlags } from './governancePolicy.ts';

let activeFlags: WorkbenchFeatureFlags = { ...DEFAULT_GOVERNANCE_CONFIG.featureFlags };

export function setActiveGovernanceFeatureFlags(flags: WorkbenchFeatureFlags): void {
  activeFlags = { ...flags };
}

export function getActiveGovernanceFeatureFlags(): WorkbenchFeatureFlags {
  return activeFlags;
}

export function isGovernanceCloudWritesPaused(): boolean {
  return activeFlags.readOnlyMaintenanceMode || !activeFlags.cloudSyncEnabled;
}
