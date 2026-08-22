import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  Send,
  Truck,
  XCircle,
  Lock,
  Plus,
  Trash2,
  Edit2,
  Calendar,
  DollarSign,
  AlertCircle,
  FileText,
  Loader2,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  PackageCheck,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import Drawer from '../../../components/common/Drawer';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Toast from '../../../components/common/Toast';
import PurchaseOrderLineFormDrawer from './PurchaseOrderLineFormDrawer';
import {
  purchaseOrderService,
  ingredientService,
  PURCHASE_ORDER_STATUS,
  PURCHASE_ORDER_STATUS_CONFIG,
  type PurchaseOrderDto,
  type PurchaseOrderLineDto,
  type PurchaseOrderLineInput,
  type IngredientDto,
  type PurchaseOrderTransitionAction,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import queryClient from '../../../api/queryClient';

interface PurchaseOrderDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string | null;
  onOrderUpdated: (order: PurchaseOrderDto) => void;
  onOrderDeleted?: (orderId: string) => void;
}

const TIMELINE_STEPS = [
  { status: PURCHASE_ORDER_STATUS.Draft, label: 'Taslak' },
  { status: PURCHASE_ORDER_STATUS.PendingApproval, label: 'Onay Bekliyor' },
  { status: PURCHASE_ORDER_STATUS.Approved, label: 'Onaylandı' },
  { status: PURCHASE_ORDER_STATUS.Sent, label: 'Gönderildi' },
  { status: PURCHASE_ORDER_STATUS.Closed, label: 'Kapatıldı' },
];

export const PurchaseOrderDetailDrawer: React.FC<PurchaseOrderDetailDrawerProps> = ({
  isOpen,
  onClose,
  orderId,
  onOrderUpdated,
  onOrderDeleted,
}) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [order, setOrder] = useState<PurchaseOrderDto | null>(null);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Header Editing
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [headerOrderDate, setHeaderOrderDate] = useState('');
  const [headerDeliveryDate, setHeaderDeliveryDate] = useState('');
  const [headerCurrency, setHeaderCurrency] = useState('TRY');
  const [headerNotes, setHeaderNotes] = useState('');

  // Line Form Drawer
  const [isLineDrawerOpen, setIsLineDrawerOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState<PurchaseOrderLineDto | null>(null);

  // Transition & Delete Confirmations
  const [confirmTransition, setConfirmTransition] = useState<{
    action: PurchaseOrderTransitionAction;
    title: string;
    message: string;
    confirmText: string;
    variant: 'danger' | 'warning' | 'info';
  } | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [lineIdToDelete, setLineIdToDelete] = useState<number | null>(null);

  // Load order details and ingredients
  const loadOrder = useCallback(async () => {
    if (!orderId) return;

    setLoading(true);
    try {
      const [data, ingRes] = await Promise.all([
        purchaseOrderService.get(orderId),
        ingredientService.getList({ isActive: true, maxResultCount: 500 }),
      ]);
      setOrder(data);
      setIngredients(ingRes.items || []);
      setHeaderOrderDate(data.orderDate ? data.orderDate.slice(0, 10) : '');
      setHeaderDeliveryDate(data.expectedDeliveryDate ? data.expectedDeliveryDate.slice(0, 10) : '');
      setHeaderCurrency(data.currency || 'TRY');
      setHeaderNotes(data.notes || '');
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sipariş detayları yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (isOpen && orderId) {
      loadOrder();
      setIsEditingHeader(false);
    } else {
      setOrder(null);
    }
  }, [isOpen, orderId, loadOrder]);

  if (!isOpen || !orderId) return null;

  const isDraft = order?.status === PURCHASE_ORDER_STATUS.Draft;
  const isPendingApproval = order?.status === PURCHASE_ORDER_STATUS.PendingApproval;
  const isApproved = order?.status === PURCHASE_ORDER_STATUS.Approved;
  const isSent = order?.status === PURCHASE_ORDER_STATUS.Sent;
  const isClosed = order?.status === PURCHASE_ORDER_STATUS.Closed;
  const isCancelled = order?.status === PURCHASE_ORDER_STATUS.Cancelled;

  const statusConfig = order ? PURCHASE_ORDER_STATUS_CONFIG[order.status] : null;

  // Header Save
  const handleSaveHeader = async () => {
    if (!order) return;
    setActionLoading(true);
    try {
      const updated = await purchaseOrderService.updateHeader(order.id, {
        orderDate: headerOrderDate,
        expectedDeliveryDate: headerDeliveryDate || null,
        currency: headerCurrency,
        notes: headerNotes.trim() || null,
      });
      setOrder(updated);
      onOrderUpdated(updated);
      setIsEditingHeader(false);
      setToast({ message: 'Sipariş başlığı başarıyla güncellendi.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Başlık güncellenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Line Add / Edit
  const handleLineSubmit = async (input: PurchaseOrderLineInput) => {
    if (!order) return;
    if (selectedLine) {
      // Update
      const updated = await purchaseOrderService.updateLine(order.id, selectedLine.id, {
        quantity: input.quantity,
        purchaseUnitCode: input.purchaseUnitCode,
        unitPrice: input.unitPrice,
        taxRate: input.taxRate,
      });
      setOrder(updated);
      onOrderUpdated(updated);
      setToast({ message: 'Sipariş kalemi güncellendi.', type: 'success' });
    } else {
      // Add
      const updated = await purchaseOrderService.addLine(order.id, input);
      setOrder(updated);
      onOrderUpdated(updated);
      setToast({ message: 'Yeni kalem siparişe eklendi.', type: 'success' });
    }
  };

  // Line Delete
  const handleConfirmDeleteLine = async () => {
    if (!order || lineIdToDelete == null) return;
    setActionLoading(true);
    try {
      const updated = await purchaseOrderService.removeLine(order.id, lineIdToDelete);
      setOrder(updated);
      onOrderUpdated(updated);
      setLineIdToDelete(null);
      setToast({ message: 'Kalem siparişten silindi.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Kalem silinemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Transition Execution
  const handleExecuteTransition = async () => {
    if (!order || !confirmTransition) return;
    setActionLoading(true);
    try {
      const updated = await purchaseOrderService.transition(order.id, confirmTransition.action);
      setOrder(updated);
      onOrderUpdated(updated);
      setConfirmTransition(null);
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      setToast({
        message: `Sipariş durumu "${PURCHASE_ORDER_STATUS_CONFIG[updated.status]?.label}" olarak güncellendi.`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Durum geçişi başarısız.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Order Delete (Only Draft)
  const handleExecuteDeleteOrder = async () => {
    if (!order) return;
    setActionLoading(true);
    try {
      await purchaseOrderService.delete(order.id);
      onOrderDeleted?.(order.id);
      setIsDeleteConfirmOpen(false);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sipariş silinemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Navigation to Goods Receipt
  const handleNavigateToGoodsReceipt = () => {
    onClose();
    navigate({
      to: '/goods-receipts/new' as any,
      search: { purchaseOrderId: order?.id } as any,
    });
  };

  const footer = (
    <div className="flex items-center justify-between gap-3 w-full flex-wrap">
      <div className="flex items-center gap-2">
        {isDraft && (
          <button
            type="button"
            onClick={() => setIsDeleteConfirmOpen(true)}
            disabled={actionLoading}
            className="btn btn-danger text-xs"
          >
            <Trash2 size={14} />
            <span>{l('DeleteOrder', 'Siparişi Sil')}</span>
          </button>
        )}

        {!isClosed && !isCancelled && !isDraft && (
          <button
            type="button"
            onClick={() =>
              setConfirmTransition({
                action: 'cancel',
                title: 'Siparişi İptal Et',
                message: 'Bu satın alma siparişi iptal edilecektir. Bu işlem geri alınamaz. Emin misiniz?',
                confirmText: 'Evet, İptal Et',
                variant: 'danger',
              })
            }
            disabled={actionLoading}
            className="btn btn-secondary text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            <XCircle size={14} />
            <span>{l('CancelAction', 'İptal Et')}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={actionLoading}
          className="btn btn-secondary"
        >
          Kapat
        </button>

        {/* State Transition Action Buttons */}
        {isDraft && (
          <button
            type="button"
            onClick={() =>
              setConfirmTransition({
                action: 'submit-for-approval',
                title: 'Onaya Gönder',
                message:
                  'Taslak sipariş onay sürecine iletilecektir. Onaya gönderildiğinde başlık ve satır değişiklikleri kilitlenecektir.',
                confirmText: 'Onaya Gönder',
                variant: 'info',
              })
            }
            disabled={actionLoading || (order?.lines?.length || 0) === 0}
            className="btn btn-primary"
          >
            <Send size={15} />
            <span>{l('SendForApproval', 'Onaya Gönder')}</span>
          </button>
        )}

        {isPendingApproval && (
          <>
            <button
              type="button"
              onClick={() =>
                setConfirmTransition({
                  action: 'revert-to-draft',
                  title: 'Taslağa Geri Al',
                  message: 'Sipariş tekrar düzenlenebilir taslak durumuna geri çekilecektir.',
                  confirmText: 'Taslağa Al',
                  variant: 'warning',
                })
              }
              disabled={actionLoading}
              className="btn btn-secondary"
            >
              <span>{l('RevertToDraft', 'Taslağa Geri Al')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmTransition({
                  action: 'approve',
                  title: 'Siparişi Onayla',
                  message: 'Bu satın alma siparişi onaylanacaktır.',
                  confirmText: 'Onayla',
                  variant: 'info',
                })
              }
              disabled={actionLoading}
              className="btn btn-primary bg-sky-600 hover:bg-sky-500"
            >
              <CheckCircle2 size={15} />
              <span>{l('ConfirmOrder', 'Siparişi Onayla')}</span>
            </button>
          </>
        )}

        {isApproved && (
          <button
            type="button"
            onClick={() =>
              setConfirmTransition({
                action: 'mark-as-sent',
                title: 'Gönderildi Olarak İşaretle',
                message:
                  'Sipariş tedarikçiye iletildi olarak işaretlenecek ve mal kabul işlemlerine açılacaktır.',
                confirmText: 'Gönderildi İşaretle',
                variant: 'info',
              })
            }
            disabled={actionLoading}
            className="btn btn-primary bg-emerald-600 hover:bg-emerald-500"
          >
            <Send size={15} />
            <span>{l('MarkAsSent', 'Gönderildi Olarak İşaretle')}</span>
          </button>
        )}

        {isSent && (
          <>
            <button
              type="button"
              onClick={() =>
                setConfirmTransition({
                  action: 'close',
                  title: 'Siparişi Kapat',
                  message:
                    'Sipariş teslimatı tamamlanmış olarak arşivlenecek ve kapatılacaktır.',
                  confirmText: 'Siparişi Kapat',
                  variant: 'info',
                })
              }
              disabled={actionLoading}
              className="btn btn-secondary"
            >
              <Check size={14} />
              <span>{l('CloseOrderAction', 'Siparişi Kapat')}</span>
            </button>

            <button
              type="button"
              onClick={handleNavigateToGoodsReceipt}
              className="btn btn-primary bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-600/20"
            >
              <Truck size={16} />
              <span>Mal Kabul Yap</span>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={order?.orderNumber || 'Sipariş Detayı'}
        subtitle={order?.supplierTitle ? `Tedarikçi: ${order.supplierTitle}` : undefined}
        icon={ShoppingBag}
        placement="right"
        widthClass="max-w-4xl"
        footer={footer}
      >
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium">{l('LoadingOrderData', 'Sipariş verileri yükleniyor...')}</p>
          </div>
        ) : !order ? (
          <div className="p-8 text-center text-slate-500">{l('OrderNotFoundNotice', 'Sipariş bulunamadı.')}</div>
        ) : (
          <div className="space-y-6">
            {/* Toast Notification */}
            {toast && (
              <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
            )}

            {/* 1. Status Stepper / Timeline */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Sipariş Durumu & Yaşam Döngüsü
                </span>
                {statusConfig && (
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusConfig.bgClass} ${statusConfig.textClass} ${statusConfig.borderClass}`}
                  >
                    {statusConfig.label}
                  </span>
                )}
              </div>

              {isCancelled ? (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{l('OrderCancelledReadOnly', 'Bu sipariş iptal edilmiştir. Tüm işlemler salt-okunurdur.')}</span>
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1 pt-1">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const isPassed = order.status >= step.status;
                    const isCurrent = order.status === step.status;

                    return (
                      <div key={step.status} className="relative flex flex-col items-center text-center">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                            isCurrent
                              ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-xs'
                              : isPassed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {isPassed ? <Check size={13} strokeWidth={3} /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] mt-1.5 font-semibold ${
                            isCurrent
                              ? 'text-emerald-800 font-bold'
                              : isPassed
                              ? 'text-slate-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Goods Receipt CTA Banner (When Status is Sent) */}
            {isSent && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Truck size={20} />
                  </div>
                  <div>
                    <span className="font-bold block text-sm">{l('OrderReadyForGoodsReceipt', 'Sipariş Mal Kabule Hazır')}</span>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Tedarikçiden ulaşan teslimatları kaydetmek için mal kabul girişi başlatabilirsiniz.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNavigateToGoodsReceipt}
                  className="btn btn-primary bg-emerald-600 hover:bg-emerald-500 shrink-0 text-xs shadow-sm"
                >
                  <PackageCheck size={15} />
                  <span>{l('EnterGoodsReceipt', 'Mal Kabul Girişi Yap')}</span>
                </button>
              </div>
            )}

            {/* 3. Header Information Card */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="text-emerald-600" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Başlık ve Teslimat Bilgileri
                  </span>
                </div>
                {isDraft && !isEditingHeader && (
                  <button
                    type="button"
                    onClick={() => setIsEditingHeader(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    <Edit2 size={12} />
                    <span>{l('Edit', 'Düzenle')}</span>
                  </button>
                )}
              </div>

              {isEditingHeader ? (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Sipariş Tarihi
                      </label>
                      <input
                        type="date"
                        value={headerOrderDate}
                        onChange={(e) => setHeaderOrderDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Beklenen Teslim Tarihi
                      </label>
                      <input
                        type="date"
                        value={headerDeliveryDate}
                        onChange={(e) => setHeaderDeliveryDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Para Birimi
                      </label>
                      <select
                        value={headerCurrency}
                        onChange={(e) => setHeaderCurrency(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="TRY">TRY (₺)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sipariş Notları
                    </label>
                    <textarea
                      rows={2}
                      value={headerNotes}
                      onChange={(e) => setHeaderNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingHeader(false)}
                      disabled={actionLoading}
                      className="btn btn-secondary text-xs"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveHeader}
                      disabled={actionLoading}
                      className="btn btn-primary text-xs"
                    >
                      <span>{l('SaveTitle', 'Başlığı Kaydet')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">{l('Supplier', 'Tedarikçi:')}</span>
                    <strong className="text-slate-900 font-bold block truncate mt-0.5">
                      {order.supplierTitle}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">{l('OrderDateLabel', 'Sipariş Tarihi:')}</span>
                    <strong className="text-slate-900 font-semibold block mt-0.5">
                      {order.orderDate ? new Date(order.orderDate).toLocaleDateString('tr-TR') : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Beklenen Teslim:</span>
                    <strong className="text-slate-900 font-semibold block mt-0.5">
                      {order.expectedDeliveryDate
                        ? new Date(order.expectedDeliveryDate).toLocaleDateString('tr-TR')
                        : 'Belirtilmedi'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Para Birimi:</span>
                    <strong className="text-emerald-700 font-bold block mt-0.5">
                      {order.currency}
                    </strong>
                  </div>
                  {order.notes && (
                    <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-100">
                      <span className="text-slate-400 block text-[11px]">Notlar:</span>
                      <p className="text-slate-700 text-xs mt-0.5 italic">{order.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Order Lines Section */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <PackageCheck size={15} className="text-emerald-600" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Sipariş Kalemleri ({order.lines?.length || 0})
                  </span>
                </div>

                {isDraft ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLine(null);
                      setIsLineDrawerOpen(true);
                    }}
                    className="btn btn-primary text-xs"
                  >
                    <Plus size={14} />
                    <span>Kalem Ekle</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
                    <Lock size={11} />
                    <span>Salt-Okunur</span>
                  </span>
                )}
              </div>

              {(!order.lines || order.lines.length === 0) ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <p className="text-xs">{l('NoLinesInOrderYet', 'Bu siparişte henüz kalem bulunmamaktadır.')}</p>
                  {isDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLine(null);
                        setIsLineDrawerOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline"
                    >
                      <Plus size={12} />
                      <span>{l('AddFirstItem', 'İlk kalemi ekleyin')}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">Malzeme</th>
                        <th className="px-3 py-2.5 text-right">Miktar</th>
                        <th className="px-3 py-2.5 text-right">Birim Fiyat</th>
                        <th className="px-3 py-2.5 text-center">KDV</th>
                        <th className="px-3 py-2.5 text-right">Net Tutar</th>
                        <th className="px-3 py-2.5 text-right">Toplam</th>
                        <th className="px-3 py-2.5 text-center">Teslimat</th>
                        {isDraft && <th className="px-3 py-2.5 text-right w-20">Aksiyon</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.lines.map(item => (
                        <tr key={item.id} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-slate-900 block">{item.ingredientName}</span>
                            {item.ingredientCode && (
                              <span className="font-mono text-[10px] text-slate-400 block">
                                {item.ingredientCode}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {item.quantity} {item.purchaseUnitCode}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-700">
                            {(item.unitPrice ?? 0).toFixed(2)} {order.currency}
                          </td>
                          <td className="px-3 py-2.5 text-center text-slate-500 font-mono">
                            %{item.taxRate}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-700">
                            {(item.lineNetAmount ?? 0).toFixed(2)} {order.currency}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                            {(item.lineTotalAmount ?? 0).toFixed(2)} {order.currency}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.receivedQuantity >= item.quantity
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.receivedQuantity > 0
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {item.receivedQuantity} / {item.quantity}
                            </span>
                          </td>
                          {isDraft && (
                            <td className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedLine(item);
                                    setIsLineDrawerOpen(true);
                                  }}
                                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  title={l('Edit', 'Düzenle')}
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLineIdToDelete(item.id)}
                                  className="p-1 rounded-md text-rose-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Sil"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Totals Summary */}
              {order.lines && order.lines.length > 0 && (
                <div className="pt-3 border-t border-slate-200 flex justify-end">
                  <div className="w-64 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center justify-between">
                      <span>Ara Toplam (Net):</span>
                      <strong className="text-slate-900">
                        {order.totalNetAmount.toFixed(2)} {order.currency}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Toplam KDV:</span>
                      <strong className="text-slate-900">
                        {order.totalTaxAmount.toFixed(2)} {order.currency}
                      </strong>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
                      <span className="font-bold text-slate-900">Genel Toplam:</span>
                      <strong className="font-black text-emerald-700 text-base">
                        {order.totalAmount.toFixed(2)} {order.currency}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Line Add/Edit Drawer */}
      {order && (
        <PurchaseOrderLineFormDrawer
          isOpen={isLineDrawerOpen}
          onClose={() => {
            setIsLineDrawerOpen(false);
            setSelectedLine(null);
          }}
          mode={selectedLine ? 'edit' : 'create'}
          supplierId={order.supplierId}
          supplierTitle={order.supplierTitle}
          currency={order.currency}
          line={selectedLine}
          ingredients={ingredients}
          onSubmit={handleLineSubmit}
        />
      )}

      {/* Transition Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmTransition)}
        title={confirmTransition?.title || 'Onay'}
        message={confirmTransition?.message || ''}
        confirmText={confirmTransition?.confirmText || 'Onayla'}
        cancelText="Vazgeç"
        variant={confirmTransition?.variant || 'info'}
        loading={actionLoading}
        onConfirm={handleExecuteTransition}
        onClose={() => setConfirmTransition(null)}
      />

      {/* Delete Order Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteConfirmOpen}
        title={l('DeleteDraftOrder', 'Taslak Siparişi Sil')}
        message="Bu taslak satın alma siparişi ve tüm kalemleri kalıcı olarak silinecektir. Bu işlem geri alınamaz."
        confirmText="Evet, Siparişi Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleExecuteDeleteOrder}
        onClose={() => setIsDeleteConfirmOpen(false)}
      />

      {/* Delete Line Confirmation Dialog */}
      <ConfirmDialog
        isOpen={lineIdToDelete != null}
        title="Kalemi Sil"
        message="Bu malzeme kalemi siparişten kaldırılacaktır. Onaylıyor musunuz?"
        confirmText="Evet, Kalemi Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmDeleteLine}
        onClose={() => setLineIdToDelete(null)}
      />
    </>
  );
};

export default PurchaseOrderDetailDrawer;
