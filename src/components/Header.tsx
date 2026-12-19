import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  RefreshCw,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { PageKey, Profile, ShopSettingsMap } from '../types';
import { formatHeaderDate } from '../utils/format';

interface HeaderProps {
  activePage: PageKey;
  profile: Profile | null;
  settings: ShopSettingsMap;
  lowStockCount: number;
  pendingPaymentsCount: number;
  refreshing: boolean;
  onRefresh: () => void;
  onSignOut: () => void;
  onToggleMobileMenu: () => void;
  onNavigate: (page: PageKey) => void;
}

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  billing: 'Billing Counter',
  products: 'Products',
  stock: 'Stock & Purchases',
  sales: 'Sales History',
  payments: 'Payments',
  reports: 'Reports & Expenses',
  settings: 'Settings',
};

export function Header({
  activePage,
  profile,
  settings,
  lowStockCount,
  pendingPaymentsCount,
  refreshing,
  onRefresh,
  onSignOut,
  onToggleMobileMenu,
  onNavigate,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const alertTotal = lowStockCount + pendingPaymentsCount;

  return (
    <header className="no-print">
      {/* Top Navy Brand Header matching screenshot */}
      <div className="flex h-16 items-center justify-between bg-[#0B2B4C] px-4 text-white shadow-sm lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          <div className="flex items-center gap-3">
            {settings.SHOP_LOGO_URL ? (
              <img
                src={settings.SHOP_LOGO_URL}
                alt={settings.SHOP_NAME}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-lg bg-white object-contain p-0.5"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
                <ShoppingCart className="h-6 w-6 text-white" />
              </div>
            )}
            <div>
              <span className="font-display block text-lg font-extrabold leading-tight tracking-wide text-white">
                {settings.SHOP_NAME || 'KHAN STORE'}
              </span>
              <span className="block text-[11px] font-medium text-slate-300">
                Smart Shop Management System
              </span>
            </div>
          </div>
        </div>

        {/* Right User Profile & Notifications */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setMenuOpen(false);
              }}
              className="relative rounded-lg p-2 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Shop alerts"
            >
              <Bell className="h-5 w-5" />
              {alertTotal > 0 && (
                <span className="font-mono-num absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {alertTotal}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-[#DFE6EE] bg-white p-3 text-[#142B45] shadow-xl">
                <p className="border-b border-[#DFE6EE] pb-2 text-xs font-bold text-[#0B2B4C]">
                  Store Alerts
                </p>
                <div className="mt-2 space-y-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('stock');
                    }}
                    className="flex w-full items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-left hover:bg-amber-100"
                  >
                    <span className="flex items-center gap-2 font-medium text-amber-900">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Low Stock Products
                    </span>
                    <span className="font-mono-num font-bold text-amber-800">{lowStockCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('payments');
                    }}
                    className="flex w-full items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-left hover:bg-blue-100"
                  >
                    <span className="font-medium text-[#0B2B4C]">Pending Paytm POS</span>
                    <span className="font-mono-num font-bold text-[#0755B8]">{pendingPaymentsCount}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap"
            >
              <Store className="h-5 w-5 text-slate-200" />
              <span className="hidden sm:inline">
                Welcome, {profile?.full_name || 'Staff'}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-300" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-[#DFE6EE] bg-white py-1.5 text-sm text-[#142B45] shadow-xl">
                <div className="border-b border-[#DFE6EE] px-4 py-2">
                  <p className="font-semibold text-[#0B2B4C]">{profile?.full_name || 'Staff'}</p>
                  <p className="text-xs text-[#64748B]">Role: {profile?.role || 'CASHIER'}</p>
                </div>
                {profile?.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('settings');
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-[#142B45] hover:bg-[#F4F7FA]"
                  >
                    <KeyRound className="h-4 w-4 text-[#0755B8]" />
                    <span>Change Password</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Page Title, Breadcrumb, Date & Refresh Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE6EE] bg-white/80 px-4 py-2.5 lg:px-6">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#0B2B4C]">{settings.SHOP_NAME || 'KHAN STORE'}</span>
          <span>/</span>
          <span className="font-semibold text-[#0755B8]">{PAGE_TITLES[activePage]}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-xs font-medium text-[#142B45] shadow-2xs">
            <Calendar className="h-3.5 w-3.5 text-[#0B2B4C]" />
            <span>{formatHeaderDate(new Date(), settings.TIME_ZONE)}</span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#142B45] hover:bg-[#F4F7FA] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#0755B8] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
