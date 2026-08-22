import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Truck,
  Calendar,
  DollarSign,
  FileText,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { AsyncSelect, type Option } from '../../../components/common/Select';
import {
  purchaseOrderService,
  supplierService,
  type PurchaseOrderDto,
  type PurchaseOrderInput,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface CreatePurchaseOrderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (order: PurchaseOrderDto) => void;
}

export const CreatePurchaseOrderDrawer: React.FC<CreatePurchaseOrderDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const getTodayString = () => new Date().toISOString().slice(0, 10);

  const [supplierId, setSupplierId] = useState('');
  const [selectedSupplierTitle, setSelectedSupplierTitle] = useState('');
  const [orderDate, setOrderDate] = useState(getTodayString());
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [currency, setCurrency] = useState('TRY');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setSupplierId('');
    setSelectedSupplierTitle('');
    setOrderDate(getTodayString());
    setExpectedDeliveryDate('');
    setCurrency('TRY');
    setNotes('');
    setErrors({});
    setGeneralError(null);
  }, [isOpen]);

  const loadSupplierOptions = useCallback(async (filter: string): Promise<Option[]> => {
    if (filter.trim().length < 2) return [];
    const result = await supplierService.getList({
      filter: filter.trim(),
      isActive: true,
      maxResultCount: 50,
    });
    return (result.items || []).map((supplier) => ({
      value: supplier.id,
      label: supplier.code ? `${supplier.title} (${supplier.code})` : supplier.title,
    }));
  }, []);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!supplierId) {
      errs.supplierId = 'Lütfen bir tedarikçi seçiniz.';
    }
    if (!orderDate) {
      errs.orderDate = 'Lütfen sipariş tarihini belirtiniz.';
    }
    if (expectedDeliveryDate && orderDate && expectedDeliveryDate < orderDate) {
      errs.expectedDeliveryDate = 'Beklenen teslim tarihi, sipariş tarihinden önce olamaz.';
    }
    if (!currency) {
      errs.currency = 'Lütfen para birimini belirtiniz.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setGeneralError(null);
    try {
      const input: PurchaseOrderInput = {
        supplierId,
        orderDate,
        expectedDeliveryDate: expectedDeliveryDate || null,
        currency,
        notes: notes.trim() || null,
      };

      const created = await purchaseOrderService.create(input);
      onSuccess(created);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Taslak sipariş oluşturulamadı.');
      setGeneralError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-end gap-3 w-full">
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 transition-all cursor-pointer"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={() => handleSubmit()}
        disabled={submitting}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{l('Creating', 'Oluşturuluyor...')}</span>
          </>
        ) : (
          <span>{l('CreateDraftOrder', 'Taslak Siparişi Oluştur')}</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('NewPurchaseOrder', 'Yeni Satın Alma Siparişi')}
      subtitle={l('EnterSupplierAndHeaderToCreateDraftOrder', 'Tedarikçi ve temel başlık bilgilerini girerek taslak sipariş oluşturun.')}
      icon={ShoppingBag}
      placement="right"
      widthClass="max-w-lg"
      footer={footer}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General Error */}
        {generalError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <p className="font-medium leading-relaxed">{generalError}</p>
          </div>
        )}

        {/* 1. Supplier Selection */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tedarikçi Firma <span className="text-rose-500">*</span>
            </label>
            <AsyncSelect
              value={supplierId}
              selectedLabel={selectedSupplierTitle}
              disabled={submitting}
              loadOptions={loadSupplierOptions}
              placeholder={l('ChooseSupplier', '-- Tedarikçi Seçiniz --')}
              minQueryLength={2}
              minQueryMessage={l('EnterAtLeastTwoCharacters', 'Aramak için en az 2 karakter girin.')}
              isClearable
              onChange={(value, option) => {
                setSupplierId(value);
                setSelectedSupplierTitle(option?.label || '');
                setErrors((previous) => {
                  const { supplierId: _supplierId, ...remaining } = previous;
                  return remaining;
                });
              }}
              className={`w-full ${
                errors.supplierId
                  ? 'ring-1 ring-rose-400 rounded-xl'
                  : ''
              }`}
            />
            {errors.supplierId && (
              <p className="mt-1 text-xs text-rose-500 font-medium">{errors.supplierId}</p>
            )}
          </div>
        </div>

        {/* 2. Dates & Currency */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Order Date */}
            <div>
              <label htmlFor="create-po-order-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Sipariş Tarihi <span className="text-rose-500">*</span>
              </label>
              <input
                id="create-po-order-date"
                type="date"
                value={orderDate}
                disabled={submitting}
                onChange={(e) => setOrderDate(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 focus:outline-none ${
                  errors.orderDate
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              />
              {errors.orderDate && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.orderDate}</p>
              )}
            </div>

            {/* Expected Delivery Date */}
            <div>
              <label htmlFor="create-po-delivery-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Beklenen Teslim Tarihi
              </label>
              <input
                id="create-po-delivery-date"
                type="date"
                value={expectedDeliveryDate}
                disabled={submitting}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 focus:outline-none ${
                  errors.expectedDeliveryDate
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              />
              {errors.expectedDeliveryDate && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.expectedDeliveryDate}</p>
              )}
            </div>
          </div>

          {/* Currency */}
          <div>
            <label htmlFor="create-po-currency" className="block text-xs font-semibold text-slate-700 mb-1">
              Para Birimi <span className="text-rose-500">*</span>
            </label>
            <select
              id="create-po-currency"
              value={currency}
              disabled={submitting}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
            >
              <option value="TRY">{l('TryTurkishLira', 'TRY - Türk Lirası (₺)')}</option>
              <option value="USD">{l('UsdAmericanDollar', 'USD - Amerikan Doları ($)')}</option>
              <option value="EUR">EUR - Euro (€)</option>
              <option value="GBP">{l('GbpBritishPound', 'GBP - İngiliz Sterlini (£)')}</option>
            </select>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="create-po-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Sipariş Notu / Açıklama
            </label>
            <textarea
              id="create-po-notes"
              rows={3}
              placeholder={l('SpecialDeliveryInstructionsPlaceholder', 'Siparişe dair özel teslimat talimatları veya açıklamalar...')}
              value={notes}
              disabled={submitting}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default CreatePurchaseOrderDrawer;
