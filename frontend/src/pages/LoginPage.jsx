import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') || '').trim();
    const password = String(formData.get('password') || '');

    if (!emailPattern.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email, password });
      const from = location.state?.from;
      const destination = from?.pathname
        ? `${from.pathname}${from.search || ''}${from.hash || ''}`
        : '/events';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to log in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-8"><p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Welcome back</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Log in to gather.</h1><p className="mt-3 text-slate-600">Your next great experience is just around the corner.</p></div>
      <form className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8" onSubmit={handleSubmit} noValidate>
        {location.state?.registrationComplete && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">Your account is ready. Log in to continue.</p>}
        {error && <ErrorMessage title="Could not log in">{error}</ErrorMessage>}
        <label className="block text-sm font-semibold text-slate-700">Email address<input className="form-field mt-2" type="email" name="email" autoComplete="email" placeholder="you@example.com" required /></label>
        <label className="block text-sm font-semibold text-slate-700">Password<input className="form-field mt-2" type="password" name="password" autoComplete="current-password" placeholder="Enter your password" required /></label>
        <button className="w-full rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Log in'}</button>
        {isSubmitting && <LoadingIndicator label="Signing in…" />}
        <p className="text-center text-sm text-slate-600">New to gather? <Link className="font-semibold text-emerald-800 hover:underline" to="/register">Create an account</Link></p>
      </form>
    </section>
  );
}
