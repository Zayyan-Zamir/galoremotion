import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  Timestamp,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim();
const envAuthDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim();
const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim();
const envStorageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim();
const envMessagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim();
const envAppId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim();
const envDatabaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined)?.trim();

const effectiveFirebaseConfig = {
  ...firebaseConfig,
  ...(envApiKey ? { apiKey: envApiKey } : {}),
  ...(envAuthDomain ? { authDomain: envAuthDomain } : {}),
  ...(envProjectId ? { projectId: envProjectId } : {}),
  ...(envStorageBucket ? { storageBucket: envStorageBucket } : {}),
  ...(envMessagingSenderId ? { messagingSenderId: envMessagingSenderId } : {}),
  ...(envAppId ? { appId: envAppId } : {}),
};

const effectiveDatabaseId =
  envDatabaseId || (envProjectId && envProjectId !== firebaseConfig.projectId ? "(default)" : firebaseConfig.firestoreDatabaseId);

const app = initializeApp(effectiveFirebaseConfig);
export const db =
  effectiveDatabaseId && effectiveDatabaseId !== "(default)"
    ? getFirestore(app, effectiveDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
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
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export interface UserTrialRecord {
  uid: string;
  email: string;
  displayName: string;
  trialStartedAtMs: number;
  trialExportsUsed: number;
}

export async function signInWithGoogleTrial(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithEmailTrial(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserTrialRecord(user: User): Promise<UserTrialRecord> {
  const path = `userTrials/${user.uid}`;
  const ref = doc(db, "userTrials", user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as {
      uid?: string;
      email?: string;
      displayName?: string;
      trialStartedAt?: Timestamp;
      trialExportsUsed?: number;
    };
    const startedMs =
      data.trialStartedAt instanceof Timestamp
        ? data.trialStartedAt.toMillis()
        : Date.now();
    return {
      uid: data.uid || user.uid,
      email: data.email || user.email || "",
      displayName: data.displayName || user.displayName || "",
      trialStartedAtMs: startedMs,
      trialExportsUsed:
        typeof data.trialExportsUsed === "number" && Number.isFinite(data.trialExportsUsed)
          ? data.trialExportsUsed
          : 0,
    };
  }

  // Only verified email accounts write to userTrials (per Firestore security rules)
  if (!user.emailVerified) {
    return {
      uid: user.uid,
      email: user.email || "",
      displayName: user.displayName || "",
      trialStartedAtMs: Date.now(),
      trialExportsUsed: 0,
    };
  }

  const safeEmail = (user.email || `${user.uid}@user.local`).trim().slice(0, 160);
  const safeName = (user.displayName || safeEmail.split("@")[0] || "Kreator").trim().slice(0, 120);

  try {
    await setDoc(ref, {
      uid: user.uid,
      email: safeEmail,
      displayName: safeName,
      trialStartedAt: serverTimestamp(),
      trialExportsUsed: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  try {
    const createdSnap = await getDoc(ref);
    const createdData = createdSnap.data() as { trialStartedAt?: Timestamp } | undefined;
    const startedMs =
      createdData?.trialStartedAt instanceof Timestamp
        ? createdData.trialStartedAt.toMillis()
        : Date.now();
    return {
      uid: user.uid,
      email: safeEmail,
      displayName: safeName,
      trialStartedAtMs: startedMs,
      trialExportsUsed: 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function recordTrialExportInFirestore(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const path = `userTrials/${user.uid}`;
  const ref = doc(db, "userTrials", user.uid);
  try {
    await updateDoc(ref, {
      trialExportsUsed: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
