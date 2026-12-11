import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDeliverySplit,
  calculateOrderPricing,
  canAdvanceOrderStatus,
  computeAvailableStock,
  createCommissionSnapshot,
  filterAndSortStations,
  formatBeninPhoneDisplay,
  formatFCFA,
  generateWithdrawalCode,
  getCapacityAvailability,
  getOperationCopy,
  isValidBeninPhone,
} from './orderLogic';
import { INITIAL_CONVENTIONS, INITIAL_STATIONS } from '../data/seed';

test('formatFCFA formats integers cleanly without decimals', () => {
  assert.equal(formatFCFA(3500), '3\u00A0500\u00A0FCFA');
  assert.equal(formatFCFA(0), '0\u00A0FCFA');
  assert.equal(formatFCFA(28000), '28\u00A0000\u00A0FCFA');
});

test('Benin phone validation and formatting accepts 8-10 local digits', () => {
  assert.equal(isValidBeninPhone('+229 97 12 34 56'), true);
  assert.equal(isValidBeninPhone('0197123456'), true);
  assert.equal(isValidBeninPhone('12345'), false);
  assert.equal(formatBeninPhoneDisplay('97123456'), '+229 97 12 34 56');
});

test('calculateOrderPricing never adds station commission to client invoice and separates delivery fee', () => {
  const pickup = calculateOrderPricing({
    unitPrice: 28000,
    quantity: 1,
    receptionMode: 'PICKUP',
  });
  assert.equal(pickup.subtotal, 28000);
  assert.equal(pickup.deliveryFee, 0);
  assert.equal(pickup.otherFees, 0);
  assert.equal(pickup.total, 28000);

  const delivery = calculateOrderPricing({
    unitPrice: 3500,
    quantity: 2,
    receptionMode: 'DELIVERY',
    deliveryFee: 700,
  });
  assert.equal(delivery.subtotal, 7000);
  assert.equal(delivery.deliveryFee, 700);
  assert.equal(delivery.total, 7700);
});

test('createCommissionSnapshot computes station-borne commission on FULL_BOTTLE_SALE only by default', () => {
  const conv = INITIAL_CONVENTIONS[0];
  const saleSnap = createCommissionSnapshot({
    stationId: 'st-akpakpa',
    operation: 'FULL_BOTTLE_SALE',
    subtotal: 28000,
    convention: conv,
  });
  assert.equal(saleSnap.ratePct, 3);
  assert.equal(saleSnap.isNegotiationHypothesis, true);
  assert.equal(saleSnap.commissionAmount, 840);
  assert.equal(saleSnap.stationNetAmount, 27160);

  const exSnap = createCommissionSnapshot({
    stationId: 'st-akpakpa',
    operation: 'EXCHANGE',
    subtotal: 3500,
    convention: conv,
  });
  assert.equal(exSnap.commissionAmount, 0);
  assert.equal(exSnap.stationNetAmount, 3500);
});

test('calculateDeliverySplit enforces 70% driver / 30% GAZ EXPRESS on delivery fee only', () => {
  const split = calculateDeliverySplit(1000);
  assert.equal(split.driverSharePct, 70);
  assert.equal(split.platformSharePct, 30);
  assert.equal(split.driverAmount, 700);
  assert.equal(split.platformAmount, 300);
});

test('computeAvailableStock keeps physical and reserved distinct', () => {
  assert.equal(computeAvailableStock(19, 1), 18);
  assert.equal(computeAvailableStock(4, 6), 0);
});

test('getOperationCopy distinguishes EXCHANGE vs FULL_BOTTLE_SALE vs REFILL', () => {
  const ex = getOperationCopy('EXCHANGE');
  const full = getOperationCopy('FULL_BOTTLE_SALE');
  const refill = getOperationCopy('REFILL');
  assert.equal(ex.requiresEmptyBottle, true);
  assert.equal(full.requiresEmptyBottle, false);
  assert.match(full.bottleRequirement, /Aucune bouteille vide/);
  assert.match(refill.bottleRequirement, /GAZ EXPRESS ne remplit pas/);
});

test('station capacity availability detects out-of-stock at Fidjrossè 12kg and stale status', () => {
  const fidjrosse = INITIAL_STATIONS.find((s) => s.id === 'st-fidjrosse');
  assert.ok(fidjrosse);
  const avail12 = getCapacityAvailability(fidjrosse, '12kg', 'EXCHANGE');
  assert.equal(avail12.available, false);
  const avail6 = getCapacityAvailability(fidjrosse, '6kg', 'EXCHANGE');
  assert.equal(avail6.isStale, true);
  assert.equal(avail6.status, 'STALE');
});

test('filterAndSortStations respects minQuantity and places available stations first', () => {
  const sorted = filterAndSortStations(INITIAL_STATIONS, {
    capacity: '12kg',
    operation: 'EXCHANGE',
    minQuantity: 1,
    sortBy: 'distance',
  });
  assert.equal(sorted.length, INITIAL_STATIONS.length);
  const last = sorted[sorted.length - 1];
  assert.equal(last.id, 'st-fidjrosse');
});

test('order state machine advances sequentially through station acceptance', () => {
  assert.equal(canAdvanceOrderStatus('CONFIRMED', 'PICKUP'), 'STATION_ACCEPTED');
  assert.equal(canAdvanceOrderStatus('STATION_ACCEPTED', 'PICKUP'), 'PREPARING');
  assert.equal(canAdvanceOrderStatus('PREPARING', 'PICKUP'), 'READY_FOR_PICKUP');
  assert.equal(canAdvanceOrderStatus('READY_FOR_PICKUP', 'PICKUP'), 'COMPLETED');
  assert.equal(canAdvanceOrderStatus('READY_FOR_PICKUP', 'DELIVERY'), 'IN_DELIVERY');
  assert.equal(canAdvanceOrderStatus('IN_DELIVERY', 'DELIVERY'), 'COMPLETED');
  assert.equal(canAdvanceOrderStatus('COMPLETED', 'PICKUP'), null);
});

test('generateWithdrawalCode produces #GAZ-XXXX format', () => {
  assert.equal(generateWithdrawalCode(4829), '#GAZ-5829');
  assert.match(generateWithdrawalCode(), /^#GAZ-\d{4}$/);
});
