import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallbackSignature,
  buildEmailCallbackUrl,
  isAiStudioPreviewHost,
  isEmailNotConfirmedError,
  isExpiredOrUsedAuthError,
  isPkceVerifierMissingError,
  isUserEmailConfirmed,
  parseAuthCallback,
  resolveEmailRedirectUrl,
  STABLE_EMAIL_CALLBACK_URL,
} from '../lib/supabase/authCallback.ts';

test('buildEmailCallbackUrl rejects AI Studio preview/auth-bridge and unsafe origins', () => {
  assert.equal(
    buildEmailCallbackUrl('https://ais-pre-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    STABLE_EMAIL_CALLBACK_URL
  );
  assert.equal(
    buildEmailCallbackUrl('https://ais-dev-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    null
  );
  assert.equal(buildEmailCallbackUrl('https://aistudio.google.com/applet-auth-bridge'), null);
  assert.equal(buildEmailCallbackUrl('https://makersuite.google.com'), null);
  assert.equal(
    buildEmailCallbackUrl('http://localhost:3000'),
    'http://localhost:3000/auth/callback'
  );
  assert.equal(
    buildEmailCallbackUrl('http://127.0.0.1:3000'),
    'http://127.0.0.1:3000/auth/callback'
  );
  assert.equal(buildEmailCallbackUrl('http://evil.example.com'), null);
  assert.equal(buildEmailCallbackUrl('javascript:alert(1)'), null);
  assert.equal(buildEmailCallbackUrl('not-a-url'), null);
  assert.equal(buildEmailCallbackUrl(''), null);
});

test('resolveEmailRedirectUrl always uses the stable PRE URL outside local loopback dev', () => {
  assert.equal(
    STABLE_EMAIL_CALLBACK_URL,
    'https://ais-pre-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app/auth/callback'
  );
  assert.equal(
    isAiStudioPreviewHost('ais-dev-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    true
  );
  assert.equal(isAiStudioPreviewHost('aistudio.google.com'), true);
  assert.equal(
    isAiStudioPreviewHost('ais-pre-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    false
  );

  // Inside AI Studio preview, dev proxy, or auth-bridge -> always stable PRE URL
  assert.equal(
    resolveEmailRedirectUrl('https://ais-dev-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    STABLE_EMAIL_CALLBACK_URL
  );
  assert.equal(
    resolveEmailRedirectUrl('https://aistudio.google.com'),
    STABLE_EMAIL_CALLBACK_URL
  );
  assert.equal(
    resolveEmailRedirectUrl('https://aistudio.google.com/applet-auth-bridge'),
    STABLE_EMAIL_CALLBACK_URL
  );
  assert.equal(
    resolveEmailRedirectUrl('https://ais-pre-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app'),
    STABLE_EMAIL_CALLBACK_URL
  );
  assert.equal(resolveEmailRedirectUrl('https://example.googleusercontent.com'), STABLE_EMAIL_CALLBACK_URL);
  assert.equal(resolveEmailRedirectUrl(undefined), STABLE_EMAIL_CALLBACK_URL);
  assert.equal(resolveEmailRedirectUrl(''), STABLE_EMAIL_CALLBACK_URL);
  assert.equal(resolveEmailRedirectUrl('not-a-url'), STABLE_EMAIL_CALLBACK_URL);

  // Direct local loopback testing stays same-origin for PKCE
  assert.equal(resolveEmailRedirectUrl('http://localhost:3000'), 'http://localhost:3000/auth/callback');
  assert.equal(resolveEmailRedirectUrl('http://127.0.0.1:3000'), 'http://127.0.0.1:3000/auth/callback');

  // Optional VITE_PUBLIC_APP_URL override (e.g. Vercel deployment)
  assert.equal(
    resolveEmailRedirectUrl(
      'https://ais-dev-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app',
      'https://master-toolkit.vercel.app'
    ),
    'https://master-toolkit.vercel.app/auth/callback'
  );
  // Preview/auth-bridge override is rejected and safely falls back to stable PRE URL
  assert.equal(
    resolveEmailRedirectUrl(
      'https://ais-dev-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app',
      'https://aistudio.google.com/applet-auth-bridge'
    ),
    STABLE_EMAIL_CALLBACK_URL
  );
});

test('parseAuthCallback detects PKCE code, token_hash, implicit session, errors, and normal URLs', () => {
  assert.deepEqual(parseAuthCallback('https://app.example.com/'), { kind: 'none' });
  assert.deepEqual(parseAuthCallback('https://app.example.com/#section-1'), { kind: 'none' });

  const pkce = parseAuthCallback('https://app.example.com/auth/callback?code=pkce-abc-123&type=signup');
  assert.deepEqual(pkce, { kind: 'pkce_code', code: 'pkce-abc-123', type: 'signup' });

  const otp = parseAuthCallback(
    'https://app.example.com/auth/callback?token_hash=hash-xyz&type=signup'
  );
  assert.deepEqual(otp, { kind: 'token_hash', tokenHash: 'hash-xyz', type: 'signup' });

  const otpDefaultType = parseAuthCallback(
    'https://app.example.com/auth/callback?token_hash=hash-xyz&type=unknown'
  );
  assert.deepEqual(otpDefaultType, { kind: 'token_hash', tokenHash: 'hash-xyz', type: 'signup' });

  const implicit = parseAuthCallback(
    'https://app.example.com/auth/callback#access_token=at123&refresh_token=rt456&type=signup'
  );
  assert.deepEqual(implicit, {
    kind: 'implicit_session',
    accessToken: 'at123',
    refreshToken: 'rt456',
    type: 'signup',
  });

  const hashErr = parseAuthCallback(
    'https://app.example.com/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
  );
  assert.equal(hashErr.kind, 'error');
  if (hashErr.kind === 'error') {
    assert.equal(hashErr.errorCode, 'otp_expired');
    assert.equal(isExpiredOrUsedAuthError(hashErr.errorCode, hashErr.errorDescription), true);
  }

  const queryErr = parseAuthCallback(
    'https://app.example.com/auth/callback?error=server_error&error_description=Temporary+issue'
  );
  assert.equal(queryErr.kind, 'error');
});

test('callback signature avoids retaining raw tokens and error/confirmation helpers classify accurately', () => {
  const parsed = parseAuthCallback('https://app.example.com/auth/callback?code=SECRET_CODE_VALUE');
  const sig = buildCallbackSignature(parsed);
  assert.ok(sig.startsWith('pkce_code:'));
  assert.equal(sig.includes('SECRET_CODE_VALUE'), false);

  assert.equal(isPkceVerifierMissingError('both auth code and code verifier should be non-empty'), true);
  assert.equal(isEmailNotConfirmedError('Email not confirmed'), true);
  assert.equal(isUserEmailConfirmed(null), false);
  assert.equal(isUserEmailConfirmed({ email_confirmed_at: null, confirmed_at: null }), false);
  assert.equal(
    isUserEmailConfirmed({ email_confirmed_at: '2026-12-26T10:00:00Z', confirmed_at: null }),
    true
  );
  assert.equal(
    isUserEmailConfirmed({ email_confirmed_at: null, confirmed_at: '2026-12-26T10:00:00Z' }),
    true
  );
});
