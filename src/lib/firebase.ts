import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'] as const;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth access token cache (never localStorage or sessionStorage)
let cachedGmailAccessToken: string | null = null;
let tokenExpiresAtMs = 0;

export function getCachedGmailToken(): string | null {
  if (!cachedGmailAccessToken) return null;
  if (tokenExpiresAtMs > 0 && Date.now() >= tokenExpiresAtMs) {
    cachedGmailAccessToken = null;
    return null;
  }
  return cachedGmailAccessToken;
}

export function clearCachedGmailToken(): void {
  cachedGmailAccessToken = null;
  tokenExpiresAtMs = 0;
}

export async function signInWithGooglePopup(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const result = await signInWithPopup(auth, googleProvider);
  return { user: result.user, accessToken: cachedGmailAccessToken };
}

export async function refreshGmailTokenPopup(): Promise<string> {
  const gmailProvider = new GoogleAuthProvider();
  gmailProvider.setCustomParameters({ prompt: 'consent', login_hint: 'abinabrahamcs@gmail.com' });
  GMAIL_SCOPES.forEach((scope) => gmailProvider.addScope(scope));

  const result = await signInWithPopup(auth, gmailProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken ?? null;
  if (!accessToken) {
    throw new Error('Google did not return a Gmail access token. Please allow Gmail send permission and try again.');
  }
  cachedGmailAccessToken = accessToken;
  tokenExpiresAtMs = Date.now() + 50 * 60 * 1000;
  return accessToken;
}

export async function signOutUser(): Promise<void> {
  clearCachedGmailToken();
  await firebaseSignOut(auth);
}

// ---------------------------------------------------------------------------
// Connection Validation & Structured Firestore Error Handling
// ---------------------------------------------------------------------------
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
