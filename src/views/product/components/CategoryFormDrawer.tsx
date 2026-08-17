import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Tag,
  FolderTree,
  AlertCircle,
  FolderPlus,
  FolderEdit,
  Loader2,
  RefreshCw,
  Info,
  Check,
} from 'lucide-react';
import {
  categoryService,
  type CreateProductCategoryDto,
  type ProductCategoryDto,
  type UpdateProductCategoryDto,
} from '../../../api/services/product/categoryService';
import Drawer from '../../../components/common/Drawer';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';

export interface CategoryFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  category?: ProductCategoryDto | null;
  categoryId?: string | null;
  onSuccess: (category: ProductCategoryDto, mode: 'create' | 'edit') => void;
  onErrorToast?: (message: string) => void;
}

export interface HierarchicalCategoryOption {
  id: string;
  name: string;
  code: string;
  level: number;
  displayName: string;
}

export function buildHierarchicalCategoryOptions(
  categories: ProductCategoryDto[],
  currentCategoryId?: string | null
): HierarchicalCategoryOption[] {
  // 1. Determine all descendants of currentCategoryId (cycle prevention)
  const excludedIds = new Set<string>();
  if (currentCategoryId) {
    excludedIds.add(currentCategoryId);
    let added = true;
    while (added) {
      added = false;
      for (const cat of categories) {
        if (cat.parentCategoryId && excludedIds.has(cat.parentCategoryId) && !excludedIds.has(cat.id)) {
          excludedIds.add(cat.id);
          added = true;
        }
      }
    }
  }

  // 2. Filter for active categories and not excluded
  const activeCandidates = categories.filter(
    (c) => c.isActive !== false && !excludedIds.has(c.id)
  );

  // 3. Build parentId -> children map
  const activeIds = new Set(activeCandidates.map((c) => c.id));
  const childrenMap = new Map<string | null, ProductCategoryDto[]>();

  for (const cat of activeCandidates) {
    const parentKey =
      cat.parentCategoryId && activeIds.has(cat.parentCategoryId)
        ? cat.parentCategoryId
        : null;
    if (!childrenMap.has(parentKey)) {
      childrenMap.set(parentKey, []);
    }
    childrenMap.get(parentKey)!.push(cat);
  }

  // Sort by displayOrder then name
  for (const [, list] of childrenMap.entries()) {
    list.sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name)
    );
  }

  // 4. Depth-first traversal
  const result: HierarchicalCategoryOption[] = [];

  function traverse(parentId: string | null, level: number) {
    const children = childrenMap.get(parentId) || [];
    for (const child of children) {
      const prefix = level === 0 ? '' : `${'— '.repeat(level)}↳ `;
      result.push({
        id: child.id,
        name: child.name,
        code: child.code,
        level,
        displayName: `${prefix}${child.name} (${child.code || 'CAT'})`,
      });
      traverse(child.id, level + 1);
    }
  }

  traverse(null, 0);

  // Catch any remaining activeCandidates not traversed
  const traversedIds = new Set(result.map((r) => r.id));
  for (const cat of activeCandidates) {
    if (!traversedIds.has(cat.id)) {
      result.push({
        id: cat.id,
        name: cat.name,
        code: cat.code,
        level: 0,
        displayName: `${cat.name} (${cat.code || 'CAT'})`,
      });
    }
  }

  return result;
}

interface FormState {
  name: string;
  code: string;
  parentCategoryId: string;
  description: string;
  iconUrl: string;
  colorCode: string;
  displayOrder: number;
  taxRate: number | '';
}

const PRESET_COLORS = [
  '#0EA5E9', // Sky
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EF4444', // Rose/Red
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#6366F1', // Indigo
  '#64748B', // Slate
];

const DEFAULT_FORM_STATE: FormState = {
  name: '',
  code: '',
  parentCategoryId: '',
  description: '',
  iconUrl: '',
  colorCode: '#0EA5E9',
  displayOrder: 0,
  taxRate: '',
};

export const CategoryFormDrawer: React.FC<CategoryFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  category,
  categoryId,
  onSuccess,
  onErrorToast,
}) => {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM_STATE);
  const [initialForm, setInitialForm] = useState<FormState>(DEFAULT_FORM_STATE);

  const [parentOptions, setParentOptions] = useState<HierarchicalCategoryOption[]>([]);
  const [loadingCategory, setLoadingCategory] = useState(false);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [iconLoadError, setIconLoadError] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const activeCategoryId = categoryId || category?.id || null;

  // Check if form has unsaved changes
  const isDirty = useCallback((): boolean => {
    return (
      form.name !== initialForm.name ||
      form.code !== initialForm.code ||
      form.parentCategoryId !== initialForm.parentCategoryId ||
      form.description !== initialForm.description ||
      form.iconUrl !== initialForm.iconUrl ||
      form.colorCode !== initialForm.colorCode ||
      form.displayOrder !== initialForm.displayOrder ||
      form.taxRate !== initialForm.taxRate
    );
  }, [form, initialForm]);

  useUnsavedChangesWarning(isOpen && isDirty());

  // Safe close with dirty confirmation
  const handleRequestClose = useCallback(() => {
    if (submitting) return;

    if (isDirty()) {
      const confirmed = window.confirm(
        'Kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?'
      );
      if (!confirmed) return;
    }
    onClose();
  }, [isDirty, submitting, onClose]);

  // Load category details and hierarchical parent options when opened
  const loadData = useCallback(async () => {
    setFieldErrors({});
    setGeneralError(null);
    setFetchError(null);
    setIconLoadError(false);

    // Fetch category tree for hierarchical parent selection
    setLoadingLookup(true);
    try {
      // getList provides full category nodes with parentCategoryId and isActive
      const allCategories = await categoryService.getList();
      const hierarchicalOpts = buildHierarchicalCategoryOptions(
        allCategories || [],
        activeCategoryId
      );
      setParentOptions(hierarchicalOpts);
    } catch {
      // Fallback: try lookup if getList fails
      try {
        const lookupList = await categoryService.getLookup();
        const fallbackOpts: HierarchicalCategoryOption[] = (lookupList || [])
          .filter((item) => item.id !== activeCategoryId)
          .map((item) => ({
            id: item.id,
            name: item.name,
            code: item.code,
            level: 0,
            displayName: `${item.name} (${item.code || 'CAT'})`,
          }));
        setParentOptions(fallbackOpts);
      } catch {
        setParentOptions([]);
      }
    } finally {
      setLoadingLookup(false);
    }

    if (mode === 'edit' && activeCategoryId) {
      setLoadingCategory(true);
      try {
        const freshCategory = await categoryService.get(activeCategoryId);
        const state: FormState = {
          name: freshCategory.name || '',
          code: freshCategory.code || '',
          parentCategoryId: freshCategory.parentCategoryId || '',
          description: freshCategory.description || '',
          iconUrl: freshCategory.iconUrl || '',
          colorCode: freshCategory.colorCode || '#0EA5E9',
          displayOrder: freshCategory.displayOrder ?? 0,
          taxRate: freshCategory.taxRate ?? '',
        };
        setForm(state);
        setInitialForm(state);
      } catch (err: any) {
        // Fallback to passed category prop if get fails
        if (category) {
          const fallbackState: FormState = {
            name: category.name || '',
            code: category.code || '',
            parentCategoryId: category.parentCategoryId || '',
            description: category.description || '',
            iconUrl: category.iconUrl || '',
            colorCode: category.colorCode || '#0EA5E9',
            displayOrder: category.displayOrder ?? 0,
            taxRate: category.taxRate ?? '',
          };
          setForm(fallbackState);
          setInitialForm(fallbackState);
        } else {
          setFetchError(
            err?.message || 'Kategori detayları yüklenemedi. Lütfen tekrar deneyin.'
          );
        }
      } finally {
        setLoadingCategory(false);
      }
    } else {
      setForm(DEFAULT_FORM_STATE);
      setInitialForm(DEFAULT_FORM_STATE);
    }

    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);
  }, [mode, activeCategoryId, category]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  useEffect(() => {
    setIconLoadError(false);
  }, [form.iconUrl]);

  if (!isOpen) return null;

  const handleFieldChange = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
    if (generalError) {
      setGeneralError(null);
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!form.name.trim()) {
      errors.name = 'Kategori adı zorunludur.';
    } else if (form.name.length > 100) {
      errors.name = 'Kategori adı maksimum 100 karakter olabilir.';
    }

    if (!form.code.trim()) {
      errors.code = 'Kategori kodu zorunludur.';
    } else if (form.code.length > 50) {
      errors.code = 'Kategori kodu maksimum 50 karakter olabilir.';
    }

    if (form.description && form.description.length > 500) {
      errors.description = 'Açıklama maksimum 500 karakter olabilir.';
    }

    if (form.iconUrl && form.iconUrl.length > 500) {
      errors.iconUrl = 'İkon URL maksimum 500 karakter olabilir.';
    }

    if (form.colorCode && form.colorCode.length > 20) {
      errors.colorCode = 'Renk kodu maksimum 20 karakter olabilir.';
    }
    if (form.taxRate !== '' && (form.taxRate < 0 || form.taxRate > 100)) {
      errors.taxRate = 'KDV oranı 0 ile 100 arasında olmalıdır.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;

    setGeneralError(null);

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      let resultCategory: ProductCategoryDto;

      if (mode === 'edit' && activeCategoryId) {
        const updatePayload: UpdateProductCategoryDto = {
          name: form.name.trim(),
          description: form.description.trim() ? form.description.trim() : null,
          parentCategoryId: form.parentCategoryId || null,
          iconUrl: form.iconUrl.trim() ? form.iconUrl.trim() : null,
          colorCode: form.colorCode.trim() ? form.colorCode.trim() : null,
          displayOrder: Number(form.displayOrder) || 0,
          taxRate: form.taxRate === '' ? null : Number(form.taxRate),
        };
        resultCategory = await categoryService.updateCategory(activeCategoryId, updatePayload);
      } else {
        const createPayload: CreateProductCategoryDto = {
          name: form.name.trim(),
          code: form.code.trim(),
          description: form.description.trim() ? form.description.trim() : null,
          parentCategoryId: form.parentCategoryId || null,
          iconUrl: form.iconUrl.trim() ? form.iconUrl.trim() : null,
          colorCode: form.colorCode.trim() ? form.colorCode.trim() : null,
          displayOrder: Number(form.displayOrder) || 0,
          taxRate: form.taxRate === '' ? null : Number(form.taxRate),
        };
        resultCategory = await categoryService.createCategory(createPayload);
      }

      onSuccess(resultCategory, mode);
      onClose();
    } catch (err: any) {
      const errCode = err?.code || err?.response?.data?.error?.code;
      const status = err?.status || err?.response?.status;
      const valErrors = err?.validationErrors || err?.response?.data?.error?.validationErrors;
      const message = err?.message || 'Kategori kaydedilemedi. Lütfen tekrar deneyin.';

      if (
        errCode === 'Product:DuplicateCategoryCode' ||
        errCode === 'DuplicateCategoryCode' ||
        (typeof errCode === 'string' && errCode.includes('DuplicateCategoryCode'))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          code: 'Bu kategori kodu zaten kullanılıyor.',
        }));
      } else if (
        errCode === 'Product:ParentCategoryNotFound' ||
        errCode === 'ParentCategoryNotFound' ||
        (typeof errCode === 'string' && errCode.includes('ParentCategoryNotFound'))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          parentCategoryId: 'Seçilen üst kategori artık mevcut değil.',
        }));
      } else if (status === 403) {
        const authMsg =
          mode === 'edit'
            ? 'Kategori güncelleme yetkiniz yok.'
            : 'Kategori oluşturma yetkiniz yok.';
        setGeneralError(authMsg);
        if (onErrorToast) onErrorToast(authMsg);
      } else if (Array.isArray(valErrors) && valErrors.length > 0) {
        const newFieldErrors: Record<string, string> = {};
        valErrors.forEach((ve: any) => {
          if (ve.members && ve.members.length > 0) {
            const fieldName = ve.members[0].toLowerCase();
            newFieldErrors[fieldName] = ve.message;
          }
        });
        setFieldErrors((prev) => ({ ...prev, ...newFieldErrors }));
      } else if (status === 400) {
        setGeneralError(message || 'Girdiğiniz bilgileri kontrol ediniz.');
      } else {
        const netMsg = 'Kategori kaydedilemedi. Lütfen tekrar deneyin.';
        setGeneralError(netMsg);
        if (onErrorToast) onErrorToast(netMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isCreate = mode === 'create';

  const drawerFooter = (
    <div className="flex items-center justify-end gap-3">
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
        onClick={() => handleSubmit()}
        disabled={submitting || loadingCategory}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <span>{isCreate ? 'Kategoriyi Kaydet' : 'Değişiklikleri Kaydet'}</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={isCreate ? 'Yeni Kategori Ekle' : 'Kategori Düzenle'}
      subtitle={
        isCreate
          ? 'Menünüz için yeni bir ürün kategorisi oluşturun.'
          : 'Kategori detaylarını ve görünüm özelliklerini güncelleyin.'
      }
      icon={isCreate ? FolderPlus : FolderEdit}
      placement="right"
      widthClass="max-w-lg"
      footer={drawerFooter}
    >
      {/* Loading state for edit mode detail fetching */}
      {loadingCategory ? (
        <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Kategori detayları yükleniyor...</p>
        </div>
      ) : fetchError ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="w-4 h-4" />
            <span>Veri Yükleme Hatası</span>
          </div>
          <p className="text-xs">{fetchError}</p>
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tekrar Dene</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} id="category-form" className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{generalError}</span>
            </div>
          )}

          {/* Live Badge Preview Card */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Canlı Kategori Önizleme
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {form.colorCode || '#0EA5E9'}
              </span>
            </div>

            <div className="flex items-center gap-3.5 bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border shadow-xs transition-all"
                style={{
                  backgroundColor: form.colorCode ? `${form.colorCode}18` : '#0EA5E918',
                  borderColor: form.colorCode || '#0EA5E9',
                  color: form.colorCode || '#0EA5E9',
                }}
              >
                {form.iconUrl && !iconLoadError ? (
                  <img
                    src={form.iconUrl}
                    alt="preview"
                    className="w-6 h-6 object-contain"
                    onError={() => setIconLoadError(true)}
                  />
                ) : (
                  <Tag className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-slate-900 truncate text-sm">
                    {form.name || 'Kategori Adı'}
                  </h4>
                  {form.code && (
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      {form.code}
                    </span>
                  )}
                </div>
                {form.description && (
                  <p className="text-xs text-slate-500 truncate mt-0.5">{form.description}</p>
                )}
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            {/* Kategori Adı */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="category-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kategori Adı <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    form.name.length > 100
                      ? 'text-rose-500 font-bold'
                      : 'text-slate-400'
                  }`}
                >
                  {form.name.length} / 100
                </span>
              </div>
              <input
                id="category-name"
                ref={nameInputRef}
                type="text"
                maxLength={100}
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                disabled={submitting}
                placeholder="Örn: Sıcak İçecekler"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  fieldErrors.name
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.name}</span>
                </p>
              )}
            </div>

            {/* Kategori Kodu */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="category-code"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kategori Kodu <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400 font-mono">
                  {form.code.length} / 50
                </span>
              </div>
              <input
                id="category-code"
                type="text"
                maxLength={50}
                value={form.code}
                onChange={(e) => handleFieldChange('code', e.target.value.toUpperCase())}
                disabled={submitting || !isCreate}
                placeholder="Örn: BEV-HOT"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  fieldErrors.code
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Kaydedildikten sonra değiştirilemez.</span>
              </p>
              {fieldErrors.code && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.code}</span>
                </p>
              )}
            </div>

            {/* Üst Kategori */}
            <div>
              <label
                htmlFor="parent-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Üst Kategori
              </label>
              <div className="relative">
                <select
                  id="parent-category"
                  value={form.parentCategoryId}
                  onChange={(e) => handleFieldChange('parentCategoryId', e.target.value)}
                  disabled={submitting || loadingLookup}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm font-medium focus:outline-none transition-all appearance-none cursor-pointer disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed bg-white ${
                    fieldErrors.parentCategoryId
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                >
                  <option value="">-- Ana Kategori (Üst Kategori Yok) --</option>
                  {parentOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.displayName}
                    </option>
                  ))}
                </select>
                <FolderTree className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              {fieldErrors.parentCategoryId && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.parentCategoryId}</span>
                </p>
              )}
            </div>

            {/* Sıralama Önceliği */}
            <div>
              <label
                htmlFor="display-order"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Sıralama Önceliği
              </label>
              <input
                id="display-order"
                type="number"
                min={0}
                max={9999}
                value={form.displayOrder}
                onChange={(e) => handleFieldChange('displayOrder', Number(e.target.value))}
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
              {fieldErrors.displayOrder && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.displayOrder}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="category-tax-rate" className="block text-xs font-semibold text-slate-700 mb-1">
                KDV Oranı (%)
              </label>
              <input
                id="category-tax-rate"
                type="number"
                min={0}
                max={100}
                step="any"
                value={form.taxRate}
                onChange={(e) => handleFieldChange('taxRate', e.target.value === '' ? '' : Number(e.target.value))}
                disabled={submitting}
                placeholder="Varsayılan"
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-slate-900 text-sm focus:outline-none transition-all disabled:bg-slate-100 ${fieldErrors.taxRate ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/20' : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'}`}
              />
              <p className="mt-1 text-[11px] text-slate-500">Boş bırakıldığında ürün ayarlarındaki varsayılan KDV kullanılır.</p>
              {fieldErrors.taxRate && <p className="mt-1 text-xs text-rose-500 font-medium">{fieldErrors.taxRate}</p>}
            </div>

            {/* Açıklama */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="category-description"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Açıklama
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    form.description.length > 500
                      ? 'text-rose-500 font-bold'
                      : 'text-slate-400'
                  }`}
                >
                  {form.description.length} / 500
                </span>
              </div>
              <textarea
                id="category-description"
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                disabled={submitting}
                placeholder="Kategoriye dair kısa açıklama veya not..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm focus:outline-none transition-all resize-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed bg-white ${
                  fieldErrors.description
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.description}</span>
                </p>
              )}
            </div>

            {/* İkon URL */}
            <div>
              <label
                htmlFor="icon-url"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                İkon Görsel URL
              </label>
              <input
                id="icon-url"
                type="text"
                maxLength={500}
                value={form.iconUrl}
                onChange={(e) => handleFieldChange('iconUrl', e.target.value)}
                disabled={submitting}
                placeholder="https://example.com/icons/coffee.png"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm focus:outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed bg-white ${
                  fieldErrors.iconUrl
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {fieldErrors.iconUrl && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.iconUrl}</span>
                </p>
              )}
            </div>

            {/* Tema / Vurgu Rengi */}
            <div>
              <label
                htmlFor="color-code"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Tema / Vurgu Rengi
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    id="color-code-picker"
                    value={form.colorCode || '#0EA5E9'}
                    onChange={(e) => handleFieldChange('colorCode', e.target.value)}
                    disabled={submitting}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-slate-300 bg-white p-0.5 shrink-0 disabled:cursor-not-allowed"
                  />
                  <input
                    type="text"
                    id="color-code"
                    maxLength={20}
                    value={form.colorCode}
                    onChange={(e) => handleFieldChange('colorCode', e.target.value)}
                    placeholder="#0EA5E9"
                    disabled={submitting}
                    className={`flex-1 px-3 py-2 rounded-xl border font-mono text-sm uppercase bg-white text-slate-900 focus:outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                      fieldErrors.colorCode
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                </div>
                {/* Hızlı Renk Paleti */}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFieldChange('colorCode', c)}
                      className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 flex items-center justify-center cursor-pointer ${
                        form.colorCode?.toUpperCase() === c.toUpperCase()
                          ? 'ring-2 ring-emerald-500 ring-offset-2 scale-110'
                          : 'border-white/50 shadow-xs'
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    >
                      {form.colorCode?.toUpperCase() === c.toUpperCase() && (
                        <Check className="w-3 h-3 text-white drop-shadow-xs" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
              {fieldErrors.colorCode && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.colorCode}</span>
                </p>
              )}
            </div>
          </div>
        </form>
      )}
    </Drawer>
  );
};

export default CategoryFormDrawer;
