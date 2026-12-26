export const AUTH_SYNC_CHANNEL_NAME = 'master_toolkit_auth_sync_v1';
export const AUTH_SYNC_STORAGE_KEY = 'master_toolkit_auth_sync_event_v1';

export type AuthSyncSignalType = 'email_confirmed' | 'session_changed' | 'signed_out';

export interface AuthSyncSignal {
  type: AuthSyncSignalType;
  at: number;
  nonce: string;
}

const VALID_SIGNAL_TYPES = new Set<AuthSyncSignalType>([
  'email_confirmed',
  'session_changed',
  'signed_out',
]);

const MAX_SIGNAL_LENGTH = 256;

function generateNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Builds a minimal, token-free cross-tab wake-up signal.
 * Never include passwords, access tokens, refresh tokens, or emails in sync payloads.
 */
export function createAuthSyncSignal(
  type: AuthSyncSignalType,
  at: number = Date.now(),
  nonce: string = generateNonce()
): AuthSyncSignal {
  return { type, at, nonce };
}

/**
 * Strictly validates an incoming cross-tab auth signal payload.
 * Rejects oversized, malformed, or unexpected signal shapes.
 */
export function parseAuthSyncSignal(raw: unknown): AuthSyncSignal | null {
  let obj: unknown = raw;

  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.length > MAX_SIGNAL_LENGTH) {
      return null;
    }
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return null;
  }

  const candidate = obj as Record<string, unknown>;
  if (
    typeof candidate.type !== 'string' ||
    !VALID_SIGNAL_TYPES.has(candidate.type as AuthSyncSignalType)
  ) {
    return null;
  }
  if (typeof candidate.at !== 'number' || !Number.isFinite(candidate.at)) {
    return null;
  }
  if (typeof candidate.nonce !== 'string' || candidate.nonce.length === 0 || candidate.nonce.length > 80) {
    return null;
  }

  return {
    type: candidate.type as AuthSyncSignalType,
    at: candidate.at,
    nonce: candidate.nonce,
  };
}

/**
 * Matches Supabase browser auth session keys (sb-<project-ref>-auth-token) while
 * ignoring PKCE code-verifier writes so signup does not trigger a spurious session sync.
 */
export function isSupabaseAuthStorageKey(key: string | null | undefined): boolean {
  if (!key) return false;
  if (key.endsWith('-code-verifier')) return false;
  return /^sb-[a-z0-9_-]+-auth-token$/i.test(key);
}

/**
 * Determines whether a window 'storage' event key should trigger a session re-check.
 * A null key indicates localStorage.clear(), which should also refresh auth state.
 */
export function shouldTriggerSyncForStorageEvent(eventKey: string | null): boolean {
  if (eventKey === null) return true;
  if (eventKey === AUTH_SYNC_STORAGE_KEY) return true;
  return isSupabaseAuthStorageKey(eventKey);
}

export function shouldPromoteToSyncedConfirmation(params: {
  previousUserId: string | null;
  nextUserId: string;
  awaitingConfirmation: boolean;
  signalType?: AuthSyncSignalType;
}): boolean {
  if (params.signalType === 'email_confirmed') {
    return true;
  }
  if (params.awaitingConfirmation && params.previousUserId !== params.nextUserId) {
    return true;
  }
  return false;
}

export interface BroadcastChannelLike {
  postMessage: (message: unknown) => void;
  close: () => void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

export interface StorageLike {
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface EventTargetLike {
  addEventListener: (type: string, listener: (event: unknown) => void) => void;
  removeEventListener: (type: string, listener: (event: unknown) => void) => void;
}

export interface DocumentLike extends EventTargetLike {
  visibilityState: string;
}

export interface CrossTabAuthSyncOptions {
  onSignal: (signal: AuthSyncSignal | null, reason: 'broadcast' | 'storage' | 'focus' | 'visibility') => void;
  broadcastChannelFactory?: (name: string) => BroadcastChannelLike | null;
  storage?: StorageLike | null;
  eventTarget?: EventTargetLike | null;
  doc?: DocumentLike | null;
}

export interface CrossTabAuthSyncHandle {
  publish: (type: AuthSyncSignalType) => void;
  dispose: () => void;
}

function defaultBroadcastChannelFactory(name: string): BroadcastChannelLike | null {
  if (typeof BroadcastChannel === 'undefined') {
    return null;
  }
  try {
    const native = new BroadcastChannel(name);
    let currentHandler: ((event: { data: unknown }) => void) | null = null;
    return {
      postMessage: (message: unknown) => native.postMessage(message),
      close: () => native.close(),
      get onmessage() {
        return currentHandler;
      },
      set onmessage(handler: ((event: { data: unknown }) => void) | null) {
        currentHandler = handler;
        native.onmessage = handler ? (ev) => handler({ data: ev.data }) : null;
      },
    };
  } catch {
    return null;
  }
}

/**
 * Coordinates same-origin cross-tab authentication session wake-ups using:
 * 1. BroadcastChannel (instant same-browser notification)
 * 2. localStorage 'storage' events (covers Supabase's own sb-*-auth-token writes and fallback key)
 * 3. window 'focus' & document 'visibilitychange' (resilient safety net for throttled background tabs)
 *
 * Incoming signals NEVER establish auth directly — callers must re-read and verify
 * the persisted Supabase session via the Supabase Auth client.
 */
export function createCrossTabAuthSync(options: CrossTabAuthSyncOptions): CrossTabAuthSyncHandle {
  const seenNonces = new Set<string>();
  const recordNonce = (signal: AuthSyncSignal): boolean => {
    if (seenNonces.has(signal.nonce)) {
      return false;
    }
    seenNonces.add(signal.nonce);
    if (seenNonces.size > 32) {
      const oldest = seenNonces.values().next().value;
      if (oldest) seenNonces.delete(oldest);
    }
    return true;
  };

  const broadcastFactory = options.broadcastChannelFactory ?? defaultBroadcastChannelFactory;
  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  const eventTarget =
    options.eventTarget !== undefined
      ? options.eventTarget
      : typeof window !== 'undefined'
        ? (window as unknown as EventTargetLike)
        : null;
  const doc =
    options.doc !== undefined
      ? options.doc
      : typeof document !== 'undefined'
        ? (document as unknown as DocumentLike)
        : null;

  let channel: BroadcastChannelLike | null = null;
  try {
    channel = broadcastFactory(AUTH_SYNC_CHANNEL_NAME);
  } catch {
    channel = null;
  }

  if (channel) {
    channel.onmessage = (event) => {
      const signal = parseAuthSyncSignal(event?.data);
      if (!signal || !recordNonce(signal)) return;
      options.onSignal(signal, 'broadcast');
    };
  }

  const handleStorage = (event: unknown) => {
    const key =
      event && typeof event === 'object' && 'key' in event
        ? ((event as { key: unknown }).key as string | null)
        : null;
    if (!shouldTriggerSyncForStorageEvent(key)) return;

    if (key === AUTH_SYNC_STORAGE_KEY && event && typeof event === 'object' && 'newValue' in event) {
      const signal = parseAuthSyncSignal((event as { newValue: unknown }).newValue);
      if (!signal || !recordNonce(signal)) return;
      options.onSignal(signal, 'storage');
      return;
    }

    options.onSignal(null, 'storage');
  };

  const handleFocus = () => {
    options.onSignal(null, 'focus');
  };

  const handleVisibilityChange = () => {
    if (doc && doc.visibilityState === 'visible') {
      options.onSignal(null, 'visibility');
    }
  };

  eventTarget?.addEventListener('storage', handleStorage);
  eventTarget?.addEventListener('focus', handleFocus);
  doc?.addEventListener('visibilitychange', handleVisibilityChange);

  const publish = (type: AuthSyncSignalType) => {
    const signal = createAuthSyncSignal(type);
    recordNonce(signal);

    if (channel) {
      try {
        channel.postMessage(signal);
      } catch {
        // Ignore closed/unavailable BroadcastChannel
      }
    }

    if (storage) {
      try {
        storage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(signal));
      } catch {
        // Ignore storage quota or privacy-mode restrictions
      }
    }
  };

  const dispose = () => {
    if (channel) {
      try {
        channel.onmessage = null;
        channel.close();
      } catch {
        // Ignore cleanup errors
      }
      channel = null;
    }
    eventTarget?.removeEventListener('storage', handleStorage);
    eventTarget?.removeEventListener('focus', handleFocus);
    doc?.removeEventListener('visibilitychange', handleVisibilityChange);
  };

  return { publish, dispose };
}
