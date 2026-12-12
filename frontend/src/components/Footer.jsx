export default function Footer() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <p>Make room for a good time.</p>
        <p>© {new Date().getFullYear()} gather. Event ticketing, made easy.</p>
      </div>
    </footer>
  );
}
