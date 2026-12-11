import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditCsv,
  buildStationRevenueSummaries,
  computeAdminKpis,
  filterAdminOrders,
} from './adminLogic';
import { INITIAL_INCIDENTS, INITIAL_ORDERS, INITIAL_STATIONS } from '../data/seed';

test('computeAdminKpis aggregates paid client revenue, station-borne commissions, and distinct stock', () => {
  const kpis = computeAdminKpis(INITIAL_ORDERS, INITIAL_STATIONS, INITIAL_INCIDENTS);
  // Paid orders in seed: 3500 + 28000 = 31500
  assert.equal(kpis.totalRevenueFCFA, 31500);
  // Station-borne commissions: 0 + 840 = 840
  assert.equal(kpis.totalCommissionsFCFA, 840);
  assert.equal(kpis.totalStationDueFCFA, 31500 - 840);
  assert.equal(kpis.paidOrdersCount, 2);
  assert.equal(kpis.activeOrdersCount, 1);
  assert.equal(kpis.failedOrPendingCount, 2);
  assert.equal(kpis.paymentSuccessRatePct, 50);
  assert.equal(kpis.totalReservedStock, 1);
  assert.equal(kpis.totalAvailableStock, kpis.totalPhysicalStock - kpis.totalReservedStock);
  assert.equal(kpis.openIncidentsCount, 2);
});

test('buildStationRevenueSummaries computes per-station net and commissions', () => {
  const summaries = buildStationRevenueSummaries(INITIAL_ORDERS, INITIAL_STATIONS);
  assert.equal(summaries.length, INITIAL_STATIONS.length);
  const akpakpa = summaries.find((s) => s.stationId === 'st-akpakpa');
  assert.ok(akpakpa);
  assert.equal(akpakpa.ordersCount, 1);
  assert.equal(akpakpa.revenueFCFA, 3500);
  assert.equal(akpakpa.reservedStock, 1);
});

test('filterAdminOrders filters by status, station, and search query', () => {
  const onlyFailed = filterAdminOrders(INITIAL_ORDERS, { status: 'PAYMENT_FAILED' });
  assert.equal(onlyFailed.length, 1);
  assert.equal(onlyFailed[0].id, 'ord-fail-001');

  const bySearch = filterAdminOrders(INITIAL_ORDERS, { search: '#GAZ-4829' });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'ord-live-004');
});

test('buildAuditCsv generates valid semicolon-delimited report with station commission column', () => {
  const csv = buildAuditCsv(INITIAL_ORDERS);
  const lines = csv.split('\n');
  assert.equal(lines.length, INITIAL_ORDERS.length + 1);
  assert.match(lines[0], /^Reference;CodeRetrait;.*CommissionStationFCFA;/);
});
