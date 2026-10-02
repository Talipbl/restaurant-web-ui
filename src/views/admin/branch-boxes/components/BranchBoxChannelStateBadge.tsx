import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  HelpCircle,
  TrendingUp,
  ShieldAlert,
  RotateCcw,
  MinusCircle,
} from 'lucide-react';
import {
  BranchBoxChannelState,
  CHANNEL_STATE_NAMES,
} from '../../../../api/services/devices/branchBoxChannelHealthTypes';
import { useLocalization } from '../../../../context/AbpContext';

interface BranchBoxChannelStateBadgeProps {
  state: BranchBoxChannelState | number;
  isDisabled?: boolean;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export const BranchBoxChannelStateBadge: React.FC<BranchBoxChannelStateBadgeProps> = ({
  state: rawState,
  isDisabled = false,
  size = 'md',
  showIcon = true,
}) => {
  const { l } = useLocalization();

  if (isDisabled) {
    const padding = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
    return (
      <span
        data-testid="channel-state-badge-disabled"
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${padding} bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 shadow-2xs`}
      >
        {showIcon && <MinusCircle size={size === 'sm' ? 12 : 14} className="shrink-0" />}
        <span>{l('ChannelDisabledInTenant', 'Kiracıda Kapalı')}</span>
      </span>
    );
  }

  const numState = Number(rawState);
  const stateKey = CHANNEL_STATE_NAMES[numState] || 'Unknown';

  let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let IconComponent = HelpCircle;
  let label = l(`Enum:BranchBoxChannelState.${stateKey}`, stateKey);

  switch (numState) {
    case BranchBoxChannelState.Healthy: // 5
      badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
      IconComponent = CheckCircle2;
      label = l('Enum:BranchBoxChannelState.Healthy', 'Sağlıklı');
      break;

    case BranchBoxChannelState.CatchingUp: // 4
      badgeStyle = 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800';
      IconComponent = TrendingUp;
      label = l('Enum:BranchBoxChannelState.CatchingUp', 'Yetişiyor');
      break;

    case BranchBoxChannelState.Stale: // 3
      badgeStyle = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
      IconComponent = Clock;
      label = l('Enum:BranchBoxChannelState.Stale', 'Bayat');
      break;

    case BranchBoxChannelState.Failed: // 2
      badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
      IconComponent = AlertTriangle;
      label = l('Enum:BranchBoxChannelState.Failed', 'Hatalı');
      break;

    case BranchBoxChannelState.Blocked: // 1
      badgeStyle = 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800';
      IconComponent = ShieldAlert;
      label = l('Enum:BranchBoxChannelState.Blocked', 'Müdahale Gerekiyor');
      break;

    case BranchBoxChannelState.Unknown: // 0
    default:
      badgeStyle = 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
      IconComponent = HelpCircle;
      label = l('Enum:BranchBoxChannelState.Unknown', 'Bilinmiyor');
      break;
  }

  const paddingClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span
      data-testid="channel-state-badge"
      data-state={stateKey}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${paddingClass} ${badgeStyle} shadow-2xs`}
    >
      {showIcon && <IconComponent size={iconSize} className="shrink-0" />}
      <span>{label}</span>
    </span>
  );
};

export const FullResyncRequiredBadge: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'sm' }) => {
  const { l } = useLocalization();
  const padding = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';

  return (
    <span
      data-testid="full-resync-required-badge"
      className={`inline-flex items-center gap-1 rounded-full font-bold border ${padding} bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800 shadow-2xs animate-pulse`}
      title={l('FullResyncRequiredTooltip', 'Tam yeniden eşitleme gerekiyor.')}
    >
      <RotateCcw size={size === 'sm' ? 11 : 13} className="shrink-0" />
      <span>{l('FullResyncRequired', 'Tam Eşitleme Gerekli')}</span>
    </span>
  );
};

export default BranchBoxChannelStateBadge;
