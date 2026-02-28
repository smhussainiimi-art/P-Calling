import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/dashboard', label: 'Live Calls' },
  { to: '/teams', label: 'Teams' },
  { to: '/agents', label: 'Agents' },
  { to: '/numbers', label: 'Virtual Numbers' },
  { to: '/call-logs', label: 'Call Logs' },
  { to: '/settings', label: 'Settings' }
];

function NavItem({ to, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `block rounded-xl px-4 py-3 text-sm font-medium transition ${
          isActive
            ? 'bg-accent/20 text-accent ring-1 ring-accent/40'
            : 'text-ink/70 hover:bg-white/5 hover:text-ink'
        }`
      }
    >
      {label}
    </NavLink>
  );
}

export default function DashboardLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-ink">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_20%,rgba(45,212,191,0.18),transparent_28%),radial-gradient(circle_at_90%_8%,rgba(56,189,248,0.12),transparent_24%)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row">
        <aside className="w-full rounded-2xl border border-white/10 bg-panel/85 p-4 backdrop-blur md:w-72">
          <div className="mb-6 px-2">
            <p className="text-xs uppercase tracking-[0.22em] text-accent/80">Plivio</p>
            <h1 className="mt-2 text-2xl font-semibold">Ops Dashboard</h1>
          </div>
          <nav className="space-y-2">
            {navItems.map((item) => (
              <NavItem key={item.to} to={item.to} label={item.label} />
            ))}
          </nav>
        </aside>
        <main className="w-full rounded-2xl border border-white/10 bg-soft/80 p-5 backdrop-blur md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
