import { useLocalization } from '../../../context/AbpContext';
import React from 'react';
import {
  History,
  ShieldCheck,
  Package,
  Layers,
  Calendar,
  DollarSign,
  FileText,
  User,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Lock,
  Building2,
  CalendarDays,
  Tag,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import {
  getStockTransactionInfo,
  type StockTransactionDto,
} from '../../../api/services/inventory/stockTransactionService';

interface StockTransactionDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: StockTransactionDto | null;
  onViewIngredient?: (ingredientId: string) => void;
}

export const StockTransactionDetailDrawer: React.FC<StockTransactionDetailDrawerProps> = ({
  isOpen,
  onClose,
  transaction,
  onViewIngredient,
}) => {
  const { l } = useLocalization();
  if (!transaction) return null;

  const info = getStockTransactionInfo(transaction);
  const isIn = info.isIncoming;
  const isWaste = String(transaction.transactionType ?? transaction.type) === '4' || transaction.transactionType === 'Waste';

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('StockLedgerMovementDetail', 'Stok Defter Hareket Detayı')}
      subtitle={`Kayıt #${transaction.id.slice(0, 8)} • Immutable Defter İzi`}
      widthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Lock size={14} className="text-emerald-600" />
            <span>{l('LockedRecordImmutable', 'Kilitli Kayıt (Değiştirilemez)')}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Kapat
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Immutable Audit Banner */}
        <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-start gap-3.5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck size={20} />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-100 flex items-center gap-2">
              <span>{l('ImmutableAuditLog', 'Değiştirilemez Denetim Kütüğü')}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/30 text-emerald-300 font-semibold">
                Append-Only Ledger
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Bu kayıt stok ve maliyet denetimi standartları gereğince salt-okunurdur. Kayıt üzerinde düzenleme veya silme işlemi yapılamaz.
            </p>
          </div>
        </div>

        {/* Malzeme Bilgisi & Eylem */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between gap-4 mb-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Package size={14} className="text-emerald-600" />
              <span>{l('RelatedIngredient', 'İlgili Hammadde')}</span>
            </span>
            {onViewIngredient && (
              <button
                type="button"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                onClick={() => onViewIngredient(transaction.ingredientId)}
              >
                <span>{l('GoToMaterialCard', 'Malzeme Kartına Git')}</span>
                <ExternalLink size={12} />
              </button>
            )}
          </div>
          <div className="text-base font-bold text-slate-900">
            {transaction.ingredientName || transaction.ingredientId}
          </div>
          {transaction.ingredientCode && (
            <span className="inline-block mt-1 font-mono text-[11px] px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-semibold">
              Kod: {transaction.ingredientCode}
            </span>
          )}
        </div>

        {/* Miktar ve Maliyet Kartları */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-medium text-slate-500 block mb-1">{l('MovementQuantity', 'Hareket Miktarı')}</span>
            <span
              className={`text-base font-black ${
                isIn ? 'text-emerald-600' : isWaste ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {isIn ? '+' : '-'}{transaction.quantity} {transaction.unitCode}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-medium text-slate-500 block mb-1">Birim Maliyet</span>
            <span className="text-base font-bold text-slate-800">
              ₺{(transaction.unitCost ?? 0).toFixed(2)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-medium text-slate-500 block mb-1">{l('TotalValue', 'Toplam Değer')}</span>
            <span className="text-base font-black text-slate-900">
              ₺{(transaction.totalCost ?? 0).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Hareket Türü ve Referans Detayları */}
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Layers size={14} className="text-slate-500" />
            <span>Hareket & Referans Bilgileri</span>
          </h4>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
            <div className="flex items-center justify-between p-3">
              <span className="text-slate-500">{l('TransactionType', 'İşlem Türü')}</span>
              <span className={`px-2.5 py-1 rounded-full font-bold border text-[11px] ${info.badgeClass}`}>
                {info.label}
              </span>
            </div>

            <div className="flex items-center justify-between p-3">
              <span className="text-slate-500">{l('StockDirection', 'Stok Yönü')}</span>
              <span className="font-bold flex items-center gap-1 text-slate-800">
                {isIn ? (
                  <>
                    <ArrowDownLeft size={14} className="text-emerald-600" />
                    <span className="text-emerald-700">{l('StockInInput', 'Stok Girişi (Girdi)')}</span>
                  </>
                ) : (
                  <>
                    <ArrowUpRight size={14} className="text-slate-600" />
                    <span className="text-slate-700">{l('StockOutConsumptionSale', 'Stok Çıkışı (Sarf / Satış)')}</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between p-3">
              <span className="text-slate-500">{l('ReferenceDocumentType', 'Referans Belge Türü')}</span>
              <span className="font-mono font-semibold text-slate-800">
                {transaction.referenceType || 'Doğrudan İşlem'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3">
              <span className="text-slate-500">Referans Belge No / ID</span>
              <span className="font-mono text-slate-700">
                {transaction.referenceNumber || transaction.referenceId || '-'}
              </span>
            </div>

            {transaction.organizationUnitName && (
              <div className="flex items-center justify-between p-3">
                <span className="text-slate-500">{l('BranchOrWarehouse', 'Şube / Depo')}</span>
                <span className="font-semibold text-slate-800 flex items-center gap-1">
                  <Building2 size={13} className="text-slate-400" />
                  {transaction.organizationUnitName}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Parti & SKT Bilgisi */}
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <CalendarDays size={14} className="text-slate-500" />
            <span>Parti (Lot) & SKT Bilgisi</span>
          </h4>

          {transaction.batchNumber || transaction.expirationDate ? (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-2">
              {transaction.batchNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-amber-800 font-medium">Parti / Lot No:</span>
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-white text-slate-900 border border-amber-200">
                    {transaction.batchNumber}
                  </span>
                </div>
              )}
              {transaction.expirationDate && (
                <div className="flex items-center justify-between">
                  <span className="text-amber-800 font-medium">Son Kullanma Tarihi (SKT):</span>
                  <span className="font-bold text-slate-900">
                    {new Date(transaction.expirationDate).toLocaleDateString('tr-TR')}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
              <Tag size={14} className="text-slate-400" />
              <span>{l('BatchExpiryNotTrackedForMove', 'Bu harekette parti / SKT kaydı izlenmemektedir (İzlenmiyor).')}</span>
            </div>
          )}
        </div>

        {/* Denetim & Kullanıcı Bilgisi */}
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar size={14} className="text-slate-500" />
            <span>{l('TimestampAndNote', 'Zaman Damgası & Not')}</span>
          </h4>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">{l('TransactionDateTime', 'İşlem Tarihi & Saati:')}</span>
              <span className="font-bold text-slate-800">
                {new Date(transaction.creationTime).toLocaleString('tr-TR')}
              </span>
            </div>

            {transaction.creatorUserName && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{l('PerformedByUser', 'İşlemi Yapan Kullanıcı:')}</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <User size={13} className="text-slate-400" />
                  {transaction.creatorUserName}
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/60">
              <span className="text-slate-500 block mb-1">{l('TransactionDescriptionNote', 'İşlem Açıklaması / Not:')}</span>
              <p className="text-slate-700 font-normal bg-white p-2.5 rounded-lg border border-slate-200 italic">
                {transaction.note || transaction.description || 'Herhangi bir işlem notu girilmemiştir.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
};

export default StockTransactionDetailDrawer;
