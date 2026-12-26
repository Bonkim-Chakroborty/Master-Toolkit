import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_SYNC_STORAGE_KEY,
  createAuthSyncSignal,
  createCrossTabAuthSync,
  isSupabaseAuthStorageKey,
  parseAuthSyncSignal,
  shouldPromoteToSyncedConfirmation,
  shouldTriggerSyncForStorageEvent,
  type AuthSyncSignal,
  type BroadcastChannelLike,
  type DocumentLike,
  type EventTargetLike,
} from '../lib/auth/sessionSync.ts';

class FakeEventTarget implements EventTargetLike {
  private listeners = new Map<string, Set<(event: unknown) => void>>();

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

class FakeDocument extends FakeEventTarget implements DocumentLike {
  visibilityState = 'visible';
}

function createFakeBroadcastHub() {
  const channels = new Set<FakeChannel>();

  class FakeChannel implements BroadcastChannelLike {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    closed = false;

    constructor() {
      channels.add(this);
    }

    postMessage(message: unknown): void {
      if (this.closed) return;
      for (const peer of channels) {
        if (peer !== this && !peer.closed) {
          peer.onmessage?.({ data: message });
        }
      }
    }

    close(): void {
      this.closed = true;
      channels.delete(this);
    }
  }

  return {
    factory: () => new FakeChannel(),
    size: () => channels.size,
  };
}

test('auth sync signals are strictly validated and never retain sensitive fields', () => {
  const signal = createAuthSyncSignal('email_confirmed', 1735230000000, 'nonce-1');
  assert.deepEqual(Object.keys(signal).sort(), ['at', 'nonce', 'type']);

  const parsed = parseAuthSyncSignal(JSON.stringify({ ...signal, password: 'LEAK', access_token: 'JWT' }));
  assert.deepEqual(parsed, signal);
  assert.equal('password' in (parsed ?? {}), false);
  assert.equal('access_token' in (parsed ?? {}), false);

  assert.equal(parseAuthSyncSignal(null), null);
  assert.equal(parseAuthSyncSignal(''), null);
  assert.equal(parseAuthSyncSignal('not-json'), null);
  assert.equal(parseAuthSyncSignal({ type: 'admin_override', at: 1, nonce: 'n' }), null);
  assert.equal(parseAuthSyncSignal({ type: 'email_confirmed', at: Number.NaN, nonce: 'n' }), null);
  assert.equal(parseAuthSyncSignal({ type: 'email_confirmed', at: 1, nonce: '' }), null);
  assert.equal(parseAuthSyncSignal('x'.repeat(300)), null);
});

test('storage key matching catches Supabase session tokens and ignores PKCE code verifiers', () => {
  assert.equal(isSupabaseAuthStorageKey('sb-fgsbhelrddaabhzfljry-auth-token'), true);
  assert.equal(isSupabaseAuthStorageKey('sb-fgsbhelrddaabhzfljry-auth-token-code-verifier'), false);
  assert.equal(isSupabaseAuthStorageKey('master_toolkit_preview_role_v1'), false);
  assert.equal(isSupabaseAuthStorageKey(null), false);

  assert.equal(shouldTriggerSyncForStorageEvent(AUTH_SYNC_STORAGE_KEY), true);
  assert.equal(shouldTriggerSyncForStorageEvent('sb-fgsbhelrddaabhzfljry-auth-token'), true);
  assert.equal(shouldTriggerSyncForStorageEvent('sb-fgsbhelrddaabhzfljry-auth-token-code-verifier'), false);
  assert.equal(shouldTriggerSyncForStorageEvent(null), true); // localStorage.clear()
  assert.equal(shouldTriggerSyncForStorageEvent('unrelated-key'), false);
});

test('cross-tab confirmation sync delivers wake-up signal once via BroadcastChannel and storage fallback', () => {
  const hub = createFakeBroadcastHub();
  const tabAWindow = new FakeEventTarget();
  const tabBWindow = new FakeEventTarget();
  const tabADoc = new FakeDocument();
  const tabBDoc = new FakeDocument();

  const receivedByA: Array<{ signal: AuthSyncSignal | null; reason: string }> = [];
  const writtenKeys: Array<{ key: string; value: string }> = [];

  const tabA = createCrossTabAuthSync({
    onSignal: (signal, reason) => receivedByA.push({ signal, reason }),
    broadcastChannelFactory: hub.factory,
    storage: { setItem: () => {} },
    eventTarget: tabAWindow,
    doc: tabADoc,
  });

  const tabB = createCrossTabAuthSync({
    onSignal: () => {},
    broadcastChannelFactory: hub.factory,
    storage: {
      setItem: (key, value) => {
        writtenKeys.push({ key, value });
        // Simulate browser delivering the same storage event to Tab A.
        tabAWindow.emit('storage', { key, newValue: value });
      },
    },
    eventTarget: tabBWindow,
    doc: tabBDoc,
  });

  tabB.publish('email_confirmed');

  // Deduplicated by nonce so Tab A processes the confirmation wake-up exactly once.
  assert.equal(receivedByA.length, 1);
  assert.equal(receivedByA[0]?.reason, 'broadcast');
  assert.equal(receivedByA[0]?.signal?.type, 'email_confirmed');
  assert.equal(writtenKeys.length, 1);
  assert.equal(writtenKeys[0]?.key, AUTH_SYNC_STORAGE_KEY);
  assert.equal(writtenKeys[0]?.value.includes('password'), false);

  // Supabase's own auth-token storage write also wakes Tab A.
  tabAWindow.emit('storage', { key: 'sb-fgsbhelrddaabhzfljry-auth-token', newValue: '{}' });
  assert.equal(receivedByA.length, 2);
  assert.equal(receivedByA[1]?.reason, 'storage');
  assert.equal(receivedByA[1]?.signal, null);

  // Unrelated storage key is ignored.
  tabAWindow.emit('storage', { key: 'theme', newValue: 'light' });
  assert.equal(receivedByA.length, 2);

  // Window focus and becoming visible trigger fallback checks; hidden visibility does not.
  tabAWindow.emit('focus', {});
  assert.equal(receivedByA.length, 3);
  assert.equal(receivedByA[2]?.reason, 'focus');

  tabADoc.visibilityState = 'hidden';
  tabADoc.emit('visibilitychange', {});
  assert.equal(receivedByA.length, 3);

  tabADoc.visibilityState = 'visible';
  tabADoc.emit('visibilitychange', {});
  assert.equal(receivedByA.length, 4);
  assert.equal(receivedByA[3]?.reason, 'visibility');

  // Disposal cleans up all channels and listeners.
  tabA.dispose();
  tabB.dispose();
  assert.equal(hub.size(), 0);
  tabAWindow.emit('focus', {});
  assert.equal(receivedByA.length, 4);
});

test('shouldPromoteToSyncedConfirmation only promotes when awaiting confirmation or explicit email_confirmed signal', () => {
  assert.equal(
    shouldPromoteToSyncedConfirmation({
      previousUserId: null,
      nextUserId: 'user-1',
      awaitingConfirmation: true,
    }),
    true
  );
  assert.equal(
    shouldPromoteToSyncedConfirmation({
      previousUserId: null,
      nextUserId: 'user-1',
      awaitingConfirmation: false,
      signalType: 'email_confirmed',
    }),
    true
  );
  assert.equal(
    shouldPromoteToSyncedConfirmation({
      previousUserId: null,
      nextUserId: 'user-1',
      awaitingConfirmation: false,
      signalType: 'session_changed',
    }),
    false
  );
  assert.equal(
    shouldPromoteToSyncedConfirmation({
      previousUserId: 'user-1',
      nextUserId: 'user-1',
      awaitingConfirmation: false,
    }),
    false
  );
});
