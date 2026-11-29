import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BookOpen, Calendar, Search, ShieldAlert, LogOut, GraduationCap } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  if (!user) return null;

  const navItems = [
    { to: '/notes', label: 'Notes & PYQs', icon: BookOpen },
    { to: '/bookings', label: 'Lab Bookings', icon: Calendar },
    { to: '/lost-found', label: 'Lost & Found', icon: Search },
    { to: '/grievances', label: 'Grievances', icon: ShieldAlert },
  ];

  return (
    <nav className="bg-slate-900 text-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/notes" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
          <GraduationCap className="w-6 h-6 text-indigo-400" />
          <span>Campus<span className="text-indigo-400">Hub</span></span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium leading-none">{user.name}</p>
            <span className="text-[11px] uppercase tracking-wider text-indigo-300 font-semibold">
              {user.role} • {user.branch}
            </span>
          </div>
          <button
            onClick={logout}
            title="Logout"
            className="p-2 rounded-lg bg-slate-800 hover:bg-red-600/90 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}