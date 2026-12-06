import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  sanitizeCloudId,
  sanitizeWorkbenchCloudPayload,
  stripUndefinedDeep,
  type CloudCodeDraftRecord,
  type CloudCustomProblemRecord,
  type CloudProblemAttemptInput,
  type CloudUserInfo,
  type CloudWorkbenchPayload,
} from './cloudSyncMerge';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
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
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  }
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

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const { auth } = ensureFirebaseServices();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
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
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const info = toCloudUserInfo(result.user);
  if (!info) {
    throw new Error('Google sign-in did not return a verified email address.');
  }
  await ensureUserProfileDoc(info);
  return info;
}

export async function signOutCloudAccount(): Promise<void> {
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
      masteryStats: data.masteryStats,
      campFrontier: data.campFrontier,
      plannerState: data.plannerState,
      mathProgress: data.mathProgress,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudWorkbenchState(
  user: CloudUserInfo,
  payload: CloudWorkbenchPayload
): Promise<void> {
  const { db } = ensureFirebaseServices();
  const clean = sanitizeWorkbenchCloudPayload(payload);
  const userRef = doc(db, 'users', user.uid);
  const stateRef = doc(db, 'users', user.uid, 'workbench', 'state');
  const path = `users/${user.uid}/workbench/state`;

  try {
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
    batch.set(stateRef, {
      ownerId: user.uid,
      ...clean,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCodeDraftToCloud(
  uid: string,
  draft: CloudCodeDraftRecord
): Promise<void> {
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
      where('ownerId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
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

export async function logAttemptToCloud(
  uid: string,
  attempt: CloudProblemAttemptInput
): Promise<void> {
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
      modality: attempt.modality,
      lessonId: Math.min(64, Math.max(1, Math.trunc(attempt.lessonId))),
      passed: Boolean(attempt.passed),
      durationMs: Math.min(3600000, Math.max(0, Math.trunc(attempt.durationMs))),
      createdAt: serverTimestamp(),
    };
    if (attempt.errorCode) {
      record.errorCode = attempt.errorCode.slice(0, 32);
    }
    await setDoc(doc(db, 'users', uid, 'attempts', attemptId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveVerifiedCustomProblemToCloud(
  uid: string,
  problem: CloudCustomProblemRecord
): Promise<void> {
  const { db } = ensureFirebaseServices();
  const problemId = sanitizeCloudId(problem.problemId, 'custom-prob');
  const path = `users/${uid}/customProblems/${problemId}`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid, 'customProblems', problemId));
    if (existingSnap.exists()) return;
    await setDoc(doc(db, 'users', uid, 'customProblems', problemId), {
      ownerId: uid,
      problemId,
      modality: problem.modality,
      lessonId: Math.min(64, Math.max(1, Math.trunc(problem.lessonId))),
      microSkillId: sanitizeCloudId(problem.microSkillId, 'kc-l1-1').slice(0, 64),
      title: problem.title.slice(0, 160),
      difficulty: problem.difficulty,
      payload: stripUndefinedDeep(problem.payload),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        problemId: String(data.problemId ?? d.id),
        modality: data.modality === 'coding-drill' ? 'coding-drill' : 'predict-rustc',
        lessonId: Number(data.lessonId ?? 1),
        microSkillId: String(data.microSkillId ?? 'kc-l1-1'),
        title: String(data.title ?? 'Verified Problem'),
        difficulty:
          data.difficulty === 'foundation' || data.difficulty === 'synthesis'
            ? data.difficulty
            : 'edge-case',
        payload: (data.payload ?? {}) as Record<string, unknown>,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
