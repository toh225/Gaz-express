export type OperationType = 'EXCHANGE' | 'FULL_BOTTLE_SALE' | 'REFILL';

export type BottleCapacity = '6kg' | '12kg' | '13kg' | '50kg';

export type ReceptionMode = 'PICKUP' | 'DELIVERY';

export type PaymentMethod = 'MOOV' | 'MTN' | 'WAVE' | 'CARD';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_FAILED'
  | 'CONFIRMED'
  | 'STATION_ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'IN_DELIVERY'
  | 'COMPLETED'
  | 'REFUSED'
  | 'CANCELLED'
  | 'INCIDENT';

export type PaymentRecordStatus =
  | 'TO_INITIATE'
  | 'PENDING'
  | 'CONFIRMED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'TO_RECONCILE';

export type DeliveryStatus =
  | 'SEARCHING'
  | 'PROPOSED'
  | 'ASSIGNED'
  | 'EN_ROUTE_STATION'
  | 'ARRIVED_STATION'
  | 'PICKED_UP'
  | 'EN_ROUTE_CLIENT'
  | 'ARRIVED_CLIENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'INCIDENT';

export type StockStatus = 'AVAILABLE' | 'LOW' | 'UNAVAILABLE' | 'RESERVED' | 'STALE';

export type StationValidationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export interface StockMovement {
  id: string;
  timestamp: string;
  capacity: BottleCapacity;
  deltaPhysical: number;
  reason: string;
  actor: string;
}

export interface StationOffer {
  capacity: BottleCapacity;
  label: string;
  active: boolean;
  exchangePrice: number;
  fullBottlePrice: number;
  refillPrice?: number;
  consigneDeposit: number;
  physicalStock: number;
  reservedStock: number;
  /** Computed available = Math.max(0, physicalStock - reservedStock) */
  stock: number;
  lowThreshold: number;
  operations: OperationType[];
  conditions: string;
}

export interface StationTeamMember {
  id: string;
  name: string;
  phone: string;
  role: 'GERANT' | 'OPERATEUR' | 'CAISSIER';
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  notifyOrders: boolean;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface DriverGpsSnapshot {
  lat: number;
  lng: number;
  headingDeg: number;
  speedKmh: number;
  accuracyMeters?: number;
  remainingDistanceKm: number;
  etaMinutes: number;
  progressPct: number;
  updatedAt: string;
  source: 'GPS_DEVICE' | 'DRIVER_APP' | 'TELEMETRY';
}

export interface Station {
  id: string;
  name: string;
  quartier: string;
  zone: string;
  address: string;
  landmark: string;
  phone: string;
  hours: string;
  distanceKm: number;
  verified: boolean;
  validationStatus: StationValidationStatus;
  validationComment?: string;
  refillAuthorized: boolean;
  deliveryEnabled: boolean;
  updatedMinutesAgo: number;
  imageUrl: string;
  mapCoords: { x: number; y: number };
  geo: GeoPoint;
  offers: Record<BottleCapacity, StationOffer>;
  movements: StockMovement[];
  team: StationTeamMember[];
}

export interface CommissionSnapshot {
  conventionId: string;
  stationId: string;
  ratePct: number;
  isNegotiationHypothesis: boolean;
  assietteType: 'FULL_BOTTLE_SALE_PRODUCT' | 'ALL_OPERATIONS_PRODUCT';
  assietteAmount: number;
  commissionAmount: number;
  stationNetAmount: number;
  capturedAt: string;
}

export interface DeliverySplitSnapshot {
  deliveryFee: number;
  driverSharePct: 70;
  platformSharePct: 30;
  driverAmount: number;
  platformAmount: number;
}

export interface StationConvention {
  id: string;
  stationId: string;
  stationName: string;
  ratePct: number;
  isHypothesis: boolean;
  assiette: 'FULL_BOTTLE_SALE_PRODUCT' | 'ALL_OPERATIONS_PRODUCT';
  effectiveFrom: string;
  status: 'NONE' | 'ACTIVE' | 'EXPIRED' | 'DISPUTE';
  settledAmount: number;
  disputedAmount: number;
}

export interface ZoneConfig {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE' | 'INCOMPLETE';
  allowedCapacities: BottleCapacity[];
  deliveryModuleEnabled: boolean;
  estimatedDeliveryFee: number;
  driverOfferTimeoutSec: number;
}

export interface OrderTimelineEvent {
  id: string;
  status: OrderStatus;
  title: string;
  description: string;
  timestamp: string;
  actor: 'CLIENT' | 'PSP' | 'STATION' | 'DRIVER' | 'ADMIN' | 'SYSTEM';
}

export interface Order {
  id: string;
  reference: string;
  withdrawalCode: string;
  deliveryCode?: string;
  withdrawalAttempts: number;
  createdAt: string;
  updatedAt: string;
  stationId: string;
  stationName: string;
  stationAddress: string;
  stationPhone: string;
  operation: OperationType;
  capacity: BottleCapacity;
  quantity: number;
  unitPrice: number;
  /** Product price (unitPrice * quantity). For FULL_BOTTLE_SALE this belongs to the station. */
  subtotal: number;
  /** Explicit non-commission client fee (0 FCFA by default in MVP). Never station commission. */
  otherFees: number;
  /** Conditional delivery fee (0 FCFA for pickup). Split 70% driver / 30% GAZ EXPRESS if active. */
  deliveryFee: number;
  /** Total paid by client = subtotal + deliveryFee + otherFees */
  total: number;
  /** Immutable snapshot of station commission (borne by station, never added to client invoice) */
  commissionSnapshot: CommissionSnapshot;
  deliverySplit?: DeliverySplitSnapshot;
  receptionMode: ReceptionMode;
  paymentMethod: PaymentMethod;
  paymentPhone: string;
  paymentStatus: PaymentRecordStatus;
  pspReference: string;
  status: OrderStatus;
  refusalReason?: string;
  cancellationReason?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerGeo?: GeoPoint;
  estimatedReadyMinutes: number;
  timeline: OrderTimelineEvent[];
}

export interface DeliveryMission {
  id: string;
  reference: string;
  orderId: string;
  orderReference: string;
  stationId: string;
  stationName: string;
  stationAddress: string;
  stationGeo?: GeoPoint;
  destinationAddress: string;
  destinationZone: string;
  destinationGeo?: GeoPoint;
  customerName: string;
  capacity: BottleCapacity;
  quantity: number;
  distanceIndicativeKm: number;
  deliveryFee: number;
  driverShare70: number;
  platformShare30: number;
  assignedDriverId?: string;
  assignedDriverName?: string;
  driverVehicleLabel?: string;
  driverPlateNumber?: string;
  driverPhone?: string;
  driverGeo?: DriverGpsSnapshot;
  gpsSimulationActive?: boolean;
  candidateDriverIds: string[];
  offerExpiresAt?: number;
  offerTimeoutSec: number;
  pickupCode: string;
  deliveryCode: string;
  deliveryCodeAttempts: number;
  status: DeliveryStatus;
  offerHistory: { driverId: string; driverName: string; outcome: 'PROPOSED' | 'ACCEPTED' | 'REFUSED' | 'EXPIRED'; at: string }[];
  incidentReason?: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  createdAt: string;
  orderId?: string;
  orderReference?: string;
  category:
    | 'RUPTURE_STOCK'
    | 'PAIEMENT_PSP'
    | 'SECURITE_GPL'
    | 'LIVRAISON_ABSENCE'
    | 'LITIGE_REMISE'
    | 'AUTRE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  author: string;
  authorRole: UserRole | 'SYSTEM';
  description: string;
  assignee: string;
  status: 'NEW' | 'IN_PROGRESS' | 'WAITING' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
  internalComment?: string;
  closureReason?: string;
}

export interface AppNotification {
  id: string;
  type: 'SUCCESS' | 'PAYMENT' | 'READY' | 'FAILED' | 'INFO';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  orderId?: string;
}

export interface FavoriteAddress {
  id: string;
  label: string;
  quartier: string;
  street: string;
  landmark: string;
  complement?: string;
  isDefault?: boolean;
}

export interface SavedPaymentMethod {
  id: string;
  provider: PaymentMethod;
  label: string;
  accountMasked: string;
  isDefault?: boolean;
}

export interface UserProfile {
  name: string;
  phone: string;
  email: string;
  authenticated: boolean;
  notificationsSms: boolean;
  notificationsPush: boolean;
}

export type UserRole = 'CLIENT' | 'STATION' | 'DRIVER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'PENDING_ADR' | 'SUSPENDED' | 'UNVERIFIED' | 'EXPIRED' | 'REJECTED';
export type VehicleType = 'TRICYCLE_VENTILE' | 'FOURGONNETTE_ADR' | 'MOTO_CARGO';

export interface DriverDetails {
  applicationRef: string;
  vehicleType: VehicleType;
  plateNumber: string;
  licenseNumber: string;
  capacities: BottleCapacity[];
  hasInsurance: boolean;
  hasSafetyKit: boolean;
  hasTraining?: boolean;
  documentsExpiry?: string;
  availableForDispatch?: boolean;
}

export interface PlatformUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  adminSubRole?: 'SUPER_ADMIN' | 'OPS_DISPATCH' | 'FINANCE' | 'SUPPORT';
  zone: string;
  status: AccountStatus;
  statusReason?: string;
  ordersCount: number;
  lastActive: string;
  driverDetails?: DriverDetails;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole | 'SYSTEM' | 'PSP';
  action: string;
  target: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  financialImpact?: boolean;
}

export interface PlatformSettings {
  globalDeliveryModuleEnabled: boolean;
  driverOfferTimeoutSec: number;
  maxCodeAttempts: number;
  reservationTtlMinutes: number;
}

export interface ServerStateSnapshot {
  stations: Station[];
  orders: Order[];
  notifications: AppNotification[];
  users: PlatformUser[];
  auditLogs: AuditLogEntry[];
  conventions: StationConvention[];
  zones: ZoneConfig[];
  incidents: Incident[];
  missions: DeliveryMission[];
  settings: PlatformSettings;
}

export type WsServerEvent =
  | { type: 'init'; payload: ServerStateSnapshot }
  | { type: 'order:created'; payload: { order: Order } }
  | { type: 'order:updated'; payload: { order: Order } }
  | { type: 'station:updated'; payload: { station: Station } }
  | { type: 'user:created'; payload: { user: PlatformUser } }
  | { type: 'user:updated'; payload: { user: PlatformUser } }
  | { type: 'audit:created'; payload: { entry: AuditLogEntry } }
  | { type: 'notification:created'; payload: { notification: AppNotification } }
  | { type: 'notifications:read' }
  | { type: 'convention:updated'; payload: { convention: StationConvention } }
  | { type: 'zone:updated'; payload: { zone: ZoneConfig } }
  | { type: 'incident:created'; payload: { incident: Incident } }
  | { type: 'incident:updated'; payload: { incident: Incident } }
  | { type: 'mission:created'; payload: { mission: DeliveryMission } }
  | { type: 'mission:updated'; payload: { mission: DeliveryMission } }
  | { type: 'settings:updated'; payload: { settings: PlatformSettings } };
