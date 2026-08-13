import React, { useState, useEffect, useRef } from 'react';
import {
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
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../../components/common/Modal';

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

    const fetchLookup = async () => {
      setLoadingLookup(true);
      try {
        const list = await categoryService.getLookup();
        const filtered =
          mode === 'edit' && category
            ? (list || []).filter((item) => item.id !== category.id)
            : list || [];
        setParentCategories(filtered);
      } catch {
        setParentCategories([]);
      } finally {
        setLoadingLookup(false);
      }
    };

    fetchLookup();

    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);
  }, [isOpen, mode, category]);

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
    <Modal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-[560px]">
      <ModalHeader
        title={isCreate ? 'Yeni Kategori Ekle' : 'Kategori Düzenle'}
        subtitle={
          isCreate
            ? 'Menünüz için yeni bir ürün kategorisi oluşturun.'
            : 'Kategori detaylarını ve görünüm özelliklerini güncelleyin.'
        }
        icon={isCreate ? FolderPlus : FolderEdit}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-500/10"
        badgeBorderClass="border-emerald-500/20"
        onClose={onClose}
      />

      <ModalBody error={generalError}>
        <form onSubmit={handleSubmit} id="category-form" className="space-y-4.5">
          {/* Live Preview Info Card */}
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
            {/* Kategori Adı */}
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
                disabled={submitting}
                placeholder="Örn: Sıcak İçecekler"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none ${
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
              <label htmlFor="category-code" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori Kodu <span className="text-rose-500">*</span>
              </label>
              <input
                id="category-code"
                type="text"
                maxLength={50}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                disabled={submitting || !isCreate}
                placeholder="Örn: BEV-HOT"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase bg-white text-slate-900 transition-all focus:outline-none ${
                  fieldErrors.code
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {fieldErrors.code && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{fieldErrors.code}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Üst Kategori */}
            <div>
              <label htmlFor="parent-category" className="block text-xs font-semibold text-slate-700 mb-1">
                Üst Kategori
              </label>
              <div className="relative">
                <select
                  id="parent-category"
                  value={parentCategoryId}
                  onChange={(e) => setParentCategoryId(e.target.value)}
                  disabled={submitting || loadingLookup}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all appearance-none cursor-pointer"
                >
                  <option value="">-- Ana Kategori (Üst Kategori Yok) --</option>
                  {parentCategories.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code || 'CAT'})
                    </option>
                  ))}
                </select>
                <FolderTree className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Görüntülenme Sırası */}
            <div>
              <label htmlFor="display-order" className="block text-xs font-semibold text-slate-700 mb-1">
                Sıralama Önceliği
              </label>
              <input
                id="display-order"
                type="number"
                min={0}
                max={9999}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          {/* Açıklama */}
          <div>
            <label htmlFor="category-description" className="block text-xs font-semibold text-slate-700 mb-1">
              Açıklama
            </label>
            <textarea
              id="category-description"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
              placeholder="Kategoriye dair kısa açıklama veya not..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* İkon URL */}
            <div>
              <label htmlFor="icon-url" className="block text-xs font-semibold text-slate-700 mb-1">
                İkon Görsel URL
              </label>
              <input
                id="icon-url"
                type="text"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                disabled={submitting}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            {/* Renk Kodu */}
            <div>
              <label htmlFor="color-code" className="block text-xs font-semibold text-slate-700 mb-1">
                Tema / Vurgu Rengi
              </label>
              <div className="flex items-center gap-2">
                <input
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
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm uppercase bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        </form>
      </ModalBody>

      <ModalFooter
        onCancel={onClose}
        onSubmit={handleSubmit}
        submitting={submitting}
        cancelText="Vazgeç"
        submitText={isCreate ? 'Kategoriyi Kaydet' : 'Değişiklikleri Kaydet'}
      />
    </Modal>
  );
};

export default CategoryFormModal;
