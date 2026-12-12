import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const links = [
  { to: '/events', label: 'Explore events' },
  { to: '/bookings', label: 'My bookings' },
  { to: '/admin', label: 'Admin' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-4 sm:px-8 lg:px-10">
        <Link to="/events" className="flex items-center gap-3 rounded-lg font-semibold tracking-tight text-slate-950 focus:outline-none focus:ring-2 focus:ring-emerald-700">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-800 text-lg text-white" aria-hidden="true">g</span>
          <span className="text-lg">gather<span className="text-emerald-800">.</span></span>
        </Link>
        <nav aria-label="Main navigation" className="order-3 flex w-full flex-wrap items-center gap-x-6 gap-y-2 text-sm sm:order-none sm:w-auto">
          {links.map(({ to, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `rounded py-1 transition hover:text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 ${isActive ? 'font-semibold text-emerald-900' : 'text-slate-600'}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-4 text-sm">
          {user ? <><span className="hidden max-w-32 truncate text-slate-600 sm:inline" title={user.email}>{user.name}</span><button className="rounded-lg border border-stone-300 px-4 py-2.5 font-semibold text-slate-700 hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-700" type="button" onClick={handleLogout}>Log out</button></> : <><Link className="font-medium text-slate-600 hover:text-slate-950" to="/login">Log in</Link><Link className="rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2" to="/register">Create account</Link></>}
        </div>
      </div>
    </header>
  );
}
