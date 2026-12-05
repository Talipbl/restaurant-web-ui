import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Gauge, Package, Users, Warehouse } from "lucide-react";
import {
  TENANT_FEATURE_NAMES,
  tenantQuotaUsageService,
  type TenantQuotaUsageDto,
} from "../../api/services/tenant";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import {
  isQuotaNearLimit,
  quotaUsagePercentage,
} from "../../utils/quotaUsage";

export interface TenantQuotaUsageSectionProps {
  tenantId: string;
}

const QUOTA_ICONS = {
  [TENANT_FEATURE_NAMES.maxOrganizationUnits]: Warehouse,
  [TENANT_FEATURE_NAMES.maxUsers]: Users,
  [TENANT_FEATURE_NAMES.maxProducts]: Package,
} as const;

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
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Gauge size={18} className="text-indigo-600" />
          <span>{l("CurrentQuotaUsage", "Mevcut Kota Kullanımı")}</span>
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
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
        <EmptyState
          icon={Gauge}
          title={l("NoQuotaUsage", "Kota kullanım bilgisi bulunamadı.")}
          description={l(
            "NoQuotaUsageDescription",
            "Bu tenant için henüz kota kullanım verisi hesaplanmamış.",
          )}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {quotas.map((quota) => {
            const Icon = QUOTA_ICONS[quota.featureName as keyof typeof QUOTA_ICONS] ?? Gauge;
            const percentage = quotaUsagePercentage(quota);
            const isNearLimit = isQuotaNearLimit(quota);
            return (
              <article
                key={quota.featureName}
                className="card p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-xl border border-indigo-100 bg-indigo-50 p-2.5 text-indigo-600">
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-900">
                          {quota.displayName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {l("QuotaCurrentUsage", "Mevcut kullanım")}
                        </p>
                      </div>
                    </div>
                    {quota.isAtLimit && (
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {l("QuotaLimitReached", "Limite ulaşıldı")}
                      </span>
                    )}
                    {!quota.isAtLimit && isNearLimit && (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        %{percentage}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline justify-between gap-3">
                    <strong className="text-2xl font-bold text-slate-900">
                      {quota.currentCount}
                    </strong>
                    <span className="text-xs font-semibold text-slate-500">
                      {quota.isUnlimited
                        ? l("Unlimited", "Sınırsız")
                        : `${quota.currentCount} / ${quota.limit}`}
                    </span>
                  </div>
                </div>

                {!quota.isUnlimited && (
                  <div
                    role="progressbar"
                    aria-label={quota.displayName}
                    aria-valuemin={0}
                    aria-valuemax={quota.limit}
                    aria-valuenow={Math.min(quota.currentCount, quota.limit)}
                    className="mt-3.5 h-2 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        quota.isAtLimit
                          ? "bg-rose-500"
                          : isNearLimit
                            ? "bg-amber-500"
                            : "bg-indigo-600"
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
    </div>
  );
};

export default TenantQuotaUsageSection;

