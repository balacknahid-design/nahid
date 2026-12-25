import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { FirestoreErrorInfo, OperationType } from './types';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const app = initializeApp(firebaseConfig);

function createFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestore();
export const auth = getAuth(app);

// Persist Auth across tabs, reloads, PC and mobile sessions
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence fallback errors in restricted contexts
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const driveProvider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  driveProvider.addScope(scope);
}
driveProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory-only Google Drive access token cache (never stored in localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;
let cachedDriveEmail: string | null = null;
let cachedDriveConnectedAt: number | null = null;
let isConnectingDrive = false;
const driveAuthListeners = new Set<(state: DriveAuthSnapshot) => void>();

export interface DriveAuthSnapshot {
  connected: boolean;
  email: string | null;
  connectedAt: number | null;
}

function notifyDriveAuthListeners() {
  const snapshot: DriveAuthSnapshot = {
    connected: Boolean(cachedDriveAccessToken),
    email: cachedDriveEmail,
    connectedAt: cachedDriveConnectedAt,
  };
  driveAuthListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export function getDriveAuthSnapshot(): DriveAuthSnapshot {
  return {
    connected: Boolean(cachedDriveAccessToken),
    email: cachedDriveEmail,
    connectedAt: cachedDriveConnectedAt,
  };
}

export function subscribeDriveAuth(listener: (state: DriveAuthSnapshot) => void): () => void {
  driveAuthListeners.add(listener);
  listener(getDriveAuthSnapshot());
  return () => {
    driveAuthListeners.delete(listener);
  };
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function getDriveAccountEmail(): string | null {
  return cachedDriveEmail;
}

export function clearDriveAccessToken(revokeRemote = false): void {
  const tokenToRevoke = cachedDriveAccessToken;
  cachedDriveAccessToken = null;
  cachedDriveEmail = null;
  cachedDriveConnectedAt = null;
  notifyDriveAuthListeners();
  if (revokeRemote && tokenToRevoke) {
    fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).catch(() => {
      // Best-effort revoke only
    });
  }
}

// Clear in-memory Drive token automatically when user signs out
onAuthStateChanged(auth, (fbUser) => {
  if (!fbUser && !isConnectingDrive) {
    clearDriveAccessToken(false);
  }
});

export async function connectGoogleDrive(): Promise<{ accessToken: string; email: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('AUTH_REQUIRED');
  }
  isConnectingDrive = true;
  try {
    const hasGoogleProvider = currentUser.providerData.some((p) => p.providerId === 'google.com');
    const result = hasGoogleProvider
      ? await reauthenticateWithPopup(currentUser, driveProvider)
      : await linkWithPopup(currentUser, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('NO_ACCESS_TOKEN');
    }
    const email =
      result.user.providerData.find((p) => p.providerId === 'google.com')?.email ||
      result.user.email ||
      '';
    cachedDriveAccessToken = credential.accessToken;
    cachedDriveEmail = email;
    cachedDriveConnectedAt = Date.now();
    notifyDriveAuthListeners();
    return { accessToken: cachedDriveAccessToken, email };
  } finally {
    isConnectingDrive = false;
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
  }
  await sendEmailVerification(cred.user);
  return cred;
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) throw new Error('No signed-in user');
  return sendEmailVerification(auth.currentUser);
}

export async function resetUserPassword(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser() {
  clearDriveAccessToken(false);
  return fbSignOut(auth);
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
