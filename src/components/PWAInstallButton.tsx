import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white font-semibold shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 text-xs' : 'px-4 py-2 text-xs sm:text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Installer l&apos;app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-olive-200 dark:border-olive-800 bg-olive-50 dark:bg-olive-950/40 text-olive-700 dark:text-olive-300 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 text-xs' : 'px-4 py-2 text-xs sm:text-sm'
          }`}
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>Installer (iOS)</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-2xl">
              <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mb-4" />
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-stone-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-stone-600 dark:text-stone-300">
                <li>
                  1. Touchez le bouton <strong>Partager</strong> dans la barre Safari.
                </li>
                <li>
                  2. Faites défiler et touchez{' '}
                  <strong>Sur l&apos;écran d&apos;accueil</strong>.
                </li>
                <li>
                  3. Confirmez avec <strong>Ajouter</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
