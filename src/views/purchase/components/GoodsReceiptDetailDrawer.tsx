import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import {
  PackageCheck,
  Calendar,
  DollarSign,
  FileText,
  AlertTriangle,
  ExternalLink,
  Layers,
  CheckCircle2,
  AlertCircle,
  Truck,
  TrendingUp,
  Tag,
  Clock,
  Loader2,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import Drawer from '../../../components/common/Drawer';
import {
  goodsReceiptService,
  type GoodsReceiptDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface GoodsReceiptDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  receiptId: string | null;
  initialDoc?: GoodsReceiptDto | null;
}

export const GoodsReceiptDetailDrawer: React.FC<GoodsReceiptDetailDrawerProps> = ({
  isOpen,
  onClose,
  receiptId,
  initialDoc,
}) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<GoodsReceiptDto | null>(initialDoc || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setDoc(null);
      return;
    }

    if (initialDoc) {
      setDoc(initialDoc);
      return;
    }

    if (receiptId) {
      setLoading(true);
      setError(null);
      goodsReceiptService
        .get(receiptId)
        .then((data) => setDoc(data))
        .catch((err: any) => {
          const parsed = parseApiError(err, 'Mal kabul belgesi yüklenemedi.');
          setError(parsed.message);
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, receiptId, initialDoc]);

  if (!isOpen) return null;

  const totalLinesCount = doc?.lines?.length || 0;
  const hasOverReceipt = doc?.lines?.some((l) => l.isOverReceipt) || (doc?.warnings && doc.warnings.length > 0);

  const footer = (
    <div className="flex items-center justify-between gap-3 w-full">
      {doc?.purchaseOrderId ? (
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate({ to: '/purchase-orders' as any });
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
        >
          <ExternalLink size={14} />
          <span>Siparişi Görüntüle ({doc.purchaseOrderNumber})</span>
        </button>
      ) : (
        <div />
      )}

      <button type="button" onClick={onClose} className="btn btn-secondary text-xs">
        Kapat
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={doc?.documentNumber || 'Mal Kabul Belgesi'}
      subtitle={doc?.supplierTitle ? `Tedarikçi: ${doc.supplierTitle}` : undefined}
      icon={PackageCheck}
      placement="right"
      widthClass="max-w-4xl"
      footer={footer}
    >
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">{l('LoadingDocumentDetails', 'Belge detayları yükleniyor...')}</p>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      ) : !doc ? (
        <div className="p-8 text-center text-slate-500">{l('DocumentNotFound', 'Belge bulunamadı.')}</div>
      ) : (
        <div className="space-y-6">
          {/* Immutability & Info Banner */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-3 shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold text-slate-900 block">{l('ReadOnlyGoodsReceipt', 'Salt-Okunur Mal Kabul Kaydı')}</span>
              <p className="text-slate-500 text-[11px] mt-0.5">
                Bu belge resmi irsaliye kabulü olarak stoğa işlenmiştir. Oluşan stok hareketleri ve maliyet güncellemeleri değiştirilemez veya silinemez.
              </p>
            </div>
          </div>

          {/* Over-Receipt or System Warnings */}
          {hasOverReceipt && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">{l('OverReceiptNotice', 'Aşırı Teslimat (Over-Receipt) Bildirimi')}</span>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  {doc.warnings && doc.warnings.length > 0
                    ? doc.warnings.join(' ')
                    : 'Bu belgedeki bazı kalemler satın alma siparişinde belirtilen miktar sınırını aşmıştır.'}
                </p>
              </div>
            </div>
          )}

          {/* 1. Header Information Summary */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              Belge ve İrsaliye Bilgileri
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">{l('WaybillDocNo', 'İrsaliye / Belge No:')}</span>
                <strong className="text-slate-900 font-bold block mt-0.5 font-mono">
                  {doc.documentNumber}
                </strong>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px]">{l('OrderNo', 'Sipariş No:')}</span>
                <strong className="text-emerald-700 font-bold block mt-0.5 font-mono">
                  {doc.purchaseOrderNumber || '—'}
                </strong>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px]">Kabul Tarihi:</span>
                <strong className="text-slate-900 font-semibold block mt-0.5">
                  {doc.receiptDate ? new Date(doc.receiptDate).toLocaleDateString('tr-TR') : '—'}
                </strong>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px]">Toplam Tutar:</span>
                <strong className="text-slate-900 font-bold block mt-0.5">
                  {(doc.totalAmount || 0).toFixed(2)} {doc.currency || 'TRY'}
                </strong>
              </div>

              {doc.notes && (
                <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-100">
                  <span className="text-slate-400 block text-[11px]">{l('ReceiptNoteDescription', 'Kabul Notu / Açıklama:')}</span>
                  <p className="text-slate-700 text-xs mt-0.5 italic">{doc.notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* 2. Received Lines Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              Teslim Alınan Malzemeler ({totalLinesCount})
            </span>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Malzeme</th>
                    <th className="px-3 py-2.5 text-right">{l('ReceivedQuantity', 'Kabul Miktarı')}</th>
                    <th className="px-3 py-2.5 text-right">Birim Fiyat</th>
                    <th className="px-3 py-2.5 text-center">KDV</th>
                    <th className="px-3 py-2.5 text-center">Parti No</th>
                    <th className="px-3 py-2.5 text-center">SKT</th>
                    <th className="px-3 py-2.5 text-right">Tutar</th>
                    <th className="px-3 py-2.5 text-center">Stok Durumu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doc.lines?.map((item, idx) => {
                    const lineNet = item.lineNetAmount ?? item.quantity * item.unitPrice;
                    const lineTotal = item.lineTotalAmount ?? lineNet * (1 + (item.taxRate || 0) / 100);

                    return (
                      <tr key={item.purchaseOrderLineId || idx} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-slate-900 block">{item.ingredientName}</span>
                          {item.ingredientCode && (
                            <span className="font-mono text-[10px] text-slate-400 block">
                              {item.ingredientCode}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          {item.quantity} {item.purchaseUnitCode}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-700">
                          {item.unitPrice.toFixed(2)} {doc.currency}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-500 font-mono">
                          %{item.taxRate}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-[11px] text-slate-600">
                          {item.batchNumber || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center text-[11px] text-slate-600">
                          {item.expirationDate ? new Date(item.expirationDate).toLocaleDateString('tr-TR') : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                          {lineTotal.toFixed(2)} {doc.currency}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {item.isOverReceipt ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Aşırı Kabul
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Stoğa İşlendi
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Stock & Cost Impact Summary Card */}
          <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 text-xs space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-600" />
              <span className="font-bold text-emerald-950 uppercase tracking-wider text-[11px]">
                Stok ve Maliyet Etkisi Özeti
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-700">
              <div className="p-3 rounded-xl bg-white border border-emerald-100">
                <span className="text-[11px] text-slate-400 block">{l('PostedLine', 'Giriş Yapılan Kalem:')}</span>
                <strong className="text-sm font-bold text-slate-900">{totalLinesCount} Malzeme</strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-100">
                <span className="text-[11px] text-slate-400 block">{l('StockCostEntry', 'Stok Maliyet Girişi:')}</span>
                <strong className="text-sm font-bold text-emerald-700">
                  {(doc.totalNetAmount ?? doc.totalAmount).toFixed(2)} {doc.currency} Net
                </strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-100">
                <span className="text-[11px] text-slate-400 block">{l('TotalWaybillAmount', 'Genel İrsaliye Tutarı:')}</span>
                <strong className="text-sm font-black text-emerald-900">
                  {doc.totalAmount.toFixed(2)} {doc.currency}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default GoodsReceiptDetailDrawer;
