import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Gauge, Package, Users, Warehouse } from "lucide-react";
import {
  TENANT_FEATURE_NAMES,
  tenantQuotaUsageService,
  type QuotaUsageItemDto,
  type TenantQuotaUsageDto,
} from "../../api/services/tenant";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";

export interface TenantQuotaUsageSectionProps {
  tenantId: string;
}

const QUOTA_ICONS = {
  [TENANT_FEATURE_NAMES.maxOrganizationUnits]: Warehouse,
  [TENANT_FEATURE_NAMES.maxUsers]: Users,
  [TENANT_FEATURE_NAMES.maxProducts]: Package,
} as const;

const usagePercentage = (quota: QuotaUsageItemDto): number => {
  if (quota.isUnlimited || quota.limit <= 0) return 0;
  return Math.min(100, Math.round((quota.currentCount / quota.limit) * 100));
};

export const TenantQuotaUsageSection: React.FC<TenantQuotaUsageSectionProps> = ({
  tenantId,
}) => {
  const { l } = useLocalization();
  const [usage, setUsage] = useState<TenantQuotaUsageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await tenantQuotaUsageService.getList();
      setUsage(
        result.find(
          (tenantUsage) =>
            tenantUsage.tenantId.toLowerCase() === tenantId.toLowerCase(),
        ) ?? null,
      );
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
  }, [l, tenantId]);

  useEffect(() => {
    void fetchUsage();
  }, [fetchUsage]);

  const quotas = useMemo(() => usage?.quotas ?? [], [usage]);

  return (
    <section className="space-y-3" aria-labelledby="tenant-quota-usage-title">
      <div>
        <h2
          id="tenant-quota-usage-title"
          className="flex items-center gap-2 text-base font-bold text-slate-900"
        >
          <Gauge size={18} className="text-indigo-600" />
          {l("CurrentQuotaUsage", "Mevcut Kota Kullanımı")}
        </h2>
        <p className="text-xs text-slate-500">
          {l(
            "CurrentQuotaUsageDescription",
            "Tenantın güncel kullanımını atanmış limitlerle karşılaştırın.",
          )}
        </p>
      </div>

      {loading ? (
        <div
          role="status"
          aria-label={l("LoadingData", "Veriler yükleniyor...")}
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        >
          {Array.from({ length: 3 }).map((_, index) => (
            <LoadingSkeleton key={index} height={142} />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void fetchUsage()}
        />
      ) : quotas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          {l("NoQuotaUsage", "Bu tenant için kota kullanım bilgisi bulunamadı.")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {quotas.map((quota) => {
            const Icon = QUOTA_ICONS[quota.featureName as keyof typeof QUOTA_ICONS] ?? Gauge;
            const percentage = usagePercentage(quota);
            const isNearLimit = !quota.isUnlimited && percentage >= 80;
            return (
              <article
                key={quota.featureName}
                className={`rounded-2xl border p-5 shadow-2xs ${
                  quota.isAtLimit
                    ? "border-rose-200 bg-rose-50"
                    : isNearLimit
                      ? "border-amber-200 bg-amber-50"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="rounded-xl border border-indigo-100 bg-indigo-50 p-2.5 text-indigo-600">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">
                        {quota.displayName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {l("QuotaCurrentUsage", "Mevcut kullanım")}
                      </p>
                    </div>
                  </div>
                  {quota.isAtLimit && (
                    <span className="rounded-full border border-rose-200 bg-white px-2 py-1 text-[10px] font-bold text-rose-700">
                      {l("QuotaLimitReached", "Limite ulaşıldı")}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <strong className="text-2xl font-bold text-slate-900">
                    {quota.currentCount}
                  </strong>
                  <span className="text-xs font-semibold text-slate-500">
                    {quota.isUnlimited
                      ? l("Unlimited", "Sınırsız")
                      : `${quota.currentCount} / ${quota.limit}`}
                  </span>
                </div>

                {!quota.isUnlimited && (
                  <div
                    role="progressbar"
                    aria-label={quota.displayName}
                    aria-valuemin={0}
                    aria-valuemax={quota.limit}
                    aria-valuenow={Math.min(quota.currentCount, quota.limit)}
                    className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className={`h-full rounded-full ${
                        quota.isAtLimit
                          ? "bg-rose-500"
                          : isNearLimit
                            ? "bg-amber-500"
                            : "bg-indigo-500"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default TenantQuotaUsageSection;
