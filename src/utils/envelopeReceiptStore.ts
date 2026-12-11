import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

const OPENED_KEY_PREFIX = 'ewings_envelope_opened_v1:';
const HASH_PATTERN = /^[a-f0-9]{64}$/;

export function wasEnvelopeOpenedLocally(token: string): boolean {
  try {
    return window.localStorage.getItem(`${OPENED_KEY_PREFIX}${token}`) === '1';
  } catch {
    return false;
  }
}

export function markEnvelopeOpenedLocally(token: string): void {
  try {
    window.localStorage.setItem(`${OPENED_KEY_PREFIX}${token}`, '1');
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

async function computeEnvelopeHash(token: string): Promise<string | null> {
  const trimmed = token.trim();
  if (!trimmed || !window.crypto?.subtle) {
    return null;
  }
  const bytes = new TextEncoder().encode(trimmed);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return HASH_PATTERN.test(hex) ? hex : null;
}

function isPermissionDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : '';
  return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
}

export async function fetchEnvelopeOpenedRemote(token: string): Promise<boolean> {
  const hash = await computeEnvelopeHash(token);
  if (!hash) {
    return false;
  }

  const path = `envelopes/${hash}`;
  try {
    const snap = await getDoc(doc(db, 'envelopes', hash));
    const opened = snap.exists() && snap.data()?.opened === true;
    if (opened) {
      markEnvelopeOpenedLocally(token);
    }
    return opened;
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    console.warn('Unable to reach cloud envelope status; using local state.', error);
    return false;
  }
}

export async function saveEnvelopeOpenedRemote(token: string): Promise<void> {
  markEnvelopeOpenedLocally(token);
  const hash = await computeEnvelopeHash(token);
  if (!hash) {
    return;
  }

  const path = `envelopes/${hash}`;
  const ref = doc(db, 'envelopes', hash);
  try {
    await setDoc(ref, {
      opened: true,
      openedAt: serverTimestamp(),
    });
  } catch (error) {
    // Because /envelopes/{hash} is write-once (allow update: if false), a concurrent
    // open in another tab or browser returns permission-denied; confirm it already exists.
    if (isPermissionDenied(error)) {
      try {
        const existing = await getDoc(ref);
        if (existing.exists() && existing.data()?.opened === true) {
          return;
        }
      } catch {
        // Fall through to structured error handler below
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    console.warn('Unable to save cloud envelope status.', error);
  }
}
