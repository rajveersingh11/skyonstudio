import React, { useState } from 'react';
import { LockKeyhole, UserPlus } from 'lucide-react';

export function LoginScreen({ onLogin, onRegister, error: serverError }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');

    if (isSignUp) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (confirmPassword && password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSignUp) {
        if (onRegister) {
          await onRegister(email, password);
        } else {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ email, password }),
          });
          const data = await res.json();
          if (!res.ok || data.error) throw new Error(data.message || data.error || 'Registration failed.');
        }
      } else {
        await onLogin(email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setError('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-orange/10 text-brand-orange">
            {isSignUp ? <UserPlus className="h-6 w-6" /> : <LockKeyhole className="h-6 w-6" />}
          </div>
          <h1 className="text-xl font-bold text-white">
            {isSignUp ? 'Create an Account' : 'Sign in to SKYON Studio'}
          </h1>
          <p className="text-sm text-slate-400">
            {isSignUp ? 'Enter your details to register.' : 'Use your team account to continue.'}
          </p>
        </div>

        {(error || serverError) && (
          <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            {error || serverError}
          </p>
        )}

        <label className="block space-y-1.5 text-sm text-slate-300">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-orange"
          />
        </label>

        <label className="block space-y-1.5 text-sm text-slate-300">
          <span>Password</span>
          <input
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            required
            minLength={8}
            value={password}
            onChange={event => setPassword(event.target.value)}
            placeholder={isSignUp ? 'Minimum 8 characters' : 'Enter password'}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-orange"
          />
        </label>

        {isSignUp && (
          <label className="block space-y-1.5 text-sm text-slate-300">
            <span>Confirm Password</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              placeholder="Repeat password"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-orange"
            />
          </label>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-orange px-4 py-2.5 font-semibold text-white transition-colors hover:bg-brand-orange-hover disabled:opacity-60"
        >
          {submitting
            ? (isSignUp ? 'Creating account…' : 'Signing in…')
            : (isSignUp ? 'Create account' : 'Sign in')}
        </button>

        <div className="pt-2 text-center text-sm text-slate-400">
          {isSignUp ? (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                onClick={toggleMode}
                className="font-medium text-brand-orange hover:text-brand-orange-hover hover:underline"
              >
                Sign in
              </button>
            </p>
          ) : (
            <p>
              Don't have an account?{' '}
              <button
                type="button"
                onClick={toggleMode}
                className="font-medium text-brand-orange hover:text-brand-orange-hover hover:underline"
              >
                Create account
              </button>
            </p>
          )}
        </div>
      </form>
    </main>
  );
}
