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

const VALID_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
  'team_member',
  'student_viewer',
];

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
  roleSource: 'database' | 'default_unassigned' | 'preview';
  setPreviewRole: (role: UserRole) => void;
  can: (permission: Permission) => boolean;
  health: BackendHealthStatus | null;
  healthLoading: boolean;
  supabaseReady: boolean;
  refreshHealth: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [roleSource, setRoleSource] = useState<'database' | 'default_unassigned' | 'preview'>(
    'preview'
  );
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
    }): Promise<{ user: AuthSessionUser; source: 'database' | 'default_unassigned' }> => {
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
            typeof authUser.user_metadata?.full_name === 'string' &&
            authUser.user_metadata.full_name.trim().length > 0
              ? authUser.user_metadata.full_name.trim()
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
    const client = getSupabaseBrowserClient();

    const applyClearedSession = () => {
      lastSyncedUserIdRef.current = null;
      setUser(null);
      setRoleSource('preview');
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
      if (session?.user) {
        void applyVerifiedUser(session.user);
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
      }
      authSyncRef.current?.publish('session_changed');
      return { ok: true };
    },
    [hydrateUserRole]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          ok: false,
          error: 'Supabase Auth environment variables are not configured yet.',
        };
      }

      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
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
      authSyncRef.current?.publish('session_changed');
      return { ok: true };
    },
    [hydrateUserRole]
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (client) {
      await client.auth.signOut();
    }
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
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      signInWithEmail,
      signUpWithEmail,
      signOut,
    }),
    [
      user,
      authLoading,
      activeRole,
      isPreviewMode,
      previewRole,
      roleSource,
      setPreviewRole,
      can,
      health,
      healthLoading,
      supabaseReady,
      refreshHealth,
      signInWithEmail,
      signUpWithEmail,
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
