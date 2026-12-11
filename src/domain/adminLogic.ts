import type {
  BottleCapacity,
  Incident,
  Order,
  OrderStatus,
  Station,
} from '../types/gaz';
import { getOperationCopy, getOrderStatusLabel } from './orderLogic';

const PAID_STATUSES: OrderStatus[] = [
  'CONFIRMED',
  'STATION_ACCEPTED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'IN_DELIVERY',
  'COMPLETED',
];

const ACTIVE_STATUSES: OrderStatus[] = [
  'CONFIRMED',
  'STATION_ACCEPTED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'IN_DELIVERY',
];

const CAPACITIES: BottleCapacity[] = ['6kg', '12kg', '13kg', '50kg'];

export interface AdminKpis {
  totalRevenueFCFA: number;
  totalStationDueFCFA: number;
  totalCommissionsFCFA: number;
  totalDeliveryFeesFCFA: number;
  totalDriverShare70FCFA: number;
  totalPlatformDelivery30FCFA: number;
  paidOrdersCount: number;
  activeOrdersCount: number;
  failedOrPendingCount: number;
  paymentSuccessRatePct: number;
  totalPhysicalStock: number;
  totalReservedStock: number;
  totalAvailableStock: number;
  stockAlertCount: number;
  staleStationsCount: number;
  openIncidentsCount: number;
}

export function computeAdminKpis(
  orders: Order[],
  stations: Station[],
  incidents: Incident[] = [],
): AdminKpis {
  const paidOrders = orders.filter((o) => PAID_STATUSES.includes(o.status));
  const activeOrders = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const failedOrPending = orders.filter(
    (o) => o.status === 'PAYMENT_FAILED' || o.status === 'PENDING_PAYMENT',
  );
  const nonCancelled = orders.filter(
    (o) => o.status !== 'CANCELLED' && o.status !== 'REFUSED',
  );

  const totalRevenueFCFA = paidOrders.reduce((acc, o) => acc + o.total, 0);
  const totalCommissionsFCFA = paidOrders.reduce(
    (acc, o) => acc + (o.commissionSnapshot?.commissionAmount ?? 0),
    0,
  );
  const totalStationDueFCFA = paidOrders.reduce(
    (acc, o) => acc + (o.commissionSnapshot?.stationNetAmount ?? o.subtotal),
    0,
  );
  const totalDeliveryFeesFCFA = paidOrders.reduce((acc, o) => acc + o.deliveryFee, 0);
  const totalDriverShare70FCFA = paidOrders.reduce(
    (acc, o) => acc + (o.deliverySplit?.driverAmount ?? 0),
    0,
  );
  const totalPlatformDelivery30FCFA = paidOrders.reduce(
    (acc, o) => acc + (o.deliverySplit?.platformAmount ?? 0),
    0,
  );

  const paymentSuccessRatePct =
    nonCancelled.length > 0
      ? Math.round((paidOrders.length / nonCancelled.length) * 100)
      : 100;

  let totalPhysicalStock = 0;
  let totalReservedStock = 0;
  let totalAvailableStock = 0;
  let stockAlertCount = 0;
  let staleStationsCount = 0;

  for (const station of stations) {
    if (station.updatedMinutesAgo >= 120) staleStationsCount += 1;
    for (const cap of CAPACITIES) {
      const offer = station.offers[cap];
      if (!offer) continue;
      totalPhysicalStock += offer.physicalStock;
      totalReservedStock += offer.reservedStock;
      totalAvailableStock += offer.stock;
      if (offer.stock <= offer.lowThreshold) {
        stockAlertCount += 1;
      }
    }
  }

  const openIncidentsCount = incidents.filter(
    (i) => i.status !== 'RESOLVED' && i.status !== 'CLOSED',
  ).length;

  return {
    totalRevenueFCFA,
    totalStationDueFCFA,
    totalCommissionsFCFA,
    totalDeliveryFeesFCFA,
    totalDriverShare70FCFA,
    totalPlatformDelivery30FCFA,
    paidOrdersCount: paidOrders.length,
    activeOrdersCount: activeOrders.length,
    failedOrPendingCount: failedOrPending.length,
    paymentSuccessRatePct,
    totalPhysicalStock,
    totalReservedStock,
    totalAvailableStock,
    stockAlertCount,
    staleStationsCount,
    openIncidentsCount,
  };
}

export interface StationRevenueSummary {
  stationId: string;
  stationName: string;
  quartier: string;
  verified: boolean;
  deliveryEnabled: boolean;
  ordersCount: number;
  revenueFCFA: number;
  stationNetFCFA: number;
  commissionsFCFA: number;
  totalStock: number;
  reservedStock: number;
  lowOrEmptySlots: number;
}

export function buildStationRevenueSummaries(
  orders: Order[],
  stations: Station[],
): StationRevenueSummary[] {
  return stations.map((station) => {
    const stationPaid = orders.filter(
      (o) => o.stationId === station.id && PAID_STATUSES.includes(o.status),
    );
    const totalStock = CAPACITIES.reduce(
      (sum, cap) => sum + (station.offers[cap]?.stock ?? 0),
      0,
    );
    const reservedStock = CAPACITIES.reduce(
      (sum, cap) => sum + (station.offers[cap]?.reservedStock ?? 0),
      0,
    );
    const lowOrEmptySlots = CAPACITIES.filter(
      (cap) => (station.offers[cap]?.stock ?? 0) <= (station.offers[cap]?.lowThreshold ?? 4),
    ).length;

    return {
      stationId: station.id,
      stationName: station.name,
      quartier: station.quartier,
      verified: station.verified,
      deliveryEnabled: station.deliveryEnabled,
      ordersCount: stationPaid.length,
      revenueFCFA: stationPaid.reduce((sum, o) => sum + o.total, 0),
      stationNetFCFA: stationPaid.reduce(
        (sum, o) => sum + (o.commissionSnapshot?.stationNetAmount ?? o.subtotal),
        0,
      ),
      commissionsFCFA: stationPaid.reduce(
        (sum, o) => sum + (o.commissionSnapshot?.commissionAmount ?? 0),
        0,
      ),
      totalStock,
      reservedStock,
      lowOrEmptySlots,
    };
  });
}

export function filterAdminOrders(
  orders: Order[],
  filters: { search?: string; status?: OrderStatus | 'ALL'; stationId?: string | 'ALL' },
): Order[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  return orders.filter((order) => {
    if (filters.status && filters.status !== 'ALL' && order.status !== filters.status) {
      return false;
    }
    if (filters.stationId && filters.stationId !== 'ALL' && order.stationId !== filters.stationId) {
      return false;
    }
    if (q) {
      const hay = `${order.reference} ${order.withdrawalCode} ${order.customerName} ${order.stationName} ${order.paymentMethod} ${order.pspReference}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildAuditCsv(orders: Order[]): string {
  const headers = [
    'Reference',
    'CodeRetrait',
    'Client',
    'Station',
    'Operation',
    'Capacite',
    'Quantite',
    'PrixProduitFCFA',
    'FraisLivraisonFCFA',
    'TotalClientFCFA',
    'CommissionStationFCFA',
    'NetStationFCFA',
    'Paiement',
    'Statut',
  ];
  const rows = orders.map((o) => [
    o.reference,
    o.withdrawalCode,
    `"${o.customerName.replace(/"/g, '""')}"`,
    `"${o.stationName.replace(/"/g, '""')}"`,
    `"${getOperationCopy(o.operation).shortLabel}"`,
    o.capacity,
    String(o.quantity),
    String(o.subtotal),
    String(o.deliveryFee),
    String(o.total),
    String(o.commissionSnapshot?.commissionAmount ?? 0),
    String(o.commissionSnapshot?.stationNetAmount ?? o.subtotal),
    o.paymentMethod,
    `"${getOrderStatusLabel(o.status)}"`,
  ]);
  return [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
}
