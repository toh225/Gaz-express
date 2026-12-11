import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateDriverApplicationRef,
  getDeliveryStatusLabel,
  getVehicleTypeLabel,
  validateDriverApplication,
  verifyDeliveryProofCode,
} from './driverLogic';

test('validateDriverApplication accepts complete valid driver dossier', () => {
  const res = validateDriverApplication({
    fullName: 'Bio Sanni',
    phone: '96 11 22 33',
    zone: 'Akpakpa / Cotonou Est',
    vehicleType: 'TRICYCLE_VENTILE',
    plateNumber: 'bj 4821 rb',
    licenseNumber: 'bj-perm-9012',
    capacities: ['6kg', '12kg'],
    hasInsurance: true,
    hasSafetyKit: true,
    acceptAdrCharter: true,
  });

  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.normalized.phone, '+229 96 11 22 33');
    assert.equal(res.normalized.plateNumber, 'BJ 4821 RB');
    assert.equal(res.normalized.licenseNumber, 'BJ-PERM-9012');
  }
});

test('validateDriverApplication rejects missing phone, plate, capacities, and compliance checkboxes', () => {
  const res = validateDriverApplication({
    fullName: 'Ab',
    phone: '123',
    zone: '',
    vehicleType: 'MOTO_CARGO',
    plateNumber: '',
    licenseNumber: '',
    capacities: [],
    hasInsurance: true,
    hasSafetyKit: false,
    acceptAdrCharter: true,
  });

  assert.equal(res.valid, false);
  if (!res.valid) {
    assert.ok(res.errors.fullName);
    assert.ok(res.errors.phone);
    assert.ok(res.errors.zone);
    assert.ok(res.errors.plateNumber);
    assert.ok(res.errors.licenseNumber);
    assert.ok(res.errors.capacities);
    assert.ok(res.errors.compliance);
  }
});

test('verifyDeliveryProofCode validates code and locks after max attempts', () => {
  const ok = verifyDeliveryProofCode({
    expectedCode: '#GAZ-4829',
    enteredCode: 'gaz4829',
    attemptsUsed: 0,
    maxAttempts: 3,
  });
  assert.equal(ok.ok, true);

  const bad = verifyDeliveryProofCode({
    expectedCode: '7412',
    enteredCode: '0000',
    attemptsUsed: 2,
    maxAttempts: 3,
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.locked, true);
  }
});

test('generateDriverApplicationRef and status labels resolve cleanly', () => {
  assert.equal(generateDriverApplicationRef(420), '#LIV-1420');
  assert.equal(getVehicleTypeLabel('FOURGONNETTE_ADR'), 'Fourgonnette équipée ADR');
  assert.equal(getDeliveryStatusLabel('PROPOSED'), 'Proposition exclusive');
});
