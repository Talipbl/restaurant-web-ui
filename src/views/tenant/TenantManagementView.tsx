import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Building2, Clock, Globe2, Plus, ShieldCheck } from "lucide-react";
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
import ConfirmDialog from "../../components/common/ConfirmDialog";
import DataTable, { type Column } from "../../components/common/DataTable";
import Drawer from "../../components/common/Drawer";
import FilterBar from "../../components/common/FilterBar";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import { TableActionButton } from "../../components/common/TableActionButton";
import Toast from "../../components/common/Toast";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { useLocalization, usePermission } from "../../context/AbpContext";
import { parseApiError } from "../../utils/apiErrorHandler";
import {
  buildDefaultTenantAddress,
  isValidTenantSlug,
  selectRepresentativeDomain,
  suggestTenantSlug,
} from "./tenantManagementUtils";

const DEFAULT_PAGE_SIZE = 20;

interface TenantRow extends TenantDto {
  domain?: TenantDomainDto;
}

interface TenantEditorState {
  tenant?: TenantDto;
  displayName: string;
  slug: string;
  adminEmailAddress: string;
  adminPassword: string;
  slugTouched: boolean;
}

type FormErrors = Partial<
  Record<"displayName" | "slug" | "adminEmailAddress" | "adminPassword", string>
>;

const DOMAIN_STATUS_STYLES: Record<TenantDomainStatus, string> = {
  [TenantDomainStatus.Pending]: "border-amber-200 bg-amber-50 text-amber-700",
  [TenantDomainStatus.Verified]: "border-emerald-200 bg-emerald-50 text-emerald-700",
  [TenantDomainStatus.Failed]: "border-rose-200 bg-rose-50 text-rose-700",
  [TenantDomainStatus.Disabled]: "border-slate-200 bg-slate-100 text-slate-600",
};

export const TenantManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [domainStatusFilter, setDomainStatusFilter] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortColumn, setSortColumn] = useState<string | null>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [editor, setEditor] = useState<TenantEditorState | null>(null);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [deletingTenant, setDeletingTenant] = useState<TenantDto | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  const canCreate = isGranted(HOST_PERMISSIONS.tenants.create);
  const canUpdate = isGranted(HOST_PERMISSIONS.tenants.update);
  const canDelete = isGranted(HOST_PERMISSIONS.tenants.delete);
  const canReadDomains = isGranted(HOST_PERMISSIONS.tenantDomains.default);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await tenantManagementService.getTenants({
        filter: deferredSearchQuery.trim() || undefined,
        sorting: sortColumn
          ? `${sortColumn} ${sortDirection.toUpperCase()}`
          : undefined,
        skipCount: (currentPage - 1) * pageSize,
        maxResultCount: pageSize,
      });
      const pageTenants = response.items || [];
      const rows: TenantRow[] = canReadDomains
        ? await Promise.all(
          pageTenants.map(async (tenant) => {
            try {
              const domains = await tenantDomainService.getDomains(tenant.id);
              return { ...tenant, domain: selectRepresentativeDomain(domains) };
            } catch {
              return tenant;
            }
          }),
        )
        : pageTenants;
      setTenants(rows);
      setTotalCount(response.totalCount ?? pageTenants.length);
    } catch (fetchError: unknown) {
      setError(parseApiError(fetchError, l("TenantsLoadError", "Tenantlar yüklenemedi.")));
    } finally {
      setLoading(false);
    }
  }, [canReadDomains, currentPage, deferredSearchQuery, l, pageSize, sortColumn, sortDirection]);

  useEffect(() => {
    void fetchTenants();
  }, [fetchTenants]);

  useEffect(() => {
    setCurrentPage(1);
  }, [deferredSearchQuery, domainStatusFilter]);

  // Derived stats
  const verifiedDomainsCount = useMemo(
    () => tenants.filter((t) => t.domain?.status === TenantDomainStatus.Verified).length,
    [tenants],
  );
  const pendingDomainsCount = useMemo(
    () => tenants.filter((t) => t.domain?.status === TenantDomainStatus.Pending).length,
    [tenants],
  );
  const customDomainCount = useMemo(
    () => tenants.filter((t) => Boolean(t.domain)).length,
    [tenants],
  );

  const displayedTenants = useMemo(() => {
    if (!domainStatusFilter) return tenants;
    if (domainStatusFilter === "none") {
      return tenants.filter((t) => !t.domain);
    }
    return tenants.filter(
      (t) => String(t.domain?.status) === domainStatusFilter,
    );
  }, [domainStatusFilter, tenants]);

  const openCreate = () => {
    setFormErrors({});
    setEditor({
      displayName: "",
      slug: "",
      adminEmailAddress: "",
      adminPassword: "",
      slugTouched: false,
    });
  };

  const openEdit = (tenant: TenantDto) => {
    setFormErrors({});
    setEditor({
      tenant,
      displayName: getTenantDisplayName(tenant),
      slug: tenant.name,
      adminEmailAddress: "",
      adminPassword: "",
      slugTouched: true,
    });
  };

  const validateEditor = (): boolean => {
    if (!editor) return false;
    const nextErrors: FormErrors = {};
    if (!editor.displayName.trim()) {
      nextErrors.displayName = l("RequiredField", "Bu alan zorunludur.");
    }
    if (!isValidTenantSlug(editor.slug)) {
      nextErrors.slug = l(
        "TenantSlugValidation",
        "Slug küçük harf, rakam ve aradaki tirelerden oluşmalıdır.",
      );
    }
    if (!editor.tenant) {
      if (!/^\S+@\S+\.\S+$/.test(editor.adminEmailAddress.trim())) {
        nextErrors.adminEmailAddress = l(
          "ValidEmailRequired",
          "Geçerli bir e-posta adresi girin.",
        );
      }
      if (editor.adminPassword.length < 6) {
        nextErrors.adminPassword = l(
          "InitialPasswordValidation",
          "İlk parola en az 6 karakter olmalıdır.",
        );
      }
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!editor || !validateEditor()) return;
    setSaving(true);
    try {
      if (editor.tenant) {
        await tenantManagementService.updateTenant(editor.tenant.id, {
          name: editor.tenant.name,
          displayName: editor.displayName.trim(),
          concurrencyStamp: editor.tenant.concurrencyStamp,
        });
      } else {
        await tenantManagementService.createTenant({
          name: editor.slug,
          displayName: editor.displayName.trim(),
          adminEmailAddress: editor.adminEmailAddress.trim(),
          adminPassword: editor.adminPassword,
        });
      }
      setEditor(null);
      setToast({
        type: "success",
        message: editor.tenant
          ? l("TenantUpdated", "Tenant güncellendi.")
          : l("TenantCreated", "Tenant oluşturuldu."),
      });
      await fetchTenants();
    } catch (saveError: unknown) {
      const parsed = parseApiError(saveError, l("TenantSaveError", "Tenant kaydedilemedi."));
      setToast({ type: "error", message: parsed.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTenant || deleteConfirmation !== deletingTenant.name) return;
    setDeleting(true);
    try {
      await tenantManagementService.deleteTenant(deletingTenant.id);
      setDeletingTenant(null);
      setDeleteConfirmation("");
      setToast({
        type: "success",
        message: l("TenantDeleted", "Tenant silindi."),
      });
      await fetchTenants();
    } catch (deleteError: unknown) {
      setToast({
        type: "error",
        message: parseApiError(deleteError, l("TenantDeleteError", "Tenant silinemedi.")).message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const statusLabel = useCallback((status?: TenantDomainStatus) => {
    switch (status) {
      case TenantDomainStatus.Verified:
        return l("Verified", "Doğrulandı");
      case TenantDomainStatus.Pending:
        return l("Pending", "Bekliyor");
      case TenantDomainStatus.Failed:
        return l("Failed", "Başarısız");
      case TenantDomainStatus.Disabled:
        return l("Disabled", "Devre dışı");
      default:
        return l("NotDefined", "Tanımlı değil");
    }
  }, [l]);

  const columns = useMemo<Column<TenantRow>[]>(
    () => [
      {
        key: "displayName",
        title: l("DisplayName", "Görünen ad"),
        render: (tenant) => (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-2xs">
              <Building2 size={16} />
            </div>
            <div className="min-w-0">
              <button
                type="button"
                className="text-left font-semibold text-slate-800 hover:text-indigo-600 transition-colors truncate max-w-xs block"
                onClick={() =>
                  void navigate({
                    to: "/admin/tenants/$tenantId",
                    params: { tenantId: tenant.id } as any,
                  })
                }
              >
                {getTenantDisplayName(tenant)}
              </button>
              <span className="text-xs text-slate-400 font-mono">
                {tenant.id.substring(0, 8)}…
              </span>
            </div>
          </div>
        ),
      },
      {
        key: "name",
        title: l("Slug", "Slug"),
        sortable: true,
        render: (tenant) => (
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
            {tenant.name}
          </span>
        ),
      },
      {
        key: "defaultAddress",
        title: l("DefaultAddress", "Varsayılan adres"),
        render: (tenant) => (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Globe2 size={14} className="text-slate-400" />
            {buildDefaultTenantAddress(tenant.name, tenant.domain)}
          </span>
        ),
      },
      {
        key: "domainStatus",
        title: l("DomainStatus", "Domain durumu"),
        render: (tenant) => (
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tenant.domain
              ? DOMAIN_STATUS_STYLES[tenant.domain.status]
              : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
          >
            {statusLabel(tenant.domain?.status)}
          </span>
        ),
      },
      {
        key: "creationTime",
        title: l("CreationTime", "Oluşturulma tarihi"),
        sortable: true,
        render: (tenant) =>
          tenant.creationTime ? (
            <span className="text-xs text-slate-600">
              {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                new Date(tenant.creationTime),
              )}
            </span>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      },
    ],
    [l, navigate, statusLabel],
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
        title={l("TenantManagement", "Tenantlar")}
        description={l(
          "TenantManagementDescription",
          "Platform tenantlarını, erişim adreslerini ve yönetim işlemlerini yönetin.",
        )}
        icon={Building2}
        iconColor="text-indigo-600 dark:text-indigo-400"
        badgeBgClass="bg-indigo-500/10 dark:bg-indigo-500/20"
        badgeBorderClass="border-indigo-500/20 dark:border-indigo-500/30"
        actions={
          canCreate ? (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} />
              <span>{l("NewTenant", "Yeni Tenant")}</span>
            </button>
          ) : undefined
        }
      />

      {/* Stats Summary matching app standard */}
      <StatsGrid columns={4}>
        <StatCard
          title={l("TotalTenants", "Toplam Tenant")}
          value={loading ? "…" : totalCount}
          icon={Building2}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("TotalTenantsSubtext", "Kayıtlı işletme tenantları")}
        />
        <StatCard
          title={l("VerifiedDomains", "Doğrulanmış Alan Adları")}
          value={loading ? "…" : verifiedDomainsCount}
          icon={Globe2}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBgClass="bg-emerald-50 dark:bg-emerald-950/40"
          subtext={l("VerifiedDomainsSubtext", "Aktif özel alan adları")}
        />
        <StatCard
          title={l("PendingDomains", "Bekleyen Doğrulamalar")}
          value={loading ? "…" : pendingDomainsCount}
          icon={Clock}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBgClass="bg-amber-50 dark:bg-amber-950/40"
          subtext={l("PendingDomainsSubtext", "DNS doğrulaması bekleyenler")}
        />
        <StatCard
          title={l("CustomDomainTenants", "Özel Domainli Tenantlar")}
          value={loading ? "…" : customDomainCount}
          icon={ShieldCheck}
          iconColor="text-blue-600 dark:text-blue-400"
          iconBgClass="bg-blue-50 dark:bg-blue-950/40"
          subtext={l("CustomDomainTenantsSubtext", "Özel domain tanımlanmış işletmeler")}
        />
      </StatsGrid>

      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={l(
          "TenantSearchPlaceholder",
          "İşletme adı veya slug ile ara...",
        )}
        dropdownFilters={[
          {
            key: "domainStatusFilter",
            label: l("AllDomainStatuses", "Tüm Domain Durumları"),
            placeholder: l("AllDomainStatuses", "Tüm Domain Durumları"),
            value: domainStatusFilter,
            options: [
              {
                value: String(TenantDomainStatus.Verified),
                label: l("DomainStatusVerified", "Doğrulandı"),
              },
              {
                value: String(TenantDomainStatus.Pending),
                label: l("DomainStatusPending", "Bekliyor"),
              },
              {
                value: String(TenantDomainStatus.Failed),
                label: l("DomainStatusFailed", "Başarısız"),
              },
              {
                value: String(TenantDomainStatus.Disabled),
                label: l("DomainStatusDisabled", "Devre Dışı"),
              },
              {
                value: "none",
                label: l("DomainStatusNone", "Tanımlı Değil"),
              },
            ],
            onChange: setDomainStatusFilter,
          },
        ]}
        onResetFilters={() => {
          setSearchQuery("");
          setDomainStatusFilter("");
        }}
      />

      <DataTable
        data={displayedTenants}
        columns={columns}
        keyExtractor={(tenant) => tenant.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchTenants()}
        emptyText={l("NoTenants", "Henüz tenant bulunmuyor.")}
        emptySubtext={l(
          "NoTenantsDescription",
          "İlk işletme tenantını oluşturarak başlayabilirsiniz.",
        )}
        emptyAction={
          canCreate ? (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> <span>{l("NewTenant", "Yeni Tenant")}</span>
            </button>
          ) : undefined
        }
        actions={
          canUpdate || canDelete
            ? (tenant) => (
              <div className="flex items-center gap-1">
                {canUpdate && (
                  <TableActionButton
                    actionType="edit"
                    title={l("Edit", "Düzenle")}
                    onClick={() => openEdit(tenant)}
                  />
                )}
                {canDelete && (
                  <TableActionButton
                    actionType="delete"
                    title={l("Delete", "Sil")}
                    onClick={() => {
                      setDeletingTenant(tenant);
                      setDeleteConfirmation("");
                    }}
                  />
                )}
              </div>
            )
            : undefined
        }
        serverSide={{
          totalCount,
          currentPage,
          pageSize,
          onPageChange: setCurrentPage,
          onPageSizeChange: (nextPageSize) => {
            setPageSize(nextPageSize);
            setCurrentPage(1);
          },
          sortColumn,
          sortDirection,
          onSortChange: (column, direction) => {
            setSortColumn(column);
            setSortDirection(direction);
            setCurrentPage(1);
          },
        }}
      />

      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={
          editor?.tenant
            ? l("EditTenant", "Tenant Düzenle")
            : l("CreateTenant", "Yeni Tenant Oluştur")
        }
        subtitle={
          editor?.tenant
            ? l("EditTenantDescription", "İşletmenin görünen adını güncelleyin.")
            : l(
              "CreateTenantDescription",
              "İşletme ve ilk yönetici hesabını birlikte oluşturun.",
            )
        }
        icon={Building2}
        widthClass="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={() => setEditor(null)}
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
            htmlFor="tenant-display-name"
            required
            error={formErrors.displayName}
          >
            <input
              id="tenant-display-name"
              className="form-input w-full"
              autoFocus
              maxLength={64}
              value={editor?.displayName || ""}
              onChange={(event) => {
                const displayName = event.target.value;
                setEditor((current) =>
                  current
                    ? {
                      ...current,
                      displayName,
                      slug:
                        !current.tenant && !current.slugTouched
                          ? suggestTenantSlug(displayName)
                          : current.slug,
                    }
                    : current,
                );
                setFormErrors((current) => ({ ...current, displayName: undefined }));
              }}
            />
          </FormField>

          <FormField
            label={l("Slug", "Slug")}
            htmlFor="tenant-slug"
            required
            error={formErrors.slug}
            description={
              editor?.tenant
                ? l("TenantSlugImmutable", "Slug oluşturulduktan sonra değiştirilemez.")
                : l(
                  "TenantSlugDescription",
                  "Tenant adresinde kullanılacak benzersiz, küçük harfli kısa ad.",
                )
            }
          >
            <input
              id="tenant-slug"
              className="form-input w-full font-mono"
              maxLength={64}
              readOnly={Boolean(editor?.tenant)}
              value={editor?.slug || ""}
              onChange={(event) => {
                const slug = suggestTenantSlug(event.target.value);
                setEditor((current) =>
                  current ? { ...current, slug, slugTouched: true } : current,
                );
                setFormErrors((current) => ({ ...current, slug: undefined }));
              }}
            />
          </FormField>

          {!editor?.tenant && (
            <>
              <FormField
                label={l("AdminEmail", "Admin e-posta")}
                htmlFor="tenant-admin-email"
                required
                error={formErrors.adminEmailAddress}
              >
                <input
                  id="tenant-admin-email"
                  type="email"
                  className="form-input w-full"
                  autoComplete="email"
                  value={editor?.adminEmailAddress || ""}
                  onChange={(event) => {
                    setEditor((current) =>
                      current
                        ? { ...current, adminEmailAddress: event.target.value }
                        : current,
                    );
                    setFormErrors((current) => ({
                      ...current,
                      adminEmailAddress: undefined,
                    }));
                  }}
                />
              </FormField>
              <FormField
                label={l("InitialPassword", "İlk parola")}
                htmlFor="tenant-admin-password"
                required
                error={formErrors.adminPassword}
              >
                <input
                  id="tenant-admin-password"
                  type="password"
                  className="form-input w-full"
                  autoComplete="new-password"
                  value={editor?.adminPassword || ""}
                  onChange={(event) => {
                    setEditor((current) =>
                      current
                        ? { ...current, adminPassword: event.target.value }
                        : current,
                    );
                    setFormErrors((current) => ({
                      ...current,
                      adminPassword: undefined,
                    }));
                  }}
                />
              </FormField>
            </>
          )}
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deletingTenant)}
        title={l("DeleteTenant", "Tenantı Sil")}
        message={
          <div className="space-y-3">
            <p>
              <strong>{getTenantDisplayName(deletingTenant || { name: "", extraProperties: {} })}</strong>{" "}
              {l(
                "DeleteTenantWarning",
                "tenantı kalıcı olarak silinecek. Bu işlem geri alınamaz.",
              )}
            </p>
            <label
              htmlFor="tenant-delete-confirmation"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {l(
                "DeleteTenantConfirmation",
                "Onaylamak için aşağıya tenant slug'ını yazın:",
              )}{" "}
              <code className="rounded bg-slate-100 dark:bg-slate-800 px-1 py-0.5 font-mono">{deletingTenant?.name}</code>
            </label>
            <input
              id="tenant-delete-confirmation"
              className="form-input w-full font-mono"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              autoComplete="off"
            />
          </div>
        }
        confirmText={l("Delete", "Sil")}
        cancelText={l("Cancel", "Vazgeç")}
        loading={deleting}
        confirmDisabled={deleteConfirmation !== deletingTenant?.name}
        onConfirm={handleDelete}
        onClose={() => {
          if (!deleting) {
            setDeletingTenant(null);
            setDeleteConfirmation("");
          }
        }}
      />
    </div>
  );
};

export default TenantManagementView;
