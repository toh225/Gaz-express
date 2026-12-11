import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CONVENTIONS,
  INITIAL_INCIDENTS,
  INITIAL_MISSIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_PLATFORM_USERS,
  INITIAL_STATIONS,
  INITIAL_ZONES,
} from './src/data/seed';
import {
  calculateDeliverySplit,
  calculateOrderPricing,
  canAdvanceOrderStatus,
  computeAvailableStock,
  createCommissionSnapshot,
  formatFCFA,
  generateWithdrawalCode,
  getCapacityAvailability,
  getOrderStatusLabel,
} from './src/domain/orderLogic';
import {
  generateDriverApplicationRef,
  getVehicleTypeLabel,
  validateDriverApplication,
  verifyDeliveryProofCode,
  type DriverRegistrationInput,
} from './src/domain/driverLogic';
import type {
  AccountStatus,
  AppNotification,
  AuditLogEntry,
  BottleCapacity,
  DeliveryMission,
  Incident,
  OperationType,
  Order,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  PlatformUser,
  ReceptionMode,
  Station,
  StationConvention,
  StationTeamMember,
  StationValidationStatus,
  WsServerEvent,
  ZoneConfig,
} from './src/types/gaz';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Authoritative server-side prototype state
let stations: Station[] = structuredClone(INITIAL_STATIONS);
let orders: Order[] = structuredClone(INITIAL_ORDERS);
let notifications: AppNotification[] = structuredClone(INITIAL_NOTIFICATIONS);
let users: PlatformUser[] = structuredClone(INITIAL_PLATFORM_USERS);
let auditLogs: AuditLogEntry[] = structuredClone(INITIAL_AUDIT_LOGS);
let conventions: StationConvention[] = structuredClone(INITIAL_CONVENTIONS);
let zones: ZoneConfig[] = structuredClone(INITIAL_ZONES);
let incidents: Incident[] = structuredClone(INITIAL_INCIDENTS);
let missions: DeliveryMission[] = structuredClone(INITIAL_MISSIONS);
let settings: PlatformSettings = structuredClone(INITIAL_PLATFORM_SETTINGS);

function nowHHMM(): string {
  const d = new Date();
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function createOrderReference(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const seq = String(orders.length + 1).padStart(3, '0');
  return `GAZ-${y}${m}${d}-${seq}`;
}

function syncOfferAvailable(station: Station, capacity: BottleCapacity) {
  const offer = station.offers[capacity];
  if (!offer) return;
  offer.stock = computeAvailableStock(offer.physicalStock, offer.reservedStock);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function broadcast(event: WsServerEvent) {
    const data = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    }
  }

  function recordAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) {
    const full: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      timestamp: nowHHMM(),
      ...entry,
    };
    auditLogs = [full, ...auditLogs];
    broadcast({ type: 'audit:created', payload: { entry: full } });
  }

  function pushNotification(notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) {
    const full: AppNotification = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      timestamp: 'À l’instant',
      read: false,
      ...notif,
    };
    notifications = [full, ...notifications];
    broadcast({ type: 'notification:created', payload: { notification: full } });
  }

  wss.on('connection', (ws) => {
    const initEvent: WsServerEvent = {
      type: 'init',
      payload: {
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
      },
    };
    ws.send(JSON.stringify(initEvent));
  });

  // Health & state endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, clients: wss.clients.size });
  });

  app.get('/api/state', (_req, res) => {
    res.json({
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
    });
  });

  // Create order with distinct stock reservation, server-side PSP verification & immutable commission snapshot
  app.post('/api/orders', async (req, res) => {
    const {
      stationId,
      operation,
      capacity,
      quantity,
      receptionMode,
      paymentMethod,
      paymentPhone,
      customerName,
      customerPhone,
      customerAddress,
      expectedUnitPrice,
      simulateFailure,
    } = req.body as {
      stationId: string;
      operation: OperationType;
      capacity: BottleCapacity;
      quantity: number;
      receptionMode: ReceptionMode;
      paymentMethod: PaymentMethod;
      paymentPhone: string;
      customerName: string;
      customerPhone?: string;
      customerAddress: string;
      expectedUnitPrice?: number;
      simulateFailure?: boolean;
    };

    const station = stations.find((s) => s.id === stationId);
    if (!station) {
      return res.status(404).json({ error: 'Station introuvable.' });
    }
    if (!station.verified || station.validationStatus !== 'VERIFIED') {
      return res.status(403).json({ error: 'Cette station est actuellement suspendue ou non validée.' });
    }

    const zone = zones.find((z) => z.name === station.zone);
    if (receptionMode === 'DELIVERY') {
      if (!settings.globalDeliveryModuleEnabled || !station.deliveryEnabled || !zone?.deliveryModuleEnabled) {
        return res.status(400).json({
          error:
            'La livraison à domicile est un module conditionnel désactivé jusqu’à validation réglementaire, zone et flotte agréée.',
        });
      }
    }

    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    const avail = getCapacityAvailability(station, capacity, operation);
    if (!avail.supportsOperation) {
      return res.status(400).json({
        error: `L’opération ${operation} n’est pas activée sur ${capacity} à ${station.name}.`,
      });
    }
    if (!avail.available || avail.stock < qty) {
      return res.status(409).json({
        error: `Stock disponible insuffisant (${avail.stock} disponible(s)) pour ${capacity} à ${station.name}.`,
      });
    }

    if (typeof expectedUnitPrice === 'number' && expectedUnitPrice !== avail.unitPrice) {
      return res.status(409).json({
        code: 'PRICE_CHANGED',
        newUnitPrice: avail.unitPrice,
        error: `Le tarif de ${station.name} vient d’être actualisé (${formatFCFA(avail.unitPrice)}). Veuillez reconfirmer.`,
      });
    }

    const deliveryFee =
      receptionMode === 'DELIVERY' ? zone?.estimatedDeliveryFee ?? 700 : 0;

    // Client invoice NEVER includes station commission (§2.2 & §18)
    const pricing = calculateOrderPricing({
      unitPrice: avail.unitPrice,
      quantity: qty,
      receptionMode,
      deliveryFee,
      otherFees: 0,
    });

    const conv = conventions.find((c) => c.stationId === station.id);
    const commissionSnapshot = createCommissionSnapshot({
      stationId: station.id,
      operation,
      subtotal: pricing.subtotal,
      convention: conv,
    });
    const deliverySplit =
      receptionMode === 'DELIVERY' ? calculateDeliverySplit(pricing.deliveryFee) : undefined;

    // Simulate asynchronous PSP server verification latency
    await new Promise((resolve) => setTimeout(resolve, 900));

    const digitsOnly = String(paymentPhone || '').replace(/\D/g, '');
    const failed = Boolean(simulateFailure) || digitsOnly.endsWith('0000');

    const status: OrderStatus = failed ? 'PAYMENT_FAILED' : 'CONFIRMED';
    const orderId = `ord-${Date.now()}`;
    const reference = createOrderReference();
    const withdrawalCode = generateWithdrawalCode();
    const deliveryCode =
      receptionMode === 'DELIVERY' ? String(Math.floor(1000 + Math.random() * 9000)) : undefined;
    const pspReference = `PSP-${paymentMethod}-${Math.floor(100000 + Math.random() * 899999)}`;
    const timeLabel = nowHHMM();

    const newOrder: Order = {
      id: orderId,
      reference,
      withdrawalCode,
      deliveryCode,
      withdrawalAttempts: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      stationId: station.id,
      stationName: station.name,
      stationAddress: station.address,
      stationPhone: station.phone,
      operation,
      capacity,
      quantity: qty,
      unitPrice: avail.unitPrice,
      subtotal: pricing.subtotal,
      otherFees: pricing.otherFees,
      deliveryFee: pricing.deliveryFee,
      total: pricing.total,
      commissionSnapshot,
      deliverySplit,
      receptionMode,
      paymentMethod,
      paymentPhone: paymentPhone || '+229 97 12 34 56',
      paymentStatus: failed ? 'FAILED' : 'CONFIRMED',
      pspReference,
      status,
      customerName: customerName || 'Marie K.',
      customerPhone: customerPhone || paymentPhone || '+229 97 12 34 56',
      customerAddress: customerAddress || station.address,
      estimatedReadyMinutes: failed ? 0 : 10,
      timeline: [
        {
          id: `ev-${Date.now()}`,
          status,
          title: failed
            ? `Échec de vérification PSP (${paymentMethod})`
            : `Commande créée & paiement ${paymentMethod} validé serveur`,
          description: failed
            ? 'Le prestataire Mobile Money n’a pas confirmé la transaction. Aucun stock réservé.'
            : `Paiement confirmé (${formatFCFA(pricing.total)} · Réf ${pspReference}). Code retrait ${withdrawalCode}.`,
          timestamp: timeLabel,
          actor: 'PSP',
        },
      ],
    };

    if (!failed) {
      // Reserve stock cleanly: physical unchanged until physical handoff, reserved increases, available drops
      station.offers[capacity].reservedStock += qty;
      syncOfferAvailable(station, capacity);
      station.updatedMinutesAgo = 0;
      station.movements = [
        {
          id: `mv-${Date.now()}`,
          timestamp: timeLabel,
          capacity,
          deltaPhysical: 0,
          reason: `Réservation ${reference} (+${qty} réservé)`,
          actor: 'Système',
        },
        ...station.movements,
      ];
      broadcast({ type: 'station:updated', payload: { station } });

      // If conditional delivery is enabled & selected, auto-dispatch exclusive mission
      if (receptionMode === 'DELIVERY') {
        const eligibleDrivers = users.filter(
          (u) =>
            u.role === 'DRIVER' &&
            u.status === 'ACTIVE' &&
            u.driverDetails?.capacities.includes(capacity),
        );
        const firstDriver = eligibleDrivers[0];
        const mission: DeliveryMission = {
          id: `mis-${Date.now()}`,
          reference: `LIV-${reference.slice(4)}`,
          orderId: newOrder.id,
          orderReference: newOrder.reference,
          stationId: station.id,
          stationName: station.name,
          stationAddress: station.address,
          destinationAddress: newOrder.customerAddress,
          destinationZone: station.zone,
          customerName: newOrder.customerName,
          capacity,
          quantity: qty,
          distanceIndicativeKm: station.distanceKm,
          deliveryFee: pricing.deliveryFee,
          driverShare70: deliverySplit?.driverAmount ?? 0,
          platformShare30: deliverySplit?.platformAmount ?? 0,
          candidateDriverIds: eligibleDrivers.map((d) => d.id),
          offerTimeoutSec: zone?.driverOfferTimeoutSec ?? settings.driverOfferTimeoutSec,
          pickupCode: withdrawalCode,
          deliveryCode: deliveryCode || '4920',
          deliveryCodeAttempts: 0,
          status: firstDriver ? 'PROPOSED' : 'SEARCHING',
          offerHistory: firstDriver
            ? [
                {
                  driverId: firstDriver.id,
                  driverName: firstDriver.name,
                  outcome: 'PROPOSED',
                  at: timeLabel,
                },
              ]
            : [],
          updatedAt: timeLabel,
        };
        missions = [mission, ...missions];
        broadcast({ type: 'mission:created', payload: { mission } });
      }
    }

    orders = [newOrder, ...orders];
    broadcast({ type: 'order:created', payload: { order: newOrder } });

    recordAudit({
      actor: failed ? `${paymentMethod} PSP` : newOrder.customerName,
      role: failed ? 'PSP' : 'CLIENT',
      action: failed
        ? `Échec paiement ${reference}`
        : `Commande confirmée ${reference} (${formatFCFA(pricing.total)}, comm. station ${formatFCFA(commissionSnapshot.commissionAmount)})`,
      target: station.name,
      severity: failed ? 'WARNING' : 'INFO',
      financialImpact: true,
    });

    pushNotification({
      type: failed ? 'FAILED' : 'PAYMENT',
      title: failed
        ? `Paiement échoué — ${reference}`
        : `Commande confirmée — ${withdrawalCode}`,
      message: failed
        ? `Votre paiement ${paymentMethod} n’a pas pu être validé côté serveur.`
        : `${station.name} a reçu votre commande (${qty} × ${capacity}).`,
      orderId: newOrder.id,
    });

    return res.status(failed ? 402 : 201).json({ order: newOrder });
  });

  // Retry failed or pending payment
  app.post('/api/orders/:id/retry-payment', async (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Commande introuvable.' });
    }
    if (order.status !== 'PAYMENT_FAILED' && order.status !== 'PENDING_PAYMENT') {
      return res.status(400).json({ error: 'Cette commande est déjà réglée ou annulée.' });
    }

    const station = stations.find((s) => s.id === order.stationId);
    if (station) {
      const avail = getCapacityAvailability(station, order.capacity, order.operation);
      if (!avail.available || avail.stock < order.quantity) {
        return res.status(409).json({
          error: `Stock disponible insuffisant sur ${order.capacity} à ${station.name}.`,
        });
      }
      station.offers[order.capacity].reservedStock += order.quantity;
      syncOfferAvailable(station, order.capacity);
      station.updatedMinutesAgo = 0;
      station.movements = [
        {
          id: `mv-${Date.now()}`,
          timestamp: nowHHMM(),
          capacity: order.capacity,
          deltaPhysical: 0,
          reason: `Réservation après paiement ${order.reference} (+${order.quantity} réservé)`,
          actor: 'Système',
        },
        ...station.movements,
      ];
      broadcast({ type: 'station:updated', payload: { station } });
    }

    await new Promise((resolve) => setTimeout(resolve, 700));

    order.status = 'CONFIRMED';
    order.paymentStatus = 'CONFIRMED';
    order.updatedAt = new Date().toISOString();
    order.estimatedReadyMinutes = 10;
    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: 'CONFIRMED',
        title: `Paiement ${order.paymentMethod} validé serveur`,
        description: `Code de retrait ${order.withdrawalCode} actif en station.`,
        timestamp: nowHHMM(),
        actor: 'PSP',
      },
    ];

    broadcast({ type: 'order:updated', payload: { order } });
    pushNotification({
      type: 'SUCCESS',
      title: `Paiement réussi — ${order.withdrawalCode}`,
      message: `Votre commande à ${order.stationName} est confirmée.`,
      orderId: order.id,
    });

    return res.json({ order });
  });

  // Cancel order (with optional reason; releases reservedStock cleanly)
  app.post('/api/orders/:id/cancel', (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Commande introuvable.' });
    }
    if (order.status === 'COMPLETED' || order.status === 'CANCELLED' || order.status === 'REFUSED') {
      return res.status(400).json({ error: 'Impossible d’annuler cette commande.' });
    }

    const { reason, actorRole } = (req.body || {}) as {
      reason?: string;
      actorRole?: 'CLIENT' | 'ADMIN';
    };

    const wasStockReserved =
      order.status === 'CONFIRMED' ||
      order.status === 'STATION_ACCEPTED' ||
      order.status === 'PREPARING' ||
      order.status === 'READY_FOR_PICKUP' ||
      order.status === 'IN_DELIVERY';

    if (wasStockReserved) {
      const station = stations.find((s) => s.id === order.stationId);
      if (station) {
        station.offers[order.capacity].reservedStock = Math.max(
          0,
          station.offers[order.capacity].reservedStock - order.quantity,
        );
        syncOfferAvailable(station, order.capacity);
        station.updatedMinutesAgo = 0;
        station.movements = [
          {
            id: `mv-${Date.now()}`,
            timestamp: nowHHMM(),
            capacity: order.capacity,
            deltaPhysical: 0,
            reason: `Libération réservation annulée ${order.reference} (-${order.quantity} réservé)`,
            actor: actorRole === 'ADMIN' ? 'Super Admin' : 'Client',
          },
          ...station.movements,
        ];
        broadcast({ type: 'station:updated', payload: { station } });
      }
    }

    const cleanReason = (reason || 'Annulation demandée par le client').trim();
    order.status = 'CANCELLED';
    order.cancellationReason = cleanReason;
    if (order.paymentStatus === 'CONFIRMED') {
      order.paymentStatus = 'REFUNDED';
    } else {
      order.paymentStatus = 'CANCELLED';
    }
    order.updatedAt = new Date().toISOString();
    order.estimatedReadyMinutes = 0;
    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: 'CANCELLED',
        title: 'Commande annulée',
        description: `Motif : ${cleanReason}. Stock réservé libéré.`,
        timestamp: nowHHMM(),
        actor: actorRole === 'ADMIN' ? 'ADMIN' : 'CLIENT',
      },
    ];

    broadcast({ type: 'order:updated', payload: { order } });
    recordAudit({
      actor: actorRole === 'ADMIN' ? 'Super Admin' : order.customerName,
      role: actorRole === 'ADMIN' ? 'ADMIN' : 'CLIENT',
      action: `Annulation commande ${order.reference} (${cleanReason})`,
      target: order.stationName,
      severity: 'WARNING',
      financialImpact: true,
    });
    return res.json({ order });
  });

  // Station refuses order with mandatory reason (releases reservedStock & triggers refund)
  app.post('/api/orders/:id/refuse', (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });
    const { reason } = (req.body || {}) as { reason?: string };
    const cleanReason = (reason || '').trim();
    if (cleanReason.length < 4) {
      return res.status(400).json({ error: 'Veuillez indiquer un motif de refus (minimum 4 caractères).' });
    }

    const station = stations.find((s) => s.id === order.stationId);
    if (station) {
      station.offers[order.capacity].reservedStock = Math.max(
        0,
        station.offers[order.capacity].reservedStock - order.quantity,
      );
      syncOfferAvailable(station, order.capacity);
      station.updatedMinutesAgo = 0;
      station.movements = [
        {
          id: `mv-${Date.now()}`,
          timestamp: nowHHMM(),
          capacity: order.capacity,
          deltaPhysical: 0,
          reason: `Refus station ${order.reference} — ${cleanReason}`,
          actor: 'Station',
        },
        ...station.movements,
      ];
      broadcast({ type: 'station:updated', payload: { station } });
    }

    order.status = 'REFUSED';
    order.refusalReason = cleanReason;
    if (order.paymentStatus === 'CONFIRMED') {
      order.paymentStatus = 'REFUNDED';
    }
    order.updatedAt = new Date().toISOString();
    order.estimatedReadyMinutes = 0;
    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: 'REFUSED',
        title: 'Commande refusée par la station',
        description: `Motif : ${cleanReason}. Remboursement client déclenché.`,
        timestamp: nowHHMM(),
        actor: 'STATION',
      },
    ];
    broadcast({ type: 'order:updated', payload: { order } });
    recordAudit({
      actor: order.stationName,
      role: 'STATION',
      action: `Refus commande ${order.reference} (${cleanReason})`,
      target: order.customerName,
      severity: 'WARNING',
      financialImpact: true,
    });
    pushNotification({
      type: 'FAILED',
      title: `Commande refusée — ${order.reference}`,
      message: `${order.stationName} : ${cleanReason}.`,
      orderId: order.id,
    });
    return res.json({ order });
  });

  // Advance order status (Station live workflow)
  app.post('/api/orders/:id/advance', (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Commande introuvable.' });
    }

    const next = canAdvanceOrderStatus(order.status, order.receptionMode);
    if (!next) {
      return res.status(400).json({
        error: `Aucune transition disponible depuis le statut "${getOrderStatusLabel(order.status)}".`,
      });
    }

    order.status = next;
    order.updatedAt = new Date().toISOString();
    order.estimatedReadyMinutes =
      next === 'STATION_ACCEPTED' ? 8 : next === 'PREPARING' ? 5 : 0;

    // On completion, decrement physicalStock and reservedStock cleanly
    if (next === 'COMPLETED') {
      const station = stations.find((s) => s.id === order.stationId);
      if (station) {
        const offer = station.offers[order.capacity];
        offer.physicalStock = Math.max(0, offer.physicalStock - order.quantity);
        offer.reservedStock = Math.max(0, offer.reservedStock - order.quantity);
        syncOfferAvailable(station, order.capacity);
        station.updatedMinutesAgo = 0;
        station.movements = [
          {
            id: `mv-${Date.now()}`,
            timestamp: nowHHMM(),
            capacity: order.capacity,
            deltaPhysical: -order.quantity,
            reason: `Remise client validée ${order.reference}`,
            actor: 'Opérateur Station',
          },
          ...station.movements,
        ];
        broadcast({ type: 'station:updated', payload: { station } });
      }
    }

    const eventMeta: Partial<
      Record<OrderStatus, { title: string; description: string; notifType: AppNotification['type'] }>
    > = {
      STATION_ACCEPTED: {
        title: 'Commande acceptée par la station',
        description: `${order.stationName} a pris en charge votre commande ${order.reference}.`,
        notifType: 'INFO',
      },
      PREPARING: {
        title: 'Préparation démarrée en station',
        description: `${order.stationName} prépare votre bouteille ${order.capacity} au guichet.`,
        notifType: 'INFO',
      },
      READY_FOR_PICKUP: {
        title: 'Bouteille prête pour retrait',
        description: `Présentez le code ${order.withdrawalCode} à ${order.stationName}.`,
        notifType: 'READY',
      },
      IN_DELIVERY: {
        title: 'Prise en charge par le livreur agréé',
        description: `Livraison en cours vers ${order.customerAddress}.`,
        notifType: 'INFO',
      },
      COMPLETED: {
        title: 'Remise confirmée — commande terminée',
        description: `Remise validée avec le code ${order.withdrawalCode}. Reçu disponible.`,
        notifType: 'SUCCESS',
      },
    };

    const meta = eventMeta[next] || {
      title: getOrderStatusLabel(next),
      description: '',
      notifType: 'INFO' as const,
    };

    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: next,
        title: meta.title,
        description: meta.description,
        timestamp: nowHHMM(),
        actor: 'STATION',
      },
    ];

    broadcast({ type: 'order:updated', payload: { order } });
    pushNotification({
      type: meta.notifType,
      title: `${meta.title} — ${order.withdrawalCode}`,
      message: meta.description,
      orderId: order.id,
    });

    return res.json({ order });
  });

  // Verify withdrawal code with attempt limit (§17 security rule)
  app.post('/api/orders/:id/verify-withdrawal', (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });
    if (order.status !== 'READY_FOR_PICKUP') {
      return res.status(400).json({ error: 'La commande doit être au statut Prête retrait.' });
    }
    const { code } = (req.body || {}) as { code?: string };
    const result = verifyDeliveryProofCode({
      expectedCode: order.withdrawalCode,
      enteredCode: String(code || ''),
      attemptsUsed: order.withdrawalAttempts,
      maxAttempts: settings.maxCodeAttempts,
    });

    if (!result.ok) {
      order.withdrawalAttempts += 1;
      broadcast({ type: 'order:updated', payload: { order } });
      recordAudit({
        actor: order.stationName,
        role: 'STATION',
        action: `Tentative code retrait invalide (${order.withdrawalAttempts}/${settings.maxCodeAttempts})`,
        target: order.reference,
        severity: result.locked ? 'CRITICAL' : 'WARNING',
      });
      return res.status(result.locked ? 423 : 400).json({ error: result.reason, order });
    }

    order.status = 'COMPLETED';
    order.updatedAt = new Date().toISOString();
    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: 'COMPLETED',
        title: 'Retrait validé par code preuve',
        description: `Code ${order.withdrawalCode} vérifié en station.`,
        timestamp: nowHHMM(),
        actor: 'STATION',
      },
    ];

    const station = stations.find((s) => s.id === order.stationId);
    if (station) {
      const offer = station.offers[order.capacity];
      offer.physicalStock = Math.max(0, offer.physicalStock - order.quantity);
      offer.reservedStock = Math.max(0, offer.reservedStock - order.quantity);
      syncOfferAvailable(station, order.capacity);
      station.updatedMinutesAgo = 0;
      station.movements = [
        {
          id: `mv-${Date.now()}`,
          timestamp: nowHHMM(),
          capacity: order.capacity,
          deltaPhysical: -order.quantity,
          reason: `Remise vérifiée par code ${order.withdrawalCode}`,
          actor: 'Opérateur Station',
        },
        ...station.movements,
      ];
      broadcast({ type: 'station:updated', payload: { station } });
    }

    broadcast({ type: 'order:updated', payload: { order } });
    recordAudit({
      actor: order.stationName,
      role: 'STATION',
      action: `Preuve de retrait validée (${order.withdrawalCode})`,
      target: order.reference,
      severity: 'INFO',
    });
    return res.json({ order });
  });

  // Update station physical stock with mandatory reason (§7.4)
  app.post('/api/stations/:id/stock', (req, res) => {
    const station = stations.find((s) => s.id === req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Station introuvable.' });
    }
    const { capacity, delta, reason } = req.body as {
      capacity: BottleCapacity;
      delta: number;
      reason?: string;
    };
    const offer = station.offers[capacity];
    if (!offer) {
      return res.status(400).json({ error: 'Capacité invalide.' });
    }
    const cleanReason = (reason || '').trim() || 'Ajustement comptoir station';
    const nextPhysical = Math.max(offer.reservedStock, offer.physicalStock + Math.trunc(delta));
    offer.physicalStock = nextPhysical;
    syncOfferAvailable(station, capacity);
    station.updatedMinutesAgo = 0;
    station.movements = [
      {
        id: `mv-${Date.now()}`,
        timestamp: nowHHMM(),
        capacity,
        deltaPhysical: Math.trunc(delta),
        reason: cleanReason,
        actor: 'Opérateur Station',
      },
      ...station.movements,
    ];
    broadcast({ type: 'station:updated', payload: { station } });
    recordAudit({
      actor: 'Opérateur Station',
      role: 'STATION',
      action: `Ajustement stock physique ${capacity} (${delta > 0 ? '+' : ''}${delta} → dispo ${offer.stock}) · ${cleanReason}`,
      target: station.name,
      severity: offer.stock <= offer.lowThreshold ? 'WARNING' : 'INFO',
    });
    return res.json({ station });
  });

  // Station catalog & pricing update (§7.3)
  app.post('/api/stations/:id/offer', (req, res) => {
    const station = stations.find((s) => s.id === req.params.id);
    if (!station) return res.status(404).json({ error: 'Station introuvable.' });
    const {
      capacity,
      active,
      exchangePrice,
      fullBottlePrice,
      operations,
      conditions,
    } = req.body as {
      capacity: BottleCapacity;
      active?: boolean;
      exchangePrice?: number;
      fullBottlePrice?: number;
      operations?: OperationType[];
      conditions?: string;
    };
    const offer = station.offers[capacity];
    if (!offer) return res.status(400).json({ error: 'Capacité invalide.' });
    if (typeof active === 'boolean') offer.active = active;
    if (typeof exchangePrice === 'number' && exchangePrice > 0) {
      offer.exchangePrice = Math.round(exchangePrice);
    }
    if (typeof fullBottlePrice === 'number' && fullBottlePrice > 0) {
      offer.fullBottlePrice = Math.round(fullBottlePrice);
    }
    if (Array.isArray(operations)) {
      offer.operations = operations.filter((op) => op !== 'REFILL' || station.refillAuthorized);
    }
    if (typeof conditions === 'string') {
      offer.conditions = conditions.trim();
    }
    station.updatedMinutesAgo = 0;
    broadcast({ type: 'station:updated', payload: { station } });
    recordAudit({
      actor: station.name,
      role: 'STATION',
      action: `Catalogue ${capacity} mis à jour`,
      target: station.name,
      severity: 'INFO',
    });
    return res.json({ station });
  });

  // Station profile & team (§7.2, §7.8)
  app.post('/api/stations/:id/profile', (req, res) => {
    const station = stations.find((s) => s.id === req.params.id);
    if (!station) return res.status(404).json({ error: 'Station introuvable.' });
    const { hours, phone, landmark } = req.body as {
      hours?: string;
      phone?: string;
      landmark?: string;
    };
    if (hours) station.hours = hours.trim();
    if (phone) station.phone = phone.trim();
    if (landmark) station.landmark = landmark.trim();
    broadcast({ type: 'station:updated', payload: { station } });
    return res.json({ station });
  });

  app.post('/api/stations/:id/team', (req, res) => {
    const station = stations.find((s) => s.id === req.params.id);
    if (!station) return res.status(404).json({ error: 'Station introuvable.' });
    const { action, memberId, name, phone, role } = req.body as {
      action: 'INVITE' | 'TOGGLE';
      memberId?: string;
      name?: string;
      phone?: string;
      role?: StationTeamMember['role'];
    };
    if (action === 'INVITE') {
      if (!name?.trim() || !phone?.trim()) {
        return res.status(400).json({ error: 'Nom et téléphone requis.' });
      }
      station.team = [
        ...station.team,
        {
          id: `tm-${Date.now()}`,
          name: name.trim(),
          phone: phone.trim(),
          role: role || 'OPERATEUR',
          status: 'INVITED',
          notifyOrders: true,
        },
      ];
    } else if (action === 'TOGGLE' && memberId) {
      station.team = station.team.map((m) =>
        m.id === memberId
          ? { ...m, status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }
          : m,
      );
    }
    broadcast({ type: 'station:updated', payload: { station } });
    return res.json({ station });
  });

  // Admin: update station verification, validation status, or conditional delivery governance
  app.post('/api/admin/stations/:id/governance', (req, res) => {
    const station = stations.find((s) => s.id === req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Station introuvable.' });
    }
    const { verified, deliveryEnabled, validationStatus, validationComment } = req.body as {
      verified?: boolean;
      deliveryEnabled?: boolean;
      validationStatus?: StationValidationStatus;
      validationComment?: string;
    };
    if (typeof verified === 'boolean') {
      station.verified = verified;
      station.validationStatus = verified ? 'VERIFIED' : 'SUSPENDED';
      recordAudit({
        actor: 'Super Admin',
        role: 'ADMIN',
        action: verified ? 'Station validée / activée' : 'Station suspendue',
        target: station.name,
        severity: verified ? 'INFO' : 'WARNING',
      });
    }
    if (validationStatus) {
      station.validationStatus = validationStatus;
      station.verified = validationStatus === 'VERIFIED';
    }
    if (typeof validationComment === 'string') {
      station.validationComment = validationComment;
    }
    if (typeof deliveryEnabled === 'boolean') {
      station.deliveryEnabled = deliveryEnabled;
      recordAudit({
        actor: 'Super Admin',
        role: 'ADMIN',
        action: deliveryEnabled
          ? 'Livraison conditionnelle autorisée sur la station'
          : 'Livraison conditionnelle désactivée (retrait uniquement)',
        target: station.name,
        severity: deliveryEnabled ? 'WARNING' : 'INFO',
      });
    }
    station.updatedMinutesAgo = 0;
    broadcast({ type: 'station:updated', payload: { station } });
    return res.json({ station });
  });

  // Admin: update user or partner account status with mandatory reason on suspension
  app.post('/api/admin/users/:id/status', (req, res) => {
    const user = users.find((u) => u.id === req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable.' });
    }
    const { status, reason } = req.body as { status: AccountStatus; reason?: string };
    if (!['ACTIVE', 'PENDING_ADR', 'SUSPENDED', 'UNVERIFIED', 'EXPIRED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }
    user.status = status;
    user.statusReason = reason;
    user.lastActive =
      status === 'ACTIVE'
        ? 'Validé par Admin'
        : status === 'SUSPENDED'
        ? `Suspendu (${reason || 'Contrôle'})`
        : 'En attente de validation';
    if (user.driverDetails && status === 'ACTIVE') {
      user.driverDetails.hasTraining = true;
    }
    broadcast({ type: 'user:updated', payload: { user } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Statut compte modifié → ${status}${reason ? ` (${reason})` : ''}`,
      target: `${user.name} (${user.role})`,
      severity: status === 'SUSPENDED' || status === 'REJECTED' ? 'CRITICAL' : 'INFO',
    });
    return res.json({ user });
  });

  // Admin: update station commission convention (§9.8)
  app.post('/api/admin/conventions/:id', (req, res) => {
    const conv = conventions.find((c) => c.id === req.params.id);
    if (!conv) return res.status(404).json({ error: 'Convention introuvable.' });
    const { ratePct, isHypothesis, assiette, status } = req.body as Partial<StationConvention>;
    if (typeof ratePct === 'number' && ratePct >= 0 && ratePct <= 25) {
      conv.ratePct = Number(ratePct.toFixed(2));
    }
    if (typeof isHypothesis === 'boolean') conv.isHypothesis = isHypothesis;
    if (assiette) conv.assiette = assiette;
    if (status) conv.status = status;
    broadcast({ type: 'convention:updated', payload: { convention: conv } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Convention commission modifiée (${conv.ratePct}% · ${conv.assiette})`,
      target: conv.stationName,
      severity: 'WARNING',
      financialImpact: true,
    });
    return res.json({ convention: conv });
  });

  // Admin: update zone config & conditional delivery toggle (§9.9)
  app.post('/api/admin/zones/:id', (req, res) => {
    const zone = zones.find((z) => z.id === req.params.id);
    if (!zone) return res.status(404).json({ error: 'Zone introuvable.' });
    const { status, deliveryModuleEnabled, estimatedDeliveryFee, driverOfferTimeoutSec } =
      req.body as Partial<ZoneConfig>;
    if (status) zone.status = status;
    if (typeof deliveryModuleEnabled === 'boolean') {
      zone.deliveryModuleEnabled = deliveryModuleEnabled;
    }
    if (typeof estimatedDeliveryFee === 'number' && estimatedDeliveryFee >= 0) {
      zone.estimatedDeliveryFee = Math.round(estimatedDeliveryFee);
    }
    if (typeof driverOfferTimeoutSec === 'number' && driverOfferTimeoutSec >= 15) {
      zone.driverOfferTimeoutSec = Math.round(driverOfferTimeoutSec);
    }
    broadcast({ type: 'zone:updated', payload: { zone } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Zone ${zone.name} mise à jour (livraison=${zone.deliveryModuleEnabled ? 'ON' : 'OFF'})`,
      target: zone.name,
      severity: 'INFO',
    });
    return res.json({ zone });
  });

  // Admin: global settings (including conditional delivery module master switch)
  app.post('/api/admin/settings', (req, res) => {
    const patch = req.body as Partial<PlatformSettings>;
    settings = { ...settings, ...patch };
    broadcast({ type: 'settings:updated', payload: { settings } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Module livraison conditionnel → ${settings.globalDeliveryModuleEnabled ? 'ACTIVÉ' : 'DÉSACTIVÉ'}`,
      target: 'Plateforme GAZ EXPRESS',
      severity: settings.globalDeliveryModuleEnabled ? 'WARNING' : 'INFO',
    });
    return res.json({ settings });
  });

  // Admin: payment reconciliation (§9.7)
  app.post('/api/admin/orders/:id/reconcile', (req, res) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });
    order.paymentStatus = 'CONFIRMED';
    if (order.status === 'PAYMENT_FAILED' || order.status === 'PENDING_PAYMENT') {
      order.status = 'CONFIRMED';
    }
    order.updatedAt = new Date().toISOString();
    order.timeline = [
      ...order.timeline,
      {
        id: `ev-${Date.now()}`,
        status: order.status,
        title: 'Paiement rapproché manuellement par Finance/Admin',
        description: `Référence PSP ${order.pspReference} confirmée.`,
        timestamp: nowHHMM(),
        actor: 'ADMIN',
      },
    ];
    broadcast({ type: 'order:updated', payload: { order } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Rapprochement paiement ${order.pspReference}`,
      target: order.reference,
      severity: 'INFO',
      financialImpact: true,
    });
    return res.json({ order });
  });

  // Incidents (§8.7, §9.10)
  app.post('/api/incidents', (req, res) => {
    const { orderId, orderReference, category, severity, author, authorRole, description } =
      req.body as Omit<Incident, 'id' | 'createdAt' | 'assignee' | 'status'>;
    if (!description || description.trim().length < 5) {
      return res.status(400).json({ error: 'Décrivez l’incident (minimum 5 caractères).' });
    }
    const inc: Incident = {
      id: `inc-${Date.now()}`,
      createdAt: nowHHMM(),
      orderId,
      orderReference,
      category: category || 'AUTRE',
      severity: severity || 'MEDIUM',
      author: author || 'Utilisateur',
      authorRole: authorRole || 'CLIENT',
      description: description.trim(),
      assignee: 'Nadège Hounsou',
      status: 'NEW',
    };
    incidents = [inc, ...incidents];
    broadcast({ type: 'incident:created', payload: { incident: inc } });
    recordAudit({
      actor: inc.author,
      role: inc.authorRole === 'SYSTEM' ? 'SYSTEM' : inc.authorRole,
      action: `Incident déclaré (${inc.category})`,
      target: inc.orderReference || inc.id,
      severity: inc.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
    });
    return res.status(201).json({ incident: inc });
  });

  app.post('/api/incidents/:id/update', (req, res) => {
    const inc = incidents.find((i) => i.id === req.params.id);
    if (!inc) return res.status(404).json({ error: 'Incident introuvable.' });
    const { status, assignee, internalComment, closureReason } = req.body as Partial<Incident>;
    if (status === 'CLOSED' && (!closureReason || closureReason.trim().length < 4)) {
      return res.status(400).json({ error: 'Motif de clôture obligatoire.' });
    }
    if (status) inc.status = status;
    if (assignee) inc.assignee = assignee;
    if (typeof internalComment === 'string') inc.internalComment = internalComment;
    if (closureReason) inc.closureReason = closureReason;
    broadcast({ type: 'incident:updated', payload: { incident: inc } });
    recordAudit({
      actor: 'Super Admin',
      role: 'ADMIN',
      action: `Incident ${inc.id} → ${inc.status}`,
      target: inc.orderReference || inc.id,
      severity: 'INFO',
    });
    return res.json({ incident: inc });
  });

  // Register a new GPL delivery driver (status starts at PENDING_ADR)
  app.post('/api/drivers/register', (req, res) => {
    const body = req.body as DriverRegistrationInput;
    const validation = validateDriverApplication({
      fullName: String(body.fullName || ''),
      phone: String(body.phone || ''),
      zone: String(body.zone || ''),
      vehicleType: body.vehicleType || 'TRICYCLE_VENTILE',
      plateNumber: String(body.plateNumber || ''),
      licenseNumber: String(body.licenseNumber || ''),
      capacities: Array.isArray(body.capacities) ? body.capacities : [],
      hasInsurance: Boolean(body.hasInsurance),
      hasSafetyKit: Boolean(body.hasSafetyKit),
      acceptAdrCharter: Boolean(body.acceptAdrCharter),
    });

    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0] || 'Dossier incomplet.';
      return res.status(400).json({ error: firstMsg, errors: validation.errors });
    }

    const data = validation.normalized;
    const duplicate = users.find(
      (u) => u.phone.replace(/\D/g, '') === data.phone.replace(/\D/g, '') && u.role === 'DRIVER',
    );
    if (duplicate) {
      return res.status(409).json({
        error: `Une candidature livreur existe déjà pour ${data.phone} (${duplicate.driverDetails?.applicationRef ?? duplicate.status}).`,
      });
    }

    const applicationRef = generateDriverApplicationRef();
    const newDriver: PlatformUser = {
      id: `usr-${Date.now()}`,
      name: `${data.fullName} (Livreur GPL)`,
      phone: data.phone,
      role: 'DRIVER',
      zone: data.zone,
      status: 'PENDING_ADR',
      ordersCount: 0,
      lastActive: `Dossier ${applicationRef} soumis`,
      driverDetails: {
        applicationRef,
        vehicleType: data.vehicleType,
        plateNumber: data.plateNumber,
        licenseNumber: data.licenseNumber,
        capacities: data.capacities,
        hasInsurance: data.hasInsurance,
        hasSafetyKit: data.hasSafetyKit,
        hasTraining: false,
        documentsExpiry: '2027-12-31',
        availableForDispatch: false,
      },
    };

    users = [newDriver, ...users];
    broadcast({ type: 'user:created', payload: { user: newDriver } });

    recordAudit({
      actor: data.fullName,
      role: 'DRIVER',
      action: `Candidature livreur soumise (${getVehicleTypeLabel(data.vehicleType)} · ${data.plateNumber})`,
      target: `${applicationRef} · ${data.zone}`,
      severity: 'WARNING',
    });

    pushNotification({
      type: 'INFO',
      title: `Candidature livreur reçue — ${applicationRef}`,
      message: `Dossier de ${data.fullName} (${data.zone}) en attente de vérification réglementaire.`,
    });

    return res.status(201).json({ user: newDriver });
  });

  // Conditional P2 Driver endpoints
  app.post('/api/drivers/:id/availability', (req, res) => {
    const user = users.find((u) => u.id === req.params.id && u.role === 'DRIVER');
    if (!user || !user.driverDetails) {
      return res.status(404).json({ error: 'Livreur introuvable.' });
    }
    if (!settings.globalDeliveryModuleEnabled) {
      return res.status(403).json({
        error: 'Module livraison désactivé jusqu’à validation réglementaire.',
      });
    }
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Votre dossier doit être validé par l’administration avant mise en disponibilité.',
      });
    }
    const { available } = req.body as { available: boolean };
    user.driverDetails.availableForDispatch = Boolean(available);
    user.lastActive = available ? 'Disponible dispatch' : 'Indisponible';
    broadcast({ type: 'user:updated', payload: { user } });
    return res.json({ user });
  });

  app.post('/api/missions/:id/respond', (req, res) => {
    const mission = missions.find((m) => m.id === req.params.id);
    if (!mission) return res.status(404).json({ error: 'Mission introuvable.' });
    if (!settings.globalDeliveryModuleEnabled) {
      return res.status(403).json({ error: 'Module livraison désactivé en production.' });
    }
    const { driverId, decision } = req.body as {
      driverId: string;
      decision: 'ACCEPT' | 'REFUSE' | 'EXPIRE';
    };
    const driver = users.find((u) => u.id === driverId);
    const timeLabel = nowHHMM();

    if (decision === 'ACCEPT') {
      mission.assignedDriverId = driverId;
      mission.assignedDriverName = driver?.name || 'Livreur agréé';
      mission.status = 'ASSIGNED';
      mission.offerHistory = [
        ...mission.offerHistory,
        {
          driverId,
          driverName: mission.assignedDriverName,
          outcome: 'ACCEPTED',
          at: timeLabel,
        },
      ];
    } else {
      mission.offerHistory = [
        ...mission.offerHistory,
        {
          driverId,
          driverName: driver?.name || 'Livreur',
          outcome: decision === 'REFUSE' ? 'REFUSED' : 'EXPIRED',
          at: timeLabel,
        },
      ];
      const nextCandidate = mission.candidateDriverIds.find(
        (id) => !mission.offerHistory.some((h) => h.driverId === id),
      );
      if (nextCandidate) {
        const nextDriver = users.find((u) => u.id === nextCandidate);
        mission.status = 'PROPOSED';
        mission.offerHistory.push({
          driverId: nextCandidate,
          driverName: nextDriver?.name || 'Livreur suivant',
          outcome: 'PROPOSED',
          at: timeLabel,
        });
      } else {
        mission.status = 'SEARCHING';
      }
    }
    mission.updatedAt = timeLabel;
    broadcast({ type: 'mission:updated', payload: { mission } });
    return res.json({ mission });
  });

  app.post('/api/missions/:id/step', (req, res) => {
    const mission = missions.find((m) => m.id === req.params.id);
    if (!mission) return res.status(404).json({ error: 'Mission introuvable.' });
    const { nextStatus, code } = req.body as {
      nextStatus: DeliveryMission['status'];
      code?: string;
    };

    if (nextStatus === 'PICKED_UP') {
      const check = verifyDeliveryProofCode({
        expectedCode: mission.pickupCode,
        enteredCode: String(code || ''),
        attemptsUsed: 0,
        maxAttempts: settings.maxCodeAttempts,
      });
      if (!check.ok) return res.status(400).json({ error: check.reason });
    }

    if (nextStatus === 'DELIVERED') {
      const check = verifyDeliveryProofCode({
        expectedCode: mission.deliveryCode,
        enteredCode: String(code || ''),
        attemptsUsed: mission.deliveryCodeAttempts,
        maxAttempts: settings.maxCodeAttempts,
      });
      if (!check.ok) {
        mission.deliveryCodeAttempts += 1;
        broadcast({ type: 'mission:updated', payload: { mission } });
        return res.status(check.locked ? 423 : 400).json({ error: check.reason });
      }
    }

    mission.status = nextStatus;
    mission.updatedAt = nowHHMM();
    broadcast({ type: 'mission:updated', payload: { mission } });
    return res.json({ mission });
  });

  app.post('/api/notifications/read-all', (_req, res) => {
    notifications = notifications.map((n) => ({ ...n, read: true }));
    broadcast({ type: 'notifications:read' });
    res.json({ ok: true });
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`GAZ EXPRESS server listening on http://localhost:${PORT}`);
  });
}

startServer();
