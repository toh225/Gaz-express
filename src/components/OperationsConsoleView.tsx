import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  FileSpreadsheet,
  KeyRound,
  Menu,
  Minus,
  Plus,
  Radio,
  Search,
  Settings,
  Store,
  Tag,
  Users,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AppNotification,
  BottleCapacity,
  Incident,
  OperationType,
  Order,
  PlatformSettings,
  Station,
  StationTeamMember,
  StationValidationStatus,
} from '../types/gaz';
import {
  canAdvanceOrderStatus,
  CAPACITY_META,
  formatFCFA,
  getNextStatusActionLabel,
  getOperationCopy,
  getStockStatus,
} from '../domain/orderLogic';
import { buildAuditCsv } from '../domain/adminLogic';
import { OrderStatusText, StockStatusText } from './StatusLabel';

type StationTab =
  | 'OVERVIEW'
  | 'ORDERS'
  | 'CATALOG'
  | 'STOCKS'
  | 'SALES'
  | 'TEAM'
  | 'NOTIFICATIONS'
  | 'PROFILE';

type OrdersSubTab = 'ALL' | 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'DONE' | 'CANCELLED';

interface OperationsConsoleViewProps {
  stations: Station[];
  orders: Order[];
  notifications: AppNotification[];
  settings: PlatformSettings;
  wsConnected: boolean;
  isOnline: boolean;
  onAdvanceOrder: (orderId: string) => Promise<{ order?: Order; error?: string }>;
  onRefuseOrder: (orderId: string, reason: string) => Promise<{ order?: Order; error?: string }>;
  onVerifyWithdrawalCode: (
    orderId: string,
    code: string,
  ) => Promise<{ order?: Order; error?: string }>;
  onAdjustStock: (
    stationId: string,
    capacity: BottleCapacity,
    delta: number,
    reason: string,
  ) => Promise<void>;
  onUpdateStationOffer: (
    stationId: string,
    patch: {
      capacity: BottleCapacity;
      active?: boolean;
      exchangePrice?: number;
      fullBottlePrice?: number;
      operations?: OperationType[];
      conditions?: string;
    },
  ) => Promise<boolean>;
  onUpdateStationProfile: (
    stationId: string,
    patch: { hours?: string; phone?: string; landmark?: string },
  ) => Promise<boolean>;
  onUpdateStationTeam: (
    stationId: string,
    payload: {
      action: 'INVITE' | 'TOGGLE';
      memberId?: string;
      name?: string;
      phone?: string;
      role?: StationTeamMember['role'];
    },
  ) => Promise<boolean>;
  onCreateIncident: (
    payload: Omit<Incident, 'id' | 'createdAt' | 'assignee' | 'status'>,
  ) => Promise<{ incident?: Incident; error?: string }>;
  onTrackOrderClient: (orderId: string) => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

const CAPACITIES: BottleCapacity[] = ['6kg', '12kg', '13kg', '50kg'];

const VALIDATION_BADGES: Record<StationValidationStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Brouillon', cls: 'text-[#4A4A4A]' },
  PENDING_REVIEW: { label: 'En vérification', cls: 'text-[#B57900]' },
  VERIFIED: { label: 'Validée ✓', cls: 'text-[#168B55]' },
  REJECTED: { label: 'Rejetée', cls: 'text-[#D62828]' },
  SUSPENDED: { label: 'Suspendue', cls: 'text-[#D62828]' },
};

export const OperationsConsoleView: React.FC<OperationsConsoleViewProps> = ({
  stations,
  orders,
  notifications,
  settings,
  wsConnected,
  isOnline,
  onAdvanceOrder,
  onRefuseOrder,
  onVerifyWithdrawalCode,
  onAdjustStock,
  onUpdateStationOffer,
  onUpdateStationProfile,
  onUpdateStationTeam,
  onCreateIncident,
  onTrackOrderClient,
  onNotify,
}) => {
  const [selectedStationId, setSelectedStationId] = useState<string>(stations[0]?.id ?? 'st-akpakpa');
  const [activeTab, setActiveTab] = useState<StationTab>('OVERVIEW');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [ordersSubTab, setOrdersSubTab] = useState<OrdersSubTab>('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Refusal & withdrawal proof states
  const [refuseOrderId, setRefuseOrderId] = useState<string | null>(null);
  const [refuseReason, setRefuseReason] = useState('');
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});

  // Stock adjustment reason (§7.4)
  const [stockReason, setStockReason] = useState('Réassort camion vérifié');

  // Catalog edit state
  const [editCap, setEditCap] = useState<BottleCapacity | null>(null);
  const [editExPrice, setEditExPrice] = useState('');
  const [editFullPrice, setEditFullPrice] = useState('');
  const [editConditions, setEditConditions] = useState('');

  // Team invite form
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState<StationTeamMember['role']>('OPERATEUR');

  // Profile form
  const station = stations.find((s) => s.id === selectedStationId) ?? stations[0];
  const [profileHours, setProfileHours] = useState(station.hours);
  const [profilePhone, setProfilePhone] = useState(station.phone);
  const [profileLandmark, setProfileLandmark] = useState(station.landmark);

  const stationOrders = useMemo(
    () => orders.filter((o) => o.stationId === station.id),
    [orders, station.id],
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return stationOrders.filter((o) => {
      if (ordersSubTab === 'NEW' && o.status !== 'CONFIRMED') return false;
      if (ordersSubTab === 'ACCEPTED' && o.status !== 'STATION_ACCEPTED') return false;
      if (ordersSubTab === 'PREPARING' && o.status !== 'PREPARING') return false;
      if (ordersSubTab === 'READY' && o.status !== 'READY_FOR_PICKUP') return false;
      if (ordersSubTab === 'DONE' && o.status !== 'COMPLETED') return false;
      if (
        ordersSubTab === 'CANCELLED' &&
        o.status !== 'CANCELLED' &&
        o.status !== 'REFUSED' &&
        o.status !== 'PAYMENT_FAILED'
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.reference} ${o.withdrawalCode} ${o.customerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stationOrders, ordersSubTab, orderSearch]);

  const paidStationOrders = useMemo(
    () =>
      stationOrders.filter((o) =>
        ['CONFIRMED', 'STATION_ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'IN_DELIVERY', 'COMPLETED'].includes(
          o.status,
        ),
      ),
    [stationOrders],
  );

  const stockAlertsCount = CAPACITIES.filter(
    (c) => station.offers[c].stock <= station.offers[c].lowThreshold,
  ).length;
  const toProcessCount = stationOrders.filter(
    (o) => o.status === 'CONFIRMED' || o.status === 'STATION_ACCEPTED',
  ).length;
  const preparingCount = stationOrders.filter((o) => o.status === 'PREPARING').length;
  const readyCount = stationOrders.filter((o) => o.status === 'READY_FOR_PICKUP').length;
  const completedCount = stationOrders.filter((o) => o.status === 'COMPLETED').length;
  const salesTotalFCFA = paidStationOrders.reduce((s, o) => s + o.subtotal, 0);
  const commissionsTotalFCFA = paidStationOrders.reduce(
    (s, o) => s + (o.commissionSnapshot?.commissionAmount ?? 0),
    0,
  );

  const handleAdvance = async (orderId: string) => {
    if (!isOnline) {
      onNotify('Action bloquée hors ligne : connexion serveur requise.', 'error');
      return;
    }
    setBusyId(orderId);
    const res = await onAdvanceOrder(orderId);
    setBusyId(null);
    if (res.error) onNotify(res.error, 'error');
    else if (res.order) onNotify(`Commande ${res.order.reference} mise à jour.`, 'success');
  };

  const handleConfirmRefuse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refuseOrderId) return;
    if (refuseReason.trim().length < 4) {
      onNotify('Le motif de refus est obligatoire (min. 4 caractères).', 'error');
      return;
    }
    setBusyId(refuseOrderId);
    const res = await onRefuseOrder(refuseOrderId, refuseReason.trim());
    setBusyId(null);
    if (res.error) onNotify(res.error, 'error');
    else {
      setRefuseOrderId(null);
      setRefuseReason('');
      onNotify('Commande refusée et stock réservé libéré.', 'info');
    }
  };

  const handleVerifyWithdrawal = async (orderId: string) => {
    const code = codeInputs[orderId] || '';
    if (!code.trim()) {
      onNotify('Saisissez le code présenté par le client.', 'error');
      return;
    }
    setBusyId(orderId);
    const res = await onVerifyWithdrawalCode(orderId, code.trim());
    setBusyId(null);
    if (res.error) {
      onNotify(res.error, 'error');
    } else {
      onNotify('Code valide : remise confirmée et stock physique décrémenté.', 'success');
    }
  };

  const handleReportOrderIncident = async (order: Order) => {
    const res = await onCreateIncident({
      orderId: order.id,
      orderReference: order.reference,
      category: 'RUPTURE_STOCK',
      severity: 'HIGH',
      author: station.name,
      authorRole: 'STATION',
      description: `Alerte station sur ${order.reference} (${order.capacity} × ${order.quantity}) : rupture ou retard signalé au comptoir.`,
    });
    if (res.error) onNotify(res.error, 'error');
    else onNotify('Incident signalé au Super Admin.', 'info');
  };

  const handleSaveCatalogEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCap) return;
    const ok = await onUpdateStationOffer(station.id, {
      capacity: editCap,
      exchangePrice: Number(editExPrice) || undefined,
      fullBottlePrice: Number(editFullPrice) || undefined,
      conditions: editConditions,
    });
    if (ok) {
      setEditCap(null);
      onNotify(`Offre ${editCap} mise à jour.`, 'success');
    } else {
      onNotify('Erreur lors de la mise à jour de l’offre.', 'error');
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !invitePhone.trim()) {
      onNotify('Nom et téléphone du collaborateur requis.', 'error');
      return;
    }
    const ok = await onUpdateStationTeam(station.id, {
      action: 'INVITE',
      name: inviteName.trim(),
      phone: invitePhone.trim(),
      role: inviteRole,
    });
    if (ok) {
      setInviteName('');
      setInvitePhone('');
      onNotify('Invitation envoyée au collaborateur.', 'success');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onUpdateStationProfile(station.id, {
      hours: profileHours,
      phone: profilePhone,
      landmark: profileLandmark,
    });
    if (ok) onNotify('Fiche station mise à jour.', 'success');
  };

  const handleExportStationCsv = () => {
    const csv = buildAuditCsv(paidStationOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relevé-${station.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Relevé des ventes station exporté.', 'success');
  };

  const navItems: { id: StationTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'OVERVIEW', label: 'Vue d’ensemble', icon: BarChart3 },
    { id: 'ORDERS', label: 'Commandes', icon: ClipboardList },
    { id: 'CATALOG', label: 'Catalogue & Prix', icon: Tag },
    { id: 'STOCKS', label: 'Stocks', icon: Boxes },
    { id: 'SALES', label: 'Historique / Ventes', icon: FileSpreadsheet },
    { id: 'TEAM', label: 'Équipe', icon: Users },
    { id: 'NOTIFICATIONS', label: 'Notifications', icon: Bell },
    { id: 'PROFILE', label: 'Profil & Paramètres', icon: Settings },
  ];

  const vBadge = VALIDATION_BADGES[station.validationStatus];
  const activeItem = navItems.find((n) => n.id === activeTab) ?? navItems[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Clickable Sidebar Menu (§4 & §13 — visible dès 768px+) */}
        <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col bg-[#14213D] text-white rounded-xl p-4 space-y-5">
          <div className="px-2 space-y-1.5">
            <p className="text-xs font-medium text-[#FA9B5C] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{wsConnected ? 'Station temps réel' : 'Reconnexion…'}</span>
            </p>
            <h1 className="text-lg font-bold tracking-tight">Espace Station</h1>
            <select
              aria-label="Station gérée"
              value={selectedStationId}
              onChange={(e) => {
                const next = stations.find((s) => s.id === e.target.value);
                setSelectedStationId(e.target.value);
                if (next) {
                  setProfileHours(next.hours);
                  setProfilePhone(next.phone);
                  setProfileLandmark(next.landmark);
                }
              }}
              className="w-full h-10 px-2.5 rounded-lg bg-white/10 text-white text-xs font-semibold border border-white/20"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.id} className="text-[#14213D]">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Navigation station" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs lg:text-sm font-medium flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F26B1D] text-white font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/15 px-2 space-y-2 text-xs text-white/75">
            <div className="flex justify-between">
              <span>À traiter</span>
              <span className="font-mono font-semibold text-white tabular-nums">{toProcessCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Alertes stock</span>
              <span className="font-mono font-semibold text-[#FA9B5C] tabular-nums">
                {stockAlertsCount}
              </span>
            </div>
          </div>
        </aside>

        {/* Mobile Station Switcher & Collapsible Clickable Sidebar Drawer */}
        <div className="md:hidden w-full space-y-2.5">
          <select
            aria-label="Station gérée mobile"
            value={selectedStationId}
            onChange={(e) => {
              const next = stations.find((s) => s.id === e.target.value);
              setSelectedStationId(e.target.value);
              if (next) {
                setProfileHours(next.hours);
                setProfilePhone(next.phone);
                setProfileLandmark(next.landmark);
              }
            }}
            className="w-full h-11 px-3 rounded-xl bg-white border border-[#14213D]/15 text-[#14213D] text-sm font-semibold"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.quartier})
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={mobileNavOpen}
            aria-controls="station-mobile-sidebar"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#14213D] text-white flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-semibold">
              {mobileNavOpen ? (
                <X className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              )}
              <span>Menu Station · {activeItem.label}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${mobileNavOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {mobileNavOpen && (
            <nav
              id="station-mobile-sidebar"
              aria-label="Menu latéral mobile Station"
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

        {/* Main Station Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {!isOnline && (
            <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#D62828]/30 text-xs font-semibold text-[#D62828] flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mode hors ligne : les modifications de stock et de statut nécessitent une connexion serveur.</span>
            </div>
          )}

          {station.validationStatus === 'SUSPENDED' && (
            <div className="p-4 rounded-xl bg-[#FDECEC] border border-[#D62828]/30 text-xs text-[#D62828] font-semibold">
              Station suspendue par l’administration : les nouvelles commandes clients sont bloquées.
            </div>
          )}

          {/* Header Bar */}
          <div className="bg-white rounded-xl border border-[#14213D]/12 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#4A4A4A]">
                {station.name} · {station.quartier} · <span className={`font-semibold ${vBadge.cls}`}>{vBadge.label}</span>
              </p>
              <h2 className="text-xl font-bold text-[#14213D]">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h2>
            </div>
            <p className="text-xs text-[#4A4A4A]">
              Note règle métier : la station ne choisit pas le livreur.
            </p>
          </div>

          {/* 1. OVERVIEW (§7.1) */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1">
                  <p className="text-xs text-[#4A4A4A]">À traiter / acceptées</p>
                  <p className="font-display text-2xl font-bold text-[#C85310] tabular-nums">
                    {toProcessCount}
                  </p>
                  <p className="text-xs text-[#4A4A4A] tabular-nums">
                    {preparingCount} en préparation · {readyCount} prête(s)
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1">
                  <p className="text-xs text-[#4A4A4A]">Remises terminées</p>
                  <p className="font-display text-2xl font-bold text-[#168B55] tabular-nums">
                    {completedCount}
                  </p>
                  <p className="text-xs text-[#4A4A4A]">Preuves validées</p>
                </div>
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1">
                  <p className="text-xs text-[#4A4A4A]">Ventes période (produits)</p>
                  <p className="font-display text-2xl font-bold text-[#14213D] tabular-nums">
                    {formatFCFA(salesTotalFCFA)}
                  </p>
                  <p className="text-xs text-[#4A4A4A] tabular-nums">
                    Comm. hypothèse 3 % : {formatFCFA(commissionsTotalFCFA)}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-1">
                  <p className="text-xs text-[#4A4A4A]">Alertes stock faible / nul</p>
                  <p className="font-display text-2xl font-bold text-[#D62828] tabular-nums">
                    {stockAlertsCount}
                  </p>
                  <p className="text-xs text-[#4A4A4A]">MAJ il y a {station.updatedMinutesAgo} min</p>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#14213D]">Commandes prioritaires</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ORDERS')}
                      className="text-xs font-semibold text-[#C85310] hover:underline cursor-pointer"
                    >
                      Tout voir ({stationOrders.length})
                    </button>
                  </div>
                  {stationOrders.length === 0 ? (
                    <p className="text-sm text-[#4A4A4A]">Aucune commande sur cette station.</p>
                  ) : (
                    <div className="divide-y divide-[#14213D]/10">
                      {stationOrders.slice(0, 4).map((o) => (
                        <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#14213D]">
                              {o.reference} · {o.withdrawalCode}
                            </p>
                            <p className="text-xs text-[#4A4A4A]">
                              {o.customerName} · {o.quantity} × {o.capacity}
                            </p>
                          </div>
                          <OrderStatusText status={o.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#14213D]">État rapide des stocks</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('STOCKS')}
                      className="text-xs font-semibold text-[#C85310] hover:underline cursor-pointer"
                    >
                      Gérer les stocks
                    </button>
                  </div>
                  <div className="space-y-3">
                    {CAPACITIES.map((cap) => {
                      const offer = station.offers[cap];
                      const st = getStockStatus(offer.stock, {
                        reservedStock: offer.reservedStock,
                        lowThreshold: offer.lowThreshold,
                        updatedMinutesAgo: station.updatedMinutesAgo,
                      });
                      return (
                        <div key={cap} className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#14213D]">{offer.label}</span>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-[#4A4A4A]">
                              Phys. {offer.physicalStock} · Rés. {offer.reservedStock}
                            </span>
                            <StockStatusText status={st} stock={offer.stock} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. ORDERS (§7.5 & §7.6) */}
          {activeTab === 'ORDERS' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-[#14213D]/12 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'ALL', label: 'Toutes' },
                      { id: 'NEW', label: 'Nouvelles' },
                      { id: 'ACCEPTED', label: 'Acceptées' },
                      { id: 'PREPARING', label: 'Préparation' },
                      { id: 'READY', label: 'Prêtes' },
                      { id: 'DONE', label: 'Terminées' },
                      { id: 'CANCELLED', label: 'Annulées/Refusées' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOrdersSubTab(t.id)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        ordersSubTab === t.id
                          ? 'bg-[#14213D] text-white'
                          : 'bg-[#F7F7F5] text-[#4A4A4A]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[200px]">
                  <Search className="w-4 h-4 text-[#4A4A4A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Rechercher commande station"
                    placeholder="Réf, #GAZ, client…"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CCCCCC] text-xs"
                  />
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#14213D]/12 p-10 text-center text-sm text-[#4A4A4A]">
                  Aucune commande dans cet onglet pour {station.name}.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const next = canAdvanceOrderStatus(order.status, order.receptionMode);
                    const nextLabel = getNextStatusActionLabel(next);
                    const opCopy = getOperationCopy(order.operation);
                    const isBusy = busyId === order.id;
                    const canRefuse =
                      order.status === 'CONFIRMED' ||
                      order.status === 'STATION_ACCEPTED' ||
                      order.status === 'PREPARING';
                    const isLockedWithdrawal = order.withdrawalAttempts >= settings.maxCodeAttempts;

                    return (
                      <article
                        key={order.id}
                        className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-4 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#4A4A4A]">
                              {order.reference} · Retrait {order.withdrawalCode}
                            </p>
                            <h3 className="text-base font-bold text-[#14213D] mt-0.5">
                              {order.customerName} ({order.customerPhone}) — {order.quantity} ×{' '}
                              {CAPACITY_META[order.capacity].label}
                            </h3>
                            <p className="text-xs text-[#4A4A4A]">
                              {opCopy.shortLabel} ·{' '}
                              {order.receptionMode === 'DELIVERY'
                                ? 'Livraison P2 (livreur affecté par dispatch auto)'
                                : 'Retrait au comptoir'}
                            </p>
                          </div>
                          <OrderStatusText status={order.status} />
                        </div>

                        {order.status === 'READY_FOR_PICKUP' && order.receptionMode === 'PICKUP' && (
                          <div className="p-3.5 rounded-lg bg-[#F7F7F5] border border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-[#14213D] space-y-0.5">
                              <p className="font-semibold inline-flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-[#F26B1D]" aria-hidden="true" />
                                <span>Contrôle preuve de remise (tentatives : {order.withdrawalAttempts}/{settings.maxCodeAttempts})</span>
                              </p>
                              <p className="text-[#4A4A4A]">
                                Saisissez le code présenté par le client avant de remettre la bouteille.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                aria-label={`Code retrait pour ${order.reference}`}
                                disabled={isLockedWithdrawal}
                                value={codeInputs[order.id] ?? ''}
                                onChange={(e) =>
                                  setCodeInputs((p) => ({ ...p, [order.id]: e.target.value }))
                                }
                                placeholder={order.withdrawalCode}
                                className="h-10 w-32 px-3 rounded-lg border border-[#CCCCCC] font-mono text-xs bg-white"
                              />
                              <button
                                type="button"
                                disabled={!isOnline || isBusy || isLockedWithdrawal}
                                onClick={() => handleVerifyWithdrawal(order.id)}
                                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#168B55] hover:bg-[#127346] disabled:bg-[#CCCCCC] text-white text-xs font-semibold cursor-pointer"
                              >
                                {isLockedWithdrawal ? 'Verrouillé' : 'Valider code'}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="pt-3 border-t border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-sm font-bold text-[#14213D] tabular-nums">
                            Produit : {formatFCFA(order.subtotal)}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {nextLabel && (
                              <button
                                type="button"
                                disabled={!isOnline || isBusy}
                                onClick={() => handleAdvance(order.id)}
                                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] disabled:bg-[#CCCCCC] text-white text-xs font-semibold cursor-pointer"
                              >
                                {nextLabel}
                              </button>
                            )}
                            {canRefuse && (
                              <button
                                type="button"
                                disabled={!isOnline || isBusy}
                                onClick={() => setRefuseOrderId(order.id)}
                                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D62828]/35 text-[#D62828] text-xs font-semibold cursor-pointer"
                              >
                                Refuser (motif)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReportOrderIncident(order)}
                              className="min-h-[40px] px-3 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] cursor-pointer"
                            >
                              Signaler retard/rupture
                            </button>
                            <button
                              type="button"
                              onClick={() => onTrackOrderClient(order.id)}
                              className="min-h-[40px] px-3 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>Vue client</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. CATALOG & PRICING (§7.3) */}
          {activeTab === 'CATALOG' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
                {CAPACITIES.map((cap) => {
                  const offer = station.offers[cap];
                  const isEditing = editCap === cap;
                  return (
                    <div key={cap} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-base font-bold text-[#14213D]">{offer.label}</p>
                          <p className="text-xs text-[#4A4A4A]">{offer.conditions}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={!isOnline}
                            onClick={() =>
                              onUpdateStationOffer(station.id, {
                                capacity: cap,
                                active: !offer.active,
                              })
                            }
                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              offer.active
                                ? 'bg-[#E8F5ED] border-[#168B55]/30 text-[#168B55]'
                                : 'bg-[#FDECEC] border-[#D62828]/30 text-[#D62828]'
                            }`}
                          >
                            {offer.active ? 'Offre active ✓' : 'Offre inactive'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditCap(isEditing ? null : cap);
                              setEditExPrice(String(offer.exchangePrice));
                              setEditFullPrice(String(offer.fullBottlePrice));
                              setEditConditions(offer.conditions);
                            }}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] cursor-pointer"
                          >
                            {isEditing ? 'Fermer' : 'Modifier prix / conditions'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A4A4A] tabular-nums">
                        <span>
                          EXCHANGE : <strong className="text-[#14213D]">{formatFCFA(offer.exchangePrice)}</strong>
                        </span>
                        <span>
                          FULL_BOTTLE_SALE : <strong className="text-[#14213D]">{formatFCFA(offer.fullBottlePrice)}</strong>
                        </span>
                        <span>
                          Opérations : {offer.operations.join(', ')}
                          {!station.refillAuthorized && ' (REFILL non habilité)'}
                        </span>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={handleSaveCatalogEdit}
                          className="p-4 rounded-xl bg-[#F7F7F5] border border-[#14213D]/10 grid sm:grid-cols-3 gap-3 items-end"
                        >
                          <div>
                            <label className="block text-xs font-semibold text-[#14213D] mb-1">
                              Prix Échange (FCFA)
                            </label>
                            <input
                              type="number"
                              value={editExPrice}
                              onChange={(e) => setEditExPrice(e.target.value)}
                              className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#14213D] mb-1">
                              Prix Achat sans échange (FCFA)
                            </label>
                            <input
                              type="number"
                              value={editFullPrice}
                              onChange={(e) => setEditFullPrice(e.target.value)}
                              className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#14213D] mb-1">
                              Conditions commerciales
                            </label>
                            <input
                              type="text"
                              value={editConditions}
                              onChange={(e) => setEditConditions(e.target.value)}
                              className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            className="sm:col-span-3 min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirmer et enregistrer l’offre
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. STOCKS (physique / réservé / disponible + mouvements §7.4) */}
          {activeTab === 'STOCKS' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#14213D]">
                      Stock physique, réservé et disponible
                    </h3>
                    <p className="text-xs text-[#4A4A4A]">
                      Disponible = Physique − Réservé. Renseignez un motif avant tout ajustement.
                    </p>
                  </div>
                  <input
                    type="text"
                    aria-label="Motif d'ajustement de stock"
                    value={stockReason}
                    onChange={(e) => setStockReason(e.target.value)}
                    placeholder="Motif obligatoire…"
                    className="h-10 w-64 px-3 rounded-lg border border-[#CCCCCC] text-xs"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                        <th className="py-3 px-4">Capacité</th>
                        <th className="py-3 px-4 text-right">Physique</th>
                        <th className="py-3 px-4 text-right">Réservé</th>
                        <th className="py-3 px-4 text-right">Disponible</th>
                        <th className="py-3 px-4">État</th>
                        <th className="py-3 px-4 text-right">Ajuster physique</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14213D]/10">
                      {CAPACITIES.map((cap) => {
                        const offer = station.offers[cap];
                        const status = getStockStatus(offer.stock, {
                          reservedStock: offer.reservedStock,
                          lowThreshold: offer.lowThreshold,
                          updatedMinutesAgo: station.updatedMinutesAgo,
                        });
                        return (
                          <tr key={cap}>
                            <td className="py-3 px-4 font-semibold text-[#14213D]">{offer.label}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {offer.physicalStock}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#B57900]">
                              {offer.reservedStock}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#14213D]">
                              {offer.stock}
                            </td>
                            <td className="py-3 px-4">
                              <StockStatusText
                                status={status}
                                stock={offer.stock}
                                reserved={offer.reservedStock}
                              />
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!isOnline || offer.stock <= 0}
                                  aria-label={`Retirer 1 unité de ${offer.label}`}
                                  onClick={() =>
                                    onAdjustStock(station.id, cap, -1, stockReason.trim() || 'Ajustement -1')
                                  }
                                  className="w-9 h-9 rounded-lg border border-[#CCCCCC] hover:bg-[#F7F7F5] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!isOnline}
                                  aria-label={`Ajouter 1 unité de ${offer.label}`}
                                  onClick={() =>
                                    onAdjustStock(station.id, cap, 1, stockReason.trim() || 'Ajustement +1')
                                  }
                                  className="w-9 h-9 rounded-lg border border-[#CCCCCC] hover:bg-[#F7F7F5] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!isOnline}
                                  onClick={() =>
                                    onAdjustStock(station.id, cap, 5, stockReason.trim() || 'Réassort +5')
                                  }
                                  className="h-9 px-2.5 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                                >
                                  +5
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Movements log */}
              <div className="bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-3">
                <h3 className="text-base font-bold text-[#14213D]">Journal des mouvements de stock</h3>
                <div className="divide-y divide-[#14213D]/10 text-xs">
                  {station.movements.slice(0, 8).map((mv) => (
                    <div key={mv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#14213D]">{mv.capacity}</span>{' '}
                        <span className="text-[#4A4A4A]">· {mv.reason}</span>{' '}
                        <span className="text-[#4A4A4A]">({mv.actor})</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span
                          className={
                            mv.deltaPhysical > 0
                              ? 'text-[#168B55] font-semibold'
                              : mv.deltaPhysical < 0
                              ? 'text-[#D62828] font-semibold'
                              : 'text-[#4A4A4A]'
                          }
                        >
                          {mv.deltaPhysical > 0 ? `+${mv.deltaPhysical}` : mv.deltaPhysical}
                        </span>
                        <span className="text-[#4A4A4A]">{mv.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. SALES & COMMISSIONS (§7.7) */}
          {activeTab === 'SALES' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
              <div className="p-5 border-b border-[#14213D]/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#14213D]">
                    Relevé des ventes &amp; commissions station
                  </h3>
                  <p className="text-xs text-[#4A4A4A]">
                    Commission supportée par la station selon convention (3 % = hypothèse de négociation).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportStationCsv}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Exporter relevé CSV</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                      <th className="py-3 px-4">Référence</th>
                      <th className="py-3 px-4">Opération</th>
                      <th className="py-3 px-4 text-right">Prix produit</th>
                      <th className="py-3 px-4 text-right">Commission station</th>
                      <th className="py-3 px-4 text-right">Net station</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10">
                    {paidStationOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 px-4 font-mono text-xs">{o.reference}</td>
                        <td className="py-3 px-4 text-xs">
                          {getOperationCopy(o.operation).shortLabel} · {o.quantity}×{o.capacity}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatFCFA(o.subtotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#C85310]">
                          {formatFCFA(o.commissionSnapshot.commissionAmount)} ({o.commissionSnapshot.ratePct}%)
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#168B55]">
                          {formatFCFA(o.commissionSnapshot.stationNetAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. TEAM (§7.8) */}
          {activeTab === 'TEAM' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
                {station.team.map((member) => (
                  <div key={member.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-[#14213D]">{member.name}</p>
                      <p className="text-xs text-[#4A4A4A] font-mono">
                        {member.phone} · {member.role}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStationTeam(station.id, { action: 'TOGGLE', memberId: member.id })
                      }
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        member.status === 'ACTIVE'
                          ? 'bg-[#E8F5ED] border-[#168B55]/30 text-[#168B55]'
                          : 'bg-[#FFF7E6] border-[#F2A900]/40 text-[#B57900]'
                      }`}
                    >
                      {member.status === 'ACTIVE'
                        ? 'Actif'
                        : member.status === 'INVITED'
                        ? 'Invitation'
                        : 'Suspendu'}
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleInviteMember}
                className="lg:col-span-5 bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-3"
              >
                <h3 className="text-base font-bold text-[#14213D]">Inviter un collaborateur</h3>
                <input
                  type="text"
                  placeholder="Nom complet"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
                <input
                  type="tel"
                  placeholder="+229 97 00 00 00"
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm font-mono"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as StationTeamMember['role'])}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm bg-white"
                >
                  <option value="OPERATEUR">Opérateur comptoir</option>
                  <option value="CAISSIER">Caissier</option>
                  <option value="GERANT">Gérant</option>
                </select>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                >
                  Envoyer l’invitation
                </button>
              </form>
            </div>
          )}

          {/* 7. NOTIFICATIONS */}
          {activeTab === 'NOTIFICATIONS' && (
            <div className="bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
              {notifications.slice(0, 8).map((n) => (
                <div key={n.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[#14213D]">{n.title}</p>
                    <p className="text-[#4A4A4A] mt-0.5">{n.message}</p>
                  </div>
                  <span className="text-[#4A4A4A] shrink-0">{n.timestamp}</span>
                </div>
              ))}
            </div>
          )}

          {/* 8. PROFILE (§7.2) */}
          {activeTab === 'PROFILE' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-4 max-w-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#14213D]">Fiche station &amp; validation</h3>
                <span className={`text-xs font-semibold ${vBadge.cls}`}>{vBadge.label}</span>
              </div>
              {station.validationComment && (
                <p className="p-3 rounded-lg bg-[#F7F7F5] text-xs text-[#4A4A4A]">
                  Note de contrôle : {station.validationComment}
                </p>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Horaires</label>
                  <input
                    type="text"
                    value={profileHours}
                    onChange={(e) => setProfileHours(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D] mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D] mb-1">Repère visuel</label>
                <input
                  type="text"
                  value={profileLandmark}
                  onChange={(e) => setProfileLandmark(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#F26B1D] text-white text-xs font-semibold cursor-pointer"
              >
                Enregistrer les paramètres
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Refuse Order Modal */}
      {refuseOrderId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmRefuse}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <h2 className="text-lg font-bold text-[#14213D]">Refuser la commande</h2>
            <p className="text-xs text-[#4A4A4A]">
              Le motif est obligatoire : le stock réservé sera libéré et le client remboursé.
            </p>
            <input
              type="text"
              value={refuseReason}
              onChange={(e) => setRefuseReason(e.target.value)}
              placeholder="Ex. Rupture temporaire sur ce lot ou consigne non conforme"
              className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
            />
            <div className="flex gap-3">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-lg bg-[#D62828] text-white text-sm font-semibold cursor-pointer"
              >
                Confirmer le refus
              </button>
              <button
                type="button"
                onClick={() => setRefuseOrderId(null)}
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
