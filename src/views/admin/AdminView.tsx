import React, { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  Code,
  ExternalLink,
  KeyRound,
  Shield,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { usePermission, useLocalization } from '../../context/AbpContext';
import { identityService } from "../../api/services/identity/identityService";
import { organizationUnitService } from "../../api/services/shared/organizationUnitService";

interface AdminModuleCard {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  to: "/admin/users" | "/admin/roles" | "/admin/organization-units";
  permission: string;
  badgeText: string;
  colorClass: {
    bg: string;
    border: string;
    text: string;
    hoverBorder: string;
  };
}

const adminModules: AdminModuleCard[] = [
  {
    title: "Kullanıcı Yönetimi",
    description:
      "Sistem kullanıcılarını, erişim şifrelerini, e-posta adreslerini ve aktif hesap durumlarını yönetin.",
    icon: UserRound,
    to: "/admin/users",
    permission: "AbpIdentity.Users",
    badgeText: "Hesaplar & Yetkiler",
    colorClass: {
      bg: "bg-blue-50",
      border: "border-blue-200",
      text: "text-blue-600",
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
      bg: "bg-indigo-50",
      border: "border-indigo-200",
      text: "text-indigo-600",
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
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      text: "text-emerald-600",
      hoverBorder: "hover:border-emerald-400",
    },
  },
];

// ──────────────────────────────────────────────
// Administration Overview View
// ──────────────────────────────────────────────
export const AdminView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  // React same-origin (`/app`) servis edildiği için Swagger de aynı origin'de
  // (backend'in kendisi tarafından) sunuluyor; ayrı bir API host'u/base URL'i yok.
  const swaggerUrl = `${window.location.origin}/swagger`;

  const [stats, setStats] = useState({
    userCount: 0,
    roleCount: 0,
    unitCount: 0,
    loading: true,
  });

  useEffect(() => {
    let isMounted = true;
    const fetchCounts = async () => {
      try {
        const [usersRes, rolesRes, unitsRes] = await Promise.allSettled([
          isGranted("AbpIdentity.Users")
            ? identityService.getUsers({ maxResultCount: 1 })
            : null,
          isGranted("AbpIdentity.Roles")
            ? identityService.getRoles({ maxResultCount: 1 })
            : null,
          isGranted("Shared.OrganizationUnits.View")
            ? organizationUnitService.getPage({ maxResultCount: 1 })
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

  const accessibleModules = adminModules.filter((mod) =>
    isGranted(mod.permission),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={l('ManagementPermissions', 'Yönetim ve Yetkiler')}
        description={l('ManageSystemUsersSecurity', 'Sistem kullanıcıları, güvenlik rolleri, erişim izinleri ve organizasyon yapısını yönetin.')}
        icon={Shield}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-500/10"
        badgeBorderClass="border-emerald-500/20"
        actions={
          <a
            href={swaggerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary shadow-2xs"
          >
            <Code size={16} />
            <span>Swagger API Docs</span>
            <ExternalLink size={14} />
          </a>
        }
      />

      {/* Summary Statistics Grid */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('SystemUsers', 'Sistem Kullanıcıları')}
          value={stats.loading ? "…" : stats.userCount}
          icon={Users}
          iconColor="text-blue-600"
          iconBgClass="bg-blue-50"
          subtext={l('RegisteredActiveAccounts', 'Kayıtlı aktif hesaplar')}
        />
        <StatCard
          title={l('DefinedRolesLabel', 'Tanımlı Roller')}
          value={stats.loading ? "…" : stats.roleCount}
          icon={ShieldCheck}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext={l('AccessRoles', 'Erişim rolleri')}
        />
        <StatCard
          title="Organizasyon Birimleri"
          value={stats.loading ? "…" : stats.unitCount}
          icon={Building2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('BranchesDepartments', 'Şube & departmanlar')}
        />
        <StatCard
          title={l('SecurityInfrastructure', 'Güvenlik Altyapısı')}
          value="ABP Identity"
          icon={UserCheck}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
          subtext="OAuth2 / OpenID Connect"
        />
      </StatsGrid>

      {/* Admin Modules Navigation Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {accessibleModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.to}
              to={mod.to}
              className={`group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${mod.colorClass.hoverBorder}`}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border ${mod.colorClass.bg} ${mod.colorClass.border} ${mod.colorClass.text} shadow-2xs transition-transform group-hover:scale-105`}
                  >
                    <Icon size={24} />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {mod.badgeText}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 transition-colors group-hover:text-emerald-600">
                  {mod.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {mod.description}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-1 text-xs font-bold text-slate-700 transition-colors group-hover:text-emerald-600">
                <span>{l('GoToManagement', 'Yönetime Git')}</span>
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
