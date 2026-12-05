import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CornerDownRight,
  Gauge,
  Infinity as InfinityIcon,
  Info,
  Package,
  RotateCcw,
  Save,
  Settings,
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
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import PageHeader from "../../components/common/PageHeader";
import Switch from "../../components/common/Switch";
import Toast from "../../components/common/Toast";
import { useLocalization } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";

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
    title: "Maksimum Kullanıcı",
    descriptionKey: "MaximumUsersDescription",
    description: "Sistem genelinde varsayılan kullanıcı limiti",
    icon: Users,
  },
  {
    name: TENANT_FEATURE_NAMES.maxOrganizationUnits,
    titleKey: "MaximumOrganizationUnits",
    title: "Maksimum Organizasyon Birimi",
    descriptionKey: "MaximumOrganizationUnitsDescription",
    description: "Sistem genelinde varsayılan şube ve birim limiti",
    icon: Warehouse,
  },
  {
    name: TENANT_FEATURE_NAMES.maxProducts,
    titleKey: "MaximumProducts",
    title: "Maksimum Ürün",
    descriptionKey: "MaximumProductsDescription",
    description: "Sistem genelinde varsayılan ürün limiti",
    icon: Package,
  },
] as const;

const COLOR_STYLES = {
  blue: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/40 dark:bg-blue-950/40 dark:text-blue-300",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300",
  amber: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300",
  violet: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/40 dark:bg-violet-950/40 dark:text-violet-300",
} as const;

const flattenFeatures = (groups: Array<{ features: FeatureDto[] }>): FeatureDto[] =>
  groups.flatMap((group) => group.features);

const toValues = (features: FeatureDto[]): FeatureValues =>
  Object.fromEntries(features.map((feature) => [feature.name, feature.value]));

/**
 * Host hesabı varsayılan özellik ve kota şablonları.
 */
export const HostFeaturesView: React.FC = () => {
  const { l } = useLocalization();
  const [features, setFeatures] = useState<FeatureDto[]>([]);
  const [initialValues, setInitialValues] = useState<FeatureValues>({});
  const [values, setValues] = useState<FeatureValues>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [quotaErrors, setQuotaErrors] = useState<QuotaErrors>({});
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const fetchFeatures = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await featureManagementService.getHostFeatures();
      const nextFeatures = flattenFeatures(response.groups || []);
      const nextValues = toValues(nextFeatures);
      setFeatures(nextFeatures);
      setInitialValues(nextValues);
      setValues(nextValues);
    } catch (fetchError: unknown) {
      setError(
        parseApiError(
          fetchError,
          l("HostFeaturesLoadError", "Host özellikleri yüklenemedi."),
          l,
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [l]);

  useEffect(() => {
    void fetchFeatures();
  }, [fetchFeatures]);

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

  const otherFeatures = useMemo(() => {
    const knownNames = new Set([
      ...PRODUCT_FEATURES.map((p) => p.name),
      ...QUOTA_FEATURES.map((q) => q.name),
    ]);
    return features.filter((f) => !knownNames.has(f.name));
  }, [features]);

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

  const handleSave = async () => {
    if (!validateQuotas()) return;
    setSaving(true);
    setError(null);
    try {
      const payload: UpdateFeatureDto[] = Object.entries(values).map(
        ([name, value]) => ({ name, value }),
      );
      await featureManagementService.updateHostFeatures(payload);
      setInitialValues({ ...values });
      setToast({
        type: "success",
        message: l("HostFeaturesSaved", "Host özellikleri başarıyla kaydedildi."),
      });
    } catch (saveError: unknown) {
      const parsed = parseApiError(
        saveError,
        l("HostFeaturesSaveError", "Host özellikleri kaydedilemedi."),
        l,
      );
      setToast({ type: "error", message: parsed.message });
    } finally {
      setSaving(false);
    }
  };

  const resetChanges = () => {
    setValues({ ...initialValues });
    setQuotaErrors({});
  };

  return (
    <div className="space-y-7">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Page Header */}
      <PageHeader
        title={l("HostFeatures", "Host Özellikleri")}
        description={l(
          "HostFeaturesDescription",
          "Yeni kiracılar ve sistem geneli için varsayılan modül ve kota şablonlarını yönetin.",
        )}
        icon={Settings}
        iconColor="text-indigo-600 dark:text-indigo-400"
        badgeBgClass="bg-indigo-50 dark:bg-indigo-950/40"
        badgeBorderClass="border-indigo-100 dark:border-indigo-900/40"
        actions={
          changes.length > 0 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-outline text-xs"
                onClick={resetChanges}
                disabled={saving}
              >
                <RotateCcw size={14} />
                <span>{l("Discard", "Değişiklikleri Geri Al")}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary text-xs"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                <Save size={14} />
                <span>
                  {saving
                    ? l("Saving", "Kaydediliyor...")
                    : `${l("Save", "Kaydet")} (${changes.length})`}
                </span>
              </button>
            </div>
          ) : undefined
        }
      />

      {/* Bilgilendirme Kutusu */}
      <div className="card flex items-start gap-3 border-indigo-200 bg-indigo-50/50 p-4 text-xs text-indigo-950">
        <Info size={16} className="mt-0.5 shrink-0 text-indigo-600" />
        <p className="leading-relaxed">
          {l(
            "HostFeatureBypassNotice",
            "Host tüm özellik kontrollerini atlar. Buradaki ayarlar yeni kiracılara atanacak başlangıç şablonunu ve varsayılan sistem limitlerini belirler. Mevcut bir kiracının limitlerini değiştirmek için Kiracı Detay sayfasını kullanın.",
          )}
        </p>
      </div>

      {loading ? (
        <div
          role="status"
          aria-label={l("LoadingData", "Veriler yükleniyor...")}
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <LoadingSkeleton key={index} height={132} />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void fetchFeatures()}
        />
      ) : features.length === 0 ? (
        <EmptyState
          icon={Settings}
          title={l("NoHostFeatures", "Host için tanımlı özellik bulunamadı.")}
          description={l(
            "NoHostFeaturesDescription",
            "Sistemde yapılandırılabilecek host özelliği bulunmuyor.",
          )}
        />
      ) : (
        <>
          {/* 1. Ürün Modülleri Bölümü */}
          <section className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {l("ProductModules", "Ürün Modülleri")}
              </h2>
              <p className="text-xs text-slate-500">
                {l(
                  "HostProductModulesDescription",
                  "Yeni oluşturulan kiracılarda varsayılan olarak açık gelecek uygulama modülleri.",
                )}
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
                      <article key={rootProduct.name} className="card p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex min-w-0 items-start gap-3">
                            <div
                              className={`rounded-xl border p-2.5 ${COLOR_STYLES[rootProduct.color]}`}
                            >
                              <Icon size={20} />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                {l(rootProduct.titleKey, rootProduct.title)}
                              </h3>
                              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                {l(
                                  rootProduct.descriptionKey,
                                  rootProduct.description,
                                )}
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
                      <article key={rootProduct.name} className="card p-5">
                        {/* Ana Modül Başlık & Switch */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex min-w-0 items-start gap-3">
                            <div
                              className={`rounded-xl border p-2.5 ${COLOR_STYLES[rootProduct.color]}`}
                            >
                              <Icon size={20} />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                {l(rootProduct.titleKey, rootProduct.title)}
                              </h3>
                              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                {l(
                                  rootProduct.descriptionKey,
                                  rootProduct.description,
                                )}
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

                        {/* Bağlı Alt Modüller */}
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
                                    <div
                                      className={`rounded-lg border p-2 ${COLOR_STYLES[child.color]}`}
                                    >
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
                                        {l(
                                          child.descriptionKey,
                                          child.description,
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                  <Switch
                                    checked={isChildEnabled && isRootEnabled}
                                    disabled={isParentDisabled}
                                    size="sm"
                                    aria-label={l(child.titleKey, child.title)}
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

          {/* 2. Sistem Varsayılan Kotaları Bölümü */}
          <section className="space-y-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Gauge size={18} className="text-indigo-600" />
                <span>{l("DefaultQuotas", "Varsayılan Kotalar")}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {l(
                  "DefaultQuotasDescription",
                  "Sistem genelinde veya yeni kiracılar için tanımlanan varsayılan kota limitleri.",
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {QUOTA_FEATURES.map((quota) => {
                const Icon = quota.icon;
                const value = values[quota.name] ?? "0";
                const isUnlimited = value === UNLIMITED_QUOTA_VALUE;
                const errorMessage = quotaErrors[quota.name];

                return (
                  <article
                    key={quota.name}
                    className="card p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-2.5 text-indigo-600">
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {l(quota.titleKey, quota.title)}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {l(quota.descriptionKey, quota.description)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor={`host-quota-input-${quota.name}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          {l("LimitValue", "Limit Değeri")}
                        </label>
                        <input
                          id={`host-quota-input-${quota.name}`}
                          type="number"
                          min={-1}
                          disabled={isUnlimited}
                          value={isUnlimited ? "" : value}
                          placeholder={
                            isUnlimited ? l("Unlimited", "Sınırsız") : "0"
                          }
                          aria-label={l(quota.titleKey, quota.title)}
                          className={`form-input mt-1.5 w-full text-sm font-semibold ${
                            errorMessage ? "border-rose-400 bg-rose-50/50" : ""
                          }`}
                          onChange={(event) => {
                            const nextValue = event.target.value;
                            setValues((current) => ({
                              ...current,
                              [quota.name]: nextValue,
                            }));
                            setQuotaErrors((current) => ({
                              ...current,
                              [quota.name]: undefined,
                            }));
                          }}
                        />
                        {errorMessage && (
                          <p className="mt-1 text-xs font-medium text-rose-600">
                            {errorMessage}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <InfinityIcon size={14} className="text-slate-400" />
                        <span className="text-xs font-semibold text-slate-700">
                          {l("Unlimited", "Sınırsız")}
                        </span>
                      </div>
                      <Switch
                        checked={isUnlimited}
                        size="sm"
                        aria-label={`${l(quota.titleKey, quota.title)} ${l("Unlimited", "Sınırsız")}`}
                        onChange={(checked) =>
                          setValues((current) => ({
                            ...current,
                            [quota.name]: checked ? UNLIMITED_QUOTA_VALUE : "10",
                          }))
                        }
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 3. Dinamik / Diğer Özellikler (Varsa) */}
          {otherFeatures.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                {l("OtherFeatures", "Diğer Özellikler")}
              </h2>
              <article className="card p-5">
                <ul className="divide-y divide-slate-100">
                  {otherFeatures.map((feature) => {
                    const isToggle =
                      feature.value === "true" || feature.value === "false";
                    return (
                      <li
                        key={feature.name}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-800">
                            {feature.displayName || feature.name}
                          </p>
                          {feature.description && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {feature.description}
                            </p>
                          )}
                        </div>
                        {isToggle ? (
                          <Switch
                            checked={values[feature.name] === "true"}
                            size="sm"
                            aria-label={feature.displayName || feature.name}
                            onChange={(checked) =>
                              setValues((current) => ({
                                ...current,
                                [feature.name]: checked ? "true" : "false",
                              }))
                            }
                          />
                        ) : (
                          <input
                            type="text"
                            className="form-input w-32 text-xs"
                            aria-label={feature.displayName || feature.name}
                            value={values[feature.name] ?? ""}
                            onChange={(event) =>
                              setValues((current) => ({
                                ...current,
                                [feature.name]: event.target.value,
                              }))
                            }
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </article>
            </section>
          )}

          {/* Kaydetme Buton Alanı */}
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSave()}
              disabled={saving || changes.length === 0}
            >
              <Save size={16} />
              <span>
                {saving
                  ? l("Saving", "Kaydediliyor...")
                  : `${l("Save", "Kaydet")}${
                      changes.length > 0 ? ` (${changes.length})` : ""
                    }`}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default HostFeaturesView;


