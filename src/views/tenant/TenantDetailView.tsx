import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Clipboard,
  ExternalLink,
  Gauge,
  Globe2,
  Info,
  Pencil,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import {
  TenantDomainStatus,
  getTenantDisplayName,
  tenantDomainService,
  tenantManagementService,
  type TenantDomainDto,
  type TenantDto,
} from "../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../auth/hostAuthorization";
import Drawer from "../../components/common/Drawer";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import FormField from "../../components/common/FormField";
import LoadingSkeleton from "../../components/common/LoadingSkeleton";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
import { useLocalization, usePermission } from "../../context/AbpContext";
import { parseApiError, type ParsedApiError } from "../../utils/apiErrorHandler";
import { buildDefaultTenantUrl } from "./tenantManagementUtils";
import TenantFeaturesTab from "./TenantFeaturesTab";
import TenantDomainsTab from "./TenantDomainsTab";
import TenantProfileTab from "./TenantProfileTab";

type TenantDetailTab = "general" | "profile" | "features" | "domains";

export interface TenantDetailViewProps {
  tenantId: string;
}

interface DetailFieldProps {
  label: string;
  value: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  mono?: boolean;
}

const DetailField: React.FC<DetailFieldProps> = ({
  label,
  value,
  description,
  actions,
  mono = false,
}) => (
  <div className="card p-5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <div
          className={`mt-1.5 break-all text-sm font-semibold text-slate-900 ${
            mono ? "font-mono text-xs" : ""
          }`}
        >
          {value}
        </div>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  </div>
);

export const TenantDetailView: React.FC<TenantDetailViewProps> = ({
  tenantId,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const [tenant, setTenant] = useState<TenantDto | null>(null);
  const [domains, setDomains] = useState<TenantDomainDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<TenantDetailTab>("general");
  const [copiedValue, setCopiedValue] = useState<"id" | "url" | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editError, setEditError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const canReadDomains = isGranted(HOST_PERMISSIONS.tenantDomains.default);
  const canUpdate = isGranted(HOST_PERMISSIONS.tenants.update);

  const fetchTenant = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const [tenantDetail, domains] = await Promise.all([
        tenantManagementService.getTenant(tenantId),
        canReadDomains
          ? tenantDomainService.getDomains(tenantId).catch(() => [])
          : Promise.resolve([]),
      ]);
      setTenant(tenantDetail);
      setDomains(domains);
    } catch (fetchError: unknown) {
      const parsed = parseApiError(
        fetchError,
        l("TenantDetailLoadError", "Tenant detayı yüklenemedi."),
      );
      if (parsed.statusCode === 404) {
        setNotFound(true);
        setTenant(null);
      } else {
        setError(parsed);
      }
    } finally {
      setLoading(false);
    }
  }, [canReadDomains, l, tenantId]);

  useEffect(() => {
    void fetchTenant();
  }, [fetchTenant]);

  const openEdit = () => {
    if (!tenant) return;
    setEditDisplayName(getTenantDisplayName(tenant));
    setEditError(undefined);
    setEditing(true);
  };

  const handleSave = async () => {
    if (!tenant) return;
    const trimmed = editDisplayName.trim();
    if (!trimmed) {
      setEditError(l("BusinessNameRequired", "İşletme adı zorunludur."));
      return;
    }
    setSaving(true);
    try {
      await tenantManagementService.updateTenant(tenant.id, {
        name: tenant.name,
        displayName: trimmed,
        concurrencyStamp: tenant.concurrencyStamp,
      });
      setEditing(false);
      setToast({
        type: "success",
        message: l("TenantUpdated", "Tenant güncellendi."),
      });
      await fetchTenant();
    } catch (saveError: unknown) {
      const parsed = parseApiError(
        saveError,
        l("TenantSaveError", "Tenant kaydedilemedi."),
      );
      setToast({ type: "error", message: parsed.message });
    } finally {
      setSaving(false);
    }
  };

  const primaryDomain = useMemo(
    () => domains.find((domain) => domain.isPrimary),
    [domains],
  );
  const defaultUrl = useMemo(
    () => (tenant ? buildDefaultTenantUrl(tenant.name, primaryDomain) : ""),
    [primaryDomain, tenant],
  );

  const copyValue = async (kind: "id" | "url", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(kind);
      setToast({
        type: "success",
        message: l("CopiedToClipboard", "Panoya kopyalandı."),
      });
      window.setTimeout(() => setCopiedValue(null), 1800);
    } catch {
      setToast({
        type: "error",
        message: l("ClipboardCopyError", "Panoya kopyalanamadı."),
      });
    }
  };

  const openTenantUrl = () => {
    const openedWindow = window.open(defaultUrl, "_blank", "noopener,noreferrer");
    if (openedWindow) openedWindow.opener = null;
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <LoadingSkeleton height={76} />
        <LoadingSkeleton height={56} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <LoadingSkeleton key={index} height={104} />
          ))}
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        icon={Building2}
        title={l("TenantNotFound", "Tenant bulunamadı")}
        description={l(
          "TenantNotFoundDescription",
          "İstenen tenant silinmiş olabilir veya bağlantı geçersizdir.",
        )}
        action={
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void navigate({ to: "/admin/tenants" })}
          >
            <ArrowLeft size={16} />
            {l("BackToTenants", "Tenantlara dön")}
          </button>
        }
      />
    );
  }

  if (error || !tenant) {
    return (
      <ErrorState
        title={error?.title}
        message={error?.message}
        onRetry={() => void fetchTenant()}
      />
    );
  }

  const tabs: Array<{
    id: TenantDetailTab;
    label: string;
    icon: React.ComponentType<{ size?: number }>;
  }> = [
    { id: "general", label: l("General", "Genel"), icon: Info },
    // Kiracının işletme profili ve davet bağlantısı yönetimi
    {
      id: "profile",
      label: l("BusinessProfile", "İşletme Profili"),
      icon: Building2,
    },
    {
      id: "features",
      label: l("ModulesAndQuotas", "Modüller ve Kotalar"),
      icon: Gauge,
    },
    { id: "domains", label: l("DomainNames", "Alan Adları"), icon: Globe2 },
  ];

  const creationTime = tenant.creationTime
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date(tenant.creationTime))
    : l("NotAvailable", "Mevcut değil");

  const copyButton = (kind: "id" | "url", value: string, label: string) => (
    <button
      type="button"
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
      title={label}
      aria-label={label}
      onClick={() => void copyValue(kind, value)}
    >
      {copiedValue === kind ? <Check size={15} /> : <Clipboard size={15} />}
    </button>
  );

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        title={getTenantDisplayName(tenant)}
        description={l(
          "TenantDetailDescription",
          "Tenant yapılandırmasını ve platform erişim bilgilerini yönetin.",
        )}
        icon={Building2}
        iconColor="text-indigo-600"
        badgeBgClass="bg-indigo-50"
        badgeBorderClass="border-indigo-100"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void navigate({ to: "/admin/tenants" })}
            >
              <ArrowLeft size={16} />
              <span>{l("BackToList", "Listeye dön")}</span>
            </button>
            {canUpdate && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={openEdit}
              >
                <Pencil size={16} />
                <span>{l("EditTenant", "Tenant Düzenle")}</span>
              </button>
            )}
          </div>
        }
      />

      {/* Modern Tabs Navigation matching /app/settings */}
      <div
        role="tablist"
        aria-label={l("TenantDetailTabs", "Tenant detay sekmeleri")}
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                selected
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-2xs"
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "general" && (
        <section role="tabpanel" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DetailField
              label={l("DisplayName", "Görünen ad")}
              value={getTenantDisplayName(tenant)}
            />
            <DetailField label={l("Slug", "Slug")} value={tenant.name} mono />
            <DetailField
              label={l("TenantId", "Tenant ID")}
              value={tenant.id}
              mono
              actions={copyButton(
                "id",
                tenant.id,
                l("CopyTenantId", "Tenant ID'yi kopyala"),
              )}
            />
            <DetailField
              label={l("CreationTime", "Oluşturulma tarihi")}
              value={creationTime}
            />
            <DetailField
              label={l("DefaultUrl", "Varsayılan URL")}
              value={defaultUrl}
              mono
              actions={
                <>
                  {copyButton(
                    "url",
                    defaultUrl,
                    l("CopyUrl", "URL'yi kopyala"),
                  )}
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    title={l("OpenUrl", "URL'yi aç")}
                    aria-label={l("OpenUrl", "URL'yi aç")}
                    onClick={openTenantUrl}
                  >
                    <ExternalLink size={15} />
                  </button>
                </>
              }
            />
            <DetailField
              label={l("PrimaryDomain", "Primary domain")}
              value={
                canReadDomains
                  ? primaryDomain?.hostname || l("NotDefined", "Tanımlı değil")
                  : l("NoPermission", "Görüntüleme izni yok")
              }
              description={
                primaryDomain?.status === TenantDomainStatus.Verified
                  ? l("VerifiedPrimaryDomain", "Doğrulanmış ve varsayılan adres olarak kullanılıyor.")
                  : undefined
              }
            />
          </div>
        </section>
      )}

      {activeTab === "profile" && (
        <div className="pt-2">
          <TenantProfileTab tenantId={tenant.id} />
        </div>
      )}

      {activeTab === "features" && (
        <section role="tabpanel">
          <TenantFeaturesTab tenantId={tenant.id} />
        </section>
      )}

      {activeTab === "domains" && (
        <section role="tabpanel">
          <TenantDomainsTab
            tenantId={tenant.id}
            initialDomains={domains}
            onDomainsChange={setDomains}
          />
        </section>
      )}

      {/* Tenant Düzenle Drawer */}
      <Drawer
        isOpen={editing}
        onClose={() => !saving && setEditing(false)}
        title={l("EditTenant", "Tenant Düzenle")}
        subtitle={l("EditTenantDescription", "İşletmenin görünen adını güncelleyin.")}
        icon={Building2}
        widthClass="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              {l("Cancel", "Vazgeç")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? l("Saving", "Kaydediliyor…") : l("Save", "Kaydet")}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <FormField
            label={l("BusinessName", "İşletme adı")}
            htmlFor="edit-tenant-display-name"
            required
            error={editError}
          >
            <input
              id="edit-tenant-display-name"
              className="form-input w-full"
              autoFocus
              maxLength={64}
              value={editDisplayName}
              onChange={(event) => {
                setEditDisplayName(event.target.value);
                setEditError(undefined);
              }}
            />
          </FormField>

          <FormField
            label={l("Slug", "Slug")}
            htmlFor="edit-tenant-slug"
            required
            description={l(
              "TenantSlugImmutable",
              "Slug oluşturulduktan sonra değiştirilemez.",
            )}
          >
            <input
              id="edit-tenant-slug"
              className="form-input w-full font-mono bg-slate-50 text-slate-500 cursor-not-allowed"
              readOnly
              value={tenant.name}
            />
          </FormField>
        </div>
      </Drawer>
    </div>
  );
};

export default TenantDetailView;
