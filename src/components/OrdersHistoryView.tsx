import React, { useMemo, useState } from 'react';
import { ArrowRight, Package, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import type { Order } from '../types/gaz';
import { CAPACITY_META, formatFCFA, getOperationCopy } from '../domain/orderLogic';
import { OrderStatusText } from './StatusLabel';

interface OrdersHistoryViewProps {
  orders: Order[];
  onTrackOrder: (orderId: string) => void;
  onRetryPayment: (orderId: string) => Promise<{ order?: Order; error?: string }>;
  onCancelOrder: (orderId: string, reason?: string) => Promise<{ order?: Order; error?: string }>;
  onReorder: (order: Order) => void;
  onStartNewOrder: () => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

type OrderFilter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'ATTENTION' | 'CANCELLED_REFUSED';
type PeriodFilter = 'ALL' | '7D' | '30D';

export const OrdersHistoryView: React.FC<OrdersHistoryViewProps> = ({
  orders,
  onTrackOrder,
  onRetryPayment,
  onCancelOrder,
  onReorder,
  onStartNewOrder,
  onNotify,
}) => {
  const [filter, setFilter] = useState<OrderFilter>('ALL');
  const [period, setPeriod] = useState<PeriodFilter>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(6);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    return orders.filter((o) => {
      if (period !== 'ALL') {
        const created = Date.parse(o.createdAt);
        if (!Number.isNaN(created)) {
          const days = (now - created) / (1000 * 60 * 60 * 24);
          if (period === '7D' && days > 7) return false;
          if (period === '30D' && days > 30) return false;
        }
      }

      if (filter === 'ACTIVE') {
        return (
          o.status === 'CONFIRMED' ||
          o.status === 'STATION_ACCEPTED' ||
          o.status === 'PREPARING' ||
          o.status === 'READY_FOR_PICKUP' ||
          o.status === 'IN_DELIVERY'
        );
      }
      if (filter === 'COMPLETED') return o.status === 'COMPLETED';
      if (filter === 'ATTENTION') {
        return (
          o.status === 'PAYMENT_FAILED' ||
          o.status === 'PENDING_PAYMENT' ||
          o.status === 'INCIDENT'
        );
      }
      if (filter === 'CANCELLED_REFUSED') {
        return o.status === 'CANCELLED' || o.status === 'REFUSED';
      }
      return true;
    });
  }, [orders, filter, period]);

  const visibleOrders = filtered.slice(0, visibleLimit);

  const handleRetry = async (orderId: string) => {
    setBusyId(orderId);
    const res = await onRetryPayment(orderId);
    setBusyId(null);
    if (res.error) onNotify(res.error, 'error');
    else onNotify('Paiement validé ! Votre commande est confirmée.', 'success');
  };

  const handleCancel = async (orderId: string) => {
    setBusyId(orderId);
    const res = await onCancelOrder(orderId, 'Annulée depuis l’historique client');
    setBusyId(null);
    if (res.error) onNotify(res.error, 'error');
    else onNotify('Commande annulée et stock réservé libéré.', 'info');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D]">Historique des commandes</h1>
          <p className="text-sm text-[#4A4A4A] mt-1">
            Filtrez par période ou statut, consultez vos reçus ou recommandez en un clic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrer par période"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
            className="h-10 px-3 rounded-lg border border-[#CCCCCC] bg-white text-xs font-semibold text-[#14213D]"
          >
            <option value="ALL">Toutes périodes</option>
            <option value="7D">7 derniers jours</option>
            <option value="30D">30 derniers jours</option>
          </select>

          <div className="inline-flex p-1 bg-white border border-[#14213D]/10 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'ALL', label: 'Toutes' },
                { id: 'ACTIVE', label: 'En cours' },
                { id: 'COMPLETED', label: 'Terminées' },
                { id: 'ATTENTION', label: 'Échecs / Attente' },
                { id: 'CANCELLED_REFUSED', label: 'Annulées / Refusées' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setVisibleLimit(6);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#14213D] text-white'
                    : 'text-[#4A4A4A] hover:text-[#14213D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#14213D]/10 p-10 text-center space-y-4">
          <Package className="w-10 h-10 text-[#4A4A4A] mx-auto" aria-hidden="true" />
          <p className="text-base font-semibold text-[#14213D]">
            Aucune commande dans cette catégorie
          </p>
          <button
            type="button"
            onClick={onStartNewOrder}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#F26B1D] text-white text-sm font-semibold cursor-pointer"
          >
            Trouver une bouteille
          </button>
        </div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-4">
            {visibleOrders.map((order) => {
              const opCopy = getOperationCopy(order.operation);
              const isBusy = busyId === order.id;
              const canReorder =
                order.status === 'COMPLETED' ||
                order.status === 'CANCELLED' ||
                order.status === 'REFUSED';

              return (
                <article
                  key={order.id}
                  className="bg-white rounded-xl border border-[#14213D]/10 p-5 space-y-4 shadow-sm flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4A4A]">
                      <span className="font-mono font-semibold text-[#14213D]">
                        {order.reference} · {order.withdrawalCode}
                      </span>
                      <OrderStatusText status={order.status} />
                    </div>

                    <h2 className="text-lg font-bold text-[#14213D]">
                      {order.quantity} × {CAPACITY_META[order.capacity].label}
                    </h2>
                    <p className="text-xs text-[#4A4A4A]">
                      {order.stationName} · {opCopy.shortLabel} · {order.paymentMethod}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-base font-bold text-[#14213D] tabular-nums">
                      {formatFCFA(order.total)}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === 'PAYMENT_FAILED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRetry(order.id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Réessayer</span>
                        </button>
                      )}

                      {order.status === 'PENDING_PAYMENT' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRetry(order.id)}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#168B55] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirmer paiement
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancel(order.id)}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D62828]/35 text-[#D62828] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Annuler</span>
                          </button>
                        </>
                      )}

                      {canReorder && (
                        <button
                          type="button"
                          onClick={() => onReorder(order)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#F26B1D]/40 text-[#C85310] hover:bg-[#F26B1D]/5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Recommander</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onTrackOrder(order.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#14213D]/20 text-[#14213D] hover:bg-[#14213D]/5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Suivre / Reçu</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length > visibleLimit && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 6)}
                className="min-h-[44px] px-6 py-2.5 rounded-lg border border-[#14213D]/20 bg-white text-xs font-semibold text-[#14213D] hover:bg-[#F7F7F5] cursor-pointer"
              >
                Afficher plus ({filtered.length - visibleLimit} restante(s))
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
