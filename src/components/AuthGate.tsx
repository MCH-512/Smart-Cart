import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, LogIn, LogOut, ShieldCheck, Users } from 'lucide-react';
import { FAMILY_PROFILES, getProfileById, HERO_IMAGE } from '../data/familyProfiles';
import type { ProfileId } from '../types';

interface AuthGateProps {
  selectedProfile: ProfileId | null;
  onSelectProfile: (id: ProfileId) => void;
  onSignIn: () => Promise<void>;
  onContinueAuthenticated?: () => void;
  onSignOut?: () => Promise<void>;
  authenticatedEmail?: string | null;
  error: string | null;
}

export function AuthGate({
  selectedProfile,
  onSelectProfile,
  onSignIn,
  onContinueAuthenticated,
  onSignOut,
  authenticatedEmail,
  error,
}: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [pickWarning, setPickWarning] = useState(false);

  const selectedMember = selectedProfile ? getProfileById(selectedProfile) : null;

  const handleAction = async () => {
    if (!selectedProfile) {
      setPickWarning(true);
      return;
    }
    setPickWarning(false);

    if (authenticatedEmail && onContinueAuthenticated) {
      onContinueAuthenticated();
      return;
    }

    if (loading) return;
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas-light dark:bg-canvas-dark flex items-center justify-center p-4 sm:p-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xl items-stretch"
      >
        {/* Left: Profile Selection & Sign-In */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-olive-700 dark:text-olive-400">
                SmartCart Famille · Synchronisation Temps Réel
              </p>
              {authenticatedEmail && onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-xs font-medium text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Changer de compte</span>
                </button>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-stone-900 dark:text-white mt-2 leading-tight [text-wrap:balance]">
              Qui fait les courses aujourd&apos;hui ?
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
              Choisissez votre profil ci-dessous pour vous identifier. Tous les membres partagent{' '}
              <strong className="font-semibold text-stone-900 dark:text-white">
                la même liste de courses commune
              </strong>{' '}
              en direct.
            </p>

            {authenticatedEmail && (
              <div className="mt-4 px-3.5 py-2 rounded-xl bg-olive-50 dark:bg-olive-950/30 border border-olive-200 dark:border-olive-900/60 text-xs text-olive-800 dark:text-olive-300 inline-flex items-center gap-2">
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  Compte familial connecté : <strong>{authenticatedEmail}</strong>
                </span>
              </div>
            )}

            {/* 4 Interactive Family Profiles */}
            <div
              role="radiogroup"
              aria-label="Choisir votre profil familial"
              className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3"
            >
              {FAMILY_PROFILES.map((member) => {
                const isSelected = selectedProfile === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      onSelectProfile(member.id);
                      setPickWarning(false);
                    }}
                    className={`relative min-h-[124px] rounded-2xl border p-3 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-lg -translate-y-0.5'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-800/50 text-stone-900 dark:text-white hover:border-olive-500 hover:bg-white dark:hover:bg-stone-800'
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-sm"
                        style={{ backgroundColor: member.accentColor }}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <img
                      src={member.avatar}
                      alt={member.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-full object-cover border-2 transition-transform"
                      style={{ borderColor: member.accentColor }}
                    />
                    <div className="text-xs font-bold mt-2 truncate w-full">
                      {member.name}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isSelected
                          ? 'text-stone-300 dark:text-stone-600'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {member.roleLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-7 space-y-3">
            {pickWarning && !selectedProfile && (
              <div className="rounded-xl bg-safran-50 dark:bg-safran-950/30 border border-safran-200 dark:border-safran-900 p-3 text-xs font-medium text-safran-800 dark:text-safran-200">
                Veuillez d&apos;abord sélectionner votre profil (Papa Mahmoud, Maman Darine, Douaa ou Malek).
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleAction}
              disabled={loading}
              className={`w-full min-h-[50px] px-6 py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer ${
                selectedMember
                  ? 'bg-olive-600 hover:bg-olive-500 text-white shadow-md shadow-olive-600/20'
                  : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-300 dark:hover:bg-stone-700'
              }`}
            >
              {authenticatedEmail ? (
                <>
                  <ArrowRight className="w-5 h-5" />
                  <span>
                    {selectedMember
                      ? `Accéder à la liste commune (${selectedMember.name})`
                      : 'Sélectionnez qui vous êtes pour entrer'}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  <span>
                    {loading
                      ? 'Connexion Google en cours...'
                      : selectedMember
                        ? `Se connecter avec Google (${selectedMember.name})`
                        : 'Sélectionnez votre profil puis connectez-vous'}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500 dark:text-stone-400">
              <ShieldCheck className="w-4 h-4 text-olive-600 dark:text-olive-400" />
              <span>
                Liste unique partagée · Données sécurisées Firestore · Offre Spark gratuite
              </span>
            </div>
          </div>
        </div>

        {/* Right: Hero Visual */}
        <div className="hidden lg:block lg:col-span-5 relative min-h-[240px] bg-gradient-to-br from-olive-700 to-olive-900">
          <img
            src={HERO_IMAGE}
            alt="Marché méditerranéen SmartCart"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/25 to-transparent" />
          <div className="relative lg:absolute bottom-0 left-0 right-0 p-6 text-white">
            <p className="text-xs text-safran-300 font-medium">
              33 Rayons · 9 Enseignes · Planning &amp; Google Sheets
            </p>
            <p className="font-display text-lg font-bold mt-1">
              Une seule liste familiale synchronisée en temps réel
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
