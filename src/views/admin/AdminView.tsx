import React, { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Blocks,
  Building2,
  Code,
  ExternalLink,
  Gauge,
  KeyRound,
  Layers,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  RefreshCw,
  HardDrive,
} from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { usePermission, useLocalization } from "../../context/AbpContext";
import { identityService } from "../../api/services/identity/identityService";
import { organizationUnitService } from "../../api/services/shared/organizationUnitService";
import { tenantQuotaUsageService } from "../../api/services/tenant";

interface AdminModuleCard {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  to: string;
  permission?: string;
  badgeText: string;
  colorClass: {
    bg: string;
    border: string;
    text: string;
    hoverBorder: string;
  };
}

const baseAdminModules: AdminModuleCard[] = [
  {
    title: "Kullanıcı Yönetimi",
    description:
      "Sistem kullanıcılarını, erişim şifrelerini, e-posta adreslerini ve aktif hesap durumlarını yönetin.",
    icon: UserRound,
    to: "/admin/users",
    permission: "AbpIdentity.Users",
    badgeText: "Hesaplar & Yetkiler",
    colorClass: {
      bg: "bg-blue-50 dark:bg-blue-950/40",
      border: "border-blue-200 dark:border-blue-900/40",
      text: "text-blue-600 dark:text-blue-400",
      hoverBorder: "hover:border-blue-400",
    },
  },
  {
    title: "Rol ve İzin Yönetimi",
    description:
      "Sistem rollerini tanımlayın, ABP izin matrisi üzerinden detaylı yetkilendirme yapılandırın.",
    icon: KeyRound,
    to: "/admin/roles",
    permission: "AbpIdentity.Roles",
    badgeText: "İzin Matrisi",
    colorClass: {
      bg: "bg-indigo-50 dark:bg-indigo-950/40",
      border: "border-indigo-200 dark:border-indigo-900/40",
      text: "text-indigo-600 dark:text-indigo-400",
      hoverBorder: "hover:border-indigo-400",
    },
  },
  {
    title: "Organizasyon Birimleri",
    description:
      "Şube ve departman hiyerarşisini oluşturun, birim üye atamalarını organize edin.",
    icon: Building2,
    to: "/admin/organization-units",
    permission: "Shared.OrganizationUnits.View",
    badgeText: "Hiyerarşi & Şubeler",
    colorClass: {
      bg: "bg-emerald-50 dark:bg-emerald-950/40",
      border: "border-emerald-200 dark:border-emerald-900/40",
      text: "text-emerald-600 dark:text-emerald-400",
      hoverBorder: "hover:border-emerald-400",
    },
  },
  {
    title: "Senkron İstisnaları",
    description:
      "Şubelerden buluta senkronizasyonda takılan işlemleri inceleyin, çakışma ve hataları bilinçli kararlarla çözümleyin.",
    icon: RefreshCw,
    to: "/admin/sync-exceptions",
    permission: "Sync.Exceptions.Manage",
    badgeText: "Kuyruk & Çözümleme",
    colorClass: {
      bg: "bg-amber-50 dark:bg-amber-950/40",
      border: "border-amber-200 dark:border-amber-900/40",
      text: "text-amber-600 dark:text-amber-400",
      hoverBorder: "hover:border-amber-400",
    },
  },
  {
    title: "Şube Kutuları & Geçiş",
    description:
      "BranchBox cihazlarının durumunu izleyin, veri aktarım hazırlığını denetleyin ve geçiş onaylarını yönetin.",
    icon: HardDrive,
    to: "/admin/branch-boxes",
    permission: "Devices.BranchBoxes",
    badgeText: "BranchBox & Cutover",
    colorClass: {
      bg: "bg-teal-50 dark:bg-teal-950/40",
      border: "border-teal-200 dark:border-teal-900/40",
      text: "text-teal-600 dark:text-teal-400",
      hoverBorder: "hover:border-teal-400",
    },
  },
  {
    title: "Kiracı (Tenant) Yönetimi",
    description:
      "SaaS platformundaki kiracıları yönetin, özel domainler atayın ve kotaları yapılandırın.",
    icon: Layers,
    to: "/admin/tenants",
    permission: "AbpTenantManagement.Tenants",
    badgeText: "SaaS Kiracıları",
    colorClass: {
      bg: "bg-violet-50 dark:bg-violet-950/40",
      border: "border-violet-200 dark:border-violet-900/40",
      text: "text-violet-600 dark:text-violet-400",
      hoverBorder: "hover:border-violet-400",
    },
  },
  {
    title: "Kota Kullanım Raporu",
    description:
      "Tüm kiracıların anlık kullanıcı, şube ve ürün kota doluluk durumlarını analiz edin.",
    icon: Gauge,
    to: "/host/reports/quota-usage",
    permission: "AbpTenantManagement.Tenants",
    badgeText: "Kapasite Analitiği",
    colorClass: {
      bg: "bg-amber-50 dark:bg-amber-950/40",
      border: "border-amber-200 dark:border-amber-900/40",
      text: "text-amber-600 dark:text-amber-400",
      hoverBorder: "hover:border-amber-400",
    },
  },
  {
    title: "Modül Benimseme Raporu",
    description:
      "Hangi SaaS modüllerinin hangi kiracılarda aktif olduğunu gösteren kullanım matrisi.",
    icon: Blocks,
    to: "/host/reports/module-adoption",
    permission: "AbpTenantManagement.Tenants",
    badgeText: "Modül Matrisi",
    colorClass: {
      bg: "bg-sky-50 dark:bg-sky-950/40",
      border: "border-sky-200 dark:border-sky-900/40",
      text: "text-sky-600 dark:text-sky-400",
      hoverBorder: "hover:border-sky-400",
    },
  },
];

// ──────────────────────────────────────────────
// Administration Overview View
// ──────────────────────────────────────────────
export const AdminView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const swaggerUrl = `${window.location.origin}/swagger`;

  const [stats, setStats] = useState({
    userCount: 0,
    roleCount: 0,
    unitCount: 0,
    tenantCount: 0,
    loading: true,
  });

  useEffect(() => {
    let isMounted = true;
    const fetchCounts = async () => {
      try {
        const [usersRes, rolesRes, unitsRes, tenantsRes] = await Promise.allSettled([
          isGranted("AbpIdentity.Users")
            ? identityService.getUsers({ maxResultCount: 1 })
            : null,
          isGranted("AbpIdentity.Roles")
            ? identityService.getRoles({ maxResultCount: 1 })
            : null,
          isGranted("Shared.OrganizationUnits.View")
            ? organizationUnitService.getPage({ maxResultCount: 1 })
            : null,
          isGranted("AbpTenantManagement.Tenants")
            ? tenantQuotaUsageService.getList()
            : null,
        ]);

        if (!isMounted) return;

        setStats({
          userCount:
            usersRes.status === "fulfilled" && usersRes.value
              ? usersRes.value.totalCount ?? usersRes.value.items?.length ?? 0
              : 0,
          roleCount:
            rolesRes.status === "fulfilled" && rolesRes.value
              ? rolesRes.value.totalCount ?? rolesRes.value.items?.length ?? 0
              : 0,
          unitCount:
            unitsRes.status === "fulfilled" && unitsRes.value
              ? unitsRes.value.totalCount ?? unitsRes.value.items?.length ?? 0
              : 0,
          tenantCount:
            tenantsRes.status === "fulfilled" && tenantsRes.value
              ? tenantsRes.value.length
              : 0,
          loading: false,
        });
      } catch {
        if (isMounted) {
          setStats((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    void fetchCounts();
    return () => {
      isMounted = false;
    };
  }, [isGranted]);

  const accessibleModules = baseAdminModules.filter(
    (mod) => !mod.permission || isGranted(mod.permission),
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={l("ManagementPermissions", "Yönetim ve Yetkiler")}
        description={l(
          "ManageSystemUsersSecurity",
          "Sistem kullanıcıları, güvenlik rolleri, erişim izinleri, organizasyon birimleri ve kiracı yapısını yönetin.",
        )}
        icon={Shield}
        iconColor="text-emerald-600 dark:text-emerald-400"
        badgeBgClass="bg-emerald-500/10"
        badgeBorderClass="border-emerald-500/20"
        actions={
          <a
            href={swaggerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary shadow-2xs text-xs"
          >
            <Code size={15} />
            <span>Swagger API</span>
            <ExternalLink size={13} />
          </a>
        }
      />

      {/* Summary Statistics Grid */}
      <StatsGrid columns={4}>
        <StatCard
          title={l("SystemUsers", "Sistem Kullanıcıları")}
          value={stats.loading ? "…" : stats.userCount}
          icon={Users}
          iconColor="text-blue-600 dark:text-blue-400"
          iconBgClass="bg-blue-50 dark:bg-blue-950/40"
          subtext={l("RegisteredActiveAccounts", "Kayıtlı aktif hesaplar")}
        />
        <StatCard
          title={l("DefinedRolesLabel", "Tanımlı Roller")}
          value={stats.loading ? "…" : stats.roleCount}
          icon={ShieldCheck}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l("AccessRoles", "Erişim rolleri")}
        />
        <StatCard
          title={l("OrganizationUnits", "Organizasyon Birimleri")}
          value={stats.loading ? "…" : stats.unitCount}
          icon={Building2}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBgClass="bg-emerald-50 dark:bg-emerald-950/40"
          subtext={l("BranchesDepartments", "Şube & departmanlar")}
        />
        <StatCard
          title={
            stats.tenantCount > 0
              ? l("ActiveTenants", "SaaS Kiracıları")
              : l("SecurityInfrastructure", "Güvenlik Altyapısı")
          }
          value={
            stats.tenantCount > 0
              ? stats.tenantCount
              : "ABP Identity"
          }
          icon={stats.tenantCount > 0 ? Layers : UserCheck}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBgClass="bg-amber-50 dark:bg-amber-950/40"
          subtext={
            stats.tenantCount > 0
              ? l("ManagedTenants", "Yönetilen kiracı")
              : "OAuth2 / OpenID Connect"
          }
        />
      </StatsGrid>

      {/* Admin Modules Navigation Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {accessibleModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.to}
              to={mod.to as any}
              className={`card p-6 group flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${mod.colorClass.hoverBorder}`}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border ${mod.colorClass.bg} ${mod.colorClass.border} ${mod.colorClass.text} shadow-2xs transition-transform group-hover:scale-105`}
                  >
                    <Icon size={24} />
                  </div>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {mod.badgeText}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                  {mod.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {mod.description}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                <span>{l("GoToManagement", "Yönetime Git")}</span>
                <ArrowRight
                  size={14}
                  className="transition-transform group-hover:translate-x-1"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default AdminView;

