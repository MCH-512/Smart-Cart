import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import {
  isValidAppsScriptExecUrl,
  pingAppsScript,
  saveAppsScriptConfig,
} from '../services/appsScriptSync';
import type { AppsScriptConfig, HouseholdSettings, Magasin } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SyncSettingsViewProps {
  config: AppsScriptConfig;
  onUpdateConfig: (next: AppsScriptConfig) => void;
  onImportFromSheet: () => Promise<string>;
  onExportToSheet: () => Promise<string>;
  onBidirectionalSync: () => Promise<string>;
  household: HouseholdSettings;
  magasins: Magasin[];
  onSaveHousehold: (
    updates: Partial<Pick<HouseholdSettings, 'name' | 'currency' | 'monthlyBudget' | 'defaultStore'>>
  ) => Promise<void>;
  itemsCount: number;
  customRayonsCount: number;
  customProduitsCount: number;
}

export function SyncSettingsView({
  config,
  onUpdateConfig,
  onImportFromSheet,
  onExportToSheet,
  onBidirectionalSync,
  household,
  magasins,
  onSaveHousehold,
  itemsCount,
  customRayonsCount,
  customProduitsCount,
}: SyncSettingsViewProps) {
  const [webAppUrl, setWebAppUrl] = useState(config.webAppUrl);
  const [apiToken, setApiToken] = useState(config.apiToken);
  const [autoSync, setAutoSync] = useState(config.autoSync);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const hasValidExec = isValidAppsScriptExecUrl(webAppUrl);
  const [advancedOpen, setAdvancedOpen] = useState(!hasValidExec);

  const [householdName, setHouseholdName] = useState(household.name);
  const [currency, setCurrency] = useState<HouseholdSettings['currency']>(household.currency);
  const [monthlyBudget, setMonthlyBudget] = useState(String(household.monthlyBudget));
  const [defaultStore, setDefaultStore] = useState(household.defaultStore);
  const [savingHouse, setSavingHouse] = useState(false);

  const handleSaveSheetConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: AppsScriptConfig = {
      ...config,
      webAppUrl: webAppUrl.trim(),
      apiToken: apiToken.trim(),
      autoSync,
    };
    saveAppsScriptConfig(next);
    onUpdateConfig(next);
    setBusy(true);
    try {
      const res = await pingAppsScript(next);
      setStatusOk(res.connected);
      setStatusMsg(res.message + (res.version ? ` (v${res.version})` : ''));
    } finally {
      setBusy(false);
    }
  };

  const runSyncAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      const msg = await fn();
      setStatusOk(true);
      setStatusMsg(msg);
    } catch (err) {
      setStatusOk(false);
      setStatusMsg(err instanceof Error ? err.message : 'Échec de synchronisation');
    } finally {
      setBusy(false);
    }
  };

  const handleHouseholdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHouse(true);
    try {
      await onSaveHousehold({
        name: householdName.trim(),
        currency,
        monthlyBudget: Number(monthlyBudget) || 1200,
        defaultStore,
      });
      setStatusOk(true);
      setStatusMsg('Paramètres du foyer enregistrés.');
    } finally {
      setSavingHouse(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Family Sync Actions & Collapsible Technical Bridge */}
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                Synchronisation familiale &amp; Google Sheets
              </p>
              <h1 className="font-display text-2xl font-bold text-stone-900 dark:text-white mt-0.5">
                Partage &amp; sauvegarde
              </h1>
            </div>
            <a
              href={config.sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 inline-flex items-center gap-1.5 hover:border-olive-500 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Ouvrir le Sheet</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Live Sync Status Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-olive-200 dark:border-olive-900/50 bg-olive-50/50 dark:bg-olive-950/20 p-3.5">
              <div className="font-semibold text-olive-700 dark:text-olive-300">
                Temps réel famille actif
              </div>
              <div className="text-stone-700 dark:text-stone-300 mt-1 font-mono tabular-nums">
                {itemsCount} article(s) · {customRayonsCount} rayon(s) · {customProduitsCount} produit(s)
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 p-3.5">
              <div className="font-semibold text-stone-900 dark:text-stone-100">
                Google Sheets
              </div>
              <div className="text-stone-600 dark:text-stone-300 mt-1 truncate">
                {hasValidExec
                  ? config.lastSyncAt
                    ? `Synchronisé à ${new Date(config.lastSyncAt).toLocaleTimeString('fr-FR')}`
                    : 'Connecté et prêt'
                  : 'URL Web App (/exec) requise ci-dessous'}
              </div>
            </div>
          </div>

          {statusMsg && (
            <div
              className={`rounded-xl p-3 text-xs font-medium flex items-center gap-2 ${
                statusOk
                  ? 'bg-olive-50 dark:bg-olive-950/30 text-olive-700 dark:text-olive-300'
                  : 'bg-safran-50 dark:bg-safran-950/30 text-safran-800 dark:text-safran-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Primary User Sync Actions */}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy || !hasValidExec}
              onClick={() => runSyncAction(onBidirectionalSync)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeftRight className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              <span>Synchroniser (2 sens)</span>
            </button>
            <button
              type="button"
              disabled={busy || !hasValidExec}
              onClick={() => runSyncAction(onImportFromSheet)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span>Sheet → App</span>
            </button>
            <button
              type="button"
              disabled={busy || !hasValidExec}
              onClick={() => runSyncAction(onExportToSheet)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <ArrowUpFromLine className="w-4 h-4" />
              <span>App → Sheet</span>
            </button>
          </div>

          {/* Collapsible Advanced Configuration */}
          <div className="border-t border-stone-100 dark:border-stone-800 pt-4">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              aria-expanded={advancedOpen}
              className="w-full min-h-[44px] flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-200 hover:text-olive-700 dark:hover:text-olive-400 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                <span>Configuration avancée Google Apps Script (v2.2)</span>
              </span>
              {advancedOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {advancedOpen && (
              <form onSubmit={handleSaveSheetConfig} className="mt-4 space-y-4">
                <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500 dark:text-stone-400">ID du script :</span>
                    <span className="font-mono text-stone-900 dark:text-stone-100 truncate">
                      {config.scriptId}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500 dark:text-stone-400">Token API :</span>
                    <span className="font-mono text-stone-900 dark:text-stone-100 truncate">
                      {config.apiToken}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-stone-600 dark:text-stone-300">
                      Nouveau : feuille <code className="font-mono font-semibold">Planning</code> + routes <code className="font-mono">planning</code> / <code className="font-mono">savePlanning</code>
                    </span>
                    <a
                      href="/SmartCart_AppsScript_v2.2.gs"
                      download="SmartCart_AppsScript_v2.2.gs"
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-safran-600 hover:bg-safran-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Télécharger le code .gs (v2.2)</span>
                    </a>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                    URL de déploiement Web App Apps Script (/exec)
                  </label>
                  <input
                    type="url"
                    value={webAppUrl}
                    onChange={(e) => setWebAppUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-xs font-mono text-stone-900 dark:text-white"
                  />
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                    Dans Google Apps Script : Déployer → Nouveau déploiement → Application Web → Accès : Tous. Collez l&apos;URL se terminant par <code className="font-mono">/exec</code>.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                    Token API partagé
                  </label>
                  <input
                    type="text"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-xs font-mono text-stone-900 dark:text-white"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSync}
                    onChange={(e) => setAutoSync(e.target.checked)}
                    className="w-4 h-4 rounded accent-olive-600"
                  />
                  <span>
                    Synchroniser automatiquement chaque modification vers le Google Sheet
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-800 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  Tester et enregistrer
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Right: Household Config & PWA */}
      <div className="lg:col-span-5 space-y-6">
        <form
          onSubmit={handleHouseholdSubmit}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
            Paramètres du foyer
          </h2>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
              Nom du foyer
            </label>
            <input
              type="text"
              maxLength={60}
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                Devise
              </label>
              <select
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as HouseholdSettings['currency'])
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
              >
                <option value="TND">TND (Dinar)</option>
                <option value="EUR">EUR (Euro)</option>
                <option value="USD">USD (Dollar)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                Budget mensuel
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm font-mono tabular-nums text-stone-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
              Magasin par défaut
            </label>
            <select
              value={defaultStore}
              onChange={(e) => setDefaultStore(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            >
              {magasins.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={savingHouse}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold cursor-pointer"
          >
            {savingHouse ? 'Enregistrement...' : 'Sauvegarder le foyer'}
          </button>
        </form>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-olive-700 dark:text-olive-400">
              <ShieldCheck className="w-5 h-5" />
              <h3 className="font-display text-sm font-bold">
                Application hors ligne &amp; installation
              </h3>
            </div>
            <PWAInstallButton compact />
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
            SmartCart fonctionne même avec une faible connexion en magasin grâce au cache local des 33 rayons et 255+ produits, puis synchronise automatiquement vos mises à jour dès le retour du réseau.
          </p>
        </div>
      </div>
    </div>
  );
}
