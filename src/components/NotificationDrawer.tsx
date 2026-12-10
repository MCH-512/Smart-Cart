import { AnimatePresence, motion } from 'motion/react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { getProfileById } from '../data/familyProfiles';
import type { FamilyNotification, ProfileId } from '../types';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: FamilyNotification[];
  activeProfile: ProfileId;
  onMarkAllRead: () => void;
}

function formatRelative(ms: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  return new Date(ms).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
  });
}

export function NotificationDrawer({
  open,
  onClose,
  notifications,
  activeProfile,
  onMarkAllRead,
}: NotificationDrawerProps) {
  const activeMember = getProfileById(activeProfile);
  const unreadCount = notifications.filter(
    (n) => !n.readByProfiles.includes(activeProfile)
  ).length;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative w-full max-w-md bg-white dark:bg-stone-900 border-l border-stone-200 dark:border-stone-800 h-full flex flex-col shadow-2xl"
          >
            <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  Notifications familiales
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Profil actif : {activeMember.name} · {unreadCount} non lue(s)
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer les notifications"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {unreadCount > 0 && (
              <div className="px-5 py-3 border-b border-stone-100 dark:border-stone-800 flex justify-end">
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" />
                  Tout marquer comme lu pour {activeMember.name}
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/80">
              {notifications.length === 0 ? (
                <div className="p-10 text-center">
                  <Bell className="w-8 h-8 text-stone-300 dark:text-stone-700 mx-auto mb-3" />
                  <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                    Aucune notification pour le moment
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    Chaque ajout, rayon ou passage en caisse alerte instantanément la famille.
                  </p>
                </div>
              ) : (
                notifications.map((n) => {
                  const actor = getProfileById(n.actorProfile);
                  const isUnread = !n.readByProfiles.includes(activeProfile);
                  return (
                    <div
                      key={n.id}
                      className={`p-4 transition-colors ${
                        isUnread
                          ? 'bg-olive-50/50 dark:bg-olive-950/20'
                          : 'bg-transparent'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={actor.avatar}
                          alt={actor.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-stone-200 dark:border-stone-700"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-stone-400 whitespace-nowrap shrink-0">
                              {formatRelative(n.createdAtMs)}
                            </span>
                          </div>
                          <p className="text-xs text-stone-600 dark:text-stone-300 mt-1 leading-relaxed">
                            {n.message}
                          </p>
                          <div className="mt-1.5 text-[11px] text-stone-400">
                            {actor.name} · {isUnread ? 'Non lue' : 'Lue'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
