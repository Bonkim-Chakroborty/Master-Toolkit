import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { hasPermission, ROLE_DEFINITIONS } from '../../config/roles';
import { getSupabaseBrowserClient, isSupabaseClientConfigured } from '../supabase/client';
import {
  buildCallbackSignature,
  isEmailNotConfirmedError,
  isExpiredOrUsedAuthError,
  isPkceVerifierMissingError,
  isUserEmailConfirmed,
  parseAuthCallback,
  resolveEmailRedirectUrl,
  type ParsedAuthCallback,
} from '../supabase/authCallback';
import {
  createCrossTabAuthSync,
  shouldPromoteToSyncedConfirmation,
  type AuthSyncSignalType,
  type CrossTabAuthSyncHandle,
} from './sessionSync';
import type {
  AuthSessionUser,
  BackendHealthStatus,
  Permission,
  UserRole,
} from '../../types/auth';

const ROLE_PREVIEW_KEY = 'master_toolkit_preview_role_v1';

const VALID_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
  'team_member',
  'student_viewer',
];

export type AuthCallbackState =
  | { state: 'idle' }
  | { state: 'verifying' }
  | { state: 'success'; email: string | null; source: 'callback' | 'synced' }
  | { state: 'already_confirmed'; email: string | null }
  | {
      state: 'error';
      reason: 'expired' | 'invalid' | 'pkce_verifier_missing' | 'config';
      message: string;
    };

// Module-level deduplication guards prevent React 19 StrictMode double-mounts
// from exchanging single-use PKCE codes or token_hash values more than once.
const inFlightCallbacks = new Map<string, Promise<AuthCallbackState>>();
const completedCallbacks = new Map<string, AuthCallbackState>();

function readInitialPreviewRole(): UserRole {
  if (typeof window === 'undefined') return 'super_admin';
  try {
    const saved = window.localStorage.getItem(ROLE_PREVIEW_KEY);
    if (saved && VALID_ROLES.includes(saved as UserRole)) {
      return saved as UserRole;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'super_admin';
}

function resolveHighestRole(roles: readonly UserRole[]): UserRole {
  let highest: UserRole = 'student_viewer';
  for (const r of roles) {
    if (ROLE_DEFINITIONS[r] && ROLE_DEFINITIONS[r].level > ROLE_DEFINITIONS[highest].level) {
      highest = r;
    }
  }
  return highest;
}

function getSafeEmailRedirectUrl(): string {
  const configuredOrigin = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) ?? null;
  if (typeof window === 'undefined') {
    return resolveEmailRedirectUrl(null, configuredOrigin);
  }
  return resolveEmailRedirectUrl(window.location.origin, configuredOrigin);
}

function stripCallbackUrlParams(): void {
  if (typeof window === 'undefined') return;
  try {
    // Always land cleanly on the workspace root so reloads never re-run the callback.
    window.history.replaceState({}, document.title, '/');
  } catch {
    // Ignore history API restrictions
  }
}

async function checkExistingConfirmedEmail(): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser();
    if (!error && data?.user && isUserEmailConfirmed(data.user)) {
      return data.user.email ?? null;
    }
  } catch {
    // Ignore lookup failures and fall back to the original callback error
  }
  return null;
}

async function processAuthCallbackOnce(
  parsed: ParsedAuthCallback
): Promise<AuthCallbackState> {
  if (parsed.kind === 'none') {
    return { state: 'idle' };
  }

  const signature = buildCallbackSignature(parsed);
  const completed = completedCallbacks.get(signature);
  if (completed) return completed;

  const existing = inFlightCallbacks.get(signature);
  if (existing) return existing;

  const promise = (async (): Promise<AuthCallbackState> => {
    if (parsed.kind === 'error') {
      const isExpired = isExpiredOrUsedAuthError(parsed.errorCode, parsed.errorDescription);
      if (isExpired) {
        const confirmedEmail = await checkExistingConfirmedEmail();
        if (confirmedEmail) {
          return { state: 'already_confirmed', email: confirmedEmail };
        }
      }
      return {
        state: 'error',
        reason: isExpired ? 'expired' : 'invalid',
        message: parsed.errorDescription || parsed.errorCode || parsed.error || 'Confirmation failed.',
      };
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      return {
        state: 'error',
        reason: 'config',
        message: 'Supabase Auth environment variables are not configured yet.',
      };
    }

    try {
      if (parsed.kind === 'pkce_code') {
        const { data, error } = await client.auth.exchangeCodeForSession(parsed.code);
        if (error) {
          if (isPkceVerifierMissingError(error.message)) {
            const confirmedEmail = await checkExistingConfirmedEmail();
            if (confirmedEmail) {
              return { state: 'already_confirmed', email: confirmedEmail };
            }
            return {
              state: 'error',
              reason: 'pkce_verifier_missing',
              message: error.message,
            };
          }
          const isExpired = isExpiredOrUsedAuthError(error.code, error.message);
          if (isExpired) {
            const confirmedEmail = await checkExistingConfirmedEmail();
            if (confirmedEmail) {
              return { state: 'already_confirmed', email: confirmedEmail };
            }
          }
          return {
            state: 'error',
            reason: isExpired ? 'expired' : 'invalid',
            message: error.message,
          };
        }
        const confirmedUser = data.user ?? data.session?.user ?? null;
        if (!confirmedUser || !isUserEmailConfirmed(confirmedUser)) {
          return {
            state: 'error',
            reason: 'invalid',
            message: 'Email address is not yet confirmed.',
          };
        }
        return { state: 'success', email: confirmedUser.email ?? null, source: 'callback' };
      }

      if (parsed.kind === 'token_hash') {
        const { data, error } = await client.auth.verifyOtp({
          token_hash: parsed.tokenHash,
          type: parsed.type,
        });
        if (error) {
          const isExpired = isExpiredOrUsedAuthError(error.code, error.message);
          if (isExpired) {
            const confirmedEmail = await checkExistingConfirmedEmail();
            if (confirmedEmail) {
              return { state: 'already_confirmed', email: confirmedEmail };
            }
          }
          return {
            state: 'error',
            reason: isExpired ? 'expired' : 'invalid',
            message: error.message,
          };
        }
        const confirmedUser = data.user ?? data.session?.user ?? null;
        if (!confirmedUser || !isUserEmailConfirmed(confirmedUser)) {
          return {
            state: 'error',
            reason: 'invalid',
            message: 'Email verification did not complete.',
          };
        }
        return { state: 'success', email: confirmedUser.email ?? null, source: 'callback' };
      }

      if (parsed.kind === 'implicit_session') {
        const { data, error } = await client.auth.setSession({
          access_token: parsed.accessToken,
          refresh_token: parsed.refreshToken,
        });
        if (error) {
          const isExpired = isExpiredOrUsedAuthError(error.code, error.message);
          if (isExpired) {
            const confirmedEmail = await checkExistingConfirmedEmail();
            if (confirmedEmail) {
              return { state: 'already_confirmed', email: confirmedEmail };
            }
          }
          return {
            state: 'error',
            reason: isExpired ? 'expired' : 'invalid',
            message: error.message,
          };
        }
        const confirmedUser = data.user ?? data.session?.user ?? null;
        if (!confirmedUser || !isUserEmailConfirmed(confirmedUser)) {
          return {
            state: 'error',
            reason: 'invalid',
            message: 'Email address is not yet confirmed.',
          };
        }
        return { state: 'success', email: confirmedUser.email ?? null, source: 'callback' };
      }

      return { state: 'idle' };
    } catch {
      return {
        state: 'error',
        reason: 'invalid',
        message: 'Unable to verify confirmation link.',
      };
    }
  })();

  inFlightCallbacks.set(signature, promise);
  const outcome = await promise;
  inFlightCallbacks.delete(signature);
  completedCallbacks.set(signature, outcome);
  return outcome;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
  alreadyRegistered?: boolean;
  rateLimited?: boolean;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  authLoading: boolean;
  awaitingEmailConfirmation: boolean;
  activeRole: UserRole;
  isPreviewMode: boolean;
  previewRole: UserRole;
  roleSource: 'database' | 'default_unassigned' | 'preview';
  authCallbackState: AuthCallbackState;
  clearAuthCallbackState: () => void;
  setPreviewRole: (role: UserRole) => void;
  can: (permission: Permission) => boolean;
  health: BackendHealthStatus | null;
  healthLoading: boolean;
  supabaseReady: boolean;
  refreshHealth: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<AuthResult>;
  resendConfirmationEmail: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [awaitingEmailConfirmation, setAwaitingEmailConfirmation] = useState(false);
  const [roleSource, setRoleSource] = useState<'database' | 'default_unassigned' | 'preview'>(
    'preview'
  );
  const [previewRole, setPreviewRoleState] = useState<UserRole>(readInitialPreviewRole);
  const [authCallbackState, setAuthCallbackState] = useState<AuthCallbackState>({
    state: 'idle',
  });
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const supabaseReady = isSupabaseClientConfigured();

  const authSyncRef = useRef<CrossTabAuthSyncHandle | null>(null);
  const lastSyncedUserIdRef = useRef<string | null>(null);
  const awaitingConfirmationRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const pendingSignalTypeRef = useRef<AuthSyncSignalType | undefined>(undefined);
  const pendingSyncRef = useRef(false);

  const clearAuthCallbackState = useCallback(() => {
    setAuthCallbackState({ state: 'idle' });
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const response = await fetch('/api/health', { cache: 'no-store' });
      if (response.ok) {
        const data = (await response.json()) as BackendHealthStatus;
        setHealth(data);
      }
    } catch {
      // Keep health null if offline; UI handles gracefully
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const hydrateUserRole = useCallback(
    async (authUser: {
      id: string;
      email?: string;
      email_confirmed_at?: string | null;
      confirmed_at?: string | null;
      user_metadata?: Record<string, unknown>;
    }): Promise<{ user: AuthSessionUser; source: 'database' | 'default_unassigned' } | null> => {
      // Never treat an unconfirmed account as fully authenticated.
      if (!isUserEmailConfirmed(authUser)) {
        return null;
      }

      const client = getSupabaseBrowserClient();
      let resolvedRole: UserRole = 'student_viewer';
      let source: 'database' | 'default_unassigned' = 'default_unassigned';

      if (client) {
        const { data, error } = await client
          .from('workspace_members')
          .select('role')
          .eq('user_id', authUser.id);

        if (!error && Array.isArray(data) && data.length > 0) {
          const validRoles = data
            .map((row) => row.role)
            .filter((r): r is UserRole => VALID_ROLES.includes(r));
          if (validRoles.length > 0) {
            resolvedRole = resolveHighestRole(validRoles);
            source = 'database';
          }
        }
      }

      return {
        user: {
          id: authUser.id,
          email: authUser.email ?? '',
          fullName:
            typeof authUser.user_metadata?.full_name === 'string'
              ? authUser.user_metadata.full_name
              : null,
          role: resolvedRole,
        },
        source,
      };
    },
    []
  );

  useEffect(() => {
    let active = true;

    const initialParsed =
      typeof window !== 'undefined' ? parseAuthCallback(window.location.href) : { kind: 'none' as const };

    const client = getSupabaseBrowserClient();

    const applyClearedSession = () => {
      lastSyncedUserIdRef.current = null;
      setUser(null);
      setRoleSource('preview');
    };

    const applyVerifiedUser = async (
      authUser: {
        id: string;
        email?: string;
        email_confirmed_at?: string | null;
        confirmed_at?: string | null;
        user_metadata?: Record<string, unknown>;
      },
      options?: { signalType?: AuthSyncSignalType; fromCallback?: boolean }
    ) => {
      const previousUserId = lastSyncedUserIdRef.current;
      const hydrated = await hydrateUserRole(authUser);
      if (!active) return;
      if (!hydrated) {
        applyClearedSession();
        return;
      }

      lastSyncedUserIdRef.current = hydrated.user.id;
      setUser(hydrated.user);
      setRoleSource(hydrated.source);

      if (
        !options?.fromCallback &&
        shouldPromoteToSyncedConfirmation({
          previousUserId,
          nextUserId: hydrated.user.id,
          awaitingConfirmation: awaitingConfirmationRef.current,
          signalType: options?.signalType,
        })
      ) {
        awaitingConfirmationRef.current = false;
        setAwaitingEmailConfirmation(false);
        setAuthCallbackState({
          state: 'success',
          email: hydrated.user.email || null,
          source: 'synced',
        });
      } else if (awaitingConfirmationRef.current) {
        awaitingConfirmationRef.current = false;
        setAwaitingEmailConfirmation(false);
      }
    };

    const syncSessionFromClient = async (signalType?: AuthSyncSignalType) => {
      if (!client || !active) return;
      if (syncInFlightRef.current) {
        pendingSyncRef.current = true;
        if (signalType === 'email_confirmed' || !pendingSignalTypeRef.current) {
          pendingSignalTypeRef.current = signalType;
        }
        return;
      }

      syncInFlightRef.current = true;
      try {
        // First read local persisted session (cheap); only hit Auth API when state changed or confirmed signal fired.
        const { data: sessionData } = await client.auth.getSession();
        if (!active) return;
        const localUser = sessionData.session?.user ?? null;

        if (!localUser) {
          if (lastSyncedUserIdRef.current !== null || signalType === 'signed_out') {
            applyClearedSession();
          }
          return;
        }

        const needsServerVerify =
          lastSyncedUserIdRef.current !== localUser.id ||
          signalType === 'email_confirmed' ||
          signalType === 'session_changed';

        if (!needsServerVerify) {
          return;
        }

        const { data: userData, error: userError } = await client.auth.getUser();
        if (!active) return;
        if (userError || !userData.user) {
          applyClearedSession();
          return;
        }

        await applyVerifiedUser(userData.user, { signalType });
      } catch {
        // Keep current state on transient offline failures during focus wake-ups
      } finally {
        syncInFlightRef.current = false;
        if (pendingSyncRef.current && active) {
          const nextSignal = pendingSignalTypeRef.current;
          pendingSyncRef.current = false;
          pendingSignalTypeRef.current = undefined;
          void syncSessionFromClient(nextSignal);
        }
      }
    };

    const authSync = createCrossTabAuthSync({
      onSignal: (signal) => {
        if (!active) return;
        void syncSessionFromClient(signal?.type);
      },
    });
    authSyncRef.current = authSync;

    const bootstrap = async () => {
      let handledCallback = false;
      try {
        if (initialParsed.kind !== 'none') {
          handledCallback = true;
          setAuthCallbackState({ state: 'verifying' });
          const callbackOutcome = await processAuthCallbackOnce(initialParsed);
          stripCallbackUrlParams();
          if (!active) return;
          setAuthCallbackState(callbackOutcome);
          if (callbackOutcome.state === 'success') {
            // Notify any open original tab (same origin/browser) to re-read & verify the persisted session.
            authSync.publish('email_confirmed');
          }
        }

        if (!client) return;

        const { data } = await client.auth.getUser();
        if (!active) return;
        if (!data.user) {
          applyClearedSession();
          return;
        }
        await applyVerifiedUser(data.user, { fromCallback: handledCallback });
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    void bootstrap();

    if (!client) {
      return () => {
        active = false;
        authSync.dispose();
        authSyncRef.current = null;
      };
    }

    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session?.user) {
        void applyVerifiedUser(session.user, {
          signalType:
            event === 'SIGNED_IN' && awaitingConfirmationRef.current
              ? 'email_confirmed'
              : undefined,
          fromCallback: initialParsed.kind !== 'none',
        });
      } else if (event === 'SIGNED_OUT') {
        applyClearedSession();
      }
    });

    return () => {
      active = false;
      authSync.dispose();
      authSyncRef.current = null;
      subscription.subscription.unsubscribe();
    };
  }, [hydrateUserRole]);

  const setPreviewRole = useCallback((role: UserRole) => {
    setPreviewRoleState(role);
    try {
      window.localStorage.setItem(ROLE_PREVIEW_KEY, role);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }
      const prevAwaiting = awaitingConfirmationRef.current;
      awaitingConfirmationRef.current = false;
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        awaitingConfirmationRef.current = isEmailNotConfirmedError(error.message)
          ? true
          : prevAwaiting;
        return {
          ok: false,
          error: error.message,
          needsEmailConfirmation: isEmailNotConfirmedError(error.message),
        };
      }
      if (data.user && !isUserEmailConfirmed(data.user)) {
        await client.auth.signOut();
        awaitingConfirmationRef.current = true;
        setAwaitingEmailConfirmation(true);
        return {
          ok: false,
          needsEmailConfirmation: true,
          error: 'Email not confirmed',
        };
      }
      awaitingConfirmationRef.current = false;
      setAwaitingEmailConfirmation(false);
      authSyncRef.current?.publish('session_changed');
      return { ok: true };
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }
      const emailRedirectTo = getSafeEmailRedirectUrl();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
          },
        },
      });
      if (error) {
        return { ok: false, error: error.message };
      }

      // When email confirmation is enabled, Supabase returns an obfuscated user with empty
      // identities array if the email already exists (to prevent account enumeration).
      const alreadyRegistered = Boolean(
        data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0
      );
      if (alreadyRegistered) {
        return { ok: true, needsEmailConfirmation: true, alreadyRegistered: true };
      }

      const confirmedSession = Boolean(data.session && isUserEmailConfirmed(data.user));
      if (!confirmedSession && data.session) {
        // Defensive guard: never keep an unconfirmed user signed in on the client.
        await client.auth.signOut();
      }
      const needsEmailConfirmation = !confirmedSession;
      if (needsEmailConfirmation) {
        awaitingConfirmationRef.current = true;
        setAwaitingEmailConfirmation(true);
      } else {
        awaitingConfirmationRef.current = false;
        setAwaitingEmailConfirmation(false);
        authSyncRef.current?.publish('session_changed');
      }
      return { ok: true, needsEmailConfirmation };
    },
    []
  );

  const resendConfirmationEmail = useCallback(async (email: string): Promise<AuthResult> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return {
        ok: false,
        error: 'Supabase Auth environment variables are not configured yet.',
      };
    }
    const emailRedirectTo = getSafeEmailRedirectUrl();
    const { error } = await client.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) {
      const rateLimited = /rate limit|too many|security purposes|after \d+ seconds/i.test(
        error.message
      );
      return { ok: false, error: error.message, rateLimited };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (client) {
      await client.auth.signOut();
    }
    awaitingConfirmationRef.current = false;
    setAwaitingEmailConfirmation(false);
    lastSyncedUserIdRef.current = null;
    setUser(null);
    setRoleSource('preview');
    authSyncRef.current?.publish('signed_out');
  }, []);

  const isPreviewMode = user === null;
  const activeRole = user ? user.role : previewRole;

  const can = useCallback(
    (permission: Permission) => hasPermission(activeRole, permission),
    [activeRole]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      awaitingEmailConfirmation,
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      authCallbackState,
      clearAuthCallbackState,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      signInWithEmail,
      signUpWithEmail,
      resendConfirmationEmail,
      signOut,
    }),
    [
      user,
      authLoading,
      awaitingEmailConfirmation,
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      authCallbackState,
      clearAuthCallbackState,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      signInWithEmail,
      signUpWithEmail,
      resendConfirmationEmail,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
