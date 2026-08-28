import React, { useId } from "react";
import { AlertTriangle, Info, Trash2, Loader2, X } from "lucide-react";
import { useLocalization } from "../../context/AbpContext";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose?: () => void;
  onCancel?: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  message?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
  loading?: boolean;
  isLoading?: boolean;
  hideConfirm?: boolean;
  confirmDisabled?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onCancel,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  confirmLabel,
  cancelLabel,
  variant = "danger",
  loading = false,
  isLoading,
  hideConfirm = false,
  confirmDisabled = false,
}) => {
  const { l } = useLocalization();
  const titleId = useId();

  if (!isOpen) return null;
  const resolvedLoading = isLoading ?? loading;
  const close = onClose ?? onCancel ?? (() => undefined);

  const handleConfirm = async () => {
    if (resolvedLoading) return;
    await onConfirm();
  };

  const defaultTitle =
    variant === "danger"
      ? l("ConfirmDeleteTitle", "Silme İşlemini Onaylayın", "Shared")
      : l("ConfirmTitle", "İşlemi Onaylayın", "Shared");

  const defaultConfirmText =
    confirmText ||
    confirmLabel ||
    (variant === "danger"
      ? l("Delete", "Evet, Sil", "Shared")
      : l("Confirm", "Onayla", "Shared"));

  const defaultCancelText =
    cancelText || cancelLabel || l("Cancel", "Vazgeç", "Shared");

  const iconVariants = {
    danger: {
      icon: Trash2,
      bg: "bg-rose-100",
      border: "border-rose-200",
      color: "text-rose-600",
      btnClass: "bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/20",
    },
    warning: {
      icon: AlertTriangle,
      bg: "bg-amber-100",
      border: "border-amber-200",
      color: "text-amber-600",
      btnClass: "bg-amber-600 hover:bg-amber-700 focus:ring-amber-500/20",
    },
    info: {
      icon: Info,
      bg: "bg-sky-100",
      border: "border-sky-200",
      color: "text-sky-600",
      btnClass: "bg-sky-600 hover:bg-sky-700 focus:ring-sky-500/20",
    },
  };

  const currentVariant = iconVariants[variant] || iconVariants.info;
  const Icon = currentVariant.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={resolvedLoading ? undefined : close}
      />

      {/* Dialog box */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 z-10 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${currentVariant.bg} ${currentVariant.border} ${currentVariant.color}`}
          >
            <Icon size={24} />
          </div>

          <div className="flex-1 min-w-0">
            <h3 id={titleId} className="text-base font-bold text-slate-900 leading-6">
              {title || defaultTitle}
            </h3>
            <div className="mt-2 text-sm text-slate-600 leading-relaxed">
              {message ||
                l(
                  "ConfirmMessage",
                  "Bu işlemi gerçekleştirmek istediğinize emin misiniz?",
                )}
            </div>
          </div>

          {!resolvedLoading && (
            <button
              type="button"
              onClick={close}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              title={l("Close", "Kapat")}
              aria-label={l("Close", "Kapat")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={close}
            disabled={resolvedLoading}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {defaultCancelText}
          </button>
          {!hideConfirm && (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={resolvedLoading || confirmDisabled}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold shadow-xs transition-colors focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${currentVariant.btnClass}`}
            >
              {resolvedLoading && (
                <Loader2 size={16} className="animate-spin" />
              )}
              <span>{defaultConfirmText}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
