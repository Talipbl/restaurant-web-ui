import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Blocks,
  Building2,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Layers,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Warehouse,
  HardDrive,
} from "lucide-react";
import {
  tenantQuotaUsageService,
  type TenantQuotaUsageDto,
} from "../../api/services/tenant";
import {
  hostModuleAdoptionService,
  type TenantModuleAdoptionDto,
} from "../../api/services/host";
import AnimatedGreeting from "../../components/common/AnimatedGreeting";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import { StatCard, StatsGrid } from "../../components/common/StatsCard";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import { quotaSeverity, quotaUsagePercentage } from "../../utils/quotaUsage";

/**
 * Host'un açılış sayfası - SaaS platform genel bakış, metrikler ve görsel analitik.
 */
export const HostDashboardView: React.FC = () => {
  const { l } = useLocalization();
  const [quotaRows, setQuotaRows] = useState<TenantQuotaUsageDto[]>([]);
  const [adoptionRows, setAdoptionRows] = useState<TenantModuleAdoptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [chartMetric, setChartMetric] = useState<"count" | "percentage">("percentage");

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quotas, adoption] = await Promise.all([
        tenantQuotaUsageService.getList(),
        hostModuleAdoptionService.getList(),
      ]);
      setQuotaRows(quotas);
      setAdoptionRows(adoption);
    } catch (fetchError: unknown) {
      setError(
        parseApiError(
          fetchError,
          l("HostDashboardLoadError", "Host paneli yüklenemedi."),
          l,
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [l]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Kotası dolan ve sınıra yaklaşan kiracılar
  const atLimitTenants = useMemo(
    () =>
      quotaRows.filter((tenant) =>
        tenant.quotas.some((quota) => quotaSeverity(quota) === "at-limit"),
      ),
    [quotaRows],
  );

  const nearLimitTenants = useMemo(
    () =>
      quotaRows.filter(
        (tenant) =>
          !tenant.quotas.some((quota) => quotaSeverity(quota) === "at-limit") &&
          tenant.quotas.some((quota) => quotaSeverity(quota) === "near-limit"),
      ),
    [quotaRows],
  );

  // Modül kullanım özeti
  const moduleSummary = useMemo(() => {
    const counts = new Map<string, { displayName: string; enabled: number }>();
    for (const tenant of adoptionRows) {
      for (const module of tenant.modules) {
        const current = counts.get(module.featureName) ?? {
          displayName: module.displayName,
          enabled: 0,
        };
        counts.set(module.featureName, {
          displayName: module.displayName,
          enabled: current.enabled + (module.isEnabled ? 1 : 0),
        });
      }
    }
    return [...counts.entries()].map(([featureName, value]) => ({
      featureName,
      ...value,
      percentage:
        adoptionRows.length > 0
          ? Math.round((value.enabled / adoptionRows.length) * 100)
          : 0,
    }));
  }, [adoptionRows]);

  // Ortalama modül benimseme oranı
  const averageModuleAdoption = useMemo(() => {
    if (moduleSummary.length === 0) return 0;
    const totalPercentage = moduleSummary.reduce(
      (sum, m) => sum + m.percentage,
      0,
    );
    return Math.round(totalPercentage / moduleSummary.length);
  }, [moduleSummary]);

  // Platform genel kota analizi
  const quotaOverview = useMemo(() => {
    const stats = {
      users: { current: 0, limit: 0, count: 0 },
      units: { current: 0, limit: 0, count: 0 },
      products: { current: 0, limit: 0, count: 0 },
    };

    for (const tenant of quotaRows) {
      for (const quota of tenant.quotas) {
        if (quota.featureName.includes("MaxUsers")) {
          stats.users.current += quota.currentCount;
          if (!quota.isUnlimited) stats.users.limit += quota.limit;
          stats.users.count++;
        } else if (quota.featureName.includes("MaxOrganizationUnits")) {
          stats.units.current += quota.currentCount;
          if (!quota.isUnlimited) stats.units.limit += quota.limit;
          stats.units.count++;
        } else if (quota.featureName.includes("MaxProducts")) {
          stats.products.current += quota.currentCount;
          if (!quota.isUnlimited) stats.products.limit += quota.limit;
          stats.products.count++;
        }
      }
    }

    return stats;
  }, [quotaRows]);

  if (loading) {
    return (
      <div
        role="status"
        aria-label={l("LoadingData", "Veriler yükleniyor...")}
        className="space-y-6 animate-pulse"
      >
        <div className="h-44 rounded-2xl bg-slate-800/20" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={error.title}
        message={error.message}
        onRetry={() => void fetchAll()}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* 1. HERO BANNER WITH ANIMATED GREETING */}
      <div
        className="hero-banner relative overflow-hidden rounded-2xl p-7 sm:p-8 text-white shadow-lg"
        style={{
          background:
            "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)",
        }}
      >
        {/* Glow overlay */}
        <div
          className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-sky-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              {l("SaaSPlatformActive", "SaaS Platform: Aktif & Operasyonel")}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
              {l("ActiveTenantsBadge", `${quotaRows.length} Aktif Kiracı`)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            <AnimatedGreeting />,{" "}
            <span className="text-amber-400">GustoERP</span>{" "}
            <span className="text-white/95">
              {l("HostDashboardWelcomeSuffix", "SaaS Yönetim Paneline Hoş Geldiniz")}
            </span>
          </h1>

          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-slate-300 leading-relaxed">
            {l(
              "HostHeroDescription",
              "Tüm kiracılarınızın canlı sağlık durumu, kota kapasite baskısı, modül benimseme oranları ve operasyonel metriklerini tek merkezden yönetin.",
            )}
          </p>

          {/* Quick Actions Shortcuts inside Hero */}
          <div className="mt-5 flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
            <Link
              to="/admin/tenants"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 transition-colors"
            >
              <Building2 size={14} />
              <span>{l("TenantManagement", "Kiracıları Yönet")}</span>
            </Link>
            <Link
              to="/host/reports/quota-usage"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Gauge size={14} />
              <span>{l("QuotaUsageReport", "Kota Raporu")}</span>
            </Link>
            <Link
              to="/host/reports/module-adoption"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Blocks size={14} />
              <span>{l("ModuleAdoptionReport", "Modül Kullanımı")}</span>
            </Link>
            <Link
              to="/host/features"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Settings size={14} />
              <span>{l("HostFeatures", "Host Özellikleri")}</span>
            </Link>
            <Link
              to="/host/branch-boxes"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500/20 border border-teal-500/30 px-3.5 py-2 text-xs font-bold text-teal-200 hover:bg-teal-500/30 transition-colors"
            >
              <HardDrive size={14} />
              <span>{l("HostBranchBoxesTitle", "Şube Kutuları & Geçiş")}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. EXECUTIVE METRIC CARDS (4 COLUMNS) */}
      <StatsGrid columns={4}>
        <StatCard
          title={l("TotalTenants", "Toplam Kiracı")}
          value={quotaRows.length}
          icon={Building2}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("TotalTenantsSubtext", "Kayıtlı ve aktif kiracı")}
        />
        <StatCard
          title={l("TenantsAtQuotaLimit", "Kotası Dolanlar")}
          value={atLimitTenants.length}
          icon={AlertTriangle}
          iconColor="text-rose-600 dark:text-rose-400"
          iconBgClass="bg-rose-50 dark:bg-rose-950/40"
          subtext={
            atLimitTenants.length > 0
              ? l("NeedsImmediateAttention", "Acil yükseltme bekleyen kiracı")
              : l("AllQuotasHealthy", "Tüm kotalar sağlıklı")
          }
        />
        <StatCard
          title={l("TenantsNearQuotaLimit", "Sınıra Yaklaşanlar")}
          value={nearLimitTenants.length}
          icon={Gauge}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBgClass="bg-amber-50 dark:bg-amber-950/40"
          subtext={l("NearLimitSubtext", "%80+ eşik baskısı altındaki kiracılar")}
        />
        <StatCard
          title={l("AvgModuleAdoption", "Ortalama Modül Benimseme")}
          value={`%${averageModuleAdoption}`}
          icon={TrendingUp}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBgClass="bg-emerald-50 dark:bg-emerald-950/40"
          subtext={l("AvgModuleAdoptionSubtext", "Platform genelinde aktiflik oranı")}
        />
      </StatsGrid>

      {/* 3. CHARTS AND ANALYTICS SECTION */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
        {/* Left Chart: Modül Benimseme Dağılımı (2 Columns) */}
        <article className="card p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BarChart3 size={18} className="text-indigo-600" />
                  <span>{l("ModuleAdoptionAnalytics", "Modül Benimseme Analitiği")}</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {l(
                    "ModuleAdoptionAnalyticsDescription",
                    "Hangi SaaS modüllerinin ne oranda tercih edildiğini gösteren dağılım.",
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 p-1">
                <button
                  type="button"
                  onClick={() => setChartMetric("percentage")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${chartMetric === "percentage"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {l("Percentage", "Yüzde (%)")}
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("count")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${chartMetric === "count"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {l("TenantCount", "Kiracı Sayısı")}
                </button>
              </div>
            </div>

            {/* Custom SVG Bar Chart */}
            <div className="mt-6 space-y-4">
              {moduleSummary.map((module, index) => {
                const colors = [
                  "bg-blue-600",
                  "bg-emerald-600",
                  "bg-amber-600",
                  "bg-violet-600",
                  "bg-indigo-600",
                ];
                const barColor = colors[index % colors.length];

                return (
                  <div key={module.featureName} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        {module.displayName}
                      </span>
                      <span className="font-mono font-semibold text-slate-600">
                        {chartMetric === "percentage"
                          ? `%${module.percentage} (${module.enabled}/${adoptionRows.length})`
                          : `${module.enabled} Kiracı (%${module.percentage})`}
                      </span>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all duration-500`}
                        style={{
                          width: `${Math.max(module.percentage, 3)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {l("TotalTrackedModules", `Toplam ${moduleSummary.length} modül izleniyor.`)}
            </span>
            <Link
              to="/host/reports/module-adoption"
              className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-700"
            >
              <span>{l("ViewDetailedReport", "Matris Raporunu Aç")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </article>

        {/* Right Card: Platform Kapasite ve Risk Analizi */}
        <article className="card p-6 flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-100 pb-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldCheck size={18} className="text-emerald-600" />
                <span>{l("PlatformCapacityHealth", "Kapasite & Sağlık")}</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {l("PlatformCapacityDescription", "Kiracı kota durumlarının genel dağılımı.")}
              </p>
            </div>

            <div className="mt-5 space-y-4">
              {/* Kullanıcı Kapasitesi */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Users size={15} className="text-indigo-600" />
                    <span>{l("ActiveUsers", "Toplam Aktif Kullanıcı")}</span>
                  </span>
                  <strong className="text-sm font-bold text-slate-900">
                    {quotaOverview.users.current}
                  </strong>
                </div>
              </div>

              {/* Şube Kapasitesi */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Warehouse size={15} className="text-indigo-600" />
                    <span>{l("ActiveBranches", "Toplam Şube & Birim")}</span>
                  </span>
                  <strong className="text-sm font-bold text-slate-900">
                    {quotaOverview.units.current}
                  </strong>
                </div>
              </div>

              {/* Ürün Kapasitesi */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Package size={15} className="text-indigo-600" />
                    <span>{l("ActiveCatalogProducts", "Katalogdaki Ürünler")}</span>
                  </span>
                  <strong className="text-sm font-bold text-slate-900">
                    {quotaOverview.products.current}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {atLimitTenants.length > 0 ? (
                <span className="font-semibold text-rose-600">
                  {atLimitTenants.length} kiracı kapasite sınırında
                </span>
              ) : (
                <span className="font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} />
                  Kapasite baskısı yok
                </span>
              )}
            </span>
            <Link
              to="/host/reports/quota-usage"
              className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-700"
            >
              <span>{l("ViewQuotaReport", "Kota Detayları")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </article>
      </div>

      {/* 4. DIKKAT GEREKEN KIRACILAR LISTESI */}
      <article className="card p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle size={18} className="text-amber-600" />
              <span>{l("TenantsNeedingAttention", "Dikkat Gereken Kiracılar")}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {l(
                "TenantsNeedingAttentionDescription",
                "Kota sınırına ulaşmış veya %80+ eşiğini geçmiş kiracılar paket yükseltme adayıdır.",
              )}
            </p>
          </div>
          <Link
            to="/host/reports/quota-usage"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            <span>{l("ViewAllQuotas", "Tüm Kotaları İncele")}</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {atLimitTenants.length === 0 && nearLimitTenants.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center p-6 text-center">
            <div className="rounded-full bg-emerald-50 p-3 text-emerald-600 mb-2">
              <CheckCircle2 size={24} />
            </div>
            <p className="text-sm font-bold text-slate-900">
              {l("AllTenantsHealthy", "Tüm Kiracılar Sağlıklı")}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {l("NoTenantNeedsAttention", "Hiçbir kiracı kota sınırına yaklaşmadı.")}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...atLimitTenants, ...nearLimitTenants].slice(0, 9).map((tenant) => {
              const isAtLimit = atLimitTenants.includes(tenant);
              return (
                <div
                  key={tenant.tenantId}
                  className={`rounded-xl border p-4 transition-all ${isAtLimit
                      ? "border-rose-200 bg-rose-50/40 hover:border-rose-300"
                      : "border-amber-200 bg-amber-50/40 hover:border-amber-300"
                    }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to="/admin/tenants/$tenantId"
                        params={{ tenantId: tenant.tenantId } as any}
                        className="truncate text-sm font-bold text-slate-900 hover:text-indigo-600 hover:underline block"
                      >
                        {tenant.tenantName}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono">
                        {tenant.tenantId.substring(0, 8)}…
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isAtLimit
                          ? "border border-rose-200 bg-rose-50 text-rose-700"
                          : "border border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                    >
                      {isAtLimit
                        ? l("QuotaLimitReached", "Limite Ulaşıldı")
                        : l("QuotaNearLimit", "Sınıra Yakın")}
                    </span>
                  </div>

                  {/* Kotaların özeti */}
                  <div className="mt-3 space-y-1.5 border-t border-slate-200/60 pt-2.5 text-xs">
                    {tenant.quotas
                      .filter((q) => !q.isUnlimited)
                      .slice(0, 2)
                      .map((quota) => (
                        <div
                          key={quota.featureName}
                          className="flex items-center justify-between text-slate-600"
                        >
                          <span className="truncate">{quota.displayName}:</span>
                          <span className="font-bold text-slate-900">
                            {quota.currentCount}/{quota.limit}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    </div>
  );
};

export default HostDashboardView;


