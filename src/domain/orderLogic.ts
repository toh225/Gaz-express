import type {
  BottleCapacity,
  CommissionSnapshot,
  DeliverySplitSnapshot,
  OperationType,
  OrderStatus,
  PaymentRecordStatus,
  ReceptionMode,
  Station,
  StationConvention,
  StockStatus,
} from '../types/gaz';

export const CAPACITY_META: Record<
  BottleCapacity,
  { label: string; shortLabel: string; usageHint: string }
> = {
  '6kg': {
    label: 'Bouteille 6 kg (exemple)',
    shortLabel: '6 kg',
    usageHint: 'Ménage 1–3 personnes · format à confirmer',
  },
  '12kg': {
    label: 'Bouteille 12 kg (exemple)',
    shortLabel: '12 kg',
    usageHint: 'Standard cuisine familiale · format à confirmer',
  },
  '13kg': {
    label: 'Bouteille 13 kg (exemple)',
    shortLabel: '13 kg',
    usageHint: 'Grande autonomie foyer · format à confirmer',
  },
  '50kg': {
    label: 'Bouteille 50 kg (exemple)',
    shortLabel: '50 kg',
    usageHint: 'Usage professionnel · format à confirmer',
  },
};

export function formatFCFA(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return `${formatted}\u00A0FCFA`;
}

export function normalizeBeninPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('229')) {
    return digits.slice(3);
  }
  return digits;
}

export function isValidBeninPhone(raw: string): boolean {
  const local = normalizeBeninPhone(raw);
  return local.length >= 8 && local.length <= 10;
}

export function formatBeninPhoneDisplay(raw: string): string {
  const local = normalizeBeninPhone(raw);
  if (!local) return '+229';
  const groups = local.match(/.{1,2}/g) ?? [local];
  return `+229 ${groups.join(' ')}`;
}

export function getOperationCopy(operation: OperationType): {
  title: string;
  shortLabel: string;
  bottleRequirement: string;
  requiresEmptyBottle: boolean;
} {
  if (operation === 'EXCHANGE') {
    return {
      title: 'Échange vide contre pleine',
      shortLabel: 'Échange vide/pleine',
      bottleRequirement:
        'Remettez une bouteille vide admissible et compatible selon les conditions de la station.',
      requiresEmptyBottle: true,
    };
  }
  if (operation === 'REFILL') {
    return {
      title: 'Recharge / remplissage (opérateur habilité)',
      shortLabel: 'Recharge / remplissage',
      bottleRequirement:
        'Opération réalisée uniquement par une station opérateur habilitée. GAZ EXPRESS ne remplit pas les bouteilles.',
      requiresEmptyBottle: true,
    };
  }
  return {
    title: 'Achat d’une bouteille pleine sans échange',
    shortLabel: 'Achat sans échange',
    bottleRequirement:
      'Aucune bouteille vide à fournir. Vous achetez une bouteille pleine selon les conditions de la station.',
    requiresEmptyBottle: false,
  };
}

export function computeAvailableStock(physicalStock: number, reservedStock: number): number {
  return Math.max(0, Math.trunc(physicalStock) - Math.max(0, Math.trunc(reservedStock)));
}

export function getStockStatus(
  availableStock: number,
  options?: { reservedStock?: number; lowThreshold?: number; updatedMinutesAgo?: number },
): StockStatus {
  const lowThreshold = options?.lowThreshold ?? 4;
  if (typeof options?.updatedMinutesAgo === 'number' && options.updatedMinutesAgo >= 120) {
    return 'STALE';
  }
  if (availableStock <= 0) {
    if ((options?.reservedStock ?? 0) > 0) return 'RESERVED';
    return 'UNAVAILABLE';
  }
  if (availableStock <= lowThreshold) return 'LOW';
  return 'AVAILABLE';
}

export function getStockStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Disponible';
    case 'LOW':
      return 'Stock faible';
    case 'UNAVAILABLE':
      return 'Nul / Indisponible';
    case 'RESERVED':
      return 'Réservé';
    case 'STALE':
      return 'Mise à jour ancienne';
  }
}

export function getStationOfferPrice(
  station: Station,
  capacity: BottleCapacity,
  operation: OperationType,
): number {
  const offer = station.offers[capacity];
  if (!offer) return 0;
  if (operation === 'FULL_BOTTLE_SALE') {
    return offer.fullBottlePrice;
  }
  if (operation === 'REFILL') {
    return offer.refillPrice ?? offer.exchangePrice;
  }
  return offer.exchangePrice;
}

export function getCapacityAvailability(
  station: Station,
  capacity: BottleCapacity,
  operation: OperationType,
): {
  available: boolean;
  stock: number;
  physicalStock: number;
  reservedStock: number;
  status: StockStatus;
  unitPrice: number;
  supportsOperation: boolean;
  isStale: boolean;
} {
  const offer = station.offers[capacity];
  if (!offer || !offer.active || !station.verified) {
    return {
      available: false,
      stock: 0,
      physicalStock: offer?.physicalStock ?? 0,
      reservedStock: offer?.reservedStock ?? 0,
      status: 'UNAVAILABLE',
      unitPrice: 0,
      supportsOperation: false,
      isStale: false,
    };
  }
  const supportsOperation =
    offer.operations.includes(operation) &&
    (operation !== 'REFILL' || station.refillAuthorized);

  const availableQty = computeAvailableStock(offer.physicalStock, offer.reservedStock);
  const isStale = station.updatedMinutesAgo >= 120;
  const status = supportsOperation
    ? getStockStatus(availableQty, {
        reservedStock: offer.reservedStock,
        lowThreshold: offer.lowThreshold,
        updatedMinutesAgo: station.updatedMinutesAgo,
      })
    : 'UNAVAILABLE';
  const unitPrice = getStationOfferPrice(station, capacity, operation);
  return {
    available: supportsOperation && availableQty > 0,
    stock: availableQty,
    physicalStock: offer.physicalStock,
    reservedStock: offer.reservedStock,
    status,
    unitPrice,
    supportsOperation,
    isStale,
  };
}

/**
 * Cahier des charges §2.2 & §18:
 * - Le récapitulatif affiche prix produit, frais de livraison éventuels, autres frais distincts et total avant paiement.
 * - Pour FULL_BOTTLE_SALE, le prix produit revient à la station.
 * - La commission éventuelle est supportée par la station et n'est JAMAIS ajoutée à la facture client.
 */
export function calculateOrderPricing(params: {
  unitPrice: number;
  quantity: number;
  receptionMode: ReceptionMode;
  deliveryFee?: number;
  otherFees?: number;
}): {
  subtotal: number;
  deliveryFee: number;
  otherFees: number;
  total: number;
} {
  const qty = Math.max(1, Math.floor(params.quantity));
  const subtotal = Math.max(0, Math.round(params.unitPrice * qty));
  const deliveryFee =
    params.receptionMode === 'DELIVERY' ? Math.max(0, Math.round(params.deliveryFee ?? 0)) : 0;
  const otherFees = Math.max(0, Math.round(params.otherFees ?? 0));
  const total = subtotal + deliveryFee + otherFees;
  return {
    subtotal,
    deliveryFee,
    otherFees,
    total,
  };
}

/**
 * Cahier des charges §2.2 & §9.8:
 * - Taux négocié station par station (3 % est une hypothèse de négociation, pas un taux définitif).
 * - Assiette et taux enregistrés par vente sous forme d'instantané non modifiable.
 * - Commission supportée par la station (déduite du reversement station, jamais facturée au client).
 */
export function createCommissionSnapshot(params: {
  stationId: string;
  operation: OperationType;
  subtotal: number;
  convention?: StationConvention;
  capturedAt?: string;
}): CommissionSnapshot {
  const conv = params.convention;
  const ratePct = conv && conv.status === 'ACTIVE' ? conv.ratePct : 3;
  const isHypothesis = conv ? conv.isHypothesis : true;
  const assietteType = conv?.assiette ?? 'FULL_BOTTLE_SALE_PRODUCT';

  const eligible =
    assietteType === 'ALL_OPERATIONS_PRODUCT' || params.operation === 'FULL_BOTTLE_SALE';
  const assietteAmount = eligible ? Math.max(0, Math.round(params.subtotal)) : 0;
  const commissionAmount = eligible
    ? Math.round((assietteAmount * ratePct) / 100)
    : 0;
  const stationNetAmount = Math.max(0, params.subtotal - commissionAmount);

  return {
    conventionId: conv?.id ?? `conv-default-${params.stationId}`,
    stationId: params.stationId,
    ratePct,
    isNegotiationHypothesis: isHypothesis,
    assietteType,
    assietteAmount,
    commissionAmount,
    stationNetAmount,
    capturedAt: params.capturedAt ?? new Date().toISOString(),
  };
}

/**
 * Cahier des charges §2.2 & §18:
 * - Si livraison autorisée : frais répartis 70 % livreur / 30 % GAZ EXPRESS.
 * - Cette clé ne s'applique jamais au prix de la bouteille.
 */
export function calculateDeliverySplit(deliveryFee: number): DeliverySplitSnapshot {
  const safeFee = Math.max(0, Math.round(deliveryFee));
  const driverAmount = Math.round(safeFee * 0.7);
  const platformAmount = safeFee - driverAmount;
  return {
    deliveryFee: safeFee,
    driverSharePct: 70,
    platformSharePct: 30,
    driverAmount,
    platformAmount,
  };
}

export interface StationFilterOptions {
  capacity: BottleCapacity;
  operation: OperationType;
  minQuantity?: number;
  onlyAvailable?: boolean;
  maxDistanceKm?: number;
  sortBy?: 'distance' | 'price' | 'stock';
  searchQuery?: string;
  zone?: string;
}

export function filterAndSortStations(
  stations: Station[],
  options: StationFilterOptions,
): Station[] {
  const query = (options.searchQuery ?? '').trim().toLowerCase();
  const minQty = Math.max(1, Math.floor(options.minQuantity ?? 1));

  const filtered = stations.filter((station) => {
    const avail = getCapacityAvailability(station, options.capacity, options.operation);
    if (!avail.supportsOperation && options.onlyAvailable) {
      return false;
    }
    if (options.onlyAvailable && (!avail.available || avail.stock < minQty)) {
      return false;
    }
    if (options.zone && options.zone !== 'ALL' && station.zone !== options.zone) {
      return false;
    }
    if (
      typeof options.maxDistanceKm === 'number' &&
      station.distanceKm > options.maxDistanceKm
    ) {
      return false;
    }
    if (query) {
      const hay = `${station.name} ${station.quartier} ${station.address} ${station.zone}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const sortBy = options.sortBy ?? 'distance';
  return [...filtered].sort((a, b) => {
    const availA = getCapacityAvailability(a, options.capacity, options.operation);
    const availB = getCapacityAvailability(b, options.capacity, options.operation);
    const okA = availA.available && availA.stock >= minQty;
    const okB = availB.available && availB.stock >= minQty;
    if (okA !== okB) {
      return okA ? -1 : 1;
    }
    if (sortBy === 'price') {
      return availA.unitPrice - availB.unitPrice;
    }
    if (sortBy === 'stock') {
      return availB.stock - availA.stock;
    }
    return a.distanceKm - b.distanceKm;
  });
}

export function canAdvanceOrderStatus(
  current: OrderStatus,
  receptionMode: ReceptionMode = 'PICKUP',
): OrderStatus | null {
  switch (current) {
    case 'CONFIRMED':
      return 'STATION_ACCEPTED';
    case 'STATION_ACCEPTED':
      return 'PREPARING';
    case 'PREPARING':
      return 'READY_FOR_PICKUP';
    case 'READY_FOR_PICKUP':
      return receptionMode === 'DELIVERY' ? 'IN_DELIVERY' : 'COMPLETED';
    case 'IN_DELIVERY':
      return 'COMPLETED';
    default:
      return null;
  }
}

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'Créée / attente paiement';
    case 'PAYMENT_FAILED':
      return 'Paiement échoué';
    case 'CONFIRMED':
      return 'Payée & confirmée';
    case 'STATION_ACCEPTED':
      return 'Acceptée station';
    case 'PREPARING':
      return 'Préparation';
    case 'READY_FOR_PICKUP':
      return 'Prête retrait';
    case 'IN_DELIVERY':
      return 'Livraison en cours';
    case 'COMPLETED':
      return 'Terminée';
    case 'REFUSED':
      return 'Refusée station';
    case 'CANCELLED':
      return 'Annulée';
    case 'INCIDENT':
      return 'Incident';
  }
}

export function getPaymentRecordStatusLabel(status: PaymentRecordStatus): string {
  switch (status) {
    case 'TO_INITIATE':
      return 'À initier';
    case 'PENDING':
      return 'En attente';
    case 'CONFIRMED':
      return 'Confirmé serveur';
    case 'FAILED':
      return 'Échoué';
    case 'CANCELLED':
      return 'Annulé';
    case 'REFUNDED':
      return 'Remboursé';
    case 'TO_RECONCILE':
      return 'À rapprocher';
  }
}

export function getNextStatusActionLabel(next: OrderStatus | null): string | null {
  switch (next) {
    case 'STATION_ACCEPTED':
      return 'Accepter la commande';
    case 'PREPARING':
      return 'Passer en préparation';
    case 'READY_FOR_PICKUP':
      return 'Marquer prête pour retrait';
    case 'IN_DELIVERY':
      return 'Remettre au livreur';
    case 'COMPLETED':
      return 'Valider la remise client';
    default:
      return null;
  }
}

export function generateWithdrawalCode(seedNumber?: number): string {
  const num =
    typeof seedNumber === 'number'
      ? (Math.abs(Math.floor(seedNumber)) % 9000) + 1000
      : Math.floor(1000 + Math.random() * 9000);
  return `#GAZ-${num}`;
}
