import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Loader2,
  Tag,
  FolderTree,
  AlertCircle,
  HelpCircle,
  FolderPlus,
  FolderEdit,
} from 'lucide-react';
import {
  categoryService,
  type CategoryLookupDto,
  type CreateProductCategoryDto,
  type ProductCategoryDto,
  type CreateUpdateCategoryDto,
} from '../../../api/services/product/categoryService';

export interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  category?: ProductCategoryDto | null;
  onSuccess: (category: ProductCategoryDto, mode: 'create' | 'edit') => void;
  onErrorToast?: (message: string) => void;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  mode,
  category,
  onSuccess,
  onErrorToast,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [parentCategoryId, setParentCategoryId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [colorCode, setColorCode] = useState('#0EA5E9');
  const [displayOrder, setDisplayOrder] = useState<number>(0);

  const [parentCategories, setParentCategories] = useState<CategoryLookupDto[]>([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [iconLoadError, setIconLoadError] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Initialize form state when modal opens or category changes
  useEffect(() => {
    if (!isOpen) return;

    setFieldErrors({});
    setGeneralError(null);
    setIconLoadError(false);

    if (mode === 'edit' && category) {
      setName(category.name || '');
      setCode(category.code || '');
      setParentCategoryId(category.parentCategoryId || '');
      setDescription(category.description || '');
      setIconUrl(category.iconUrl || '');
      setColorCode(category.colorCode || '#0EA5E9');
      setDisplayOrder(category.displayOrder ?? 0);
    } else {
      setName('');
      setCode('');
      setParentCategoryId('');
      setDescription('');
      setIconUrl('');
      setColorCode('#0EA5E9');
      setDisplayOrder(0);
    }

    // Fetch active parent category lookups
    const fetchLookup = async () => {
      setLoadingLookup(true);
      try {
        const list = await categoryService.getLookup();
        // In edit mode, filter out self to prevent recursive parent selection
        const filtered = mode === 'edit' && category
          ? (list || []).filter((item) => item.id !== category.id)
          : (list || []);
        setParentCategories(filtered);
      } catch {
        setParentCategories([]);
      } finally {
        setLoadingLookup(false);
      }
    };

    fetchLookup();

    // Auto-focus first input
    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);
  }, [isOpen, mode, category]);

  // Handle Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset icon load error state when URL changes
  useEffect(() => {
    setIconLoadError(false);
  }, [iconUrl]);

  if (!isOpen) return null;

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = 'Kategori adı zorunludur.';
    } else if (name.length > 100) {
      errors.name = 'Kategori adı maksimum 100 karakter olabilir.';
    }

    if (!code.trim()) {
      errors.code = 'Kategori kodu zorunludur.';
    } else if (code.length > 50) {
      errors.code = 'Kategori kodu maksimum 50 karakter olabilir.';
    }

    if (description && description.length > 500) {
      errors.description = 'Açıklama maksimum 500 karakter olabilir.';
    }

    if (iconUrl && iconUrl.length > 500) {
      errors.iconUrl = 'İkon URL maksimum 500 karakter olabilir.';
    }

    if (colorCode && colorCode.length > 20) {
      errors.colorCode = 'Renk kodu maksimum 20 karakter olabilir.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      let resultCategory: ProductCategoryDto;

      if (mode === 'edit' && category) {
        const updatePayload: CreateUpdateCategoryDto = {
          name: name.trim(),
          code: code.trim(),
          description: description.trim() ? description.trim() : null,
          parentCategoryId: parentCategoryId || null,
          iconUrl: iconUrl.trim() ? iconUrl.trim() : null,
          colorCode: colorCode.trim() ? colorCode.trim() : null,
          displayOrder: Number(displayOrder) || 0,
        };
        resultCategory = await categoryService.updateCategory(category.id, updatePayload);
      } else {
        const createPayload: CreateProductCategoryDto = {
          name: name.trim(),
          code: code.trim(),
          description: description.trim() ? description.trim() : null,
          parentCategoryId: parentCategoryId || null,
          iconUrl: iconUrl.trim() ? iconUrl.trim() : null,
          colorCode: colorCode.trim() ? colorCode.trim() : null,
          displayOrder: Number(displayOrder) || 0,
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

      if (errCode === 'Product:DuplicateCategoryCode') {
        setFieldErrors((prev) => ({
          ...prev,
          code: 'Bu kategori kodu zaten kullanılıyor.',
        }));
      } else if (errCode === 'Product:ParentCategoryNotFound') {
        setFieldErrors((prev) => ({
          ...prev,
          parentCategoryId: 'Seçilen üst kategori artık mevcut değil. Listeyi yenileyip tekrar deneyin.',
        }));
      } else if (status === 403) {
        const authMsg = mode === 'edit' ? 'Kategori güncelleme yetkiniz yok.' : 'Kategori oluşturma yetkiniz yok.';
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
        setFieldErrors(newFieldErrors);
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

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative w-full max-w-[560px] max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header - Light Theme */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-200 bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm transition-colors"
              style={{ backgroundColor: colorCode || '#0EA5E9' }}
            >
              {isCreate ? <FolderPlus className="w-5 h-5" /> : <FolderEdit className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="modal-title" className="text-lg font-bold text-slate-900">
                {isCreate ? 'Yeni Kategori Ekle' : 'Kategori Düzenle'}
              </h2>
              <p className="text-xs text-slate-500">
                {isCreate
                  ? 'Menünüz için yeni bir ürün kategorisi oluşturun.'
                  : 'Kategori detaylarını ve görünüm özelliklerini güncelleyin.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Error Banner if any */}
        {generalError && (
          <div className="px-6 py-3 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        {/* Modal Body Form - Light Theme */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4.5 bg-white">
          {/* Live Preview Info Card - Light Theme */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3.5 shadow-xs">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-xs transition-colors"
              style={{
                backgroundColor: colorCode ? `${colorCode}18` : '#0EA5E918',
                borderColor: colorCode || '#0EA5E9',
                color: colorCode || '#0EA5E9',
              }}
            >
              {iconUrl && !iconLoadError ? (
                <img
                  src={iconUrl}
                  alt="preview"
                  className="w-5 h-5 object-contain"
                  onError={() => setIconLoadError(true)}
                />
              ) : (
                <Tag className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Canlı Rozet Önizleme
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-bold text-slate-900 truncate text-sm">
                  {name || 'Kategori Adı'}
                </span>
                {code && (
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                    {code}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 1. Kategori Adı */}
            <div>
              <label htmlFor="category-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori Adı <span className="text-rose-500">*</span>
              </label>
              <input
                id="category-name"
                ref={nameInputRef}
                type="text"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Soğuk İçecekler"
                disabled={submitting}
                aria-invalid={!!fieldErrors.name}
                aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                className={`w-full px-3 py-2 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 bg-white text-slate-900 placeholder:text-slate-400 ${
                  fieldErrors.name
                    ? 'border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                }`}
              />
              {fieldErrors.name && (
                <p id="name-error" className="mt-1 text-xs text-rose-500 font-medium">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            {/* 2. Kategori Kodu */}
            <div>
              <label htmlFor="category-code" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori Kodu <span className="text-rose-500">*</span>
              </label>
              <input
                id="category-code"
                type="text"
                maxLength={50}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Örn: COLD_DRINKS"
                disabled={submitting || !isCreate}
                aria-invalid={!!fieldErrors.code}
                aria-describedby={fieldErrors.code ? 'code-error' : 'code-help'}
                className={`w-full px-3 py-2 rounded-xl border text-sm font-mono transition-colors focus:outline-none focus:ring-2 ${
                  !isCreate
                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed border-slate-200 font-semibold'
                    : fieldErrors.code
                    ? 'bg-white text-slate-900 border-rose-500 focus:ring-rose-500/20'
                    : 'bg-white text-slate-900 border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                }`}
              />
              <div id="code-help" className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <HelpCircle className="w-3 h-3 text-slate-400 shrink-0" />
                <span>Kod kaydedildikten sonra değiştirilemez.</span>
              </div>
              {fieldErrors.code && (
                <p id="code-error" className="mt-1 text-xs text-rose-500 font-medium">
                  {fieldErrors.code}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 3. Üst Kategori */}
            <div>
              <label htmlFor="category-parent" className="block text-xs font-semibold text-slate-700 mb-1">
                Üst Kategori
              </label>
              <div className="relative">
                <select
                  id="category-parent"
                  value={parentCategoryId}
                  onChange={(e) => setParentCategoryId(e.target.value)}
                  disabled={submitting || loadingLookup}
                  aria-invalid={!!fieldErrors.parentCategoryId}
                  aria-describedby={fieldErrors.parentCategoryId ? 'parent-error' : undefined}
                  className={`w-full px-3 py-2 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 bg-white text-slate-900 appearance-none ${
                    fieldErrors.parentCategoryId
                      ? 'border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                  }`}
                >
                  <option value="">Ana Kategori (Yok)</option>
                  {parentCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
                {loadingLookup && (
                  <div className="absolute right-3 top-2.5">
                    <Loader2 className="w-4 h-4 text-sky-500 animate-spin" />
                  </div>
                )}
              </div>
              {fieldErrors.parentCategoryId && (
                <p id="parent-error" className="mt-1 text-xs text-rose-500 font-medium">
                  {fieldErrors.parentCategoryId}
                </p>
              )}
            </div>

            {/* 7. Görüntüleme Sırası */}
            <div>
              <label htmlFor="category-display-order" className="block text-xs font-semibold text-slate-700 mb-1">
                Görüntüleme Sırası
              </label>
              <input
                id="category-display-order"
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(parseInt(e.target.value, 10) || 0)}
                disabled={submitting}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm transition-colors focus:outline-none focus:border-sky-500 bg-white text-slate-900"
              />
            </div>
          </div>

          {/* 4. Açıklama */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="category-description" className="block text-xs font-semibold text-slate-700">
                Açıklama
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                {description.length}/500
              </span>
            </div>
            <textarea
              id="category-description"
              rows={2.5}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kategori hakkında açıklayıcı detaylar..."
              disabled={submitting}
              aria-invalid={!!fieldErrors.description}
              aria-describedby={fieldErrors.description ? 'desc-error' : undefined}
              className={`w-full px-3 py-2 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 bg-white text-slate-900 placeholder:text-slate-400 resize-none ${
                fieldErrors.description
                  ? 'border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
              }`}
            />
            {fieldErrors.description && (
              <p id="desc-error" className="mt-1 text-xs text-rose-500 font-medium">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 5. İkon URL */}
            <div>
              <label htmlFor="category-icon-url" className="block text-xs font-semibold text-slate-700 mb-1">
                İkon URL
              </label>
              <input
                id="category-icon-url"
                type="text"
                maxLength={500}
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://example.com/icon.svg"
                disabled={submitting}
                aria-invalid={!!fieldErrors.iconUrl}
                aria-describedby={fieldErrors.iconUrl ? 'icon-error' : undefined}
                className={`w-full px-3 py-2 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 bg-white text-slate-900 placeholder:text-slate-400 ${
                  fieldErrors.iconUrl
                    ? 'border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                }`}
              />
              {fieldErrors.iconUrl && (
                <p id="icon-error" className="mt-1 text-xs text-rose-500 font-medium">
                  {fieldErrors.iconUrl}
                </p>
              )}
            </div>

            {/* 6. Renk */}
            <div>
              <label htmlFor="category-color" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori Rengi
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="category-color"
                  type="color"
                  value={colorCode || '#0EA5E9'}
                  onChange={(e) => setColorCode(e.target.value)}
                  disabled={submitting}
                  className="w-9 h-9 rounded-xl cursor-pointer border border-slate-300 bg-white p-0.5 shrink-0"
                />
                <input
                  type="text"
                  maxLength={20}
                  value={colorCode}
                  onChange={(e) => setColorCode(e.target.value)}
                  placeholder="#0EA5E9"
                  disabled={submitting}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm uppercase bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>
              {fieldErrors.colorCode && (
                <p className="mt-1 text-xs text-rose-500 font-medium">
                  {fieldErrors.colorCode}
                </p>
              )}
            </div>
          </div>
        </form>

        {/* Modal Footer Actions - Light Theme */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/90 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors disabled:opacity-50"
          >
            Vazgeç
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition-all shadow-md shadow-sky-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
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
      </div>
    </div>
  );
};

export default CategoryFormModal;
