import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface OwnerAuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'change';
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

interface OwnerStatusResponse {
  configured: boolean;
  claimed: boolean;
}

export function OwnerAuthModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: OwnerAuthModalProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [mode, setMode] = useState<'login' | 'change'>(initialMode);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const needsFirstRunSetup = !envConfigured && !claimed;

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setErrorMsg('');
    setSuccessMsg('');
    setCurrentPasscode('');
    setPasscode('');
    setConfirmPasscode('');
    setShowPasswords(false);
    setStatusLoading(true);

    void fetch('/api/owner/status')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Status check failed');
        }
        return (await res.json()) as OwnerStatusResponse;
      })
      .then((data) => {
        setEnvConfigured(Boolean(data.configured));
        setClaimed(Boolean(data.claimed));
      })
      .catch(() => {
        setEnvConfigured(false);
        setClaimed(false);
        setErrorMsg('Unable to reach server for verification. Please try again.');
      })
      .finally(() => {
        setStatusLoading(false);
      });
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isChangeMode = !needsFirstRunSetup && mode === 'change';

  const switchMode = (nextMode: 'login' | 'change') => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    setCurrentPasscode('');
    setPasscode('');
    setConfirmPasscode('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (isChangeMode) {
      if (envConfigured) {
        setErrorMsg(
          'Owner password is set via OWNER_PASSCODE in Settings -> Secrets.',
        );
        return;
      }
      if (!currentPasscode.trim()) {
        setErrorMsg('Please enter your current owner password.');
        return;
      }
      if (passcode.trim().length < 6) {
        setErrorMsg('New password must be at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setErrorMsg('New passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/owner/change-passcode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPasscode: currentPasscode.trim(),
            newPasscode: passcode.trim(),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          error?: string;
        };
        if (!res.ok || !data.token) {
          setErrorMsg(data.error || 'Unable to update owner password.');
          return;
        }
        onAuthenticated(data.token);
        setSuccessMsg('Owner password updated successfully.');
        setCurrentPasscode('');
        setPasscode('');
        setConfirmPasscode('');
      } catch {
        setErrorMsg('Unable to reach server to update password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (needsFirstRunSetup) {
      if (passcode.trim().length < 6) {
        setErrorMsg('Please choose a password with at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    } else if (!passcode.trim()) {
      setErrorMsg('Please enter your owner password.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsFirstRunSetup
        ? '/api/owner/claim'
        : '/api/owner/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setErrorMsg(data.error || 'Unable to verify owner password.');
        return;
      }
      onAuthenticated(data.token);
      onClose();
    } catch {
      setErrorMsg('Unable to reach server for verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const title = needsFirstRunSetup
    ? 'Set Owner Password'
    : isChangeMode
      ? 'Change Owner Password'
      : 'Owner Sign-In';

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#14121C] border border-white/15 p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-[#E5B869] mb-1">
              Lumière Twinkle Studio
            </p>
            <h2
              id="owner-auth-title"
              className="font-display text-3xl font-semibold text-[#F5EFE6]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner modal"
            className="p-2 rounded-lg border border-white/15 text-[#A9A2B3] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {statusLoading ? (
          <p className="text-sm text-[#A9A2B3] py-6 text-center">
            Checking owner access status...
          </p>
        ) : isChangeMode && envConfigured ? (
          <div className="space-y-4">
            <p className="text-xs text-[#D3CCD9] leading-relaxed">
              Your owner password is set via the{' '}
              <span className="text-[#E5B869] font-medium">OWNER_PASSCODE</span>{' '}
              environment secret. To change it, update{' '}
              <span className="text-[#E5B869] font-medium">OWNER_PASSCODE</span>{' '}
              in your app Settings → Secrets and redeploy.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs sm:text-sm font-medium text-[#D3CCD9] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
              >
                Back to Sign-In
              </button>
            </div>
          </div>
        ) : successMsg ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-200 leading-relaxed">
              {successMsg} Your new password is active and Owner Mode is
              unlocked.
            </div>
            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#A9A2B3] leading-relaxed">
              {needsFirstRunSetup
                ? 'Create an owner password to lock calendar date editing, photo uploads, and booking inbox access so customers only see the booking view.'
                : isChangeMode
                  ? 'Enter your current owner password and choose a new password (at least 6 characters).'
                  : 'Enter your owner password to edit calendar availability dates, upload event photos, or view booking inquiries.'}
            </p>

            {isChangeMode && (
              <div>
                <label
                  htmlFor="owner-current-passcode"
                  className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
                >
                  Current Owner Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#E5B869] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-current-passcode"
                    type={inputType}
                    autoFocus
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((p) => !p)}
                    aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A9A2B3] hover:text-[#F5EFE6] cursor-pointer"
                  >
                    {showPasswords ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="owner-passcode"
                className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
              >
                {needsFirstRunSetup || isChangeMode
                  ? 'New Owner Password'
                  : 'Owner Password'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#E5B869] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="owner-passcode"
                  type={inputType}
                  autoFocus={!isChangeMode}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                />
                {!isChangeMode && (
                  <button
                    type="button"
                    onClick={() => setShowPasswords((p) => !p)}
                    aria-label={showPasswords ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A9A2B3] hover:text-[#F5EFE6] cursor-pointer"
                  >
                    {showPasswords ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {(needsFirstRunSetup || isChangeMode) && (
              <div>
                <label
                  htmlFor="owner-passcode-confirm"
                  className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-[#E5B869] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-passcode-confirm"
                    type={inputType}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <p role="alert" className="text-xs text-red-400">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {!needsFirstRunSetup ? (
                <button
                  type="button"
                  onClick={() =>
                    switchMode(isChangeMode ? 'login' : 'change')
                  }
                  className="text-xs font-medium text-[#E5B869] hover:text-[#F3D9A4] underline underline-offset-4 cursor-pointer"
                >
                  {isChangeMode ? 'Back to Sign-In' : 'Change Owner Password'}
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-white/15 text-xs sm:text-sm font-medium text-[#D3CCD9] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] disabled:opacity-50 text-[#0B0A10] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {submitting
                      ? 'Saving...'
                      : needsFirstRunSetup
                        ? 'Save & Unlock Owner Mode'
                        : isChangeMode
                          ? 'Update Password'
                          : 'Unlock Owner Mode'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
