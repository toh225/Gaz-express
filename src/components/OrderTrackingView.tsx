import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  MapPin,
  Navigation,
  Phone,
  Play,
  Printer,
  Radio,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import type { Incident, Order, OrderStatus, Station } from '../types/gaz';
import {
  canAdvanceOrderStatus,
  CAPACITY_META,
  formatFCFA,
  getNextStatusActionLabel,
  getOperationCopy,
  getPaymentRecordStatusLabel,
} from '../domain/orderLogic';
import { OrderStatusText } from './StatusLabel';

interface OrderTrackingViewProps {
  order: Order;
  station?: Station;
  wsConnected: boolean;
  onBack: () => void;
  onAdvanceOrder: (orderId: string) => Promise<{ order?: Order; error?: string }>;
  onRetryPayment: (orderId: string) => Promise<{ order?: Order; error?: string }>;
  onCancelOrder: (orderId: string, reason?: string) => Promise<{ order?: Order; error?: string }>;
  onCreateIncident: (
    payload: Omit<Incident, 'id' | 'createdAt' | 'assignee' | 'status'>,
  ) => Promise<{ incident?: Incident; error?: string }>;
  onOpenStationConsole: () => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

function getTrackingSteps(order: Order): { status: OrderStatus; label: string }[] {
  if (order.receptionMode === 'DELIVERY') {
    return [
      { status: 'CONFIRMED', label: 'Payée' },
      { status: 'STATION_ACCEPTED', label: 'Acceptée' },
      { status: 'READY_FOR_PICKUP', label: 'Prête' },
      { status: 'IN_DELIVERY', label: 'Livraison' },
      { status: 'COMPLETED', label: 'Livrée' },
    ];
  }
  return [
    { status: 'CONFIRMED', label: 'Payée' },
    { status: 'STATION_ACCEPTED', label: 'Acceptée' },
    { status: 'PREPARING', label: 'Préparation' },
    { status: 'READY_FOR_PICKUP', label: 'Prête' },
    { status: 'COMPLETED', label: 'Retirée' },
  ];
}

function getStepIndex(status: OrderStatus, steps: { status: OrderStatus }[]): number {
  return steps.findIndex((s) => s.status === status);
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  order,
  station,
  wsConnected,
  onBack,
  onAdvanceOrder,
  onRetryPayment,
  onCancelOrder,
  onCreateIncident,
  onOpenStationConsole,
  onNotify,
}) => {
  const [busy, setBusy] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [incidentCategory, setIncidentCategory] =
    useState<Incident['category']>('RUPTURE_STOCK');
  const [incidentDesc, setIncidentDesc] = useState('');

  const opCopy = getOperationCopy(order.operation);
  const steps = getTrackingSteps(order);
  const currentStepIdx = getStepIndex(order.status, steps);
  const nextStatus = canAdvanceOrderStatus(order.status, order.receptionMode);
  const nextLabel = getNextStatusActionLabel(nextStatus);

  const canCancel =
    order.status === 'PENDING_PAYMENT' ||
    order.status === 'PAYMENT_FAILED' ||
    order.status === 'CONFIRMED' ||
    order.status === 'STATION_ACCEPTED';

  const handleCopyCode = async () => {
    await navigator.clipboard?.writeText(order.withdrawalCode).catch(() => {});
    onNotify(`Code ${order.withdrawalCode} copié`, 'info');
  };

  const handleAdvance = async () => {
    setBusy(true);
    const res = await onAdvanceOrder(order.id);
    setBusy(false);
    if (res.error) onNotify(res.error, 'error');
  };

  const handleRetry = async () => {
    setBusy(true);
    const res = await onRetryPayment(order.id);
    setBusy(false);
    if (res.error) onNotify(res.error, 'error');
    else onNotify('Paiement validé ! Votre code de retrait est actif.', 'success');
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await onCancelOrder(
      order.id,
      cancelReason.trim() || 'Annulation demandée par le client',
    );
    setBusy(false);
    if (res.error) {
      onNotify(res.error, 'error');
    } else {
      setShowCancelModal(false);
      setCancelReason('');
      onNotify('Commande annulée et stock réservé libéré.', 'info');
    }
  };

  const handleSubmitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (incidentDesc.trim().length < 5) {
      onNotify('Décrivez le problème (minimum 5 caractères).', 'error');
      return;
    }
    setBusy(true);
    const res = await onCreateIncident({
      orderId: order.id,
      orderReference: order.reference,
      category: incidentCategory,
      severity: incidentCategory === 'SECURITE_GPL' ? 'CRITICAL' : 'MEDIUM',
      author: order.customerName,
      authorRole: 'CLIENT',
      description: incidentDesc.trim(),
    });
    setBusy(false);
    if (res.error) {
      onNotify(res.error, 'error');
    } else {
      setShowIncidentModal(false);
      setIncidentDesc('');
      onNotify('Incident transmis au support GAZ EXPRESS.', 'success');
    }
  };

  const stationCoords = station?.mapCoords ?? { x: 74, y: 44 };
  const clientCoords = { x: 48, y: 52 };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#14213D] hover:text-[#F26B1D] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Retour aux commandes</span>
        </button>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#14213D]">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-[#168B55]' : 'bg-[#F2A900]'
              }`}
            />
            <span>{wsConnected ? 'Temps réel connecté' : 'Reconnexion…'}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#4A4A4A]">{order.reference}</span>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Progress, Timeline & Actions */}
        <div className="lg:col-span-7 min-w-0 space-y-6">
          <section className="bg-white rounded-xl border border-[#14213D]/10 p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#4A4A4A]">
                  {order.quantity} × {CAPACITY_META[order.capacity].label} · {opCopy.shortLabel}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D] mt-1">
                  Confirmation &amp; suivi
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <OrderStatusText status={order.status} />
                  <span className="text-xs text-[#4A4A4A]">
                    · Paiement : {getPaymentRecordStatusLabel(order.paymentStatus)}
                  </span>
                </div>
              </div>

              {order.estimatedReadyMinutes > 0 && currentStepIdx >= 0 && currentStepIdx < 3 && (
                <div className="text-right">
                  <p className="text-xs text-[#4A4A4A]">Délai indicatif</p>
                  <p className="font-display text-lg font-bold text-[#C85310] tabular-nums">
                    ~{order.estimatedReadyMinutes} min
                  </p>
                </div>
              )}
            </div>

            {/* 5-Step Progress */}
            {currentStepIdx >= 0 && (
              <div className="pt-2">
                <div className="grid grid-cols-5 gap-2">
                  {steps.map((st, idx) => {
                    const reached = idx <= currentStepIdx;
                    const active = idx === currentStepIdx;
                    return (
                      <div key={st.status} className="space-y-2">
                        <div
                          className={`h-2 rounded-full ${
                            reached
                              ? active && order.status !== 'COMPLETED'
                                ? 'bg-[#F26B1D]'
                                : 'bg-[#168B55]'
                              : 'bg-[#14213D]/10'
                          }`}
                        />
                        <p
                          className={`text-[11px] sm:text-xs font-medium ${
                            reached ? 'text-[#14213D] font-semibold' : 'text-[#4A4A4A]'
                          }`}
                        >
                          {st.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Refused / Cancelled reason banner */}
            {(order.status === 'REFUSED' || order.status === 'CANCELLED') && (
              <div className="p-4 rounded-xl bg-[#FDECEC] border border-[#D62828]/30 text-sm text-[#D62828] space-y-1">
                <p className="font-semibold">
                  {order.status === 'REFUSED' ? 'Commande refusée par la station' : 'Commande annulée'}
                </p>
                <p className="text-xs text-[#14213D]">
                  Motif : {order.refusalReason || order.cancellationReason || 'Non précisé'}
                </p>
              </div>
            )}

            {/* Pending / Failed Payment banner */}
            {(order.status === 'PAYMENT_FAILED' || order.status === 'PENDING_PAYMENT') && (
              <div className="p-4 rounded-xl bg-[#FFF3E0] border border-[#F2A900]/40 flex flex-wrap items-center justify-between gap-4">
                <div className="text-sm text-[#14213D]">
                  <p className="font-semibold">
                    {order.status === 'PAYMENT_FAILED'
                      ? 'Paiement non confirmé par le PSP'
                      : 'Paiement en attente de confirmation'}
                  </p>
                  <p className="text-xs text-[#4A4A4A] mt-0.5">
                    Relancez la vérification {order.paymentMethod} ou annulez la commande.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRetry}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Réessayer</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowCancelModal(true)}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-[#D62828]/40 text-[#D62828] text-xs font-semibold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {/* Chronological Timeline (pas de GPS permanent requis §2.2) */}
            <div className="space-y-4 pt-2 border-t border-[#14213D]/10">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#14213D]">Chronologie des statuts</h2>
                <span className="text-[11px] text-[#4A4A4A]">
                  Suivi événementiel sans GPS permanent
                </span>
              </div>
              <ol className="space-y-4">
                {order.timeline.map((ev, index) => {
                  const isLast = index === order.timeline.length - 1;
                  const isError =
                    ev.status === 'PAYMENT_FAILED' ||
                    ev.status === 'CANCELLED' ||
                    ev.status === 'REFUSED' ||
                    ev.status === 'INCIDENT';
                  return (
                    <li key={ev.id} className="flex gap-3.5">
                      <div className="flex flex-col items-center">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            isError
                              ? 'bg-[#FDECEC] text-[#D62828]'
                              : isLast
                              ? 'bg-[#F26B1D]/15 text-[#C85310]'
                              : 'bg-[#E8F5ED] text-[#168B55]'
                          }`}
                        >
                          {isError ? (
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                          ) : isLast && order.status !== 'COMPLETED' ? (
                            <Clock className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        {!isLast && <span className="w-px flex-1 bg-[#14213D]/15 my-1" />}
                      </div>
                      <div className="pb-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-[#14213D]">{ev.title}</p>
                          <span className="font-mono text-xs text-[#4A4A4A] tabular-nums">
                            {ev.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A4A4A] mt-0.5 leading-relaxed">
                          {ev.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Action bar: Demo Progression / Cancel / Report Incident */}
            <div className="pt-4 border-t border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {canCancel && (
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(true)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D62828]/35 text-[#D62828] text-xs font-semibold cursor-pointer"
                  >
                    Annuler la commande
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowIncidentModal(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B57900]" aria-hidden="true" />
                  <span>Assistance / Incident</span>
                </button>
              </div>

              {nextLabel && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAdvance}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{nextLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStationConsole}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
                  >
                    Espace Station
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Proof Code, Station Map & Financial Detail */}
        <aside className="lg:col-span-5 min-w-0 space-y-6">
          <div className="bg-[#14213D] text-white rounded-xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-white/75">
                  {order.receptionMode === 'DELIVERY'
                    ? 'Code preuve de remise (à garder jusqu’à remise physique)'
                    : 'Code preuve de retrait en station'}
                </p>
                <p
                  data-testid="tracking-withdrawal-code"
                  className="font-mono text-3xl font-bold tracking-wider mt-1"
                >
                  {order.withdrawalCode}
                </p>
              </div>

              <svg
                viewBox="0 0 64 64"
                className="w-16 h-16 bg-white p-1.5 rounded-lg shrink-0"
                aria-label={`QR code pour ${order.withdrawalCode}`}
              >
                <rect x="4" y="4" width="18" height="18" fill="#14213D" />
                <rect x="8" y="8" width="10" height="10" fill="#FFFFFF" />
                <rect x="11" y="11" width="4" height="4" fill="#14213D" />
                <rect x="42" y="4" width="18" height="18" fill="#14213D" />
                <rect x="46" y="8" width="10" height="10" fill="#FFFFFF" />
                <rect x="49" y="11" width="4" height="4" fill="#14213D" />
                <rect x="4" y="42" width="18" height="18" fill="#14213D" />
                <rect x="8" y="46" width="10" height="10" fill="#FFFFFF" />
                <rect x="11" y="49" width="4" height="4" fill="#14213D" />
                <rect x="28" y="8" width="8" height="8" fill="#F26B1D" />
                <rect x="28" y="24" width="10" height="10" fill="#14213D" />
                <rect x="44" y="28" width="14" height="6" fill="#14213D" />
                <rect x="28" y="42" width="10" height="10" fill="#F26B1D" />
                <rect x="44" y="44" width="14" height="14" fill="#14213D" />
              </svg>
            </div>

            <p className="text-xs text-white/80 leading-relaxed">{opCopy.bottleRequirement}</p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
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
                onClick={() => setShowReceipt(true)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Télécharger / Voir reçu</span>
              </button>
            </div>
          </div>

          {/* Station Location & Route */}
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#14213D]">Localisation station</h2>
              <span className="text-xs text-[#4A4A4A] inline-flex items-center gap-1">
                <Radio className="w-3.5 h-3.5 text-[#168B55]" aria-hidden="true" />
                <span>Cotonou</span>
              </span>
            </div>

            <div className="relative h-44 rounded-lg bg-[#EEF1F4] border border-[#14213D]/10 overflow-hidden">
              <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
                <path d="M 0 85 Q 45 78 100 88 L 100 100 L 0 100 Z" fill="#D5E3F0" />
                <line x1="0" y1="50" x2="100" y2="48" stroke="#FFFFFF" strokeWidth="2.5" />
                <line x1="56" y1="0" x2="52" y2="100" stroke="#FFFFFF" strokeWidth="2.5" />
                <line
                  x1={clientCoords.x}
                  y1={clientCoords.y}
                  x2={stationCoords.x}
                  y2={stationCoords.y}
                  stroke="#F26B1D"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                />
                <circle cx={clientCoords.x} cy={clientCoords.y} r="3.5" fill="#14213D" />
                <circle cx={stationCoords.x} cy={stationCoords.y} r="4.5" fill="#F26B1D" />
              </svg>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-white/95 backdrop-blur-sm rounded-lg px-3 py-2 border border-[#14213D]/10 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#14213D] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F26B1D]" aria-hidden="true" />
                  <span>{order.stationName}</span>
                </span>
                <span className="text-[#4A4A4A] tabular-nums">
                  {station?.distanceKm ?? 1.2} km
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <p className="font-semibold text-[#14213D]">{order.stationName}</p>
              <p className="text-xs text-[#4A4A4A]">{order.stationAddress}</p>
              <p className="text-xs text-[#4A4A4A]">
                Horaires : {station?.hours ?? '07:00 – 21:00'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <a
                href={`tel:${order.stationPhone.replace(/\s+/g, '')}`}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 inline-flex items-center justify-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Appeler</span>
              </a>
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(order.stationAddress + ' Cotonou Benin')}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-3 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold hover:bg-[#1A2A4A] inline-flex items-center justify-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Itinéraire</span>
              </a>
            </div>
          </div>

          {/* Financial Details (NO station commission on client invoice) */}
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-5 space-y-2.5 text-sm shadow-sm">
            <h2 className="text-base font-bold text-[#14213D] mb-2">Détail facture client</h2>
            <div className="flex justify-between">
              <span className="text-[#4A4A4A]">Prix produit</span>
              <span className="font-mono text-[#14213D] tabular-nums">
                {formatFCFA(order.subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A4A4A]">Frais de livraison</span>
              <span className="font-mono text-[#14213D] tabular-nums">
                {formatFCFA(order.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A4A4A]">Autres frais</span>
              <span className="font-mono text-[#14213D] tabular-nums">
                {formatFCFA(order.otherFees)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#14213D]/10 font-bold">
              <span className="text-[#14213D]">Total ({order.paymentMethod})</span>
              <span className="font-mono text-[#F26B1D] tabular-nums">
                {formatFCFA(order.total)}
              </span>
            </div>
            <p className="text-[11px] text-[#4A4A4A] pt-1">
              Référence PSP : <span className="font-mono">{order.pspReference}</span>
            </p>
          </div>
        </aside>
      </div>

      {/* Receipt Modal */}
      {showReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-[#14213D]/10 pb-4">
              <div>
                <h2 id="receipt-modal-title" className="text-lg font-bold text-[#14213D]">
                  Reçu client GAZ EXPRESS
                </h2>
                <p className="font-mono text-xs text-[#4A4A4A] mt-0.5">{order.reference}</p>
              </div>
              <button
                type="button"
                aria-label="Fermer le reçu"
                onClick={() => setShowReceipt(false)}
                className="w-9 h-9 rounded-lg hover:bg-[#F7F7F5] flex items-center justify-center text-[#4A4A4A] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Client</span>
                <span className="font-semibold text-[#14213D]">{order.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Station</span>
                <span className="font-semibold text-[#14213D]">{order.stationName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Produit</span>
                <span className="font-semibold text-[#14213D]">
                  {order.quantity} × {CAPACITY_META[order.capacity].label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Opération</span>
                <span className="text-[#14213D]">{opCopy.shortLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Code retrait</span>
                <span className="font-mono font-bold text-[#14213D]">{order.withdrawalCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Prix produit</span>
                <span className="font-mono text-[#14213D] tabular-nums">
                  {formatFCFA(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Frais livraison / autres</span>
                <span className="font-mono text-[#14213D] tabular-nums">
                  {formatFCFA(order.deliveryFee + order.otherFees)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#14213D]/10 font-bold">
                <span className="text-[#14213D]">Total payé</span>
                <span className="font-mono text-[#F26B1D] tabular-nums">
                  {formatFCFA(order.total)}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Imprimer / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReceipt(false)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#14213D]/20 text-sm font-semibold text-[#14213D] cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {showCancelModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <h2 className="text-lg font-bold text-[#14213D]">Annuler la commande {order.reference}</h2>
            <p className="text-xs text-[#4A4A4A]">
              Le stock réservé sera immédiatement libéré et le remboursement PSP déclenché si le
              paiement avait été confirmé.
            </p>
            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-semibold text-[#14213D] mb-1">
                Motif d’annulation
              </label>
              <input
                id="cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex. Changement de créneau ou d’opération"
                className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[44px] rounded-lg bg-[#D62828] text-white text-sm font-semibold cursor-pointer"
              >
                Confirmer l’annulation
              </button>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="min-h-[44px] px-4 rounded-lg border border-[#14213D]/20 text-sm font-semibold text-[#14213D] cursor-pointer"
              >
                Retour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Modal */}
      {showIncidentModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#14213D]/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitIncident}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <h2 className="text-lg font-bold text-[#14213D]">Signaler un incident</h2>
            <div>
              <label htmlFor="inc-cat" className="block text-xs font-semibold text-[#14213D] mb-1">
                Catégorie
              </label>
              <select
                id="inc-cat"
                value={incidentCategory}
                onChange={(e) => setIncidentCategory(e.target.value as Incident['category'])}
                className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm bg-white"
              >
                <option value="RUPTURE_STOCK">Rupture constatée en station</option>
                <option value="PAIEMENT_PSP">Anomalie paiement Mobile Money</option>
                <option value="LITIGE_REMISE">Litige sur échange / consigne</option>
                <option value="SECURITE_GPL">Sécurité bouteille / fuite GPL</option>
                <option value="AUTRE">Autre réclamation</option>
              </select>
            </div>
            <div>
              <label htmlFor="inc-desc" className="block text-xs font-semibold text-[#14213D] mb-1">
                Description détaillée <span className="text-[#D62828]">*</span>
              </label>
              <textarea
                id="inc-desc"
                rows={3}
                value={incidentDesc}
                onChange={(e) => setIncidentDesc(e.target.value)}
                placeholder="Expliquez la situation rencontrée…"
                className="w-full p-3 rounded-lg border border-[#CCCCCC] text-sm"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[44px] rounded-lg bg-[#F26B1D] text-white text-sm font-semibold cursor-pointer"
              >
                Envoyer au support
              </button>
              <button
                type="button"
                onClick={() => setShowIncidentModal(false)}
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
