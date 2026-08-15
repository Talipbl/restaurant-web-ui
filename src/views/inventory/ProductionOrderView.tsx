import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Utensils,
  Plus,
  Search,
  CheckCircle2,
  Calendar,
  Layers,
  Package,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  ChevronRight,
  Filter,
  DollarSign,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import Toast from '../../components/common/Toast';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { useRestaurant } from '../../context/RestaurantContext';
import CreateProductionOrderDrawer from './components/CreateProductionOrderDrawer';
import ProductionOrderDetailDrawer from './components/ProductionOrderDetailDrawer';
import {
  productionOrderService,
  type ProductionOrderDto,
  type ProducibleRecipeDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';

export const ProductionOrderView: React.FC = () => {
  const { currentOu, isBranchSelected } = useRestaurant();

  const [orders, setOrders] = useState<ProductionOrderDto[]>([]);
  const [producibleRecipes, setProducibleRecipes] = useState<ProducibleRecipeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [selectedRecipeFilter, setSelectedRecipeFilter] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawers
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Load orders and producible recipes
  const loadData = useCallback(async () => {
    if (!isBranchSelected) return;

    setLoading(true);
    try {
      const [ordRes, recRes] = await Promise.all([
        productionOrderService.getList({
          recipeId: selectedRecipeFilter || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          maxResultCount: 300,
        }),
        productionOrderService.getProducibleRecipes().catch(() => []),
      ]);

      setOrders(ordRes.items || []);
      setProducibleRecipes(recRes || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Üretim emirleri yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [isBranchSelected, selectedRecipeFilter, fromDate, toDate]);

  useEffect(() => {
    if (isBranchSelected) {
      loadData();
    }
  }, [isBranchSelected, loadData]);

  if (!isBranchSelected) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Üretim Emirleri"
          description="Merkez mutfak yarı mamul ve reçete bazlı toplu üretim kayıtları."
          icon={Utensils}
        />
        <BranchRequiredNotice
          title="Şube Seçimi Gerekli"
          message="Üretim emirlerini yönetebilmek için lütfen bir şube seçiniz."
        />
      </div>
    );
  }

  // Client-side search filtering
  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    const q = searchQuery.toLowerCase();
    return orders.filter(
      (o) =>
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.recipeName || '').toLowerCase().includes(q) ||
        (o.outputIngredientName || '').toLowerCase().includes(q) ||
        (o.notes || '').toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  // Metrics
  const totalProductionCount = orders.length;

  const totalOutputQuantity = orders.reduce((sum, o) => sum + (o.actualQuantity || 0), 0);

  const totalProductionCost = orders.reduce((sum, o) => sum + (o.totalCost || 0), 0);

  const avgUnitCost =
    totalOutputQuantity > 0 ? totalProductionCost / totalOutputQuantity : 0;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Page Header */}
      <PageHeader
        title="Üretim Emirleri"
        description={`${currentOu?.displayName || 'Seçili Şube'} için reçete bazlı üretim, bileşen sarfiyatı ve mamul stok girişleri.`}
        icon={Utensils}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="refresh-production-btn"
              className="btn btn-secondary"
              onClick={loadData}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
            <button
              type="button"
              id="new-production-order-btn"
              className="btn btn-primary"
              onClick={() => setIsCreateDrawerOpen(true)}
            >
              <Plus size={16} />
              <span>Yeni Üretim Emri</span>
            </button>
          </div>
        }
      />

      {/* Stats Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Üretim"
          value={totalProductionCount}
          icon={Utensils}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext="Tamamlanan üretim emri sayısı"
        />
        <StatCard
          title="Üretilen Çıktı"
          value={totalOutputQuantity.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}
          icon={Package}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
          subtext="Stoğa giren mamul/ara ürün"
        />
        <StatCard
          title="Toplam Üretim Maliyeti"
          value={`₺${totalProductionCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext="Tüketilen hammadde maliyeti"
        />
        <StatCard
          title="Ort. Birim Maliyet"
          value={`₺${avgUnitCost.toFixed(2)}`}
          icon={TrendingUp}
          iconColor="text-teal-600"
          iconBgClass="bg-teal-50"
          subtext="Ağırlıklı birim çıktı maliyeti"
        />
      </StatsGrid>

      {/* Filter and Search Section */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          {/* Search Box */}
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Arama
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Emir no, reçete veya çıktı ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Recipe Filter */}
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Reçete Filtresi
            </label>
            <select
              value={selectedRecipeFilter}
              onChange={(e) => setSelectedRecipeFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            >
              <option value="">Tüm Reçeteler</option>
              {producibleRecipes.map((r) => (
                <option key={r.id || r.recipeId} value={r.id || r.recipeId}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* From Date */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Başlangıç Tarihi
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* To Date */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Bitiş Tarihi
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Reset Filters */}
          <div className="sm:col-span-1">
            <button
              type="button"
              onClick={() => {
                setSelectedRecipeFilter('');
                setFromDate('');
                setToDate('');
                setSearchQuery('');
              }}
              className="w-full py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold"
              title="Filtreleri Temizle"
            >
              Sıfırla
            </button>
          </div>
        </div>
      </div>

      {/* Production Orders Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">Üretim emirleri yükleniyor...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white border border-slate-200 shadow-xs p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Utensils size={24} />
          </div>
          <h4 className="text-base font-bold text-slate-800">Üretim Kaydı Bulunamadı</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Filtrelere uygun üretim emri bulunamadı. Yeni bir üretim emri başlatabilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateDrawerOpen(true)}
            className="btn btn-primary text-xs mx-auto"
          >
            <Plus size={14} />
            <span>Yeni Üretim Emri Oluştur</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 min-w-[130px]">Üretim No</th>
                  <th className="px-4 py-3 min-w-[100px]">Tarih</th>
                  <th className="px-4 py-3 min-w-[150px]">Reçete</th>
                  <th className="px-4 py-3 min-w-[150px]">Çıktı Malzemesi</th>
                  <th className="px-4 py-3 text-right min-w-[100px]">Hedef Miktar</th>
                  <th className="px-4 py-3 text-right min-w-[110px]">Fiili Üretim</th>
                  <th className="px-4 py-3 text-center min-w-[110px]">Verim Farkı</th>
                  <th className="px-4 py-3 text-right min-w-[120px]">Toplam Maliyet</th>
                  <th className="px-4 py-3 text-right min-w-[110px]">Birim Maliyet</th>
                  <th className="px-4 py-3 text-right w-12">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const targetQuantity = order.targetQuantity ?? 0;
                  const actualQuantity = order.actualQuantity ?? 0;
                  const variance = order.yieldVariance ?? (targetQuantity - actualQuantity);
                  // Older production-order records may not have cost values populated.
                  // Treat missing costs as zero so a single legacy record cannot break the list.
                  const totalCost = order.totalCost ?? 0;
                  const unitCost = order.unitCost ?? 0;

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
                          className="font-bold text-slate-900 text-sm font-mono hover:text-emerald-600 hover:underline text-left block"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(order.id);
                          }}
                        >
                          {order.orderNumber}
                        </button>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3.5 text-slate-600">
                        {new Date(order.productionDate || order.creationTime).toLocaleDateString('tr-TR')}
                      </td>

                      {/* Recipe Name */}
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {order.recipeName}
                      </td>

                      {/* Output Ingredient */}
                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        <span>{order.outputIngredientName}</span>
                        {order.outputIngredientCode && (
                          <span className="font-mono text-[10px] text-slate-400 block">
                            {order.outputIngredientCode}
                          </span>
                        )}
                      </td>

                      {/* Target Quantity */}
                      <td className="px-4 py-3.5 text-right text-slate-600">
                        {targetQuantity} {order.outputUnitCode}
                      </td>

                      {/* Actual Quantity */}
                      <td className="px-4 py-3.5 text-right font-bold text-emerald-700">
                        {actualQuantity} {order.outputUnitCode}
                      </td>

                      {/* Yield Variance */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block font-mono font-bold px-2 py-0.5 rounded-md text-[10px] ${
                            variance === 0
                              ? 'bg-slate-100 text-slate-700'
                              : variance < 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {variance > 0
                            ? `+${variance.toFixed(2)} (Eksik)`
                            : variance < 0
                            ? `${variance.toFixed(2)} (Ekstra)`
                            : '0.00 (Tam)'}
                        </span>
                      </td>

                      {/* Total Cost */}
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900">
                        ₺{totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Unit Cost */}
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                        ₺{unitCost.toFixed(2)} / {order.outputUnitCode}
                      </td>

                      {/* Action Chevron */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(order.id);
                          }}
                          className="p-1 rounded-lg text-slate-400 group-hover:text-slate-600 hover:bg-slate-100"
                          title="Detay Görüntüle"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Production Order Drawer */}
      <CreateProductionOrderDrawer
        isOpen={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        onSuccess={(created) => {
          setOrders((prev) => [created, ...prev]);
          setSelectedOrderId(created.id);
          setToast({
            message: `Üretim emri "${created.orderNumber}" oluşturuldu ve stoğa işlendi.`,
            type: 'success',
          });
        }}
      />

      {/* Production Order Detail Drawer */}
      <ProductionOrderDetailDrawer
        isOpen={Boolean(selectedOrderId)}
        onClose={() => setSelectedOrderId(null)}
        productionOrderId={selectedOrderId}
      />
    </div>
  );
};

export default ProductionOrderView;
