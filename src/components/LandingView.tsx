import React from 'react';
import {
  ArrowRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import type { OperationType, Station, ZoneConfig } from '../types/gaz';
import { formatFCFA, getCapacityAvailability } from '../domain/orderLogic';
import { StockStatusText } from './StatusLabel';

interface LandingViewProps {
  stations: Station[];
  zones: ZoneConfig[];
  onStartOrder: (operation?: OperationType) => void;
  onLogin: () => void;
  onOpenStationConsole: () => void;
  onOpenDriverSpace: () => void;
  onOpenAdminDashboard: () => void;
  onOpenHelp: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  stations,
  zones,
  onStartOrder,
  onLogin,
  onOpenStationConsole,
  onOpenDriverSpace,
  onOpenAdminDashboard,
  onOpenHelp,
}) => {
  const services = [
    {
      id: 'exchange',
      title: 'Échange vide contre pleine',
      tag: 'EXCHANGE · Parcours prioritaire',
      description:
        'Déposez votre bouteille vide admissible en station partenaire et repartez immédiatement avec une bouteille pleine scellée et contrôlée.',
      image: '/src/assets/images/service_exchange_lpg_1796953580705.jpg',
      alt: 'Agent de station remettant une bouteille de gaz GPL pleine lors d’un échange',
      cta: 'Commander un échange',
      onClick: () => onStartOrder('EXCHANGE'),
    },
    {
      id: 'full-bottle',
      title: 'Achat de bouteille pleine sans échange',
      tag: 'FULL_BOTTLE_SALE · Aucune bouteille vide requise',
      description:
        'Premier équipement ou bouteille supplémentaire : achetez une bouteille pleine prête à l’emploi sans fournir de bouteille vide.',
      image: '/src/assets/images/service_full_bottle_sale_1796953579855.jpg',
      alt: 'Bouteilles de gaz GPL neuves et scellées de 6 kg et 12 kg en dépôt partenaire',
      cta: 'Acheter sans échange',
      onClick: () => onStartOrder('FULL_BOTTLE_SALE'),
    },
    {
      id: 'mobile-money',
      title: 'Paiement Mobile Money & preuve de retrait',
      tag: 'Moov · MTN · Wave · Vérification serveur',
      description:
        'Payez par Mobile Money avec confirmation serveur fiable et recevez votre code unique #GAZ à présenter au guichet station.',
      image: '/src/assets/images/service_mobile_money_pickup_1796953580451.jpg',
      alt: 'Cliente présentant sa confirmation Mobile Money au comptoir de la station GPL',
      cta: 'Comparer les stations',
      onClick: () => onStartOrder('EXCHANGE'),
    },
    {
      id: 'adr-delivery',
      title: 'Transport GPL encadré (Module P2)',
      tag: 'Conditionnel · Désactivé par défaut en production',
      description:
        'Conçu pour des véhicules ventilés et livreurs certifiés GPL. Activé uniquement après validation réglementaire, technique et assurantielle.',
      image: '/src/assets/images/service_adr_transport_1796953580369.jpg',
      alt: 'Tricycle utilitaire ventilé équipé de casiers sanglés et extincteur pour le transport GPL',
      cta: 'Explorer Espace Livreur',
      onClick: onOpenDriverSpace,
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Hero section */}
      <section className="bg-[#14213D] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-[#FA9B5C] tracking-wide">
              Cotonou &amp; Grand Nokoué · Intermédiation GPL vérifiée
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.12] tracking-tight text-balance">
              Commandez votre gaz GPL en toute confiance, retirez en station sans attente
            </h1>
            <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Comparez le stock disponible en temps réel dans les stations partenaires, choisissez
              l’échange ou l’achat sans échange, payez par Mobile Money et présentez votre code
              sécurisé au comptoir.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onStartOrder('EXCHANGE')}
                className="min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] active:scale-[0.98] text-white font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Trouver une bouteille</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="min-h-[48px] px-5 py-3 rounded-lg border border-white/25 hover:bg-white/10 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Connexion / Inscription (+229)
              </button>
            </div>

            <div className="pt-4 border-t border-white/15 grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">
                  {stations.filter((s) => s.verified).length} stations
                </p>
                <p className="text-white/70 text-xs mt-0.5">Retrait en station actif</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">3 450 FCFA*</p>
                <p className="text-white/70 text-xs mt-0.5">Exemple échange 6 kg</p>
              </div>
              <div>
                <p className="font-mono text-base sm:text-lg font-bold text-white whitespace-nowrap">
                  Moov · MTN · Wave
                </p>
                <p className="text-white/70 text-xs mt-0.5">Confirmation serveur</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[440px] rounded-xl overflow-hidden bg-[#1A2A4A]">
            <img
              src="/src/assets/images/hero_cotonou_lpg_1796929675714.jpg"
              alt="Station partenaire GAZ EXPRESS à Cotonou avec bouteilles GPL"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/85 via-[#14213D]/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs text-white/80">Retrait prioritaire au MVP</p>
                <p className="text-base font-semibold text-white">
                  Stock disponible réel · Aucune commission ajoutée à la facture client
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-white bg-[#14213D]/90 px-3 py-1.5 rounded-md border border-white/20">
                #GAZ-4829
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Services Showcase with Rich Illustration Photography */}
      <section id="nos-services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14213D] text-balance">
              Les services de la plateforme GAZ EXPRESS
            </h2>
            <p className="text-[#4A4A4A] text-base">
              Une plateforme d’intermédiation transparente entre usagers, stations partenaires
              vérifiées et acteurs habilités (GAZ EXPRESS ne remplit pas les bouteilles).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#168B55]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Tarifs nets · Stock physique &amp; réservé distincts</span>
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {services.map((srv) => (
            <article
              key={srv.id}
              className="bg-white rounded-xl border border-[#14213D]/10 overflow-hidden shadow-sm flex flex-col sm:flex-row items-stretch"
            >
              <div className="sm:w-56 aspect-[4/3] sm:aspect-auto bg-gradient-to-br from-[#14213D]/10 to-[#F26B1D]/15 shrink-0 overflow-hidden">
                <img
                  src={srv.image}
                  alt={srv.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#C85310]">{srv.tag}</p>
                  <h3 className="text-lg font-bold text-[#14213D]">{srv.title}</h3>
                  <p className="text-sm text-[#4A4A4A] leading-relaxed">{srv.description}</p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={srv.onClick}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{srv.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live Stations Preview */}
      <section id="stations-apercu" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14213D]">
              Stations partenaires &amp; zones desservies
            </h2>
            <p className="mt-1 text-sm text-[#4A4A4A]">
              * Tarifs, capacités et horaires affichés à titre d’exemple fictif (paramètres réels à
              confirmer avec chaque station).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartOrder('EXCHANGE')}
            className="min-h-[44px] px-4 py-2 rounded-lg border-2 border-[#F26B1D] text-[#C85310] hover:bg-[#F26B1D]/5 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lancer une recherche
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stations.map((station) => {
            const avail6 = getCapacityAvailability(station, '6kg', 'EXCHANGE');
            const avail12 = getCapacityAvailability(station, '12kg', 'EXCHANGE');
            return (
              <article
                key={station.id}
                className="bg-white rounded-xl overflow-hidden border border-[#14213D]/10 shadow-sm flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#E8E8E4] overflow-hidden">
                  <img
                    src={station.imageUrl}
                    alt={`${station.name} à ${station.quartier}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-[#4A4A4A] flex items-center gap-1.5">
                      <span>{station.quartier}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{station.distanceKm} km</span>
                    </p>
                    <h3 className="text-base font-semibold text-[#14213D] mt-1">{station.name}</h3>
                    <p className="text-xs text-[#4A4A4A] mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{station.hours}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#14213D]/10 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A4A4A]">Échange 6 kg (ex.)</span>
                      <span className="font-mono font-semibold text-[#14213D] tabular-nums">
                        {formatFCFA(avail6.unitPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#4A4A4A]">Dispo 12 kg</span>
                      <StockStatusText
                        status={avail12.status}
                        stock={avail12.stock}
                        reserved={avail12.reservedStock}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Zones table */}
        <div className="mt-8 bg-white rounded-xl border border-[#14213D]/10 p-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#4A4A4A]">
          <div>
            <span className="font-semibold text-[#14213D]">Zones actives (retrait station) : </span>
            {zones.map((z) => z.name).join(' · ')}
          </div>
          <button
            type="button"
            onClick={onOpenHelp}
            className="font-semibold text-[#C85310] hover:underline cursor-pointer"
          >
            Aide &amp; Mentions légales
          </button>
        </div>
      </section>

      {/* 4 Espaces Métier Navigation Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-xl border border-[#14213D]/10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-xl font-bold text-[#14213D]">
              Accès aux quatre espaces métier indépendants
            </h2>
            <p className="text-sm text-[#4A4A4A] leading-relaxed">
              Chaque profil dispose de son propre espace dédié : Client, Station partenaire,
              Livreur (module conditionnel désactivé par défaut) et Super Administrateur.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onStartOrder('EXCHANGE')}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Espace Client
            </button>
            <button
              type="button"
              onClick={onOpenStationConsole}
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Espace Station
            </button>
            <button
              type="button"
              onClick={onOpenDriverSpace}
              className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#14213D]/30 text-[#14213D] hover:bg-[#14213D]/5 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Espace Livreur
            </button>
            <button
              type="button"
              onClick={onOpenAdminDashboard}
              className="min-h-[44px] px-4 py-2.5 rounded-lg border-2 border-[#14213D] text-[#14213D] hover:bg-[#14213D]/5 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Super Admin
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
