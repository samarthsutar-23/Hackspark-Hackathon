import {
  Bell,
  CheckCheck,
  Clock,
  LogOut,
  Menu,
  Plus,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { notificationsApi } from '../../services/apiClient';
import { socket } from '../../services/socketClient';
import { Button } from '../ui/Button';

const NAV_LINKS = [
  { label: 'Explore Venues', to: '/', end: true },
  { label: 'Live Token', to: '/tracker', end: false },
  { label: 'My Tokens', to: '/my-tokens', end: true },
  { label: 'Crowd Forecast', to: '/forecast', end: true },
  { label: 'For Business', to: '/admin', end: false },
];

export function Navbar({ socketConnected, onOpenBooking, onOpenAuth }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const loadNotifications = async () => {
    try {
      const res = await notificationsApi.list();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // Ignore if server offline
    }
  };

  useEffect(() => {
    loadNotifications();
    const handleNewNotification = (item) => {
      setNotifications((prev) => [item, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
    };
    socket.on('notification:new', handleNewNotification);
    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [user]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllRead().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleNotificationClick = async (item) => {
    if (!item.isRead) {
      await notificationsApi.markRead(item._id).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotifOpen(false);
    if (item.tokenId) {
      navigate(`/tracker/${item.tokenId}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 shadow-sm shadow-indigo-950/5 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex items-center gap-2.5">
<svg viewBox="0 0 64 64" className="h-9 w-9 drop-shadow-md transition-transform duration-300 hover:rotate-12 hover:scale-110">
  <defs>
    <linearGradient id="qsLogo" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor="#4f46e5" />
      <stop offset="1" stopColor="#7c3aed" />
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#qsLogo)" />
  <rect x="14" y="24" width="9" height="26" rx="4.5" fill="#fff" />
  <rect x="27" y="32" width="9" height="18" rx="4.5" fill="#fff" fillOpacity=".8" />
  <rect x="40" y="40" width="9" height="10" rx="4.5" fill="#fff" fillOpacity=".6" />
  <path d="M46 9l2.2 6.3L54.5 17.5l-6.3 2.2L46 26l-2.2-6.3L37.5 17.5l6.3-2.2z" fill="#fde68a" />
</svg>
            <span className="text-base font-bold tracking-tight text-slate-900">
              QueueSense <span className="text-indigo-600">AI</span>
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
              socketConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {socketConnected ? (
                <span
                  className="absolute inset-0 rounded-full bg-emerald-500"
                  style={{ animation: 'ping-ring 1.6s ease-out infinite' }}
                />
              ) : null}
              <span
                className={`relative h-2 w-2 rounded-full ${
                  socketConnected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
            </span>
            {socketConnected ? 'Live Sync' : 'Connecting'}
          </span>

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div className="animate-pop-in absolute right-0 mt-2 w-80 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-indigo-500/15">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <span className="text-xs font-semibold text-slate-900">
                    Smart Notifications
                  </span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  ) : null}
                </div>
                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      No notifications yet. Book a virtual token to receive smart
                      turn alerts.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n._id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                          n.isRead ? 'bg-white' : 'bg-indigo-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {n.title}
                          </span>
                          {!n.isRead ? (
                            <span className="h-2 w-2 rounded-full bg-indigo-600" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {n.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <Button
            size="sm"
            onClick={() => onOpenBooking(null)}
            className="hidden sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            <span>Book Token</span>
          </Button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <UserIcon className="h-3.5 w-3.5 text-indigo-600" />
                <span className="hidden max-w-24 truncate md:inline">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpenAuth('login')}
            >
              Sign In
            </Button>
          )}
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Button
              className="mt-2 w-full"
              size="sm"
              onClick={() => {
                setMobileOpen(false);
                onOpenBooking(null);
              }}
            >
              <Plus className="h-4 w-4" />
              Book Virtual Token
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
