import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Check,
  X,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Info,
  DollarSign,
  Store,
  Tag,
} from 'lucide-react';
import {
  productService,
  organizationUnitService,
  productAvailabilityService,
  extractOrganizationUnitIds,
  type ProductDto,
  type OrganizationUnitLookupDto,
  type ProductOrganizationUnitDto,
} from '../../../api/services';
import Drawer from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';

export interface ProductBranchAvailabilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductDto | null;
  onSuccess?: (updatedCount: number) => void;
  onErrorToast?: (message: string) => void;
}

type FilterTab = 'all' | 'active' | 'inactive' | 'overrides';

export const ProductBranchAvailabilityDrawer: React.FC<ProductBranchAvailabilityDrawerProps> = ({
  isOpen,
  onClose,
  product,
  onSuccess,
  onErrorToast,
}) => {
  const { l } = useLocalization();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  // Accessible Organization Units
  const [accessibleOus, setAccessibleOus] = useState<OrganizationUnitLookupDto[]>([]);
  // Full availability record from server (including possible override prices)
  const [rawAvailabilityList, setRawAvailabilityList] = useState<ProductOrganizationUnitDto[]>([]);

  // Selected OU IDs state and initial snapshot for diff calculation
  const [selectedOuIds, setSelectedOuIds] = useState<string[]>([]);
  const [initialOuIds, setInitialOuIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    if (!product) return;
    setLoading(true);
    try {
      const [ouCtx, availList, freshProduct] = await Promise.all([
        organizationUnitService.getContext(true).catch(() => ({
          accessibleOrganizationUnits: [],
          currentOrganizationUnitId: null,
        })),
        productAvailabilityService.getByProduct(product.id).catch(() => []),
        productService.get(product.id).catch(() => null),
      ]);

      const ous = ouCtx.accessibleOrganizationUnits || [];
      setAccessibleOus(ous);

      // Normalize raw availability list
      const rawArray = Array.isArray(availList) ? availList : [];
      const normalizedAvailList: ProductOrganizationUnitDto[] = rawArray.map((item: any) => {
        if (typeof item === 'string') {
          return { id: item, productId: product.id, organizationUnitId: item, isAvailable: true };
        }
        return item;
      });
      setRawAvailabilityList(normalizedAvailList);

      // Derive initially active OUs using robust extractor
      let activeIds = extractOrganizationUnitIds(availList);
      if (activeIds.length === 0) {
        if (Array.isArray(freshProduct?.organizationUnitIds)) {
          activeIds = freshProduct.organizationUnitIds;
        } else if (Array.isArray(product.organizationUnitIds)) {
          activeIds = product.organizationUnitIds;
        }
      }

      // Filter to accessible OUs
      const filteredActiveIds = activeIds.filter((id) => ous.some((ou) => ou.id === id));

      setSelectedOuIds(filteredActiveIds);
      setInitialOuIds(filteredActiveIds);
    } catch (err) {
      console.error('Failed to load product branch availability data:', err);
    } finally {
      setLoading(false);
    }
  }, [product]);

  useEffect(() => {
    if (isOpen && product) {
      loadData();
      setSearchQuery('');
      setActiveTab('all');
    }
  }, [isOpen, product, loadData]);

  // Diff Calculations
  const diff = useMemo(() => {
    const initialSet = new Set(initialOuIds);
    const currentSet = new Set(selectedOuIds);

    // Açılacak: Newly added
    const opened = selectedOuIds.filter((id) => !initialSet.has(id));
    // Kapatılacak: Removed
    const closed = initialOuIds.filter((id) => !currentSet.has(id));
    // Değişmeden kalacak
    const unchanged = accessibleOus.filter(
      (ou) => (initialSet.has(ou.id) && currentSet.has(ou.id)) || (!initialSet.has(ou.id) && !currentSet.has(ou.id))
    );

    const hasChanges = opened.length > 0 || closed.length > 0;

    return {
      openedCount: opened.length,
      closedCount: closed.length,
      unchangedCount: unchanged.length,
      hasChanges,
    };
  }, [initialOuIds, selectedOuIds, accessibleOus]);

  useUnsavedChangesWarning(isOpen && diff.hasChanges);

  // Dirty check on close
  const handleRequestClose = () => {
    if (submitting) return;
    if (diff.hasChanges) {
      const confirmed = window.confirm(
        'Şube seçimlerinde kaydedilmemiş değişiklikleriniz var. Kapatmak istediğinize emin misiniz?'
      );
      if (!confirmed) return;
    }
    onClose();
  };

  const handleToggle = (ouId: string) => {
    setSelectedOuIds((prev) =>
      prev.includes(ouId) ? prev.filter((id) => id !== ouId) : [...prev, ouId]
    );
  };

  const handleSelectAll = () => {
    setSelectedOuIds(accessibleOus.map((o) => o.id));
  };

  const handleClearAll = () => {
    setSelectedOuIds([]);
  };

  const handleSave = async () => {
    if (!product || submitting) return;
    setSubmitting(true);
    try {
      await productAvailabilityService.updateOrganizationUnits(product.id, selectedOuIds);
      if (onSuccess) onSuccess(selectedOuIds.length);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Şube satışa açıklık durumu kaydedilemedi. Lütfen tekrar deneyin.';
      if (onErrorToast) onErrorToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered & Searched branch list
  const filteredOus = useMemo(() => {
    return accessibleOus.filter((ou) => {
      const isSelected = selectedOuIds.includes(ou.id);
      const rawRecord = rawAvailabilityList.find((r) => r.organizationUnitId === ou.id);
      const hasOverride = typeof rawRecord?.overridePrice === 'number';

      // Tab filter
      if (activeTab === 'active' && !isSelected) return false;
      if (activeTab === 'inactive' && isSelected) return false;
      if (activeTab === 'overrides' && !hasOverride) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = (ou.displayName || '').toLowerCase().includes(q);
        const matchesCode = (ou.code || '').toLowerCase().includes(q);
        return matchesName || matchesCode;
      }

      return true;
    });
  }, [accessibleOus, selectedOuIds, rawAvailabilityList, activeTab, searchQuery]);

  const overridesCount = useMemo(() => {
    return rawAvailabilityList.filter(
      (r) => typeof r.overridePrice === 'number' && accessibleOus.some((ou) => ou.id === r.organizationUnitId)
    ).length;
  }, [rawAvailabilityList, accessibleOus]);

  if (!isOpen || !product) return null;

  const drawerFooter = (
    <div className="space-y-3.5">
      {/* Real-time Diff Summary Card */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 shadow-xs flex items-center justify-between gap-4 flex-wrap text-xs">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <span>{l('ChangeSummary', 'Değişiklik Özeti:')}</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs font-semibold">
          <span
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              diff.openedCount > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 font-bold'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Açılacak: {diff.openedCount}</span>
          </span>

          <span
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              diff.closedCount > 0
                ? 'bg-rose-50 text-rose-700 border-rose-300 font-bold'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            <ArrowDownRight className="w-3.5 h-3.5" />
            <span>Kapatılacak: {diff.closedCount}</span>
          </span>

          <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-600 border border-slate-200">
            <Minus className="w-3.5 h-3.5" />
            <span>Değişmeyen: {diff.unchangedCount}</span>
          </span>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={handleRequestClose}
          disabled={submitting}
          className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={submitting || loading}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Kaydediliyor...</span>
            </>
          ) : (
            <span>{l('SaveChanges', 'Değişiklikleri Kaydet')}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={`${product.name} — Şube Satışa Açıklık`}
      subtitle={l('ManageBranchAvailabilityForProduct', 'Ürünün hangi şubelerde satışta olduğunu yönetin ve yetkilendirmeleri kaydedin.')}
      icon={Building2}
      placement="right"
      widthClass="max-w-2xl"
      footer={drawerFooter}
    >
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-9 h-9 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">{l('LoadingBranchAuthorizationData', 'Şube yetkilendirme verileri yükleniyor...')}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Informational Critical Notice Banner */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5 text-xs">
            <Info className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">{l('ImportantNotice', 'Önemli Bilgilendirme:')}</span> Kaydettiğinizde, sunucudaki
              şube listesi seçimlerinizle tamamen senkronize edilir. Seçili olmayan şubelerde bu ürün
              satışa kapatılacaktır.
            </div>
          </div>

          {/* Product Header Info Card */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4 flex-wrap text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm truncate">{product.name}</span>
                  {product.code && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-semibold">
                      {product.code}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Standart Fiyat: ₺{Number(product.price || 0).toFixed(2)} / {product.unit || 'adet'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {selectedOuIds.length} / {accessibleOus.length} Şube Aktif
              </span>
            </div>
          </div>

          {/* Controls: Search and Tabs */}
          <div className="space-y-3">
            {/* Search and Bulk Action Buttons */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={l('SearchByBranchNameOrCode', 'Şube adı veya kodu ile ara...')}
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 text-slate-400 hover:text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  disabled={submitting}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  Tümünü Aç
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={submitting}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-800 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Tümünü Kapat
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Tümü ({accessibleOus.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  activeTab === 'active'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <span>{l('OpenForSale', 'Satışa Açık')}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'active' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {selectedOuIds.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inactive')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  activeTab === 'inactive'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{l('ClosedForSale', 'Satışa Kapalı')}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'inactive' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {accessibleOus.length - selectedOuIds.length}
                </span>
              </button>
              {overridesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('overrides')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    activeTab === 'overrides'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-sky-700 hover:bg-sky-50'
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>Özel Fiyatlı ({overridesCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Branch Cards List */}
          <div className="space-y-2.5">
            {filteredOus.map((ou) => {
              const isSelected = selectedOuIds.includes(ou.id);
              const isInitiallySelected = initialOuIds.includes(ou.id);
              const hasStateChanged = isSelected !== isInitiallySelected;
              const rawRecord = rawAvailabilityList.find((r) => r.organizationUnitId === ou.id);
              const overridePrice = rawRecord?.overridePrice;

              return (
                <div
                  key={ou.id}
                  onClick={() => handleToggle(ou.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/60 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                          : 'bg-slate-100 border-slate-200 text-slate-400'
                      }`}
                    >
                      <Building2 className="w-4.5 h-4.5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 text-xs truncate">
                          {ou.displayName}
                        </span>
                        {ou.code && (
                          <span className="font-mono text-[10px] text-slate-400 font-medium">
                            {ou.code}
                          </span>
                        )}
                        {hasStateChanged && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isSelected ? 'Açılacak' : 'Kapatılacak'}
                          </span>
                        )}
                      </div>

                      {typeof overridePrice === 'number' && (
                        <span className="text-[11px] text-sky-700 font-semibold flex items-center gap-1 mt-0.5">
                          <DollarSign className="w-3 h-3" />
                          <span>Şubeye Özel Fiyat: ₺{overridePrice.toFixed(2)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge
                      status={isSelected ? 'active' : 'passive'}
                      label={isSelected ? 'Satışta' : 'Satışa Kapalı'}
                    />

                    <div
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredOus.length === 0 && (
              <div className="p-8 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">{l('NoBranchMatchesFilter', 'Filtreye uygun şube bulunamadı')}</p>
                <p className="text-[11px] text-slate-400">
                  Arama kriterlerinizi veya filtre sekmesini değiştirmeyi deneyebilirsiniz.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default ProductBranchAvailabilityDrawer;
