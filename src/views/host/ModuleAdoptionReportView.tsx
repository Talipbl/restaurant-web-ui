import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Blocks,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  Layers,
  Minus,
  Package,
  Search,
  ShoppingCart,
  TrendingUp,
  Truck,
} from "lucide-react";
import {
  hostModuleAdoptionService,
  type TenantModuleAdoptionDto,
} from "../../api/services/host";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import PageHeader from "../../components/common/PageHeader";
import { StatCard, StatsGrid } from "../../components/common/StatsCard";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";

type AdoptionFilter = "all" | "full" | "partial" | "minimal";

const MODULE_ICONS: Record<string, any> = {
  "Restaurant.Order": ShoppingCart,
  "Restaurant.Inventory": Package,
  "Restaurant.Inventory.Procurement": Truck,
  "Restaurant.Recipe": BookOpen,
};

/**
 * Host raporları - modül kullanım, benimseme oranları ve kiracı matrisi.
 */
export const ModuleAdoptionReportView: React.FC = () => {
  const { l } = useLocalization();
  const [rows, setRows] = useState<TenantModuleAdoptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [filter, setFilter] = useState<AdoptionFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchAdoption = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await hostModuleAdoptionService.getList());
    } catch (fetchError: unknown) {
      setError(
        parseApiError(
          fetchError,
          l("ModuleAdoptionLoadError", "Modül kullanımı yüklenemedi."),
          l,
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [l]);

  useEffect(() => {
    void fetchAdoption();
  }, [fetchAdoption]);

  const moduleColumns = useMemo(
    () =>
      rows[0]?.modules.map((module) => ({
        featureName: module.featureName,
        displayName: module.displayName,
      })) ?? [],
    [rows],
  );

  const adoptionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tenant of rows) {
      for (const module of tenant.modules) {
        if (module.isEnabled) {
          counts.set(module.featureName, (counts.get(module.featureName) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [rows]);

  // Filtrelenmiş kiracılar
  const filteredRows = useMemo(() => {
    return rows.filter((tenant) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        tenant.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tenant.tenantId.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      const enabledCount = tenant.modules.filter((m) => m.isEnabled).length;
      const totalModules = tenant.modules.length;

      if (filter === "all") return true;
      if (filter === "full") return enabledCount === totalModules && totalModules > 0;
      if (filter === "partial") return enabledCount > 1 && enabledCount < totalModules;
      if (filter === "minimal") return enabledCount <= 1;

      return true;
    });
  }, [rows, filter, searchQuery]);

  // İstatistikler
  const fullAdoptionCount = useMemo(
    () =>
      rows.filter(
        (t) =>
          t.modules.length > 0 &&
          t.modules.filter((m) => m.isEnabled).length === t.modules.length,
      ).length,
    [rows],
  );

  const topModule = useMemo(() => {
    if (moduleColumns.length === 0) return null;
    let maxCount = -1;
    let best = moduleColumns[0];
    for (const col of moduleColumns) {
      const count = adoptionCounts.get(col.featureName) ?? 0;
      if (count > maxCount) {
        maxCount = count;
        best = col;
      }
    }
    return {
      ...best,
      count: maxCount,
      percentage: rows.length > 0 ? Math.round((maxCount / rows.length) * 100) : 0,
    };
  }, [moduleColumns, adoptionCounts, rows]);

  const averageActiveModules = useMemo(() => {
    if (rows.length === 0) return "0";
    const totalEnabled = rows.reduce(
      (sum, t) => sum + t.modules.filter((m) => m.isEnabled).length,
      0,
    );
    return (totalEnabled / rows.length).toFixed(1);
  }, [rows]);

  // CSV Dışa Aktarma
  const exportCsv = () => {
    if (rows.length === 0) return;
    const headers = [
      "Tenant ID",
      "Tenant Name",
      ...moduleColumns.map((c) => c.displayName),
      "Active Modules Count",
    ];
    const csvRows = [headers.join(",")];

    for (const tenant of rows) {
      const activeCount = tenant.modules.filter((m) => m.isEnabled).length;
      const row = [
        `"${tenant.tenantId}"`,
        `"${tenant.tenantName.replace(/"/g, '""')}"`,
        ...moduleColumns.map((c) => {
          const m = tenant.modules.find((item) => item.featureName === c.featureName);
          return m?.isEnabled ? '"Active"' : '"Passive"';
        }),
        `"${activeCount}/${tenant.modules.length}"`,
      ];
      csvRows.push(row.join(","));
    }

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `module-adoption-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Page Header */}
      <PageHeader
        title={l("ModuleAdoptionReport", "Modül Kullanımı")}
        description={l(
          "ModuleAdoptionReportDescription",
          "Hangi modülün hangi kiracıda açık olduğu ve toplam benimseme sayısı.",
        )}
        icon={Blocks}
        iconColor="text-indigo-600 dark:text-indigo-400"
        badgeBgClass="bg-indigo-50 dark:bg-indigo-950/40"
        badgeBorderClass="border-indigo-100 dark:border-indigo-900/40"
        actions={
          <button
            type="button"
            onClick={exportCsv}
            disabled={rows.length === 0}
            className="btn btn-outline text-xs"
          >
            <Download size={14} />
            <span>{l("ExportCSV", "CSV Olarak İndir")}</span>
          </button>
        }
      />

      {/* KPI Stats Grid */}
      <StatsGrid columns={4}>
        <StatCard
          title={l("TotalTenants", "Toplam Kiracı")}
          value={rows.length}
          icon={Blocks}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("MonitoredTenants", "İncelenen kiracı sayısı")}
        />
        <StatCard
          title={l("TopAdoptedModule", "En Popüler Modül")}
          value={topModule ? topModule.displayName : "—"}
          icon={TrendingUp}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBgClass="bg-emerald-50 dark:bg-emerald-950/40"
          subtext={
            topModule
              ? `%${topModule.percentage} Benimseme (${topModule.count} Kiracı)`
              : ""
          }
        />
        <StatCard
          title={l("AvgActiveModules", "Ortalama Aktif Modül")}
          value={`${averageActiveModules} / ${moduleColumns.length}`}
          icon={Layers}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("AvgPerTenant", "Kiracı başına aktif modül")}
        />
        <StatCard
          title={l("FullSuiteTenants", "Tam Paket Kiracılar")}
          value={fullAdoptionCount}
          icon={CheckCircle2}
          iconColor="text-violet-600 dark:text-violet-400"
          iconBgClass="bg-violet-50 dark:bg-violet-950/40"
          subtext={l("AllModulesActive", "Tüm modülleri kullananlar")}
        />
      </StatsGrid>

      {/* Filter and Search Bar */}
      <div className="card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search input */}
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={l("SearchTenantPlaceholder", "Kiracı adı veya ID ile ara...")}
            className="form-input w-full pl-9 text-xs"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "all"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("All", "Tümü")} ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("full")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "full"
                ? "bg-violet-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("FullSuite", "Tam Paket")} ({fullAdoptionCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("partial")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "partial"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("PartialSuite", "Kısmi Paket")}
          </button>
          <button
            type="button"
            onClick={() => setFilter("minimal")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "minimal"
                ? "bg-slate-700 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("MinimalSuite", "Temel Paket")}
          </button>
        </div>
      </div>

      {loading ? (
        <div role="status" aria-label={l("LoadingData", "Veriler yükleniyor...")} className="space-y-4">
          <LoadingSkeleton height={120} />
          <LoadingSkeleton height={240} />
        </div>
      ) : error ? (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void fetchAdoption()}
        />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Blocks}
          title={
            searchQuery
              ? l("NoTenantMatched", "Aramanıza uygun kiracı bulunamadı.")
              : l("NoTenantInFilter", "Seçili filtreye ait kiracı bulunmuyor.")
          }
          description={l(
            "TryChangingFilters",
            "Filtreleri veya arama kriterini değiştirerek tekrar deneyebilirsiniz.",
          )}
        />
      ) : (
        <>
          {/* Modül başına benimseme özeti kartları */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {moduleColumns.map((column) => {
              const enabled = adoptionCounts.get(column.featureName) ?? 0;
              const percentage =
                rows.length === 0 ? 0 : Math.round((enabled / rows.length) * 100);
              const Icon = MODULE_ICONS[column.featureName] ?? Blocks;

              return (
                <article
                  key={column.featureName}
                  className="card p-4.5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="p-2 rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
                        <Icon size={16} />
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        %{percentage}
                      </span>
                    </div>

                    <h2 className="mt-3 truncate text-xs font-bold text-slate-800">
                      {column.displayName}
                    </h2>

                    <div className="mt-1 flex items-baseline gap-1.5">
                      <strong className="text-xl font-bold text-slate-900">
                        {enabled}
                      </strong>
                      <span className="text-xs font-medium text-slate-400">
                        / {rows.length} Kiracı
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Kiracı × modül matrisi */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-slate-600">
                    <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                      {l("Tenant", "Kiracı")}
                    </th>
                    {moduleColumns.map((column) => (
                      <th
                        key={column.featureName}
                        className="px-4 py-3.5 text-center font-bold uppercase tracking-wider"
                      >
                        {column.displayName}
                      </th>
                    ))}
                    <th className="px-4 py-3.5 text-center font-bold uppercase tracking-wider">
                      {l("ActiveModules", "Aktif Modül")}
                    </th>
                    <th className="px-4 py-3.5 text-right font-bold uppercase tracking-wider">
                      {l("Action", "İşlem")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((tenant) => {
                    const activeCount = tenant.modules.filter((m) => m.isEnabled).length;
                    const isFull = activeCount === tenant.modules.length && tenant.modules.length > 0;

                    return (
                      <tr
                        key={tenant.tenantId}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="min-w-0">
                            <Link
                              to="/admin/tenants/$tenantId"
                              params={{ tenantId: tenant.tenantId }}
                              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline block truncate"
                            >
                              {tenant.tenantName}
                            </Link>
                            <span className="font-mono text-[11px] text-slate-400">
                              {tenant.tenantId.substring(0, 8)}…
                            </span>
                          </div>
                        </td>
                        {moduleColumns.map((column) => {
                          const module = tenant.modules.find(
                            (item) => item.featureName === column.featureName,
                          );
                          return (
                            <td
                              key={column.featureName}
                              className="px-4 py-3.5 text-center"
                            >
                              {module?.isEnabled ? (
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-2xs"
                                  title={l("Enabled", "Açık")}
                                  aria-label={l("Enabled", "Açık")}
                                >
                                  <Check size={14} />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400"
                                  title={l("Disabled", "Kapalı")}
                                  aria-label={l("Disabled", "Kapalı")}
                                >
                                  <Minus size={14} />
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isFull
                                ? "bg-violet-50 text-violet-700 border border-violet-200"
                                : activeCount > 1
                                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {activeCount}/{tenant.modules.length} {l("Active", "Aktif")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            to="/admin/tenants/$tenantId"
                            params={{ tenantId: tenant.tenantId }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                          >
                            <span>{l("Edit", "Düzenle")}</span>
                            <ArrowRight size={13} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ModuleAdoptionReportView;

