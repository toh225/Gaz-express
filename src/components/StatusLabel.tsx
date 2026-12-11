import React from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Info,
  PackageCheck,
  ShieldAlert,
  Truck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { OrderStatus, StockStatus } from '../types/gaz';
import { getOrderStatusLabel, getStockStatusLabel } from '../domain/orderLogic';

export const StockStatusText: React.FC<{
  status: StockStatus;
  stock?: number;
  reserved?: number;
}> = ({ status, stock, reserved }) => {
  const label = getStockStatusLabel(status);
  if (status === 'AVAILABLE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168B55] tabular-nums">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {label}
          {typeof stock === 'number' ? ` (${stock} dispo)` : ''}
        </span>
      </span>
    );
  }
  if (status === 'LOW' || status === 'STALE' || status === 'RESERVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B57900] tabular-nums">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {label}
          {status === 'LOW' && typeof stock === 'number' ? ` (${stock} dispo)` : ''}
          {status === 'RESERVED' && typeof reserved === 'number' ? ` (${reserved} rés.)` : ''}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D62828] tabular-nums">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const OrderStatusText: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const label = getOrderStatusLabel(status);
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168B55]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'READY_FOR_PICKUP':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168B55]">
          <PackageCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'IN_DELIVERY':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C85310]">
          <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'PREPARING':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C85310]">
          <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'STATION_ACCEPTED':
    case 'CONFIRMED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'PENDING_PAYMENT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B57900]">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'INCIDENT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D62828]">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'REFUSED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D62828]">
          <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'PAYMENT_FAILED':
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D62828]">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
  }
};

export const ConditionalDeliveryText: React.FC<{ enabled?: boolean }> = ({ enabled }) =>
  enabled ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168B55]">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Activée (zone agréée)</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B57900]">
      <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Conditionnelle · Désactivée</span>
    </span>
  );
