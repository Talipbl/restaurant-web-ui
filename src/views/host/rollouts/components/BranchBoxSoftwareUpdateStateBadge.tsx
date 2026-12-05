import React from 'react';
import {
  Clock,
  DownloadCloud,
  ShieldCheck,
  CalendarClock,
  RefreshCw,
  CheckCircle2,
  Undo2,
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { BranchBoxSoftwareUpdateState } from '../../../../api/services/devices/branchBoxRolloutTypes';

interface BranchBoxSoftwareUpdateStateBadgeProps {
  state?: BranchBoxSoftwareUpdateState | number | null;
  size?: 'sm' | 'md';
}

export const BranchBoxSoftwareUpdateStateBadge: React.FC<BranchBoxSoftwareUpdateStateBadgeProps> = ({
  state,
  size = 'md',
}) => {
  const { l } = useLocalization();

  if (state === null || state === undefined) {
    return <span className="text-slate-400 text-xs">-</span>;
  }

  let label = l('UpdateStatePending', 'Bekliyor');
  let colorClasses =
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let IconComponent = Clock;
  let isSpinning = false;

  switch (state) {
    case BranchBoxSoftwareUpdateState.Pending:
      label = l('UpdateStatePending', 'Bekliyor');
      colorClasses =
        'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      IconComponent = Clock;
      break;
    case BranchBoxSoftwareUpdateState.Downloading:
      label = l('UpdateStateDownloading', 'İndiriliyor');
      colorClasses =
        'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800/60';
      IconComponent = DownloadCloud;
      break;
    case BranchBoxSoftwareUpdateState.Validating:
      label = l('UpdateStateValidating', 'Doğrulanıyor');
      colorClasses =
        'bg-indigo-50 text-indigo-700 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800/60';
      IconComponent = ShieldCheck;
      break;
    case BranchBoxSoftwareUpdateState.Scheduled:
      label = l('UpdateStateScheduled', 'Bakım Penceresi Bekleniyor');
      colorClasses =
        'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60';
      IconComponent = CalendarClock;
      break;
    case BranchBoxSoftwareUpdateState.Applying:
      label = l('UpdateStateApplying', 'Uygulanıyor');
      colorClasses =
        'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800/60 font-semibold';
      IconComponent = RefreshCw;
      isSpinning = true;
      break;
    case BranchBoxSoftwareUpdateState.Healthy:
      label = l('UpdateStateHealthy', 'Sağlıklı');
      colorClasses =
        'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60';
      IconComponent = CheckCircle2;
      break;
    case BranchBoxSoftwareUpdateState.RolledBack:
      label = l('UpdateStateRolledBack', 'Geri Alındı');
      colorClasses =
        'bg-orange-50 text-orange-700 border-orange-300 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-800/60 font-medium';
      IconComponent = Undo2;
      break;
    case BranchBoxSoftwareUpdateState.Failed:
      label = l('UpdateStateFailed', 'Başarısız');
      colorClasses =
        'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60 font-semibold';
      IconComponent = AlertTriangle;
      break;
    case BranchBoxSoftwareUpdateState.Blocked:
      label = l('UpdateStateBlocked', 'Engellendi');
      colorClasses =
        'bg-red-100 text-red-800 border-red-400 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800 font-bold';
      IconComponent = ShieldAlert;
      break;
    default:
      label = String(state);
      IconComponent = HelpCircle;
      break;
  }

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-1 text-xs gap-1.5 font-medium';

  return (
    <span
      className={`inline-flex items-center rounded-full border shadow-2xs ${colorClasses} ${sizeClasses}`}
    >
      <IconComponent
        size={size === 'sm' ? 12 : 14}
        className={`shrink-0 ${isSpinning ? 'animate-spin' : ''}`}
      />
      <span>{label}</span>
    </span>
  );
};

export default BranchBoxSoftwareUpdateStateBadge;
