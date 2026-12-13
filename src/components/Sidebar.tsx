import React from 'react';
import {
  BarChart3,
  Boxes,
  CreditCard,
  History,
  Home,
  Package,
  ReceiptText,
  Settings,
  Store,
  X,
} from 'lucide-react';
import { PageKey } from '../types';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  shopName: string;
  isAdmin: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ key: PageKey; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }> = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'billing', label: 'Billing Counter', icon: ReceiptText },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'stock', label: 'Stock', icon: Boxes },
  { key: 'sales', label: 'Sales History', icon: History },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
];

export function Sidebar({
  activePage,
  onNavigate,
  shopName,
  isAdmin,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#0B2B4C] to-[#082440] text-white">
      <div className="min-h-0 flex-1 overflow-y-auto pt-4">
        <div className="mb-2 flex items-center justify-between px-4 lg:hidden">
          <span className="font-display text-sm font-bold tracking-wide text-white">{shopName}</span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5 px-3" aria-label="Main navigation">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onNavigate(item.key);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0755B8] text-white shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Trusted Shop Card frozen at bottom of sidebar */}
      <div className="shrink-0 p-4">
        <div className="rounded-xl border border-white/15 bg-[#082440]/80 px-3 py-4 text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10">
            <Store className="h-6 w-6 text-white" />
          </div>
          <p className="font-display text-sm font-bold tracking-wide text-white">{shopName}</p>
          <p className="mt-0.5 text-[11px] text-slate-300">Your Trusted Shop</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden w-[230px] shrink-0 lg:block lg:h-full">{navContent}</aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full w-64 shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
