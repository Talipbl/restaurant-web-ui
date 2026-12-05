import React from 'react';
import { Button, type ButtonProps } from '../ui/button';
import { Edit2, Trash2, Power, Layers, Eye, MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface TableActionButtonProps extends Omit<ButtonProps, 'children'> {
  actionType?: 'edit' | 'delete' | 'toggle' | 'details' | 'view' | 'custom';
  icon?: React.ReactNode;
  label?: string;
}

/**
 * Standardized Row Action Button for Data Tables (Approach A: Soft-Filled)
 * Standardizes sizes (icon-sm / 32x32px), rounded corners (rounded-lg), and soft pastel theme colors.
 */
export const TableActionButton = React.forwardRef<HTMLButtonElement, TableActionButtonProps>(
  ({ actionType = 'custom', icon, label, title, variant, size = 'icon-sm', className, ...props }, ref) => {
    let resolvedVariant: ButtonProps['variant'] = variant;
    let defaultIcon: React.ReactNode = icon;
    let defaultTitle = title || label;

    switch (actionType) {
      case 'edit':
        resolvedVariant = resolvedVariant || 'soft-blue';
        defaultIcon = defaultIcon || <Edit2 className="w-4 h-4" />;
        defaultTitle = defaultTitle || 'Düzenle';
        break;
      case 'delete':
        resolvedVariant = resolvedVariant || 'soft-rose';
        defaultIcon = defaultIcon || <Trash2 className="w-4 h-4" />;
        defaultTitle = defaultTitle || 'Sil';
        break;
      case 'toggle':
        resolvedVariant = resolvedVariant || 'soft-amber';
        defaultIcon = defaultIcon || <Power className="w-4 h-4" />;
        defaultTitle = defaultTitle || 'Durum Değiştir';
        break;
      case 'details':
        resolvedVariant = resolvedVariant || 'soft-slate';
        defaultIcon = defaultIcon || <Layers className="w-4 h-4" />;
        defaultTitle = defaultTitle || 'Detaylar / Varyantlar';
        break;
      case 'view':
        resolvedVariant = resolvedVariant || 'soft-slate';
        defaultIcon = defaultIcon || <Eye className="w-4 h-4" />;
        defaultTitle = defaultTitle || 'Görüntüle';
        break;
      default:
        resolvedVariant = resolvedVariant || 'soft-slate';
        defaultIcon = defaultIcon || <MoreHorizontal className="w-4 h-4" />;
        break;
    }

    return (
      <Button
        ref={ref}
        type="button"
        variant={resolvedVariant}
        size={size}
        title={defaultTitle}
        aria-label={defaultTitle}
        className={cn('shrink-0', className)}
        {...props}
      >
        {defaultIcon}
      </Button>
    );
  }
);

TableActionButton.displayName = 'TableActionButton';
