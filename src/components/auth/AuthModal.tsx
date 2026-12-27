import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Info, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ROLE_DEFINITIONS } from '../../config/roles';
import type { PublicAccountType } from '../../utils/rolePolicy';
import { Button } from '../ui/Button';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoToSettings: () => void;
  onAuthenticated?: () => void;
  initialMode?: 'signin' | 'signup';
}

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

export function AuthModal({
  open,
  onClose,
  onGoToSettings,
  onAuthenticated,
  initialMode = 'signin',
}: AuthModalProps) {
  const {
    user,
    roleSource,
    requestedAccountType,
    roleLookupError,
    supabaseReady,
    isRecoveryMode,
    clearRecoveryMode,
    signInWithEmail,
    signUpWithEmail,
    requestPasswordReset,
    updatePassword,
    updateProfileDisplayName,
    signOut,
    refreshRole,
  } = useAuth();
  const { t, pick } = useI18n();
  const [mode, setMode] = useState<AuthMode>(isRecoveryMode ? 'reset' : initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState<PublicAccountType>('team_member');
  const [profileName, setProfileName] = useState('');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshingRole, setRefreshingRole] = useState(false);
  const openedWhileSignedOutRef = useRef(false);

  useEffect(() => {
    if (!open) {
      openedWhileSignedOutRef.current = false;
      return;
    }
    openedWhileSignedOutRef.current = user === null && !isRecoveryMode;
    setMode(isRecoveryMode ? 'reset' : initialMode);
    setProfileName(user?.fullName ?? '');
    setProfileNotice(null);
    setError(null);
    setSuccessMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // Intentionally snapshot signed-out state only when the modal opens or initialMode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, isRecoveryMode, onClose]);

  useEffect(() => {
    if (open && user && !isRecoveryMode && openedWhileSignedOutRef.current) {
      openedWhileSignedOutRef.current = false;
      setFullName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setAccountType('team_member');
      setError(null);
      setSuccessMsg(null);
      onClose();
      onAuthenticated?.();
    }
  }, [open, user, isRecoveryMode, onClose, onAuthenticated]);

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName ?? '');
    }
  }, [user]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
    if (next !== 'reset' && isRecoveryMode) {
      clearRecoveryMode();
    }
  };

  const handleSaveProfileName = async (e: FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    setError(null);
    setSavingProfile(true);
    const res = await updateProfileDisplayName(profileName);
    setSavingProfile(false);
    if (!res.ok) {
      setError(res.error ?? t.authModal.unconfiguredTitle);
      return;
    }
    setProfileNotice(t.authModal.profileSavedNote);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === 'forgot') {
      const trimmedEmail = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setError(t.authModal.validationError);
        return;
      }
      setSubmitting(true);
      const res = await requestPasswordReset(trimmedEmail);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? t.authModal.unconfiguredTitle);
        return;
      }
      setSuccessMsg(t.authModal.forgotSuccess);
      return;
    }

    if (mode === 'reset') {
      if (password.length < 6) {
        setError(t.authModal.validationError);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.authModal.passwordMismatchError);
        return;
      }
      setSubmitting(true);
      const res = await updatePassword(password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? t.authModal.unconfiguredTitle);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setSuccessMsg(t.authModal.resetSuccess);
      setMode('signin');
      return;
    }

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || password.length < 6) {
      setError(t.authModal.validationError);
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError(t.authModal.passwordMismatchError);
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signInWithEmail(trimmedEmail, password)
        : await signUpWithEmail(trimmedEmail, password, {
            fullName: fullName.trim(),
            accountType,
          });
    setSubmitting(false);

    if (!result.ok) {
      if (result.alreadyRegistered) {
        setError(t.authModal.alreadyRegisteredError);
      } else if (result.serverConfirmationEnabled) {
        setError(t.authModal.serverConfirmationEnabledError);
      } else {
        setError(result.error ?? t.authModal.unconfiguredTitle);
      }
      return;
    }

    openedWhileSignedOutRef.current = false;
    setFullName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setAccountType('team_member');
    onClose();
    onAuthenticated?.();
  };

  const roleStatusText =
    roleSource === 'database'
      ? t.authModal.roleVerifiedLabel
      : roleSource === 'lookup_error'
        ? t.authModal.roleLookupErrorLabel
        : t.authModal.roleUnassignedLabel;

  const headerTitle =
    mode === 'signup'
      ? t.authModal.createTitle
      : mode === 'forgot'
        ? t.authModal.forgotTitle
        : mode === 'reset'
          ? t.authModal.resetTitle
          : t.authModal.title;

  const headerSubtitle =
    mode === 'forgot'
      ? t.authModal.forgotSubtitle
      : mode === 'reset'
        ? t.authModal.resetSubtitle
        : t.authModal.subtitle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-lg overflow-hidden max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E2E8F0]">
          <div>
            <h2 id="auth-modal-title" className="text-base font-semibold text-[#0F172A]">
              {headerTitle}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{headerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.authModal.close}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {mode === 'reset' ? (
            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="auth-new-password"
                  className="block text-xs font-medium text-[#334155] mb-1.5"
                >
                  {t.authModal.newPasswordLabel}
                </label>
                <input
                  id="auth-new-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-confirm-new-password"
                  className="block text-xs font-medium text-[#334155] mb-1.5"
                >
                  {t.authModal.confirmPasswordLabel}
                </label>
                <input
                  id="auth-confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>
              {error && (
                <p className="text-xs text-[#B91C1C] leading-relaxed" role="alert">
                  {error}
                </p>
              )}
              {successMsg && (
                <p className="text-xs text-[#15803D] leading-relaxed" role="status">
                  {successMsg}
                </p>
              )}
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  {t.authModal.backToSignIn}
                </button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {t.authModal.resetSubmit}
                </Button>
              </div>
            </form>
          ) : user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                <p className="text-xs text-[#64748B]">{t.authModal.signedInAs}</p>
                <p className="text-sm font-medium text-[#0F172A]">{user.email}</p>
                <p className="text-xs text-[#334155] pt-1 font-medium">
                  {pick(ROLE_DEFINITIONS[user.role].label)}
                </p>
                <p
                  className={`text-xs leading-relaxed ${
                    roleSource === 'database' ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                >
                  {roleStatusText}
                </p>
                {requestedAccountType && roleSource !== 'database' && (
                  <p className="text-xs text-[#64748B]">
                    {t.authModal.requestedTypeLabel}:{' '}
                    <span className="font-mono text-[#334155]">{requestedAccountType}</span>
                  </p>
                )}
                {roleLookupError && (
                  <p className="text-[11px] text-[#B91C1C] font-mono break-words">
                    {roleLookupError}
                  </p>
                )}
              </div>

              <form onSubmit={(e) => void handleSaveProfileName(e)} className="space-y-2">
                <label
                  htmlFor="auth-profile-name"
                  className="block text-xs font-medium text-[#334155]"
                >
                  {t.authModal.profileNameLabel}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="auth-profile-name"
                    type="text"
                    maxLength={100}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder={t.authModal.fullNamePlaceholder}
                    className="flex-1 h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                  <Button type="submit" variant="secondary" size="sm" disabled={savingProfile}>
                    {t.authModal.saveProfileButton}
                  </Button>
                </div>
                {profileNotice && (
                  <p className="text-xs text-[#15803D]" role="status">
                    {profileNotice}
                  </p>
                )}
                {error && (
                  <p className="text-xs text-[#B91C1C]" role="alert">
                    {error}
                  </p>
                )}
              </form>

              {roleSource === 'default_unassigned' && (
                <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs text-[#92400E] leading-relaxed">
                    {t.authModal.ownerSetupHint}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={refreshingRole}
                    onClick={async () => {
                      setRefreshingRole(true);
                      await refreshRole();
                      setRefreshingRole(false);
                    }}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${refreshingRole ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t.authModal.refreshRole}</span>
                  </Button>
                  {roleSource !== 'database' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToSettings();
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {t.roles.configureAction}
                    </button>
                  )}
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    onClose();
                  }}
                >
                  {t.authModal.signOut}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {(mode === 'signin' || mode === 'signup') && (
                <div
                  className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]"
                  role="tablist"
                  aria-label="Authentication mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-white text-[#0F172A]'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {t.authModal.modeSignIn}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-white text-[#0F172A]'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {t.authModal.modeSignUp}
                  </button>
                </div>
              )}

              {!supabaseReady && (
                <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-[#92400E] leading-relaxed">
                    <p className="font-semibold">{t.authModal.unconfiguredTitle}</p>
                    <p className="mt-1">{t.authModal.unconfiguredBody}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="block text-xs font-medium text-[#334155] mb-1.5"
                    >
                      {t.authModal.fullNameLabel}
                    </label>
                    <input
                      id="auth-full-name"
                      type="text"
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.authModal.fullNamePlaceholder}
                      autoComplete="name"
                      className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#334155] mb-1.5"
                  >
                    {t.authModal.emailLabel}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@organization.com"
                    autoComplete="email"
                    className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#334155]"
                      >
                        {t.authModal.passwordLabel}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {t.authModal.forgotPasswordLink}
                        </button>
                      )}
                    </div>
                    <input
                      id="auth-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-[#334155] mb-1.5"
                    >
                      {t.authModal.confirmPasswordLabel}
                    </label>
                    <input
                      id="auth-confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="space-y-2 pt-1">
                    <span className="block text-xs font-medium text-[#334155]">
                      {t.authModal.accountTypeLabel}
                    </span>
                    <div
                      className="grid grid-cols-1 gap-2"
                      role="radiogroup"
                      aria-label={t.authModal.accountTypeLabel}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={accountType === 'team_member'}
                        onClick={() => setAccountType('team_member')}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                          accountType === 'team_member'
                            ? 'bg-[#EFF6FF] border-[#93C5FD]'
                            : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {t.authModal.accountTypeTeamMember}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {t.authModal.accountTypeTeamMemberDesc}
                        </p>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={accountType === 'student_viewer'}
                        onClick={() => setAccountType('student_viewer')}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                          accountType === 'student_viewer'
                            ? 'bg-[#EFF6FF] border-[#93C5FD]'
                            : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {t.authModal.accountTypeStudent}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {t.authModal.accountTypeStudentDesc}
                        </p>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      {t.authModal.accountTypeSecurityNote}
                    </p>
                  </div>
                )}

                {error && (
                  <p className="text-xs text-[#B91C1C] leading-relaxed" role="alert">
                    {error}
                  </p>
                )}

                {successMsg && (
                  <p className="text-xs text-[#15803D] leading-relaxed" role="status">
                    {successMsg}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  {mode === 'forgot' ? (
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      {t.authModal.backToSignIn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToSettings();
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {t.roles.configureAction}
                    </button>
                  )}
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {mode === 'forgot'
                      ? t.authModal.forgotSubmit
                      : submitting
                        ? mode === 'signin'
                          ? t.authModal.submitting
                          : t.authModal.submittingSignUp
                        : mode === 'signin'
                          ? t.authModal.submit
                          : t.authModal.submitSignUp}
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
