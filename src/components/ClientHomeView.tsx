import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Flame,
  HelpCircle,
  Info,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type {
  BottleCapacity,
  FavoriteAddress,
  OperationType,
  PlatformSettings,
  UserProfile,
} from '../types/gaz';

interface ClientHomeViewProps {
  profile: UserProfile;
  currentAddress: FavoriteAddress;
  settings: PlatformSettings;
  onChangeAddress: () => void;
  onSelectOperation: (op: OperationType, capacity?: BottleCapacity) => void;
  onOpenHelp: () => void;
}

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Consulter & choisir',
    desc: 'Service, format (6 à 50 kg), quartier et station disponible en direct sur un même écran.',
  },
  {
    num: '02',
    title: 'Réception & paiement',
    desc: 'Choisissez retrait en station (0 FCFA) ou livraison à domicile proposée, puis réglez par Mobile Money.',
  },
  {
    num: '03',
    title: 'Code #GAZ & suivi',
    desc: 'Recevez votre code preuve unique confirmé serveur et suivez chaque étape jusqu’à la remise.',
  },
];

export const ClientHomeView: React.FC<ClientHomeViewProps> = ({
  profile,
  currentAddress,
  settings,
  onChangeAddress,
  onSelectOperation,
  onOpenHelp,
}) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Captivating Hero + Location & Instant Command CTA */}
      <section className="bg-[#14213D] text-white rounded-2xl overflow-hidden shadow-sm grid lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#FA9B5C]">
              Espace Client ·{' '}
              {profile.authenticated ? `Bienvenue, ${profile.name}` : 'Cotonou & Grand Nokoué'}
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-balance">
              Commandez votre gaz GPL en quelques clics et retirez sans attente
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-xl">
              Choisissez votre opération, repérez les stations vérifiées autour de vous, réglez par
              Mobile Money et présentez votre code sécurisé au guichet.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectOperation('EXCHANGE', '6kg')}
                className="min-h-[46px] px-5 py-2.5 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Commander maintenant</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onChangeAddress}
                className="min-h-[46px] px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#FA9B5C] shrink-0" aria-hidden="true" />
                <span>
                  {currentAddress.quartier}, {currentAddress.street} · Modifier
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 pt-1">
              <span>Accès rapide format :</span>
              {(
                [
                  { cap: '6kg', label: '6 kg · Domestique' },
                  { cap: '12kg', label: '12 kg · Familial' },
                  { cap: '50kg', label: '50 kg · Pro' },
                ] as const
              ).map((item) => (
                <button
                  key={item.cap}
                  type="button"
                  onClick={() => onSelectOperation('EXCHANGE', item.cap)}
                  className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] bg-[#1A2A4A]">
          <img
            src="/src/assets/images/hero_cotonou_lpg_1796929675714.jpg"
            alt="Station partenaire GAZ EXPRESS à Cotonou"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/85 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 text-xs text-white">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              <span>Retrait station prioritaire</span>
            </span>
            <span className="font-mono font-semibold bg-[#14213D]/85 px-2.5 py-1 rounded border border-white/20">
              +229 · Mobile Money
            </span>
          </div>
        </div>
      </section>

      {/* Conditional delivery status notice (§6.1) */}
      {!settings.globalDeliveryModuleEnabled && (
        <div
          role="status"
          className="bg-[#FFF7E6] border border-[#F2A900]/40 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#14213D]"
        >
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#B57900] shrink-0" aria-hidden="true" />
            <span>
              <strong>Retrait en station actif :</strong> la livraison à domicile est actuellement
              désactivée en attente de validation réglementaire, opérationnelle et assurantielle.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenHelp}
            className="font-semibold text-[#14213D] underline cursor-pointer whitespace-nowrap"
          >
            En savoir plus
          </button>
        </div>
      )}

      {/* Primary Services Grid with Illustrations */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#14213D]">
              Choisissez le service adapté à votre besoin
            </h2>
            <p className="text-sm text-[#4A4A4A] mt-0.5">
              Chaque service filtre automatiquement les stations partenaires compatibles et leur
              stock disponible réel.
            </p>
          </div>
          <span className="text-xs font-medium text-[#4A4A4A]">
            Formats 6 kg · 12 kg · 13 kg · 50 kg
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* EXCHANGE */}
          <article className="bg-white hover:border-[#F26B1D] rounded-xl border-2 border-[#14213D]/12 overflow-hidden shadow-sm transition-colors flex flex-col">
            <div className="aspect-[16/9] bg-gradient-to-br from-[#14213D]/10 to-[#F26B1D]/15 overflow-hidden">
              <img
                src="/src/assets/images/service_exchange_lpg_1796953580705.jpg"
                alt="Échange de bouteille vide contre bouteille pleine en station"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#C85310]">
                  Service EXCHANGE · Parcours prioritaire
                </p>
                <h3 className="text-lg font-bold text-[#14213D]">
                  Échange vide contre pleine
                </h3>
                <p className="text-sm text-[#4A4A4A] leading-relaxed">
                  Remettez votre bouteille vide admissible au guichet et repartez avec une bouteille
                  pleine scellée selon les conditions de la station.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#14213D]/10">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="font-mono font-bold text-[#14213D] tabular-nums">
                    Dès 3 450 FCFA*
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectOperation('EXCHANGE', '6kg')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:border-[#F26B1D] cursor-pointer"
                    >
                      6 kg
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectOperation('EXCHANGE', '12kg')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:border-[#F26B1D] cursor-pointer"
                    >
                      12 kg
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectOperation('EXCHANGE', '6kg')}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Choisir l’échange</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* FULL_BOTTLE_SALE */}
          <article className="bg-white hover:border-[#14213D] rounded-xl border-2 border-[#14213D]/12 overflow-hidden shadow-sm transition-colors flex flex-col">
            <div className="aspect-[16/9] bg-gradient-to-br from-[#14213D]/10 to-[#F26B1D]/15 overflow-hidden">
              <img
                src="/src/assets/images/service_full_bottle_sale_1796953579855.jpg"
                alt="Bouteilles de gaz GPL pleines 6 kg et 12 kg prêtes à l’achat sans échange"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#168B55] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>FULL_BOTTLE_SALE · Aucune bouteille vide demandée</span>
                </p>
                <h3 className="text-lg font-bold text-[#14213D]">
                  Achat d’une bouteille pleine sans échange
                </h3>
                <p className="text-sm text-[#4A4A4A] leading-relaxed">
                  Commandez une bouteille pleine neuve sans fournir de bouteille vide. Aucune
                  commission station n’est ajoutée à votre facture.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#14213D]/10">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="font-mono font-bold text-[#14213D] tabular-nums">
                    Dès 16 200 FCFA*
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectOperation('FULL_BOTTLE_SALE', '6kg')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:border-[#14213D] cursor-pointer"
                    >
                      6 kg
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectOperation('FULL_BOTTLE_SALE', '12kg')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:border-[#14213D] cursor-pointer"
                    >
                      12 kg
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectOperation('FULL_BOTTLE_SALE', '6kg')}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Acheter sans échange</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Guided 4-Step Client Journey Strip */}
      <section className="bg-white rounded-2xl border border-[#14213D]/10 p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#14213D]">
              Votre parcours client en 3 étapes simples
            </h2>
            <p className="text-xs sm:text-sm text-[#4A4A4A]">
              Consulter, commander avec retrait ou livraison proposée, payer et suivre en temps réel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOperation('EXCHANGE', '6kg')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Démarrer le parcours</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          {JOURNEY_STEPS.map((st) => (
            <div
              key={st.num}
              className="rounded-xl bg-[#F7F7F5] p-4 space-y-1.5 border border-[#14213D]/8"
            >
              <p className="font-mono text-xs font-bold text-[#C85310]">{st.num}</p>
              <h3 className="text-sm font-bold text-[#14213D]">{st.title}</h3>
              <p className="text-xs text-[#4A4A4A] leading-relaxed">{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Secondary Illustrated Guarantees & REFILL */}
      <section className="grid md:grid-cols-2 gap-6 items-stretch">
        <article className="bg-white rounded-xl border border-[#14213D]/10 overflow-hidden shadow-sm flex flex-col sm:flex-row">
          <div className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-[#F7F7F5] shrink-0">
            <img
              src="/src/assets/images/service_mobile_money_pickup_1796953580451.jpg"
              alt="Paiement Mobile Money et code de retrait en station"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#14213D]">Paiement vérifié &amp; retrait</p>
              <h3 className="text-base font-bold text-[#14213D]">
                Moov Money, MTN MoMo &amp; Wave
              </h3>
              <p className="text-xs text-[#4A4A4A] leading-relaxed">
                Paiement confirmé côté serveur avant réservation du stock et génération de votre
                code preuve unique #GAZ.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenHelp}
              className="text-xs font-semibold text-[#C85310] hover:underline inline-flex items-center gap-1 cursor-pointer self-start"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Aide, FAQ &amp; consignes sécurité GPL</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="bg-white rounded-xl border border-[#14213D]/10 overflow-hidden shadow-sm flex flex-col sm:flex-row">
          <div className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-[#F7F7F5] shrink-0">
            <img
              src="/src/assets/images/service_adr_transport_1796953580369.jpg"
              alt="Transport GPL encadré et opérateurs habilités"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#14213D] inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#F26B1D]" aria-hidden="true" />
                <span>Recharge REFILL &amp; Livraison P2</span>
              </p>
              <h3 className="text-base font-bold text-[#14213D]">
                Opérateurs habilités uniquement
              </h3>
              <p className="text-xs text-[#4A4A4A] leading-relaxed">
                Recharge disponible uniquement auprès de stations habilitées (GAZ EXPRESS ne
                remplit pas les bouteilles).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectOperation('REFILL', '6kg')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 whitespace-nowrap shrink-0 cursor-pointer self-start"
            >
              Rechercher REFILL
            </button>
          </div>
        </article>
      </section>
    </div>
  );
};
