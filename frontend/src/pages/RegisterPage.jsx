import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim();
    const password = String(formData.get('password') || '');

    if (!name) {
      setError('Name is required.');
      return;
    }
    if (!emailPattern.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/login', { replace: true, state: { registrationComplete: true } });
    } catch (requestError) {
      setError(requestError.message || 'Unable to create your account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-8"><p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Join the crowd</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Create your account</h1><p className="mt-3 text-slate-600">Keep your plans and tickets together in one place.</p></div>
      <form className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8" onSubmit={handleSubmit} noValidate>
        {error && <ErrorMessage title="Could not create your account">{error}</ErrorMessage>}
        <label className="block text-sm font-semibold text-slate-700">Your name<input className="form-field mt-2" type="text" name="name" autoComplete="name" placeholder="Alex Morgan" required /></label>
        <label className="block text-sm font-semibold text-slate-700">Email address<input className="form-field mt-2" type="email" name="email" autoComplete="email" placeholder="you@example.com" required /></label>
        <label className="block text-sm font-semibold text-slate-700">Password<input className="form-field mt-2" type="password" name="password" autoComplete="new-password" minLength={8} placeholder="Create a password" required /></label>
        <button className="w-full rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'}</button>
        {isSubmitting && <LoadingIndicator label="Creating your account…" />}
        <p className="text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-emerald-800 hover:underline" to="/login">Log in</Link></p>
      </form>
    </section>
  );
}
