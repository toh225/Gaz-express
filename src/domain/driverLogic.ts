import type { BottleCapacity, DeliveryStatus, VehicleType } from '../types/gaz';
import { formatBeninPhoneDisplay, isValidBeninPhone } from './orderLogic';

export interface DriverRegistrationInput {
  fullName: string;
  phone: string;
  zone: string;
  vehicleType: VehicleType;
  plateNumber: string;
  licenseNumber: string;
  capacities: BottleCapacity[];
  hasInsurance: boolean;
  hasSafetyKit: boolean;
  acceptAdrCharter: boolean;
}

export type DriverValidationErrors = Partial<
  Record<
    | 'fullName'
    | 'phone'
    | 'zone'
    | 'plateNumber'
    | 'licenseNumber'
    | 'capacities'
    | 'compliance',
    string
  >
>;

export const VEHICLE_TYPE_META: Record<
  VehicleType,
  { label: string; hint: string; recommendedCaps: BottleCapacity[] }
> = {
  TRICYCLE_VENTILE: {
    label: 'Tricycle ventilé (à valider)',
    hint: 'Arceau de maintien vertical + compartiment ouvert ventilé',
    recommendedCaps: ['6kg', '12kg', '13kg'],
  },
  FOURGONNETTE_ADR: {
    label: 'Fourgonnette équipée ADR',
    hint: 'Aération haute/basse, sangles homologuées, jusqu’à 50 kg',
    recommendedCaps: ['6kg', '12kg', '13kg', '50kg'],
  },
  MOTO_CARGO: {
    label: 'Moto cargo sécurisée (sous avis)',
    hint: 'Ne jamais présumer qu’une moto ordinaire convient au GPL — validation stricte requise',
    recommendedCaps: ['6kg'],
  },
};

export function getVehicleTypeLabel(type: VehicleType): string {
  return VEHICLE_TYPE_META[type]?.label ?? type;
}

export function generateDriverApplicationRef(seedNumber?: number): string {
  const num =
    typeof seedNumber === 'number'
      ? (Math.abs(Math.floor(seedNumber)) % 9000) + 1000
      : Math.floor(1000 + Math.random() * 9000);
  return `#LIV-${num}`;
}

export function getDeliveryStatusLabel(status: DeliveryStatus): string {
  switch (status) {
    case 'SEARCHING':
      return 'Recherche livreur';
    case 'PROPOSED':
      return 'Proposition exclusive';
    case 'ASSIGNED':
      return 'Attribuée';
    case 'EN_ROUTE_STATION':
      return 'Vers station';
    case 'ARRIVED_STATION':
      return 'Arrivé station';
    case 'PICKED_UP':
      return 'Prise en charge';
    case 'EN_ROUTE_CLIENT':
      return 'Vers destinataire';
    case 'ARRIVED_CLIENT':
      return 'Arrivé destinataire';
    case 'DELIVERED':
      return 'Livré';
    case 'FAILED':
      return 'Échec';
    case 'RETURN_REQUESTED':
      return 'Retour demandé';
    case 'RETURNED':
      return 'Retourné';
    case 'INCIDENT':
      return 'Incident';
  }
}

export function verifyDeliveryProofCode(params: {
  expectedCode: string;
  enteredCode: string;
  attemptsUsed: number;
  maxAttempts?: number;
}): { ok: true } | { ok: false; locked: boolean; reason: string } {
  const maxAttempts = params.maxAttempts ?? 3;
  if (params.attemptsUsed >= maxAttempts) {
    return {
      ok: false,
      locked: true,
      reason: 'Tentatives dépassées. Action verrouillée pour sécurité — contactez le support.',
    };
  }
  const cleanExpected = params.expectedCode.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const cleanEntered = params.enteredCode.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!cleanEntered || cleanEntered !== cleanExpected) {
    const remaining = Math.max(0, maxAttempts - (params.attemptsUsed + 1));
    return {
      ok: false,
      locked: remaining === 0,
      reason:
        remaining > 0
          ? `Code invalide. Il reste ${remaining} tentative(s).`
          : 'Code invalide et tentatives dépassées. Veuillez escalader au support.',
    };
  }
  return { ok: true };
}

export function validateDriverApplication(
  input: DriverRegistrationInput,
):
  | { valid: true; normalized: DriverRegistrationInput }
  | { valid: false; errors: DriverValidationErrors } {
  const errors: DriverValidationErrors = {};
  const fullName = input.fullName.trim();
  const zone = input.zone.trim();
  const plateNumber = input.plateNumber.trim().toUpperCase();
  const licenseNumber = input.licenseNumber.trim().toUpperCase();

  if (fullName.length < 3) {
    errors.fullName = 'Veuillez saisir votre nom complet (minimum 3 caractères).';
  }
  if (!isValidBeninPhone(input.phone)) {
    errors.phone = 'Numéro béninois invalide : 8 à 10 chiffres requis (ex. 95 31 70 11).';
  }
  if (!zone) {
    errors.zone = 'Sélectionnez votre zone principale d’intervention.';
  }
  if (plateNumber.length < 4) {
    errors.plateNumber = 'Renseignez l’immatriculation du véhicule (ex. BJ 4821 RB).';
  }
  if (licenseNumber.length < 4) {
    errors.licenseNumber = 'Renseignez votre numéro de permis de conduire en cours de validité.';
  }
  if (!input.capacities || input.capacities.length === 0) {
    errors.capacities = 'Sélectionnez au moins un format de bouteille pris en charge.';
  }
  if (!input.hasInsurance || !input.hasSafetyKit || !input.acceptAdrCharter) {
    errors.compliance =
      'L’assurance, l’équipement sécurité GPL et la charte réglementaire sont obligatoires.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    normalized: {
      ...input,
      fullName,
      phone: formatBeninPhoneDisplay(input.phone),
      zone,
      plateNumber,
      licenseNumber,
    },
  };
}
