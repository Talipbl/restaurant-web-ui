import React from 'react';
import {
  FileText,
  Play,
  Pause,
  AlertOctagon,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { BranchBoxRolloutStatus } from '../../../../api/services/devices/branchBoxRolloutTypes';

interface BranchBoxRolloutStatusBadgeProps {
  status: BranchBoxRolloutStatus | number;
  size?: 'sm' | 'md';
}

export const BranchBoxRolloutStatusBadge: React.FC<BranchBoxRolloutStatusBadgeProps> = ({
  status,
  size = 'md',
}) => {
  const { l } = useLocalization();

  let label = l('RolloutStatusDraft', 'Taslak');
  let colorClasses =
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let IconComponent = FileText;
  let pulse = false;

  switch (status) {
    case BranchBoxRolloutStatus.Draft:
      label = l('RolloutStatusDraft', 'Taslak');
      colorClasses =
        'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      IconComponent = FileText;
      break;
    case BranchBoxRolloutStatus.Running:
      label = l('RolloutStatusRunning', 'Dağıtılıyor');
      colorClasses =
        'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60';
      IconComponent = Play;
      pulse = true;
      break;
    case BranchBoxRolloutStatus.Paused:
      label = l('RolloutStatusPaused', 'Duraklatıldı');
      colorClasses =
        'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60';
      IconComponent = Pause;
      break;
    case BranchBoxRolloutStatus.Halted:
      label = l('RolloutStatusHalted', 'Durduruldu (Eşik)');
      colorClasses =
        'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60 font-semibold';
      IconComponent = AlertOctagon;
      break;
    case BranchBoxRolloutStatus.Completed:
      label = l('RolloutStatusCompleted', 'Tamamlandı');
      colorClasses =
        'bg-teal-50 text-teal-700 border-teal-300 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800/60';
      IconComponent = CheckCircle2;
      break;
    case BranchBoxRolloutStatus.Cancelled:
      label = l('RolloutStatusCancelled', 'İptal Edildi');
      colorClasses =
        'bg-slate-100 text-slate-500 border-slate-300 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700';
      IconComponent = XCircle;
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
      {pulse && (
        <span className="relative flex h-2 w-2 mr-0.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
      )}
      <IconComponent size={size === 'sm' ? 12 : 14} className="shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export default BranchBoxRolloutStatusBadge;
