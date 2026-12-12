export default function LoadingIndicator({ label = 'Loading' }) {
  return <div className="flex items-center gap-3 text-sm font-medium text-slate-600" role="status"><span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-800/20 border-t-emerald-800" aria-hidden="true" /><span>{label}</span></div>;
}
