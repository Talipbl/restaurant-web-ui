import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Tag,
  Percent,
  DollarSign,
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
  FileText,
  LayoutGrid,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  campaignService,
  type CampaignDto,
  type CreateOrUpdateCampaignDto,
} from '../../../api/services/product/campaignService';
import { menuService, type MenuDto } from '../../../api/services/product/menuService';
import {
  productService,
  categoryService,
  organizationUnitService,
  type ProductDto,
  type CategoryDto,
  type OrganizationUnitLookupDto,
} from '../../../api/services';
import { productVariantService, type ProductVariantDto } from '../../../api/services/product/productVariantService';
import { CampaignDiscountType, MenuDaysOfWeek, SalesChannel } from '../../../api/models/commerce';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useLocalization, usePermission } from '../../../context/AbpContext';

interface Props {
  isOpen: boolean;
  campaign: CampaignDto | null;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSuccess: (savedCampaign: CampaignDto) => void;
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

export const CampaignFormDrawer: React.FC<Props> = ({
  isOpen,
  campaign,
  mode,
  onClose,
  onSuccess,
  onError,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canManage = mode === 'create' ? isGranted('Product.Products.Create') : isGranted('Product.Products.Update');

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(0);
  const [discountType, setDiscountType] = useState<CampaignDiscountType>(CampaignDiscountType.Percentage);
  const [discountValue, setDiscountValue] = useState<number | ''>(10);
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [applicableDays, setApplicableDays] = useState<number>(MenuDaysOfWeek.All);

  // Scope Selection States
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [selectedSalesChannels, setSelectedSalesChannels] = useState<SalesChannel[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedMenuIds, setSelectedMenuIds] = useState<string[]>([]);
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);

  // Catalog Lookups
  const [branches, setBranches] = useState<OrganizationUnitLookupDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [menus, setMenus] = useState<MenuDto[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<ProductWithVariants[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);

  // UI Filter States for Variant Selection
  const [variantSearch, setVariantSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  // Section / Step in Drawer
  const [activeSection, setActiveSection] = useState<'basic' | 'timing' | 'org' | 'scope' | 'summary'>('basic');
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Reset or initialize form data
  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'edit' && campaign) {
      setName(campaign.name || '');
      setCode(campaign.code || '');
      setDisplayOrder(campaign.displayOrder ?? 0);
      setDiscountType(campaign.discountType ?? CampaignDiscountType.Percentage);
      setDiscountValue(campaign.discountValue ?? 0);
      setValidFrom(campaign.validFrom ? campaign.validFrom.split('T')[0] : '');
      setValidTo(campaign.validTo ? campaign.validTo.split('T')[0] : '');
      setStartTime(campaign.startTime ? campaign.startTime.substring(0, 5) : '');
      setEndTime(campaign.endTime ? campaign.endTime.substring(0, 5) : '');
      setApplicableDays(campaign.applicableDays ?? MenuDaysOfWeek.All);
      setSelectedBranchIds(campaign.organizationUnitIds || []);
      setSelectedSalesChannels(campaign.salesChannels || []);
      setSelectedCategoryIds(campaign.categoryIds || []);
      setSelectedMenuIds(campaign.menuIds || []);
      setSelectedVariantIds(campaign.productVariantIds || []);
    } else {
      setName('');
      setCode('');
      setDisplayOrder(0);
      setDiscountType(CampaignDiscountType.Percentage);
      setDiscountValue(10);
      setValidFrom('');
      setValidTo('');
      setStartTime('');
      setEndTime('');
      setApplicableDays(MenuDaysOfWeek.All);
      setSelectedBranchIds([]);
      setSelectedSalesChannels([]);
      setSelectedCategoryIds([]);
      setSelectedMenuIds([]);
      setSelectedVariantIds([]);
    }
    setFormErrors({});
    setActiveSection('basic');
    setVariantSearch('');
    setSelectedCategoryFilter('all');
  }, [isOpen, mode, campaign]);

  // Load lookup data
  const loadLookups = useCallback(async () => {
    setLoadingLookups(true);
    try {
      const [ouRes, catRes, menuRes, prodRes] = await Promise.all([
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
        categoryService.getList().catch(() => []),
        menuService.getList().catch(() => []),
        productService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] })),
      ]);

      setBranches(ouRes?.accessibleOrganizationUnits || []);
      setCategories(catRes || []);
      setMenus(menuRes || []);

      const prods = prodRes?.items || [];
      const prodsWithVariants = await Promise.all(
        prods.map(async (p) => {
          try {
            const variants = await productVariantService.getList(p.id);
            return { product: p, variants: variants || [] };
          } catch {
            return {
              product: p,
              variants: [
                {
                  id: p.id,
                  productId: p.id,
                  name: p.name,
                  code: p.code || '',
                  price: p.price,
                  currency: p.currency,
                  unit: p.unit || '',
                  stockMode: p.stockMode ?? 0,
                  isActive: p.isActive,
                  isDefault: true,
                  displayOrder: 0,
                },
              ],
            };
          }
        })
      );
      setCatalogProducts(prodsWithVariants);
    } catch (err) {
      console.warn('Failed to load lookups for campaign drawer:', err);
    } finally {
      setLoadingLookups(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadLookups();
    }
  }, [isOpen, loadLookups]);

  // Overnight Detection Logic
  const isOvernight = useMemo(() => {
    if (!startTime || !endTime) return false;
    return startTime > endTime;
  }, [startTime, endTime]);

  // Day Bitmask Helpers
  const isDaySelected = (bit: number) => (applicableDays & bit) === bit;

  const toggleDay = (bit: number) => {
    if (isDaySelected(bit)) {
      setApplicableDays((prev) => prev & ~bit);
    } else {
      setApplicableDays((prev) => prev | bit);
    }
  };

  const handleSelectAllDays = () => setApplicableDays(MenuDaysOfWeek.All);
  const handleSelectWeekdays = () =>
    setApplicableDays(
      MenuDaysOfWeek.Monday |
        MenuDaysOfWeek.Tuesday |
        MenuDaysOfWeek.Wednesday |
        MenuDaysOfWeek.Thursday |
        MenuDaysOfWeek.Friday
    );
  const handleSelectWeekends = () =>
    setApplicableDays(MenuDaysOfWeek.Saturday | MenuDaysOfWeek.Sunday);
  const handleClearDays = () => setApplicableDays(MenuDaysOfWeek.None);

  // Sales Channel Toggle
  const toggleSalesChannel = (channel: SalesChannel) => {
    setSelectedSalesChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  // Branch Toggle
  const toggleBranch = (branchId: string) => {
    setSelectedBranchIds((prev) =>
      prev.includes(branchId) ? prev.filter((id) => id !== branchId) : [...prev, branchId]
    );
  };

  // Category Scope Toggle
  const toggleCategory = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  // Menu Scope Toggle
  const toggleMenu = (menuId: string) => {
    setSelectedMenuIds((prev) =>
      prev.includes(menuId) ? prev.filter((id) => id !== menuId) : [...prev, menuId]
    );
  };

  // Variant Toggle
  const toggleVariant = (variantId: string) => {
    setSelectedVariantIds((prev) =>
      prev.includes(variantId) ? prev.filter((id) => id !== variantId) : [...prev, variantId]
    );
  };

  // Filtered variants for selection
  const filteredProductsWithVariants = useMemo(() => {
    return catalogProducts
      .filter((p) => {
        if (selectedCategoryFilter !== 'all' && p.product.categoryId !== selectedCategoryFilter) {
          return false;
        }
        if (!variantSearch.trim()) return true;
        const q = variantSearch.toLowerCase();
        const matchProd = p.product.name.toLowerCase().includes(q) || (p.product.code || '').toLowerCase().includes(q);
        const matchVar = p.variants.some(
          (v) => (v.name && v.name.toLowerCase().includes(q)) || v.code.toLowerCase().includes(q)
        );
        return matchProd || matchVar;
      })
      .map((p) => ({
        ...p,
        variants: p.variants.filter((v) => {
          if (!variantSearch.trim()) return true;
          const q = variantSearch.toLowerCase();
          return (
            p.product.name.toLowerCase().includes(q) ||
            (p.product.code || '').toLowerCase().includes(q) ||
            (v.name && v.name.toLowerCase().includes(q)) ||
            v.code.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((p) => p.variants.length > 0);
  }, [catalogProducts, selectedCategoryFilter, variantSearch]);

  const allFilteredVariantIds = useMemo(() => {
    return filteredProductsWithVariants.flatMap((p) => p.variants.map((v) => v.id));
  }, [filteredProductsWithVariants]);

  const areAllFilteredSelected = useMemo(() => {
    if (allFilteredVariantIds.length === 0) return false;
    return allFilteredVariantIds.every((id) => selectedVariantIds.includes(id));
  }, [allFilteredVariantIds, selectedVariantIds]);

  const handleToggleSelectAllFiltered = () => {
    if (areAllFilteredSelected) {
      setSelectedVariantIds((prev) => prev.filter((id) => !allFilteredVariantIds.includes(id)));
    } else {
      setSelectedVariantIds((prev) => Array.from(new Set([...prev, ...allFilteredVariantIds])));
    }
  };

  // Validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = 'Kampanya adı zorunludur.';
    }

    if (!code.trim()) {
      errors.code = 'Kampanya kodu zorunludur.';
    }

    const numValue = Number(discountValue);
    if (isNaN(numValue) || discountValue === '') {
      errors.discountValue = 'Geçerli bir indirim değeri giriniz.';
    } else if (discountType === CampaignDiscountType.Percentage) {
      if (numValue <= 0 || numValue > 100) {
        errors.discountValue = 'Yüzdelik indirim 0 ile 100 arasında olmalıdır (0 < değer ≤ 100).';
      }
    } else if (discountType === CampaignDiscountType.FixedAmount) {
      if (numValue <= 0) {
        errors.discountValue = 'Sabit indirim tutarı 0\'dan büyük olmalıdır.';
      }
    }

    if ((startTime && !endTime) || (!startTime && endTime)) {
      errors.timing = 'Başlangıç ve bitiş saatleri birlikte girilmelidir.';
    }

    if (validFrom && validTo && validTo < validFrom) {
      errors.dates = 'Bitiş tarihi başlangıç tarihinden önce olamaz.';
    }

    setFormErrors(errors);

    if (errors.name || errors.code || errors.discountValue) {
      setActiveSection('basic');
    } else if (errors.timing || errors.dates) {
      setActiveSection('timing');
    }

    return Object.keys(errors).length === 0;
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload: CreateOrUpdateCampaignDto = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        displayOrder: Number(displayOrder) || 0,
        discountType,
        discountValue: Number(discountValue),
        validFrom: validFrom ? `${validFrom}T00:00:00Z` : null,
        validTo: validTo ? `${validTo}T23:59:59Z` : null,
        startTime: startTime ? `${startTime}:00` : null,
        endTime: endTime ? `${endTime}:00` : null,
        applicableDays,
        organizationUnitIds: selectedBranchIds,
        salesChannels: selectedSalesChannels,
        categoryIds: selectedCategoryIds,
        menuIds: selectedMenuIds,
        productVariantIds: selectedVariantIds,
      };

      let result: CampaignDto;
      if (mode === 'edit' && campaign) {
        result = await campaignService.update(campaign.id, payload);
      } else {
        result = await campaignService.create(payload);
      }

      onSuccess(result);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Kampanya kaydedilirken hata oluştu.');
      onError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const isScopeEmpty =
    selectedCategoryIds.length === 0 && selectedMenuIds.length === 0 && selectedVariantIds.length === 0;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Yeni Kampanya & İndirim Oluştur' : `${campaign?.name || 'Kampanya'} Düzenle`}
      subtitle={l('AutoAppliedCampaignAndDiscountRules', 'Sipariş satırlarına otomatik uygulanacak kampanya ve indirim kuralları')}
      icon={Tag}
      widthClass="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6 pb-6">
        {/* Navigation Section Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <button
            type="button"
            onClick={() => setActiveSection('basic')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'basic'
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Tag size={13} />
            <span>{l('Key1IndirimBilgiler', '1. İndirim & Bilgiler')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('timing')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'timing'
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Calendar size={13} />
            <span>{l('Key2ZamanGecerlilik', '2. Zaman & Geçerlilik')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('org')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'org'
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Building2 size={13} />
            <span>3. Şube & Kanal ({selectedBranchIds.length === 0 ? 'Tümü' : `${selectedBranchIds.length} Şube`})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('scope')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'scope'
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Package size={13} />
            <span>4. Ürün Kapsamı ({isScopeEmpty ? 'Tüm Ürünler' : `${selectedVariantIds.length} Varyant`})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('summary')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'summary'
                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sparkles size={13} />
            <span>{l('Key5OzetOnizleme', '5. Özet & Önizleme')}</span>
          </button>
        </div>

        {/* SECTION 1: Basic & Discount Type/Value */}
        {activeSection === 'basic' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{l('CampaignName', 'Kampanya Adı *')}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formErrors.name) setFormErrors((p) => ({ ...p, name: '' }));
                  }}
                  placeholder={l('ExampleCampaignName', 'Örn: Hafta Sonu %15 Burger İndirimi')}
                  className={`form-input text-xs w-full ${formErrors.name ? 'border-rose-400 bg-rose-50' : ''}`}
                />
                {formErrors.name && <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kampanya Kodu *</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (formErrors.code) setFormErrors((p) => ({ ...p, code: '' }));
                  }}
                  placeholder={l('ExampleComponentCode', 'Örn: CMP-BURGER15')}
                  className={`form-input text-xs w-full font-mono uppercase ${
                    formErrors.code ? 'border-rose-400 bg-rose-50' : ''
                  }`}
                />
                {formErrors.code && <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.code}</p>}
              </div>
            </div>

            {/* Discount Type Selector Cards */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">{l('DiscountType', 'İndirim Tipi *')}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDiscountType(CampaignDiscountType.Percentage)}
                  className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    discountType === CampaignDiscountType.Percentage
                      ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      discountType === CampaignDiscountType.Percentage
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Percent size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{l('PercentageDiscount', 'Yüzdelik İndirim (%)')}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Sipariş satır tutarından belirlenen oranda yüzde indirimi uygular (örn: %15).
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscountType(CampaignDiscountType.FixedAmount)}
                  className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    discountType === CampaignDiscountType.FixedAmount
                      ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      discountType === CampaignDiscountType.FixedAmount
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <DollarSign size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{l('FixedAmountDiscountTry', 'Sabit Tutar İndirimi (₺)')}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Sipariş satır birim fiyatından doğrudan sabit tutar düşer (örn: 25.00 ₺).
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Discount Value Input & Display Order */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  İndirim Değeri ({discountType === CampaignDiscountType.Percentage ? '%' : '₺'}) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0.01"
                    max={discountType === CampaignDiscountType.Percentage ? '100' : undefined}
                    step="any"
                    value={discountValue}
                    onChange={(e) => {
                      setDiscountValue(e.target.value === '' ? '' : Number(e.target.value));
                      if (formErrors.discountValue) setFormErrors((p) => ({ ...p, discountValue: '' }));
                    }}
                    placeholder={discountType === CampaignDiscountType.Percentage ? '15' : '25.00'}
                    className={`form-input text-xs w-full pl-8 font-bold ${
                      formErrors.discountValue ? 'border-rose-400 bg-rose-50' : ''
                    }`}
                  />
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                    {discountType === CampaignDiscountType.Percentage ? <Percent size={14} /> : <DollarSign size={14} />}
                  </div>
                </div>
                {formErrors.discountValue && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.discountValue}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{l('PriorityDisplayOrder', 'Öncelik / Görüntüleme Sırası')}</label>
                <input
                  type="number"
                  min="0"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  placeholder="0"
                  className="form-input text-xs w-full"
                />
                <p className="text-[10px] text-slate-400 mt-1">{l('LowerNumberMeansHigherPriority', 'Düşük sayı daha yüksek öncelik belirtir.')}</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('timing')}
                className="btn btn-primary text-xs"
              >
                İleri: Zaman & Geçerlilik ➔
              </button>
            </div>
          </div>
        )}

        {/* SECTION 2: Timing & Applicable Days */}
        {activeSection === 'timing' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Date Range Fields */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Calendar size={15} className="text-slate-600" />
                <span>{l('ValidityDateRangeOptional', 'Geçerlilik Tarih Aralığı (Opsiyonel)')}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Boş bırakılırsa kampanya tarih kısıtlaması olmaksızın sürekli geçerli olur.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">{l('StartDate', 'Başlangıç Tarihi')}</label>
                  <input
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="form-input text-xs w-full"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">{l('EndDate', 'Bitiş Tarihi')}</label>
                  <input
                    type="date"
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                    className="form-input text-xs w-full"
                  />
                </div>
              </div>
              {formErrors.dates && (
                <p className="text-[11px] text-rose-500 font-medium">{formErrors.dates}</p>
              )}
            </div>

            {/* Time Range Fields & Overnight Preview */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Clock size={15} className="text-slate-600" />
                <span>{l('IntradayTimeRangeOptional', 'Gün İçi Saat Aralığı (Opsiyonel)')}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Happy Hour veya Gece Menüsü gibi belirli saatlerde indirim sağlamak için başlangıç ve bitiş saatini giriniz.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">{l('StartTime', 'Başlangıç Saati')}</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="form-input text-xs w-full"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">{l('EndTime', 'Bitiş Saati')}</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="form-input text-xs w-full"
                  />
                </div>
              </div>

              {formErrors.timing && (
                <p className="text-[11px] text-rose-500 font-medium">{formErrors.timing}</p>
              )}

              {/* Overnight Live Preview Banner */}
              {isOvernight && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2.5 animate-in fade-in duration-150">
                  <Moon size={16} className="text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold block">{l('OvernightTimeRange', 'Geceye Taşan Saat Aralığı')}</span>
                    <span className="text-[11px] text-amber-800">
                      Başlangıç saati ({startTime}) bitiş saatinden ({endTime}) büyük olduğu için kampanya gece yarısını aşarak ertesi gün sabahına kadar geçerli olacaktır.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Applicable Days Bitmask Selector */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-900">{l('ValidDays', 'Geçerli Günler')}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSelectAllDays}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
                  >
                    Tüm Günler
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectWeekdays}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
                  >
                    Hafta İçi
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectWeekends}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
                  >
                    Hafta Sonu
                  </button>
                  <button
                    type="button"
                    onClick={handleClearDays}
                    className="px-2 py-0.5 rounded text-[10px] font-bold text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    Temizle
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const selected = isDaySelected(day.bit);
                  return (
                    <button
                      key={day.bit}
                      type="button"
                      onClick={() => toggleDay(day.bit)}
                      className={`py-2 px-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-bold shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs">{day.label}</div>
                      <div className="text-[10px] font-normal opacity-75">{day.short}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('basic')}
                className="btn btn-secondary text-xs"
              >
                ⬅ Geri
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('org')}
                className="btn btn-primary text-xs"
              >
                İleri: Şube & Kanal ➔
              </button>
            </div>
          </div>
        )}

        {/* SECTION 3: Organization & Sales Channels */}
        {activeSection === 'org' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Branches Selection */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Building2 size={15} className="text-slate-600" />
                    <span>{l('ValidBranches', 'Geçerli Şubeler')}</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Kampanyanın uygulanacağı şubeleri seçiniz.
                  </p>
                </div>
                {selectedBranchIds.length === 0 ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Tüm Şubelerde Geçerli
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {selectedBranchIds.length} Şube Seçili
                  </span>
                )}
              </div>

              {branches.length === 0 ? (
                <div className="text-xs text-slate-500 italic p-2 bg-white rounded-lg border border-slate-200">
                  Erişilebilir şube bulunamadı veya tüm şubeler kapsamındadır.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {branches.map((b) => {
                    const isSelected = selectedBranchIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleBranch(b.id)}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="text-xs truncate">{b.displayName || b.id}</span>
                        {isSelected && <Check size={14} className="text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sales Channels Selection */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Radio size={15} className="text-slate-600" />
                    <span>{l('SalesChannels', 'Satış Kanalları')}</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Kampanyanın geçerli olacağı satış kanallarını seçiniz.
                  </p>
                </div>
                {selectedSalesChannels.length === 0 ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Tüm Kanallarda Geçerli
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {selectedSalesChannels.length} Kanal Seçili
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SALES_CHANNELS.map((ch) => {
                  const isSelected = selectedSalesChannels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleSalesChannel(ch.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs">{ch.label}</span>
                        {isSelected && <Check size={14} className="text-indigo-600" />}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">{ch.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('timing')}
                className="btn btn-secondary text-xs"
              >
                ⬅ Geri
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('scope')}
                className="btn btn-primary text-xs"
              >
                İleri: Ürün Kapsamı ➔
              </button>
            </div>
          </div>
        )}

        {/* SECTION 4: Product, Category & Menu Scope */}
        {activeSection === 'scope' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Global Scope Notice */}
            {isScopeEmpty && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">{l('AllProductsMenuWideScope', 'Tüm Ürünler / Menü Geneli Kapsam')}</span>
                  <span className="text-[11px] text-emerald-800">
                    Aşağıdaki ürün, kategori ve menü listeleri boş bırakıldığında kampanya tüm ürün varyantlarına otomatik uygulanır.
                  </span>
                </div>
              </div>
            )}

            {/* Category Scope Selection */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <FileText size={15} className="text-slate-600" />
                  <span>Kategori Kapsamı ({selectedCategoryIds.length} Kategori Seçili)</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryIds([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800"
                >
                  Temizle
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1 bg-white rounded-xl border border-slate-200">
                {categories.map((c) => {
                  const isSelected = selectedCategoryIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCategory(c.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Menu Scope Selection */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <LayoutGrid size={15} className="text-slate-600" />
                  <span>Menü Kapsamı ({selectedMenuIds.length} Menü Seçili)</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedMenuIds([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800"
                >
                  Temizle
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1 bg-white rounded-xl border border-slate-200">
                {menus.map((m) => {
                  const isSelected = selectedMenuIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMenu(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m.name} ({m.code})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Product Variant Search & Multiselect */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Package size={15} className="text-slate-600" />
                  <span>Doğrudan Ürün Varyantı Kapsamı ({selectedVariantIds.length} Varyant Seçili)</span>
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSelectAllFiltered}
                    className="text-[11px] font-bold text-indigo-600 hover:underline"
                  >
                    {areAllFilteredSelected ? 'Filtrelenenleri Bırak' : 'Filtrelenenleri Tümünü Seç'}
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedVariantIds([])}
                    className="text-[11px] text-slate-500 hover:text-slate-800"
                  >
                    Tümünü Temizle
                  </button>
                </div>
              </div>

              {/* Filters for Variant Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={variantSearch}
                    onChange={(e) => setVariantSearch(e.target.value)}
                    placeholder={l('SearchProductOrVariant', 'Ürün veya varyant ara...')}
                    className="form-input text-xs pl-8.5 w-full"
                  />
                </div>
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="form-select text-xs w-full"
                >
                  <option value="all">{l('AllCategoriesOption', 'Tüm Kategoriler')}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Variant List */}
              <div className="max-h-56 overflow-y-auto space-y-2 border border-slate-200 rounded-xl bg-white p-2">
                {filteredProductsWithVariants.length === 0 ? (
                  <div className="text-center p-6 text-xs text-slate-400">
                    Arama kriterine uygun ürün varyantı bulunamadı.
                  </div>
                ) : (
                  filteredProductsWithVariants.map((item) => (
                    <div key={item.product.id} className="space-y-1 pb-1 border-b border-slate-100 last:border-none">
                      <div className="text-[11px] font-bold text-slate-500 px-1 pt-1">
                        {item.product.name} ({item.product.code})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {item.variants.map((v) => {
                          const isSelected = selectedVariantIds.includes(v.id);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => toggleVariant(v.id)}
                              className={`p-2 rounded-lg border text-left flex items-center justify-between transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold'
                                  : 'border-slate-200 bg-slate-50/40 hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="text-xs truncate">{v.name || v.code}</div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {v.code} • ₺{v.price.toFixed(2)}
                                </div>
                              </div>
                              {isSelected && <Check size={14} className="text-indigo-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('org')}
                className="btn btn-secondary text-xs"
              >
                ⬅ Geri
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('summary')}
                className="btn btn-primary text-xs"
              >
                İleri: Özet & Önizleme ➔
              </button>
            </div>
          </div>
        )}

        {/* SECTION 5: Summary & Pre-save Diff */}
        {activeSection === 'summary' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Stacking Rule Reminder */}
            <div className="p-3.5 rounded-xl bg-violet-50/80 border border-violet-200 text-xs text-violet-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Sparkles size={15} className="text-violet-600" />
                <span>{l('SingleCampaignStackingRule', 'Tek Kampanya & Stacking Kuralı')}</span>
              </div>
              <p className="text-[11px] text-violet-800 leading-relaxed">
                Bir sipariş satırına yalnızca <strong>{l('BestSingleCampaign', 'en avantajlı tek kampanya')}</strong> otomatik olarak uygulanır (stacking/üst üste binme yoktur).
                POS terminali ve adisyon ekranları kampanya indirimini backend sipariş satırı snapshot'ından okuyarak gösterir.
              </p>
            </div>

            {/* Complete Configuration Summary Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{name || 'İsimsiz Kampanya'}</h3>
                  <span className="text-xs text-slate-500 font-mono">{code || 'KODSUZ'}</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {discountType === CampaignDiscountType.Percentage ? `%${discountValue} İndirim` : `₺${Number(discountValue).toFixed(2)} İndirim`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">{l('DateScope', 'Tarih Kapsamı:')}</span>
                  <strong>
                    {validFrom || validTo ? `${validFrom || 'Başlangıçtan'} ➔ ${validTo || 'Süresiz'}` : 'Tüm Tarihler (Sürekli)'}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 block">{l('TimeScope', 'Saat Kapsamı:')}</span>
                  <strong>
                    {startTime && endTime ? (
                      <span className="flex items-center gap-1">
                        <span>{startTime} - {endTime}</span>
                        {isOvernight && <Moon size={12} className="text-amber-600" />}
                      </span>
                    ) : (
                      'Tüm Gün (24 Saat)'
                    )}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 block">{l('ValidDays', 'Geçerli Günler:')}</span>
                  <strong>
                    {applicableDays === MenuDaysOfWeek.All
                      ? 'Her Gün'
                      : DAYS_OF_WEEK.filter((d) => isDaySelected(d.bit))
                          .map((d) => d.short)
                          .join(', ') || 'Hiçbir Gün'}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 block">{l('BranchAndChannelScope', 'Şube & Kanal Kapsamı:')}</span>
                  <strong>
                    {selectedBranchIds.length === 0 ? 'Tüm Şubeler' : `${selectedBranchIds.length} Şube`} •{' '}
                    {selectedSalesChannels.length === 0 ? 'Tüm Kanallar' : `${selectedSalesChannels.length} Kanal`}
                  </strong>
                </div>

                <div className="sm:col-span-2">
                  <span className="text-slate-500 block">{l('ProductAndCategoryScope', 'Ürün & Kategori Kapsamı:')}</span>
                  <strong>
                    {isScopeEmpty
                      ? 'Tüm Ürünler (Menü Geneli)'
                      : `${selectedCategoryIds.length} Kategori, ${selectedMenuIds.length} Menü, ${selectedVariantIds.length} Ürün Varyantı`}
                  </strong>
                </div>
              </div>
            </div>

            {/* Pre-save Notice */}
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <AlertCircle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Full-Replace Kaydetme Bilgilendirmesi</span>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Kaydetme işlemi kampanya kapsam listelerini (şubeler, kanallar, kategoriler, menüler ve varyantlar) bu formdaki tam liste ile güncelleyecektir.
                </p>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setActiveSection('scope')}
                className="btn btn-secondary text-xs"
              >
                ⬅ Geri
              </button>
              <button
                type="submit"
                disabled={submitting || !canManage}
                className="btn btn-primary text-xs flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700"
              >
                <Save size={14} />
                <span>{submitting ? 'Kaydediliyor...' : mode === 'create' ? 'Kampanyayı Oluştur' : 'Değişiklikleri Kaydet'}</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </Drawer>
  );
};

export default CampaignFormDrawer;
