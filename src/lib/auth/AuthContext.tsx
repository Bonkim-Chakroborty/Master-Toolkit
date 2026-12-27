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
import { hasPermission } from '../../config/roles';
import {
  ALL_WORKSPACE_ROLES,
  parsePublicAccountType,
  readRequestedAccountType,
  resolveAuthoritativeRole,
  type PublicAccountType,
  type RoleSource,
} from '../../utils/rolePolicy';
import { getSupabaseBrowserClient, isSupabaseClientConfigured } from '../supabase/client';
import {
  createCrossTabAuthSync,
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

function readInitialPreviewRole(): UserRole {
  if (typeof window === 'undefined') return 'super_admin';
  try {
    const saved = window.localStorage.getItem(ROLE_PREVIEW_KEY);
    if (saved && ALL_WORKSPACE_ROLES.includes(saved as UserRole)) {
      return saved as UserRole;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'super_admin';
}

export interface SignUpOptions {
  fullName?: string;
  accountType?: PublicAccountType;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  alreadyRegistered?: boolean;
  serverConfirmationEnabled?: boolean;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  authLoading: boolean;
  activeRole: UserRole;
  isPreviewMode: boolean;
  previewRole: UserRole;
  roleSource: RoleSource;
  hasWorkspaceMembership: boolean;
  requestedAccountType: PublicAccountType | null;
  roleLookupError: string | null;
  isRecoveryMode: boolean;
  clearRecoveryMode: () => void;
  setPreviewRole: (role: UserRole) => void;
  can: (permission: Permission) => boolean;
  health: BackendHealthStatus | null;
  healthLoading: boolean;
  supabaseReady: boolean;
  refreshHealth: () => Promise<void>;
  refreshRole: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    options?: SignUpOptions
  ) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  updateProfileDisplayName: (fullName: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [roleSource, setRoleSource] = useState<RoleSource>('preview');
  const [hasWorkspaceMembership, setHasWorkspaceMembership] = useState(false);
  const [requestedAccountType, setRequestedAccountType] = useState<PublicAccountType | null>(null);
  const [roleLookupError, setRoleLookupError] = useState<string | null>(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return /(?:^#|&|\?)type=recovery(?:&|$)/i.test(window.location.hash);
  });
  const [previewRole, setPreviewRoleState] = useState<UserRole>(readInitialPreviewRole);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const supabaseReady = isSupabaseClientConfigured();

  const authSyncRef = useRef<CrossTabAuthSyncHandle | null>(null);
  const lastSyncedUserIdRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);
  const pendingSignalTypeRef = useRef<AuthSyncSignalType | undefined>(undefined);
  const pendingSyncRef = useRef(false);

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
      user_metadata?: Record<string, unknown>;
    }): Promise<{
      user: AuthSessionUser;
      source: Exclude<RoleSource, 'preview'>;
      hasMembership: boolean;
      requestedType: PublicAccountType | null;
      lookupError: string | null;
    }> => {
      const client = getSupabaseBrowserClient();
      let membershipRows: Array<{ workspace_id: string; role: UserRole }> | null = null;
      let lookupError: string | null = null;

      if (client) {
        const { data, error } = await client
          .from('workspace_members')
          .select('workspace_id, role')
          .eq('user_id', authUser.id)
          .limit(20);

        if (error) {
          lookupError = error.message;
        } else if (Array.isArray(data)) {
          membershipRows = data;
        }
      } else {
        lookupError = 'Supabase client is not configured.';
      }

      const resolved = resolveAuthoritativeRole(membershipRows, Boolean(lookupError));
      const requestedType = readRequestedAccountType(authUser.user_metadata ?? null);

      return {
        user: {
          id: authUser.id,
          email: authUser.email ?? '',
          fullName:
            typeof authUser.user_metadata?.full_name === 'string' &&
            authUser.user_metadata.full_name.trim().length > 0
              ? authUser.user_metadata.full_name.trim()
              : null,
          role: resolved.role,
        },
        source: resolved.roleSource,
        hasMembership: resolved.hasMembership,
        requestedType,
        lookupError,
      };
    },
    []
  );

  useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();

    const applyClearedSession = () => {
      lastSyncedUserIdRef.current = null;
      setUser(null);
      setRoleSource('preview');
      setHasWorkspaceMembership(false);
      setRequestedAccountType(null);
      setRoleLookupError(null);
    };

    const applyVerifiedUser = async (authUser: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }) => {
      const hydrated = await hydrateUserRole(authUser);
      if (!active) return;
      lastSyncedUserIdRef.current = hydrated.user.id;
      setUser(hydrated.user);
      setRoleSource(hydrated.source);
      setHasWorkspaceMembership(hydrated.hasMembership);
      setRequestedAccountType(hydrated.requestedType);
      setRoleLookupError(hydrated.lookupError);
    };

    const syncSessionFromClient = async (signalType?: AuthSyncSignalType) => {
      if (!client || !active) return;
      if (syncInFlightRef.current) {
        pendingSyncRef.current = true;
        if (!pendingSignalTypeRef.current) {
          pendingSignalTypeRef.current = signalType;
        }
        return;
      }

      syncInFlightRef.current = true;
      try {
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
          lastSyncedUserIdRef.current !== localUser.id || signalType === 'session_changed';

        if (!needsServerVerify) {
          return;
        }

        const { data: userData, error: userError } = await client.auth.getUser();
        if (!active) return;
        if (userError || !userData.user) {
          applyClearedSession();
          return;
        }

        await applyVerifiedUser(userData.user);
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
      try {
        if (!client) return;
        const { data } = await client.auth.getUser();
        if (!active) return;
        if (!data.user) {
          applyClearedSession();
          return;
        }
        await applyVerifiedUser(data.user);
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
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      }
      if (session?.user) {
        void applyVerifiedUser(session.user);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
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

  const refreshRole = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      lastSyncedUserIdRef.current = null;
      setUser(null);
      setRoleSource('preview');
      setHasWorkspaceMembership(false);
      setRequestedAccountType(null);
      setRoleLookupError(null);
      return;
    }
    const hydrated = await hydrateUserRole(data.user);
    lastSyncedUserIdRef.current = hydrated.user.id;
    setUser(hydrated.user);
    setRoleSource(hydrated.source);
    setHasWorkspaceMembership(hydrated.hasMembership);
    setRequestedAccountType(hydrated.requestedType);
    setRoleLookupError(hydrated.lookupError);
  }, [hydrateUserRole]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data.user) {
        const hydrated = await hydrateUserRole(data.user);
        lastSyncedUserIdRef.current = hydrated.user.id;
        setUser(hydrated.user);
        setRoleSource(hydrated.source);
        setHasWorkspaceMembership(hydrated.hasMembership);
        setRequestedAccountType(hydrated.requestedType);
        setRoleLookupError(hydrated.lookupError);
      }
      authSyncRef.current?.publish('session_changed');
      return { ok: true };
    },
    [hydrateUserRole]
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      options?: SignUpOptions
    ): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }

      // Public registration strictly permits ONLY non-privileged account type preferences.
      // Privileged roles ('super_admin', 'admin_trainer') can NEVER be submitted or granted here.
      const requestedType =
        options?.accountType === undefined
          ? 'team_member'
          : parsePublicAccountType(options.accountType);

      if (!requestedType) {
        return {
          ok: false,
          error:
            'Privileged roles cannot be requested during public registration. Choose Team Member or Student / Viewer.',
        };
      }

      const trimmedName = (options?.fullName ?? '').trim().slice(0, 100);
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: trimmedName,
            requested_account_type: requestedType,
          },
        },
      });
      if (error) {
        const alreadyRegistered = /already registered|already exists|user already/i.test(
          error.message
        );
        return {
          ok: false,
          alreadyRegistered,
          error: error.message,
        };
      }

      // When email confirmation is still enabled in Supabase, duplicate signups return an
      // obfuscated user with empty identities array.
      const obfuscatedDuplicate = Boolean(
        data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0
      );
      if (obfuscatedDuplicate) {
        return {
          ok: false,
          alreadyRegistered: true,
          error: 'An account with this email already exists.',
        };
      }

      // Instant registration requires "Confirm email" to be turned OFF in Supabase Dashboard.
      // Never fake an authenticated session if Supabase did not issue one.
      if (!data.session || !data.user) {
        return {
          ok: false,
          serverConfirmationEnabled: true,
          error:
            'Supabase did not return a session. Disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.',
        };
      }

      const hydrated = await hydrateUserRole(data.user);
      lastSyncedUserIdRef.current = hydrated.user.id;
      setUser(hydrated.user);
      setRoleSource(hydrated.source);
      setHasWorkspaceMembership(hydrated.hasMembership);
      setRequestedAccountType(hydrated.requestedType);
      setRoleLookupError(hydrated.lookupError);
      authSyncRef.current?.publish('session_changed');
      return { ok: true };
    },
    [hydrateUserRole]
  );

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return {
        ok: false,
        error: 'Supabase Auth environment variables are not configured yet.',
      };
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthResult> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return {
        ok: false,
        error: 'Supabase Auth environment variables are not configured yet.',
      };
    }
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: error.message };
    }
    setIsRecoveryMode(false);
    return { ok: true };
  }, []);

  const updateProfileDisplayName = useCallback(
    async (fullName: string): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }
      const trimmed = fullName.trim().slice(0, 100);
      // Only updates non-privileged display metadata (full_name); never modifies roles.
      const { data, error } = await client.auth.updateUser({
        data: { full_name: trimmed },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data.user) {
        setUser((prev) =>
          prev ? { ...prev, fullName: trimmed.length > 0 ? trimmed : null } : prev
        );
      }
      return { ok: true };
    },
    []
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (client) {
      await client.auth.signOut();
    }
    lastSyncedUserIdRef.current = null;
    setUser(null);
    setRoleSource('preview');
    setHasWorkspaceMembership(false);
    setRequestedAccountType(null);
    setRoleLookupError(null);
    setIsRecoveryMode(false);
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
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      hasWorkspaceMembership,
      requestedAccountType,
      roleLookupError,
      isRecoveryMode,
      clearRecoveryMode,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      refreshRole,
      signInWithEmail,
      signUpWithEmail,
      requestPasswordReset,
      updatePassword,
      updateProfileDisplayName,
      signOut,
    }),
    [
      user,
      authLoading,
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      hasWorkspaceMembership,
      requestedAccountType,
      roleLookupError,
      isRecoveryMode,
      clearRecoveryMode,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      refreshRole,
      signInWithEmail,
      signUpWithEmail,
      requestPasswordReset,
      updatePassword,
      updateProfileDisplayName,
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
