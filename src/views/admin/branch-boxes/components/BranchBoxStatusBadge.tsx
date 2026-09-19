import React from 'react';
import {
  Clock,
  Radio,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
} from 'lucide-react';
import type { BranchBoxStatus } from '../../../../api/services/devices/branchBoxService';
import { normalizeBranchBoxStatus } from '../../../../api/services/devices/branchBoxService';
import { useLocalization } from '../../../../context/AbpContext';

interface BranchBoxStatusBadgeProps {
  status: BranchBoxStatus | string | number;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export const BranchBoxStatusBadge: React.FC<BranchBoxStatusBadgeProps> = ({
  status: rawStatus,
  size = 'md',
  showIcon = true,
}) => {
  const { l } = useLocalization();
  const status = normalizeBranchBoxStatus(rawStatus);

  let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let IconComponent = Clock;
  let label = l(`BranchBoxStatus_${status}`, status);
  let iconSpin = false;

  switch (status) {
    case 'Pending':
      badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      IconComponent = Clock;
      label = l('BranchBoxStatus_Pending', 'Kurulum Bekliyor');
      break;

    case 'Enrolled':
      badgeStyle = 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800';
      IconComponent = Radio;
      label = l('BranchBoxStatus_Enrolled', 'Bağlandı (Aktarıma Hazır)');
      break;

    case 'Syncing':
      badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
      IconComponent = RefreshCw;
      iconSpin = true;
      label = l('BranchBoxStatus_Syncing', 'Aktarım Sürüyor');
      break;

    case 'Ready':
      badgeStyle = 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800';
      IconComponent = CheckCircle2;
      label = l('BranchBoxStatus_Ready', 'Aktarım Tamamlandı (Hazır)');
      break;

    case 'Active':
      badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
      IconComponent = ShieldCheck;
      label = l('BranchBoxStatus_Active', 'Aktif (Yetkili)');
      break;

    case 'Failed':
      badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
      IconComponent = AlertTriangle;
      label = l('BranchBoxStatus_Failed', 'Aktarım Başarısız');
      break;

    case 'Revoked':
      badgeStyle = 'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
      IconComponent = AlertOctagon;
      label = l('BranchBoxStatus_Revoked', 'İptal Edildi (Yetki Yok)');
      break;

    case 'RecoveryRequired':
      badgeStyle = 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
      IconComponent = AlertOctagon;
      label = l('BranchBoxStatus_RecoveryRequired', 'Kurtarma Gerekli');
      break;

    default:
      badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';
      IconComponent = Clock;
      label = String(status);
      break;
  }

  const paddingClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span
      data-testid="branch-box-status-badge"
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${paddingClass} ${badgeStyle} shadow-2xs`}
    >
      {showIcon && (
        <IconComponent
          size={iconSize}
          className={`shrink-0 ${iconSpin ? 'animate-spin' : ''}`}
        />
      )}
      <span>{label}</span>
    </span>
  );
};

export default BranchBoxStatusBadge;
