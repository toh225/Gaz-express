import { useCallback, useEffect, useRef, useState } from 'react';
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
} from '../data/seed';
import type {
  AccountStatus,
  AppNotification,
  AuditLogEntry,
  BottleCapacity,
  DeliveryMission,
  Incident,
  OperationType,
  Order,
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
} from '../types/gaz';
import type { DriverRegistrationInput } from '../domain/driverLogic';

export interface CreateOrderInput {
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
}

export function useRealtimeGaz(
  onToast?: (message: string, tone: 'success' | 'error' | 'info') => void,
) {
  const [stations, setStations] = useState<Station[]>(INITIAL_STATIONS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [users, setUsers] = useState<PlatformUser[]>(INITIAL_PLATFORM_USERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [conventions, setConventions] = useState<StationConvention[]>(INITIAL_CONVENTIONS);
  const [zones, setZones] = useState<ZoneConfig[]>(INITIAL_ZONES);
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [missions, setMissions] = useState<DeliveryMission[]>(INITIAL_MISSIONS);
  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_PLATFORM_SETTINGS);
  const [wsConnected, setWsConnected] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch('/api/state');
        if (res.ok && active) {
          const data = await res.json();
          setStations(data.stations);
          setOrders(data.orders);
          setNotifications(data.notifications);
          if (data.users) setUsers(data.users);
          if (data.auditLogs) setAuditLogs(data.auditLogs);
          if (data.conventions) setConventions(data.conventions);
          if (data.zones) setZones(data.zones);
          if (data.incidents) setIncidents(data.incidents);
          if (data.missions) setMissions(data.missions);
          if (data.settings) setSettings(data.settings);
        }
      } catch {
        // Offline fallback keeps cached seed state
      } finally {
        if (active) setIsLoadingInitial(false);
      }
    };

    const connectWs = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (active) setWsConnected(true);
      };

      ws.onmessage = (msg) => {
        if (!active) return;
        try {
          const event = JSON.parse(msg.data) as WsServerEvent;
          if (event.type === 'init') {
            setStations(event.payload.stations);
            setOrders(event.payload.orders);
            setNotifications(event.payload.notifications);
            if (event.payload.users) setUsers(event.payload.users);
            if (event.payload.auditLogs) setAuditLogs(event.payload.auditLogs);
            if (event.payload.conventions) setConventions(event.payload.conventions);
            if (event.payload.zones) setZones(event.payload.zones);
            if (event.payload.incidents) setIncidents(event.payload.incidents);
            if (event.payload.missions) setMissions(event.payload.missions);
            if (event.payload.settings) setSettings(event.payload.settings);
          } else if (event.type === 'order:created') {
            setOrders((prev) => {
              if (prev.some((o) => o.id === event.payload.order.id)) return prev;
              return [event.payload.order, ...prev];
            });
          } else if (event.type === 'order:updated') {
            setOrders((prev) =>
              prev.map((o) => (o.id === event.payload.order.id ? event.payload.order : o)),
            );
          } else if (event.type === 'station:updated') {
            setStations((prev) =>
              prev.map((s) => (s.id === event.payload.station.id ? event.payload.station : s)),
            );
          } else if (event.type === 'user:created') {
            setUsers((prev) => {
              if (prev.some((u) => u.id === event.payload.user.id)) return prev;
              return [event.payload.user, ...prev];
            });
          } else if (event.type === 'user:updated') {
            setUsers((prev) =>
              prev.map((u) => (u.id === event.payload.user.id ? event.payload.user : u)),
            );
          } else if (event.type === 'audit:created') {
            setAuditLogs((prev) => {
              if (prev.some((a) => a.id === event.payload.entry.id)) return prev;
              return [event.payload.entry, ...prev];
            });
          } else if (event.type === 'convention:updated') {
            setConventions((prev) =>
              prev.map((c) =>
                c.id === event.payload.convention.id ? event.payload.convention : c,
              ),
            );
          } else if (event.type === 'zone:updated') {
            setZones((prev) =>
              prev.map((z) => (z.id === event.payload.zone.id ? event.payload.zone : z)),
            );
          } else if (event.type === 'incident:created') {
            setIncidents((prev) => {
              if (prev.some((i) => i.id === event.payload.incident.id)) return prev;
              return [event.payload.incident, ...prev];
            });
          } else if (event.type === 'incident:updated') {
            setIncidents((prev) =>
              prev.map((i) =>
                i.id === event.payload.incident.id ? event.payload.incident : i,
              ),
            );
          } else if (event.type === 'mission:created') {
            setMissions((prev) => {
              if (prev.some((m) => m.id === event.payload.mission.id)) return prev;
              return [event.payload.mission, ...prev];
            });
          } else if (event.type === 'mission:updated') {
            setMissions((prev) =>
              prev.map((m) =>
                m.id === event.payload.mission.id ? event.payload.mission : m,
              ),
            );
          } else if (event.type === 'settings:updated') {
            setSettings(event.payload.settings);
          } else if (event.type === 'notification:created') {
            const incoming = event.payload.notification;
            setNotifications((prev) => {
              if (prev.some((n) => n.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
            if (incoming.type === 'READY' || incoming.type === 'SUCCESS') {
              onToastRef.current?.(incoming.title, 'success');
            } else if (incoming.type === 'FAILED') {
              onToastRef.current?.(incoming.title, 'error');
            }
          } else if (event.type === 'notifications:read') {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          }
        } catch {
          // Ignore malformed ws message
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        reconnectTimer = setTimeout(connectWs, 2500);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    loadInitial();
    connectWs();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const createOrder = useCallback(
    async (
      input: CreateOrderInput,
    ): Promise<{ order?: Order; error?: string; code?: string; newUnitPrice?: number }> => {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 402) {
        return {
          error: data.error || 'Erreur lors de la création de commande.',
          code: data.code,
          newUnitPrice: data.newUnitPrice,
        };
      }
      if (data.order) {
        setOrders((prev) => {
          if (prev.some((o) => o.id === data.order.id)) return prev;
          return [data.order, ...prev];
        });
      }
      return {
        order: data.order,
        error: res.status === 402 ? 'Paiement refusé par l’opérateur PSP.' : undefined,
      };
    },
    [],
  );

  const retryPayment = useCallback(
    async (orderId: string): Promise<{ order?: Order; error?: string }> => {
      const res = await fetch(`/api/orders/${orderId}/retry-payment`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Impossible de relancer le paiement.' };
      return { order: data.order };
    },
    [],
  );

  const cancelOrder = useCallback(
    async (
      orderId: string,
      reason?: string,
      actorRole?: 'CLIENT' | 'ADMIN',
    ): Promise<{ order?: Order; error?: string }> => {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, actorRole }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Impossible d’annuler cette commande.' };
      return { order: data.order };
    },
    [],
  );

  const refuseOrder = useCallback(
    async (orderId: string, reason: string): Promise<{ order?: Order; error?: string }> => {
      const res = await fetch(`/api/orders/${orderId}/refuse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Impossible de refuser cette commande.' };
      return { order: data.order };
    },
    [],
  );

  const advanceOrder = useCallback(
    async (orderId: string): Promise<{ order?: Order; error?: string }> => {
      const res = await fetch(`/api/orders/${orderId}/advance`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Transition non disponible.' };
      return { order: data.order };
    },
    [],
  );

  const verifyWithdrawalCode = useCallback(
    async (orderId: string, code: string): Promise<{ order?: Order; error?: string }> => {
      const res = await fetch(`/api/orders/${orderId}/verify-withdrawal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) return { order: data.order, error: data.error || 'Code invalide.' };
      return { order: data.order };
    },
    [],
  );

  const adjustStationStock = useCallback(
    async (stationId: string, capacity: BottleCapacity, delta: number, reason: string) => {
      const res = await fetch(`/api/stations/${stationId}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ capacity, delta, reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        onToastRef.current?.(err.error || 'Erreur de mise à jour du stock.', 'error');
      }
    },
    [],
  );

  const updateStationOffer = useCallback(
    async (
      stationId: string,
      patch: {
        capacity: BottleCapacity;
        active?: boolean;
        exchangePrice?: number;
        fullBottlePrice?: number;
        operations?: OperationType[];
        conditions?: string;
      },
    ): Promise<boolean> => {
      const res = await fetch(`/api/stations/${stationId}/offer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return res.ok;
    },
    [],
  );

  const updateStationProfile = useCallback(
    async (stationId: string, patch: { hours?: string; phone?: string; landmark?: string }) => {
      const res = await fetch(`/api/stations/${stationId}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return res.ok;
    },
    [],
  );

  const updateStationTeam = useCallback(
    async (
      stationId: string,
      payload: {
        action: 'INVITE' | 'TOGGLE';
        memberId?: string;
        name?: string;
        phone?: string;
        role?: StationTeamMember['role'];
      },
    ) => {
      const res = await fetch(`/api/stations/${stationId}/team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.ok;
    },
    [],
  );

  const updateStationGovernance = useCallback(
    async (
      stationId: string,
      patch: {
        verified?: boolean;
        deliveryEnabled?: boolean;
        validationStatus?: StationValidationStatus;
        validationComment?: string;
      },
    ): Promise<boolean> => {
      const res = await fetch(`/api/admin/stations/${stationId}/governance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        onToastRef.current?.(err.error || 'Erreur gouvernance station.', 'error');
        return false;
      }
      return true;
    },
    [],
  );

  const updateUserStatus = useCallback(
    async (userId: string, status: AccountStatus, reason?: string): Promise<boolean> => {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        onToastRef.current?.(err.error || 'Erreur mise à jour utilisateur.', 'error');
        return false;
      }
      return true;
    },
    [],
  );

  const updateConvention = useCallback(
    async (id: string, patch: Partial<StationConvention>): Promise<boolean> => {
      const res = await fetch(`/api/admin/conventions/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return res.ok;
    },
    [],
  );

  const updateZone = useCallback(
    async (id: string, patch: Partial<ZoneConfig>): Promise<boolean> => {
      const res = await fetch(`/api/admin/zones/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return res.ok;
    },
    [],
  );

  const updateSettings = useCallback(async (patch: Partial<PlatformSettings>): Promise<boolean> => {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return res.ok;
  }, []);

  const reconcileOrderPayment = useCallback(async (orderId: string): Promise<boolean> => {
    const res = await fetch(`/api/admin/orders/${orderId}/reconcile`, { method: 'POST' });
    return res.ok;
  }, []);

  const createIncident = useCallback(
    async (
      payload: Omit<Incident, 'id' | 'createdAt' | 'assignee' | 'status'>,
    ): Promise<{ incident?: Incident; error?: string }> => {
      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Impossible de déclarer l’incident.' };
      return { incident: data.incident };
    },
    [],
  );

  const updateIncident = useCallback(
    async (id: string, patch: Partial<Incident>): Promise<{ incident?: Incident; error?: string }> => {
      const res = await fetch(`/api/incidents/${id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Erreur mise à jour incident.' };
      return { incident: data.incident };
    },
    [],
  );

  const registerDriver = useCallback(
    async (
      input: DriverRegistrationInput,
    ): Promise<{ user?: PlatformUser; error?: string }> => {
      const res = await fetch('/api/drivers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { error: data.error || 'Impossible d’enregistrer votre candidature.' };
      }
      if (data.user) {
        setUsers((prev) => {
          if (prev.some((u) => u.id === data.user.id)) return prev;
          return [data.user, ...prev];
        });
      }
      return { user: data.user };
    },
    [],
  );

  const setDriverAvailability = useCallback(
    async (driverId: string, available: boolean): Promise<{ error?: string }> => {
      const res = await fetch(`/api/drivers/${driverId}/availability`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ available }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Action non autorisée.' };
      return {};
    },
    [],
  );

  const respondMission = useCallback(
    async (
      missionId: string,
      driverId: string,
      decision: 'ACCEPT' | 'REFUSE' | 'EXPIRE',
    ): Promise<{ error?: string }> => {
      const res = await fetch(`/api/missions/${missionId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId, decision }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Action refusée.' };
      return {};
    },
    [],
  );

  const advanceMissionStep = useCallback(
    async (
      missionId: string,
      nextStatus: DeliveryMission['status'],
      code?: string,
    ): Promise<{ error?: string }> => {
      const res = await fetch(`/api/missions/${missionId}/step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nextStatus, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Action impossible.' };
      return {};
    },
    [],
  );

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
  }, []);

  return {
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
    isLoadingInitial,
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
  };
}
