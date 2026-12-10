import { useEffect, useRef, useState } from 'react';
import { Bell, Check, ChevronDown, LogOut, Moon, Store, Sun } from 'lucide-react';
import { FAMILY_PROFILES, getProfileById } from '../data/familyProfiles';
import type { Magasin, ProfileId } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface FamilyBarProps {
  activeProfile: ProfileId;
  onSelectProfile: (id: ProfileId) => void;
  selectedStore: string;
  onSelectStore: (code: string) => void;
  magasins: Magasin[];
  unreadCount: number;
  onOpenNotifications: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  userEmail?: string | null;
  onSignOut: () => void;
}

export function FamilyBar({
  activeProfile,
  onSelectProfile,
  selectedStore,
  onSelectStore,
  magasins,
  unreadCount,
  onOpenNotifications,
  darkMode,
  onToggleDark,
  userEmail,
  onSignOut,
}: FamilyBarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const currentProfile = getProfileById(activeProfile);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileMenuOpen]);

  return (
    <section
      aria-label="Barre famille et magasin"
      className="border-b border-stone-200/70 dark:border-stone-800/70 bg-white/80 dark:bg-surface-dark/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        {/* Mobile Compact Profile Switcher Dropdown (saves vertical space on <640px) */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          <div className="relative flex-1 min-w-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((o) => !o)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="listbox"
              className="w-full min-h-[44px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-stone-900 dark:border-stone-200 bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-sm cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={currentProfile.avatar}
                  alt={currentProfile.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-white/20"
                />
                <div className="text-left min-w-0 leading-tight">
                  <div className="text-xs font-semibold truncate">
                    {currentProfile.name}
                  </div>
                  <div className="text-[10px] text-stone-300 dark:text-stone-600 truncate">
                    {currentProfile.roleLabel}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${
                  profileMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {profileMenuOpen && (
              <div
                role="listbox"
                aria-label="Choisir un membre de la famille"
                className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-xl divide-y divide-stone-100 dark:divide-stone-800 overflow-hidden"
              >
                {FAMILY_PROFILES.map((profile) => {
                  const isSelected = profile.id === activeProfile;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectProfile(profile.id);
                        setProfileMenuOpen(false);
                      }}
                      className={`w-full min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-olive-50/70 dark:bg-olive-950/30'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={profile.avatar}
                          alt={profile.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                            {profile.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            {profile.roleLabel}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-olive-600 dark:text-olive-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications familiales"
            className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 px-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 hover:border-olive-500 transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-600 text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 transition-colors cursor-pointer shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {userEmail && (
            <button
              type="button"
              onClick={onSignOut}
              title={`Déconnecter ${userEmail}`}
              aria-label="Se déconnecter"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-500 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tablet & Desktop 4 Family Profiles Switcher */}
        <div className="hidden sm:flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory py-0.5">
          {FAMILY_PROFILES.map((profile) => {
            const isSelected = profile.id === activeProfile;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile.id)}
                className={`snap-start min-h-[44px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-sm'
                    : 'border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700'
                }`}
              >
                <div
                  className="w-7 h-7 rounded-full overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-white"
                  style={{ backgroundColor: profile.accentColor }}
                >
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-semibold whitespace-nowrap">
                    {profile.name}
                  </div>
                  <div
                    className={`text-[10px] whitespace-nowrap ${
                      isSelected
                        ? 'text-stone-300 dark:text-stone-600'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {profile.roleLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Store Selector + Tablet/Desktop Action Buttons */}
        <div className="flex items-center justify-between lg:justify-end gap-2">
          <div className="relative flex items-center min-h-[44px] flex-1 sm:flex-initial">
            <Store className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Magasin actif"
              value={selectedStore}
              onChange={(e) => onSelectStore(e.target.value)}
              className="w-full sm:w-52 min-h-[44px] pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/80 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500 cursor-pointer"
            >
              {magasins.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.type})
                </option>
              ))}
            </select>
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications familiales"
            className="hidden sm:inline-flex relative min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 hover:border-olive-500 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span className="text-xs font-medium whitespace-nowrap">Alertes</span>
            {unreadCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-rose-600 text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 hover:border-stone-400 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {userEmail && (
            <button
              type="button"
              onClick={onSignOut}
              title={`Déconnecter ${userEmail}`}
              aria-label="Se déconnecter"
              className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-800/80 text-stone-500 hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
