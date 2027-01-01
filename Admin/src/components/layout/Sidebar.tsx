import { useEffect, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, ShoppingCart, Package, Truck, Users, BarChart2,
  Settings, User, HelpCircle, LogOut, Zap, ShoppingBag, UsersRound,
  Building2, Layers, Briefcase, ChevronDown, Tag, Tags,
  Image, Monitor, Smartphone, Box, Award, Ticket,
  Clock, CircleCheck, Cog, PackageCheck, CircleCheckBig, CircleX,
  Landmark, FileText, KeyRound, Warehouse, Boxes, MapPinned,
  PackagePlus, ArrowLeftRight,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOrderCounts } from '../../context/OrderCountsContext';
import { NAV_ITEMS } from '../../config/navigation';
import type { NavItemConfig } from '../../config/navigation';
import type { PermissionKey } from '../../types/auth';
import type { OrderStatus } from '../../services/orderService';

const ORDER_PATH_STATUS: Record<string, OrderStatus | ''> = {
  '/dashboard/orders': '',
  '/dashboard/orders/pending': 'PENDING',
  '/dashboard/orders/confirmed': 'CONFIRMED',
  '/dashboard/orders/processing': 'PROCESSING',
  '/dashboard/orders/packed': 'PACKED',
  '/dashboard/orders/out-for-delivery': 'OUT_FOR_DELIVERY',
  '/dashboard/orders/delivered': 'DELIVERED',
  '/dashboard/orders/cancelled': 'CANCELLED',
};

// ── Icon map ──────────────────────────────────────────────────────────────────
const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, ShoppingCart, Package, Truck, Users,
  BarChart2, Settings, User, HelpCircle, UsersRound,
  Building2, Layers, Briefcase, Tag, Tags,
  Image, Monitor, Smartphone, Box, Award, Ticket,
  Clock, CircleCheck, Cog, PackageCheck, CircleCheckBig, CircleX,
  Landmark, FileText, KeyRound, Warehouse, Boxes, MapPinned,
  PackagePlus, ArrowLeftRight,
};

// ── Filter helper ─────────────────────────────────────────────────────────────
function useVisibleItems() {
  const { isAdmin, hasAnyPermission } = useAuth();

  const isVisible = (item: NavItemConfig): boolean => {
    if (item.adminOnly) return isAdmin;
    if (item.permissions?.length) {
      return isAdmin || hasAnyPermission(item.permissions as PermissionKey[]);
    }
    return true;
  };

  return NAV_ITEMS.filter(isVisible).map(item => ({
    ...item,
    children: item.children?.filter(isVisible),
  }));
}

function keepSearch(search: string) {
  const next = new URLSearchParams(search);
  next.delete('page');
  next.delete('orderStatus');
  const query = next.toString();
  return query ? `?${query}` : '';
}

// ── Single nav link ───────────────────────────────────────────────────────────
function CountBadge({ count, active }: { count: number; active: boolean }) {
  return (
    <span
      className={`ml-auto min-w-[1.35rem] px-1.5 py-0.5 rounded-full text-[10px] font-semibold text-center ${
        active ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-subtext'
      }`}
    >
      {count}
    </span>
  );
}

function NavItem({ item, onClose, depth = 0, count }: { item: NavItemConfig; onClose?: () => void; depth?: number; count?: number }) {
  const location = useLocation();
  const Icon = ICONS[item.iconName] ?? User;
  const pl   = depth === 0 ? 'px-3' : 'pl-9 pr-3';

  return (
    <NavLink
      to={item.keepSearch ? { pathname: item.path, search: keepSearch(location.search) } : item.path}
      end={item.end || item.path === '/dashboard'}
      onClick={onClose}
      className={({ isActive }) =>
        `flex items-center gap-3 ${pl} py-2 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-primary-50 text-primary-600'
            : 'text-subtext hover:bg-gray-50 hover:text-maintext'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={15} className={`flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-subtext'}`} />
          <span className="truncate">{item.label}</span>
          {typeof count === 'number' ? (
            <CountBadge count={count} active={isActive} />
          ) : (
            isActive && depth === 0 && <div className="ml-auto w-1 h-4 bg-primary-600 rounded-full" />
          )}
        </>
      )}
    </NavLink>
  );
}

// ── Dropdown nav group ────────────────────────────────────────────────────────
function NavGroup({ item, onClose }: { item: NavItemConfig; onClose?: () => void }) {
  const location  = useLocation();
  const { counts, ready, total } = useOrderCounts();
  const isAnyChildActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
  const [open, setOpen]  = useState(isAnyChildActive);
  const showOrderCounts = item.path === '/dashboard/orders' && ready;

  useEffect(() => {
    if (isAnyChildActive) setOpen(true);
  }, [isAnyChildActive]);
  const Icon = ICONS[item.iconName] ?? User;

  const countFor = (path: string) => {
    const status = ORDER_PATH_STATUS[path];
    if (status === undefined) return undefined;
    return status ? counts[status] ?? 0 : total;
  };

  return (
    <li>
      <button
        onClick={() => setOpen(v => !v)}
        className={`flex items-center gap-3 px-3 py-2 w-full rounded-lg text-sm font-medium transition-colors ${
          isAnyChildActive
            ? 'bg-primary-50 text-primary-600'
            : 'text-subtext hover:bg-gray-50 hover:text-maintext'
        }`}
      >
        <Icon size={15} className={`flex-shrink-0 ${isAnyChildActive ? 'text-primary-600' : 'text-subtext'}`} />
        <span className="truncate">{item.label}</span>
        {showOrderCounts && <CountBadge count={total} active={isAnyChildActive} />}
        <ChevronDown
          size={13}
          className={`${showOrderCounts ? '' : 'ml-auto'} transition-transform duration-200 ${open ? 'rotate-180' : ''} ${isAnyChildActive ? 'text-primary-600' : 'text-subtext'}`}
        />
      </button>

      {open && item.children && (
        <ul className="mt-0.5 space-y-0.5">
          {item.children.map(child => (
            <li key={child.path}>
              <NavItem item={child} onClose={onClose} depth={1} count={showOrderCounts ? countFor(child.path) : undefined} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// ── Main Sidebar ──────────────────────────────────────────────────────────────
interface SidebarProps {
  onClose?: () => void;
}

export default function Sidebar({ onClose }: SidebarProps) {
  const navigate     = useNavigate();
  const { logout, user, isAdmin } = useAuth();
  const visibleItems = useVisibleItems();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
    onClose?.();
  };

  const roleLabel      = isAdmin ? 'Admin' : (user?.designation?.name ?? 'Employee');
  const roleBadgeClass = isAdmin ? 'bg-primary-50 text-primary-600' : 'bg-green-50 text-green-600';

  return (
    <aside className="flex flex-col h-full bg-white border-r border-border w-64">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
        <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <ShoppingBag size={16} className="text-white" />
        </div>
        <span className="text-[15px] font-bold text-maintext tracking-tight">Shree Shyam Traders</span>
      </div>

      {/* Role badge */}
      <div className="px-5 py-2 border-b border-border flex items-center gap-2">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${roleBadgeClass}`}>
          {roleLabel}
        </span>
        {!isAdmin && user?.department && (
          <span className="text-[10px] text-subtext truncate">{user.department.name}</span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 overflow-y-auto" aria-label="Main navigation">
        <ul className="space-y-0.5 px-3">
          {visibleItems.map(item =>
            item.children?.length ? (
              <NavGroup key={item.path} item={item} onClose={onClose} />
            ) : (
              <li key={item.path}>
                <NavItem item={item} onClose={onClose} />
              </li>
            )
          )}
        </ul>
      </nav>

      {/* Upgrade card — admin only */}
      {isAdmin && (
        <div className="px-4 py-3">
          <div className="bg-primary-600 rounded-xl p-4 text-white">
            <div className="flex items-center gap-2 mb-1">
              <Zap size={14} className="text-yellow-300" />
              <span className="text-sm font-semibold">Upgrade to Pro</span>
            </div>
            <p className="text-xs text-primary-100 mb-3">Maximize your sales with our pro plan</p>
            <button className="w-full py-2 bg-white text-primary-600 text-xs font-semibold rounded-lg hover:bg-primary-50 transition-colors flex items-center justify-center gap-1">
              <Zap size={12} /> Upgrade to Pro
            </button>
          </div>
        </div>
      )}

      {/* Logout */}
      <div className="px-3 py-3 border-t border-border">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-subtext hover:bg-gray-50 hover:text-maintext transition-colors"
        >
          <LogOut size={16} />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
