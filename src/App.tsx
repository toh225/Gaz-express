import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Flame,
  Home,
  Package,
  Radio,
  Shield,
  Truck,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DEFAULT_USER_PROFILE,
  INITIAL_ADDRESSES,
  INITIAL_PAYMENT_METHODS,
} from './data/seed';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWA';
import { useRealtimeGaz } from './hooks/useRealtimeGaz';
import type {
  BottleCapacity,
  FavoriteAddress,
  OperationType,
  UserProfile,
} from './types/gaz';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { ClientHomeView } from './components/ClientHomeView';
import { OrderFlowView } from './components/OrderFlowView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { OrdersHistoryView } from './components/OrdersHistoryView';
import { OperationsConsoleView } from './components/OperationsConsoleView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DriverRegistrationView } from './components/DriverRegistrationView';
import {
  AccountAndSupportView,
  NotificationsView,
} from './components/AccountAndSupportView';

type Screen =
  | 'landing'
  | 'auth'
  | 'home'
  | 'order'
  | 'tracking'
  | 'orders'
  | 'notifications'
  | 'account'
  | 'operations'
  | 'admin'
  | 'driver-register';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

const STORAGE_PROFILE_KEY = 'gaz_express_profile_v1';
const STORAGE_ADDR_KEY = 'gaz_express_addresses_v1';

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isIOS, install } = usePWAInstall();

  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const {
    stations,
    orders,
    notifications,
    users,
    auditLogs,
    conventions,
    zones,
    incidents,
    missions,
    settings,
    wsConnected,
    createOrder,
    retryPayment,
    cancelOrder,
    refuseOrder,
    advanceOrder,
    verifyWithdrawalCode,
    adjustStationStock,
    updateStationOffer,
    updateStationProfile,
    updateStationTeam,
    updateStationGovernance,
    updateUserStatus,
    updateConvention,
    updateZone,
    updateSettings,
    reconcileOrderPayment,
    createIncident,
    updateIncident,
    registerDriver,
    setDriverAvailability,
    respondMission,
    advanceMissionStep,
    markAllNotificationsRead,
  } = useRealtimeGaz(showToast);

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (saved) return JSON.parse(saved) as UserProfile;
    } catch {
      // ignore storage errors
    }
    return DEFAULT_USER_PROFILE;
  });

  const [addresses, setAddresses] = useState<FavoriteAddress[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ADDR_KEY);
      if (saved) return JSON.parse(saved) as FavoriteAddress[];
    } catch {
      // ignore
    }
    return INITIAL_ADDRESSES;
  });

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    addresses[0]?.id ?? INITIAL_ADDRESSES[0].id,
  );

  const [screen, setScreen] = useState<Screen>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'home';
    }
    return profile.authenticated ? 'home' : 'landing';
  });

  const [orderInitOperation, setOrderInitOperation] = useState<OperationType>('EXCHANGE');
  const [orderInitCapacity, setOrderInitCapacity] = useState<BottleCapacity>('6kg');
  const [orderInitOpenLocation, setOrderInitOpenLocation] = useState<boolean>(false);
  const [orderFlowNonce, setOrderFlowNonce] = useState<number>(0);
  const [trackingOrderId, setTrackingOrderId] = useState<string>(
    orders[0]?.id ?? 'ord-live-004',
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ADDR_KEY, JSON.stringify(addresses));
    } catch {
      // ignore
    }
  }, [addresses]);

  const currentAddress =
    addresses.find((a) => a.id === selectedAddressId) ?? addresses[0] ?? INITIAL_ADDRESSES[0];

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigate = (nextScreen: Screen) => {
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openOrderFlow = (
    operation: OperationType = 'EXCHANGE',
    openLocation: boolean = false,
    capacity: BottleCapacity = '6kg',
  ) => {
    setOrderInitOperation(operation);
    setOrderInitCapacity(capacity);
    setOrderInitOpenLocation(openLocation);
    setOrderFlowNonce((n) => n + 1);
    navigate('order');
  };

  const openTracking = (orderId: string) => {
    setTrackingOrderId(orderId);
    navigate('tracking');
  };

  const trackedOrder = orders.find((o) => o.id === trackingOrderId) ?? orders[0];
  const trackedStation = stations.find((s) => s.id === trackedOrder?.stationId);

  const handleAddAddress = (addr: FavoriteAddress) => {
    setAddresses((prev) => {
      if (prev.some((a) => a.id === addr.id)) return prev;
      return [addr, ...prev];
    });
    setSelectedAddressId(addr.id);
  };

  const handleUpdateAddress = (addr: FavoriteAddress) => {
    setAddresses((prev) => prev.map((a) => (a.id === addr.id ? addr : a)));
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    if (selectedAddressId === id && addresses.length > 1) {
      const next = addresses.find((a) => a.id !== id);
      if (next) setSelectedAddressId(next.id);
    }
  };

  const isClientScreen =
    screen === 'home' ||
    screen === 'order' ||
    screen === 'orders' ||
    screen === 'tracking' ||
    screen === 'notifications' ||
    screen === 'account';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#14213D] overflow-x-hidden">
      {/* Sticky 3-Zone Top Bar — 4 espaces indépendants */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#14213D] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigate(profile.authenticated ? 'home' : 'landing')}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            GAZ EXPRESS
          </button>

          {/* Zone 2: 4 clean single-line workspace links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80"
          >
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isClientScreen ? 'text-white underline font-semibold' : ''
              }`}
            >
              Espace Client
            </button>
            <button
              type="button"
              onClick={() => navigate('operations')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'operations' ? 'text-white underline font-semibold' : ''
              }`}
            >
              Espace Station
            </button>
            <button
              type="button"
              onClick={() => navigate('driver-register')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'driver-register' ? 'text-white underline font-semibold' : ''
              }`}
            >
              Espace Livreur
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'admin' ? 'text-white underline font-semibold' : ''
              }`}
            >
              Super Admin
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {screen === 'landing' && !profile.authenticated ? (
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Se connecter
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openOrderFlow('EXCHANGE', false)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Commander</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Dedicated Client Space Workspace Bar (§4 — regroupe clairement Accueil, Commander, Suivi, Notifications, Compte) */}
      {isClientScreen && (
        <div className="bg-white border-b border-[#14213D]/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[#14213D] shrink-0">
              <UserCheck className="w-4 h-4 text-[#C85310]" aria-hidden="true" />
              <span>Espace Client</span>
              <span className="text-[#4A4A4A]/40" aria-hidden="true">
                /
              </span>
              <span className="text-[#4A4A4A] font-normal">
                {profile.authenticated ? profile.name : 'Visiteur Cotonou'}
              </span>
            </div>

            <nav
              aria-label="Navigation Espace Client"
              className="flex items-center gap-1.5 sm:gap-2"
            >
              {(
                [
                  { id: 'home', label: 'Accueil & Services', icon: Home },
                  { id: 'order', label: 'Commander un gaz', icon: Flame },
                  { id: 'orders', label: 'Mes commandes', icon: Package },
                  {
                    id: 'notifications',
                    label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
                    icon: Bell,
                  },
                  { id: 'account', label: 'Mon compte & Aide', icon: UserCheck },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active =
                  screen === tab.id || (tab.id === 'orders' && screen === 'tracking');
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      tab.id === 'order' ? openOrderFlow('EXCHANGE', false) : navigate(tab.id)
                    }
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#14213D] text-white'
                        : 'text-[#4A4A4A] hover:bg-[#F7F7F5] hover:text-[#14213D]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-[#FA9B5C]' : 'text-[#4A4A4A]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#F2A900] text-[#14213D] px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Vous êtes hors ligne. Paiements, réservations, mises à jour de stock et dispatch sont
            désactivés sans connexion serveur.
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-8">
        {screen === 'landing' && (
          <LandingView
            stations={stations}
            zones={zones}
            onStartOrder={(op) => openOrderFlow(op ?? 'EXCHANGE', false)}
            onLogin={() => navigate('auth')}
            onOpenStationConsole={() => navigate('operations')}
            onOpenDriverSpace={() => navigate('driver-register')}
            onOpenAdminDashboard={() => navigate('admin')}
            onOpenHelp={() => navigate('account')}
          />
        )}

        {screen === 'auth' && (
          <AuthView
            initialProfile={profile}
            existingPhones={users.filter((u) => u.role === 'CLIENT').map((u) => u.phone)}
            onComplete={(updated) => {
              setProfile(updated);
              showToast(`Bienvenue, ${updated.name}`, 'success');
              navigate('home');
            }}
            onBack={() => navigate('landing')}
            onOpenDriverSpace={() => navigate('driver-register')}
          />
        )}

        {screen === 'home' && (
          <ClientHomeView
            profile={profile}
            currentAddress={currentAddress}
            settings={settings}
            onChangeAddress={() => openOrderFlow('EXCHANGE', true)}
            onSelectOperation={(op, cap) => openOrderFlow(op, false, cap ?? '6kg')}
            onOpenHelp={() => navigate('account')}
          />
        )}

        {screen === 'order' && (
          <OrderFlowView
            key={orderFlowNonce}
            stations={stations}
            zones={zones}
            settings={settings}
            isOnline={isOnline}
            profile={profile}
            addresses={addresses}
            selectedAddress={currentAddress}
            initialOperation={orderInitOperation}
            initialCapacity={orderInitCapacity}
            initialStep="BROWSE"
            initialOpenLocation={orderInitOpenLocation}
            onSelectAddress={(addr) => setSelectedAddressId(addr.id)}
            onAddAddress={handleAddAddress}
            onCreateOrder={createOrder}
            onTrackOrder={openTracking}
            onBackHome={() => navigate('home')}
            onNotify={showToast}
          />
        )}

        {screen === 'tracking' && trackedOrder && (
          <OrderTrackingView
            order={trackedOrder}
            station={trackedStation}
            wsConnected={wsConnected}
            onBack={() => navigate('orders')}
            onAdvanceOrder={advanceOrder}
            onRetryPayment={retryPayment}
            onCancelOrder={cancelOrder}
            onCreateIncident={createIncident}
            onOpenStationConsole={() => navigate('operations')}
            onNotify={showToast}
          />
        )}

        {screen === 'orders' && (
          <OrdersHistoryView
            orders={orders}
            onTrackOrder={openTracking}
            onRetryPayment={retryPayment}
            onCancelOrder={cancelOrder}
            onReorder={(ord) => openOrderFlow(ord.operation, false, ord.capacity)}
            onStartNewOrder={() => openOrderFlow('EXCHANGE', false)}
            onNotify={showToast}
          />
        )}

        {screen === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            onMarkAllRead={markAllNotificationsRead}
            onOpenOrder={openTracking}
          />
        )}

        {screen === 'operations' && (
          <OperationsConsoleView
            stations={stations}
            orders={orders}
            notifications={notifications}
            settings={settings}
            wsConnected={wsConnected}
            isOnline={isOnline}
            onAdvanceOrder={advanceOrder}
            onRefuseOrder={refuseOrder}
            onVerifyWithdrawalCode={verifyWithdrawalCode}
            onAdjustStock={adjustStationStock}
            onUpdateStationOffer={updateStationOffer}
            onUpdateStationProfile={updateStationProfile}
            onUpdateStationTeam={updateStationTeam}
            onCreateIncident={createIncident}
            onTrackOrderClient={openTracking}
            onNotify={showToast}
          />
        )}

        {screen === 'admin' && (
          <AdminDashboardView
            stations={stations}
            orders={orders}
            users={users}
            auditLogs={auditLogs}
            conventions={conventions}
            zones={zones}
            incidents={incidents}
            missions={missions}
            settings={settings}
            wsConnected={wsConnected}
            onTrackOrder={openTracking}
            onUpdateStationGovernance={updateStationGovernance}
            onUpdateUserStatus={updateUserStatus}
            onCancelOrder={cancelOrder}
            onReconcileOrderPayment={reconcileOrderPayment}
            onUpdateConvention={updateConvention}
            onUpdateZone={updateZone}
            onUpdateSettings={updateSettings}
            onUpdateIncident={updateIncident}
            onAdvanceMissionStep={advanceMissionStep}
            onNotify={showToast}
          />
        )}

        {screen === 'driver-register' && (
          <DriverRegistrationView
            users={users}
            missions={missions}
            incidents={incidents}
            notifications={notifications}
            settings={settings}
            initialPhone={profile.authenticated ? profile.phone : undefined}
            onRegisterDriver={registerDriver}
            onSetDriverAvailability={setDriverAvailability}
            onRespondMission={respondMission}
            onAdvanceMissionStep={advanceMissionStep}
            onCreateIncident={createIncident}
            onBack={() => navigate(profile.authenticated ? 'home' : 'landing')}
            onOpenAdminDashboard={() => navigate('admin')}
            onNotify={showToast}
          />
        )}

        {screen === 'account' && (
          <AccountAndSupportView
            profile={profile}
            addresses={addresses}
            paymentMethods={INITIAL_PAYMENT_METHODS}
            isInstallable={isInstallable}
            isIOS={isIOS}
            onInstallPWA={install}
            onUpdateProfile={setProfile}
            onAddAddress={handleAddAddress}
            onUpdateAddress={handleUpdateAddress}
            onDeleteAddress={handleDeleteAddress}
            onOpenDriverSpace={() => navigate('driver-register')}
            onLogout={() => {
              setProfile({ ...profile, authenticated: false });
              navigate('landing');
              showToast('Vous êtes déconnecté.', 'info');
            }}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block bg-[#14213D] text-white/75 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs">
          <p>
            © 2026 GAZ EXPRESS Bénin — Plateforme d’intermédiation GPL (retrait prioritaire MVP)
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="hover:text-white cursor-pointer"
            >
              Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => navigate('account')}
              className="hover:text-white cursor-pointer"
            >
              Aide &amp; Mentions
            </button>
            <button
              type="button"
              onClick={() => navigate('driver-register')}
              className="hover:text-white cursor-pointer"
            >
              Espace Livreur (P2)
            </button>
            <button
              type="button"
              onClick={() => navigate('operations')}
              className="hover:text-white cursor-pointer"
            >
              Espace Station
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="hover:text-white cursor-pointer"
            >
              Super Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (64px) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#14213D]/10 grid grid-cols-6 items-center"
      >
        {(
          [
            { id: 'home', label: 'Accueil', icon: Home },
            { id: 'order', label: 'Gaz', icon: Flame },
            { id: 'orders', label: 'Suivi', icon: Package },
            { id: 'operations', label: 'Station', icon: Radio },
            { id: 'driver-register', label: 'Livreur', icon: Truck },
            { id: 'admin', label: 'Admin', icon: Shield },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active =
            screen === item.id || (item.id === 'orders' && screen === 'tracking');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                item.id === 'order' ? openOrderFlow('EXCHANGE', false) : navigate(item.id)
              }
              className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[#C85310] font-semibold' : 'text-[#4A4A4A]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Accessible Toast Notification */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50 rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-medium text-white ${
            toast.tone === 'success'
              ? 'bg-[#168B55]'
              : toast.tone === 'error'
              ? 'bg-[#D62828]'
              : 'bg-[#14213D]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{toast.message}</span>
          </div>
          <button
            type="button"
            aria-label="Fermer la notification"
            onClick={() => setToast(null)}
            className="w-7 h-7 rounded-md hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
