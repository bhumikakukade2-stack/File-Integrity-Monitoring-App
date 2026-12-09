import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  UploadCloud,
  FileCheck2,
  Radar,
  FolderLock,
  BellRing,
  ScrollText,
  BrainCircuit,
  FileBarChart2,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { alertApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'File Upload', icon: UploadCloud },
  { to: '/verify', label: 'Integrity Verify', icon: FileCheck2 },
  { to: '/monitoring', label: 'File Monitoring', icon: Radar },
  { to: '/files', label: 'File Management', icon: FolderLock },
  { to: '/alerts', label: 'Security Alerts', icon: BellRing, showBadge: true },
  { to: '/logs', label: 'Activity Logs', icon: ScrollText },
  { to: '/ai-analysis', label: 'AI Security Analysis', icon: BrainCircuit },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/users', label: 'User Management', icon: Users, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const res = await alertApi.list({ status: 'UNREAD' });
        if (active) setUnreadAlerts(res.data.unreadCount || 0);
      } catch {
        // Ignore silent badge refresh error
      }
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    toast.info('Logged out securely.');
    navigate('/login');
  };

  const activeNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === 'admin'
  );

  return (
    <div className="min-h-screen flex bg-[#050a18] text-slate-100 cyber-grid-bg">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col bg-[#070f23]/95 backdrop-blur-xl border-r border-slate-800/80 transition-all duration-300 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-sky-400 flex items-center justify-center shrink-0 shadow-glow-sm">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="leading-tight truncate">
                <span className="font-extrabold text-base tracking-tight text-white">AegisFIM</span>
                <p className="text-[10px] uppercase tracking-widest text-sky-400 font-semibold">
                  Integrity SOC
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex w-7 h-7 items-center justify-center rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/25 to-sky-500/10 text-sky-300 border border-blue-500/35 shadow-glow-sm'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                  }`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && item.showBadge && unreadAlerts > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-500 text-white">
                    {unreadAlerts > 99 ? '99+' : unreadAlerts}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer User & Logout */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          {!collapsed && (
            <div className="px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-200 truncate">{user?.name}</p>
                <StatusBadge value={user?.role} />
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{user?.email}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-300 hover:text-red-200 hover:bg-red-500/15 border border-transparent hover:border-red-500/30 transition"
            title="Logout"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Secure Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between bg-[#070f23]/85 backdrop-blur-xl border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-800/70 text-slate-300 hover:text-white"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                {activeNav?.label || 'Security Console'}
              </h1>
              <p className="hidden sm:block text-xs text-slate-400">
                AI-Based File Integrity Checker & Monitoring System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              SHA-256 Engine Active
            </div>

            <button
              onClick={() => navigate('/alerts')}
              className="relative p-2 rounded-xl bg-slate-800/70 hover:bg-slate-700/80 border border-slate-700/80 text-slate-200 transition"
              title="View Security Alerts"
            >
              <BellRing className="w-5 h-5" />
              {unreadAlerts > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center text-white">
                  {unreadAlerts > 9 ? '9+' : unreadAlerts}
                </span>
              )}
            </button>

            <button
              onClick={() => navigate('/settings')}
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 transition"
            >
              <Shield className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-semibold text-slate-200 max-w-[130px] truncate">
                {user?.name}
              </span>
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
