import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Receipt,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SEED_MAGASINS } from '../data/catalogSeed';
import { FAMILY_PROFILES, getProfileById } from '../data/familyProfiles';
import type { ProfileId, PurchaseRecord, Rayon } from '../types';

interface BudgetAnalyticsViewProps {
  purchases: PurchaseRecord[];
  rayons: Rayon[];
  currency: string;
  monthlyBudget: number;
  onUpdateBudget: (newBudget: number) => Promise<void>;
  onResetPurchases: (purchaseIds: string[], scopeLabel: string) => Promise<void>;
  onDeletePurchase: (purchaseId: string) => Promise<void>;
}

const CHART_PALETTE = [
  '#4A6728',
  '#2563eb',
  '#f97316',
  '#ec4899',
  '#0ea5e9',
  '#D98E10',
  '#8b5cf6',
  '#14b8a6',
];

function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
}

interface ForecastPoint {
  dayLabel: string;
  day: number;
  actualCumul: number | null;
  projectedCumul: number | null;
  budgetLine: number;
}

export function BudgetAnalyticsView({
  purchases,
  rayons,
  currency,
  monthlyBudget,
  onUpdateBudget,
  onResetPurchases,
  onDeletePurchase,
}: BudgetAnalyticsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [profileFilter, setProfileFilter] = useState<'ALL' | ProfileId>('ALL');
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudget));
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deletingPurchaseId, setDeletingPurchaseId] = useState<string | null>(null);

  const activeCat = hoveredCat || selectedCat;

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthKey()]);
    purchases.forEach((p) => {
      if (p.monthKey) set.add(p.monthKey);
    });
    return Array.from(set).sort().reverse();
  }, [purchases]);

  const monthPurchases = useMemo(
    () => purchases.filter((p) => p.monthKey === selectedMonth),
    [purchases, selectedMonth]
  );

  const filteredPurchases = useMemo(() => {
    if (profileFilter === 'ALL') return monthPurchases;
    return monthPurchases.filter((p) => p.profileId === profileFilter);
  }, [monthPurchases, profileFilter]);

  const totalMonthFamily = useMemo(
    () => monthPurchases.reduce((sum, p) => sum + p.totalAmount, 0),
    [monthPurchases]
  );

  const totalFiltered = useMemo(
    () => filteredPurchases.reduce((sum, p) => sum + p.totalAmount, 0),
    [filteredPurchases]
  );

  const rayonMap = useMemo(() => {
    const map: Record<string, Rayon> = {};
    rayons.forEach((r) => {
      map[r.code] = r;
    });
    return map;
  }, [rayons]);

  // Budget Forecast Computation (Recharts ComposedChart)
  const forecast = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const daysInMonth = y && m ? new Date(y, m, 0).getDate() : 30;
    const isCurrentMonth = selectedMonth === getCurrentMonthKey();
    const todayDay = isCurrentMonth
      ? Math.min(daysInMonth, new Date().getDate())
      : daysInMonth;

    // Aggregate daily spend for the active filter (family or specific member)
    const dailySpend: Record<number, number> = {};
    filteredPurchases.forEach((p) => {
      const d = new Date(p.purchasedAtMs);
      const dayNum = Math.min(daysInMonth, Math.max(1, d.getDate()));
      dailySpend[dayNum] = (dailySpend[dayNum] || 0) + p.totalAmount;
    });

    const dailyRate = todayDay > 0 ? totalFiltered / todayDay : 0;
    const remainingDays = Math.max(0, daysInMonth - todayDay);
    const projectedRemaining = isCurrentMonth ? dailyRate * remainingDays : 0;
    const projectedEndTotal = totalFiltered + projectedRemaining;

    const series: ForecastPoint[] = [];
    let runningActual = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      if (day <= todayDay) {
        runningActual += dailySpend[day] || 0;
      }
      const isAnchor = day === todayDay;
      series.push({
        dayLabel: `${day}`,
        day,
        actualCumul: day <= todayDay ? Math.round(runningActual * 100) / 100 : null,
        projectedCumul: isCurrentMonth
          ? day >= todayDay
            ? Math.round(
                (runningActual + dailyRate * (day - todayDay)) * 100
              ) / 100
            : isAnchor
              ? Math.round(runningActual * 100) / 100
              : null
          : null,
        budgetLine: monthlyBudget,
      });
    }

    const projectedDelta = monthlyBudget - projectedEndTotal;
    return {
      series,
      daysInMonth,
      todayDay,
      isCurrentMonth,
      dailyRate,
      projectedRemaining,
      projectedEndTotal,
      projectedDelta,
    };
  }, [selectedMonth, filteredPurchases, totalFiltered, monthlyBudget]);

  // Category Breakdown for Donut Chart (per selected user or whole family)
  const categoryBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    filteredPurchases.forEach((p) => {
      Object.entries(p.categoryTotals || {}).forEach(([code, val]) => {
        totals[code] = (totals[code] || 0) + Number(val || 0);
      });
    });

    const sorted = Object.entries(totals)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);

    const sum = sorted.reduce((acc, [, v]) => acc + v, 0) || 1;
    let cumulative = 0;

    return sorted.map(([code, amount], idx) => {
      const ratio = amount / sum;
      const start = cumulative;
      cumulative += ratio;
      const r = rayonMap[code];
      return {
        code,
        name: r ? `${r.emoji} ${r.nameFr}` : code,
        amount,
        percent: Math.round(ratio * 100),
        color: r?.color || CHART_PALETTE[idx % CHART_PALETTE.length],
        start,
        ratio,
      };
    });
  }, [filteredPurchases, rayonMap]);

  // Spending by Family Member
  const memberTotals = useMemo(() => {
    const map: Record<ProfileId, number> = {
      papa_mahmoud: 0,
      maman_darine: 0,
      douaa: 0,
      malek: 0,
    };
    monthPurchases.forEach((p) => {
      map[p.profileId] = (map[p.profileId] || 0) + p.totalAmount;
    });
    const maxVal = Math.max(1, ...Object.values(map));
    return FAMILY_PROFILES.map((profile) => ({
      profile,
      total: map[profile.id],
      barPercent: Math.round((map[profile.id] / maxVal) * 100),
    }));
  }, [monthPurchases]);

  const budgetPercent =
    monthlyBudget > 0 ? Math.min(100, Math.round((totalMonthFamily / monthlyBudget) * 100)) : 0;
  const remainingBudget = monthlyBudget - totalMonthFamily;

  const saveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number(budgetDraft) || 0);
    await onUpdateBudget(val);
    setEditingBudget(false);
  };

  const willExceedBudget = forecast.projectedDelta < 0;

  return (
    <div className="space-y-6">
      {/* Top Filters & Monthly Budget Progress */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
              Suivi financier familial
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-0.5">
              Budget mensuel &amp; prévisions
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
              <select
                aria-label="Mois sélectionné"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[44px] pl-9 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-xs font-semibold text-stone-900 dark:text-white capitalize cursor-pointer"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            {editingBudget ? (
              <form onSubmit={saveBudget} className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={budgetDraft}
                  onChange={(e) => setBudgetDraft(e.target.value)}
                  className="w-28 min-h-[44px] px-3 py-2 rounded-xl border border-olive-500 bg-white dark:bg-canvas-dark text-xs font-mono tabular-nums text-stone-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold cursor-pointer"
                >
                  OK
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft(String(monthlyBudget));
                  setEditingBudget(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold hover:border-olive-500 transition-colors cursor-pointer"
              >
                Objectif : {monthlyBudget.toFixed(0)} {currency}
              </button>
            )}

            {purchases.length > 0 && (
              <button
                type="button"
                onClick={() => setShowResetConfirm((v) => !v)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        </div>

        {showResetConfirm && purchases.length > 0 && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/80 dark:bg-rose-950/30 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Réinitialiser les dépenses et achats ?
              </div>
              <p className="text-xs text-rose-700/90 dark:text-rose-300/90">
                Les tickets sélectionnés seront définitivement supprimés des graphiques et du total budgétaire.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {monthPurchases.length > 0 && (
                <button
                  type="button"
                  disabled={resetting}
                  onClick={async () => {
                    setResetting(true);
                    try {
                      await onResetPurchases(
                        monthPurchases.map((p) => p.id),
                        formatMonthLabel(selectedMonth)
                      );
                      setShowResetConfirm(false);
                    } finally {
                      setResetting(false);
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Ce mois ({monthPurchases.length})
                </button>
              )}
              <button
                type="button"
                disabled={resetting}
                onClick={async () => {
                  setResetting(true);
                  try {
                    await onResetPurchases(
                      purchases.map((p) => p.id),
                      "tout l'historique"
                    );
                    setShowResetConfirm(false);
                  } finally {
                    setResetting(false);
                  }
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Tout ({purchases.length})
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-white/70 dark:hover:bg-stone-800 cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {/* Monthly Budget Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-stone-600 dark:text-stone-300">
              Dépensé ce mois :{' '}
              <strong className="font-mono tabular-nums text-stone-900 dark:text-white">
                {totalMonthFamily.toFixed(2)} {currency}
              </strong>
            </span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                remainingBudget < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-olive-700 dark:text-olive-400'
              }`}
            >
              {remainingBudget >= 0
                ? `Reste ${remainingBudget.toFixed(2)} ${currency}`
                : `Dépassement de ${Math.abs(remainingBudget).toFixed(2)} ${currency}`}
            </span>
          </div>
          <div className="h-3 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budgetPercent >= 95
                  ? 'bg-rose-500'
                  : budgetPercent >= 75
                    ? 'bg-safran-500'
                    : 'bg-olive-500'
              }`}
              style={{ width: `${budgetPercent}%` }}
            />
          </div>
        </div>

        {/* Profile Filter Segmented Control */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => setProfileFilter('ALL')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              profileFilter === 'ALL'
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
            }`}
          >
            Toute la famille ({monthPurchases.length})
          </button>
          {FAMILY_PROFILES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setProfileFilter(p.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
                profileFilter === p.id
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <img
                src={p.avatar}
                alt={p.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recharts Budget Forecast Card */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
              Prévision budgétaire du mois
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {forecast.isCurrentMonth
                ? `Projection du jour ${forecast.todayDay} au jour ${forecast.daysInMonth} selon le rythme actuel (${profileFilter === 'ALL' ? 'famille' : getProfileById(profileFilter).name})`
                : `Courbe cumulée réalisée sur ${formatMonthLabel(selectedMonth)}`}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-xl self-start ${
              willExceedBudget
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                : 'bg-olive-50 dark:bg-olive-950/40 text-olive-700 dark:text-olive-300'
            }`}
          >
            {willExceedBudget ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>
              {willExceedBudget
                ? `Dépassement projeté de ${Math.abs(forecast.projectedDelta).toFixed(2)} ${currency}`
                : `Trajectoire maîtrisée (${forecast.projectedDelta.toFixed(2)} ${currency} sous l'objectif)`}
            </span>
          </div>
        </div>

        {/* 3 Forecast KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
            <div className="text-xs text-stone-500 dark:text-stone-400">
              Rythme actuel / jour
            </div>
            <div className="font-display font-mono tabular-nums text-xl font-bold text-stone-900 dark:text-white mt-0.5">
              {forecast.dailyRate.toFixed(2)} {currency}
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
            <div className="text-xs text-stone-500 dark:text-stone-400">
              Reste estimé à dépenser
            </div>
            <div className="font-display font-mono tabular-nums text-xl font-bold text-safran-700 dark:text-safran-400 mt-0.5">
              {forecast.projectedRemaining.toFixed(2)} {currency}
            </div>
          </div>
          <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
            <div className="text-xs text-stone-500 dark:text-stone-400">
              Total projeté fin de mois
            </div>
            <div
              className={`font-display font-mono tabular-nums text-xl font-bold mt-0.5 ${
                willExceedBudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-olive-700 dark:text-olive-400'
              }`}
            >
              {forecast.projectedEndTotal.toFixed(2)} {currency}
            </div>
          </div>
        </div>

        {/* Recharts Chart Container */}
        <div className="w-full h-64 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={forecast.series}
              margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="actualSpendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4A6728" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#4A6728" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(168,162,158,0.22)"
                vertical={false}
              />
              <XAxis
                dataKey="dayLabel"
                tick={{ fontSize: 11, fill: '#a8a29e' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#a8a29e' }}
                tickLine={false}
                axisLine={false}
                width={54}
                tickFormatter={(v) => `${v}`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid rgba(168,162,158,0.28)',
                  backgroundColor: 'rgba(28, 25, 23, 0.94)',
                  color: '#fafaf9',
                  fontSize: '12px',
                }}
                labelFormatter={(label) => `Jour ${label} du mois`}
                formatter={(value, name) => [
                  `${Number(value || 0).toFixed(2)} ${currency}`,
                  name === 'actualCumul'
                    ? 'Dépenses cumulées'
                    : name === 'projectedCumul'
                      ? 'Projection fin de mois'
                      : 'Objectif',
                ]}
              />
              <ReferenceLine
                y={monthlyBudget}
                stroke="#D98E10"
                strokeDasharray="5 4"
                strokeWidth={2}
                label={{
                  value: `Budget ${monthlyBudget} ${currency}`,
                  position: 'insideTopRight',
                  fill: '#D98E10',
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="actualCumul"
                name="actualCumul"
                stroke="#4A6728"
                strokeWidth={2.5}
                fill="url(#actualSpendGrad)"
                connectNulls={false}
              />
              {forecast.isCurrentMonth && (
                <Line
                  type="monotone"
                  dataKey="projectedCumul"
                  name="projectedCumul"
                  stroke={willExceedBudget ? '#f43f5e' : '#D98E10'}
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                  connectNulls={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-olive-600 inline-block" />
            Dépenses réelles cumulées
          </span>
          {forecast.isCurrentMonth && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-3 h-0.5 border-t-2 border-dashed inline-block ${
                  willExceedBudget ? 'border-rose-500' : 'border-safran-500'
                }`}
              />
              Projection linéaire au rythme actuel
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-safran-600 inline-block" />
            Plafond mensuel ({monthlyBudget} {currency})
          </span>
        </div>
      </div>

      {/* Charts Row: Category Donut + Member Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Spending by Category */}
        <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                Dépenses par catégorie
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {profileFilter === 'ALL'
                  ? 'Répartition familiale'
                  : `Profil : ${getProfileById(profileFilter).name}`}
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-stone-900 dark:text-white">
              {totalFiltered.toFixed(2)} {currency}
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="py-12 text-center">
              <TrendingUp className="w-8 h-8 text-stone-300 dark:text-stone-700 mx-auto mb-2" />
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                Aucun achat enregistré sur cette sélection
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Validez un panier depuis l&apos;onglet Panier pour générer les graphiques par catégorie.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Interactive SVG Donut */}
              <div className="sm:col-span-5 flex justify-center">
                <div className="relative w-48 h-48">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    {categoryBreakdown.map((seg) => {
                      const radius = 44;
                      const circumference = 2 * Math.PI * radius;
                      const strokeLength = seg.ratio * circumference;
                      const offset = -seg.start * circumference;
                      const isActive = activeCat === seg.code;
                      return (
                        <circle
                          key={seg.code}
                          cx="60"
                          cy="60"
                          r={radius}
                          fill="transparent"
                          stroke={seg.color}
                          strokeWidth={isActive ? 18 : 14}
                          strokeDasharray={`${strokeLength} ${circumference}`}
                          strokeDashoffset={offset}
                          className="transition-all duration-200 cursor-pointer"
                          onMouseEnter={() => setHoveredCat(seg.code)}
                          onMouseLeave={() => setHoveredCat(null)}
                          onClick={() =>
                            setSelectedCat((prev) =>
                              prev === seg.code ? null : seg.code
                            )
                          }
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="text-[11px] text-stone-600 dark:text-stone-300 truncate max-w-[110px]">
                      {activeCat
                        ? categoryBreakdown.find((c) => c.code === activeCat)?.name
                        : 'Total'}
                    </span>
                    <span className="font-display font-mono tabular-nums text-base font-bold text-stone-900 dark:text-white">
                      {(activeCat
                        ? categoryBreakdown.find((c) => c.code === activeCat)?.amount || 0
                        : totalFiltered
                      ).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400">
                      {currency}
                    </span>
                  </div>
                </div>
              </div>

              {/* Legend (supports mouse hover, mobile tap, and keyboard selection) */}
              <div className="sm:col-span-7 space-y-2 max-h-60 overflow-y-auto pr-1">
                {categoryBreakdown.map((seg) => {
                  const isActive = activeCat === seg.code;
                  return (
                    <button
                      key={seg.code}
                      type="button"
                      onMouseEnter={() => setHoveredCat(seg.code)}
                      onMouseLeave={() => setHoveredCat(null)}
                      onClick={() =>
                        setSelectedCat((prev) =>
                          prev === seg.code ? null : seg.code
                        )
                      }
                      className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-stone-100 dark:bg-stone-800 ring-1 ring-stone-300 dark:ring-stone-700'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-xs font-medium text-stone-800 dark:text-stone-200 truncate">
                          {seg.name}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-stone-900 dark:text-white shrink-0">
                        {seg.amount.toFixed(2)} {currency}{' '}
                        <span className="text-stone-500 dark:text-stone-400">
                          ({seg.percent}%)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bar Chart: Spending per Family Member */}
        <div className="lg:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
            Dépenses par membre
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mb-5">
            Comparatif mensuel · {formatMonthLabel(selectedMonth)}
          </p>

          <div className="space-y-4">
            {memberTotals.map(({ profile, total, barPercent }) => (
              <div key={profile.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <img
                      src={profile.avatar}
                      alt={profile.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {profile.name}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-stone-900 dark:text-white">
                    {total.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(total > 0 ? 4 : 0, barPercent)}%`,
                      backgroundColor: profile.accentColor,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Purchase History Ledger */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
            Historique des passages en caisse
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {filteredPurchases.length} reçu(s)
          </span>
        </div>

        {filteredPurchases.length === 0 ? (
          <div className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">
            <Receipt className="w-7 h-7 mx-auto mb-2 text-stone-300 dark:text-stone-700" />
            Aucun ticket archivé pour cette période.
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {filteredPurchases.map((pur) => {
              const member = getProfileById(pur.profileId);
              const storeName =
                SEED_MAGASINS.find((m) => m.code === pur.storeCode)?.name ||
                pur.storeCode;
              const dateLabel = new Date(pur.purchasedAtMs).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={pur.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                        {member.name} · {storeName}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {dateLabel} · {pur.itemCount} article(s) :{' '}
                        {pur.itemsSummary
                          .slice(0, 3)
                          .map((i) => i.name)
                          .join(', ')}
                        {pur.itemsSummary.length > 3 ? '...' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <div className="font-display font-mono tabular-nums text-base font-bold text-olive-700 dark:text-olive-400">
                      {pur.totalAmount.toFixed(2)} {currency}
                    </div>
                    <button
                      type="button"
                      disabled={deletingPurchaseId === pur.id}
                      onClick={async () => {
                        setDeletingPurchaseId(pur.id);
                        try {
                          await onDeletePurchase(pur.id);
                        } finally {
                          setDeletingPurchaseId(null);
                        }
                      }}
                      aria-label={`Supprimer le reçu du ${dateLabel}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
