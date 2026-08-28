import React, { useEffect, useState } from "react";
import {
  Check,
  Clipboard,
  Clock3,
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import {
  TenantDomainStatus,
  tenantDomainService,
  type TenantDomainDto,
} from "../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../auth/hostAuthorization";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Drawer from "../../components/common/Drawer";
import EmptyState from "../../components/common/EmptyState";
import FormField from "../../components/common/FormField";
import Toast from "../../components/common/Toast";
import { useLocalization, usePermission } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import {
  isValidTenantHostname,
  normalizeTenantHostname,
} from "./tenantManagementUtils";

export interface TenantDomainsTabProps {
  tenantId: string;
  initialDomains: TenantDomainDto[];
  onDomainsChange: (domains: TenantDomainDto[]) => void;
}

const STATUS_STYLES: Record<TenantDomainStatus, string> = {
  [TenantDomainStatus.Pending]: "border-amber-200 bg-amber-50 text-amber-700",
  [TenantDomainStatus.Verified]: "border-emerald-200 bg-emerald-50 text-emerald-700",
  [TenantDomainStatus.Failed]: "border-rose-200 bg-rose-50 text-rose-700",
  [TenantDomainStatus.Disabled]: "border-slate-200 bg-slate-100 text-slate-600",
};

export const TenantDomainsTab: React.FC<TenantDomainsTabProps> = ({
  tenantId,
  initialDomains,
  onDomainsChange,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canRead = isGranted(HOST_PERMISSIONS.tenantDomains.default);
  const canCreate = isGranted(HOST_PERMISSIONS.tenantDomains.create);
  const canDelete = isGranted(HOST_PERMISSIONS.tenantDomains.delete);
  const [domains, setDomains] = useState(initialDomains);
  const [createOpen, setCreateOpen] = useState(false);
  const [hostname, setHostname] = useState("");
  const [hostnameError, setHostnameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyDomain, setBusyDomain] = useState<string | null>(null);
  const [deletingDomain, setDeletingDomain] = useState<TenantDomainDto | null>(
    null,
  );
  const [failureReasons, setFailureReasons] = useState<Record<string, string>>(
    {},
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => setDomains(initialDomains), [initialDomains]);

  const commitDomains = (nextDomains: TenantDomainDto[]) => {
    setDomains(nextDomains);
    onDomainsChange(nextDomains);
  };

  const statusLabel = (status: TenantDomainStatus) => {
    switch (status) {
      case TenantDomainStatus.Pending:
        return l("Pending", "Bekliyor");
      case TenantDomainStatus.Verified:
        return l("Verified", "Doğrulandı");
      case TenantDomainStatus.Failed:
        return l("Failed", "Başarısız");
      case TenantDomainStatus.Disabled:
        return l("Disabled", "Devre dışı");
    }
  };

  const formatDate = (value?: string | null) =>
    value
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(value))
      : l("Never", "Henüz yok");

  const copyText = async (domainId: string, field: string, value: string) => {
    const key = `${domainId}:${field}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setToast({ type: "success", message: l("CopiedToClipboard", "Panoya kopyalandı.") });
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setToast({ type: "error", message: l("ClipboardCopyError", "Panoya kopyalanamadı.") });
    }
  };

  const handleCreate = async () => {
    const normalized = normalizeTenantHostname(hostname);
    if (!isValidTenantHostname(normalized)) {
      setHostnameError(
        l("DomainHostnameValidation", "Geçerli bir tam alan adı girin. Örn: app.example.com"),
      );
      return;
    }
    setCreating(true);
    try {
      const created = await tenantDomainService.createDomain({
        tenantId,
        hostname: normalized,
      });
      commitDomains([...domains, created]);
      setCreateOpen(false);
      setHostname("");
      setToast({
        type: "success",
        message: l("DomainCreated", "Domain eklendi. DNS TXT kaydını oluşturun."),
      });
    } catch (createError: unknown) {
      setToast({
        type: "error",
        message: parseApiError(
          createError,
          l("DomainCreateError", "Domain eklenemedi."),
        ).message,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (domain: TenantDomainDto) => {
    setBusyDomain(domain.id);
    try {
      const result = await tenantDomainService.verifyDomain(domain.id);
      const nextDomains = domains.map((item) =>
        item.id === domain.id ? result.domain : item,
      );
      commitDomains(nextDomains);
      if (result.success) {
        setFailureReasons((current) => {
          const next = { ...current };
          delete next[domain.id];
          return next;
        });
        setToast({ type: "success", message: l("DomainVerified", "Domain doğrulandı.") });
      } else {
        const reason =
          result.failureReason ||
          l("DomainVerificationFailed", "DNS doğrulaması başarısız oldu.");
        setFailureReasons((current) => ({ ...current, [domain.id]: reason }));
        setToast({ type: "error", message: reason });
      }
    } catch (verifyError: unknown) {
      const message = parseApiError(
        verifyError,
        l("DomainVerificationFailed", "DNS doğrulaması başarısız oldu."),
      ).message;
      setFailureReasons((current) => ({ ...current, [domain.id]: message }));
      setToast({ type: "error", message });
    } finally {
      setBusyDomain(null);
    }
  };

  const handleSetPrimary = async (domain: TenantDomainDto) => {
    if (domain.status !== TenantDomainStatus.Verified) return;
    setBusyDomain(domain.id);
    try {
      const updated = await tenantDomainService.setPrimaryDomain(domain.id);
      commitDomains(
        domains.map((item) => ({
          ...item,
          isPrimary: item.id === updated.id,
        })),
      );
      setToast({ type: "success", message: l("PrimaryDomainUpdated", "Primary domain güncellendi.") });
    } catch (primaryError: unknown) {
      setToast({
        type: "error",
        message: parseApiError(
          primaryError,
          l("PrimaryDomainUpdateError", "Primary domain güncellenemedi."),
        ).message,
      });
    } finally {
      setBusyDomain(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingDomain) return;
    setBusyDomain(deletingDomain.id);
    try {
      await tenantDomainService.deleteDomain(deletingDomain.id);
      commitDomains(domains.filter((domain) => domain.id !== deletingDomain.id));
      setDeletingDomain(null);
      setToast({ type: "success", message: l("DomainDeleted", "Domain silindi.") });
    } catch (deleteError: unknown) {
      setToast({
        type: "error",
        message: parseApiError(
          deleteError,
          l("DomainDeleteError", "Domain silinemedi."),
        ).message,
      });
    } finally {
      setBusyDomain(null);
    }
  };

  const copyButton = (
    domain: TenantDomainDto,
    field: "name" | "value",
    value: string,
    label: string,
  ) => {
    const key = `${domain.id}:${field}`;
    return (
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
        aria-label={label}
        title={label}
        onClick={() => void copyText(domain.id, field, value)}
      >
        {copiedField === key ? <Check size={15} /> : <Clipboard size={15} />}
      </button>
    );
  };

  if (!canRead) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={l("DomainPermissionRequired", "Domain görüntüleme izni gerekli")}
        description={l(
          "DomainPermissionDescription",
          "Bu tenantın özel alan adlarını görüntüleme yetkiniz bulunmuyor.",
        )}
      />
    );
  }

  return (
    <div className="space-y-5">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {l("CustomDomains", "Özel Alan Adları")}
          </h2>
          <p className="text-xs text-slate-500">
            {l("CustomDomainsDescription", "Tenant erişimi için doğrulanmış özel alan adlarını yönetin.")}
          </p>
        </div>
        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> <span>{l("AddDomain", "Domain Ekle")}</span>
          </button>
        )}
      </div>

      {domains.length === 0 ? (
        <EmptyState
          icon={Globe2}
          title={l("NoCustomDomains", "Özel alan adı bulunmuyor")}
          description={l(
            "NoCustomDomainsDescription",
            "Yeni bir domain ekleyip DNS TXT kaydıyla doğrulayabilirsiniz.",
          )}
          action={
            canCreate ? (
              <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
                <Plus size={16} /> <span>{l("AddDomain", "Domain Ekle")}</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => {
            const isBusy = busyDomain === domain.id;
            const canVerify =
              canCreate &&
              (domain.status === TenantDomainStatus.Pending ||
                domain.status === TenantDomainStatus.Failed);
            return (
              <article key={domain.id} className="card p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-all text-base font-bold text-slate-900">
                        {domain.hostname}
                      </h3>
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[domain.status]}`}>
                        {statusLabel(domain.status)}
                      </span>
                      {domain.isPrimary && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          <Star size={12} /> {l("Primary", "Primary")}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={13} /> {l("Created", "Oluşturuldu")}: {formatDate(domain.creationTime)}
                      </span>
                      <span>{l("LastChecked", "Son kontrol")}: {formatDate(domain.lastCheckedAt)}</span>
                      <span>{l("VerifiedAt", "Doğrulandı")}: {formatDate(domain.verifiedAt)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canVerify && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={isBusy}
                        onClick={() => void handleVerify(domain)}
                      >
                        {isBusy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                        <span>{l("VerifyNow", "Şimdi doğrula")}</span>
                      </button>
                    )}
                    {canCreate &&
                      domain.status === TenantDomainStatus.Verified &&
                      !domain.isPrimary && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={isBusy}
                          onClick={() => void handleSetPrimary(domain)}
                        >
                          <Star size={15} /> <span>{l("MakePrimary", "Primary yap")}</span>
                        </button>
                      )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-outline text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                        disabled={isBusy}
                        onClick={() => setDeletingDomain(domain)}
                      >
                        <Trash2 size={15} /> <span>{l("Delete", "Sil")}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {l("DnsTxtRecordName", "TXT kayıt adı")}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-xs font-semibold text-slate-800">
                        {domain.txtRecordName}
                      </code>
                      {copyButton(domain, "name", domain.txtRecordName, l("CopyTxtRecordName", "TXT kayıt adını kopyala"))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {l("DnsTxtRecordValue", "TXT kayıt değeri")}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-xs font-semibold text-slate-800">
                        {domain.txtRecordValue}
                      </code>
                      {copyButton(domain, "value", domain.txtRecordValue, l("CopyTxtRecordValue", "TXT kayıt değerini kopyala"))}
                    </div>
                  </div>
                </div>

                {failureReasons[domain.id] && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <strong>{l("VerificationFailureReason", "Doğrulama başarısız")}: </strong>
                    {failureReasons[domain.id]}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Drawer
        isOpen={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        title={l("AddCustomDomain", "Özel Domain Ekle")}
        subtitle={l("AddCustomDomainDescription", "Domain eklendikten sonra DNS TXT kaydıyla doğrulanmalıdır.")}
        icon={Globe2}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" disabled={creating} onClick={() => setCreateOpen(false)}>
              {l("Cancel", "Vazgeç")}
            </button>
            <button type="button" className="btn btn-primary" disabled={creating} onClick={() => void handleCreate()}>
              {creating ? l("Adding", "Ekleniyor…") : l("AddDomain", "Domain Ekle")}
            </button>
          </div>
        }
      >
        <FormField
          label={l("Hostname", "Alan adı")}
          htmlFor="tenant-domain-hostname"
          required
          error={hostnameError}
          description={l("HostnameDescription", "Protokol veya yol olmadan tam alan adını girin.")}
        >
          <input
            id="tenant-domain-hostname"
            className="form-input w-full"
            placeholder="app.example.com"
            autoFocus
            value={hostname}
            onChange={(event) => {
              setHostname(event.target.value);
              setHostnameError(null);
            }}
          />
        </FormField>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deletingDomain)}
        title={l("DeleteDomain", "Domaini Sil")}
        message={
          <span>
            <strong>{deletingDomain?.hostname}</strong>{" "}
            {l("DeleteDomainWarning", "domain kaydı silinecek. Bu işlem geri alınamaz.")}
          </span>
        }
        loading={Boolean(deletingDomain && busyDomain === deletingDomain.id)}
        confirmText={l("Delete", "Sil")}
        cancelText={l("Cancel", "Vazgeç")}
        onClose={() => !busyDomain && setDeletingDomain(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default TenantDomainsTab;
