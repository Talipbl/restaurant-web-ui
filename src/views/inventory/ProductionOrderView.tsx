import { useLocalization } from '../../context/AbpContext';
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
import StatsCard, { StatsGrid, StatCard } from '../../components/common/StatsCard';
import Toast from '../../components/common/Toast';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { useRestaurant } from '../../context/RestaurantContext';
import CreateProductionOrderDrawer from './components/CreateProductionOrderDrawer';
import ProductionOrderDetailDrawer from './components/ProductionOrderDetailDrawer';
import {
  productionOrderService,
  getProductionOrderNumber,
  type ProductionOrderDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';

export const ProductionOrderView: React.FC = () => {
  const { l } = useLocalization();
  const { currentOu, isBranchSelected } = useRestaurant();
  const activeBranchName = currentOu?.displayName || 'Seçili Şube';

  const [orders, setOrders] = useState<ProductionOrderDto[]>([]);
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

  // Production order records already include recipe and output ingredient details.
  const loadData = useCallback(async () => {
    if (!isBranchSelected) return;

    setLoading(true);
    try {
      const ordRes = await productionOrderService.getList({
        recipeId: selectedRecipeFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        maxResultCount: 300,
      });

      const ordItems = Array.isArray(ordRes)
        ? ordRes
        : (ordRes as any)?.items || [];

      setOrders(ordItems);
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
          title={l('ProductionOrdersLabel', 'Üretim Emirleri')}
          description={l('CentralKitchenBatchProductionRecords', 'Merkez mutfak yarı mamul ve reçete bazlı toplu üretim kayıtları.')}
          icon={Utensils}
        />
        <BranchRequiredNotice
          title={l('BranchSelectionRequired', 'Şube Seçimi Gerekli')}
          message="Üretim emirlerini yönetebilmek için lütfen bir şube seçiniz."
        />
      </div>
    );
  }

  // Client-side search filtering
  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    const q = searchQuery.toLowerCase();
    return orders.filter((o) => {
      const orderNo = getProductionOrderNumber(o).toLowerCase();
      const recipeName = (o.recipeName || '').toLowerCase();
      const outputName = (o.outputIngredientName || '').toLowerCase();
      const notes = (o.notes || '').toLowerCase();
      return (
        orderNo.includes(q) ||
        recipeName.includes(q) ||
        outputName.includes(q) ||
        notes.includes(q)
      );
    });
  }, [orders, searchQuery]);

  const recipeFilterOptions = useMemo(() => {
    const uniqueRecipes = new Map<string, { recipeId: string; label: string }>();
    orders.forEach((order) => {
      if (!order.recipeId || uniqueRecipes.has(order.recipeId)) return;
      uniqueRecipes.set(order.recipeId, {
        recipeId: order.recipeId,
        label: order.recipeName || order.outputIngredientName || order.recipeId,
      });
    });
    return [...uniqueRecipes.values()];
  }, [orders]);

  // Metrics
  const totalProductionCount = orders.length;

  const totalOutputQuantity = orders.reduce((sum, o) => sum + (Number(o.actualQuantity) || 0), 0);

  const totalProductionCost = orders.reduce((sum, o) => sum + (Number(o.totalCost) || 0), 0);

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
        title={l('ProductionOrdersLabel', 'Üretim Emirleri')}
        description={`${activeBranchName} için reçete bazlı üretim, bileşen sarfiyatı ve mamul stok girişleri.`}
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
              <span>{l('NewProductionOrder', 'Yeni Üretim Emri')}</span>
            </button>
          </div>
        }
      />

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard
          title={l('TotalProduction', 'Toplam Üretim')}
          value={totalProductionCount}
          subtitle={l('CompletedProductionOrder', 'Tamamlanan üretim emri')}
          icon={Layers}
          iconColor="text-slate-700"
          iconBgClass="bg-slate-100"
        />
        <StatsCard
          title={l('ProducedOutput', 'Üretilen Çıktı')}
          value={totalOutputQuantity.toLocaleString('tr-TR', {
            maximumFractionDigits: 2,
          })}
          subtitle={l('TotalOutputProductQuantity', 'Toplam çıktı mamul miktarı')}
          icon={Package}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatsCard
          title={l('TotalProductionCost', 'Toplam Üretim Maliyeti')}
          value={`₺${totalProductionCost.toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          subtitle={l('ComponentConsumptionAmount', 'Bileşen sarfiyat tutarı')}
          icon={TrendingUp}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatsCard
          title="Ort. Birim Maliyet"
          value={`₺${avgUnitCost.toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          subtitle={l('WeightedUnitCost', 'Ağırlıklı mamul birim maliyeti')}
          icon={DollarSign}
          iconColor="text-teal-600"
          iconBgClass="bg-teal-50"
        />
      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          {/* Search Query */}
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Arama
            </label>
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={l('SearchByProductionNoRecipeOrOutput', 'Üretim no, reçete veya çıktı ara...')}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Recipe Filter */}
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Reçete
            </label>
            <select
              value={selectedRecipeFilter}
              onChange={(e) => setSelectedRecipeFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            >
              <option value="">{l('AllRecipesOption', 'Tüm Reçeteler')}</option>
              {recipeFilterOptions.map((recipe) => {
                return (
                  <option key={recipe.recipeId} value={recipe.recipeId}>
                    {recipe.label}
                  </option>
                );
              })}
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
          <p className="text-sm font-medium">{l('LoadingProductionOrders', 'Üretim emirleri yükleniyor...')}</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white border border-slate-200 shadow-xs p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Utensils size={24} />
          </div>
          <h4 className="text-base font-bold text-slate-800">{l('ProductionRecordNotFound', 'Üretim Kaydı Bulunamadı')}</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Filtrelere uygun üretim emri bulunamadı. Yeni bir üretim emri başlatabilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateDrawerOpen(true)}
            className="btn btn-primary text-xs mx-auto"
          >
            <Plus size={14} />
            <span>{l('CreateNewProductionOrder', 'Yeni Üretim Emri Oluştur')}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 min-w-[130px]">{l('ProductionNo', 'Üretim No')}</th>
                  <th className="px-4 py-3 min-w-[100px]">Tarih</th>
                  <th className="px-4 py-3 min-w-[150px]">{l('Recipe', 'Reçete')}</th>
                  <th className="px-4 py-3 min-w-[150px]">{l('OutputIngredient', 'Çıktı Malzemesi')}</th>
                  <th className="px-4 py-3 text-right min-w-[100px]">Hedef Miktar</th>
                  <th className="px-4 py-3 text-right min-w-[110px]">{l('ActualProduction', 'Fiili Üretim')}</th>
                  <th className="px-4 py-3 text-center min-w-[110px]">{l('YieldDifference', 'Verim Farkı')}</th>
                  <th className="px-4 py-3 text-right min-w-[120px]">Toplam Maliyet</th>
                  <th className="px-4 py-3 text-right min-w-[110px]">Birim Maliyet</th>
                  <th className="px-4 py-3 text-right w-12">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const orderNumberDisplay = getProductionOrderNumber(order);
                  const targetQuantity = Number(order.targetQuantity) || 0;
                  const actualQuantity = Number(order.actualQuantity) || 0;
                  const variance =
                    order.yieldVariance !== undefined
                      ? Number(order.yieldVariance)
                      : targetQuantity - actualQuantity;
                  const totalCost = Number(order.totalCost) || 0;
                  const unitCost = Number(order.unitCost) || 0;
                  const dateStr =
                    order.productionDate || order.creationTime || (order as any).date;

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
                          className="font-bold text-slate-900 text-xs font-mono hover:text-emerald-600 hover:underline text-left block"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(order.id);
                          }}
                        >
                          {orderNumberDisplay}
                        </button>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3.5 text-slate-600">
                        {dateStr ? new Date(dateStr).toLocaleDateString('tr-TR') : '-'}
                      </td>

                      {/* Recipe Name */}
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {order.recipeName || '-'}
                      </td>

                      {/* Output Ingredient */}
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 inline-block">
                          {order.outputIngredientName || '-'}
                        </span>
                      </td>

                      {/* Target Quantity */}
                      <td className="px-4 py-3.5 text-right font-mono text-slate-600">
                        {targetQuantity} {order.outputUnitCode}
                      </td>

                      {/* Actual Quantity */}
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                        {actualQuantity} {order.outputUnitCode}
                      </td>

                      {/* Yield Variance */}
                      <td className="px-4 py-3.5 text-center">
                        {variance === 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            <CheckCircle2 size={11} className="text-emerald-600" />
                            <span>%100 Tam</span>
                          </span>
                        ) : variance < 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <TrendingUp size={11} />
                            <span>+{-variance} (Verimli)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <TrendingDown size={11} />
                            <span>-{variance} Fire/Kayıp</span>
                          </span>
                        )}
                      </td>

                      {/* Total Cost */}
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                        ₺{totalCost.toFixed(2)}
                      </td>

                      {/* Unit Cost */}
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-700">
                        ₺{unitCost.toFixed(2)}
                      </td>

                      {/* Detail CTA */}
                      <td className="px-4 py-3.5 text-right">
                        <span className="p-1 rounded-lg text-slate-400 group-hover:text-emerald-600 group-hover:bg-emerald-50 transition-colors inline-block">
                          <ChevronRight size={16} />
                        </span>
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
          const orderNo = getProductionOrderNumber(created);
          setToast({
            message: `Üretim emri "${orderNo}" başarıyla kaydedildi ve stoğa işlendi.`,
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
