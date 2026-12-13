import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { PageKey } from './types';
import { supabase } from './lib/supabase';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Notification } from './components/Notification';
import { LoadingState } from './components/LoadingState';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Billing } from './pages/Billing';
import { Products } from './pages/Products';
import { Stock } from './pages/Stock';
import { Sales } from './pages/Sales';
import { Payments } from './pages/Payments';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

function AppShell() {
  const {
    user,
    profile,
    settings,
    loading,
    isAdmin,
    notifications,
    dismissNotification,
    signOut,
    refreshSettings,
  } = useAuth();

  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [openAddProductSignal, setOpenAddProductSignal] = useState(0);

  const [lowStockCount, setLowStockCount] = useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);

  const loadAlertCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [{ data: activeProds }, { count: pendingCount }] = await Promise.all([
        supabase
          .from('products')
          .select('stock_qty, min_stock')
          .eq('status', 'ACTIVE'),
        supabase
          .from('payments')
          .select('id', { count: 'exact', head: true })
          .eq('payment_status', 'PENDING'),
      ]);

      const low = (activeProds || []).filter(
        (p) => Number(p.stock_qty) <= Number(p.min_stock)
      ).length;
      setLowStockCount(low);
      setPendingPaymentsCount(pendingCount ?? 0);
    } catch {
      // ignore transient header alert count failures
    }
  }, [user]);

  useEffect(() => {
    loadAlertCounts();
  }, [loadAlertCounts, refreshToken]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    await Promise.all([refreshSettings(), loadAlertCounts()]);
    setRefreshToken((t) => t + 1);
    setRefreshing(false);
  };

  const handleNavigate = (page: PageKey) => {
    if (page === 'settings' && !isAdmin) return;
    setActivePage(page);
  };

  const handleOpenNewProduct = () => {
    setActivePage('products');
    setOpenAddProductSignal((s) => s + 1);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FA] p-6">
        <div className="w-full max-w-sm">
          <LoadingState label="Initializing KHAN STORE..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Login />
        <Notification items={notifications} onDismiss={dismissNotification} />
      </>
    );
  }

  if (profile && !profile.active) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FA] p-4">
        <div className="max-w-md rounded-xl border border-[#DFE6EE] bg-white p-6 text-center shadow-lg">
          <h1 className="font-display text-lg font-bold text-[#0B2B4C]">Account Disabled</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Your staff account is currently deactivated. Contact your KHAN STORE administrator.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-4 rounded-lg bg-[#0B2B4C] px-5 py-2 text-sm font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FA] lg:h-screen lg:overflow-hidden">
      <Header
        activePage={activePage}
        profile={profile}
        settings={settings}
        lowStockCount={lowStockCount}
        pendingPaymentsCount={pendingPaymentsCount}
        refreshing={refreshing}
        onRefresh={handleRefreshAll}
        onSignOut={signOut}
        onToggleMobileMenu={() => setMobileMenuOpen(true)}
        onNavigate={handleNavigate}
      />

      <div className="flex flex-1 lg:min-h-0">
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigate}
          shopName={settings.SHOP_NAME || 'KHAN STORE'}
          isAdmin={isAdmin}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="min-w-0 flex-1 p-4 lg:overflow-y-auto lg:p-6">
          {activePage === 'dashboard' && (
            <Dashboard
              refreshToken={refreshToken}
              onNavigate={handleNavigate}
              onOpenNewProduct={handleOpenNewProduct}
            />
          )}
          {activePage === 'billing' && (
            <Billing refreshToken={refreshToken} onBillCompleted={loadAlertCounts} />
          )}
          {activePage === 'products' && (
            <Products
              refreshToken={refreshToken}
              openAddSignal={openAddProductSignal}
              onChanged={loadAlertCounts}
            />
          )}
          {activePage === 'stock' && (
            <Stock refreshToken={refreshToken} onChanged={loadAlertCounts} />
          )}
          {activePage === 'sales' && (
            <Sales refreshToken={refreshToken} onChanged={loadAlertCounts} />
          )}
          {activePage === 'payments' && (
            <Payments
              refreshToken={refreshToken}
              onChanged={loadAlertCounts}
              onGoToSalesForRefund={() => handleNavigate('sales')}
            />
          )}
          {activePage === 'reports' && (
            <Reports refreshToken={refreshToken} onChanged={loadAlertCounts} />
          )}
          {activePage === 'settings' && <Settings />}
        </main>
      </div>

      <Notification items={notifications} onDismiss={dismissNotification} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
