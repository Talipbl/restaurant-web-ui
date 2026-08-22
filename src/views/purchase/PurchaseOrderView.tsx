import { useLocalization } from '../../context/AbpContext';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingBag,
  Plus,
  Truck,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
  FileText,
  DollarSign,
  ChevronRight,
  MoreVertical,
  Trash2,
  AlertCircle,
  PackageCheck,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { AsyncSelect, type Option } from '../../components/common/Select';
import CreatePurchaseOrderDrawer from './components/CreatePurchaseOrderDrawer';
import PurchaseOrderDetailDrawer from './components/PurchaseOrderDetailDrawer';
import {
  purchaseOrderService,
  supplierService,
  PURCHASE_ORDER_STATUS,
  PURCHASE_ORDER_STATUS_CONFIG,
  type PurchaseOrderDto,
  type PurchaseOrderTransitionAction,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';

const STATUS_TABS = [
  { id: 'all', label: 'Tümü', status: null },
  { id: 'draft', label: 'Taslak', status: PURCHASE_ORDER_STATUS.Draft },
  { id: 'pending', label: 'Onay Bekliyor', status: PURCHASE_ORDER_STATUS.PendingApproval },
  { id: 'approved', label: 'Onaylandı', status: PURCHASE_ORDER_STATUS.Approved },
  { id: 'sent', label: 'Gönderildi', status: PURCHASE_ORDER_STATUS.Sent },
  { id: 'closed', label: 'Kapatıldı', status: PURCHASE_ORDER_STATUS.Closed },
  { id: 'cancelled', label: 'İptal Edildi', status: PURCHASE_ORDER_STATUS.Cancelled },
];

export const PurchaseOrderView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<PurchaseOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [activeTab, setActiveTab] = useState<string>('all');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [selectedSupplierTitle, setSelectedSupplierTitle] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Drawers
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [quickTransitionConfirm, setQuickTransitionConfirm] = useState<{
    order: PurchaseOrderDto;
    action: PurchaseOrderTransitionAction;
    title: string;
    message: string;
  } | null>(null);

  // Load initial data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const orderRes = await purchaseOrderService.getList({ maxResultCount: 200, sorting: 'creationTime desc' });
      setOrders(orderRes.items || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Satın alma siparişleri yüklenemedi.');
      setError(parsed.message);
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSupplierOptions = useCallback(async (filter: string): Promise<Option[]> => {
    if (filter.trim().length < 2) return [];
    const result = await supplierService.getList({
      filter: filter.trim(),
      isActive: true,
      maxResultCount: 50,
    });
    return (result.items || []).map((supplier) => ({
      value: supplier.id,
      label: supplier.title,
    }));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // Tab filter
      if (activeTab !== 'all') {
        const tabObj = STATUS_TABS.find((t) => t.id === activeTab);
        if (tabObj && tabObj.status !== null && o.status !== tabObj.status) {
          return false;
        }
      }

      // Supplier filter
      if (selectedSupplierId && o.supplierId !== selectedSupplierId) {
        return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNo = (o.orderNumber || '').toLowerCase().includes(q);
        const matchesSupplier = (o.supplierTitle || '').toLowerCase().includes(q);
        return matchesNo || matchesSupplier;
      }

      return true;
    });
  }, [orders, activeTab, selectedSupplierId, searchQuery]);

  // Metrics
  const totalCount = orders.length;
  const draftCount = orders.filter((o) => o.status === PURCHASE_ORDER_STATUS.Draft).length;
  const pendingCount = orders.filter((o) => o.status === PURCHASE_ORDER_STATUS.PendingApproval).length;
  const sentCount = orders.filter((o) => o.status === PURCHASE_ORDER_STATUS.Sent).length;
  const totalAmountSum = orders
    .filter((o) => o.status !== PURCHASE_ORDER_STATUS.Cancelled)
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  // Quick Transition Execution
  const handleExecuteQuickTransition = async () => {
    if (!quickTransitionConfirm) return;
    setActionLoading(true);
    try {
      const updated = await purchaseOrderService.transition(
        quickTransitionConfirm.order.id,
        quickTransitionConfirm.action
      );
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setQuickTransitionConfirm(null);
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      setToast({
        message: `Sipariş durumu "${PURCHASE_ORDER_STATUS_CONFIG[updated.status]?.label}" olarak güncellendi.`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Durum güncellenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Page Header */}
      <PageHeader
        title={l('PurchaseOrdersLabel', 'Satın Alma Siparişleri')}
        description={l('SupplierOrderCreationApprovalAndReceiptManagement', 'Tedarikçi siparişlerinin oluşturulması, onay süreçleri, teslimat takibi ve mal kabul yönetimi.')}
        icon={ShoppingBag}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="refresh-po-btn"
              className="btn btn-secondary"
              onClick={loadData}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
            <button
              type="button"
              id="create-po-btn"
              className="btn btn-primary"
              onClick={() => setIsCreateDrawerOpen(true)}
            >
              <Plus size={16} />
              <span>{l('NewDraftOrder', 'Yeni Taslak Sipariş')}</span>
            </button>
          </div>
        }
      />

      {/* Stat Cards */}
      <StatsGrid columns={5}>
        <StatCard
          title={l('TotalOrders', 'Toplam Sipariş')}
          value={totalCount}
          icon={ShoppingBag}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Taslaklar"
          value={draftCount}
          icon={FileText}
          iconColor="text-slate-600"
          iconBgClass="bg-slate-100"
          subtext={l('EditableOrders', 'Düzenlenebilir siparişler')}
        />
        <StatCard
          title="Onay Bekleyenler"
          value={pendingCount}
          icon={Clock}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
          subtext={l('PendingApproval', 'Onay süreci bekleyenler')}
        />
        <StatCard
          title="Mal Kabul Bekleyen"
          value={sentCount}
          icon={Truck}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('WhenSent', 'Gönderildi durumunda')}
        />
        <StatCard
          title="Toplam Tutar"
          value={`₺${totalAmountSum.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext={l('ActiveOrdersTotal', 'Aktif siparişler toplamı')}
        />
      </StatsGrid>

      {/* Filter and Tab Section */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto pb-2 text-xs">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count =
              tab.status === null
                ? orders.length
                : orders.filter((o) => o.status === tab.status).length;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Dropdown Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={l('SearchByOrderNoOrSupplier', 'Sipariş no veya tedarikçi ile ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <AsyncSelect
              value={selectedSupplierId}
              selectedLabel={selectedSupplierTitle}
              loadOptions={loadSupplierOptions}
              placeholder={l('AllSuppliersOption', 'Tüm Tedarikçiler')}
              minQueryLength={2}
              minQueryMessage={l('EnterAtLeastTwoCharacters', 'Aramak için en az 2 karakter girin.')}
              isClearable
              className="w-full sm:w-60 text-xs"
              onChange={(value, option) => {
                setSelectedSupplierId(value);
                setSelectedSupplierTitle(option?.label || '');
              }}
            />

            {(selectedSupplierId || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSupplierId('');
                  setSelectedSupplierTitle('');
                  setSearchQuery('');
                }}
                className="btn btn-secondary text-xs shrink-0"
              >
                Temizle
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Orders List Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">{l('LoadingPurchaseOrders', 'Satın alma siparişleri yükleniyor...')}</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white border border-slate-200 shadow-xs p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <ShoppingBag size={24} />
          </div>
          <h4 className="text-base font-bold text-slate-800">{l('OrderNotFoundNotice', 'Sipariş Bulunamadı')}</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Seçili filtrelere uygun satın alma siparişi bulunamadı. Yeni bir taslak sipariş oluşturabilir veya filtreleri temizleyebilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateDrawerOpen(true)}
            className="btn btn-primary text-xs mx-auto"
          >
            <Plus size={14} />
            <span>{l('CreateNewDraft', 'Yeni Taslak Oluştur')}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 min-w-[140px]">{l('OrderNo', 'Sipariş No')}</th>
                  <th className="px-4 py-3 min-w-[180px]">{l('Supplier', 'Tedarikçi')}</th>
                  <th className="px-4 py-3 min-w-[140px]">Tarihler</th>
                  <th className="px-4 py-3 text-center min-w-[80px]">Kalem</th>
                  <th className="px-4 py-3 text-right min-w-[120px]">Toplam Tutar</th>
                  <th className="px-4 py-3 text-center min-w-[120px]">Durum</th>
                  <th className="px-4 py-3 min-w-[140px]">{l('DeliveryProgress', 'Teslimat İlerlemesi')}</th>
                  <th className="px-4 py-3 text-right min-w-[130px]">Aksiyonlar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const statusCfg = PURCHASE_ORDER_STATUS_CONFIG[order.status];
                  const lineCount = order.lines?.length || 0;
                  const totalQty = (order.lines || []).reduce((sum, line) => sum + (line.quantity || 0), 0);
                  const receivedQty = (order.lines || []).reduce((sum, line) => sum + (line.receivedQuantity || 0), 0);
                  const percentReceived = totalQty > 0 ? Math.min(100, Math.round((receivedQty / totalQty) * 100)) : 0;

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => setSelectedOrderId(order.id)}
                    >
                      {/* Order Number */}
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          className="font-bold text-slate-900 text-sm font-mono hover:text-emerald-600 hover:underline flex items-center gap-1 text-left"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(order.id);
                          }}
                        >
                          <span>{order.orderNumber}</span>
                        </button>
                      </td>

                      {/* Supplier */}
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-slate-900 block truncate max-w-[200px]">
                          {order.supplierTitle}
                        </span>
                      </td>

                      {/* Dates */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-0.5 text-[11px]">
                          <span className="text-slate-600 block">
                            Sipariş:{' '}
                            <strong className="text-slate-800">
                              {order.orderDate ? new Date(order.orderDate).toLocaleDateString('tr-TR') : '—'}
                            </strong>
                          </span>
                          {order.expectedDeliveryDate && (
                            <span className="text-slate-400 block text-[10px]">
                              Teslim: {new Date(order.expectedDeliveryDate).toLocaleDateString('tr-TR')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Line Count */}
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          {lineCount}
                        </span>
                      </td>

                      {/* Total Amount */}
                      <td className="px-4 py-3.5 text-right font-bold text-emerald-700 text-sm">
                        {(order.totalAmount || 0).toFixed(2)} {order.currency}
                      </td>

                      {/* Status Badge */}
                      <td className="px-4 py-3.5 text-center">
                        {statusCfg && (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusCfg.bgClass} ${statusCfg.textClass} ${statusCfg.borderClass}`}
                          >
                            {statusCfg.label}
                          </span>
                        )}
                      </td>

                      {/* Delivery Progress */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>{receivedQty} / {totalQty}</span>
                            <span className="font-bold">%{percentReceived}</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                percentReceived >= 100
                                  ? 'bg-emerald-500'
                                  : percentReceived > 0
                                  ? 'bg-amber-500'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${percentReceived}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {order.status === PURCHASE_ORDER_STATUS.Draft && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuickTransitionConfirm({
                                  order,
                                  action: 'submit-for-approval',
                                  title: 'Onaya Gönder',
                                  message: `${order.orderNumber} nolu sipariş onay sürecine gönderilecektir.`,
                                })
                              }
                              disabled={lineCount === 0}
                              className="btn btn-secondary text-xs px-2 py-1"
                              title={l('SendForApproval', 'Onaya Gönder')}
                            >
                              <Send size={12} />
                              <span className="hidden lg:inline">{l('SendForApproval', 'Onaya Gönder')}</span>
                            </button>
                          )}

                          {order.status === PURCHASE_ORDER_STATUS.PendingApproval && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuickTransitionConfirm({
                                  order,
                                  action: 'approve',
                                  title: 'Siparişi Onayla',
                                  message: `${order.orderNumber} nolu siparişi onaylıyor musunuz?`,
                                })
                              }
                              className="btn btn-primary bg-sky-600 hover:bg-sky-500 text-xs px-2 py-1"
                              title="Onayla"
                            >
                              <CheckCircle2 size={12} />
                              <span className="hidden lg:inline">Onayla</span>
                            </button>
                          )}

                          {order.status === PURCHASE_ORDER_STATUS.Sent && (
                            <button
                              type="button"
                              onClick={() =>
                                navigate({
                                  to: '/goods-receipts/new' as any,
                                  search: { purchaseOrderId: order.id } as any,
                                })
                              }
                              className="btn btn-primary bg-emerald-600 hover:bg-emerald-500 text-xs px-2.5 py-1"
                              title="Mal Kabul Yap"
                            >
                              <Truck size={12} />
                              <span>Mal Kabul</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                            title={l('ViewDetailAction', 'Detay Görüntüle')}
                          >
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Order Drawer */}
      <CreatePurchaseOrderDrawer
        isOpen={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        onSuccess={(newOrder) => {
          setOrders((prev) => [newOrder, ...prev]);
          setSelectedOrderId(newOrder.id);
          setToast({
            message: `Taslak sipariş "${newOrder.orderNumber}" oluşturuldu. Kalem ekleyebilirsiniz.`,
            type: 'success',
          });
        }}
      />

      {/* Order Detail Drawer */}
      <PurchaseOrderDetailDrawer
        isOpen={Boolean(selectedOrderId)}
        onClose={() => setSelectedOrderId(null)}
        orderId={selectedOrderId}
        onOrderUpdated={(updated) => {
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }}
        onOrderDeleted={(deletedId) => {
          setOrders((prev) => prev.filter((o) => o.id !== deletedId));
          setToast({ message: 'Sipariş başarıyla silindi.', type: 'success' });
        }}
      />

      {/* Quick Transition Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(quickTransitionConfirm)}
        title={quickTransitionConfirm?.title || 'Onay'}
        message={quickTransitionConfirm?.message || ''}
        confirmText="Evet, Devam Et"
        cancelText="Vazgeç"
        variant="info"
        loading={actionLoading}
        onConfirm={handleExecuteQuickTransition}
        onClose={() => setQuickTransitionConfirm(null)}
      />
    </div>
  );
};

export default PurchaseOrderView;
