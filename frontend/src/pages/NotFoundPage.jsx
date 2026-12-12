import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return <section className="mx-auto max-w-xl py-12 text-center"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">404 · Page not found</p><h1 className="mt-3 text-3xl font-bold tracking-tight">This page missed the guest list.</h1><p className="mt-4 text-slate-600">The page may have moved, or the link may be out of date.</p><Link className="mt-7 inline-flex rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white hover:bg-emerald-900" to="/events">Browse events</Link></section>;
}
