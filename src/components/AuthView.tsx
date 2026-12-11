import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { formatBeninPhoneDisplay, isValidBeninPhone } from '../domain/orderLogic';
import type { UserProfile } from '../types/gaz';

interface AuthViewProps {
  initialProfile: UserProfile;
  existingPhones?: string[];
  onComplete: (profile: UserProfile) => void;
  onBack: () => void;
  onOpenDriverSpace: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialProfile,
  existingPhones = ['+229 97 12 34 56', '+229 94 18 09 22'],
  onComplete,
  onBack,
  onOpenDriverSpace,
}) => {
  const [step, setStep] = useState<'PHONE' | 'OTP' | 'PROFILE'>('PHONE');
  const [phoneInput, setPhoneInput] = useState(
    initialProfile.phone.replace('+229', '').trim() || '97 12 34 56',
  );
  const [phoneError, setPhoneError] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const [resendSeconds, setResendSeconds] = useState(60);
  const [resendCount, setResendCount] = useState(0);
  const [name, setName] = useState(initialProfile.name || 'Marie K.');
  const [email, setEmail] = useState(initialProfile.email || '');
  const [acceptCgu, setAcceptCgu] = useState(true);
  const [acceptPrivacy, setAcceptPrivacy] = useState(true);
  const [profileError, setProfileError] = useState('');

  const formattedPhone = formatBeninPhoneDisplay(phoneInput);
  const isExistingAccount = existingPhones.some(
    (p) => p.replace(/\D/g, '') === formattedPhone.replace(/\D/g, ''),
  );
  const resendBlocked = resendCount >= 3;

  useEffect(() => {
    if (step !== 'OTP' || resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, resendSeconds]);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidBeninPhone(phoneInput)) {
      setPhoneError('Numéro invalide : 8 à 10 chiffres requis après +229 (ex. 97 12 34 56).');
      return;
    }
    setPhoneError('');
    setResendSeconds(60);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError('');
    setStep('OTP');
  };

  const handleOtpChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    setOtpError('');
    if (clean && idx < 5) {
      const nextInput = document.getElementById(`otp-digit-${idx + 1}`);
      nextInput?.focus();
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const joined = otpDigits.join('');
    if (joined.length !== 6) {
      setOtpError('Saisissez les 6 chiffres du code reçu par SMS.');
      return;
    }
    if (joined === '000000') {
      setOtpError('Code erroné ou expiré. Utilisez le code exemple 482910 ou demandez un renvoi.');
      return;
    }
    setOtpError('');
    if (isExistingAccount) {
      onComplete({
        ...initialProfile,
        name: initialProfile.name || 'Marie K.',
        phone: formattedPhone,
        authenticated: true,
      });
      return;
    }
    setStep('PROFILE');
  };

  const handleAutoFillDemoOtp = () => {
    setOtpDigits(['4', '8', '2', '9', '1', '0']);
    setOtpError('');
  };

  const handleResend = () => {
    if (resendBlocked) return;
    setResendCount((c) => c + 1);
    setResendSeconds(60);
    setOtpError('');
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setProfileError('Veuillez renseigner votre nom complet.');
      return;
    }
    if (!acceptCgu || !acceptPrivacy) {
      setProfileError(
        'Vous devez accepter les conditions d’utilisation et la politique de confidentialité.',
      );
      return;
    }
    setProfileError('');
    onComplete({
      ...initialProfile,
      name: name.trim(),
      phone: formattedPhone,
      email: email.trim(),
      authenticated: true,
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#14213D] hover:text-[#F26B1D] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Retour à l’accueil</span>
      </button>

      <div className="grid lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#14213D]/10 p-6 sm:p-8 shadow-sm">
          {/* Step indicator */}
          <div className="flex items-center gap-2 text-xs font-medium text-[#4A4A4A] mb-6">
            <span className={step === 'PHONE' ? 'text-[#C85310] font-semibold' : ''}>
              1. Téléphone (+229)
            </span>
            <span aria-hidden="true">·</span>
            <span className={step === 'OTP' ? 'text-[#C85310] font-semibold' : ''}>
              2. Vérification OTP
            </span>
            <span aria-hidden="true">·</span>
            <span className={step === 'PROFILE' ? 'text-[#C85310] font-semibold' : ''}>
              3. Profil &amp; conditions
            </span>
          </div>

          {step === 'PHONE' && (
            <form onSubmit={handleSendOtp} className="space-y-6" noValidate>
              <div>
                <h1 className="text-2xl font-bold text-[#14213D]">Connexion / création de compte</h1>
                <p className="mt-1.5 text-sm text-[#4A4A4A]">
                  Identifiez-vous par numéro de téléphone béninois pour suivre vos commandes et
                  reçus.
                </p>
              </div>

              <div>
                <label
                  htmlFor="auth-phone-input"
                  className="block text-sm font-medium text-[#14213D] mb-2"
                >
                  Numéro de téléphone <span className="text-[#D62828]">*</span>{' '}
                  <span className="text-xs font-normal text-[#4A4A4A]">(8 à 10 chiffres)</span>
                </label>
                <div className="flex items-stretch">
                  <span className="inline-flex items-center px-3.5 rounded-l-lg border border-r-0 border-[#CCCCCC] bg-[#F7F7F5] text-sm font-mono font-semibold text-[#14213D]">
                    +229
                  </span>
                  <input
                    id="auth-phone-input"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      setPhoneError('');
                    }}
                    placeholder="97 12 34 56"
                    className={`w-full h-12 px-4 rounded-r-lg border text-base font-mono text-[#14213D] bg-white ${
                      phoneError ? 'border-[#D62828]' : 'border-[#CCCCCC]'
                    }`}
                  />
                </div>
                {phoneError ? (
                  <p role="alert" aria-live="polite" className="mt-2 text-xs text-[#D62828]">
                    {phoneError}
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-[#4A4A4A]">
                    {isExistingAccount
                      ? 'Compte existant détecté : vous reprendrez votre parcours après OTP.'
                      : 'Nouveau numéro : un profil minimal vous sera demandé après OTP.'}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-base transition-colors cursor-pointer"
              >
                Envoyer le code OTP
              </button>
            </form>
          )}

          {step === 'OTP' && (
            <form onSubmit={handleVerifyOtp} className="space-y-6" noValidate>
              <div>
                <h1 className="text-2xl font-bold text-[#14213D]">Saisie du code OTP</h1>
                <p className="mt-1.5 text-sm text-[#4A4A4A]">
                  Code à 6 chiffres envoyé au{' '}
                  <span className="font-mono font-semibold text-[#14213D]">{formattedPhone}</span>
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F7F7F5] border border-[#14213D]/10 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#4A4A4A]">
                  Exemple valide : <strong className="font-mono text-[#14213D]">482910</strong> ·
                  Tester code expiré : <strong className="font-mono text-[#D62828]">000000</strong>
                </span>
                <button
                  type="button"
                  onClick={handleAutoFillDemoOtp}
                  className="min-h-[36px] px-3 py-1 rounded-md bg-white border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
                >
                  Remplir 482910
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#14213D] mb-2">
                  Code de vérification (6 chiffres) <span className="text-[#D62828]">*</span>
                </label>
                <div className="grid grid-cols-6 gap-2 sm:gap-3">
                  {otpDigits.map((digit, i) => (
                    <input
                      key={i}
                      id={`otp-digit-${i}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      aria-label={`Chiffre ${i + 1} du code OTP`}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      className={`h-12 text-center font-mono text-lg font-bold rounded-lg border bg-white text-[#14213D] ${
                        otpError ? 'border-[#D62828]' : 'border-[#CCCCCC]'
                      }`}
                    />
                  ))}
                </div>
                {otpError && (
                  <p role="alert" aria-live="polite" className="mt-2 text-xs text-[#D62828]">
                    {otpError}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setStep('PHONE')}
                  className="text-[#14213D] underline cursor-pointer"
                >
                  Modifier le numéro
                </button>
                {resendBlocked ? (
                  <span className="text-[#D62828] font-medium inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Renvoi bloqué temporairement (limite atteinte)</span>
                  </span>
                ) : resendSeconds > 0 ? (
                  <span className="text-[#4A4A4A] tabular-nums">
                    Renvoyer le code dans {resendSeconds}s
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    className="font-semibold text-[#C85310] hover:underline cursor-pointer"
                  >
                    Renvoyer le code ({3 - resendCount} essai(s))
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-base transition-colors cursor-pointer"
              >
                {isExistingAccount ? 'Valider et reprendre le parcours' : 'Vérifier le code'}
              </button>
            </form>
          )}

          {step === 'PROFILE' && (
            <form onSubmit={handleCreateAccount} className="space-y-5" noValidate>
              <div>
                <h1 className="text-2xl font-bold text-[#14213D]">Informations minimales de profil</h1>
                <p className="mt-1.5 text-sm text-[#4A4A4A]">
                  Vos informations servent uniquement au suivi et à la remise en station.
                </p>
              </div>

              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-[#14213D] mb-2">
                  Nom complet <span className="text-[#D62828]">*</span>
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setProfileError('');
                  }}
                  placeholder="Ex. Marie K."
                  className="w-full h-12 px-4 rounded-lg border border-[#CCCCCC] bg-white text-base text-[#14213D]"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-sm font-medium text-[#14213D] mb-2">
                  Adresse email <span className="text-xs font-normal text-[#4A4A4A]">(optionnel)</span>
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="marie.k@exemple.bj"
                  className="w-full h-12 px-4 rounded-lg border border-[#CCCCCC] bg-white text-base text-[#14213D]"
                />
              </div>

              <div className="space-y-3">
                <label className="flex items-start gap-3 text-sm text-[#4A4A4A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptCgu}
                    onChange={(e) => setAcceptCgu(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#F26B1D]"
                  />
                  <span>
                    J’accepte les conditions générales d’utilisation de GAZ EXPRESS.{' '}
                    <span className="text-[#D62828]">*</span>
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#4A4A4A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptPrivacy}
                    onChange={(e) => setAcceptPrivacy(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#F26B1D]"
                  />
                  <span>
                    J’accepte la politique de confidentialité et le traitement de mes commandes.{' '}
                    <span className="text-[#D62828]">*</span>
                  </span>
                </label>
              </div>

              {profileError && (
                <p role="alert" aria-live="polite" className="text-xs text-[#D62828]">
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#F26B1D] hover:bg-[#E85D1A] text-white font-semibold text-base transition-colors cursor-pointer"
              >
                Créer mon compte et continuer
              </button>
            </form>
          )}
        </div>

        {/* Right column reassurance */}
        <aside className="lg:col-span-5 bg-[#14213D] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#FA9B5C]" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold">Sécurité &amp; traçabilité</h2>
            <p className="text-sm text-white/80 leading-relaxed">
              Votre numéro +229 permet l’envoi du code de retrait sécurisé, la vérification des
              paiements Mobile Money et le suivi de vos commandes.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-white/85 pt-4 border-t border-white/15">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#168B55] shrink-0" aria-hidden="true" />
              <span>Code de retrait limité en tentatives</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#FA9B5C] shrink-0" aria-hidden="true" />
              <span>Compatible Moov Money, MTN MoMo &amp; Wave</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#FA9B5C] shrink-0" aria-hidden="true" />
              <span>Paiement confirmé uniquement après validation PSP serveur</span>
            </li>
          </ul>

          <div className="pt-4 border-t border-white/15 space-y-2.5">
            <p className="text-xs text-white/75">
              Accès espace livreur (module conditionnel P2) :
            </p>
            <button
              type="button"
              onClick={onOpenDriverSpace}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Truck className="w-4 h-4 text-[#FA9B5C]" aria-hidden="true" />
              <span>Ouvrir Espace Livreur</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
