import { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, Menu, Search, User, LogOut, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../../context/AdminContext';
import { useAuth } from '../../context/AuthContext';
import { getInitials } from '../../utils/formatters';

interface HeaderProps {
  onMenuToggle: () => void;
}

export default function Header({ onMenuToggle }: HeaderProps) {
  const navigate = useNavigate();
  const { notifications, markNotificationRead, unreadCount } = useAdmin();
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();

  const [searchQuery, setSearchQuery]       = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile]       = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const notifRef   = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current   && !notifRef.current.contains(e.target as Node))   setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
    setShowProfile(false);
  };

  const displayName  = user?.name  ?? 'User';
  const displayEmail = user?.email ?? '';
  const roleLabel    = isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin' : (user?.designation?.name ?? 'Employee');

  const notifIcons: Record<string, string> = {
    order: '🛒', stock: '📦', delivery: '🚚', system: '⚙️',
  };

  return (
    <header className="h-14 bg-white border-b border-border flex items-center justify-between px-4 gap-3 sticky top-0 z-30">
      {/* Left */}
      <div className="flex items-center gap-3 flex-1">
        <button
          onClick={onMenuToggle}
          className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-maintext"
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>

        <div className="hidden sm:flex relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-subtext" size={14} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search something here..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F8F5] border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500 text-maintext placeholder:text-subtext"
          />
        </div>

        <button
          className="sm:hidden p-1.5 rounded-lg hover:bg-gray-100 text-subtext"
          onClick={() => setShowMobileSearch(v => !v)}
          aria-label="Search"
        >
          <Search size={18} />
        </button>
      </div>

      {/* Mobile search */}
      {showMobileSearch && (
        <div className="absolute top-14 left-0 right-0 p-3 bg-white border-b border-border z-40 sm:hidden">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-subtext" size={14} />
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search something here..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F8F5] border border-border rounded-xl focus:outline-none text-maintext placeholder:text-subtext"
            />
          </div>
        </div>
      )}

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => { setShowNotifications(v => !v); setShowProfile(false); }}
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell size={18} className="text-subtext" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-primary-600 rounded-full border-2 border-white" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-dropdown border border-border z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <span className="text-sm font-semibold text-maintext">Notifications</span>
                {unreadCount > 0 && (
                  <span className="text-xs bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full font-medium">{unreadCount} new</span>
                )}
              </div>
              <ul className="max-h-72 overflow-y-auto">
                {notifications.map(n => (
                  <li
                    key={n.id}
                    onClick={() => markNotificationRead(n.id)}
                    className={`flex gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b border-border last:border-0 ${!n.read ? 'bg-primary-50/50' : ''}`}
                  >
                    <span className="text-lg flex-shrink-0">{notifIcons[n.type] ?? '🔔'}</span>
                    <div className="min-w-0">
                      <p className={`text-xs text-maintext truncate ${!n.read ? 'font-semibold' : 'font-medium'}`}>{n.title}</p>
                      <p className="text-xs text-subtext truncate">{n.message}</p>
                      <p className="text-xs text-subtext mt-0.5">{n.time}</p>
                    </div>
                    {!n.read && <div className="w-2 h-2 bg-primary-600 rounded-full mt-1 flex-shrink-0" />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="w-px h-6 bg-border" />

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => { setShowProfile(v => !v); setShowNotifications(false); }}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
              {getInitials(displayName)}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-maintext leading-tight">{displayName}</p>
              <p className="text-[10px] text-subtext leading-tight">{displayEmail}</p>
            </div>
            <ChevronDown size={14} className="text-subtext hidden md:block" />
          </button>

          {showProfile && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-dropdown border border-border z-50">
              {/* User info */}
              <div className="p-3 border-b border-border">
                <p className="text-xs font-semibold text-maintext">{displayName}</p>
                <p className="text-xs text-subtext">{displayEmail}</p>
                <div className="flex items-center gap-1 mt-1.5">
                  <Shield size={10} className={isAdmin ? 'text-primary-600' : 'text-green-500'} />
                  <span className={`text-[10px] font-medium ${isAdmin ? 'text-primary-600' : 'text-green-600'}`}>
                    {roleLabel}
                  </span>
                </div>
              </div>

              <ul className="py-1">
                <li>
                  <button
                    onClick={() => { navigate('/dashboard/account'); setShowProfile(false); }}
                    className="flex items-center gap-2 w-full px-3 py-2 text-xs text-maintext hover:bg-gray-50 transition-colors"
                  >
                    <User size={14} /> My Profile
                  </button>
                </li>
                <li className="border-t border-border mt-1 pt-1">
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-2 text-xs text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <LogOut size={14} /> Logout
                  </button>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
