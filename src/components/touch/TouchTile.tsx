import React from 'react';

export type TouchTileVariant = 'primary' | 'success' | 'warning' | 'danger' | 'purple' | 'neutral';

export interface TouchTileProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode | React.ComponentType<{ size?: number; className?: string }>;
  badgeCount?: number;
  badgeText?: string;
  variant?: TouchTileVariant;
  color?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

const VARIANT_COLORS: Record<TouchTileVariant, { color: string; bg: string }> = {
  primary: { color: '#0284C7', bg: 'rgba(2, 132, 199, 0.13)' },
  success: { color: '#059669', bg: 'rgba(5, 150, 105, 0.13)' },
  warning: { color: '#D97706', bg: 'rgba(217, 119, 6, 0.13)' },
  danger: { color: '#E11D48', bg: 'rgba(225, 29, 72, 0.13)' },
  purple: { color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.13)' },
  neutral: { color: '#475569', bg: 'rgba(71, 85, 105, 0.13)' },
};

export const TouchTile: React.FC<TouchTileProps> = ({
  title,
  subtitle,
  icon,
  badgeCount,
  badgeText,
  variant = 'primary',
  color,
  onClick,
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
}) => {
  const variantConfig = VARIANT_COLORS[variant] || VARIANT_COLORS.primary;
  const iconColor = color || variantConfig.color;
  const iconBg = color ? `${color}22` : variantConfig.bg;

  const displayBadge = badgeText || (typeof badgeCount === 'number' && badgeCount > 0 ? String(badgeCount) : null);

  const renderIcon = () => {
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComponent = icon as React.ComponentType<{ size?: number; className?: string }>;
    return <IconComponent size={28} />;
  };

  return (
    <button
      type="button"
      className={`touch-tile text-left w-full ${disabled ? 'opacity-45 cursor-not-allowed pointer-events-none' : ''} ${className}`}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-label={ariaLabel || `${title}${subtitle ? ` - ${subtitle}` : ''}`}
      data-testid="touch-tile"
    >
      {/* Sağ Üst Sayaç Rozeti */}
      {displayBadge && (
        <span
          className="absolute top-3 right-3 px-2 py-0.5 min-w-[22px] text-center text-xs font-bold text-white bg-rose-600 rounded-full shadow-sm"
          data-testid="touch-tile-badge"
        >
          {displayBadge}
        </span>
      )}

      {/* İkon Kutusu: Ana Rengin %13 Tonu */}
      <div className="flex items-start justify-between mb-2">
        <div
          className="w-13 h-13 rounded-xl flex items-center justify-center transition-colors"
          style={{ backgroundColor: iconBg, color: iconColor }}
          data-testid="touch-tile-icon-box"
        >
          {renderIcon()}
        </div>
      </div>

      {/* Başlık ve Alt Bilgi */}
      <div className="flex flex-col mt-auto pt-2 min-w-0">
        <span
          className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight truncate block"
          title={title}
          data-testid="touch-tile-title"
        >
          {title}
        </span>
        {subtitle && (
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1 truncate block">
            {subtitle}
          </span>
        )}
      </div>
    </button>
  );
};

export default TouchTile;
