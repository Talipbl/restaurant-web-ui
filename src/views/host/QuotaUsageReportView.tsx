import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Filter,
  Gauge,
  Infinity as InfinityIcon,
  Package,
  Search,
  Users,
  Warehouse,
} from "lucide-react";
import {
  tenantQuotaUsageService,
  type TenantQuotaUsageDto,
} from "../../api/services/tenant";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import PageHeader from "../../components/common/PageHeader";
import { StatCard, StatsGrid } from "../../components/common/StatsCard";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import {
  QUOTA_NEAR_LIMIT_THRESHOLD,
  quotaSeverity,
  quotaUsagePercentage,
} from "../../utils/quotaUsage";

type QuotaFilter = "all" | "attention" | "at-limit" | "healthy";

/**
 * Host raporları - kiracı kota doluluk durumu, eşik analizleri ve kapasite yönetimi.
 */
export const QuotaUsageReportView: React.FC = () => {
  const { l } = useLocalization();
  const [rows, setRows] = useState<TenantQuotaUsageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [filter, setFilter] = useState<QuotaFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await tenantQuotaUsageService.getList());
    } catch (fetchError: unknown) {
      setError(
        parseApiError(
          fetchError,
          l("TenantQuotaUsageLoadError", "Kota kullanımı yüklenemedi."),
          l,
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [l]);

  useEffect(() => {
    void fetchUsage();
  }, [fetchUsage]);

  // Filtreleme ve arama mantığı
  const filteredRows = useMemo(() => {
    return rows.filter((tenant) => {
      // Metin araması
      const matchesSearch =
        searchQuery.trim() === "" ||
        tenant.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tenant.tenantId.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      // Durum filtrelemesi
      if (filter === "all") return true;
      if (filter === "attention") {
        return tenant.quotas.some(
          (quota) => quotaSeverity(quota) !== "normal",
        );
      }
      if (filter === "at-limit") {
        return tenant.quotas.some(
          (quota) => quotaSeverity(quota) === "at-limit",
        );
      }
      if (filter === "healthy") {
        return tenant.quotas.every(
          (quota) => quotaSeverity(quota) === "normal",
        );
      }

      return true;
    });
  }, [rows, filter, searchQuery]);

  const quotaColumns = useMemo(
    () =>
      rows[0]?.quotas.map((quota) => ({
        featureName: quota.featureName,
        displayName: quota.displayName,
      })) ?? [],
    [rows],
  );

  // İstatistik özetleri
  const atLimitCount = useMemo(
    () =>
      rows.filter((tenant) =>
        tenant.quotas.some((quota) => quotaSeverity(quota) === "at-limit"),
      ).length,
    [rows],
  );

  const nearLimitCount = useMemo(
    () =>
      rows.filter(
        (tenant) =>
          !tenant.quotas.some((quota) => quotaSeverity(quota) === "at-limit") &&
          tenant.quotas.some((quota) => quotaSeverity(quota) === "near-limit"),
      ).length,
    [rows],
  );

  const healthyCount = useMemo(
    () =>
      rows.filter((tenant) =>
        tenant.quotas.every((quota) => quotaSeverity(quota) === "normal"),
      ).length,
    [rows],
  );

  // CSV Dışa Aktarma
  const exportCsv = () => {
    if (rows.length === 0) return;
    const headers = [
      "Tenant ID",
      "Tenant Name",
      ...quotaColumns.map((c) => `${c.displayName} (Current/Limit)`),
    ];
    const csvRows = [headers.join(",")];

    for (const tenant of rows) {
      const row = [
        `"${tenant.tenantId}"`,
        `"${tenant.tenantName.replace(/"/g, '""')}"`,
        ...quotaColumns.map((c) => {
          const q = tenant.quotas.find((item) => item.featureName === c.featureName);
          if (!q) return '"—"';
          return `"${q.currentCount}/${q.isUnlimited ? "Unlimited" : q.limit}"`;
        }),
      ];
      csvRows.push(row.join(","));
    }

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `quota-usage-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Page Header */}
      <PageHeader
        title={l("QuotaUsageReport", "Kota Kullanımı")}
        description={l(
          "QuotaUsageReportDescription",
          "Tüm kiracıların kota doluluk durumu. Sınıra dayananlar paket yükseltme adayıdır.",
        )}
        icon={Gauge}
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
          icon={Gauge}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("MonitoredTenants", "İzlenen kiracı sayısı")}
        />
        <StatCard
          title={l("AtLimitTenants", "Kotası Dolanlar")}
          value={atLimitCount}
          icon={AlertTriangle}
          iconColor="text-rose-600 dark:text-rose-400"
          iconBgClass="bg-rose-50 dark:bg-rose-950/40"
          subtext={l("NeedsUpsell", "Acil yükseltme adayı")}
        />
        <StatCard
          title={l("NearLimitTenants", "Sınıra Yaklaşanlar")}
          value={nearLimitCount}
          icon={Gauge}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBgClass="bg-amber-50 dark:bg-amber-950/40"
          subtext={l("ApproachingThreshold", `%${QUOTA_NEAR_LIMIT_THRESHOLD}+ eşik baskısı`)}
        />
        <StatCard
          title={l("HealthyTenants", "Sağlıklı Kiracılar")}
          value={healthyCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBgClass="bg-emerald-50 dark:bg-emerald-950/40"
          subtext={l("WithinSafeLimits", "Kotalar güvenli seviyede")}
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
            onClick={() => setFilter("at-limit")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "at-limit"
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("AtLimit", "Dolanlar")} ({atLimitCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("attention")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "attention"
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("Attention", "Dikkat")} ({atLimitCount + nearLimitCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("healthy")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              filter === "healthy"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {l("Healthy", "Sağlıklı")} ({healthyCount})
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
          onRetry={() => void fetchUsage()}
        />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Gauge}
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
        <div className="space-y-3">
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-slate-600">
                    <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                      {l("Tenant", "Kiracı")}
                    </th>
                    {quotaColumns.map((column) => (
                      <th
                        key={column.featureName}
                        className="px-4 py-3.5 font-bold uppercase tracking-wider"
                      >
                        {column.displayName}
                      </th>
                    ))}
                    <th className="px-4 py-3.5 text-right font-bold uppercase tracking-wider">
                      {l("Action", "İşlem")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((tenant) => (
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
                      {quotaColumns.map((column) => {
                        const quota = tenant.quotas.find(
                          (item) => item.featureName === column.featureName,
                        );
                        if (!quota) {
                          return (
                            <td key={column.featureName} className="px-4 py-3.5 text-slate-400">
                              —
                            </td>
                          );
                        }

                        const severity = quotaSeverity(quota);
                        const percentage = quotaUsagePercentage(quota);

                        return (
                          <td key={column.featureName} className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold ${
                                  severity === "at-limit"
                                    ? "text-rose-700 font-extrabold"
                                    : severity === "near-limit"
                                      ? "text-amber-700 font-bold"
                                      : "text-slate-800"
                                }`}
                              >
                                {quota.isUnlimited
                                  ? `${quota.currentCount} / ${l("Unlimited", "Sınırsız")}`
                                  : `${quota.currentCount} / ${quota.limit}`}
                              </span>
                              {severity === "at-limit" && (
                                <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                  {l("QuotaLimitReached", "Dolu")}
                                </span>
                              )}
                              {severity === "near-limit" && (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                  %{percentage}
                                </span>
                              )}
                            </div>
                            {!quota.isUnlimited && (
                              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    severity === "at-limit"
                                      ? "bg-rose-500"
                                      : severity === "near-limit"
                                        ? "bg-amber-500"
                                        : "bg-indigo-600"
                                  }`}
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            )}
                          </td>
                        );
                      })}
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            {l(
              "QuotaNearLimitLegend",
              `"Dikkat gerekenler": kotası dolmuş ya da %${QUOTA_NEAR_LIMIT_THRESHOLD} üzerine çıkmış kiracılar.`,
            )}
          </p>
        </div>
      )}
    </div>
  );
};

export default QuotaUsageReportView;


