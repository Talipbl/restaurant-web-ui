import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CornerDownRight,
  Gauge,
  Infinity as InfinityIcon,
  Package,
  Save,
  ShieldAlert,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import {
  TENANT_FEATURE_NAMES,
  UNLIMITED_QUOTA_VALUE,
  featureManagementService,
  type FeatureDto,
  type UpdateFeatureDto,
} from "../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../auth/hostAuthorization";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import Switch from "../../components/common/Switch";
import Toast from "../../components/common/Toast";
import { useLocalization, usePermission } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import TenantQuotaUsageSection from "./TenantQuotaUsageSection";

export interface TenantFeaturesTabProps {
  tenantId: string;
}

type FeatureValues = Record<string, string>;
type QuotaErrors = Record<string, string | undefined>;

interface ProductFeatureConfig {
  name: string;
  titleKey: string;
  title: string;
  descriptionKey: string;
  description: string;
  icon: LucideIcon;
  color: keyof typeof COLOR_STYLES;
  parentName?: string;
}

const PRODUCT_FEATURES: readonly ProductFeatureConfig[] = [
  {
    name: TENANT_FEATURE_NAMES.order,
    titleKey: "OrderModule",
    title: "Sipariş",
    descriptionKey: "OrderModuleDescription",
    description: "POS, sipariş ve operasyon yönetimi",
    icon: ShoppingCart,
    color: "blue",
  },
  {
    name: TENANT_FEATURE_NAMES.inventory,
    titleKey: "InventoryModule",
    title: "Envanter",
    descriptionKey: "InventoryModuleDescription",
    description: "Stok, sayım ve transfer yönetimi",
    icon: Package,
    color: "emerald",
  },
  {
    name: TENANT_FEATURE_NAMES.procurement,
    titleKey: "ProcurementModule",
    title: "Satın Alma",
    descriptionKey: "ProcurementModuleDescription",
    description: "Tedarikçi ve satın alma süreçleri",
    icon: Truck,
    color: "amber",
    parentName: TENANT_FEATURE_NAMES.inventory,
  },
  {
    name: TENANT_FEATURE_NAMES.recipe,
    titleKey: "RecipeModule",
    title: "Reçete",
    descriptionKey: "RecipeModuleDescription",
    description: "Reçete, maliyet ve üretim yönetimi",
    icon: BookOpen,
    color: "violet",
  },
] as const;

const QUOTA_FEATURES = [
  {
    name: TENANT_FEATURE_NAMES.maxUsers,
    titleKey: "MaximumUsers",
    title: "Maksimum kullanıcı",
    descriptionKey: "MaximumUsersDescription",
    description: "Tenant için oluşturulabilecek kullanıcı sayısı",
    icon: Users,
  },
  {
    name: TENANT_FEATURE_NAMES.maxOrganizationUnits,
    titleKey: "MaximumOrganizationUnits",
    title: "Maksimum organizasyon birimi",
    descriptionKey: "MaximumOrganizationUnitsDescription",
    description: "Tenant için oluşturulabilecek şube ve birim sayısı",
    icon: Warehouse,
  },
  {
    name: TENANT_FEATURE_NAMES.maxProducts,
    titleKey: "MaximumProducts",
    title: "Maksimum ürün",
    descriptionKey: "MaximumProductsDescription",
    description: "Tenant kataloğundaki ürün limiti",
    icon: Package,
  },
] as const;

const COLOR_STYLES = {
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
} as const;

const flattenFeatures = (groups: Array<{ features: FeatureDto[] }>): FeatureDto[] =>
  groups.flatMap((group) => group.features);

const toValues = (features: FeatureDto[]): FeatureValues =>
  Object.fromEntries(features.map((feature) => [feature.name, feature.value]));

export const TenantFeaturesTab: React.FC<TenantFeaturesTabProps> = ({ tenantId }) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canManage = isGranted(HOST_PERMISSIONS.features.manageHostFeatures);
  const canReadQuotaUsage = isGranted(HOST_PERMISSIONS.tenantQuotas.default);
  const [features, setFeatures] = useState<FeatureDto[]>([]);
  const [initialValues, setInitialValues] = useState<FeatureValues>({});
  const [values, setValues] = useState<FeatureValues>({});
  const [loading, setLoading] = useState(canManage);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [quotaErrors, setQuotaErrors] = useState<QuotaErrors>({});
  const [showSummary, setShowSummary] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const fetchFeatures = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const response = await featureManagementService.getTenantFeatures(tenantId);
      const nextFeatures = flattenFeatures(response.groups || []);
      const nextValues = toValues(nextFeatures);
      setFeatures(nextFeatures);
      setInitialValues(nextValues);
      setValues(nextValues);
    } catch (fetchError: unknown) {
      setError(
        parseApiError(
          fetchError,
          l("TenantFeaturesLoadError", "Modül ve kota değerleri yüklenemedi."),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [canManage, l, tenantId]);

  useEffect(() => {
    void fetchFeatures();
  }, [fetchFeatures]);

  const featureMap = useMemo(
    () => new Map(features.map((feature) => [feature.name, feature])),
    [features],
  );

  const changes = useMemo<UpdateFeatureDto[]>(
    () =>
      Object.entries(values)
        .filter(([name, value]) => initialValues[name] !== value)
        .map(([name, value]) => ({ name, value })),
    [initialValues, values],
  );

  const rootModules = useMemo(
    () => PRODUCT_FEATURES.filter((p) => !p.parentName),
    [],
  );

  const getChildModules = useCallback(
    (parentName: string) =>
      PRODUCT_FEATURES.filter((p) => p.parentName === parentName),
    [],
  );

  const validateQuotas = (): boolean => {
    const nextErrors: QuotaErrors = {};
    QUOTA_FEATURES.forEach((quota) => {
      const rawValue = values[quota.name] ?? "";
      if (!/^-?\d+$/.test(rawValue) || Number(rawValue) < -1) {
        nextErrors[quota.name] = l(
          "QuotaValidation",
          "Sıfır veya daha büyük bir tam sayı girin ya da Sınırsız seçin.",
        );
      }
    });
    setQuotaErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const openChangeSummary = () => {
    if (validateQuotas() && changes.length > 0) setShowSummary(true);
  };

  const saveChanges = async () => {
    setSaving(true);
    try {
      await featureManagementService.updateTenantFeatures(tenantId, changes);
      setInitialValues({ ...values });
      setShowSummary(false);
      setToast({
        type: "success",
        message: l("TenantFeaturesSaved", "Modül ve kota ayarları kaydedildi."),
      });
    } catch (saveError: unknown) {
      setToast({
        type: "error",
        message: parseApiError(
          saveError,
          l("TenantFeaturesSaveError", "Modül ve kota ayarları kaydedilemedi."),
        ).message,
      });
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (name: string, value: string) => {
    if (name.startsWith("Restaurant.Quotas.")) {
      return value === UNLIMITED_QUOTA_VALUE
        ? l("Unlimited", "Sınırsız")
        : value;
    }
    return value === "true" ? l("Enabled", "Açık") : l("Disabled", "Kapalı");
  };

  const changeLabel = (name: string) => {
    const product = PRODUCT_FEATURES.find((item) => item.name === name);
    if (product) return l(product.titleKey, product.title);
    const quota = QUOTA_FEATURES.find((item) => item.name === name);
    return quota ? l(quota.titleKey, quota.title) : featureMap.get(name)?.displayName || name;
  };

  if (!canManage && canReadQuotaUsage) {
    return <TenantQuotaUsageSection tenantId={tenantId} />;
  }

  if (!canManage) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={l("FeatureManagementPermissionRequired", "Feature yönetimi izni gerekli")}
        description={l(
          "FeatureManagementPermissionDescription",
          "Bu tenantın modül ve kota ayarlarını görüntüleme yetkiniz bulunmuyor.",
        )}
      />
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label={l("LoadingData", "Veriler yükleniyor...")}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        {Array.from({ length: 6 }).map((_, index) => (
          <LoadingSkeleton key={index} height={132} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={error.title}
        message={error.message}
        onRetry={() => void fetchFeatures()}
      />
    );
  }

  return (
    <div className="space-y-7">
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {canReadQuotaUsage && <TenantQuotaUsageSection tenantId={tenantId} />}

      {/* Ürün Modülleri (Parent-Child Hiyerarşik Tasarım) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {l("ProductModules", "Ürün Modülleri")}
          </h2>
          <p className="text-xs text-slate-500">
            {l("ProductModulesDescription", "Tenantın kullanabileceği ana ve bağlı alt uygulama modüllerini belirleyin.")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          {/* Sol Kolon: Bağımsız Modüller (Sipariş, Reçete vb.) */}
          <div className="space-y-4">
            {rootModules
              .filter((p) => getChildModules(p.name).length === 0)
              .map((rootProduct) => {
                const Icon = rootProduct.icon;
                const isRootEnabled = values[rootProduct.name] === "true";

                return (
                  <article
                    key={rootProduct.name}
                    className="card p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`rounded-xl border p-2.5 ${COLOR_STYLES[rootProduct.color]}`}>
                          <Icon size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {l(rootProduct.titleKey, rootProduct.title)}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {l(rootProduct.descriptionKey, rootProduct.description)}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={isRootEnabled}
                        aria-label={l(rootProduct.titleKey, rootProduct.title)}
                        onChange={(checked) =>
                          setValues((current) => ({
                            ...current,
                            [rootProduct.name]: checked ? "true" : "false",
                          }))
                        }
                      />
                    </div>
                  </article>
                );
              })}
          </div>

          {/* Sağ Kolon: Alt Modüllü / Bağlı Modüller (Envanter -> Satın Alma) */}
          <div className="space-y-4">
            {rootModules
              .filter((p) => getChildModules(p.name).length > 0)
              .map((rootProduct) => {
                const Icon = rootProduct.icon;
                const isRootEnabled = values[rootProduct.name] === "true";
                const children = getChildModules(rootProduct.name);

                return (
                  <article
                    key={rootProduct.name}
                    className="card p-5"
                  >
                    {/* Ana Modül Başlık & Switch */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`rounded-xl border p-2.5 ${COLOR_STYLES[rootProduct.color]}`}>
                          <Icon size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {l(rootProduct.titleKey, rootProduct.title)}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {l(rootProduct.descriptionKey, rootProduct.description)}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={isRootEnabled}
                        aria-label={l(rootProduct.titleKey, rootProduct.title)}
                        onChange={(checked) =>
                          setValues((current) => ({
                            ...current,
                            [rootProduct.name]: checked ? "true" : "false",
                          }))
                        }
                      />
                    </div>

                    {/* Bağlı Alt Modüller (Parent-Child İlişkisi) */}
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <CornerDownRight size={13} className="text-slate-400" />
                        <span>{l("SubModules", "Bağlı Alt Modüller")}</span>
                      </div>
                      <div className="space-y-2.5">
                        {children.map((child) => {
                          const ChildIcon = child.icon;
                          const isChildEnabled = values[child.name] === "true";
                          const isParentDisabled = !isRootEnabled;

                          return (
                            <div
                              key={child.name}
                              className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                                isParentDisabled
                                  ? "bg-slate-50/70 border-slate-200 opacity-60"
                                  : "bg-slate-50 border-slate-200/80 hover:border-slate-300"
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className={`rounded-lg border p-2 ${COLOR_STYLES[child.color]}`}>
                                  <ChildIcon size={16} />
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-xs font-bold text-slate-900">
                                      {l(child.titleKey, child.title)}
                                    </h4>
                                    {isParentDisabled && (
                                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                        {l("ParentRequired", "Envanter gerekli")}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {l(child.descriptionKey, child.description)}
                                  </p>
                                  {isParentDisabled && (
                                    <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                                      {l("ProcurementRequiresInventory", "Satın Alma için önce Envanter modülünü açın.")}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <Switch
                                checked={isChildEnabled}
                                disabled={isParentDisabled}
                                aria-label={l(child.titleKey, child.title)}
                                size="sm"
                                onChange={(checked) =>
                                  setValues((current) => ({
                                    ...current,
                                    [child.name]: checked ? "true" : "false",
                                  }))
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      </section>

      {/* Atanmış Kotalar */}
      <section className="space-y-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Gauge size={18} className="text-indigo-600" />
            {l("AssignedQuotas", "Atanmış Kotalar")}
          </h2>
          <p className="text-xs text-slate-500">
            {l("AssignedQuotasDescription", "Bu sürüm yalnızca tenant için atanmış limitleri gösterir.")}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {QUOTA_FEATURES.map((quota) => {
            const Icon = quota.icon;
            const unlimited = values[quota.name] === UNLIMITED_QUOTA_VALUE;
            return (
              <article key={quota.name} className="card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-2.5 text-indigo-700">
                      <Icon size={19} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {l(quota.titleKey, quota.title)}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {l(quota.descriptionKey, quota.description)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={l(quota.titleKey, quota.title)}
                      className={`form-input w-full ${
                        unlimited ? "bg-slate-50 text-slate-400 font-medium cursor-not-allowed" : ""
                      }`}
                      disabled={unlimited}
                      value={unlimited ? "" : values[quota.name] ?? ""}
                      placeholder={unlimited ? l("Unlimited", "Sınırsız") : "0"}
                      onChange={(event) => {
                        setValues((current) => ({ ...current, [quota.name]: event.target.value }));
                        setQuotaErrors((current) => ({ ...current, [quota.name]: undefined }));
                      }}
                    />
                    {quotaErrors[quota.name] && (
                      <p className="text-xs font-medium text-rose-600">{quotaErrors[quota.name]}</p>
                    )}
                  </div>
                </div>

                {/* Sınırsız Switch ve Durum Rozeti */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {l("Unlimited", "Sınırsız")}
                    </span>
                    {unlimited ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        <InfinityIcon size={12} />
                        <span>{l("NoLimit", "Limitsiz")}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400">
                        {values[quota.name] || "0"} {l("QuotaUnit", "limit")}
                      </span>
                    )}
                  </div>

                  <Switch
                    checked={unlimited}
                    size="sm"
                    aria-label={`${l(quota.titleKey, quota.title)} - ${l("Unlimited", "Sınırsız")}`}
                    onChange={(checked) =>
                      setValues((current) => ({
                        ...current,
                        [quota.name]: checked ? UNLIMITED_QUOTA_VALUE : "0",
                      }))
                    }
                  />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-5">
        <button
          type="button"
          className="btn btn-outline"
          disabled={changes.length === 0 || saving}
          onClick={() => {
            setValues({ ...initialValues });
            setQuotaErrors({});
          }}
        >
          {l("DiscardChanges", "Değişiklikleri geri al")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={changes.length === 0 || saving}
          onClick={openChangeSummary}
        >
          <Save size={16} />
          <span>{l("ReviewAndSave", "İncele ve Kaydet")}</span>
        </button>
      </div>

      <ConfirmDialog
        isOpen={showSummary}
        title={l("FeatureChangeSummary", "Değişiklik Özeti")}
        variant="warning"
        loading={saving}
        confirmText={l("ConfirmAndSave", "Onayla ve Kaydet")}
        cancelText={l("Cancel", "Vazgeç")}
        onClose={() => !saving && setShowSummary(false)}
        onConfirm={saveChanges}
        message={
          <div className="space-y-2">
            <p>{l("FeatureChangeSummaryDescription", "Aşağıdaki tenant ayarları güncellenecek:")}</p>
            <ul className="space-y-2">
              {changes.map((change) => (
                <li key={change.name} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-xs font-bold text-slate-800">{changeLabel(change.name)}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {displayValue(change.name, initialValues[change.name])} →{" "}
                    <strong>{displayValue(change.name, change.value)}</strong>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        }
      />
    </div>
  );
};

export default TenantFeaturesTab;
