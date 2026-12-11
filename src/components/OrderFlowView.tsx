import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crosshair,
  Info,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Store,
  Truck,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  BottleCapacity,
  FavoriteAddress,
  OperationType,
  Order,
  PaymentMethod,
  PlatformSettings,
  ReceptionMode,
  Station,
  UserProfile,
  ZoneConfig,
} from '../types/gaz';
import {
  CAPACITY_META,
  calculateDeliverySplit,
  calculateOrderPricing,
  filterAndSortStations,
  formatFCFA,
  getCapacityAvailability,
  getOperationCopy,
} from '../domain/orderLogic';
import type { CreateOrderInput } from '../hooks/useRealtimeGaz';
import { ConditionalDeliveryText, StockStatusText } from './StatusLabel';

export type OrderFlowStep =
  | 'BROWSE'
  | 'STATION_DETAIL'
  | 'CHECKOUT'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED';

interface OrderFlowViewProps {
  stations: Station[];
  zones: ZoneConfig[];
  settings: PlatformSettings;
  isOnline: boolean;
  profile: UserProfile;
  addresses: FavoriteAddress[];
  selectedAddress: FavoriteAddress;
  initialOperation: OperationType;
  initialCapacity?: BottleCapacity;
  initialStep?: OrderFlowStep | 'CAPACITY' | 'LOCATION';
  initialOpenLocation?: boolean;
  onSelectAddress: (address: FavoriteAddress) => void;
  onAddAddress: (address: FavoriteAddress) => void;
  onCreateOrder: (
    input: CreateOrderInput,
  ) => Promise<{ order?: Order; error?: string; code?: string; newUnitPrice?: number }>;
  onTrackOrder: (orderId: string) => void;
  onBackHome: () => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

const CAPACITIES: BottleCapacity[] = ['6kg', '12kg', '13kg', '50kg'];

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  name: string;
  subtitle: string;
  accent: string;
}[] = [
  {
    id: 'MOOV',
    name: 'Moov Money',
    subtitle: 'Validation USSD *155# vérifiée côté serveur',
    accent: '#0066B2',
  },
  {
    id: 'MTN',
    name: 'MTN Mobile Money',
    subtitle: 'Confirmation *880# vérifiée côté serveur',
    accent: '#FFCC00',
  },
  {
    id: 'WAVE',
    name: 'Wave',
    subtitle: 'Paiement mobile sans frais cachés',
    accent: '#1DC3FF',
  },
  {
    id: 'CARD',
    name: 'Carte bancaire (Visa / Mastercard)',
    subtitle: 'Passerelle sécurisée 3D Secure',
    accent: '#14213D',
  },
];

const OPERATION_CARDS: {
  id: OperationType;
  label: string;
  tag: string;
  desc: string;
  image: string;
}[] = [
  {
    id: 'EXCHANGE',
    label: 'Échange vide/pleine',
    tag: 'EXCHANGE · Prioritaire',
    desc: 'Remettez une bouteille vide admissible contre une pleine scellée.',
    image: '/src/assets/images/service_exchange_lpg_1796953580705.jpg',
  },
  {
    id: 'FULL_BOTTLE_SALE',
    label: 'Achat sans échange',
    tag: 'FULL_BOTTLE_SALE',
    desc: 'Achetez une bouteille pleine neuve sans fournir de bouteille vide.',
    image: '/src/assets/images/service_full_bottle_sale_1796953579855.jpg',
  },
  {
    id: 'REFILL',
    label: 'Recharge (habilités)',
    tag: 'REFILL · Opérateurs',
    desc: 'Uniquement en station habilitée (GAZ EXPRESS ne remplit pas).',
    image: '/src/assets/images/service_adr_transport_1796953580369.jpg',
  },
];

const QUICK_NEIGHBORHOODS = [
  { q: 'Akpakpa', x: 76, y: 44 },
  { q: 'Cadjèhoun', x: 46, y: 40 },
  { q: 'Fidjrossè', x: 24, y: 66 },
  { q: 'Godomey', x: 22, y: 24 },
] as const;

const BottleSilhouette: React.FC<{ capacity: BottleCapacity; active: boolean }> = ({
  capacity,
  active,
}) => {
  const accent = active ? '#F26B1D' : '#14213D';
  const bodyHeight =
    capacity === '6kg' ? 16 : capacity === '12kg' ? 22 : capacity === '13kg' ? 24 : 30;
  const bodyY = 38 - bodyHeight;
  const bodyWidth = capacity === '6kg' ? 16 : 18;
  const bodyX = (36 - bodyWidth) / 2;

  return (
    <svg
      width="36"
      height="44"
      viewBox="0 0 36 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="13"
        y="8"
        width="10"
        height="4"
        rx="1.5"
        stroke={accent}
        strokeWidth="1.8"
        fill={active ? '#FFF3EB' : '#F7F7F5'}
      />
      <rect x="16.5" y="5" width="3" height="3" rx="0.8" fill={accent} />
      <rect
        x={bodyX}
        y={bodyY}
        width={bodyWidth}
        height={bodyHeight}
        rx="4.5"
        fill={active ? '#F26B1D' : '#14213D'}
        fillOpacity={active ? '0.14' : '0.07'}
        stroke={accent}
        strokeWidth="1.8"
      />
      <line
        x1={bodyX + 2}
        y1="40"
        x2={bodyX + bodyWidth - 2}
        y2="40"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};

function normalizeInitialStep(
  initialStep?: OrderFlowStep | 'CAPACITY' | 'LOCATION',
): OrderFlowStep {
  if (!initialStep || initialStep === 'CAPACITY' || initialStep === 'LOCATION') {
    return 'BROWSE';
  }
  return initialStep;
}

export const OrderFlowView: React.FC<OrderFlowViewProps> = ({
  stations,
  zones,
  settings,
  isOnline,
  profile,
  addresses,
  selectedAddress,
  initialOperation,
  initialCapacity = '6kg',
  initialStep = 'BROWSE',
  initialOpenLocation = false,
  onSelectAddress,
  onAddAddress,
  onCreateOrder,
  onTrackOrder,
  onBackHome,
  onNotify,
}) => {
  const [step, setStep] = useState<OrderFlowStep>(() => normalizeInitialStep(initialStep));
  const [operation, setOperation] = useState<OperationType>(initialOperation);
  const [capacity, setCapacity] = useState<BottleCapacity>(initialCapacity);
  const [quantity, setQuantity] = useState<number>(1);

  // Inline Location & GPS Drawer (§6.3, fluid single-screen Step 1)
  const [locationExpanded, setLocationExpanded] = useState<boolean>(
    initialOpenLocation || initialStep === 'LOCATION',
  );
  const [manualQuartier, setManualQuartier] = useState(selectedAddress.quartier);
  const [manualStreet, setManualStreet] = useState(selectedAddress.street);
  const [manualLandmark, setManualLandmark] = useState(selectedAddress.landmark);
  const [manualComplement, setManualComplement] = useState(selectedAddress.complement || '');
  const [pinCoords, setPinCoords] = useState<{ x: number; y: number }>({ x: 48, y: 52 });
  const [gpsStatus, setGpsStatus] = useState<'IDLE' | 'CONFIRMED' | 'DENIED' | 'UNAVAILABLE'>('IDLE');
  const [gpsLoading, setGpsLoading] = useState(false);

  // Station filters & view (§6.4)
  const [viewMode, setViewMode] = useState<'LIST' | 'MAP'>('LIST');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'distance' | 'price' | 'stock'>('distance');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStationId, setSelectedStationId] = useState<string>(stations[0]?.id ?? 'st-akpakpa');

  // Reception (Pickup OR Conditional Delivery proposed together) & Checkout (§6.6, §6.7, §6.8)
  const [receptionMode, setReceptionMode] = useState<ReceptionMode>('PICKUP');
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MOOV');
  const [paymentPhone, setPaymentPhone] = useState(profile.phone || '+229 97 12 34 56');
  const [acceptConditions, setAcceptConditions] = useState(true);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [confirmedUnitPrice, setConfirmedUnitPrice] = useState<number | null>(null);
  const [priceChangedNotice, setPriceChangedNotice] = useState<number | null>(null);

  const opCopy = getOperationCopy(operation);

  const filteredStations = useMemo(
    () =>
      filterAndSortStations(stations, {
        capacity,
        operation,
        minQuantity: quantity,
        onlyAvailable,
        sortBy,
        searchQuery,
        zone: zoneFilter,
      }),
    [stations, capacity, operation, quantity, onlyAvailable, sortBy, searchQuery, zoneFilter],
  );

  const selectedStation = stations.find((s) => s.id === selectedStationId) ?? stations[0];
  const selectedAvailability = getCapacityAvailability(selectedStation, capacity, operation);
  const stationZone = zones.find((z) => z.name === selectedStation?.zone);

  const deliveryAllowed = Boolean(
    settings.globalDeliveryModuleEnabled &&
      selectedStation?.deliveryEnabled &&
      stationZone?.deliveryModuleEnabled,
  );
  const activeReceptionMode: ReceptionMode =
    receptionMode === 'DELIVERY' && deliveryAllowed ? 'DELIVERY' : 'PICKUP';
  const estimatedZoneDeliveryFee = stationZone?.estimatedDeliveryFee ?? 700;
  const effectiveDeliveryFee = activeReceptionMode === 'DELIVERY' ? estimatedZoneDeliveryFee : 0;

  const pricing = calculateOrderPricing({
    unitPrice: selectedAvailability.unitPrice,
    quantity,
    receptionMode: activeReceptionMode,
    deliveryFee: effectiveDeliveryFee,
    otherFees: 0,
  });
  const deliverySplit =
    activeReceptionMode === 'DELIVERY' ? calculateDeliverySplit(pricing.deliveryFee) : null;

  const maxAvailableAnywhere = Math.max(
    0,
    ...stations.map((s) => getCapacityAvailability(s, capacity, operation).stock),
  );

  const handleSimulateGps = (mode: 'OK' | 'DENIED' | 'UNAVAILABLE' = 'OK') => {
    setGpsLoading(true);
    setTimeout(() => {
      setGpsLoading(false);
      if (mode === 'DENIED') {
        setGpsStatus('DENIED');
        onNotify('Permission GPS refusée : saisissez votre quartier et repère manuellement.', 'info');
        return;
      }
      if (mode === 'UNAVAILABLE') {
        setGpsStatus('UNAVAILABLE');
        onNotify('Signal GPS indisponible : placez l’épingle sur le plan ou saisissez l’adresse.', 'info');
        return;
      }
      const gpsAddr: FavoriteAddress = {
        id: 'addr-gps',
        label: 'Position GPS',
        quartier: 'Akpakpa',
        street: 'Boulevard de la République, Lot 42',
        landmark: 'À 200 m du marché Dantokpa Sud',
        complement: manualComplement.trim() || undefined,
      };
      setPinCoords({ x: 64, y: 46 });
      setManualQuartier(gpsAddr.quartier);
      setManualStreet(gpsAddr.street);
      setManualLandmark(gpsAddr.landmark);
      setGpsStatus('CONFIRMED');
      onSelectAddress(gpsAddr);
      onNotify('Position confirmée : Akpakpa, Cotonou', 'info');
    }, 350);
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(8, Math.min(92, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setPinCoords({ x, y });
    setGpsStatus('CONFIRMED');
    if (x > 62) setManualQuartier('Akpakpa');
    else if (x < 35) setManualQuartier('Fidjrossè');
    else setManualQuartier('Cadjèhoun');
  };

  const handleQuickNeighborhood = (q: string, x: number, y: number) => {
    setManualQuartier(q);
    setPinCoords({ x, y });
    setGpsStatus('CONFIRMED');
    const matchingSaved = addresses.find((a) => a.quartier.toLowerCase() === q.toLowerCase());
    if (matchingSaved) {
      setManualStreet(matchingSaved.street);
      setManualLandmark(matchingSaved.landmark);
      setManualComplement(matchingSaved.complement || '');
      onSelectAddress(matchingSaved);
    } else {
      const quickAddr: FavoriteAddress = {
        id: `addr-quick-${q.toLowerCase()}`,
        label: q,
        quartier: q,
        street: manualStreet.trim() || `Secteur ${q}`,
        landmark: manualLandmark.trim() || 'Repère local',
        complement: manualComplement.trim() || undefined,
      };
      onSelectAddress(quickAddr);
    }
    onNotify(`Zone de recherche mise à jour : ${q}`, 'info');
  };

  const handleSaveManualAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuartier.trim() || !manualStreet.trim()) {
      onNotify('Adresse imprécise : renseignez au moins le quartier et la rue/carré.', 'error');
      return;
    }
    const addr: FavoriteAddress = {
      id: `addr-${Date.now()}`,
      label: manualQuartier.trim(),
      quartier: manualQuartier.trim(),
      street: manualStreet.trim(),
      landmark: manualLandmark.trim() || 'Repère local',
      complement: manualComplement.trim() || undefined,
    };
    onAddAddress(addr);
    onSelectAddress(addr);
    setLocationExpanded(false);
    onNotify(`Adresse confirmée : ${addr.quartier}, ${addr.street}`, 'success');
  };

  const handleSelectStationForCheckout = (station: Station, capOverride?: BottleCapacity) => {
    const cap = capOverride ?? capacity;
    if (capOverride) setCapacity(capOverride);
    const avail = getCapacityAvailability(station, cap, operation);
    setSelectedStationId(station.id);
    setConfirmedUnitPrice(avail.unitPrice);
    setPriceChangedNotice(null);
    setStep('CHECKOUT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePaySubmit = async () => {
    if (!isOnline) {
      onNotify(
        'Vous êtes hors ligne : impossible d’initier un paiement sans connexion serveur.',
        'error',
      );
      return;
    }
    if (!acceptConditions) {
      onNotify('Veuillez accepter les conditions de la station avant paiement.', 'error');
      return;
    }
    setPaymentError('');
    setPriceChangedNotice(null);
    setStep('PROCESSING');

    const result = await onCreateOrder({
      stationId: selectedStation.id,
      operation,
      capacity,
      quantity,
      receptionMode: activeReceptionMode,
      paymentMethod,
      paymentPhone,
      customerName: profile.name,
      customerPhone: profile.phone,
      customerAddress: `${selectedAddress.quartier}, ${selectedAddress.street}${
        selectedAddress.complement ? ` (${selectedAddress.complement})` : ''
      }`,
      expectedUnitPrice: confirmedUnitPrice ?? selectedAvailability.unitPrice,
      simulateFailure,
    });

    if (result.code === 'PRICE_CHANGED' && typeof result.newUnitPrice === 'number') {
      setPriceChangedNotice(result.newUnitPrice);
      setConfirmedUnitPrice(result.newUnitPrice);
      setStep('CHECKOUT');
      onNotify('Tarif mis à jour : veuillez reconfirmer avant paiement.', 'info');
      return;
    }

    if (result.order && result.order.status === 'CONFIRMED') {
      setCompletedOrder(result.order);
      setStep('SUCCESS');
      onNotify(`Commande confirmée. Code : ${result.order.withdrawalCode}`, 'success');
    } else {
      setCompletedOrder(result.order ?? null);
      setPaymentError(
        result.error ||
          'Le paiement n’a pas été confirmé côté serveur PSP. Réessayez ou changez de moyen.',
      );
      setStep('FAILED');
    }
  };

  const handleCopyCode = async () => {
    if (!completedOrder) return;
    const code =
      completedOrder.receptionMode === 'DELIVERY'
        ? completedOrder.deliveryCode || completedOrder.withdrawalCode
        : completedOrder.withdrawalCode;
    await navigator.clipboard?.writeText(code).catch(() => {});
    onNotify(`Code ${code} copié`, 'info');
  };

  const handleShareCode = async () => {
    if (!completedOrder) return;
    const code =
      completedOrder.receptionMode === 'DELIVERY'
        ? completedOrder.deliveryCode || completedOrder.withdrawalCode
        : completedOrder.withdrawalCode;
    const text = `Mon code GAZ EXPRESS (${completedOrder.stationName}) : ${code}`;
    if (navigator.share) {
      await navigator.share({ title: 'Code GAZ EXPRESS', text }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(text).catch(() => {});
      onNotify('Détails copiés pour partage.', 'info');
    }
  };

  // Simplified 3-step client flow
  const stepLabels: { key: OrderFlowStep; num: string; label: string }[] = [
    { key: 'BROWSE', num: '1', label: 'Consulter & choisir' },
    { key: 'CHECKOUT', num: '2', label: 'Réception & paiement' },
    { key: 'SUCCESS', num: '3', label: 'Code #GAZ & suivi' },
  ];

  const activeStepIndex =
    step === 'BROWSE' || step === 'STATION_DETAIL'
      ? 0
      : step === 'CHECKOUT' || step === 'FAILED' || step === 'PROCESSING'
      ? 1
      : 2;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Top 3-Step Visual Progress Stepper */}
      {step !== 'PROCESSING' && (
        <div className="bg-white rounded-xl border border-[#14213D]/10 px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
          <button
            type="button"
            onClick={() => {
              if (step === 'BROWSE' || step === 'SUCCESS') onBackHome();
              else if (step === 'STATION_DETAIL') setStep('BROWSE');
              else if (step === 'CHECKOUT' || step === 'FAILED') setStep('BROWSE');
            }}
            className="min-h-[40px] inline-flex items-center gap-2 text-sm font-semibold text-[#14213D] hover:text-[#F26B1D] cursor-pointer self-start lg:self-auto"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {step === 'BROWSE'
                ? 'Accueil'
                : step === 'STATION_DETAIL'
                ? 'Retour aux stations'
                : step === 'SUCCESS'
                ? 'Accueil client'
                : 'Modifier la station'}
            </span>
          </button>

          <nav aria-label="Étapes de commande" className="flex flex-wrap items-center gap-2 sm:gap-3">
            {stepLabels.map((item, idx) => {
              const isCurrent = idx === activeStepIndex;
              const isCompleted = idx < activeStepIndex || (step === 'SUCCESS' && idx <= 2);
              const canClick =
                step !== 'SUCCESS' && idx < activeStepIndex && item.key !== 'SUCCESS';

              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    if (canClick) setStep(item.key);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-[#F26B1D] text-white'
                      : isCompleted
                      ? 'bg-[#E8F5ED] text-[#168B55] hover:bg-[#168B55]/15'
                      : 'bg-[#F7F7F5] text-[#4A4A4A]'
                  } ${canClick ? 'cursor-pointer' : ''}`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                      isCurrent
                        ? 'bg-white text-[#F26B1D]'
                        : isCompleted
                        ? 'bg-[#168B55] text-white'
                        : 'bg-[#14213D]/10 text-[#14213D]'
                    }`}
                  >
                    {isCompleted && !isCurrent ? (
                      <Check className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      item.num
                    )}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* STEP 1: CONSULTER & CHOISIR (Unified Location + Service/Format/Qty + Live Stations) */}
      {step === 'BROWSE' && (
        <div className="space-y-6">
          {/* Compact Inline Location & Address Bar + Expandable GPS / Pin Map Drawer */}
          <section className="bg-white rounded-xl border border-[#14213D]/10 shadow-sm overflow-hidden">
            <div className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#F26B1D]/10 text-[#C85310] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#4A4A4A]">
                    Zone de recherche &amp; adresse de réception
                  </p>
                  <p className="text-sm sm:text-base font-bold text-[#14213D]">
                    {selectedAddress.quartier}, {selectedAddress.street}
                  </p>
                  <p className="text-xs text-[#4A4A4A]">{selectedAddress.landmark}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {QUICK_NEIGHBORHOODS.map((z) => {
                  const active = selectedAddress.quartier.toLowerCase() === z.q.toLowerCase();
                  return (
                    <button
                      key={z.q}
                      type="button"
                      onClick={() => handleQuickNeighborhood(z.q, z.x, z.y)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#14213D] border-[#14213D] text-white'
                          : 'bg-[#F7F7F5] border-[#14213D]/10 text-[#14213D] hover:border-[#F26B1D]'
                      }`}
                    >
                      {z.q}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setLocationExpanded((v) => !v)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#14213D]/20 bg-white hover:bg-[#F7F7F5] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#C85310]" aria-hidden="true" />
                  <span>{locationExpanded ? 'Fermer GPS / carte' : 'GPS / Adresse précise'}</span>
                  {locationExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {locationExpanded && (
              <div className="border-t border-[#14213D]/10 bg-[#F7F7F5]/60 p-5 sm:p-6 grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white rounded-xl border border-[#14213D]/10 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#14213D]">
                        Position GPS, repère sur plan ou adresse manuelle
                      </h2>
                      <p className="text-xs text-[#4A4A4A]">
                        Utile pour le calcul de proximité et si vous sélectionnez la livraison à
                        domicile.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSimulateGps('OK')}
                      disabled={gpsLoading}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {gpsLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Crosshair className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Utiliser ma position</span>
                    </button>
                  </div>

                  {gpsStatus === 'DENIED' && (
                    <div className="p-3 rounded-lg bg-[#FFF7E6] border border-[#F2A900]/40 text-xs text-[#14213D]">
                      Permission GPS refusée — saisissez votre adresse ou déplacez l’épingle
                      manuellement.
                    </div>
                  )}
                  {gpsStatus === 'UNAVAILABLE' && (
                    <div className="p-3 rounded-lg bg-[#FDECEC] border border-[#D62828]/30 text-xs text-[#D62828]">
                      GPS indisponible actuellement — utilisez le formulaire ou le plan ci-dessous.
                    </div>
                  )}
                  {gpsStatus === 'CONFIRMED' && (
                    <div className="p-3 rounded-lg bg-[#E8F5ED] border border-[#168B55]/30 text-xs text-[#168B55] font-medium">
                      Position confirmée ({pinCoords.x}%, {pinCoords.y}%) · {manualQuartier}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4A4A]">
                      <span>Cliquez sur le plan (orange = vous, bleu = stations)</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleSimulateGps('DENIED')}
                          className="underline cursor-pointer"
                        >
                          Simuler refus GPS
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSimulateGps('UNAVAILABLE')}
                          className="underline cursor-pointer"
                        >
                          GPS indisponible
                        </button>
                      </div>
                    </div>
                    <div className="relative h-36 rounded-lg bg-[#EEF1F4] border border-[#14213D]/15 overflow-hidden">
                      <svg
                        viewBox="0 0 100 100"
                        onClick={handleMapClick}
                        className="w-full h-full cursor-crosshair"
                        preserveAspectRatio="none"
                        aria-label="Carte interactive de positionnement Cotonou"
                      >
                        <path d="M 0 84 Q 45 77 100 87 L 100 100 L 0 100 Z" fill="#D5E3F0" />
                        <line x1="0" y1="50" x2="100" y2="48" stroke="#FFFFFF" strokeWidth="2.5" />
                        <line x1="56" y1="0" x2="52" y2="100" stroke="#FFFFFF" strokeWidth="2.5" />
                        <text x="14" y="65" fontSize="5" fill="#4A4A4A">
                          Fidjrossè
                        </text>
                        <text x="42" y="38" fontSize="5" fill="#4A4A4A">
                          Cadjèhoun
                        </text>
                        <text x="72" y="42" fontSize="5" fill="#4A4A4A">
                          Akpakpa
                        </text>
                        {stations.map((st) => (
                          <circle
                            key={st.id}
                            cx={st.mapCoords.x}
                            cy={st.mapCoords.y}
                            r="3"
                            fill="#14213D"
                            opacity="0.7"
                          />
                        ))}
                        <circle
                          cx={pinCoords.x}
                          cy={pinCoords.y}
                          r="4.5"
                          fill="#F26B1D"
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </div>
                  </div>

                  <form onSubmit={handleSaveManualAddress} className="space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="loc-quartier"
                          className="block text-xs font-semibold text-[#14213D] mb-1"
                        >
                          Quartier <span className="text-[#D62828]">*</span>
                        </label>
                        <input
                          id="loc-quartier"
                          type="text"
                          value={manualQuartier}
                          onChange={(e) => setManualQuartier(e.target.value)}
                          placeholder="Ex. Akpakpa"
                          className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-sm text-[#14213D]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="loc-street"
                          className="block text-xs font-semibold text-[#14213D] mb-1"
                        >
                          Rue / Carré <span className="text-[#D62828]">*</span>
                        </label>
                        <input
                          id="loc-street"
                          type="text"
                          value={manualStreet}
                          onChange={(e) => setManualStreet(e.target.value)}
                          placeholder="Ex. Rue 123"
                          className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-sm text-[#14213D]"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="loc-landmark"
                          className="block text-xs font-semibold text-[#14213D] mb-1"
                        >
                          Repère visuel
                        </label>
                        <input
                          id="loc-landmark"
                          type="text"
                          value={manualLandmark}
                          onChange={(e) => setManualLandmark(e.target.value)}
                          placeholder="Ex. Face école primaire"
                          className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-sm text-[#14213D]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="loc-complement"
                          className="block text-xs font-semibold text-[#14213D] mb-1"
                        >
                          Complément (livraison / repère)
                        </label>
                        <input
                          id="loc-complement"
                          type="text"
                          value={manualComplement}
                          onChange={(e) => setManualComplement(e.target.value)}
                          placeholder="Portail, étage, consigne…"
                          className="w-full h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-sm text-[#14213D]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="min-h-[42px] px-5 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>Enregistrer et actualiser les stations</span>
                      <Check className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-5 bg-white rounded-xl border border-[#14213D]/10 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#14213D]">Adresses enregistrées</h3>
                  <div className="space-y-2.5">
                    {addresses.map((addr) => {
                      const isSelected = addr.id === selectedAddress.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            onSelectAddress(addr);
                            setManualQuartier(addr.quartier);
                            setManualStreet(addr.street);
                            setManualLandmark(addr.landmark);
                            setManualComplement(addr.complement || '');
                            setLocationExpanded(false);
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? 'border-[#F26B1D] bg-[#F26B1D]/5'
                              : 'border-[#14213D]/12 hover:border-[#14213D]/30'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <p className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#F26B1D]" aria-hidden="true" />
                              <span>{addr.label}</span>
                            </p>
                            <p className="text-xs text-[#4A4A4A]">
                              {addr.quartier}, {addr.street} · {addr.landmark}
                            </p>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-[#168B55] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Service + Bottle Format + Quantity Selector */}
          <section className="bg-white rounded-xl border border-[#14213D]/10 p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#14213D]">
                  1. Choisissez votre service, format et quantité
                </h1>
                <p className="text-xs sm:text-sm text-[#4A4A4A] mt-0.5">{opCopy.title}</p>
              </div>
              <span className="text-xs font-semibold text-[#14213D] bg-[#F7F7F5] border border-[#14213D]/10 px-3 py-1.5 rounded-lg self-start sm:self-auto">
                Sélection : {quantity} × {CAPACITY_META[capacity].shortLabel} · {opCopy.shortLabel}
              </span>
            </div>

            {/* 3 Illustrated Operation Cards */}
            <div className="grid sm:grid-cols-3 gap-4">
              {OPERATION_CARDS.map((op) => {
                const selected = operation === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setOperation(op.id)}
                    className={`text-left rounded-xl overflow-hidden border-2 bg-white transition-colors flex flex-col cursor-pointer ${
                      selected
                        ? 'border-[#F26B1D] shadow-sm'
                        : 'border-[#14213D]/12 hover:border-[#14213D]/35'
                    }`}
                  >
                    <div className="aspect-[16/8] bg-[#F7F7F5] overflow-hidden">
                      <img
                        src={op.image}
                        alt={op.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div className="space-y-0.5">
                        <p
                          className={`text-[11px] font-semibold ${
                            selected ? 'text-[#C85310]' : 'text-[#4A4A4A]'
                          }`}
                        >
                          {op.tag}
                        </p>
                        <p className="text-sm font-bold text-[#14213D]">{op.label}</p>
                        <p className="text-xs text-[#4A4A4A] leading-snug">{op.desc}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {operation === 'FULL_BOTTLE_SALE' && (
              <div className="p-3.5 rounded-xl bg-[#E8F5ED] border border-[#168B55]/25 text-xs text-[#14213D] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168B55] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Achat d’une bouteille pleine sans échange :</strong> aucune bouteille vide
                  ne vous sera demandée en station ou à la livraison.
                </span>
              </div>
            )}

            {operation === 'REFILL' && (
              <div className="p-3.5 rounded-xl bg-[#FFF7E6] border border-[#F2A900]/40 text-xs text-[#14213D] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B57900] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Opération distincte :</strong> la recharge / remplissage est proposée
                  uniquement par les stations opérateurs habilitées. GAZ EXPRESS ne remplit pas
                  les bouteilles.
                </span>
              </div>
            )}

            {/* Format + Quantity Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
              {CAPACITIES.map((cap) => {
                const meta = CAPACITY_META[cap];
                const isSelected = capacity === cap;
                const availableStations = stations.filter((s) => {
                  const a = getCapacityAvailability(s, cap, operation);
                  return a.available && a.stock >= quantity;
                });
                const activePrices = stations
                  .map((s) => getCapacityAvailability(s, cap, operation))
                  .filter((a) => a.supportsOperation && a.unitPrice > 0)
                  .map((a) => a.unitPrice);
                const minPrice = activePrices.length > 0 ? Math.min(...activePrices) : 0;

                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setCapacity(cap)}
                    className={`text-left rounded-xl p-3.5 bg-white border-2 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'border-[#F26B1D] bg-[#F26B1D]/[0.03]'
                        : 'border-[#14213D]/10 hover:border-[#14213D]/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BottleSilhouette capacity={cap} active={isSelected} />
                        <div>
                          <p className="text-sm font-bold text-[#14213D]">{meta.shortLabel}</p>
                          <p className="text-[11px] text-[#4A4A4A]">{meta.usageHint}</p>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'border-[#F26B1D] bg-[#F26B1D] text-white'
                            : 'border-[#CCCCCC]'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[#14213D]/10 flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-[#14213D] tabular-nums">
                        {minPrice > 0 ? `Dès ${formatFCFA(minPrice)}` : 'Non proposé'}
                      </span>
                      <span
                        className={`tabular-nums font-medium ${
                          availableStations.length > 0 ? 'text-[#168B55]' : 'text-[#D62828]'
                        }`}
                      >
                        {availableStations.length} st.
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Quantity Stepper Card */}
              <div className="rounded-xl p-3.5 bg-[#F7F7F5] border border-[#14213D]/12 flex flex-col justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#14213D]">Quantité</p>
                  <p className="text-[11px] text-[#4A4A4A]">Max {maxAvailableAnywhere} disp.</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-9 h-9 rounded-lg border border-[#CCCCCC] bg-white hover:bg-[#F7F7F5] disabled:opacity-40 flex items-center justify-center text-[#14213D] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span
                    data-testid="quantity-value"
                    className="font-mono text-base font-bold text-[#14213D] tabular-nums"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    disabled={quantity >= 10}
                    className="w-9 h-9 rounded-lg border border-[#CCCCCC] bg-white hover:bg-[#F7F7F5] disabled:opacity-40 flex items-center justify-center text-[#14213D] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                {quantity > maxAvailableAnywhere && (
                  <p role="alert" className="text-[11px] font-semibold text-[#D62828]">
                    Stock max dépassé ({maxAvailableAnywhere})
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Live Filtered Stations Right Below (1-click "Choisir" advances to Step 2) */}
          <section className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#14213D]">
                  Stations compatibles autour de {selectedAddress.quartier} (
                  {filteredStations.length})
                </h2>
                <p className="text-xs sm:text-sm text-[#4A4A4A] mt-0.5">
                  Choisissez une station pour sélectionner le retrait ou la livraison à domicile et
                  régler votre commande.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#4A4A4A] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Rechercher une station ou un quartier"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Quartier ou station…"
                    className="h-10 pl-9 pr-3 rounded-lg border border-[#CCCCCC] bg-white text-sm text-[#14213D]"
                  />
                </div>

                <select
                  aria-label="Filtrer par zone"
                  value={zoneFilter}
                  onChange={(e) => setZoneFilter(e.target.value)}
                  className="h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-xs font-semibold text-[#14213D]"
                >
                  <option value="ALL">Toutes zones</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setOnlyAvailable((v) => !v)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    onlyAvailable
                      ? 'bg-[#14213D] text-white border-[#14213D]'
                      : 'bg-white text-[#14213D] border-[#CCCCCC]'
                  }`}
                >
                  Dispo uniquement
                </button>

                <div className="inline-flex p-1 bg-white border border-[#14213D]/10 rounded-lg">
                  {(
                    [
                      { id: 'distance', label: 'Proximité' },
                      { id: 'price', label: 'Prix' },
                      { id: 'stock', label: 'Stock' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSortBy(s.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        sortBy === s.id
                          ? 'bg-[#F26B1D] text-white'
                          : 'text-[#4A4A4A] hover:text-[#14213D]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex p-1 bg-white border border-[#14213D]/10 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('LIST')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      viewMode === 'LIST' ? 'bg-[#14213D] text-white' : 'text-[#4A4A4A]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Liste</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('MAP')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      viewMode === 'MAP' ? 'bg-[#14213D] text-white' : 'text-[#4A4A4A]'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Carte</span>
                  </button>
                </div>
              </div>
            </div>

            {filteredStations.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#14213D]/10 p-10 text-center space-y-4">
                <p className="text-lg font-semibold text-[#14213D]">
                  Aucune station compatible pour ces critères
                </p>
                <p className="text-sm text-[#4A4A4A]">
                  Vérifiez l’opération choisie ({opCopy.shortLabel}), la quantité ({quantity}) ou la
                  zone sélectionnée.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyAvailable(false);
                    setSearchQuery('');
                    setZoneFilter('ALL');
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            ) : viewMode === 'MAP' ? (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white rounded-xl border border-[#14213D]/10 p-4">
                  <div className="relative h-80 rounded-lg bg-[#EEF1F4] border border-[#14213D]/10 overflow-hidden">
                    <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
                      <path d="M 0 85 Q 45 78 100 88 L 100 100 L 0 100 Z" fill="#D5E3F0" />
                      <line x1="0" y1="50" x2="100" y2="48" stroke="#FFFFFF" strokeWidth="2.5" />
                      <line x1="56" y1="0" x2="52" y2="100" stroke="#FFFFFF" strokeWidth="2.5" />
                      <circle cx={pinCoords.x} cy={pinCoords.y} r="3.5" fill="#14213D" />
                      {filteredStations.map((st) => {
                        const avail = getCapacityAvailability(st, capacity, operation);
                        const ok = avail.available && avail.stock >= quantity;
                        const active = st.id === selectedStationId;
                        return (
                          <g
                            key={st.id}
                            onClick={() => setSelectedStationId(st.id)}
                            className="cursor-pointer"
                          >
                            <circle
                              cx={st.mapCoords.x}
                              cy={st.mapCoords.y}
                              r={active ? 6 : 4.5}
                              fill={ok ? '#F26B1D' : '#D62828'}
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                            />
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
                <div className="lg:col-span-5 bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-4">
                  {(() => {
                    const avail = getCapacityAvailability(selectedStation, capacity, operation);
                    const enough = avail.available && avail.stock >= quantity;
                    return (
                      <>
                        <p className="text-xs text-[#4A4A4A]">
                          {selectedStation.quartier} · {selectedStation.distanceKm} km · MAJ il y a{' '}
                          {selectedStation.updatedMinutesAgo} min
                        </p>
                        <h3 className="text-xl font-bold text-[#14213D]">{selectedStation.name}</h3>
                        <p className="text-xs text-[#4A4A4A]">{selectedStation.address}</p>
                        <StockStatusText
                          status={avail.status}
                          stock={avail.stock}
                          reserved={avail.reservedStock}
                        />
                        <p className="font-mono text-xl font-bold text-[#14213D] tabular-nums">
                          {avail.unitPrice > 0 ? formatFCFA(avail.unitPrice) : 'Non proposé'}
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setStep('STATION_DETAIL')}
                            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] cursor-pointer"
                          >
                            Fiche station
                          </button>
                          <button
                            type="button"
                            disabled={!enough}
                            onClick={() => handleSelectStationForCheckout(selectedStation)}
                            className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#F26B1D] disabled:bg-[#CCCCCC] text-white text-xs font-semibold cursor-pointer"
                          >
                            {enough ? 'Choisir cette station' : 'Indisponible'}
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {filteredStations.map((station) => {
                  const avail = getCapacityAvailability(station, capacity, operation);
                  const enoughStock = avail.available && avail.stock >= quantity;
                  const stZone = zones.find((z) => z.name === station.zone);
                  const stationDeliveryActive = Boolean(
                    settings.globalDeliveryModuleEnabled &&
                      station.deliveryEnabled &&
                      stZone?.deliveryModuleEnabled,
                  );

                  return (
                    <article
                      key={station.id}
                      className={`bg-white rounded-xl border overflow-hidden shadow-sm flex flex-col sm:flex-row ${
                        enoughStock ? 'border-[#14213D]/10' : 'border-[#D62828]/25 bg-[#F7F7F5]/60'
                      }`}
                    >
                      <div className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-[#E8E8E4] shrink-0">
                        <img
                          src={station.imageUrl}
                          alt={station.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-[#4A4A4A] tabular-nums">
                              {station.quartier} · {station.distanceKm} km · MAJ il y a{' '}
                              {station.updatedMinutesAgo} min
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-[#14213D]">{station.name}</h3>
                          <p className="text-xs text-[#4A4A4A]">{station.address}</p>
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <StockStatusText
                              status={avail.status}
                              stock={avail.stock}
                              reserved={avail.reservedStock}
                            />
                            {avail.reservedStock > 0 && (
                              <span className="text-[11px] text-[#4A4A4A] tabular-nums">
                                ({avail.reservedStock} réservée(s))
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4A4A4A]">
                            Retrait station : 0 FCFA · Livraison P2 :{' '}
                            {stationDeliveryActive
                              ? `Disponible (${formatFCFA(stZone?.estimatedDeliveryFee ?? 700)})`
                              : 'Proposée au paiement (conditionnelle)'}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-lg font-bold text-[#14213D] tabular-nums">
                              {avail.unitPrice > 0 ? formatFCFA(avail.unitPrice) : 'Non proposé'}
                            </p>
                            <p className="text-[11px] text-[#4A4A4A]">
                              {opCopy.shortLabel} · {CAPACITY_META[capacity].shortLabel} (exemple)
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStationId(station.id);
                                setStep('STATION_DETAIL');
                              }}
                              className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Détails
                            </button>
                            <button
                              type="button"
                              disabled={!enoughStock}
                              onClick={() => handleSelectStationForCheckout(station)}
                              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] disabled:bg-[#CCCCCC] disabled:text-[#4A4A4A] disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <span>
                                {enoughStock
                                  ? 'Choisir cette station'
                                  : !avail.supportsOperation
                                  ? 'Opération non active'
                                  : 'Stock insuffisant'}
                              </span>
                              {enoughStock && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* OPTIONAL STATION DETAIL VIEW (§6.5) */}
      {step === 'STATION_DETAIL' && (
        <div className="bg-white rounded-xl border border-[#14213D]/10 overflow-hidden shadow-sm">
          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 min-h-[260px] bg-[#E8E8E4]">
              <img
                src={selectedStation.imageUrl}
                alt={selectedStation.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#168B55] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {selectedStation.verified ? 'Station partenaire vérifiée' : 'Station suspendue'} ·{' '}
                    {selectedStation.quartier} · MAJ il y a {selectedStation.updatedMinutesAgo} min
                  </span>
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D]">
                  {selectedStation.name}
                </h1>
                <p className="text-sm text-[#4A4A4A]">
                  {selectedStation.address} ({selectedStation.landmark})
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A4A4A] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Horaires : {selectedStation.hours}</span>
                  </span>
                  <a
                    href={`tel:${selectedStation.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 text-[#14213D] font-semibold hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{selectedStation.phone}</span>
                  </a>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-base font-bold text-[#14213D]">
                  Offres &amp; conditions validées ({opCopy.shortLabel})
                </h2>
                <div className="divide-y divide-[#14213D]/10 border border-[#14213D]/10 rounded-xl">
                  {CAPACITIES.map((cap) => {
                    const offer = selectedStation.offers[cap];
                    const avail = getCapacityAvailability(selectedStation, cap, operation);
                    const enough = avail.available && avail.stock >= quantity;
                    const isCapSelected = cap === capacity;
                    return (
                      <div
                        key={cap}
                        className={`p-4 flex flex-wrap items-center justify-between gap-4 ${
                          isCapSelected ? 'bg-[#F26B1D]/5' : ''
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-[#14213D]">{offer.label}</p>
                          <p className="text-xs text-[#4A4A4A]">
                            {operation === 'FULL_BOTTLE_SALE'
                              ? 'Achat d’une bouteille pleine sans échange — aucune bouteille vide demandée'
                              : operation === 'REFILL'
                              ? 'Recharge réalisée uniquement par opérateur habilité selon réglementation GPL'
                              : offer.conditions}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#4A4A4A]">
                            <StockStatusText
                              status={avail.status}
                              stock={avail.stock}
                              reserved={avail.reservedStock}
                            />
                            <span className="tabular-nums">
                              Physique {avail.physicalStock} / Réservé {avail.reservedStock}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-base font-bold text-[#14213D] tabular-nums">
                            {avail.unitPrice > 0 ? formatFCFA(avail.unitPrice) : '—'}
                          </span>
                          <button
                            type="button"
                            disabled={!enough}
                            onClick={() => handleSelectStationForCheckout(selectedStation, cap)}
                            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] disabled:bg-[#CCCCCC] disabled:text-[#4A4A4A] disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                          >
                            {enough
                              ? 'Choisir cette offre'
                              : !avail.supportsOperation
                              ? 'Non éligible'
                              : 'Indisponible'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: RECEPTION (RETRAIT OU LIVRAISON PROPOSÉE) & PAIEMENT (§6.6, §6.7, §6.8) */}
      {(step === 'CHECKOUT' || step === 'FAILED') && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Block 1: Reception Mode — Retrait en station + Livraison à domicile explicitly proposed */}
            <section className="bg-white rounded-xl border border-[#14213D]/10 p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#14213D]">
                    2. Mode de réception proposé
                  </h1>
                  <p className="text-xs sm:text-sm text-[#4A4A4A] mt-0.5">
                    {selectedStation.name} · {quantity} × {CAPACITY_META[capacity].label} ·{' '}
                    {opCopy.shortLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocationExpanded(true);
                    setStep('BROWSE');
                  }}
                  className="text-xs font-semibold text-[#C85310] hover:underline cursor-pointer"
                >
                  Modifier l’adresse ({selectedAddress.quartier})
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {/* Retrait en station (MVP) */}
                <button
                  type="button"
                  onClick={() => setReceptionMode('PICKUP')}
                  className={`text-left bg-white rounded-xl overflow-hidden shadow-sm cursor-pointer border-2 flex flex-col transition-colors ${
                    activeReceptionMode === 'PICKUP'
                      ? 'border-[#F26B1D]'
                      : 'border-[#14213D]/15 hover:border-[#14213D]/30'
                  }`}
                >
                  <div className="aspect-[16/9] bg-[#F7F7F5] relative">
                    <img
                      src="/src/assets/images/service_mobile_money_pickup_1796953580451.jpg"
                      alt="Retrait en station avec code preuve"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C85310]">
                          <Store className="w-4 h-4" aria-hidden="true" />
                          <span>MVP Prioritaire</span>
                        </span>
                        {activeReceptionMode === 'PICKUP' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#168B55]">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>Sélectionné</span>
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-[#14213D]">
                        Retrait en station
                      </h2>
                      <p className="text-xs text-[#4A4A4A] leading-relaxed">
                        Présentez votre code preuve au guichet {selectedStation.name}. Prêt en ~10
                        minutes.
                      </p>
                    </div>
                    <p className="font-mono text-sm font-bold text-[#168B55]">0 FCFA</p>
                  </div>
                </button>

                {/* Livraison à domicile (P2 — toujours proposée clairement) */}
                <div
                  className={`rounded-xl overflow-hidden border-2 flex flex-col transition-colors ${
                    deliveryAllowed
                      ? activeReceptionMode === 'DELIVERY'
                        ? 'bg-white border-[#F26B1D] shadow-sm'
                        : 'bg-white border-[#14213D]/15 hover:border-[#14213D]/30'
                      : 'bg-[#F7F7F5] border-[#14213D]/15'
                  }`}
                >
                  <div className="aspect-[16/9] bg-[#EEF1F4] relative">
                    <img
                      src="/src/assets/images/service_adr_transport_1796953580369.jpg"
                      alt="Livraison à domicile encadrée (module conditionnel P2)"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${
                        deliveryAllowed ? '' : 'grayscale opacity-80'
                      }`}
                    />
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                          <Truck className="w-4 h-4" aria-hidden="true" />
                          <span>Livraison (P2)</span>
                        </span>
                        <ConditionalDeliveryText enabled={deliveryAllowed} />
                      </div>
                      <h2 className="text-base font-bold text-[#14213D]">
                        Livraison à domicile
                      </h2>
                      {deliveryAllowed ? (
                        <p className="text-xs text-[#4A4A4A] leading-relaxed">
                          Dispatch automatique vers un livreur agréé ADR à{' '}
                          <strong>{selectedAddress.quartier}</strong> ({selectedAddress.street}).
                          Frais répartis 70 % livreur / 30 % GAZ EXPRESS.
                        </p>
                      ) : (
                        <p className="text-xs text-[#4A4A4A] leading-relaxed">
                          Livraison proposée vers <strong>{selectedAddress.quartier}</strong> dès
                          activation P2 (véhicule ADR, assurance &amp; zone validés). Tarif estimatif{' '}
                          <span className="font-mono font-semibold text-[#14213D]">
                            {formatFCFA(estimatedZoneDeliveryFee)}
                          </span>{' '}
                          (exemple).
                        </p>
                      )}
                    </div>

                    {deliveryAllowed ? (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-sm font-bold text-[#14213D] tabular-nums">
                          {formatFCFA(estimatedZoneDeliveryFee)} (exemple)
                        </span>
                        <button
                          type="button"
                          onClick={() => setReceptionMode('DELIVERY')}
                          className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            activeReceptionMode === 'DELIVERY'
                              ? 'bg-[#168B55] text-white'
                              : 'bg-[#F26B1D] hover:bg-[#E85D1A] text-white'
                          }`}
                        >
                          {activeReceptionMode === 'DELIVERY'
                            ? 'Livraison sélectionnée'
                            : 'Choisir livraison'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-xs font-semibold text-[#4A4A4A] tabular-nums">
                          Zone {selectedStation.zone} : {formatFCFA(estimatedZoneDeliveryFee)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowDeliveryModal(true)}
                          className="min-h-[34px] text-xs font-semibold text-[#14213D] underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Voir prérequis P2</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {activeReceptionMode === 'DELIVERY' && (
                <div className="p-3.5 rounded-xl bg-[#E8F5ED] border border-[#168B55]/25 text-xs text-[#14213D] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Adresse de livraison confirmée :</strong> {selectedAddress.quartier},{' '}
                    {selectedAddress.street} ({selectedAddress.landmark})
                  </span>
                  <span className="font-mono font-semibold text-[#168B55]">
                    Dispatch automatique exclusif
                  </span>
                </div>
              )}
            </section>

            {/* Block 2: Mobile Money & Card Payment PSP */}
            <section className="bg-white rounded-xl border border-[#14213D]/10 p-6 sm:p-8 space-y-5 shadow-sm">
              <div>
                <h2 className="text-xl font-bold text-[#14213D]">Paiement sécurisé PSP</h2>
                <p className="text-xs sm:text-sm text-[#4A4A4A] mt-0.5">
                  Aucun paiement n’est considéré comme réussi avant vérification serveur auprès du
                  PSP.
                </p>
              </div>

              {priceChangedNotice !== null && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-[#FFF7E6] border border-[#F2A900]/45 text-sm text-[#14213D]"
                >
                  <p className="font-semibold">Tarif mis à jour par la station</p>
                  <p className="text-xs text-[#4A4A4A] mt-1">
                    Nouveau prix unitaire :{' '}
                    <strong className="font-mono text-[#14213D]">
                      {formatFCFA(priceChangedNotice)}
                    </strong>
                    . Vérifiez le nouveau total ci-contre puis reconfirmez le paiement.
                  </p>
                </div>
              )}

              {step === 'FAILED' && paymentError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="p-4 rounded-xl bg-[#FDECEC] border border-[#D62828]/30 flex items-start gap-3 text-sm text-[#D62828]"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Paiement non confirmé</p>
                    <p className="mt-0.5">{paymentError}</p>
                  </div>
                </div>
              )}

              <div className="space-y-3" role="radiogroup" aria-label="Moyen de paiement">
                {PAYMENT_OPTIONS.map((opt) => {
                  const selected = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`w-full text-left p-4 rounded-xl border-2 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#F26B1D] bg-[#F26B1D]/5'
                          : 'border-[#14213D]/12 hover:border-[#14213D]/30'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className="w-10 h-10 rounded-lg text-white font-bold text-xs flex items-center justify-center shrink-0"
                          style={{ backgroundColor: opt.accent }}
                        >
                          {opt.id}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-[#14213D]">{opt.name}</p>
                          <p className="text-xs text-[#4A4A4A]">{opt.subtitle}</p>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected
                            ? 'border-[#F26B1D] bg-[#F26B1D] text-white'
                            : 'border-[#CCCCCC]'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod !== 'CARD' && (
                <div>
                  <label
                    htmlFor="pay-phone"
                    className="block text-sm font-medium text-[#14213D] mb-1.5"
                  >
                    Numéro {paymentMethod} à débiter <span className="text-[#D62828]">*</span>
                  </label>
                  <input
                    id="pay-phone"
                    type="tel"
                    value={paymentPhone}
                    onChange={(e) => setPaymentPhone(e.target.value)}
                    className="w-full h-12 px-4 rounded-lg border border-[#CCCCCC] bg-white font-mono text-base text-[#14213D]"
                  />
                </div>
              )}

              <div className="space-y-2.5 pt-2 border-t border-[#14213D]/10">
                <label className="flex items-start gap-2.5 text-xs text-[#14213D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptConditions}
                    onChange={(e) => setAcceptConditions(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#F26B1D]"
                  />
                  <span>
                    J’accepte les conditions de la station (
                    {operation === 'FULL_BOTTLE_SALE'
                      ? 'achat d’une bouteille pleine sans remise de bouteille vide'
                      : operation === 'REFILL'
                      ? 'recharge par opérateur habilité uniquement'
                      : selectedStation.offers[capacity].conditions}
                    ) et le rappel d’opération ({opCopy.shortLabel}).{' '}
                    <span className="text-[#D62828]">*</span>
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-[#4A4A4A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                    className="w-4 h-4 accent-[#D62828]"
                  />
                  <span>Tester le scénario d’échec PSP (prototype)</span>
                </label>
              </div>
            </section>
          </div>

          {/* Right: Financial Engagement (§6.7 & §2.2 - NO station commission added) */}
          <aside className="lg:col-span-5 bg-white rounded-xl border border-[#14213D]/10 overflow-hidden shadow-sm lg:sticky lg:top-20">
            <div className="aspect-[16/7] bg-[#F7F7F5] relative">
              <img
                src="/src/assets/images/service_mobile_money_pickup_1796953580451.jpg"
                alt="Confirmation Mobile Money et code de retrait"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/80 via-[#14213D]/20 to-transparent" />
              <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-xs text-white">
                <span className="font-semibold">Vérification serveur PSP</span>
                <span className="font-mono">0 commission client</span>
              </div>
            </div>
            <div className="p-6 sm:p-8 space-y-5">
              <h2 className="text-lg font-bold text-[#14213D]">Récapitulatif financier</h2>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">Station</span>
                  <span className="font-semibold text-[#14213D] text-right">
                    {selectedStation.name}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">Opération</span>
                  <span className="font-semibold text-[#14213D] text-right">{opCopy.title}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">Mode réception</span>
                  <span className="font-semibold text-[#14213D] text-right">
                    {activeReceptionMode === 'DELIVERY'
                      ? 'Livraison à domicile'
                      : 'Retrait en station'}
                  </span>
                </div>
                {activeReceptionMode === 'DELIVERY' && (
                  <div className="flex justify-between gap-4 text-xs">
                    <span className="text-[#4A4A4A]">Adresse</span>
                    <span className="font-medium text-[#14213D] text-right">
                      {selectedAddress.quartier}, {selectedAddress.street}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">
                    Prix produit ({quantity} × {formatFCFA(selectedAvailability.unitPrice)})
                  </span>
                  <span className="font-mono font-semibold text-[#14213D] tabular-nums">
                    {formatFCFA(pricing.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">Frais de livraison</span>
                  <span
                    className={`font-mono tabular-nums ${
                      pricing.deliveryFee === 0 ? 'text-[#168B55] font-semibold' : 'text-[#14213D]'
                    }`}
                  >
                    {formatFCFA(pricing.deliveryFee)}
                  </span>
                </div>
                {deliverySplit && (
                  <p className="text-[11px] text-[#4A4A4A] bg-[#F7F7F5] rounded-lg px-3 py-2">
                    Partage frais de livraison uniquement : 70 % livreur (
                    {formatFCFA(deliverySplit.driverAmount)}) / 30 % GAZ EXPRESS (
                    {formatFCFA(deliverySplit.platformAmount)}).
                  </p>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-[#4A4A4A]">Autres frais client</span>
                  <span className="font-mono text-[#14213D] tabular-nums">
                    {formatFCFA(pricing.otherFees)}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#14213D]/15 flex items-baseline justify-between gap-4">
                <span className="text-base font-bold text-[#14213D]">Total avant paiement</span>
                <span className="font-mono text-2xl font-bold text-[#F26B1D] tabular-nums">
                  {formatFCFA(pricing.total)}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#FFF3E0] text-[#7A5300] text-xs leading-relaxed space-y-1">
                <p>
                  <strong>Rappel :</strong> {opCopy.bottleRequirement}
                </p>
                {operation === 'FULL_BOTTLE_SALE' && (
                  <p>
                    Le prix produit revient à la station ; aucune commission n’est ajoutée à votre
                    facture.
                  </p>
                )}
              </div>

              {!isOnline && (
                <div className="p-3 rounded-lg bg-[#FDECEC] text-[#D62828] text-xs font-medium flex items-center gap-2">
                  <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Hors ligne : paiement et réservation impossibles sans réponse serveur.</span>
                </div>
              )}

              <button
                type="button"
                disabled={
                  !isOnline ||
                  !acceptConditions ||
                  !selectedAvailability.available ||
                  selectedAvailability.stock < quantity
                }
                onClick={handlePaySubmit}
                className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] disabled:bg-[#CCCCCC] disabled:text-[#4A4A4A] disabled:cursor-not-allowed text-white font-semibold text-base transition-colors cursor-pointer"
              >
                {priceChangedNotice !== null
                  ? `Reconfirmer et payer ${formatFCFA(pricing.total)}`
                  : `Confirmer et payer ${formatFCFA(pricing.total)}`}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* PAYMENT PROCESSING */}
      {step === 'PROCESSING' && (
        <div className="max-w-lg mx-auto bg-white rounded-xl border border-[#14213D]/10 p-10 text-center space-y-5 shadow-sm">
          <Loader2 className="w-12 h-12 text-[#F26B1D] animate-spin mx-auto" aria-hidden="true" />
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#14213D]">
              Vérification serveur auprès de {paymentMethod}…
            </h1>
            <p className="text-sm text-[#4A4A4A]">
              Le serveur vérifie le stock disponible, capture l’instantané tarifaire et attend la
              confirmation PSP avant de réserver votre bouteille à {selectedStation.name}.
            </p>
          </div>
        </div>
      )}

      {/* STEP 3: CONFIRMATION & SUIVI (#GAZ + Direct Live Tracking) (§6.9) */}
      {step === 'SUCCESS' && completedOrder && (
        <div className="max-w-2xl mx-auto bg-white rounded-xl border border-[#168B55]/30 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#E8F5ED] text-[#168B55] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#14213D]">
                Paiement confirmé — Commande enregistrée
              </h1>
              <p className="text-sm text-[#4A4A4A] mt-1">
                Réf. {completedOrder.reference} · {completedOrder.stationName} ·{' '}
                {completedOrder.receptionMode === 'DELIVERY'
                  ? 'Livraison à domicile'
                  : 'Retrait en station'}
              </p>
            </div>
          </div>

          <div className="bg-[#14213D] text-white rounded-xl p-6 text-center space-y-3">
            <p className="text-xs text-white/75 uppercase tracking-wider">
              {completedOrder.receptionMode === 'DELIVERY'
                ? 'Code remise destinataire (ne jamais communiquer avant remise physique)'
                : 'Code à présenter au guichet station'}
            </p>
            <p
              data-testid="withdrawal-code"
              className="font-mono text-4xl font-bold tracking-wider text-white"
            >
              {completedOrder.receptionMode === 'DELIVERY'
                ? completedOrder.deliveryCode || completedOrder.withdrawalCode
                : completedOrder.withdrawalCode}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copier le code</span>
              </button>
              <button
                type="button"
                onClick={handleShareCode}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Partager</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 text-sm text-[#4A4A4A] bg-[#F7F7F5] rounded-xl p-4">
            <p className="font-semibold text-[#14213D]">Prochaines étapes :</p>
            <ol className="list-decimal pl-5 space-y-1">
              <li>Suivez l’évolution des statuts en temps réel depuis votre espace client.</li>
              {completedOrder.receptionMode === 'DELIVERY' ? (
                <li>
                  Le dispatch automatique propose la mission à un livreur éligible à la fois (aucun
                  GPS permanent requis).
                </li>
              ) : (
                <li>
                  Rendez-vous à {completedOrder.stationName} ({completedOrder.stationAddress}).
                </li>
              )}
              <li>
                {opCopy.requiresEmptyBottle
                  ? 'Présentez votre bouteille vide admissible et le code ' +
                    (completedOrder.receptionMode === 'DELIVERY'
                      ? completedOrder.deliveryCode || completedOrder.withdrawalCode
                      : completedOrder.withdrawalCode) +
                    '.'
                  : 'Présentez uniquement le code ' +
                    (completedOrder.receptionMode === 'DELIVERY'
                      ? completedOrder.deliveryCode || completedOrder.withdrawalCode
                      : completedOrder.withdrawalCode) +
                    ' (aucune bouteille vide requise).'}
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onTrackOrder(completedOrder.id)}
              className="flex-1 min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Suivre ma commande en temps réel</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[48px] px-5 py-3 rounded-lg border border-[#14213D]/20 text-[#14213D] font-semibold text-sm cursor-pointer"
            >
              Accueil
            </button>
          </div>
        </div>
      )}

      {/* Conditional Delivery Regulatory Modal */}
      {showDeliveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-modal-title"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-4">
              <h2 id="delivery-modal-title" className="text-lg font-bold text-[#14213D]">
                Livraison à domicile — module conditionnel
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre"
                onClick={() => setShowDeliveryModal(false)}
                className="w-9 h-9 rounded-lg hover:bg-[#F7F7F5] flex items-center justify-center text-[#4A4A4A] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm text-[#4A4A4A] leading-relaxed">
              Conformément aux exigences réglementaires et de sécurité GPL, la livraison reste
              désactivée tant que ces prérequis ne sont pas validés par zone et par station :
            </p>
            <ul className="space-y-2 text-sm text-[#14213D] list-disc pl-5">
              <li>Validation officielle des véhicules et équipements autorisés (ADR)</li>
              <li>Assurance responsabilité civile et marchandise spécialisée</li>
              <li>Livreurs certifiés aux consignes de sécurité GPL</li>
              <li>Activation par le Super Admin et par la station partenaire</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowDeliveryModal(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#14213D] text-white text-sm font-semibold cursor-pointer"
            >
              Compris, poursuivre en retrait station
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
