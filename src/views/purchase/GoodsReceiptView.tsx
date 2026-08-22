import { useLocalization } from '../../context/AbpContext';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PackageCheck,
  Plus,
  Search,
  Truck,
  Calendar,
  DollarSign,
  AlertTriangle,
  AlertCircle,
  FileText,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Loader2,
  RefreshCw,
  ArrowLeft,
  X,
} from 'lucide-react';
import { useSearch, useNavigate } from '@tanstack/react-router';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import GoodsReceiptDetailDrawer from './components/GoodsReceiptDetailDrawer';
import {
  goodsReceiptService,
  purchaseOrderService,
  PURCHASE_ORDER_STATUS,
  type GoodsReceiptDto,
  type GoodsReceiptLineInput,
  type PurchaseOrderDto,
  type PurchaseOrderLineDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';

interface ReceiptLineState {
  purchaseOrderLineId: number;
  selected: boolean;
  ingredientName: string;
  ingredientCode?: string;
  purchaseUnitCode: string;
  orderQuantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  quantity: number | string;
  unitPrice: number | string;
  taxRate: number | string;
  batchNumber: string;
  expirationDate: string;
}

export const GoodsReceiptView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const searchParams = useSearch({ strict: false }) as { purchaseOrderId?: string };

  const getTodayString = () => new Date().toISOString().slice(0, 10);

  // Mode: 'list' or 'create'
  const [activeMode, setActiveMode] = useState<'list' | 'create'>('list');

  // List State
  const [documents, setDocuments] = useState<GoodsReceiptDto[]>([]);
  const [sentOrders, setSentOrders] = useState<PurchaseOrderDto[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [sentOrdersLoading, setSentOrdersLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Doc for Detail Drawer
  const [selectedDoc, setSelectedDoc] = useState<GoodsReceiptDto | null>(null);

  // Create Form State
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderDto | null>(null);
  const [documentNumber, setDocumentNumber] = useState('');
  const [receiptDate, setReceiptDate] = useState(getTodayString());
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<ReceiptLineState[]>([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [orderLoading, setOrderLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isOrderSelectModalOpen, setIsOrderSelectModalOpen] = useState(false);

  // Confirm Dialog
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Load receipt documents for the list. Sent orders are requested only when their picker opens.
  const loadListData = useCallback(async () => {
    setListLoading(true);
    try {
      const docsRes = await goodsReceiptService.getList({ maxResultCount: 200, sorting: 'creationTime desc' });
      setDocuments(docsRes.items || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Mal kabul verileri yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setListLoading(false);
    }
  }, []);

  const openOrderSelectModal = useCallback(async () => {
    setIsOrderSelectModalOpen(true);
    setSentOrdersLoading(true);
    try {
      const result = await purchaseOrderService.getList({
        status: PURCHASE_ORDER_STATUS.Sent,
        maxResultCount: 200,
      });
      setSentOrders(result.items || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Mal kabul bekleyen siparişler yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setSentOrders([]);
    } finally {
      setSentOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListData();
  }, [loadListData]);

  // Handle URL query parameter `purchaseOrderId`
  useEffect(() => {
    if (searchParams.purchaseOrderId) {
      initFormWithOrder(searchParams.purchaseOrderId);
    }
  }, [searchParams.purchaseOrderId]);

  // Initialize Create Form with a Sent Purchase Order
  const initFormWithOrder = async (poId: string) => {
    setOrderLoading(true);
    setFormErrors({});
    try {
      const order = await purchaseOrderService.get(poId);
      if (order.status !== PURCHASE_ORDER_STATUS.Sent) {
        setToast({
          message: 'Mal kabul işlemi yalnızca "Gönderildi" durumundaki siparişlerden başlatılabilir.',
          type: 'error',
        });
        return;
      }

      setSelectedOrder(order);
      setDocumentNumber(`IRS-${Date.now().toString().slice(-6)}`);
      setReceiptDate(getTodayString());
      setNotes('');

      // Map lines
      const initialLines: ReceiptLineState[] = (order.lines || []).map(item => {
        const remaining = Math.max(0, item.remainingQuantity ?? (item.quantity - item.receivedQuantity));
        return {
          purchaseOrderLineId: item.id,
          selected: remaining > 0,
          ingredientName: item.ingredientName,
          ingredientCode: item.ingredientCode,
          purchaseUnitCode: item.purchaseUnitCode,
          orderQuantity: item.quantity,
          receivedQuantity: item.receivedQuantity,
          remainingQuantity: remaining,
          quantity: remaining > 0 ? remaining : item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          batchNumber: '',
          expirationDate: '',
        };
      });

      setLines(initialLines);
      setActiveMode('create');
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sipariş bilgileri alınamadı.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setOrderLoading(false);
    }
  };

  // Form Line Change Handlers
  const handleToggleLineSelect = (lineId: number) => {
    setLines((prev) =>
      prev.map(item => (item.purchaseOrderLineId === lineId ? { ...item, selected: !item.selected } : item))
    );
  };

  const handleLineFieldChange = (
    lineId: number,
    field: keyof ReceiptLineState,
    val: string | number | boolean
  ) => {
    setLines((prev) =>
      prev.map((line) => (line.purchaseOrderLineId === lineId ? { ...line, [field]: val } : line))
    );
  };

  // Calculations for Form
  const activeSelectedLines = lines.filter((line) => line.selected && Number(line.quantity) > 0);

  const calculatedTotals = useMemo(() => {
    let net = 0;
    let tax = 0;
    let overCount = 0;

    activeSelectedLines.forEach((line) => {
      const qty = Number(line.quantity) || 0;
      const price = Number(line.unitPrice) || 0;
      const tRate = Number(line.taxRate) || 0;
      const lineNet = qty * price;
      const lineTax = (lineNet * tRate) / 100;

      net += lineNet;
      tax += lineTax;

      if (qty > line.remainingQuantity) {
        overCount++;
      }
    });

    return {
      net,
      tax,
      total: net + tax,
      overReceiptCount: overCount,
    };
  }, [activeSelectedLines]);

  // Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!documentNumber.trim()) {
      errs.documentNumber = 'İrsaliye / Belge numarası zorunludur.';
    }
    if (!receiptDate) {
      errs.receiptDate = 'Teslim alma tarihi zorunludur.';
    }
    if (activeSelectedLines.length === 0) {
      errs.lines = 'Lütfen kabul edilecek en az bir malzeme satırı seçiniz ve miktarını giriniz.';
    }

    // Check specific line constraints
    for (const l of activeSelectedLines) {
      const qty = Number(l.quantity);
      const price = Number(l.unitPrice);
      const tax = Number(l.taxRate);

      if (isNaN(qty) || qty <= 0) {
        errs[`line_${l.purchaseOrderLineId}_qty`] = `"${l.ingredientName}" için geçerli miktar giriniz.`;
      }
      if (isNaN(price) || price < 0) {
        errs[`line_${l.purchaseOrderLineId}_price`] = `"${l.ingredientName}" için fiyat 0 veya üzeri olmalıdır.`;
      }
      if (isNaN(tax) || tax < 0 || tax > 100) {
        errs[`line_${l.purchaseOrderLineId}_tax`] = `"${l.ingredientName}" için KDV %0-100 arasında olmalıdır.`;
      }
      if (l.expirationDate && !l.batchNumber.trim()) {
        errs[`line_${l.purchaseOrderLineId}_batch`] = `"${l.ingredientName}" için SKT girildiğinde Parti No zorunludur.`;
      }
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Goods Receipt
  const handleExecuteReceipt = async () => {
    if (!selectedOrder || !validateForm()) return;

    setSubmitting(true);
    try {
      const payloadLines: GoodsReceiptLineInput[] = activeSelectedLines.map(item => ({
        purchaseOrderLineId: item.purchaseOrderLineId,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        taxRate: Number(item.taxRate),
        batchNumber: item.batchNumber.trim() || undefined,
        expirationDate: item.expirationDate || null,
      }));

      const created = await goodsReceiptService.create({
        purchaseOrderId: selectedOrder.id,
        receiptDate,
        documentNumber: documentNumber.trim(),
        notes: notes.trim() || undefined,
        lines: payloadLines,
      });

      setIsConfirmOpen(false);
      setSelectedDoc(created);
      setActiveMode('list');
      setSelectedOrder(null);
      loadListData();

      queryClient.invalidateQueries({ queryKey: ['goods-receipts'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      queryClient.invalidateQueries({ queryKey: ['stock-transactions'] });

      setToast({
        message: `Mal kabul belgesi "${created.documentNumber}" oluşturuldu ve stoğa işlendi.`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Mal kabul belgesi oluşturulamadı.');
      setFormErrors((prev) => ({ ...prev, general: parsed.message }));
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setIsConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered docs for list view
  const filteredDocuments = useMemo(() => {
    if (!searchQuery.trim()) return documents;
    const q = searchQuery.toLowerCase();
    return documents.filter(
      (d) =>
        (d.documentNumber || '').toLowerCase().includes(q) ||
        (d.purchaseOrderNumber || '').toLowerCase().includes(q) ||
        (d.supplierTitle || '').toLowerCase().includes(q)
    );
  }, [documents, searchQuery]);

  // Metrics for List View
  const totalReceiptsCount = documents.length;
  const totalReceiptsAmount = documents.reduce((sum, d) => sum + (d.totalAmount || 0), 0);
  const overReceiptDocsCount = documents.filter(
    (d) => d.lines?.some((l) => l.isOverReceipt) || (d.warnings && d.warnings.length > 0)
  ).length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* ========================================================================= */}
      {/* MODE 1: MAL KABUL GİRİŞ FORMU                                            */}
      {/* ========================================================================= */}
      {activeMode === 'create' && selectedOrder ? (
        <div className="space-y-6 animate-in fade-in">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveMode('list');
                  setSelectedOrder(null);
                }}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                title={l('ReturnToList', 'Listeye Geri Dön')}
              >
                <ArrowLeft size={18} />
              </button>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>Mal Kabul Girişi · {selectedOrder.orderNumber}</span>
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tedarikçi: <strong className="text-slate-800">{selectedOrder.supplierTitle}</strong> — Teslim alınan miktarları ve parti/SKT bilgilerini giriniz.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveMode('list');
                  setSelectedOrder(null);
                }}
                className="btn btn-secondary text-xs"
              >
                Vazgeç
              </button>
              <button
                type="button"
                id="save-goods-receipt-btn"
                onClick={() => {
                  if (validateForm()) {
                    setIsConfirmOpen(true);
                  }
                }}
                disabled={submitting || activeSelectedLines.length === 0}
                className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
              >
                <CheckCircle2 size={15} />
                <span>Kaydet ve Stoğa İşle ({activeSelectedLines.length} Kalem)</span>
              </button>
            </div>
          </div>

          {/* General Form Error Banner */}
          {formErrors.general && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span className="font-medium">{formErrors.general}</span>
            </div>
          )}

          {/* Over Receipt Warning Banner */}
          {calculatedTotals.overReceiptCount > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">{l('AsiriTeslimatOverReceipt2', 'Aşırı Teslimat (Over-receipt) Tespit Edildi')}</span>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  {calculatedTotals.overReceiptCount} malzeme için sipariş edilen kalan miktardan daha fazla kabul girilmiştir. Bu işlem sipariş fazlası olarak stoğa işlenecektir.
                </p>
              </div>
            </div>
          )}

          {/* 1. Header Information Section */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              İrsaliye ve Teslimat Başlığı
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              {/* Document Number */}
              <div>
                <label htmlFor="gr-doc-number" className="block font-semibold text-slate-700 mb-1">
                  İrsaliye / Belge No <span className="text-rose-500">*</span>
                </label>
                <input
                  id="gr-doc-number"
                  type="text"
                  placeholder={l('ExampleWaybillCode', 'Örn: IRS-2026-0041')}
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold text-slate-900 focus:outline-none ${
                    formErrors.documentNumber
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                {formErrors.documentNumber && (
                  <p className="mt-1 text-xs text-rose-500 font-medium">{formErrors.documentNumber}</p>
                )}
              </div>

              {/* Receipt Date */}
              <div>
                <label htmlFor="gr-receipt-date" className="block font-semibold text-slate-700 mb-1">
                  Kabul / Teslim Tarihi <span className="text-rose-500">*</span>
                </label>
                <input
                  id="gr-receipt-date"
                  type="date"
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 focus:outline-none ${
                    formErrors.receiptDate
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                {formErrors.receiptDate && (
                  <p className="mt-1 text-xs text-rose-500 font-medium">{formErrors.receiptDate}</p>
                )}
              </div>

              {/* Notes */}
              <div>
                <label htmlFor="gr-notes" className="block font-semibold text-slate-700 mb-1">
                  Kabul Notu / Açıklama
                </label>
                <input
                  id="gr-notes"
                  type="text"
                  placeholder="Teslimat notu..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 2. Received Lines Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Sipariş Kalemleri ve Mal Kabul Girişi ({lines.length})
              </span>
              {formErrors.lines && (
                <span className="text-xs text-rose-500 font-bold">{formErrors.lines}</span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-3 w-10 text-center">{l('Select', 'Seç')}</th>
                    <th className="px-3 py-3 min-w-[180px]">Malzeme</th>
                    <th className="px-3 py-3 text-center min-w-[110px]">{l('OrderOrPrevious', 'Sipariş / Önceki')}</th>
                    <th className="px-3 py-3 min-w-[140px]">{l('ThisReceiptQuantity', 'Bu Kabul Miktarı')}</th>
                    <th className="px-3 py-3 min-w-[160px]">Birim Fiyat & KDV</th>
                    <th className="px-3 py-3 min-w-[130px]">Parti No</th>
                    <th className="px-3 py-3 min-w-[130px]">Son Kullanma (SKT)</th>
                    <th className="px-3 py-3 text-right min-w-[110px]">{l('LineTotal', 'Satır Toplamı')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map(item => {
                    const isOver = Number(item.quantity) > item.remainingQuantity;
                    const overQty = Number(item.quantity) - item.remainingQuantity;
                    const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) * (1 + (Number(item.taxRate) || 0) / 100);

                    const batchError = formErrors[`line_${item.purchaseOrderLineId}_batch`];
                    const qtyError = formErrors[`line_${item.purchaseOrderLineId}_qty`];

                    return (
                      <tr
                        key={item.purchaseOrderLineId}
                        className={`transition-colors ${
                          !item.selected
                            ? 'opacity-40 bg-slate-50/50'
                            : isOver
                            ? 'bg-amber-50/30'
                            : 'hover:bg-slate-50/60'
                        }`}
                      >
                        {/* Select Checkbox */}
                        <td className="px-3 py-3 text-center align-top">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => handleToggleLineSelect(item.purchaseOrderLineId)}
                            className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer mt-1"
                          />
                        </td>

                        {/* Ingredient Info */}
                        <td className="px-3 py-3 align-top">
                          <span className="font-bold text-slate-900 block">{item.ingredientName}</span>
                          {item.ingredientCode && (
                            <span className="font-mono text-[10px] text-slate-400 block">
                              {item.ingredientCode}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            Birim: <strong>{item.purchaseUnitCode}</strong>
                          </span>
                        </td>

                        {/* Order / Prev Received */}
                        <td className="px-3 py-3 text-center align-top text-[11px]">
                          <span className="text-slate-800 font-bold block">
                            {item.orderQuantity} {item.purchaseUnitCode}
                          </span>
                          <span className="text-slate-400 text-[10px] block mt-0.5">
                            Önceki: {item.receivedQuantity} • Kalan: {item.remainingQuantity}
                          </span>
                        </td>

                        {/* Receipt Quantity */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1">
                            <div className="relative max-w-[110px]">
                              <input
                                type="number"
                                min="0.0001"
                                step="any"
                                value={item.quantity}
                                disabled={!item.selected || submitting}
                                onChange={(e) =>
                                  handleLineFieldChange(
                                    item.purchaseOrderLineId,
                                    'quantity',
                                    e.target.value === '' ? '' : parseFloat(e.target.value)
                                  )
                                }
                                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold text-slate-900 focus:outline-none ${
                                  qtyError
                                    ? 'border-rose-400 focus:border-rose-500'
                                    : isOver
                                    ? 'border-amber-400 bg-amber-50/50'
                                    : 'border-slate-300 focus:border-emerald-500'
                                }`}
                              />
                            </div>
                            {isOver && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 block">
                                <AlertTriangle size={10} />
                                +{overQty.toFixed(2)} Aşım
                              </span>
                            )}
                            {qtyError && <span className="text-[10px] text-rose-500 block">{qtyError}</span>}
                          </div>
                        </td>

                        {/* Price & Tax */}
                        <td className="px-3 py-3 align-top">
                          <div className="flex items-center gap-1.5">
                            <div className="relative max-w-[90px]">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                disabled={!item.selected || submitting}
                                onChange={(e) =>
                                  handleLineFieldChange(
                                      item.purchaseOrderLineId,
                                    'unitPrice',
                                    e.target.value === '' ? '' : parseFloat(e.target.value)
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <span className="text-slate-400 text-xs font-bold">%</span>
                            <div className="relative max-w-[55px]">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                value={item.taxRate}
                                disabled={!item.selected || submitting}
                                onChange={(e) =>
                                  handleLineFieldChange(
                                      item.purchaseOrderLineId,
                                    'taxRate',
                                    e.target.value === '' ? '' : parseFloat(e.target.value)
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>
                        </td>

                        {/* Batch Number */}
                        <td className="px-3 py-3 align-top">
                          <input
                            type="text"
                            placeholder={l('ExamplePartyCode', 'Örn: PRT-992')}
                            value={item.batchNumber}
                            disabled={!item.selected || submitting}
                            onChange={(e) =>
                              handleLineFieldChange(item.purchaseOrderLineId, 'batchNumber', e.target.value)
                            }
                            className={`w-full px-2 py-1.5 rounded-lg border text-xs font-mono focus:outline-none ${
                              batchError
                                ? 'border-rose-400 bg-rose-50/30'
                                : 'border-slate-300 focus:border-emerald-500'
                            }`}
                          />
                          {batchError && (
                            <span className="text-[10px] text-rose-500 block mt-0.5 leading-tight">
                              {batchError}
                            </span>
                          )}
                        </td>

                        {/* Expiration Date (SKT) */}
                        <td className="px-3 py-3 align-top">
                          <input
                            type="date"
                            value={item.expirationDate}
                            disabled={!item.selected || submitting}
                            onChange={(e) =>
                              handleLineFieldChange(item.purchaseOrderLineId, 'expirationDate', e.target.value)
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                          />
                        </td>

                        {/* Line Total Amount */}
                        <td className="px-3 py-3 text-right align-top font-bold text-slate-900 text-xs">
                          {lineTotal.toFixed(2)} {selectedOrder.currency}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Stock & Cost Impact Live Summary */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-700" />
              <span className="font-bold text-emerald-950 uppercase tracking-wider text-[11px]">
                Stok ve Maliyet Etkisi Önizlemesi
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-700">
              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">{l('ItemCountToBeAddedToStock', 'Stoğa Girecek Kalem Sayısı:')}</span>
                <strong className="text-sm font-bold text-slate-900">
                  {activeSelectedLines.length} Kalem
                </strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">{l('SubtotalNetInput', 'Ara Toplam (Net Giriş):')}</span>
                <strong className="text-sm font-bold text-emerald-700">
                  {calculatedTotals.net.toFixed(2)} {selectedOrder.currency}
                </strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">{l('TotalWaybillAmount', 'Genel İrsaliye Tutarı:')}</span>
                <strong className="text-sm font-black text-emerald-900">
                  {calculatedTotals.total.toFixed(2)} {selectedOrder.currency}
                </strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2: MAL KABUL BELGELERİ LİSTESİ                                       */
        /* ========================================================================= */
        <div className="space-y-6">
          {/* Page Header */}
          <PageHeader
            title="Mal Kabul Belgeleri"
            description={l('SupplierDeliveryWaybillAndBatchTracking', 'Tedarikçi teslimatlarının irsaliye kayıtları, parti/SKT takibi ve stok hareketleri.')}
            icon={PackageCheck}
            actions={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="refresh-gr-btn"
                  className="btn btn-secondary"
                  onClick={loadListData}
                  disabled={listLoading}
                >
                  <RefreshCw size={15} className={listLoading ? 'animate-spin' : ''} />
                  <span>Yenile</span>
                </button>
                <button
                  type="button"
                  id="new-goods-receipt-btn"
                  className="btn btn-primary"
                  onClick={openOrderSelectModal}
                >
                  <Plus size={16} />
                  <span>Yeni Mal Kabul</span>
                </button>
              </div>
            }
          />

          {/* Stat Cards */}
          <StatsGrid columns={3}>
            <StatCard
              title="Toplam Kabul Belgesi"
              value={totalReceiptsCount}
              icon={PackageCheck}
              iconColor="text-emerald-600"
              iconBgClass="bg-emerald-50"
            />
            <StatCard
              title={l('TotalReceiptAmount', 'Toplam Kabul Tutarı')}
              value={`₺${totalReceiptsAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              icon={DollarSign}
              iconColor="text-sky-600"
              iconBgClass="bg-sky-50"
              subtext={l('PostedWaybills', 'Girişi yapılan irsaliyeler')}
            />
            <StatCard
              title={l('ContainsOverReceipt', 'Aşırı Kabul İçerenler')}
              value={overReceiptDocsCount}
              icon={AlertTriangle}
              iconColor="text-amber-600"
              iconBgClass="bg-amber-50"
              subtext={l('DeliveriesExceedingOrder', 'Siparişi aşan teslimatlar')}
            />
          </StatsGrid>

          {/* Search Bar */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between gap-3">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={l('SearchByDocOrderSupplier', 'Belge no, sipariş no veya tedarikçi ile ara...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="btn btn-secondary text-xs shrink-0"
              >
                Temizle
              </button>
            )}
          </div>

          {/* Documents Table */}
          {listLoading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-sm font-medium">{l('LoadingGoodsReceipts', 'Mal kabul belgeleri yükleniyor...')}</p>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="py-20 text-center rounded-2xl bg-white border border-slate-200 shadow-xs p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <PackageCheck size={24} />
              </div>
              <h4 className="text-base font-bold text-slate-800">{l('GoodsReceiptNotFound', 'Mal Kabul Belgesi Bulunamadı')}</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Kayıtlı mal kabul irsaliyesi bulunamadı. Gönderilmiş bir satın alma siparişinden yeni mal kabul başlatabilirsiniz.
              </p>
              <button
                type="button"
                onClick={openOrderSelectModal}
                className="btn btn-primary text-xs mx-auto"
              >
                <Plus size={14} />
                <span>{l('StartNewGoodsReceipt', 'Yeni Mal Kabul Başlat')}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 min-w-[140px]">{l('DocumentWaybillNo', 'Belge / İrsaliye No')}</th>
                      <th className="px-4 py-3 min-w-[140px]">{l('OrderNo', 'Sipariş No')}</th>
                      <th className="px-4 py-3 min-w-[180px]">{l('Supplier', 'Tedarikçi')}</th>
                      <th className="px-4 py-3 min-w-[120px]">Kabul Tarihi</th>
                      <th className="px-4 py-3 text-center min-w-[80px]">Kalem</th>
                      <th className="px-4 py-3 text-right min-w-[120px]">Toplam Tutar</th>
                      <th className="px-4 py-3 text-center min-w-[120px]">Stok Durumu</th>
                      <th className="px-4 py-3 text-right min-w-[90px]">Aksiyon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDocuments.map((doc) => {
                      const hasOver =
                        doc.lines?.some((l) => l.isOverReceipt) ||
                        (doc.warnings && doc.warnings.length > 0);

                      return (
                        <tr
                          key={doc.id}
                          className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                          onClick={() => setSelectedDoc(doc)}
                        >
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              className="font-bold text-slate-900 text-sm font-mono hover:text-emerald-600 hover:underline text-left block"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDoc(doc);
                              }}
                            >
                              {doc.documentNumber}
                            </button>
                          </td>

                          <td className="px-4 py-3.5 font-mono text-emerald-700 font-bold">
                            {doc.purchaseOrderNumber || '—'}
                          </td>

                          <td className="px-4 py-3.5 font-semibold text-slate-900">
                            {doc.supplierTitle}
                          </td>

                          <td className="px-4 py-3.5 text-slate-600">
                            {doc.receiptDate ? new Date(doc.receiptDate).toLocaleDateString('tr-TR') : '—'}
                          </td>

                          <td className="px-4 py-3.5 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                              {doc.lines?.length || 0}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 text-right font-bold text-emerald-700 text-sm">
                            {(doc.totalAmount || 0).toFixed(2)} {doc.currency || 'TRY'}
                          </td>

                          <td className="px-4 py-3.5 text-center">
                            {hasOver ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Aşırı Kabul
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Stoğa İşlendi
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setSelectedDoc(doc)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                              title={l('ReviewDocument', 'Belgeyi İncele')}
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: Gönderilmiş Satın Alma Siparişi Seçim Modalı                       */}
      {/* ========================================================================= */}
      {isOrderSelectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Truck size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{l('SelectOrderForGoodsReceipt', 'Mal Kabul İçin Sipariş Seçin')}</h3>
                  <p className="text-[11px] text-slate-500">
                    Yalnızca tedarikçiye gönderilmiş ve mal kabule hazır siparişler listelenmektedir.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOrderSelectModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            {sentOrdersLoading ? (
              <div className="py-12 flex flex-col items-center gap-2 text-slate-400 text-xs">
                <Loader2 size={24} className="animate-spin text-emerald-600" />
                <p>{l('Loading', 'Yükleniyor...')}</p>
              </div>
            ) : sentOrders.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                <Truck size={28} className="mx-auto text-slate-300" />
                <p>{l('NoOrdersPendingGoodsReceipt', 'Şu anda mal kabul bekleyen gönderilmiş sipariş bulunmamaktadır.')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto border border-slate-200 rounded-xl bg-slate-50/40">
                {sentOrders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3.5 flex items-center justify-between text-xs hover:bg-emerald-50/50 transition-colors cursor-pointer"
                    onClick={() => {
                      setIsOrderSelectModalOpen(false);
                      initFormWithOrder(o.id);
                    }}
                  >
                    <div>
                      <span className="font-bold text-slate-900 font-mono text-sm block">
                        {o.orderNumber}
                      </span>
                      <span className="text-slate-600 text-[11px] block mt-0.5">
                        {o.supplierTitle} ({o.lines?.length || 0} Kalem)
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-bold text-emerald-700 block">
                        {(o.totalAmount || 0).toFixed(2)} {o.currency}
                      </span>
                      <button
                        type="button"
                        className="text-[11px] font-bold text-emerald-600 hover:underline mt-0.5 inline-flex items-center gap-1"
                      >
                        <span>{l('SelectAndAccept', 'Seç ve Kabul Et')}</span>
                        <ChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsOrderSelectModalOpen(false)}
                className="btn btn-secondary text-xs"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOG: Mal Kabul Onay Diyaloğu                                           */}
      {/* ========================================================================= */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={l('ConfirmReceiptAndPostToStock', 'Mal Kabulü Onayla ve Stoğa İşle')}
        message={
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              <strong>{documentNumber}</strong> nolu irsaliye için seçilen{' '}
              <strong>{activeSelectedLines.length}</strong> malzeme kalemi stoğa eklenecek ve ağırlıklı ortalama maliyetler güncellenecektir.
            </p>
            {calculatedTotals.overReceiptCount > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                ⚠️ Dikkat: {calculatedTotals.overReceiptCount} kalem için sipariş edilen miktarın üzerinde kabul yapılacaktır.
              </div>
            )}
            <p className="font-bold text-slate-700">
              Bu işlem resmi stok kaydı oluşturur ve değiştirilemez. Devam etmek istiyor musunuz?
            </p>
          </div>
        }
        confirmText="Evet, Stoğa İşle"
        cancelText="Vazgeç"
        variant={calculatedTotals.overReceiptCount > 0 ? 'warning' : 'info'}
        loading={submitting}
        onConfirm={handleExecuteReceipt}
        onClose={() => setIsConfirmOpen(false)}
      />

      {/* ========================================================================= */}
      {/* DRAWER: Salt-Okunur Belge Detayı                                          */}
      {/* ========================================================================= */}
      <GoodsReceiptDetailDrawer
        isOpen={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        receiptId={selectedDoc?.id || null}
        initialDoc={selectedDoc}
      />
    </div>
  );
};

export default GoodsReceiptView;
