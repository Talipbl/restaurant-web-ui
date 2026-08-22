import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar,
  Clock,
  Building2,
  Radio,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Search,
  Filter,
  Layers,
  Save,
  Moon,
  Sun,
  Info,
  Check,
  X,
  Package,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  menuService,
  type MenuDto,
  type CreateOrUpdateMenuDto,
} from '../../../api/services/product/menuService';
import {
  productService,
  categoryService,
  organizationUnitService,
  type ProductDto,
  type CategoryDto,
  type OrganizationUnitLookupDto,
} from '../../../api/services';
import { productVariantService, type ProductVariantDto } from '../../../api/services/product/productVariantService';
import { MenuDaysOfWeek, SalesChannel } from '../../../api/models/commerce';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useLocalization, usePermission } from '../../../context/AbpContext';

interface Props {
  isOpen: boolean;
  menu: MenuDto | null;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSuccess: (savedMenu: MenuDto) => void;
  onError: (message: string) => void;
}

export const DAYS_OF_WEEK = [
  { bit: MenuDaysOfWeek.Monday, label: 'Pazartesi', short: 'Pzt' },
  { bit: MenuDaysOfWeek.Tuesday, label: 'Salı', short: 'Sal' },
  { bit: MenuDaysOfWeek.Wednesday, label: 'Çarşamba', short: 'Çar' },
  { bit: MenuDaysOfWeek.Thursday, label: 'Perşembe', short: 'Per' },
  { bit: MenuDaysOfWeek.Friday, label: 'Cuma', short: 'Cum' },
  { bit: MenuDaysOfWeek.Saturday, label: 'Cumartesi', short: 'Cmt' },
  { bit: MenuDaysOfWeek.Sunday, label: 'Pazar', short: 'Paz' },
];

export const SALES_CHANNELS = [
  { id: SalesChannel.InStore, label: 'Salon (Masa)', description: 'Restoran içi masalardan verilen siparişler' },
  { id: SalesChannel.Phone, label: 'Gel-Al / Telefon', description: 'Paket servis ve telefonla arama siparişleri' },
  { id: SalesChannel.OnlinePlatform, label: 'Online Platform', description: 'Yemeksepeti, Getir, Trendyol vb. entegrasyonlar' },
];

interface ProductWithVariants {
  product: ProductDto;
  variants: ProductVariantDto[];
}

export const MenuFormDrawer: React.FC<Props> = ({
  isOpen,
  menu,
  mode,
  onClose,
  onSuccess,
  onError,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted('Product.Products.Create');
  const canUpdate = isGranted('Product.Products.Update');
  const canEdit = mode === 'create' ? canCreate : canUpdate;

  // Basic Form States
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);

  // Time & Days States
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [applicableDays, setApplicableDays] = useState<number>(MenuDaysOfWeek.All);

  // Scope States
  const [selectedOuIds, setSelectedOuIds] = useState<string[]>([]);
  const [selectedChannels, setSelectedChannels] = useState<SalesChannel[]>([]);

  // Variant Selection State
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const [initialVariantIds, setInitialVariantIds] = useState<string[]>([]);

  // Metadata Datasets
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [productsWithVariants, setProductsWithVariants] = useState<ProductWithVariants[]>([]);
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Filter States for Variant Selector
  const [variantSearch, setVariantSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Form Feedback & Error State
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load Metadata (Branches, Categories, Products & Variants)
  const loadMetadata = useCallback(async () => {
    setLoadingMetadata(true);
    try {
      const [ouCtx, catList, prodRes] = await Promise.all([
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
        categoryService.getList().catch(() => []),
        productService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] })),
      ]);

      setOrgUnits(ouCtx.accessibleOrganizationUnits || []);
      setCategories(catList || []);

      const prods: ProductDto[] = prodRes?.items || [];
      // Fetch variants for products
      const mapped = await Promise.all(
        prods.map(async (p) => {
          try {
            const vars = await productVariantService.getList(p.id);
            return {
              product: p,
              variants: vars && vars.length > 0 ? vars : [
                {
                  id: p.id,
                  productId: p.id,
                  name: p.name,
                  code: p.code,
                  price: p.price,
                  unit: p.unit,
                  isActive: p.isActive,
                  isDefault: true,
                  stockMode: p.stockMode,
                } as any,
              ],
            };
          } catch {
            return {
              product: p,
              variants: [
                {
                  id: p.id,
                  productId: p.id,
                  name: p.name,
                  code: p.code,
                  price: p.price,
                  unit: p.unit,
                  isActive: p.isActive,
                  isDefault: true,
                  stockMode: p.stockMode,
                } as any,
              ],
            };
          }
        })
      );
      setProductsWithVariants(mapped);
    } catch (err) {
      console.warn('Failed to load menu form metadata:', err);
    } finally {
      setLoadingMetadata(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadMetadata();
    }
  }, [isOpen, loadMetadata]);

  // Initialize or reset form state
  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      if (mode === 'edit' && menu) {
        setName(menu.name || '');
        setCode(menu.code || '');
        setDisplayOrder(menu.displayOrder ?? 1);
        setStartTime(menu.startTime ? menu.startTime.substring(0, 5) : '');
        setEndTime(menu.endTime ? menu.endTime.substring(0, 5) : '');
        setApplicableDays(menu.applicableDays ?? MenuDaysOfWeek.All);
        setSelectedOuIds(menu.organizationUnitIds || []);
        setSelectedChannels(menu.salesChannels || []);

        const varIds = (menu.items || []).map((item) => item.productVariantId);
        setSelectedVariantIds(varIds);
        setInitialVariantIds(varIds);
      } else {
        // Create defaults
        setName('');
        setCode('');
        setDisplayOrder(1);
        setStartTime('');
        setEndTime('');
        setApplicableDays(MenuDaysOfWeek.All);
        setSelectedOuIds([]);
        setSelectedChannels([]);
        setSelectedVariantIds([]);
        setInitialVariantIds([]);
      }
    }
  }, [isOpen, mode, menu]);

  // Day Bitmask manipulation
  const toggleDay = (dayBit: number) => {
    setApplicableDays((prev) => {
      const isSelected = (prev & dayBit) === dayBit;
      return isSelected ? prev & ~dayBit : prev | dayBit;
    });
  };

  const handleSetAllDays = () => setApplicableDays(MenuDaysOfWeek.All);
  const handleSetWeekdays = () => setApplicableDays(31); // 1+2+4+8+16
  const handleSetWeekends = () => setApplicableDays(96); // 32+64
  const handleClearDays = () => setApplicableDays(0);

  // Time & Overnight Range Detection
  const isOvernight = useMemo(() => {
    if (!startTime || !endTime) return false;
    return startTime > endTime;
  }, [startTime, endTime]);

  const timeRangeDescription = useMemo(() => {
    if (!startTime && !endTime) {
      return 'Tüm Gün (24 saat boyunca siparişe açıktır).';
    }
    if (startTime && !endTime) {
      return `${startTime} başlangıç saati girildi, lütfen bitiş saatini de girin.`;
    }
    if (!startTime && endTime) {
      return `${endTime} bitiş saati girildi, lütfen başlangıç saatini de girin.`;
    }
    if (isOvernight) {
      return `Gece Menüsü: ${startTime}'de başlar, ertesi gün sabah ${endTime}'de sona erer.`;
    }
    return `Gün İçi Menü: ${startTime} - ${endTime} saatleri arasında geçerlidir.`;
  }, [startTime, endTime, isOvernight]);

  // Branch Scope Selection
  const toggleBranch = (ouId: string) => {
    setSelectedOuIds((prev) =>
      prev.includes(ouId) ? prev.filter((id) => id !== ouId) : [...prev, ouId]
    );
  };

  const handleSelectAllBranches = () => {
    setSelectedOuIds([]); // Empty array represents all branches!
  };

  // Sales Channel Scope Selection
  const toggleChannel = (channel: SalesChannel) => {
    setSelectedChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const handleSelectAllChannels = () => {
    setSelectedChannels([]); // Empty array represents all sales channels!
  };

  // Variant Selection
  const toggleVariant = (variantId: string) => {
    setSelectedVariantIds((prev) =>
      prev.includes(variantId) ? prev.filter((id) => id !== variantId) : [...prev, variantId]
    );
  };

  const filteredProductsWithVariants = useMemo(() => {
    return productsWithVariants.filter(({ product, variants }) => {
      // Category filter
      if (selectedCategoryFilter !== 'all' && product.categoryId !== selectedCategoryFilter) {
        return false;
      }
      // Search filter
      if (variantSearch.trim()) {
        const query = variantSearch.toLowerCase();
        const matchesProduct = (product.name || '').toLowerCase().includes(query) || (product.code || '').toLowerCase().includes(query);
        const matchesVariant = variants.some((v) =>
          (v.name || '').toLowerCase().includes(query) || (v.code || '').toLowerCase().includes(query)
        );
        return matchesProduct || matchesVariant;
      }
      return true;
    });
  }, [productsWithVariants, selectedCategoryFilter, variantSearch]);

  const handleSelectAllFilteredVariants = () => {
    const idsToAdd: string[] = [];
    filteredProductsWithVariants.forEach(({ variants }) => {
      variants.forEach((v) => idsToAdd.push(v.id));
    });
    setSelectedVariantIds((prev) => Array.from(new Set([...prev, ...idsToAdd])));
  };

  const handleDeselectAllFilteredVariants = () => {
    const idsToRemove = new Set<string>();
    filteredProductsWithVariants.forEach(({ variants }) => {
      variants.forEach((v) => idsToRemove.add(v.id));
    });
    setSelectedVariantIds((prev) => prev.filter((id) => !idsToRemove.has(id)));
  };

  // Pre-save Full-Replace Diff
  const variantDiff = useMemo(() => {
    const initialSet = new Set(initialVariantIds);
    const currentSet = new Set(selectedVariantIds);

    const added = selectedVariantIds.filter((id) => !initialSet.has(id));
    const removed = initialVariantIds.filter((id) => !currentSet.has(id));

    return {
      addedCount: added.length,
      removedCount: removed.length,
      hasChanges: added.length > 0 || removed.length > 0,
    };
  }, [selectedVariantIds, initialVariantIds]);

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    setFormError(null);

    // Validation 1: Required basic fields
    if (!name.trim()) {
      setFormError('Menü adı zorunludur.');
      return;
    }
    if (!code.trim()) {
      setFormError('Menü kodu zorunludur.');
      return;
    }

    // Validation 2: Time pair rule
    if ((startTime && !endTime) || (!startTime && endTime)) {
      setFormError('Başlangıç ve bitiş saatleri birlikte girilmelidir ya da tüm gün için ikisi de boş bırakılmalıdır.');
      return;
    }

    // Validation 3: Days bitmask
    if (!applicableDays || applicableDays === 0) {
      setFormError('Menü için en az bir geçerli gün seçmelisiniz.');
      return;
    }

    const payload: CreateOrUpdateMenuDto = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      displayOrder: Number(displayOrder) || 1,
      startTime: startTime ? `${startTime}:00` : null,
      endTime: endTime ? `${endTime}:00` : null,
      applicableDays: applicableDays,
      organizationUnitIds: selectedOuIds,
      salesChannels: selectedChannels,
      productVariantIds: selectedVariantIds,
    };

    setSaving(true);
    try {
      let result: MenuDto;
      if (mode === 'edit' && menu) {
        result = await menuService.update(menu.id, payload);
      } else {
        result = await menuService.create(payload);
      }
      onSuccess(result);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Menü kaydedilemedi.');
      setFormError(parsed.message);
      onError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Yeni Menü Tanımla' : `Menüyü Düzenle: ${menu?.name || ''}`}
      subtitle={l('ConfigureMenuByTimeDayBranchAndChannel', 'Zaman, gün, şube ve satış kanalına göre ürün varyantlarının sunulacağı menüyü yapılandırın.')}
      placement="right"
      widthClass="max-w-3xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn btn-secondary text-xs"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !canEdit}
            className="btn btn-primary text-xs flex items-center gap-1.5"
          >
            <Save size={14} />
            <span>{saving ? 'Kaydediliyor...' : mode === 'create' ? 'Menüyü Oluştur' : 'Değişiklikleri Kaydet'}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Error Alert Box */}
        {formError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
            <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-bold">{l('RecordError', 'Kayıt Hatası')}</p>
              <p className="mt-0.5 text-rose-700">{formError}</p>
            </div>
          </div>
        )}

        {/* 1. SECTION: Temel Bilgiler */}
        <div className="space-y-3.5">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <Package size={14} className="text-emerald-600" />
            <span>1. Temel Bilgiler</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Menü Adı *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={l('ExampleMenuNames', 'Örn: Sabah Kahvaltısı, Gece Burger Menüsü, Ana Menü')}
                disabled={!canEdit}
                className="form-input text-xs w-full font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Menü Kodu *
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder={l('ExampleMenuCodes', 'Örn: MENU-BRK, MENU-NIGHT')}
                disabled={!canEdit}
                className="form-input text-xs w-full font-mono font-semibold uppercase"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Görüntüleme Sırası
              </label>
              <input
                type="number"
                min="0"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                disabled={!canEdit}
                className="form-input text-xs w-full"
              />
            </div>
          </div>
        </div>

        {/* 2. SECTION: Zaman ve Gün Kapsamı */}
        <div className="space-y-3.5 pt-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <Clock size={14} className="text-emerald-600" />
            <span>{l('Key2ZamanGunGecerliligi', '2. Zaman & Gün Geçerliliği')}</span>
          </h4>

          {/* Time pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Başlangıç Saati
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={!canEdit}
                className="form-input text-xs w-full font-medium"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">{l('LeaveEmptyForAllDay', 'Tüm gün için boş bırakın.')}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Bitiş Saati
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={!canEdit}
                className="form-input text-xs w-full font-medium"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">{l('LeaveEmptyForAllDay', 'Tüm gün için boş bırakın.')}</span>
            </div>
          </div>

          {/* Overnight & Time Preview Banner */}
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
              isOvernight
                ? 'bg-purple-50 border-purple-200 text-purple-900'
                : startTime && endTime
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {isOvernight ? (
              <Moon size={16} className="text-purple-600 shrink-0 mt-0.5" />
            ) : startTime && endTime ? (
              <Sun size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <Clock size={16} className="text-slate-500 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold">
                  {isOvernight
                    ? 'Ertesi Güne Sarkan Gece Menüsü'
                    : startTime && endTime
                    ? 'Gün İçi Geçerli Aralık'
                    : '24 Saat Geçerli'}
                </span>
                {isOvernight && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-200/80 text-purple-800 border border-purple-300">
                    Gece Modu
                  </span>
                )}
              </div>
              <p className="text-[11px] mt-0.5 leading-relaxed">{timeRangeDescription}</p>
            </div>
          </div>

          {/* Days of week chips */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-xs font-bold text-slate-700">
                Geçerli Günler *
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleSetAllDays}
                  className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Tüm Günler
                </button>
                <button
                  type="button"
                  onClick={handleSetWeekdays}
                  className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Hafta İçi
                </button>
                <button
                  type="button"
                  onClick={handleSetWeekends}
                  className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Hafta Sonu
                </button>
                <button
                  type="button"
                  onClick={handleClearDays}
                  className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100"
                >
                  Temizle
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {DAYS_OF_WEEK.map((day) => {
                const isSelected = (applicableDays & day.bit) === day.bit;
                return (
                  <button
                    key={day.bit}
                    type="button"
                    onClick={() => toggleDay(day.bit)}
                    disabled={!canEdit}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all border text-center flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{day.short}</span>
                    <span className="text-[9px] opacity-80 font-normal hidden sm:inline">
                      {day.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. SECTION: Şube & Satış Kanalı Kapsamı */}
        <div className="space-y-3.5 pt-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <Building2 size={14} className="text-emerald-600" />
            <span>{l('Key3SubeSatisKanali', '3. Şube & Satış Kanalı Kapsamı')}</span>
          </h4>

          {/* Şube Kapsamı */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-900 block">{l('BranchScopeHeader', 'Şube Kapsamı')}</span>
                <span className="text-[11px] text-slate-500">
                  {selectedOuIds.length === 0
                    ? 'Tüm şubelerde geçerlidir (Varsayılan).'
                    : `${selectedOuIds.length} şube seçildi.`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSelectAllBranches}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Tüm Şubeler Olarak Ayarla
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {orgUnits.map((ou) => {
                const isChecked = selectedOuIds.includes(ou.id);
                return (
                  <label
                    key={ou.id}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleBranch(ou.id)}
                      disabled={!canEdit}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="truncate">{ou.displayName}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Satış Kanalı Kapsamı */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-900 block">{l('SalesChannelScope', 'Satış Kanalı Kapsamı')}</span>
                <span className="text-[11px] text-slate-500">
                  {selectedChannels.length === 0
                    ? 'Tüm satış kanallarında geçerlidir (Varsayılan).'
                    : `${selectedChannels.length} kanal seçildi.`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSelectAllChannels}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Tüm Kanallar Olarak Ayarla
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {SALES_CHANNELS.map((sc) => {
                const isChecked = selectedChannels.includes(sc.id);
                return (
                  <label
                    key={sc.id}
                    className={`flex flex-col gap-0.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-purple-50 border-purple-300 text-purple-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleChannel(sc.id)}
                        disabled={!canEdit}
                        className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                      />
                      <span className="font-bold">{sc.label}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-normal pl-5">
                      {sc.description}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. SECTION: Ürün Varyantı Seçimi */}
        <div className="space-y-3.5 pt-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} className="text-emerald-600" />
                <span>4. Ürün Varyantları ({selectedVariantIds.length} Seçili)</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Bu menü aktif olduğunda POS ekranında satışa sunulacak ürün varyantlarını belirleyin.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSelectAllFilteredVariants}
                className="btn btn-secondary text-xs py-1 px-2.5"
              >
                Filtrelenenleri Seç
              </button>
              <button
                type="button"
                onClick={handleDeselectAllFilteredVariants}
                className="btn btn-secondary text-xs py-1 px-2.5 text-rose-600"
              >
                Seçimi Kaldır
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={variantSearch}
                onChange={(e) => setVariantSearch(e.target.value)}
                placeholder={l('SearchProductOrVariant', 'Ürün veya varyant ara...')}
                className="form-input text-xs w-full pl-8"
              />
            </div>
            <div>
              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="form-select text-xs w-full"
              >
                <option value="all">Tüm Kategoriler ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Product and Variant List */}
          <div className="border border-slate-200 rounded-xl max-h-72 overflow-y-auto divide-y divide-slate-100 bg-white">
            {filteredProductsWithVariants.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Arama kriterlerine uygun ürün varyantı bulunamadı.
              </div>
            ) : (
              filteredProductsWithVariants.map(({ product, variants }) => {
                const productVariantIds = variants.map((v) => v.id);
                const allSelected = productVariantIds.every((id) => selectedVariantIds.includes(id));
                const someSelected = productVariantIds.some((id) => selectedVariantIds.includes(id));

                return (
                  <div key={product.id} className="p-3 hover:bg-slate-50/60 transition-colors">
                    {/* Product Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected && !allSelected;
                          }}
                          onChange={() => {
                            if (allSelected) {
                              setSelectedVariantIds((prev) =>
                                prev.filter((id) => !productVariantIds.includes(id))
                              );
                            } else {
                              setSelectedVariantIds((prev) =>
                                Array.from(new Set([...prev, ...productVariantIds]))
                              );
                            }
                          }}
                          disabled={!canEdit}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="font-bold text-slate-900 text-xs">{product.name}</span>
                        <span className="text-[10px] font-mono px-1 rounded bg-slate-100 text-slate-600">
                          {product.code}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600">
                        ₺{product.price.toFixed(2)}
                      </span>
                    </div>

                    {/* Variant Checkboxes */}
                    <div className="pl-6 flex flex-wrap gap-1.5">
                      {variants.map((v) => {
                        const isVarChecked = selectedVariantIds.includes(v.id);
                        return (
                          <label
                            key={v.id}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                              isVarChecked
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isVarChecked}
                              onChange={() => toggleVariant(v.id)}
                              disabled={!canEdit}
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 scale-90"
                            />
                            <span>{v.name || v.code}</span>
                            {v.price !== product.price && (
                              <span className="text-[10px] text-slate-400">
                                (₺{v.price.toFixed(2)})
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 5. Pre-save Full-Replace Diff Summary (Edit Mode) */}
          {mode === 'edit' && (
            <div className="pt-2">
              {variantDiff.hasChanges ? (
                <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1.5 text-sky-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info size={14} className="text-sky-600" />
                    <span>{l('VariantChangeSummaryBeforeSaveFullReplace', 'Kaydetme Öncesi Varyant Değişiklik Özeti (Full-Replace)')}</span>
                  </div>
                  <div className="text-[11px] text-sky-800 space-y-0.5 pl-5">
                    {variantDiff.addedCount > 0 && (
                      <p>
                        <strong className="text-emerald-700">+{variantDiff.addedCount}</strong> yeni varyant menüye eklenecek.
                      </p>
                    )}
                    {variantDiff.removedCount > 0 && (
                      <p>
                        <strong className="text-rose-700">-{variantDiff.removedCount}</strong> varyant menüden çıkarılacak.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                  <Check size={14} className="text-emerald-600" />
                  <span>{l('NoPendingChangeInVariantSelection', 'Varyant seçiminde bekleyen değişiklik bulunmuyor.')}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
};

export default MenuFormDrawer;
