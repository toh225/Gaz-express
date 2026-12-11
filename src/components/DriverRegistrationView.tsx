import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileCheck2,
  History,
  KeyRound,
  Lock,
  Menu,
  Navigation,
  Radio,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import type {
  AppNotification,
  BottleCapacity,
  DeliveryMission,
  Incident,
  PlatformSettings,
  PlatformUser,
  VehicleType,
} from '../types/gaz';
import {
  getDeliveryStatusLabel,
  getVehicleTypeLabel,
  validateDriverApplication,
  VEHICLE_TYPE_META,
  type DriverRegistrationInput,
  type DriverValidationErrors,
} from '../domain/driverLogic';
import { formatFCFA } from '../domain/orderLogic';

type DriverTab =
  | 'HOME'
  | 'OFFERS'
  | 'ACTIVE'
  | 'INCIDENTS'
  | 'HISTORY'
  | 'REGISTER'
  | 'NOTIFICATIONS';

interface DriverRegistrationViewProps {
  users: PlatformUser[];
  missions: DeliveryMission[];
  incidents: Incident[];
  notifications: AppNotification[];
  settings: PlatformSettings;
  initialPhone?: string;
  onRegisterDriver: (
    input: DriverRegistrationInput,
  ) => Promise<{ user?: PlatformUser; error?: string }>;
  onSetDriverAvailability: (driverId: string, available: boolean) => Promise<{ error?: string }>;
  onRespondMission: (
    missionId: string,
    driverId: string,
    decision: 'ACCEPT' | 'REFUSE' | 'EXPIRE',
  ) => Promise<{ error?: string }>;
  onAdvanceMissionStep: (
    missionId: string,
    nextStatus: DeliveryMission['status'],
    code?: string,
  ) => Promise<{ error?: string }>;
  onCreateIncident: (
    payload: Omit<Incident, 'id' | 'createdAt' | 'assignee' | 'status'>,
  ) => Promise<{ incident?: Incident; error?: string }>;
  onBack: () => void;
  onOpenAdminDashboard: () => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

const ZONES = [
  'Akpakpa, Cotonou',
  'Cadjèhoun, Cotonou',
  'Fidjrossè, Cotonou',
  'Godomey, Abomey-Calavi',
  'Zone Littoral',
];

const CAPACITIES: BottleCapacity[] = ['6kg', '12kg', '13kg', '50kg'];

export const DriverRegistrationView: React.FC<DriverRegistrationViewProps> = ({
  users,
  missions,
  incidents,
  notifications,
  settings,
  initialPhone,
  onRegisterDriver,
  onSetDriverAvailability,
  onRespondMission,
  onAdvanceMissionStep,
  onCreateIncident,
  onBack,
  onOpenAdminDashboard,
  onNotify,
}) => {
  const driverList = useMemo(() => users.filter((u) => u.role === 'DRIVER'), [users]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>(driverList[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<DriverTab>('HOME');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Active mission code inputs
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [deliveryCodeInput, setDeliveryCodeInput] = useState('');
  const [incidentReason, setIncidentReason] = useState('');

  // Registration form state (§8.1)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState(
    initialPhone ? initialPhone.replace('+229', '').trim() : '',
  );
  const [zone, setZone] = useState(ZONES[0]);
  const [vehicleType, setVehicleType] = useState<VehicleType>('TRICYCLE_VENTILE');
  const [plateNumber, setPlateNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [capacities, setCapacities] = useState<BottleCapacity[]>(['6kg', '12kg']);
  const [hasInsurance, setHasInsurance] = useState(false);
  const [hasSafetyKit, setHasSafetyKit] = useState(false);
  const [acceptAdrCharter, setAcceptAdrCharter] = useState(false);
  const [errors, setErrors] = useState<DriverValidationErrors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedUserId, setSubmittedUserId] = useState<string | null>(null);

  const activeDriver =
    driverList.find((d) => d.id === selectedDriverId) ?? driverList[0];

  const liveSubmittedDriver = useMemo(
    () => (submittedUserId ? users.find((u) => u.id === submittedUserId) ?? null : null),
    [users, submittedUserId],
  );

  const proposedMissions = missions.filter(
    (m) => m.status === 'PROPOSED' || m.status === 'SEARCHING',
  );
  const currentMission = missions.find(
    (m) =>
      m.assignedDriverId === activeDriver?.id &&
      m.status !== 'DELIVERED' &&
      m.status !== 'RETURNED',
  ) ?? missions.find((m) => m.status === 'ASSIGNED' || m.status === 'EN_ROUTE_STATION' || m.status === 'ARRIVED_STATION' || m.status === 'PICKED_UP' || m.status === 'EN_ROUTE_CLIENT' || m.status === 'ARRIVED_CLIENT');
  const pastMissions = missions.filter(
    (m) => m.status === 'DELIVERED' || m.status === 'RETURNED' || m.status === 'FAILED',
  );

  const handleToggleAvailability = async () => {
    if (!activeDriver) return;
    const next = !activeDriver.driverDetails?.availableForDispatch;
    const res = await onSetDriverAvailability(activeDriver.id, next);
    if (res.error) onNotify(res.error, 'error');
    else onNotify(next ? 'Statut : Disponible dispatch' : 'Statut : Indisponible', 'info');
  };

  const handleMissionResponse = async (
    missionId: string,
    decision: 'ACCEPT' | 'REFUSE' | 'EXPIRE',
  ) => {
    if (!activeDriver) return;
    const res = await onRespondMission(missionId, activeDriver.id, decision);
    if (res.error) {
      onNotify(res.error, 'error');
    } else {
      onNotify(
        decision === 'ACCEPT'
          ? 'Mission acceptée ! Consultez l’onglet Mission en cours.'
          : decision === 'REFUSE'
          ? 'Proposition refusée : transmise au prochain livreur éligible.'
          : 'Délai expiré (60 s) : proposition passée au prochain livreur.',
        'info',
      );
      if (decision === 'ACCEPT') setActiveTab('ACTIVE');
    }
  };

  const handleStep = async (nextStatus: DeliveryMission['status'], code?: string) => {
    if (!currentMission) return;
    const res = await onAdvanceMissionStep(currentMission.id, nextStatus, code);
    if (res.error) onNotify(res.error, 'error');
    else onNotify(`Statut mission : ${getDeliveryStatusLabel(nextStatus)}`, 'success');
  };

  const handleSubmitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (incidentReason.trim().length < 5) {
      onNotify('Décrivez le motif (minimum 5 caractères).', 'error');
      return;
    }
    const res = await onCreateIncident({
      orderId: currentMission?.orderId,
      orderReference: currentMission?.orderReference,
      category: 'LIVRAISON_ABSENCE',
      severity: 'HIGH',
      author: activeDriver?.name || 'Livreur',
      authorRole: 'DRIVER',
      description: incidentReason.trim(),
    });
    if (res.error) onNotify(res.error, 'error');
    else {
      setIncidentReason('');
      onNotify('Incident / demande de retour enregistré.', 'info');
    }
  };

  const toggleCapacity = (cap: BottleCapacity) => {
    setCapacities((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap],
    );
    setErrors((prev) => ({ ...prev, capacities: undefined }));
  };

  const handleSelectVehicle = (type: VehicleType) => {
    setVehicleType(type);
    setCapacities(VEHICLE_TYPE_META[type].recommendedCaps);
    setErrors((prev) => ({ ...prev, capacities: undefined }));
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    const validation = validateDriverApplication({
      fullName,
      phone,
      zone,
      vehicleType,
      plateNumber,
      licenseNumber,
      capacities,
      hasInsurance,
      hasSafetyKit,
      acceptAdrCharter,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      onNotify('Vérifiez les champs obligatoires du dossier livreur.', 'error');
      return;
    }
    setErrors({});
    setSubmitting(true);
    const res = await onRegisterDriver(validation.normalized);
    setSubmitting(false);
    if (res.error) {
      setServerError(res.error);
      onNotify(res.error, 'error');
      return;
    }
    if (res.user) {
      setSubmittedUserId(res.user.id);
      setSelectedDriverId(res.user.id);
      onNotify(
        `Dossier ${res.user.driverDetails?.applicationRef ?? ''} soumis pour validation.`,
        'success',
      );
    }
  };

  const tabs: { id: DriverTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'HOME', label: 'Accueil / Dispo', icon: Truck },
    { id: 'OFFERS', label: `Propositions (${proposedMissions.length})`, icon: Clock },
    { id: 'ACTIVE', label: 'Mission en cours', icon: Navigation },
    { id: 'INCIDENTS', label: 'Incidents / Retour', icon: AlertTriangle },
    { id: 'HISTORY', label: 'Historique & 70%', icon: History },
    { id: 'REGISTER', label: 'Inscription & Pièces', icon: FileCheck2 },
    { id: 'NOTIFICATIONS', label: 'Notifications', icon: Bell },
  ];

  const activeTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Independent Driver Sidebar (§4 & §8 — symétrique à Station & Admin) */}
        <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col bg-[#14213D] text-white rounded-xl p-4 space-y-5">
          <div className="px-2 space-y-1.5">
            <p className="text-xs font-medium text-[#FA9B5C] inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {settings.globalDeliveryModuleEnabled
                  ? 'Module P2 actif (simu)'
                  : 'Module P2 désactivé'}
              </span>
            </p>
            <h1 className="text-lg font-bold tracking-tight">Espace Livreur</h1>
            <select
              aria-label="Sélectionner un profil livreur"
              value={activeDriver?.id ?? ''}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg bg-white/10 text-white text-xs font-semibold border border-white/20"
            >
              {driverList.map((d) => (
                <option key={d.id} value={d.id} className="text-[#14213D]">
                  {d.name} ({d.status})
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Navigation livreur" className="space-y-1">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs lg:text-sm font-medium flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F26B1D] text-white font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/15 px-2 space-y-2 text-xs text-white/75">
            <div className="flex justify-between">
              <span>Propositions</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {proposedMissions.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Dossiers</span>
              <span className="font-mono font-semibold text-[#FA9B5C] tabular-nums">
                {driverList.length}
              </span>
            </div>
          </div>
        </aside>

        {/* Mobile Driver Switcher & Collapsible Sidebar Drawer */}
        <div className="md:hidden w-full space-y-2.5">
          <select
            aria-label="Sélectionner un profil livreur mobile"
            value={activeDriver?.id ?? ''}
            onChange={(e) => setSelectedDriverId(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-white border border-[#14213D]/15 text-[#14213D] text-sm font-semibold"
          >
            {driverList.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={mobileNavOpen}
            aria-controls="driver-mobile-sidebar"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#14213D] text-white flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-semibold">
              {mobileNavOpen ? (
                <X className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              )}
              <span>Menu Livreur · {activeTabMeta.label}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${mobileNavOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {mobileNavOpen && (
            <nav
              id="driver-mobile-sidebar"
              aria-label="Menu latéral mobile Livreur"
              className="bg-[#14213D] text-white rounded-xl p-3 space-y-1 shadow-md"
            >
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-[#F26B1D] text-white font-semibold'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Main Independent Driver Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          <div className="bg-white rounded-xl border border-[#14213D]/12 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#4A4A4A]">
                Espace Livreur / {activeTabMeta.label}
              </p>
              <h2 className="text-xl font-bold text-[#14213D]">
                Console indépendante Livreur GPL
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#14213D]/15 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retour</span>
              </button>
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configurer en Super Admin
              </button>
            </div>
          </div>

          {/* Conditional P2 Banner (§8 & §17) */}
          <div
            role="status"
            className={`rounded-xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              settings.globalDeliveryModuleEnabled
                ? 'bg-[#E8F5ED] border-[#168B55]/30 text-[#14213D]'
                : 'bg-[#FFF7E6] border-[#F2A900]/45 text-[#14213D]'
            }`}
          >
            <div className="flex items-start gap-3">
              <Lock
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  settings.globalDeliveryModuleEnabled ? 'text-[#168B55]' : 'text-[#B57900]'
                }`}
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-bold">
                  Module conditionnel P2 :{' '}
                  {settings.globalDeliveryModuleEnabled
                    ? 'ACTIVÉ (simulation prototype)'
                    : 'DÉSACTIVÉ PAR DÉFAUT EN PRODUCTION'}
                </p>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">
                  Le transport GPL à domicile reste désactivé jusqu’à validation officielle des règles,
                  véhicules autorisés, équipements, formation, assurance et procédures. Ne jamais
                  présumer qu’une moto ordinaire convient au transport de GPL.
                </p>
              </div>
            </div>
          </div>

      {/* TAB 1: HOME / AVAILABILITY (§8.2) */}
      {activeTab === 'HOME' && activeDriver && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#4A4A4A]">
                  {activeDriver.driverDetails?.applicationRef ?? '#LIV'} · {activeDriver.zone}
                </p>
                <h1 className="text-2xl font-bold text-[#14213D] mt-0.5">{activeDriver.name}</h1>
                <p className="text-xs text-[#4A4A4A] mt-1">
                  Statut dossier :{' '}
                  <strong
                    className={
                      activeDriver.status === 'ACTIVE'
                        ? 'text-[#168B55]'
                        : activeDriver.status === 'PENDING_ADR'
                        ? 'text-[#B57900]'
                        : 'text-[#D62828]'
                    }
                  >
                    {activeDriver.status === 'ACTIVE'
                      ? 'Validé'
                      : activeDriver.status === 'PENDING_ADR'
                      ? 'En vérification'
                      : activeDriver.status}
                  </strong>
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleAvailability}
                disabled={
                  !settings.globalDeliveryModuleEnabled || activeDriver.status !== 'ACTIVE'
                }
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:bg-[#CCCCCC] disabled:text-[#4A4A4A] disabled:cursor-not-allowed ${
                  activeDriver.driverDetails?.availableForDispatch
                    ? 'bg-[#168B55] text-white'
                    : 'bg-[#14213D] text-white'
                }`}
              >
                {!settings.globalDeliveryModuleEnabled
                  ? 'Module P2 désactivé'
                  : activeDriver.status !== 'ACTIVE'
                  ? 'Non validé'
                  : activeDriver.driverDetails?.availableForDispatch
                  ? 'Disponible ✓ (passer indispo)'
                  : 'Se rendre disponible'}
              </button>
            </div>

            {activeDriver.driverDetails && (
              <div className="grid sm:grid-cols-2 gap-4 bg-[#F7F7F5] rounded-xl p-4 text-xs">
                <div>
                  <p className="text-[#4A4A4A]">Véhicule</p>
                  <p className="font-semibold text-[#14213D]">
                    {getVehicleTypeLabel(activeDriver.driverDetails.vehicleType)}
                  </p>
                </div>
                <div>
                  <p className="text-[#4A4A4A]">Plaque &amp; Formats</p>
                  <p className="font-mono font-semibold text-[#14213D]">
                    {activeDriver.driverDetails.plateNumber} ·{' '}
                    {activeDriver.driverDetails.capacities.join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 bg-[#14213D] text-white rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold inline-flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#FA9B5C]" aria-hidden="true" />
              <span>Consignes sécurité GPL (ADR)</span>
            </h2>
            <ul className="space-y-2 text-xs text-white/85 list-disc pl-4">
              <li>Transport vertical sanglé uniquement, compartiment ventilé et extincteur ABC 2 kg.</li>
              <li>Aucune moto ordinaire autorisée sans homologation réglementaire officielle.</li>
              <li>Ne jamais demander le code de livraison client avant la remise physique.</li>
              <li>Aucun GPS permanent requis : utilisez le guidage externe vers la station puis le destinataire.</li>
            </ul>
          </aside>
        </div>
      )}

      {/* TAB 2: EXCLUSIVE MISSION OFFERS (§8.3) */}
      {activeTab === 'OFFERS' && (
        <div className="space-y-4">
          {proposedMissions.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#14213D]/12 p-10 text-center text-sm text-[#4A4A4A]">
              Aucune proposition de mission en attente.
            </div>
          ) : (
            proposedMissions.map((m) => (
              <article
                key={m.id}
                className="bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#C85310] font-semibold">
                      Proposition exclusive · Délai ~{m.offerTimeoutSec} s (hypothèse)
                    </p>
                    <h2 className="text-lg font-bold text-[#14213D] mt-0.5">
                      {m.reference} · {m.quantity} × {m.capacity}
                    </h2>
                    <p className="text-xs text-[#4A4A4A] mt-1">
                      Retrait : {m.stationName} ({m.stationAddress}) → Destination :{' '}
                      {m.destinationAddress} (~{m.distanceIndicativeKm} km)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#4A4A4A]">Part livreur 70 % (frais livraison)</p>
                    <p className="font-mono text-xl font-bold text-[#168B55] tabular-nums">
                      {formatFCFA(m.driverShare70)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#14213D]/10">
                  <button
                    type="button"
                    disabled={!settings.globalDeliveryModuleEnabled}
                    onClick={() => handleMissionResponse(m.id, 'ACCEPT')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#168B55] disabled:bg-[#CCCCCC] text-white text-xs font-semibold cursor-pointer"
                  >
                    Accepter la mission
                  </button>
                  <button
                    type="button"
                    disabled={!settings.globalDeliveryModuleEnabled}
                    onClick={() => handleMissionResponse(m.id, 'REFUSE')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D62828]/35 text-[#D62828] disabled:opacity-40 text-xs font-semibold cursor-pointer"
                  >
                    Refuser
                  </button>
                  <button
                    type="button"
                    disabled={!settings.globalDeliveryModuleEnabled}
                    onClick={() => handleMissionResponse(m.id, 'EXPIRE')}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-[#14213D]/20 text-[#14213D] disabled:opacity-40 text-xs font-semibold cursor-pointer"
                  >
                    Simuler expiration (60 s → suivant)
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 3: ACTIVE MISSION (§8.4, §8.5, §8.6) */}
      {activeTab === 'ACTIVE' && (
        <div className="bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-6">
          {!currentMission ? (
            <p className="text-sm text-[#4A4A4A]">
              Aucune mission active attribuée. Acceptez une proposition pour démarrer.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-[#4A4A4A]">
                    {currentMission.reference} · Statut :{' '}
                    <strong className="text-[#C85310]">
                      {getDeliveryStatusLabel(currentMission.status)}
                    </strong>
                  </p>
                  <h2 className="text-xl font-bold text-[#14213D] mt-1">
                    {currentMission.stationName} → {currentMission.customerName}
                  </h2>
                  <p className="text-xs text-[#4A4A4A] mt-1">
                    Destination : {currentMission.destinationAddress} ({currentMission.quantity} ×{' '}
                    {currentMission.capacity})
                  </p>
                </div>
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(currentMission.destinationAddress + ' Cotonou')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Navigation externe</span>
                </a>
              </div>

              {/* Warning: never ask delivery code before physical handoff (§8.6) */}
              <div className="p-4 rounded-xl bg-[#FDECEC] border border-[#D62828]/30 flex items-start gap-3 text-xs text-[#D62828]">
                <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold">Règle impérative de remise destinataire</p>
                  <p className="mt-0.5 text-[#14213D]">
                    Ne jamais demander le code de livraison au destinataire avant d’avoir remis
                    physiquement la bouteille en main propre. Tentatives :{' '}
                    {currentMission.deliveryCodeAttempts}/{settings.maxCodeAttempts}.
                  </p>
                </div>
              </div>

              {/* Step controls */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[#14213D]/10 space-y-3">
                  <p className="text-xs font-bold text-[#14213D]">
                    1. Prise en charge station (Code retrait : {currentMission.pickupCode})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleStep('EN_ROUTE_STATION')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                    >
                      Vers station
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep('ARRIVED_STATION')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                    >
                      Arrivé station
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pickupCodeInput}
                      onChange={(e) => setPickupCodeInput(e.target.value)}
                      placeholder={currentMission.pickupCode}
                      className="h-10 flex-1 px-3 rounded-lg border border-[#CCCCCC] font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleStep('PICKED_UP', pickupCodeInput)}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirmer prise en charge
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-[#14213D]/10 space-y-3">
                  <p className="text-xs font-bold text-[#14213D]">
                    2. Remise destinataire (Code livraison : {currentMission.deliveryCode})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleStep('EN_ROUTE_CLIENT')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                    >
                      Vers destinataire
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep('ARRIVED_CLIENT')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                    >
                      Arrivé destinataire
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#F26B1D] shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      value={deliveryCodeInput}
                      onChange={(e) => setDeliveryCodeInput(e.target.value)}
                      placeholder={currentMission.deliveryCode}
                      className="h-10 flex-1 px-3 rounded-lg border border-[#CCCCCC] font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleStep('DELIVERED', deliveryCodeInput)}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#168B55] text-white text-xs font-semibold cursor-pointer"
                    >
                      Valider remise
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: INCIDENTS / RETURN (§8.7) */}
      {activeTab === 'INCIDENTS' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitIncident}
            className="lg:col-span-6 bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#14213D]">Déclarer incident / retour station</h2>
            <p className="text-xs text-[#4A4A4A]">
              Motifs : absence client, injoignable, adresse erronée, refus destinataire, incident
              véhicule, produit ou sécurité GPL.
            </p>
            <textarea
              rows={3}
              value={incidentReason}
              onChange={(e) => setIncidentReason(e.target.value)}
              placeholder="Décrivez l’incident et la demande de retour autorisé…"
              className="w-full p-3 rounded-lg border border-[#CCCCCC] text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D62828] text-white text-xs font-semibold cursor-pointer"
            >
              Déclarer et demander retour station
            </button>
          </form>

          <div className="lg:col-span-6 bg-white rounded-xl border border-[#14213D]/12 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#14213D]">Incidents livraison suivis</h2>
            {incidents.length === 0 ? (
              <p className="text-xs text-[#4A4A4A]">Aucun incident déclaré.</p>
            ) : (
              <div className="divide-y divide-[#14213D]/10 text-xs">
                {incidents.slice(0, 5).map((inc) => (
                  <div key={inc.id} className="py-3 space-y-1">
                    <p className="font-bold text-[#14213D]">
                      {inc.category} · {inc.status}
                    </p>
                    <p className="text-[#4A4A4A]">{inc.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: HISTORY & 70% EARNINGS (§8.8) */}
      {activeTab === 'HISTORY' && (
        <div className="bg-white rounded-xl border border-[#14213D]/12 overflow-hidden">
          <div className="p-5 border-b border-[#14213D]/10">
            <h2 className="text-base font-bold text-[#14213D]">Historique missions &amp; gains</h2>
            <p className="text-xs text-[#4A4A4A]">
              Part livreur 70 % calculée uniquement sur les frais de livraison (jamais sur le prix de
              la bouteille).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#14213D]/10 bg-[#F7F7F5] text-xs font-semibold text-[#4A4A4A]">
                  <th className="py-3 px-4">Mission</th>
                  <th className="py-3 px-4">Trajet</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Frais livraison</th>
                  <th className="py-3 px-4 text-right">Part livreur (70 %)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14213D]/10">
                {[...pastMissions, ...proposedMissions].map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-mono text-xs">{m.reference}</td>
                    <td className="py-3 px-4 text-xs">
                      {m.stationName} → {m.destinationZone}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#14213D]">
                      {getDeliveryStatusLabel(m.status)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatFCFA(m.deliveryFee)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#168B55]">
                      {formatFCFA(m.driverShare70)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: REGISTER / DOCUMENTS (§8.1) */}
      {activeTab === 'REGISTER' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-7 min-w-0 bg-white rounded-xl border border-[#14213D]/12 p-6 sm:p-8 shadow-sm">
            {liveSubmittedDriver ? (
              <div className="space-y-6">
                <div className="rounded-xl p-5 border bg-[#FFF7E6] border-[#F2A900]/40 flex items-start gap-4">
                  <ClipboardCheck className="w-6 h-6 text-[#B57900] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-bold text-[#14213D]">
                      Dossier {liveSubmittedDriver.driverDetails?.applicationRef ?? '#LIV'}
                    </p>
                    <h2 className="text-xl font-bold text-[#14213D]">
                      Candidature enregistrée — En attente de validation ADR
                    </h2>
                    <p className="text-sm text-[#4A4A4A]">
                      Votre dossier a été transmis au Super Admin pour contrôle des documents et du
                      véhicule.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onOpenAdminDashboard}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#14213D] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" aria-hidden="true" />
                    <span>Voir dans Super Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedUserId(null)}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold cursor-pointer"
                  >
                    Nouveau dossier
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitRegistration} className="space-y-6" noValidate>
                <div>
                  <h2 className="text-xl font-bold text-[#14213D]">
                    Dossier d’éligibilité livreur GPL
                  </h2>
                  <p className="text-xs text-[#4A4A4A] mt-1">
                    Ne jamais présumer qu’une moto ordinaire convient au transport de GPL.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="driver-name" className="block text-sm font-medium text-[#14213D] mb-1">
                      Nom complet <span className="text-[#D62828]">*</span>
                    </label>
                    <input
                      id="driver-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setErrors((p) => ({ ...p, fullName: undefined }));
                      }}
                      placeholder="Ex. Bio Sanni"
                      className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-[#D62828]">{errors.fullName}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="driver-phone" className="block text-sm font-medium text-[#14213D] mb-1">
                      Téléphone (+229) <span className="text-[#D62828]">*</span>
                    </label>
                    <input
                      id="driver-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setErrors((p) => ({ ...p, phone: undefined }));
                      }}
                      placeholder="96 11 22 33"
                      className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm font-mono"
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-[#D62828]">{errors.phone}</p>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  {(['TRICYCLE_VENTILE', 'FOURGONNETTE_ADR', 'MOTO_CARGO'] as VehicleType[]).map(
                    (type) => {
                      const meta = VEHICLE_TYPE_META[type];
                      const active = vehicleType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleSelectVehicle(type)}
                          className={`p-3 rounded-xl border text-left space-y-1 cursor-pointer ${
                            active
                              ? 'border-[#F26B1D] bg-[#F26B1D]/5 ring-1 ring-[#F26B1D]'
                              : 'border-[#14213D]/15 bg-white'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#14213D]">{meta.label}</p>
                          <p className="text-[11px] text-[#4A4A4A]">{meta.hint}</p>
                        </button>
                      );
                    },
                  )}
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="driver-zone" className="block text-xs font-semibold text-[#14213D] mb-1">
                      Zone
                    </label>
                    <select
                      id="driver-zone"
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm bg-white"
                    >
                      {ZONES.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="driver-plate" className="block text-xs font-semibold text-[#14213D] mb-1">
                      Immatriculation <span className="text-[#D62828]">*</span>
                    </label>
                    <input
                      id="driver-plate"
                      type="text"
                      value={plateNumber}
                      onChange={(e) => {
                        setPlateNumber(e.target.value);
                        setErrors((p) => ({ ...p, plateNumber: undefined }));
                      }}
                      placeholder="BJ 4821 RB"
                      className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm font-mono uppercase"
                    />
                    {errors.plateNumber && (
                      <p className="mt-1 text-xs text-[#D62828]">{errors.plateNumber}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="driver-license" className="block text-xs font-semibold text-[#14213D] mb-1">
                      N° Permis <span className="text-[#D62828]">*</span>
                    </label>
                    <input
                      id="driver-license"
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => {
                        setLicenseNumber(e.target.value);
                        setErrors((p) => ({ ...p, licenseNumber: undefined }));
                      }}
                      placeholder="BN-884120"
                      className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm font-mono uppercase"
                    />
                    {errors.licenseNumber && (
                      <p className="mt-1 text-xs text-[#D62828]">{errors.licenseNumber}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {CAPACITIES.map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => toggleCapacity(cap)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        capacities.includes(cap)
                          ? 'bg-[#14213D] border-[#14213D] text-white'
                          : 'bg-white border-[#CCCCCC] text-[#14213D]'
                      }`}
                    >
                      {cap}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 text-xs text-[#4A4A4A]">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasInsurance}
                      onChange={(e) => setHasInsurance(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#F26B1D]"
                    />
                    <span>Assurance transport &amp; responsabilité civile en cours de validité</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasSafetyKit}
                      onChange={(e) => setHasSafetyKit(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#F26B1D]"
                    />
                    <span>Extincteur 2 kg ABC + sangles maintien vertical + compartiment ventilé</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptAdrCharter}
                      onChange={(e) => setAcceptAdrCharter(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#F26B1D]"
                    />
                    <span>Acceptation charte sécurité GPL et contrôle physique avant activation</span>
                  </label>
                  {errors.compliance && (
                    <p className="text-xs text-[#D62828]">{errors.compliance}</p>
                  )}
                </div>

                {serverError && <p className="text-xs text-[#D62828]">{serverError}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-lg bg-[#F26B1D] text-white font-semibold text-sm cursor-pointer"
                >
                  {submitting ? 'Envoi…' : 'Soumettre le dossier livreur'}
                </button>
              </form>
            )}
          </section>

          <aside className="lg:col-span-5 bg-white rounded-xl border border-[#14213D]/12 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#14213D]">
              Dossiers livreurs ({driverList.length})
            </h3>
            <div className="divide-y divide-[#14213D]/10 text-xs">
              {driverList.map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#14213D]">{d.name}</p>
                    <p className="text-[#4A4A4A]">
                      {d.zone} · {d.driverDetails?.plateNumber}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      d.status === 'ACTIVE'
                        ? 'text-[#168B55]'
                        : d.status === 'PENDING_ADR'
                        ? 'text-[#B57900]'
                        : 'text-[#D62828]'
                    }`}
                  >
                    {d.status === 'ACTIVE'
                      ? 'Validé'
                      : d.status === 'PENDING_ADR'
                      ? 'En vérification'
                      : 'Suspendu'}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 7: NOTIFICATIONS */}
      {activeTab === 'NOTIFICATIONS' && (
        <div className="bg-white rounded-xl border border-[#14213D]/12 divide-y divide-[#14213D]/10">
          {notifications.slice(0, 8).map((n) => (
            <div key={n.id} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-[#14213D]">{n.title}</p>
                <p className="text-[#4A4A4A] mt-0.5">{n.message}</p>
              </div>
              <span className="text-[#4A4A4A]">{n.timestamp}</span>
            </div>
          ))}
        </div>
      )}
        </div>
      </div>
    </div>
  );
};
