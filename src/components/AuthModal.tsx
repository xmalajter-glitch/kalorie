import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react';
import type { CloudUser } from '../types/nutrition';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => Promise<{ user: CloudUser | null; needsEmailConfirm: boolean }>;
  onResendConfirmation: (email: string) => Promise<void>;
}

export function AuthModal({
  isOpen,
  onClose,
  onSignIn,
  onSignUp,
  onResendConfirmation,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const resetForm = () => {
    setMode('login');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError(null);
    setInfo(null);
  };

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const isEmailNotConfirmedError = Boolean(
    error && error.toLowerCase().includes('potvrď svoj e-mail')
  );

  const passwordsMismatch =
    mode === 'register' &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;

  const handleResend = async () => {
    if (!email.trim()) return;
    setResending(true);
    setError(null);
    try {
      await onResendConfirmation(email);
      setInfo(
        'Nový potvrdzovací e-mail bol odoslaný. Skontroluj poštu aj priečinok Spam.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nepodarilo sa odoslať e-mail.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'register') {
      if (!firstName.trim() || !lastName.trim()) {
        setError('Zadaj prosím svoje meno aj priezvisko.');
        return;
      }
      if (password.length < 6) {
        setError('Heslo musí mať aspoň 6 znakov.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Heslá sa nezhodujú. Skontroluj prosím obe polia.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await onSignIn(email, password);
        handleClose();
      } else {
        const res = await onSignUp({
          firstName,
          lastName,
          email,
          password,
        });
        if (res.needsEmailConfirm) {
          setFirstName('');
          setLastName('');
          setPassword('');
          setConfirmPassword('');
          setInfo(
            'Účet bol vytvorený! Skontroluj svoju e-mailovú schránku a potvrď registráciu, potom sa prihlás.'
          );
        } else {
          handleClose();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prihlásenie zlyhalo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs">
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#171A21] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl animate-sheet-up safe-bottom">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                {mode === 'login' ? 'Prihlásenie' : 'Vytvoriť účet'}
              </h2>
              <p className="text-xs text-slate-500">
                Synchronizácia jedálnička medzi zariadeniami
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfo(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            Prihlásiť sa
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfo(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            Registrácia
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {isEmailNotConfirmedError && email.trim() && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="text-xs font-semibold underline text-rose-700 dark:text-rose-200 disabled:opacity-50"
              >
                {resending ? 'Odosielam…' : 'Poslať potvrdzovací e-mail znova'}
              </button>
            )}
          </div>
        )}

        {info && (
          <div className="mb-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">
                  Meno
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Lukáš"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">
                  Priezvisko
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Novák"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-slate-500 block mb-1">
              E-mailová adresa
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tvoj@email.sk"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 block mb-1">
              Heslo
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimálne 6 znakov"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">
                Potvrdenie hesla
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Zadaj heslo znova"
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border text-sm focus:outline-none focus:ring-2 ${
                    passwordsMismatch
                      ? 'border-rose-400 focus:ring-rose-500/40'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                  }`}
                />
              </div>
              {passwordsMismatch && (
                <p className="text-[11px] text-rose-500 mt-1">
                  Heslá sa zatiaľ nezhodujú
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || passwordsMismatch}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 active:scale-[0.98] transition mt-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Prihlásiť sa' : 'Vytvoriť účet'}
          </button>
        </form>
      </div>
    </div>
  );
}
