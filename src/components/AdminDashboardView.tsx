import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Download,
  FileSpreadsheet,
  MapPin,
  Menu,
  Percent,
  Radio,
  Search,
  Shield,
  ShieldAlert,
  Store,
  Tag,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AccountStatus,
  AuditLogEntry,
  BottleCapacity,
  DeliveryMission,
  Incident,
  Order,
  OrderStatus,
  PlatformSettings,
  PlatformUser,
  Station,
  StationConvention,
  StationValidationStatus,
  UserRole,
  ZoneConfig,
} from '../types/gaz';
import {
  buildAuditCsv,
  buildStationRevenueSummaries,
  computeAdminKpis,
  filterAdminOrders,
} from '../domain/adminLogic';
import {
  formatFCFA,
  getOperationCopy,
  getOrderStatusLabel,
  getPaymentRecordStatusLabel,
} from '../domain/orderLogic';
import { getDeliveryStatusLabel, getVehicleTypeLabel } from '../domain/driverLogic';
import { OrderStatusText } from './StatusLabel';

type AdminTab =
  | 'OVERVIEW'
  | 'CLIENTS'
  | 'STATIONS'
  | 'DRIVERS'
  | 'CATALOG'
  | 'ORDERS'
  | 'DISPATCH'
  | 'PAYMENTS'
  | 'COMMISSIONS'
  | 'ZONES'
  | 'INCIDENTS'
  | 'AUDIT'
  | 'REPORTS';

interface AdminDashboardViewProps {
  stations: Station[];
  orders: Order[];
  users: PlatformUser[];
  auditLogs: AuditLogEntry[];
  conventions: StationConvention[];
  zones: ZoneConfig[];
  incidents: Incident[];
  missions: DeliveryMission[];
  settings: PlatformSettings;
  wsConnected: boolean;
  onTrackOrder: (orderId: string) => void;
  onUpdateStationGovernance: (
    stationId: string,
    patch: {
      verified?: boolean;
      deliveryEnabled?: boolean;
      validationStatus?: StationValidationStatus;
      validationComment?: string;
    },
  ) => Promise<boolean>;
  onUpdateUserStatus: (userId: string, status: AccountStatus, reason?: string) => Promise<boolean>;
  onCancelOrder: (
    orderId: string,
    reason?: string,
    actorRole?: 'CLIENT' | 'ADMIN',
  ) => Promise<{ order?: Order; error?: string }>;
  onReconcileOrderPayment: (orderId: string) => Promise<boolean>;
  onUpdateConvention: (id: string, patch: Partial<StationConvention>) => Promise<boolean>;
  onUpdateZone: (id: string, patch: Partial<ZoneConfig>) => Promise<boolean>;
  onUpdateSettings: (patch: Partial<PlatformSettings>) => Promise<boolean>;
  onUpdateIncident: (id: string, patch: Partial<Incident>) => Promise<{ error?: string }>;
  onAdvanceMissionStep: (
    missionId: string,
    nextStatus: DeliveryMission['status'],
  ) => Promise<{ error?: string }>;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

const CAPACITIES: BottleCapacity[] = ['6kg', '12kg', '13kg', '50kg'];

const ROLE_LABELS: Record<UserRole, string> = {
  CLIENT: 'Client',
  STATION: 'Station partenaire',
  DRIVER: 'Livreur GPL',
  ADMIN: 'Super Admin',
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  stations,
  orders,
  users,
  auditLogs,
  conventions,
  zones,
  incidents,
  missions,
  settings,
  wsConnected,
  onTrackOrder,
  onUpdateStationGovernance,
  onUpdateUserStatus,
  onCancelOrder,
  onReconcileOrderPayment,
  onUpdateConvention,
  onUpdateZone,
  onUpdateSettings,
  onUpdateIncident,
  onAdvanceMissionStep,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('OVERVIEW');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [orderStationFilter, setOrderStationFilter] = useState<string>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reason prompt modal state for sensitive admin actions (§11)
  const [reasonModal, setReasonModal] = useState<{
    title: string;
    hint: string;
    onConfirm: (reason: string) => Promise<void>;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Convention rate edits
  const [convEdits, setConvEdits] = useState<Record<string, string>>({});

  const kpis = useMemo(
    () => computeAdminKpis(orders, stations, incidents),
    [orders, stations, incidents],
  );
  const stationSummaries = useMemo(
    () => buildStationRevenueSummaries(orders, stations),
    [orders, stations],
  );
  const filteredOrders = useMemo(
    () =>
      filterAdminOrders(orders, {
        search: orderSearch,
        status: orderStatusFilter,
        stationId: orderStationFilter,
      }),
    [orders, orderSearch, orderStatusFilter, orderStationFilter],
  );

  const clientUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (u.role !== 'CLIENT') return false;
      if (q && !`${u.name} ${u.phone} ${u.zone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, userSearch]);

  const driverUsers = useMemo(
    () => users.filter((u) => u.role === 'DRIVER'),
    [users],
  );

  const adminUsers = useMemo(
    () => users.filter((u) => u.role === 'ADMIN' || u.role === 'STATION'),
    [users],
  );

  const handleExportCsv = () => {
    const csv = buildAuditCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gaz-express-rapport-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Rapport CSV exporté (${filteredOrders.length} commandes).`, 'success');
  };

  const openReasonPrompt = (
    title: string,
    hint: string,
    onConfirm: (reason: string) => Promise<void>,
  ) => {
    setReasonText('');
    setReasonModal({ title, hint, onConfirm });
  };

  const handleToggleStation = async (
    stationId: string,
    patch: {
      verified?: boolean;
      deliveryEnabled?: boolean;
      validationStatus?: StationValidationStatus;
      validationComment?: string;
    },
  ) => {
    setBusyId(stationId);
    const ok = await onUpdateStationGovernance(stationId, patch);
    setBusyId(null);
    if (ok) onNotify('Gouvernance station mise à jour et journalisée.', 'success');
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'OVERVIEW', label: 'Dashboard', icon: BarChart3 },
    { id: 'CLIENTS', label: 'Clients', icon: Users },
    { id: 'STATIONS', label: 'Stations', icon: Store },
    { id: 'DRIVERS', label: 'Livreurs / Véhicules', icon: Truck },
    { id: 'CATALOG', label: 'Catalogue / Capacités', icon: Tag },
    { id: 'ORDERS', label: 'Commandes', icon: ClipboardList },
    { id: 'DISPATCH', label: 'Livraisons / Dispatch', icon: Radio },
    { id: 'PAYMENTS', label: 'Paiements', icon: CreditCard },
    { id: 'COMMISSIONS', label: 'Commissions', icon: Percent },
    { id: 'ZONES', label: 'Zones & Tarifs', icon: MapPin },
    { id: 'INCIDENTS', label: `Incidents (${kpis.openIncidentsCount})`, icon: AlertTriangle },
    { id: 'AUDIT', label: 'Utilisateurs & Audit', icon: Shield },
    { id: 'REPORTS', label: 'Rapports', icon: FileSpreadsheet },
  ];

  const activeItem = navItems.find((n) => n.id === activeTab) ?? navItems[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Clickable Sidebar Menu (§4 & §13 — visible dès tablette 768px+) */}
        <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col bg-[#14213D] text-white rounded-xl p-4 space-y-4">
          <div className="px-2 pt-1 space-y-1">
            <p className="text-xs font-medium text-[#FA9B5C] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{wsConnected ? 'Supervision temps réel' : 'Reconnexion…'}</span>
            </p>
            <h1 className="text-lg font-bold tracking-tight">Super Admin</h1>
            <p className="text-xs text-white/70">Cotonou · Gouvernance GPL</p>
          </div>

          <nav aria-label="Navigation administration" className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F26B1D] text-white font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-white/15 px-2 space-y-1.5 text-xs text-white/75">
            <div className="flex justify-between">
              <span>Stations actives</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {stations.filter((s) => s.verified).length}/{stations.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Module livraison</span>
              <span className="font-mono font-semibold text-[#FA9B5C]">
                {settings.globalDeliveryModuleEnabled ? 'ON (simu)' : 'OFF (prod)'}
              </span>
            </div>
          </div>
        </aside>

        {/* Mobile Collapsible Clickable Sidebar Drawer */}
        <div className="md:hidden w-full space-y-2">
          <button
            type="button"
            aria-expanded={mobileNavOpen}
            aria-controls="admin-mobile-sidebar"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#14213D] text-white flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-semibold">
              {mobileNavOpen ? (
                <X className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              )}
              <span>Menu Super Admin · {activeItem.label}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${mobileNavOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {mobileNavOpen && (
            <nav
              id="admin-mobile-sidebar"
              aria-label="Menu latéral mobile Super Admin"
              className="bg-[#14213D] text-white rounded-xl p-3 space-y-1 shadow-md"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-[#F26B1D] text-white font-semibold'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Main Workspace Viewport */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          <div className="bg-white rounded-xl border border-[#14213D]/12 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#4A4A4A]">
                Super Admin / {navItems.find((n) => n.id === activeTab)?.label}
              </p>
              <h2 className="text-xl font-bold text-[#14213D]">
                Supervision &amp; configuration GAZ EXPRESS
              </h2>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Exporter CSV ({filteredOrders.length})</span>
            </button>
          </div>

          {/* 1. OVERVIEW (§9.1) */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[#4A4A4A]">Encaissement clients payé</p>
                  <p className="font-display text-2xl font-bold text-[#14213D] tabular-nums">
                    {formatFCFA(kpis.totalRevenueFCFA)}
                  </p>
                  <p className="text-xs text-[#168B55] font-medium tabular-nums">
                    Net dû stations : {formatFCFA(kpis.totalStationDueFCFA)}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[#4A4A4A]">
                    Commissions station (3 % hyp.)
                  </p>
                  <p className="font-display text-2xl font-bold text-[#C85310] tabular-nums">
                    {formatFCFA(kpis.totalCommissionsFCFA)}
                  </p>
                  <p className="text-xs text-[#4A4A4A] tabular-nums">
                    Succès PSP : {kpis.paymentSuccessRatePct}% · Jamais facturé au client
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[#4A4A4A]">Commandes &amp; Incidents</p>
                  <p className="font-display text-2xl font-bold text-[#14213D] tabular-nums">
                    {kpis.activeOrdersCount} actives
                  </p>
                  <p className="text-xs text-[#B57900] font-medium tabular-nums">
                    {kpis.failedOrPendingCount} échec/attente · {kpis.openIncidentsCount} incident(s)
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[#4A4A4A]">Stocks réseau (Phys / Rés / Dispo)</p>
                  <p className="font-display text-2xl font-bold text-[#14213D] tabular-nums">
                    {kpis.totalAvailableStock} dispo
                  </p>
                  <p className="text-xs text-[#4A4A4A] tabular-nums">
                    Phys. {kpis.totalPhysicalStock} · Rés. {kpis.totalReservedStock} ·{' '}
                    <span className="text-[#D62828]">{kpis.staleStationsCount} MAJ ancienne</span>
                  </p>
                </div>
              </div>

              {/* Conditional Delivery Master Toggle */}
              <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#14213D]">
                    Module conditionnel Livraison GPL (P2)
                  </h3>
                  <p className="text-xs text-[#4A4A4A] mt-0.5">
                    Maintenu désactivé en production jusqu’à validation réglementaire et
                    assurantielle. Activez uniquement pour tester le prototype P2.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      globalDeliveryModuleEnabled: !settings.globalDeliveryModuleEnabled,
                    })
                  }
                  className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    settings.globalDeliveryModuleEnabled
                      ? 'bg-[#168B55] text-white'
                      : 'bg-[#F7F7F5] border border-[#CCCCCC] text-[#14213D]'
                  }`}
                >
                  {settings.globalDeliveryModuleEnabled
                    ? 'Module Livraison P2 : ACTIVÉ (test)'
                    : 'Module Livraison P2 : DÉSACTIVÉ (défaut)'}
                </button>
              </div>

              {/* Station Performance Table */}
              <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
                <div className="px-5 py-4 border-b border-[#14213D]/10 flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#14213D]">
                    Stations &amp; reversements
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('STATIONS')}
                    className="text-xs font-semibold text-[#C85310] hover:underline cursor-pointer"
                  >
                    Valider / Gérer
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                        <th className="py-3 px-4">Station</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Dispo / Rés.</th>
                        <th className="py-3 px-4 text-right">Net station</th>
                        <th className="py-3 px-4 text-right">Comm. station</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14213D]/10">
                      {stationSummaries.map((s) => (
                        <tr key={s.stationId}>
                          <td className="py-3 px-4 font-semibold text-[#14213D]">
                            {s.stationName}{' '}
                            <span className="font-normal text-xs text-[#4A4A4A]">· {s.quartier}</span>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {s.verified ? (
                              <span className="text-[#168B55] font-semibold">Validée ✓</span>
                            ) : (
                              <span className="text-[#D62828] font-semibold">Suspendue</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                            {s.totalStock} / {s.reservedStock}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                            {formatFCFA(s.stationNetFCFA)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#C85310]">
                            {formatFCFA(s.commissionsFCFA)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. CLIENTS (§9.2) */}
          {activeTab === 'CLIENTS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10">
                <div className="relative max-w-sm">
                  <Search className="w-4 h-4 text-[#4A4A4A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Nom, +229, zone…"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CCCCCC] text-sm"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Zone</th>
                      <th className="py-3 px-4 text-right">Commandes</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {clientUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#14213D]">{u.name}</p>
                          <p className="font-mono text-xs text-[#4A4A4A]">{u.phone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4A4A4A]">{u.zone}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {u.ordersCount}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          {u.status === 'ACTIVE' ? (
                            <span className="text-[#168B55]">Actif</span>
                          ) : (
                            <span className="text-[#D62828]">{u.status}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              openReasonPrompt(
                                `${u.status === 'ACTIVE' ? 'Suspendre' : 'Réactiver'} ${u.name}`,
                                'Motif obligatoire tracé au journal d’audit.',
                                async (reason) => {
                                  await onUpdateUserStatus(
                                    u.id,
                                    u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                                    reason,
                                  );
                                },
                              )
                            }
                            className="min-h-[36px] px-3 py-1 rounded-md border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                          >
                            {u.status === 'ACTIVE' ? 'Suspendre' : 'Réactiver'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. STATIONS (§9.3) */}
          {activeTab === 'STATIONS' && (
            <div className="space-y-4">
              {stations.map((station) => {
                const isBusy = busyId === station.id;
                return (
                  <article
                    key={station.id}
                    className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#4A4A4A]">
                          {station.quartier} · {station.phone} · Statut :{' '}
                          <strong className="text-[#14213D]">{station.validationStatus}</strong>
                        </p>
                        <h3 className="text-lg font-bold text-[#14213D]">{station.name}</h3>
                        <p className="text-xs text-[#4A4A4A]">{station.address}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleToggleStation(station.id, {
                              verified: !station.verified,
                              validationStatus: !station.verified ? 'VERIFIED' : 'SUSPENDED',
                            })
                          }
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            station.verified
                              ? 'border-[#168B55]/35 bg-[#E8F5ED] text-[#168B55]'
                              : 'border-[#D62828]/35 bg-[#FDECEC] text-[#D62828]'
                          }`}
                        >
                          {station.verified ? 'Validée ✓ (suspendre)' : 'Suspendue (valider)'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleToggleStation(station.id, {
                              validationStatus: 'PENDING_REVIEW',
                              validationComment: 'Complément documentaire demandé',
                            })
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CCCCCC] text-xs font-semibold text-[#14213D] cursor-pointer"
                        >
                          Demander complément
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleToggleStation(station.id, {
                              deliveryEnabled: !station.deliveryEnabled,
                            })
                          }
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            station.deliveryEnabled
                              ? 'border-[#14213D] bg-[#14213D] text-white'
                              : 'border-[#CCCCCC] bg-[#F7F7F5] text-[#4A4A4A]'
                          }`}
                        >
                          {station.deliveryEnabled ? 'Livraison station : ON' : 'Livraison station : OFF'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#14213D]/10">
                      {CAPACITIES.map((cap) => {
                        const offer = station.offers[cap];
                        return (
                          <div key={cap} className="p-3 rounded-lg bg-[#F7F7F5] text-xs space-y-1">
                            <div className="flex justify-between font-semibold text-[#14213D]">
                              <span>{offer.label}</span>
                              <span className="font-mono tabular-nums">{offer.stock} u.</span>
                            </div>
                            <p className="text-[11px] text-[#4A4A4A] tabular-nums">
                              Phys {offer.physicalStock} · Rés {offer.reservedStock}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* 4. DRIVERS / VEHICLES (§9.4) */}
          {activeTab === 'DRIVERS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#14213D]">
                    Contrôle éligibilité livreurs &amp; véhicules (P2)
                  </h3>
                  <p className="text-xs text-[#4A4A4A]">
                    Module livraison :{' '}
                    <strong>{settings.globalDeliveryModuleEnabled ? 'Activé' : 'Désactivé (prod)'}</strong>
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Livreur</th>
                      <th className="py-3 px-4">Véhicule &amp; Plaque</th>
                      <th className="py-3 px-4">Pièces / Expiration</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Décision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {driverUsers.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#14213D]">{d.name}</p>
                          <p className="font-mono text-xs text-[#4A4A4A]">
                            {d.phone} · {d.zone}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {d.driverDetails ? (
                            <>
                              <p className="font-semibold text-[#14213D]">
                                {getVehicleTypeLabel(d.driverDetails.vehicleType)}
                              </p>
                              <p className="font-mono text-[#4A4A4A]">
                                {d.driverDetails.plateNumber} · {d.driverDetails.capacities.join(', ')}
                              </p>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4A4A4A]">
                          Assurance : {d.driverDetails?.hasInsurance ? 'Oui' : 'Non'} · Exp.{' '}
                          {d.driverDetails?.documentsExpiry ?? 'À définir'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              d.status === 'ACTIVE'
                                ? 'text-[#168B55]'
                                : d.status === 'PENDING_ADR'
                                ? 'text-[#B57900]'
                                : 'text-[#D62828]'
                            }
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateUserStatus(d.id, 'ACTIVE', 'Contrôle ADR validé')}
                            className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#E8F5ED] text-[#168B55] text-xs font-semibold cursor-pointer"
                          >
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openReasonPrompt(
                                `Suspendre ${d.name}`,
                                'Motif de suspension ou rejet',
                                async (reason) => {
                                  await onUpdateUserStatus(d.id, 'SUSPENDED', reason);
                                },
                              )
                            }
                            className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#FDECEC] text-[#D62828] text-xs font-semibold cursor-pointer"
                          >
                            Suspendre
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. CATALOG / CAPACITIES */}
          {activeTab === 'CATALOG' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10">
                <h3 className="text-base font-bold text-[#14213D]">
                  Référentiel capacités, opérations &amp; tarifs (exemples à confirmer)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Station</th>
                      <th className="py-3 px-4">Capacité</th>
                      <th className="py-3 px-4">Opérations</th>
                      <th className="py-3 px-4 text-right">EXCHANGE</th>
                      <th className="py-3 px-4 text-right">FULL_BOTTLE_SALE</th>
                      <th className="py-3 px-4">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {stations.flatMap((st) =>
                      CAPACITIES.map((cap) => {
                        const offer = st.offers[cap];
                        return (
                          <tr key={`${st.id}-${cap}`}>
                            <td className="py-2.5 px-4 text-xs font-semibold text-[#14213D]">
                              {st.name}
                            </td>
                            <td className="py-2.5 px-4 text-xs">{offer.label}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[#4A4A4A]">
                              {offer.operations.join(', ')}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                              {formatFCFA(offer.exchangePrice)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                              {formatFCFA(offer.fullBottlePrice)}
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              {offer.active ? (
                                <span className="text-[#168B55] font-semibold">Actif</span>
                              ) : (
                                <span className="text-[#D62828]">Inactif</span>
                              )}
                            </td>
                          </tr>
                        );
                      }),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. ORDERS SUPERVISION (§9.5) */}
          {activeTab === 'ORDERS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#4A4A4A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Référence, #GAZ, client, PSP…"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CCCCCC] text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filtrer par statut"
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as OrderStatus | 'ALL')}
                    className="h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-xs font-semibold"
                  >
                    <option value="ALL">Tous statuts</option>
                    <option value="CONFIRMED">Payée &amp; confirmée</option>
                    <option value="STATION_ACCEPTED">Acceptée station</option>
                    <option value="PREPARING">Préparation</option>
                    <option value="READY_FOR_PICKUP">Prête retrait</option>
                    <option value="COMPLETED">Terminée</option>
                    <option value="REFUSED">Refusée</option>
                    <option value="CANCELLED">Annulée</option>
                    <option value="PAYMENT_FAILED">Paiement échoué</option>
                  </select>
                  <select
                    aria-label="Filtrer par station"
                    value={orderStationFilter}
                    onChange={(e) => setOrderStationFilter(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-xs font-semibold"
                  >
                    <option value="ALL">Toutes stations</option>
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Réf / Code</th>
                      <th className="py-3 px-4">Client / Station</th>
                      <th className="py-3 px-4">Opération</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 px-4 font-mono text-xs">
                          <p className="font-bold text-[#14213D]">{o.withdrawalCode}</p>
                          <p className="text-[#4A4A4A]">{o.reference}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-semibold text-[#14213D]">{o.customerName}</p>
                          <p className="text-[#4A4A4A]">{o.stationName}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {o.quantity}×{o.capacity} · {getOperationCopy(o.operation).shortLabel}
                        </td>
                        <td className="py-3 px-4">
                          <OrderStatusText status={o.status} />
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                          {formatFCFA(o.total)}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onTrackOrder(o.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-md border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                          >
                            Chronologie
                          </button>
                          {o.status !== 'COMPLETED' &&
                            o.status !== 'CANCELLED' &&
                            o.status !== 'REFUSED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  openReasonPrompt(
                                    `Annulation exceptionnelle ${o.reference}`,
                                    'Motif obligatoire pour intervention exceptionnelle Super Admin',
                                    async (reason) => {
                                      await onCancelOrder(o.id, reason, 'ADMIN');
                                    },
                                  )
                                }
                                className="min-h-[34px] px-2.5 py-1 rounded-md border border-[#D62828]/35 text-[#D62828] text-xs font-semibold cursor-pointer"
                              >
                                Annuler
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. DISPATCH / DELIVERIES SUPERVISION (§9.6) */}
          {activeTab === 'DISPATCH' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F7F7F5] border border-[#14213D]/15 text-xs text-[#14213D]">
                <strong>Règle de supervision :</strong> attribution automatique par proposition
                exclusive à un livreur éligible à la fois (~{settings.driverOfferTimeoutSec} s).
                Aucune affectation manuelle quotidienne. Seules l’escalade ou la suspension de
                sécurité sont autorisées.
              </div>
              <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                        <th className="py-3 px-4">Mission</th>
                        <th className="py-3 px-4">Trajet</th>
                        <th className="py-3 px-4">Livreur / Offres</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Sécurité</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14213D]/10">
                      {missions.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 px-4 font-mono text-xs">
                            <p className="font-bold text-[#14213D]">{m.reference}</p>
                            <p className="text-[#4A4A4A]">{m.orderReference}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {m.stationName} → {m.destinationZone}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-semibold text-[#14213D]">
                              {m.assignedDriverName || 'En proposition auto'}
                            </p>
                            <p className="text-[#4A4A4A]">
                              Historique offres : {m.offerHistory.length}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#14213D]">
                            {getDeliveryStatusLabel(m.status)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {m.status !== 'INCIDENT' && m.status !== 'DELIVERED' && (
                              <button
                                type="button"
                                onClick={() => onAdvanceMissionStep(m.id, 'INCIDENT')}
                                className="min-h-[34px] px-3 py-1 rounded-md border border-[#D62828]/35 text-[#D62828] text-xs font-semibold cursor-pointer"
                              >
                                Suspendre (sécurité)
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 8. PAYMENTS & RECONCILIATION (§9.7) */}
          {activeTab === 'PAYMENTS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10">
                <h3 className="text-base font-bold text-[#14213D]">
                  Transactions PSP &amp; ventilation des flux
                </h3>
                <p className="text-xs text-[#4A4A4A]">
                  Distinction stricte : prix produit dû à la station, frais livraison 70/30 et
                  autres frais.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Réf PSP</th>
                      <th className="py-3 px-4">Commande</th>
                      <th className="py-3 px-4 text-right">Total client</th>
                      <th className="py-3 px-4 text-right">Dû station</th>
                      <th className="py-3 px-4 text-right">Livraison 70/30</th>
                      <th className="py-3 px-4">Statut PSP</th>
                      <th className="py-3 px-4 text-right">Rapprochement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {orders.map((o) => {
                      const canReconcile =
                        o.paymentStatus === 'FAILED' ||
                        o.paymentStatus === 'PENDING' ||
                        o.paymentStatus === 'TO_RECONCILE';
                      return (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-mono text-xs">{o.pspReference}</td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-semibold text-[#14213D]">{o.reference}</p>
                            <p className="text-[#4A4A4A]">{o.paymentMethod}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatFCFA(o.total)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#168B55]">
                            {formatFCFA(o.commissionSnapshot.stationNetAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                            {o.deliverySplit
                              ? `${formatFCFA(o.deliverySplit.driverAmount)} / ${formatFCFA(
                                  o.deliverySplit.platformAmount,
                                )}`
                              : '0 / 0'}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {getPaymentRecordStatusLabel(o.paymentStatus)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {canReconcile ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await onReconcileOrderPayment(o.id);
                                  if (ok) onNotify('Transaction rapprochée.', 'success');
                                }}
                                className="min-h-[34px] px-3 py-1 rounded-md bg-[#F26B1D] text-white text-xs font-semibold cursor-pointer"
                              >
                                Rapprocher
                              </button>
                            ) : (
                              <span className="text-xs text-[#4A4A4A]">OK</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. COMMISSIONS (§9.8) */}
          {activeTab === 'COMMISSIONS' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FFF7E6] border border-[#F2A900]/45 text-xs text-[#14213D]">
                <strong>Hypothèse de négociation :</strong> 3 % est une hypothèse négociable station
                par station et jamais ajoutée à la facture client. Chaque vente fige son taux et son
                assiette dans un instantané non modifiable.
              </div>
              <div className="bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
                {conventions.map((conv) => (
                  <div
                    key={conv.id}
                    className="p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-base font-bold text-[#14213D]">{conv.stationName}</p>
                      <p className="text-xs text-[#4A4A4A]">
                        Assiette : <strong>{conv.assiette}</strong> · Effet : {conv.effectiveFrom} ·{' '}
                        {conv.isHypothesis ? 'Hypothèse de négociation' : 'Convention signée'}
                      </p>
                      <p className="text-xs text-[#4A4A4A] tabular-nums">
                        Réglé : {formatFCFA(conv.settledAmount)} · Litiges :{' '}
                        {formatFCFA(conv.disputedAmount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="25"
                        aria-label={`Taux commission ${conv.stationName}`}
                        value={convEdits[conv.id] ?? String(conv.ratePct)}
                        onChange={(e) =>
                          setConvEdits((p) => ({ ...p, [conv.id]: e.target.value }))
                        }
                        className="w-20 h-10 px-2.5 rounded-lg border border-[#CCCCCC] font-mono text-sm"
                      />
                      <span className="text-xs font-semibold text-[#4A4A4A]">%</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const rate = Number(convEdits[conv.id] ?? conv.ratePct);
                          const ok = await onUpdateConvention(conv.id, { ratePct: rate });
                          if (ok) onNotify('Convention commission mise à jour.', 'success');
                        }}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Appliquer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. ZONES & PRICING (§9.9) */}
          {activeTab === 'ZONES' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
              {zones.map((z) => (
                <div key={z.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-base font-bold text-[#14213D]">{z.name}</p>
                    <p className="text-xs text-[#4A4A4A]">
                      Capacités : {z.allowedCapacities.join(', ')} · Frais livraison (ex.) :{' '}
                      <span className="font-mono font-semibold text-[#14213D]">
                        {formatFCFA(z.estimatedDeliveryFee)}
                      </span>{' '}
                      · Délai offre : {z.driverOfferTimeoutSec} s
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateZone(z.id, {
                          deliveryModuleEnabled: !z.deliveryModuleEnabled,
                        })
                      }
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        z.deliveryModuleEnabled
                          ? 'bg-[#E8F5ED] border-[#168B55]/30 text-[#168B55]'
                          : 'bg-[#F7F7F5] border-[#CCCCCC] text-[#4A4A4A]'
                      }`}
                    >
                      {z.deliveryModuleEnabled ? 'Livraison zone : ON' : 'Livraison zone : OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateZone(z.id, {
                          status: z.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                        })
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                    >
                      {z.status === 'ACTIVE' ? 'Zone active' : 'Zone inactive'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 11. INCIDENTS (§9.10) */}
          {activeTab === 'INCIDENTS' && (
            <div className="space-y-3">
              {incidents.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-10 text-center text-sm text-[#4A4A4A]">
                  Aucun incident ouvert.
                </div>
              ) : (
                incidents.map((inc) => (
                  <article
                    key={inc.id}
                    className="bg-white rounded-xl border border-[#14213D]/12 p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <p className="font-mono text-xs text-[#4A4A4A]">
                        {inc.id} · {inc.category} · Gravité {inc.severity} · {inc.createdAt}
                      </p>
                      <h3 className="text-sm font-bold text-[#14213D]">
                        {inc.author} ({inc.authorRole})
                        {inc.orderReference ? ` — ${inc.orderReference}` : ''}
                      </h3>
                      <p className="text-xs text-[#4A4A4A]">{inc.description}</p>
                      <p className="text-xs text-[#14213D]">
                        Responsable : <strong>{inc.assignee}</strong> · Statut :{' '}
                        <strong>{inc.status}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {inc.status !== 'ESCALATED' && inc.status !== 'CLOSED' && (
                        <button
                          type="button"
                          onClick={() => onUpdateIncident(inc.id, { status: 'ESCALATED' })}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-[#F2A900] text-xs font-semibold text-[#B57900] cursor-pointer"
                        >
                          Escalader
                        </button>
                      )}
                      {inc.status !== 'CLOSED' && (
                        <button
                          type="button"
                          onClick={() =>
                            openReasonPrompt(
                              `Clôturer l'incident ${inc.id}`,
                              'Motif de clôture obligatoire',
                              async (reason) => {
                                await onUpdateIncident(inc.id, {
                                  status: 'CLOSED',
                                  closureReason: reason,
                                });
                              },
                            )
                          }
                          className="min-h-[36px] px-3 py-1 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Clôturer (motif)
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* 12. USERS & AUDIT (§9.11) */}
          {activeTab === 'AUDIT' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
                <div className="px-5 py-4 border-b border-[#14213D]/10">
                  <h3 className="text-base font-bold text-[#14213D]">
                    Comptes opérateurs &amp; permissions
                  </h3>
                </div>
                <div className="divide-y divide-[#14213D]/10">
                  {adminUsers.map((u) => (
                    <div key={u.id} className="px-5 py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#14213D]">{u.name}</p>
                        <p className="text-[#4A4A4A]">
                          {ROLE_LABELS[u.role]}
                          {u.adminSubRole ? ` (${u.adminSubRole})` : ''} · {u.zone}
                        </p>
                      </div>
                      <span className="font-semibold text-[#168B55]">{u.status}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
                <div className="px-5 py-4 border-b border-[#14213D]/10 flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#14213D]">
                    Journal d’audit immuable ({auditLogs.length})
                  </h3>
                  <span className="text-xs text-[#4A4A4A]">Traçabilité temps réel</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                        <th className="py-3 px-4">Heure</th>
                        <th className="py-3 px-4">Niveau</th>
                        <th className="py-3 px-4">Acteur</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Cible</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14213D]/10">
                      {auditLogs.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-3 px-4 font-mono text-xs text-[#4A4A4A] tabular-nums">
                            {entry.timestamp}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {entry.severity === 'CRITICAL' ? (
                              <span className="inline-flex items-center gap-1 text-[#D62828]">
                                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Critique</span>
                              </span>
                            ) : entry.severity === 'WARNING' ? (
                              <span className="inline-flex items-center gap-1 text-[#B57900]">
                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Alerte</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#168B55]">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Info</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#14213D]">
                            {entry.actor}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#14213D]">
                            {entry.action}
                            {entry.financialImpact && (
                              <span className="ml-2 text-[10px] font-mono font-bold text-[#C85310]">
                                [FINANCE]
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#4A4A4A]">
                            {entry.target}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 13. REPORTS (§9.12) */}
          {activeTab === 'REPORTS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#14213D]">
                    Synthèse analytique &amp; export
                  </h3>
                  <p className="text-xs text-[#4A4A4A]">
                    Ventilation par opération, ventes éligibles, commissions et livraison 70/30.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#F26B1D] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Télécharger CSV complet</span>
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 text-xs">
                {(['EXCHANGE', 'FULL_BOTTLE_SALE', 'REFILL'] as const).map((op) => {
                  const list = orders.filter((o) => o.operation === op);
                  const vol = list.reduce((s, o) => s + o.subtotal, 0);
                  return (
                    <div key={op} className="p-4 rounded-xl bg-[#F7F7F5] space-y-1">
                      <p className="font-mono font-bold text-[#14213D]">{op}</p>
                      <p className="text-lg font-bold text-[#14213D] tabular-nums">
                        {list.length} commande(s)
                      </p>
                      <p className="text-[#4A4A4A] tabular-nums">Produits : {formatFCFA(vol)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reason Confirmation Modal */}
      {reasonModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (reasonText.trim().length < 4) {
                onNotify('Saisissez un motif (minimum 4 caractères).', 'error');
                return;
              }
              await reasonModal.onConfirm(reasonText.trim());
              setReasonModal(null);
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <h2 className="text-lg font-bold text-[#14213D]">{reasonModal.title}</h2>
            <p className="text-xs text-[#4A4A4A]">{reasonModal.hint}</p>
            <input
              type="text"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Motif obligatoire…"
              className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
            />
            <div className="flex gap-3">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-lg bg-[#D62828] text-white text-sm font-semibold cursor-pointer"
              >
                Confirmer l’action
              </button>
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="min-h-[44px] px-4 rounded-lg border border-[#14213D]/20 text-sm font-semibold text-[#14213D] cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
