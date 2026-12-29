import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SafeImage } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../shared/types';

const HERO_IMG = '/src/assets/images/hero_linguabridge_1798424830660.jpg';

export function AuthPages({ mode }: { mode: 'login' | 'register' | 'reset-password' }) {
  const { navigate, setSession, notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Password reset confirmation
  const [resetToken, setResetToken] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.user, res.token);
      notify(`Welcome back, ${res.user.name}.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setSession(res.user, res.token);
      notify('Account created. Welcome to LinguaBridge AI.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; resetToken?: string }>('/api/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInfoMsg(res.message);
      if (res.resetToken) {
        setIssuedToken(res.resetToken);
        setResetToken(res.resetToken);
        setResetStep('confirm');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initiate password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      notify(res.message, 'success');
      navigate('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="hidden lg:flex lg:col-span-6 relative bg-navy-900 text-white overflow-hidden">
        <SafeImage
          src={HERO_IMG}
          alt="LinguaBridge AI international pavilion"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          fallbackTitle="LinguaBridge AI"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/50 to-navy-900/30" />
        <div className="relative z-10 p-12 flex flex-col justify-between w-full">
          <button
            onClick={() => navigate('landing')}
            className="self-start font-display text-xl font-bold tracking-tight text-white"
          >
            LinguaBridge AI
          </button>
          <div className="space-y-4 max-w-md">
            <h2 className="font-display text-3xl font-semibold leading-tight text-balance">
              Break Language Barriers. Connect the World.
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              Your private multilingual workspace for glossary-aware translation, documents, voice conversations, writing tools, and continuous language learning.
            </p>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-4">
            <button
              onClick={() => navigate('landing')}
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to home</span>
            </button>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-navy-900 dark:text-white">
                {mode === 'login'
                  ? 'Sign in to your workspace'
                  : mode === 'register'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {mode === 'login'
                  ? 'Access your saved translations, custom glossary, documents, and learning progress.'
                  : mode === 'register'
                    ? 'Passwords are securely hashed with scrypt. Your records stay isolated to your account.'
                    : 'Request a one-time reset token to update your password securely.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 text-sm text-teal-900 dark:text-teal-200 space-y-2">
              <p>{infoMsg}</p>
              {issuedToken && (
                <p className="font-mono text-xs break-all p-2 rounded bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800">
                  {issuedToken}
                </p>
              )}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfoMsg('');
                      navigate('reset-password');
                    }}
                    className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loading ? 'Signing in...' : 'Sign in'}</span>
              </button>
              <p className="text-sm text-center text-slate-600 dark:text-slate-400 pt-2">
                New to LinguaBridge AI?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    navigate('register');
                  }}
                  className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loading ? 'Creating account...' : 'Create account'}</span>
              </button>
              <p className="text-sm text-center text-slate-600 dark:text-slate-400 pt-2">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    navigate('login');
                  }}
                  className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {mode === 'reset-password' && resetStep === 'request' && (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Account email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Issue reset token</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="w-full text-sm text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white"
              >
                Return to sign in
              </button>
            </form>
          )}

          {mode === 'reset-password' && resetStep === 'confirm' && (
            <form onSubmit={handleResetConfirm} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-token" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Reset token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Update password</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
