import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Truck,
  AlertCircle,
  Loader2,
  RefreshCw,
  Info,
  UserPlus,
  Edit3,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';
import {
  supplierService,
  type SupplierDto,
  type CreateSupplierDto,
  type UpdateSupplierDto,
} from '../../../api/services';
import { supplierSchema, supplierUpdateSchema } from '../../../schemas/supplier';
import queryClient from '../../../api/queryClient';

export interface SupplierFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  supplier?: SupplierDto | null;
  onSuccess: (supplier: SupplierDto, mode: 'create' | 'edit') => void;
  onErrorToast?: (message: string) => void;
}

interface FormState {
  title: string;
  code: string;
  taxNumber: string;
  identityNumber: string;
  taxOffice: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  description: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  code: '',
  taxNumber: '',
  identityNumber: '',
  taxOffice: '',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  description: '',
};

const toFormState = (s: SupplierDto): FormState => ({
  title: s.title || '',
  code: s.code || '',
  taxNumber: s.taxNumber || '',
  identityNumber: s.identityNumber || '',
  taxOffice: s.taxOffice || '',
  contactName: s.contactName || '',
  phone: s.phone || '',
  email: s.email || '',
  address: s.address || '',
  description: s.description || '',
});

export const SupplierFormDrawer: React.FC<SupplierFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  supplier,
  onSuccess,
  onErrorToast,
}) => {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState<FormState>(EMPTY_FORM);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const isCreate = mode === 'create';

  const isDirty = useCallback(() => {
    return (
      form.title !== initialForm.title ||
      form.code !== initialForm.code ||
      form.taxNumber !== initialForm.taxNumber ||
      form.identityNumber !== initialForm.identityNumber ||
      form.taxOffice !== initialForm.taxOffice ||
      form.contactName !== initialForm.contactName ||
      form.phone !== initialForm.phone ||
      form.email !== initialForm.email ||
      form.address !== initialForm.address ||
      form.description !== initialForm.description
    );
  }, [form, initialForm]);

  useUnsavedChangesWarning(isOpen && isDirty());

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

  const loadData = useCallback(async () => {
    setFieldErrors({});
    setGeneralError(null);
    setFetchError(null);

    if (mode === 'edit' && supplier?.id) {
      setLoadingDetail(true);
      try {
        const fresh = await supplierService.get(supplier.id);
        const state = toFormState(fresh);
        setForm(state);
        setInitialForm(state);
      } catch {
        if (supplier) {
          const fallback = toFormState(supplier);
          setForm(fallback);
          setInitialForm(fallback);
        } else {
          setFetchError('Tedarikçi bilgileri yüklenemedi. Lütfen tekrar deneyin.');
        }
      } finally {
        setLoadingDetail(false);
      }
    } else {
      setForm(EMPTY_FORM);
      setInitialForm(EMPTY_FORM);
    }

    setTimeout(() => titleInputRef.current?.focus(), 100);
  }, [mode, supplier]);

  useEffect(() => {
    if (isOpen) loadData();
  }, [isOpen, loadData]);

  if (!isOpen) return null;

  // --- Helpers ---
  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (generalError) setGeneralError(null);
  };

  const validate = (): boolean => {
    const schema = isCreate ? supplierSchema : supplierUpdateSchema;
    const payload = isCreate
      ? form
      : { ...form, code: undefined };

    const result = schema.safeParse(payload);
    if (result.success) {
      setFieldErrors({});
      return true;
    }
    const errs: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as string;
      if (!errs[field]) errs[field] = issue.message;
    }
    setFieldErrors(errs);
    return false;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;
    setGeneralError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      let result: SupplierDto;
      if (isCreate) {
        const payload: CreateSupplierDto = {
          title: form.title.trim(),
          code: form.code.trim().toUpperCase(),
          taxNumber: form.taxNumber.trim() || undefined,
          identityNumber: form.identityNumber.trim() || undefined,
          taxOffice: form.taxOffice.trim() || undefined,
          contactName: form.contactName.trim() || undefined,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          description: form.description.trim() || undefined,
        };
        result = await supplierService.create(payload);
      } else {
        const payload: UpdateSupplierDto = {
          title: form.title.trim(),
          taxNumber: form.taxNumber.trim() || undefined,
          identityNumber: form.identityNumber.trim() || undefined,
          taxOffice: form.taxOffice.trim() || undefined,
          contactName: form.contactName.trim() || undefined,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          description: form.description.trim() || undefined,
        };
        result = await supplierService.update(supplier!.id, payload);
      }

      // Invalidate suppliers lookup cache so other components refresh
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['supplier-lookup'] });

      onSuccess(result, mode);
      onClose();
    } catch (err: any) {
      const errCode: string =
        err?.code ||
        err?.response?.data?.error?.code ||
        err?.response?.data?.code ||
        '';
      const status: number = err?.status || err?.response?.status;
      const valErrors =
        err?.validationErrors || err?.response?.data?.error?.validationErrors;
      const rawMessage: string =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        '';

      // --- Field-level duplicate mapping ---
      if (
        errCode === 'DuplicateSupplierCode' ||
        errCode.toLowerCase().includes('duplicatesuppliercode') ||
        rawMessage.toLowerCase().includes('kod') && rawMessage.toLowerCase().includes('kullanılıyor')
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          code: 'Bu tedarikçi kodu zaten kullanılmaktadır.',
        }));
        return;
      }

      if (
        errCode === 'DuplicateSupplierTaxNumber' ||
        errCode.toLowerCase().includes('taxnumber')
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          taxNumber: 'Bu VKN başka bir tedarikçi tarafından kullanılmaktadır.',
        }));
        return;
      }

      if (
        errCode === 'DuplicateSupplierIdentityNumber' ||
        errCode.toLowerCase().includes('identitynumber')
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          identityNumber: 'Bu TCKN başka bir tedarikçi tarafından kullanılmaktadır.',
        }));
        return;
      }

      // --- ABP validation errors mapped to fields ---
      if (Array.isArray(valErrors) && valErrors.length > 0) {
        const fieldErrs: Record<string, string> = {};
        for (const ve of valErrors) {
          const members: string[] = ve.members || [];
          const member = members[0]?.toLowerCase() || '';
          if (member && ve.message) fieldErrs[member] = ve.message;
        }
        if (Object.keys(fieldErrs).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...fieldErrs }));
          return;
        }
      }

      // --- HTTP-based fallbacks ---
      if (status === 403) {
        const msg =
          isCreate ? 'Tedarikçi oluşturma yetkiniz yok.' : 'Tedarikçi güncelleme yetkiniz yok.';
        setGeneralError(msg);
        if (onErrorToast) onErrorToast(msg);
      } else if (status === 400 || status === 422) {
        setGeneralError(rawMessage || 'Girdiğiniz bilgileri kontrol ediniz.');
      } else if (status === 409) {
        setGeneralError(rawMessage || 'Çakışma hatası: Bu tedarikçi kaydedilemiyor.');
      } else {
        const msg = 'Tedarikçi kaydedilemedi. Lütfen tekrar deneyin.';
        setGeneralError(msg);
        if (onErrorToast) onErrorToast(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // --- Reusable field renderer ---
  const renderField = (
    id: string,
    label: string,
    key: keyof FormState,
    opts?: {
      required?: boolean;
      disabled?: boolean;
      type?: string;
      placeholder?: string;
      hint?: string;
      maxLength?: number;
      mono?: boolean;
      uppercase?: boolean;
    }
  ) => {
    const err = fieldErrors[key];
    const value = form[key];
    const {
      required,
      disabled,
      type = 'text',
      placeholder,
      hint,
      maxLength,
      mono,
      uppercase,
    } = opts || {};

    return (
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
            {label}
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
          {maxLength && (
            <span
              className={`text-[11px] font-mono ${
                value.length > maxLength ? 'text-rose-500 font-bold' : 'text-slate-400'
              }`}
            >
              {value.length} / {maxLength}
            </span>
          )}
        </div>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) =>
            setField(key, uppercase ? e.target.value.toUpperCase() : e.target.value)
          }
          disabled={disabled || submitting}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
            mono ? 'font-mono' : ''
          } ${
            err
              ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
              : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
          }`}
        />
        {hint && !err && (
          <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{hint}</span>
          </p>
        )}
        {err && (
          <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{err}</span>
          </p>
        )}
      </div>
    );
  };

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
        disabled={submitting || loadingDetail}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <span>{isCreate ? 'Tedarikçiyi Kaydet' : 'Değişiklikleri Kaydet'}</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={isCreate ? 'Yeni Tedarikçi Ekle' : 'Tedarikçi Düzenle'}
      subtitle={
        isCreate
          ? 'Firma ünvanı, kodu ve iletişim bilgilerini girin.'
          : `${supplier?.title || 'Tedarikçi'} kaydını düzenleyin.`
      }
      icon={isCreate ? UserPlus : Edit3}
      placement="right"
      widthClass="max-w-lg"
      footer={drawerFooter}
    >
      {loadingDetail ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Tedarikçi bilgileri yükleniyor...</p>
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
        <form onSubmit={handleSubmit} id="supplier-form" className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{generalError}</span>
            </div>
          )}

          {/* --- Temel Bilgiler --- */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
              <Truck size={14} className="text-emerald-600" />
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Temel Bilgiler</span>
            </div>

            {/* Firma Ünvanı */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="supplier-title" className="block text-xs font-semibold text-slate-700">
                  Firma Ünvanı <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    form.title.length > 200 ? 'text-rose-500 font-bold' : 'text-slate-400'
                  }`}
                >
                  {form.title.length} / 200
                </span>
              </div>
              <input
                id="supplier-title"
                ref={titleInputRef}
                type="text"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                disabled={submitting}
                placeholder="Örn: Özgür Gıda A.Ş."
                maxLength={200}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  fieldErrors.title
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.title}</span>
                </p>
              )}
            </div>

            {/* Tedarikçi Kodu */}
            {renderField('supplier-code', 'Tedarikçi Kodu', 'code', {
              required: isCreate,
              disabled: !isCreate,
              placeholder: 'Örn: TDR-001',
              maxLength: 50,
              mono: true,
              uppercase: true,
              hint: !isCreate ? 'Kaydedildikten sonra değiştirilemez.' : undefined,
            })}
          </div>

          {/* --- Vergisel Kimlik --- */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Vergisel Kimlik</span>
              <span className="text-[10px] text-slate-400 font-normal">(en az birini doldurun)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {renderField('supplier-taxNumber', 'VKN (Vergi Kimlik No)', 'taxNumber', {
                placeholder: '10 haneli VKN',
                maxLength: 10,
                mono: true,
              })}
              {renderField('supplier-identityNumber', 'TCKN (T.C. Kimlik No)', 'identityNumber', {
                placeholder: '11 haneli TCKN',
                maxLength: 11,
                mono: true,
              })}
            </div>

            {renderField('supplier-taxOffice', 'Vergi Dairesi', 'taxOffice', {
              placeholder: 'Örn: Kadıköy Vergi Dairesi',
              maxLength: 100,
            })}
          </div>

          {/* --- İletişim Bilgileri --- */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">İletişim</span>
            </div>

            {renderField('supplier-contactName', 'Yetkili Kişi', 'contactName', {
              placeholder: 'Ad Soyad',
              maxLength: 150,
            })}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {renderField('supplier-phone', 'Telefon', 'phone', {
                placeholder: '0532 123 45 67',
                maxLength: 30,
                mono: true,
              })}
              {renderField('supplier-email', 'E-posta', 'email', {
                type: 'email',
                placeholder: 'ornek@firma.com',
              })}
            </div>

            {renderField('supplier-address', 'Adres', 'address', {
              placeholder: 'Açık adres...',
              maxLength: 500,
            })}
          </div>

          {/* --- Açıklama --- */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="supplier-description" className="block text-xs font-semibold text-slate-700">
                Açıklama
              </label>
              <span
                className={`text-[11px] font-mono ${
                  form.description.length > 1000 ? 'text-rose-500 font-bold' : 'text-slate-400'
                }`}
              >
                {form.description.length} / 1000
              </span>
            </div>
            <textarea
              id="supplier-description"
              rows={3}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              disabled={submitting}
              placeholder="Tedarikçi hakkında kısa not veya açıklama..."
              maxLength={1000}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none resize-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                fieldErrors.description
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
              }`}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.description}</span>
              </p>
            )}
          </div>
        </form>
      )}
    </Drawer>
  );
};

export default SupplierFormDrawer;
