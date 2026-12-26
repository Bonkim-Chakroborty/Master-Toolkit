import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Info, X } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { Button } from '../ui/Button';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoToSettings: () => void;
  onAuthenticated?: () => void;
  initialMode?: 'signin' | 'signup';
}

type AuthMode = 'signin' | 'signup';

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
    supabaseReady,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  } = useAuth();
  const { t, pick } = useI18n();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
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
      setEmail('');
      setPassword('');
      setError(null);
      onClose();
      onAuthenticated?.();
    }
  }, [open, user, onClose, onAuthenticated]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || password.length < 6) {
      setError(t.authModal.validationError);
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signInWithEmail(trimmedEmail, password)
        : await signUpWithEmail(trimmedEmail, password);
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
    setEmail('');
    setPassword('');
    onClose();
    onAuthenticated?.();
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

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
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
                  <p className="text-xs text-[#B91C1C] leading-relaxed" role="alert">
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
