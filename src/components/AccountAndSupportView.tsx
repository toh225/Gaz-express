import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  CreditCard,
  Download,
  Edit3,
  HelpCircle,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  AppNotification,
  FavoriteAddress,
  SavedPaymentMethod,
  UserProfile,
} from '../types/gaz';

interface NotificationsViewProps {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onOpenOrder: (orderId: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkAllRead,
  onOpenOrder,
}) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D]">Notifications</h1>
          <p className="text-sm text-[#4A4A4A] mt-1">
            Alertes paiement, confirmation, préparation, annulation et livraison conditionnelle.
          </p>
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-[#14213D]/20 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 inline-flex items-center gap-2 cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" aria-hidden="true" />
          <span>Tout marquer comme lu</span>
        </button>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#14213D]/10 p-10 text-center text-sm text-[#4A4A4A]">
          Aucune notification pour le moment.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#14213D]/10 divide-y divide-[#14213D]/10 shadow-sm">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.read ? '' : 'bg-[#F26B1D]/5'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#4A4A4A]">
                  <Bell className="w-3.5 h-3.5 text-[#F26B1D]" aria-hidden="true" />
                  <span>{n.timestamp}</span>
                  {!n.read && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#C85310]">Non lue</span>
                    </>
                  )}
                </div>
                <h2 className="text-sm font-bold text-[#14213D]">{n.title}</h2>
                <p className="text-sm text-[#4A4A4A]">{n.message}</p>
              </div>

              {n.orderId && (
                <button
                  type="button"
                  onClick={() => onOpenOrder(n.orderId!)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Voir commande
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface AccountAndSupportViewProps {
  profile: UserProfile;
  addresses: FavoriteAddress[];
  paymentMethods: SavedPaymentMethod[];
  isInstallable: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<boolean>;
  onUpdateProfile: (profile: UserProfile) => void;
  onAddAddress: (addr: FavoriteAddress) => void;
  onUpdateAddress: (addr: FavoriteAddress) => void;
  onDeleteAddress: (id: string) => void;
  onOpenDriverSpace: () => void;
  onLogout: () => void;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

const FAQ_ITEMS = [
  {
    q: 'Quelle est la différence entre EXCHANGE, FULL_BOTTLE_SALE et REFILL ?',
    a: 'EXCHANGE : vous remettez une bouteille vide admissible et recevez une bouteille pleine compatible. FULL_BOTTLE_SALE : vous achetez une bouteille pleine sans fournir de bouteille vide. REFILL : recharge opérée uniquement par une station habilitée (GAZ EXPRESS ne remplit jamais les bouteilles).',
  },
  {
    q: 'Pourquoi la livraison à domicile est-elle conditionnelle ?',
    a: 'Le transport de GPL requiert une validation officielle des véhicules, équipements, formations, assurances et autorisations par zone. Elle reste désactivée par défaut jusqu’à validation complète.',
  },
  {
    q: 'Les commissions stations sont-elles ajoutées à ma facture ?',
    a: 'Non. Pour FULL_BOTTLE_SALE, le prix produit revient à la station. La commission éventuelle (négociée station par station) est supportée par la station et n’est jamais ajoutée à la facture client.',
  },
];

export const AccountAndSupportView: React.FC<AccountAndSupportViewProps> = ({
  profile,
  addresses,
  paymentMethods,
  isInstallable,
  isIOS,
  onInstallPWA,
  onUpdateProfile,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  onOpenDriverSpace,
  onLogout,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [quartier, setQuartier] = useState('');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [complement, setComplement] = useState('');
  const [editName, setEditName] = useState(profile.name);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const resetAddrForm = () => {
    setEditingId(null);
    setLabel('');
    setQuartier('');
    setStreet('');
    setLandmark('');
    setComplement('');
  };

  const startEditAddress = (addr: FavoriteAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setQuartier(addr.quartier);
    setStreet(addr.street);
    setLandmark(addr.landmark);
    setComplement(addr.complement || '');
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quartier.trim() || !street.trim()) {
      onNotify('Renseignez le quartier et la rue.', 'error');
      return;
    }
    const payload: FavoriteAddress = {
      id: editingId ?? `addr-${Date.now()}`,
      label: label.trim() || quartier.trim(),
      quartier: quartier.trim(),
      street: street.trim(),
      landmark: landmark.trim() || 'Cotonou',
      complement: complement.trim() || undefined,
    };
    if (editingId) {
      onUpdateAddress(payload);
      onNotify('Adresse mise à jour.', 'success');
    } else {
      onAddAddress(payload);
      onNotify('Adresse ajoutée aux favoris.', 'success');
    }
    resetAddrForm();
  };

  const handleSaveProfileName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      onNotify('Le nom ne peut pas être vide.', 'error');
      return;
    }
    onUpdateProfile({ ...profile, name: editName.trim() });
    onNotify('Profil enregistré.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D]">
            Mon compte, Aide &amp; Mentions
          </h1>
          <p className="text-sm text-[#4A4A4A] mt-1">
            {profile.name} · <span className="font-mono">{profile.phone}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isInstallable && (
            <button
              type="button"
              onClick={onInstallPWA}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Installer GAZ EXPRESS</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#D62828]/35 text-[#D62828] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {isIOS && (
        <div className="p-4 rounded-xl bg-white border border-[#14213D]/10 text-xs text-[#4A4A4A]">
          Sur iPhone/iPad, touchez <strong>Partager</strong> puis{' '}
          <strong>Sur l’écran d’accueil</strong> pour installer GAZ EXPRESS.
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 space-y-6">
          {/* Minimal Profile Editor (§6.12) */}
          <form
            onSubmit={handleSaveProfileName}
            className="bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-4 shadow-sm"
          >
            <h2 className="text-lg font-bold text-[#14213D]">Informations personnelles</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="acc-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Nom complet
                </label>
                <input
                  id="acc-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
              </div>
              <div>
                <label htmlFor="acc-phone" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Téléphone vérifié (+229)
                </label>
                <input
                  id="acc-phone"
                  type="text"
                  readOnly
                  value={profile.phone}
                  className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] bg-[#F7F7F5] font-mono text-sm text-[#4A4A4A]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold cursor-pointer"
            >
              Sauvegarder le profil
            </button>
          </form>

          {/* Saved Addresses + Edit/Add/Delete (§6.12) */}
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-4 shadow-sm">
            <h2 className="text-lg font-bold text-[#14213D]">Mes adresses favorites</h2>
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-4 rounded-xl border border-[#14213D]/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#F26B1D] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-[#14213D]">{addr.label}</p>
                      <p className="text-xs text-[#4A4A4A]">
                        {addr.quartier}, {addr.street} · {addr.landmark}
                        {addr.complement ? ` (${addr.complement})` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Modifier ${addr.label}`}
                      onClick={() => startEditAddress(addr)}
                      className="w-10 h-10 rounded-lg hover:bg-[#14213D]/5 text-[#14213D] flex items-center justify-center cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {addresses.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Supprimer l'adresse ${addr.label}`}
                        onClick={() => onDeleteAddress(addr.id)}
                        className="w-10 h-10 rounded-lg hover:bg-[#FDECEC] text-[#D62828] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveAddress} className="pt-4 border-t border-[#14213D]/10 space-y-3">
              <p className="text-sm font-semibold text-[#14213D]">
                {editingId ? 'Modifier l’adresse' : 'Ajouter une adresse'}
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Libellé (ex. Maison, Boutique)"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
                <input
                  type="text"
                  placeholder="Quartier (obligatoire)"
                  value={quartier}
                  onChange={(e) => setQuartier(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
                <input
                  type="text"
                  placeholder="Rue / Carré (obligatoire)"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
                <input
                  type="text"
                  placeholder="Repère visuel"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Complément d’adresse (portail, étage…)"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#CCCCCC] text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#14213D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{editingId ? 'Mettre à jour' : 'Enregistrer l’adresse'}</span>
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetAddrForm}
                    className="min-h-[44px] px-4 py-2 rounded-lg border border-[#CCCCCC] text-xs font-semibold text-[#4A4A4A] cursor-pointer"
                  >
                    Annuler édition
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Payment Methods & Preferences */}
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-4 shadow-sm">
            <h2 className="text-lg font-bold text-[#14213D]">Moyens de paiement &amp; Préférences</h2>
            <div className="space-y-2.5">
              {paymentMethods.map((pm) => (
                <div
                  key={pm.id}
                  className="p-3.5 rounded-xl border border-[#14213D]/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-[#14213D]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-[#14213D]">{pm.label}</p>
                      <p className="font-mono text-xs text-[#4A4A4A]">{pm.accountMasked}</p>
                    </div>
                  </div>
                  {pm.isDefault && (
                    <span className="text-xs font-semibold text-[#168B55]">Par défaut</span>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#14213D]/10 space-y-3">
              <label className="flex items-center justify-between gap-4 text-sm text-[#14213D] cursor-pointer">
                <span>Alertes SMS (+229) pour code de retrait</span>
                <input
                  type="checkbox"
                  checked={profile.notificationsSms}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, notificationsSms: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#F26B1D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4 text-sm text-[#14213D] cursor-pointer">
                <span>Notifications temps réel dans l’application</span>
                <input
                  type="checkbox"
                  checked={profile.notificationsPush}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, notificationsPush: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#F26B1D]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Help, FAQ & Regulatory Mentions (§5.1, §6.11, §17) */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-5 h-5 text-[#F26B1D]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#14213D]">Aide &amp; Support Cotonou</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a
                href="tel:+22921004500"
                className="min-h-[44px] p-3 rounded-lg bg-[#F7F7F5] hover:bg-[#14213D]/5 text-center text-xs font-semibold text-[#14213D] flex flex-col items-center justify-center gap-1"
              >
                <Phone className="w-4 h-4 text-[#F26B1D]" aria-hidden="true" />
                <span>Appeler</span>
              </a>
              <a
                href="https://wa.me/22921004500"
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] p-3 rounded-lg bg-[#F7F7F5] hover:bg-[#14213D]/5 text-center text-xs font-semibold text-[#14213D] flex flex-col items-center justify-center gap-1"
              >
                <MessageSquare className="w-4 h-4 text-[#168B55]" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <a
                href="mailto:support@gazexpress.bj"
                className="min-h-[44px] p-3 rounded-lg bg-[#F7F7F5] hover:bg-[#14213D]/5 text-center text-xs font-semibold text-[#14213D] flex flex-col items-center justify-center gap-1"
              >
                <Mail className="w-4 h-4 text-[#F26B1D]" aria-hidden="true" />
                <span>Email</span>
              </a>
              <button
                type="button"
                onClick={() => onNotify('Un conseiller support vous répondra sous 5 minutes.', 'info')}
                className="min-h-[44px] p-3 rounded-lg bg-[#F7F7F5] hover:bg-[#14213D]/5 text-center text-xs font-semibold text-[#14213D] flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#14213D]" aria-hidden="true" />
                <span>Chat</span>
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#14213D]/10">
              <p className="text-sm font-bold text-[#14213D]">Questions fréquentes</p>
              {FAQ_ITEMS.map((item, idx) => {
                const expanded = openFaq === idx;
                return (
                  <div key={idx} className="border border-[#14213D]/10 rounded-lg">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFaq(expanded ? null : idx)}
                      className="w-full min-h-[44px] px-4 py-3 text-left text-sm font-semibold text-[#14213D] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          expanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {expanded && (
                      <div className="px-4 pb-3 text-xs text-[#4A4A4A] leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#14213D]/10 space-y-2.5">
              <p className="text-sm font-bold text-[#14213D]">Espace Livreur (module P2)</p>
              <p className="text-xs text-[#4A4A4A] leading-relaxed">
                Déposez votre dossier véhicule, permis et équipement sécurité GPL ou consultez vos
                missions conditionnelles.
              </p>
              <button
                type="button"
                onClick={onOpenDriverSpace}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#14213D] hover:bg-[#1A2A4A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Truck className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
                <span>Ouvrir Espace Livreur</span>
              </button>
            </div>
          </div>

          {/* Legal & Regulatory Mentions (§17) */}
          <div className="bg-white rounded-xl border border-[#14213D]/10 p-6 space-y-3 text-xs text-[#4A4A4A] shadow-sm">
            <h2 className="text-sm font-bold text-[#14213D] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#168B55]" aria-hidden="true" />
              <span>Mentions légales &amp; Réglementation GPL</span>
            </h2>
            <ul className="space-y-2 list-disc pl-4 leading-relaxed">
              <li>
                GAZ EXPRESS est une plateforme d’intermédiation et n’est ni une station de
                remplissage ni un opérateur d’emplissage.
              </li>
              <li>
                Le transport/livraison GPL reste désactivé par défaut jusqu’à validation des textes,
                véhicules, équipements, permis, formations, assurances et procédures.
              </li>
              <li>
                Les tarifs, capacités, horaires et délais présentés dans ce prototype sont des
                exemples fictifs à confirmer avec les acteurs habilités et le PSP.
              </li>
              <li>
                Les codes de retrait et de livraison constituent des preuves de remise : nombre de
                tentatives limité, journalisé, et à ne jamais communiquer avant remise physique.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
