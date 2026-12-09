import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  isMaintainerAccount,
  sanitizeGovernanceRuntimeConfig,
  type GovernanceAccountRole,
  type GovernanceRuntimeConfig,
} from './governancePolicy';

enum OperationType {
  GET = 'get',
  WRITE = 'write',
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureGovernanceFirestore(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    const existing = getApps();
    cachedApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) cachedAuth = getAuth(cachedApp);
  if (!cachedDb) cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

function handleGovernanceFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string
): never {
  const { auth } = ensureGovernanceFirestore();
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo = {
    error: rawMessage,
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
    },
  };
  console.error('Governance Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(`Governance ${operationType} (${path}) failed: ${rawMessage}`);
}

/**
 * Checks whether the currently signed-in user has verified maintainer/admin authority via
 * Firebase Auth custom claim (`token.admin == true`) or `/admins/{uid}` role membership.
 */
export async function checkCloudMaintainerAccess(uid: string): Promise<boolean> {
  if (!uid) return false;
  const { auth, db } = ensureGovernanceFirestore();
  try {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== uid || currentUser.emailVerified !== true) {
      return false;
    }
    const tokenResult = await currentUser.getIdTokenResult();
    if (tokenResult.claims?.admin === true) {
      return true;
    }
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return false;
    const role = snap.data()?.role as GovernanceAccountRole | undefined;
    return isMaintainerAccount({ adminDocRole: role ?? null });
  } catch {
    return false;
  }
}

/**
 * Fetches `/governance/runtime` with a single one-time `getDoc` read (never an always-on listener).
 * Returns `null` when the document has not been published yet so callers fall back cleanly to defaults.
 */
export async function loadGovernanceRuntimeConfig(): Promise<GovernanceRuntimeConfig | null> {
  const { db } = ensureGovernanceFirestore();
  const path = 'governance/runtime';
  try {
    const snap = await getDoc(doc(db, 'governance', 'runtime'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const updatedAtObj = data.updatedAt as { toDate?: () => Date } | undefined;
    const updatedAtIso =
      typeof updatedAtObj?.toDate === 'function' ? updatedAtObj.toDate().toISOString() : undefined;
    return sanitizeGovernanceRuntimeConfig({
      schemaVersion: data.schemaVersion,
      minRecommendedAppVersion: data.minRecommendedAppVersion,
      maintenanceBanner: data.maintenanceBanner,
      featureFlags: data.featureFlags,
      courseOverrides: data.courseOverrides,
      updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
      updatedAtIso,
    });
  } catch (error) {
    handleGovernanceFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Publishes sanitized runtime governance controls to `/governance/runtime`.
 * Independently enforced by Firestore `isAdmin()` rules (`email_verified == true` + admin check).
 */
export async function saveGovernanceRuntimeConfig(
  uid: string,
  config: GovernanceRuntimeConfig
): Promise<GovernanceRuntimeConfig> {
  const { db } = ensureGovernanceFirestore();
  const path = 'governance/runtime';
  const clean = sanitizeGovernanceRuntimeConfig(config);

  const bannerPayload: Record<string, unknown> = {
    enabled: clean.maintenanceBanner.enabled,
    severity: clean.maintenanceBanner.severity,
    message: clean.maintenanceBanner.message,
  };
  if (clean.maintenanceBanner.actionLabel) {
    bannerPayload.actionLabel = clean.maintenanceBanner.actionLabel;
  }

  const courseOverridesPayload: Record<string, Record<string, unknown>> = {};
  for (const [courseId, override] of Object.entries(clean.courseOverrides)) {
    if (!override) continue;
    courseOverridesPayload[courseId] = {
      status: override.status,
      ...(override.notice ? { notice: override.notice } : {}),
    };
  }

  try {
    await setDoc(doc(db, 'governance', 'runtime'), {
      schemaVersion: clean.schemaVersion,
      minRecommendedAppVersion: clean.minRecommendedAppVersion,
      maintenanceBanner: bannerPayload,
      featureFlags: {
        aiCoachEnabled: clean.featureFlags.aiCoachEnabled,
        customBankAuthoringEnabled: clean.featureFlags.customBankAuthoringEnabled,
        cloudSyncEnabled: clean.featureFlags.cloudSyncEnabled,
        readOnlyMaintenanceMode: clean.featureFlags.readOnlyMaintenanceMode,
      },
      courseOverrides: courseOverridesPayload,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    return {
      ...clean,
      updatedByUid: uid,
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleGovernanceFirestoreError(error, OperationType.WRITE, path);
  }
}
