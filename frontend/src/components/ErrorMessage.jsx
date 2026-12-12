export default function ErrorMessage({ title = 'Something went wrong', children }) {
  return <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900" role="alert"><p className="font-semibold">{title}</p>{children && <p className="mt-1 text-sm text-rose-800">{children}</p>}</div>;
}
