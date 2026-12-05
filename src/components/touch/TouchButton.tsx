import React from 'react';

export type TouchButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type TouchButtonSize = 'md' | 'lg';

export interface TouchButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TouchButtonVariant;
  size?: TouchButtonSize;
  icon?: React.ReactNode | React.ComponentType<{ size?: number; className?: string }>;
  iconPosition?: 'left' | 'right';
  badge?: string | number;
  badgeCount?: number;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<TouchButtonVariant, string> = {
  primary:
    'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-sm',
  secondary:
    'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-xs',
  danger:
    'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-900/40',
  ghost:
    'bg-transparent text-slate-700 dark:text-slate-300 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800',
};

export const TouchButton = React.forwardRef<HTMLButtonElement, TouchButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      icon,
      iconPosition = 'left',
      badge,
      badgeCount,
      fullWidth = false,
      children,
      disabled = false,
      className = '',
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const sizeClass = size === 'lg' ? 'touch-btn-lg' : 'touch-btn-md';
    const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary;
    const widthClass = fullWidth ? 'w-full' : '';

    const iconSize = size === 'lg' ? 24 : 20;

    const renderIcon = () => {
      if (!icon) return null;
      if (React.isValidElement(icon)) {
        return <span className="inline-flex shrink-0">{icon}</span>;
      }
      const IconComponent = icon as React.ComponentType<{ size?: number; className?: string }>;
      return (
        <span className="inline-flex shrink-0">
          <IconComponent size={iconSize} />
        </span>
      );
    };

    const displayBadge = badge ?? (typeof badgeCount === 'number' && badgeCount > 0 ? `(${badgeCount})` : null);

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        className={`touch-btn ${sizeClass} ${variantClass} ${widthClass} ${className}`}
        data-testid="touch-btn"
        {...rest}
      >
        {iconPosition === 'left' && renderIcon()}
        {children && <span>{children}</span>}
        {displayBadge !== null && displayBadge !== undefined && (
          <span className="inline-block text-sm opacity-90 font-bold ml-1" data-testid="touch-btn-badge">
            {displayBadge}
          </span>
        )}
        {iconPosition === 'right' && renderIcon()}
      </button>
    );
  }
);

TouchButton.displayName = 'TouchButton';

export default TouchButton;
