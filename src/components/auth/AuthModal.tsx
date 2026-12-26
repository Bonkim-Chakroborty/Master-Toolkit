import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Info, Mail, X } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { Button } from '../ui/Button';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoToSettings: () => void;
  initialMode?: 'signin' | 'signup';
}

type AuthMode = 'signin' | 'signup';

const RESEND_COOLDOWN_SECONDS = 60;

export function AuthModal({
  open,
  onClose,
  onGoToSettings,
  initialMode = 'signin',
}: AuthModalProps) {
  const {
    user,
    roleSource,
    supabaseReady,
    signInWithEmail,
    signUpWithEmail,
    resendConfirmationEmail,
    signOut,
  } = useAuth();
  const { t, pick } = useI18n();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const openedWhileSignedOutRef = useRef(false);

  useEffect(() => {
    if (!open) {
      openedWhileSignedOutRef.current = false;
      return;
    }
    openedWhileSignedOutRef.current = user === null;
    setMode(initialMode);
    setError(null);
    setNotice(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // Intentionally snapshot signed-out state only when the modal opens or initialMode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, onClose]);

  useEffect(() => {
    if (open && user && openedWhileSignedOutRef.current) {
      openedWhileSignedOutRef.current = false;
      setFullName('');
      setEmail('');
      setPassword('');
      setPendingConfirmEmail(null);
      setError(null);
      setNotice(null);
      onClose();
    }
  }, [open, user, onClose]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleResend = async () => {
    const targetEmail = (pendingConfirmEmail || email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setError(t.authModal.validationError);
      return;
    }
    setError(null);
    setResending(true);
    const result = await resendConfirmationEmail(targetEmail);
    setResending(false);

    if (!result.ok) {
      setError(result.rateLimited ? t.authModal.resendRateLimit : result.error ?? t.authModal.callbackErrorBody);
      if (result.rateLimited) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
      return;
    }

    setPendingConfirmEmail(targetEmail);
    setNotice(t.authModal.resendSuccess);
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (mode === 'signup' && trimmedName.length < 2) {
      setError(t.authModal.nameValidationError);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || password.length < 6) {
      setError(t.authModal.validationError);
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signInWithEmail(trimmedEmail, password)
        : await signUpWithEmail(trimmedEmail, password, trimmedName);
    setSubmitting(false);

    if (!result.ok) {
      if (result.needsEmailConfirmation) {
        setPendingConfirmEmail(trimmedEmail);
        setNotice(t.authModal.unconfirmedLoginNotice);
        setPassword('');
        return;
      }
      setError(result.error ?? t.authModal.unconfiguredTitle);
      return;
    }

    if (mode === 'signup' && result.needsEmailConfirmation) {
      setPendingConfirmEmail(trimmedEmail);
      setNotice(
        result.alreadyRegistered
          ? t.authModal.alreadyRegisteredNotice
          : t.authModal.checkEmailNotice
      );
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setPassword('');
      return;
    }

    setFullName('');
    setEmail('');
    setPassword('');
    setPendingConfirmEmail(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E2E8F0]">
          <div>
            <h2 id="auth-modal-title" className="text-base font-semibold text-[#0F172A]">
              {mode === 'signin' ? t.authModal.title : t.authModal.createTitle}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              {t.authModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.authModal.close}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                <p className="text-xs text-[#64748B]">{t.authModal.signedInAs}</p>
                <p className="text-sm font-medium text-[#0F172A]">{user.email}</p>
                <p className="text-xs text-[#475569] pt-1">
                  {pick(ROLE_DEFINITIONS[user.role].label)}
                  <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="font-mono text-[11px]">{roleSource}</span>
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="danger"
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
              {/* Mode Switch: Sign In / Create Account */}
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

              {!supabaseReady && (
                <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-[#92400E] leading-relaxed">
                    <p className="font-semibold">{t.authModal.unconfiguredTitle}</p>
                    <p className="mt-1">{t.authModal.unconfiguredBody}</p>
                  </div>
                </div>
              )}

              {notice && (
                <div
                  className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] space-y-2.5"
                  role="status"
                >
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-[#166534] leading-relaxed">{notice}</p>
                  </div>
                  {pendingConfirmEmail && (
                    <div className="flex items-center justify-between gap-2 pt-1 pl-6">
                      <button
                        type="button"
                        onClick={() => void handleResend()}
                        disabled={resending || cooldown > 0}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] hover:underline disabled:opacity-60 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {resending
                            ? t.authModal.resendingButton
                            : cooldown > 0
                              ? `${t.authModal.resendCooldown} ${cooldown}s`
                              : t.authModal.resendButton}
                        </span>
                      </button>
                    </div>
                  )}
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
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name"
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
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#334155] mb-1.5"
                  >
                    {t.authModal.passwordLabel}
                  </label>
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

                {error && (
                  <p className="text-xs text-[#B91C1C]" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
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
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting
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
