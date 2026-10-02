import React from 'react';
import { Sparkles, Globe, Flame } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { BranchBoxRing } from '../../../../api/services/devices/branchBoxRolloutTypes';

interface BranchBoxRingBadgeProps {
  ring?: BranchBoxRing | number | null;
  size?: 'sm' | 'md';
  onClick?: () => void;
  interactive?: boolean;
}

export const BranchBoxRingBadge: React.FC<BranchBoxRingBadgeProps> = ({
  ring,
  size = 'md',
  onClick,
  interactive = false,
}) => {
  const { l } = useLocalization();

  let label = l('RingGeneral', 'Genel');
  let colorClasses =
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let IconComponent = Globe;

  switch (ring) {
    case BranchBoxRing.Canary:
      label = l('RingCanary', 'Kanarya');
      colorClasses =
        'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60';
      IconComponent = Flame;
      break;
    case BranchBoxRing.Early:
      label = l('RingEarly', 'Erken');
      colorClasses =
        'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800/60';
      IconComponent = Sparkles;
      break;
    case BranchBoxRing.General:
    default:
      label = l('RingGeneral', 'Genel');
      colorClasses =
        'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      IconComponent = Globe;
      break;
  }

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-1 text-xs gap-1.5 font-medium';

  const interactiveClasses = interactive
    ? 'cursor-pointer hover:opacity-80 active:scale-95 transition-all'
    : '';

  return (
    <span
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`inline-flex items-center rounded-full border shadow-2xs font-medium tracking-wide ${colorClasses} ${sizeClasses} ${interactiveClasses}`}
      title={interactive ? l('ChangeRing', 'Halka Değiştir') : undefined}
    >
      <IconComponent size={size === 'sm' ? 12 : 14} className="shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export default BranchBoxRingBadge;
