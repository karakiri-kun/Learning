import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type Auth, type User } from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, getFirestore,
  limit, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  clearSharedGoogleCalendarToken,
  setSharedGoogleCalendarToken,
} from './googleCalendarTokenStore';
import { isGovernanceCloudWritesPaused } from './governance/governanceFlagRuntime';
import { isValidCourseId } from '../data/courseCatalog';
import {
  sanitizeCloudId, sanitizeWorkbenchCloudPayload, stripUndefinedDeep,
  type CloudAttemptModality, type CloudCodeDraftRecord, type CloudCourseProgressRecord,
  type CloudCustomProblemModality, type CloudCustomProblemRecord, type CloudProblemAttemptInput,
  type CloudProblemAttemptRecord, type CloudUserInfo, type CloudWorkbenchPayload,
} from './cloudSyncMerge';

export enum OperationType {
  CREATE = 'create', UPDATE = 'update', DELETE = 'delete',
  LIST = 'list', GET = 'get', WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionTested = false;

function ensureFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    const existing = getApps();
    cachedApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) cachedAuth = getAuth(cachedApp);
  if (!cachedDb) cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  if (!connectionTested) {
    connectionTested = true;
    void testConnection(cachedDb);
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

async function testConnection(db: Firestore): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const { auth } = ensureFirebaseServices();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function toCloudUserInfo(user: User | null): CloudUserInfo | null {
  if (!user || !user.email) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: (user.displayName ?? '').slice(0, 120),
    photoUrl: (user.photoURL ?? '').slice(0, 512),
  };
}

export function subscribeToCloudAuth(
  onUserChange: (user: CloudUserInfo | null) => void
): () => void {
  const { auth } = ensureFirebaseServices();
  return onAuthStateChanged(auth, (firebaseUser) => {
    onUserChange(toCloudUserInfo(firebaseUser));
  });
}

export async function signInWithGoogleAccount(): Promise<CloudUserInfo> {
  const { auth } = ensureFirebaseServices();
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/calendar.events');
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    setSharedGoogleCalendarToken(credential.accessToken);
  }
  const info = toCloudUserInfo(result.user);
  if (!info) {
    throw new Error('Google sign-in did not return a verified email address.');
  }
  await ensureUserProfileDoc(info);
  return info;
}

export async function signOutCloudAccount(): Promise<void> {
  clearSharedGoogleCalendarToken();
  const { auth } = ensureFirebaseServices();
  await signOut(auth);
}

export async function ensureUserProfileDoc(user: CloudUserInfo): Promise<void> {
  const { db } = ensureFirebaseServices();
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email.slice(0, 254),
        displayName: user.displayName.slice(0, 120),
        photoUrl: user.photoUrl.slice(0, 512),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          email: user.email.slice(0, 254),
          displayName: user.displayName.slice(0, 120),
          photoUrl: user.photoUrl.slice(0, 512),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudWorkbenchState(
  uid: string
): Promise<CloudWorkbenchPayload | null> {
  const { db } = ensureFirebaseServices();
  const path = `users/${uid}/workbench/state`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'workbench', 'state'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<CloudWorkbenchPayload>;
    if (typeof data.activeLessonId !== 'number' || !data.masteryStats) return null;
    return sanitizeWorkbenchCloudPayload({
      schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 1,
      activeCourseId: data.activeCourseId,
      activeLessonId: data.activeLessonId,
      completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
      completedTaskIds: Array.isArray(data.completedTaskIds) ? data.completedTaskIds : [],
      staleTaskIds: Array.isArray(data.staleTaskIds) ? data.staleTaskIds : [],
      deletedCustomProblemIds: Array.isArray(data.deletedCustomProblemIds)
        ? data.deletedCustomProblemIds
        : undefined,
      masteryStats: data.masteryStats,
      campFrontier: data.campFrontier,
      plannerState: data.plannerState,
      mathProgress: data.mathProgress,
      fsrsDeck: data.fsrsDeck,
      cramBkt: data.cramBkt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCourseProgressToCloud(
  uid: string,
  record: CloudCourseProgressRecord
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  if (!isValidCourseId(record.courseId)) return;
  const path = `users/${uid}/courseProgress/${record.courseId}`;
  try {
    const docData: Record<string, unknown> = {
      ownerId: uid,
      courseId: record.courseId,
      schemaVersion: Math.min(20, Math.max(1, Math.trunc(record.schemaVersion || 1))),
      activeUnitId: sanitizeCloudId(record.activeUnitId, 'unit-1').slice(0, 64),
      completedItemIds: [...new Set(record.completedItemIds)].slice(0, 250),
      passedSecondaryIds: [...new Set(record.passedSecondaryIds)].slice(0, 250),
      updatedAt: serverTimestamp(),
    };
    if (record.attemptsByItemId) {
      docData.attemptsByItemId = stripUndefinedDeep(record.attemptsByItemId);
    }
    await setDoc(doc(db, 'users', uid, 'courseProgress', record.courseId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const ensuredProfileUids = new Set<string>();

export async function saveCloudWorkbenchState(
  user: CloudUserInfo,
  payload: CloudWorkbenchPayload
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  const clean = sanitizeWorkbenchCloudPayload(payload);
  const userRef = doc(db, 'users', user.uid);
  const stateRef = doc(db, 'users', user.uid, 'workbench', 'state');
  const path = `users/${user.uid}/workbench/state`;

  try {
    const stateDoc = { ownerId: user.uid, ...clean, updatedAt: serverTimestamp() };
    if (ensuredProfileUids.has(user.uid)) {
      await setDoc(stateRef, stateDoc);
      return;
    }
    const userSnap = await getDoc(userRef);
    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        uid: user.uid,
        email: user.email.slice(0, 254),
        displayName: user.displayName.slice(0, 120),
        photoUrl: user.photoUrl.slice(0, 512),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(stateRef, stateDoc);
    await batch.commit();
    ensuredProfileUids.add(user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCodeDraftToCloud(
  uid: string,
  draft: CloudCodeDraftRecord
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  const draftKey = sanitizeCloudId(draft.draftKey, 'draft').slice(0, 64);
  const path = `users/${uid}/codeDrafts/${draftKey}`;
  try {
    const docData: Record<string, unknown> = {
      ownerId: uid,
      draftKey,
      lessonId: Math.min(64, Math.max(1, Math.trunc(draft.lessonId))),
      code: draft.code.slice(0, 24000),
      passed: Boolean(draft.passed),
      updatedAt: serverTimestamp(),
    };
    if (draft.courseId && isValidCourseId(draft.courseId)) {
      docData.courseId = draft.courseId;
    }
    if (draft.taskId) {
      docData.taskId = sanitizeCloudId(draft.taskId, 'task').slice(0, 64);
    }
    await setDoc(doc(db, 'users', uid, 'codeDrafts', draftKey), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCodeDraftsFromCloud(
  uid: string
): Promise<CloudCodeDraftRecord[]> {
  const { db } = ensureFirebaseServices();
  const path = `users/${uid}/codeDrafts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'codeDrafts'),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        courseId: typeof data.courseId === 'string' && isValidCourseId(data.courseId) ? data.courseId : undefined,
        draftKey: String(data.draftKey ?? d.id),
        lessonId: Number(data.lessonId ?? 1),
        taskId: typeof data.taskId === 'string' ? data.taskId : undefined,
        code: typeof data.code === 'string' ? data.code : '',
        passed: Boolean(data.passed),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

const VALID_ATTEMPT_MODALITIES = new Set<CloudAttemptModality>([
  'guided-task',
  'predict-rustc',
  'coding-drill',
  'camp-diagnostic',
  'math-problem',
  'exam-trap',
]);

const VALID_CUSTOM_MODALITIES = new Set<CloudCustomProblemModality>([
  'predict-rustc',
  'coding-drill',
  'math-problem',
  'exam-trap',
]);

export async function logAttemptToCloud(
  uid: string,
  attempt: CloudProblemAttemptInput
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  const attemptId = sanitizeCloudId(
    `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    'att'
  );
  const path = `users/${uid}/attempts/${attemptId}`;
  try {
    const record: Record<string, unknown> = {
      ownerId: uid,
      problemId: sanitizeCloudId(attempt.problemId, 'problem'),
      microSkillId: sanitizeCloudId(attempt.microSkillId, 'kc-l1-1').slice(0, 64),
      modality: VALID_ATTEMPT_MODALITIES.has(attempt.modality)
        ? attempt.modality
        : 'guided-task',
      lessonId: Math.min(64, Math.max(1, Math.trunc(attempt.lessonId || 1))),
      passed: Boolean(attempt.passed),
      durationMs: Math.min(3600000, Math.max(0, Math.trunc(attempt.durationMs || 0))),
      createdAt: serverTimestamp(),
    };
    if (attempt.courseId && isValidCourseId(attempt.courseId)) {
      record.courseId = attempt.courseId;
    }
    if (attempt.unitId) {
      record.unitId = sanitizeCloudId(attempt.unitId, 'unit').slice(0, 64);
    }
    if (attempt.errorCode) {
      record.errorCode = attempt.errorCode.slice(0, 32);
    }
    await setDoc(doc(db, 'users', uid, 'attempts', attemptId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadRecentAttemptsFromCloud(
  uid: string
): Promise<CloudProblemAttemptRecord[]> {
  const { db } = ensureFirebaseServices();
  const path = `users/${uid}/attempts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'attempts'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawModality = String(data.modality ?? 'guided-task') as CloudAttemptModality;
      const createdAtObj = data.createdAt as { toMillis?: () => number } | undefined;
      return {
        id: d.id,
        courseId: typeof data.courseId === 'string' && isValidCourseId(data.courseId) ? data.courseId : undefined,
        unitId: typeof data.unitId === 'string' ? data.unitId : undefined,
        problemId: String(data.problemId ?? ''),
        microSkillId: String(data.microSkillId ?? 'kc-l1-1'),
        modality: VALID_ATTEMPT_MODALITIES.has(rawModality) ? rawModality : 'guided-task',
        lessonId: Number(data.lessonId ?? 1),
        passed: Boolean(data.passed),
        durationMs: Number(data.durationMs ?? 0),
        errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
        createdAtMs: typeof createdAtObj?.toMillis === 'function' ? createdAtObj.toMillis() : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVerifiedCustomProblemToCloud(
  uid: string,
  problem: CloudCustomProblemRecord
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  const problemId = sanitizeCloudId(problem.problemId, 'custom-prob');
  const docRef = doc(db, 'users', uid, 'customProblems', problemId);
  const path = `users/${uid}/customProblems/${problemId}`;
  const mutableFields: Record<string, unknown> = {
    modality: VALID_CUSTOM_MODALITIES.has(problem.modality) ? problem.modality : 'predict-rustc',
    lessonId: Math.min(64, Math.max(1, Math.trunc(problem.lessonId || 1))),
    microSkillId: sanitizeCloudId(problem.microSkillId, 'kc-l1-1').slice(0, 64),
    title: problem.title.slice(0, 160),
    difficulty: problem.difficulty,
    payload: stripUndefinedDeep(problem.payload),
    updatedAt: serverTimestamp(),
  };
  if (problem.courseId && isValidCourseId(problem.courseId)) mutableFields.courseId = problem.courseId;
  if (problem.unitId) mutableFields.unitId = sanitizeCloudId(problem.unitId, 'unit').slice(0, 64);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        problemId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVerifiedCustomProblemFromCloud(
  uid: string,
  problemId: string
): Promise<void> {
  if (isGovernanceCloudWritesPaused()) return;
  const { db } = ensureFirebaseServices();
  const cleanId = sanitizeCloudId(problemId, 'custom-prob');
  const path = `users/${uid}/customProblems/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customProblems', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadVerifiedCustomProblemsFromCloud(
  uid: string
): Promise<CloudCustomProblemRecord[]> {
  const { db } = ensureFirebaseServices();
  const path = `users/${uid}/customProblems`;
  try {
    const q = query(
      collection(db, 'users', uid, 'customProblems'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawModality = String(data.modality ?? 'predict-rustc') as CloudCustomProblemModality;
      const updatedObj = (data.updatedAt ?? data.createdAt) as { toMillis?: () => number } | undefined;
      return {
        problemId: String(data.problemId ?? d.id),
        courseId: typeof data.courseId === 'string' && isValidCourseId(data.courseId) ? data.courseId : undefined,
        unitId: typeof data.unitId === 'string' ? data.unitId : undefined,
        modality: VALID_CUSTOM_MODALITIES.has(rawModality) ? rawModality : 'predict-rustc',
        lessonId: Number(data.lessonId ?? 1),
        microSkillId: String(data.microSkillId ?? 'kc-l1-1'),
        title: String(data.title ?? 'Verified Problem'),
        difficulty:
          data.difficulty === 'foundation' || data.difficulty === 'synthesis'
            ? data.difficulty
            : 'edge-case',
        payload: (data.payload ?? {}) as Record<string, unknown>,
        updatedAtMs: typeof updatedObj?.toMillis === 'function' ? updatedObj.toMillis() : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
