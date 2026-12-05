import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, Clock } from 'lucide-react';

export type StatusType = 'active' | 'passive' | 'warning' | 'danger' | 'info' | 'pending';

export interface StatusBadgeProps {
  status?: StatusType | string;
  label?: string;
  showIcon?: boolean;
  size?: 'sm' | 'md';
  activeText?: string;
  passiveText?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status = 'active',
  label,
  showIcon = true,
  size = 'md',
  activeText,
  passiveText,
}) => {
  const normStatus = String(status).toLowerCase();

  let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';
  let IconComponent = Info;
  let defaultLabel = label || status;

  if (normStatus === 'active' || normStatus === 'true' || normStatus === 'aktif' || normStatus === 'satışta' || normStatus === 'completed') {
    badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    IconComponent = CheckCircle2;
    if (!label) defaultLabel = activeText || 'Aktif';
  } else if (normStatus === 'passive' || normStatus === 'false' || normStatus === 'pasif' || normStatus === 'satışa kapalı') {
    badgeStyle = 'bg-slate-100 text-slate-600 border-slate-200';
    IconComponent = XCircle;
    if (!label) defaultLabel = passiveText || 'Pasif';
  } else if (normStatus === 'warning' || normStatus === 'kritik' || normStatus === 'low_stock' || normStatus === 'azaldı') {
    badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200/80';
    IconComponent = AlertTriangle;
    if (!label) defaultLabel = 'Kritik';
  } else if (normStatus === 'danger' || normStatus === 'out_of_stock' || normStatus === 'tükendi' || normStatus === 'iptal') {
    badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200/80';
    IconComponent = XCircle;
    if (!label) defaultLabel = 'Tükendi';
  } else if (normStatus === 'pending' || normStatus === 'beklemede') {
    badgeStyle = 'bg-sky-50 text-sky-700 border-sky-200/80';
    IconComponent = Clock;
    if (!label) defaultLabel = 'Beklemede';
  }

  const paddingClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${paddingClass} ${badgeStyle} shadow-2xs`}
    >
      {showIcon && <IconComponent size={iconSize} className="shrink-0" />}
      <span>{defaultLabel}</span>
    </span>
  );
};

export default StatusBadge;
