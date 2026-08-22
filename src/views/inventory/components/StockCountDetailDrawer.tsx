import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  Eye,
  Plus,
  Loader2,
  Search,
  Check,
  X,
  Lock,
  RotateCcw,
  Scale,
  ShieldCheck,
  Package,
  Layers,
  Calendar,
  Save,
  Clock,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  stockCountService,
  StockCountStatus,
  StockCountType,
  type StockCountDto,
  type StockCountLineDto,
} from '../../../api/services';
import StockCountApprovalModal from './StockCountApprovalModal';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useAbp } from '../../../context/AbpContext';

interface StockCountDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  countId: string | null;
  onCountUpdated: () => void;
  startWarnings?: { inTransitTransferCount: number; pendingGoodsReceiptCount: number } | null;
}

export const StockCountDetailDrawer: React.FC<StockCountDetailDrawerProps> = ({
  isOpen,
  onClose,
  countId,
  onCountUpdated,
  startWarnings,
}) => {
  const { config, isGranted } = useAbp();
  const [count, setCount] = useState<StockCountDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lineFilter, setLineFilter] = useState<'all' | 'counted' | 'uncounted' | 'difference' | 'activity'>('all');

  // Line editing states
  const [editingValues, setEditingValues] = useState<Record<string, number | ''>>({});
  const [savingLineId, setSavingLineId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetchCountDetails = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await stockCountService.get(id);
      setCount(data);

      // Pre-fill edit values
      const initialValues: Record<string, number | ''> = {};
      const lines = data.lines || data.items || [];
      lines.forEach((line) => {
        const val = line.actualQuantity ?? line.countedQuantity;
        initialValues[line.ingredientId] = val !== undefined && val !== null ? val : '';
      });
      setEditingValues(initialValues);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sayım detayları yüklenemedi.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && countId) {
      fetchCountDetails(countId);
      setSearchQuery('');
      setLineFilter('all');
      setSuccessMsg(null);
    } else {
      setCount(null);
    }
  }, [isOpen, countId]);

  const lines = count?.lines || count?.items || [];
  const isDraft = count?.status === StockCountStatus.Draft || String(count?.status) === '1' || count?.status === 'Draft';
  const isCounting = count?.status === StockCountStatus.Counting || String(count?.status) === '2' || count?.status === 'Counting';
  const isApproved = count?.status === StockCountStatus.Approved || String(count?.status) === '3' || count?.status === 'Approved';
  const isCancelled = count?.status === StockCountStatus.Cancelled || String(count?.status) === '4' || count?.status === 'Cancelled';
  const canUpdate = !config || isGranted('Inventory.StockCounts.Update');
  const canApprove = !config || isGranted('Inventory.StockCounts.Approve');
  const canCancel = !config || isGranted('Inventory.StockCounts.Cancel');
  const getTheoreticalQuantity = (line: StockCountLineDto) => line.theoreticalQuantity ?? line.systemQuantity ?? null;
  const systemStockVisible = lines.some((line) => getTheoreticalQuantity(line) !== null);

  // Metrics
  const metrics = useMemo(() => {
    let countedCount = 0;
    let differenceCount = 0;
    let activityCount = 0;
    let totalDifferenceAmount = 0;

    lines.forEach((l) => {
      const val = editingValues[l.ingredientId];
      const isCounted = val !== '' && val !== undefined && val !== null;
      if (isCounted) countedCount++;

      const diff = l.differenceQuantity;
      if (systemStockVisible && isCounted && diff !== undefined && diff !== null && Math.abs(diff) > 0.0001) {
        differenceCount++;
        totalDifferenceAmount += l.differenceAmount ?? l.differenceCost ?? 0;
      }

      if (l.hasActivitySinceSnapshot ?? l.hasTransactionDuringCount) {
        activityCount++;
      }
    });

    return {
      total: lines.length,
      countedCount,
      differenceCount,
      activityCount,
      totalDifferenceAmount,
    };
  }, [lines, editingValues]);

  // Filtered Lines
  const filteredLines = useMemo(() => {
    return lines.filter((l) => {
      const name = l.ingredientName || '';
      const code = l.ingredientCode || '';
      const matchesSearch =
        name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        code.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      const val = editingValues[l.ingredientId];
      const isCounted = val !== '' && val !== undefined && val !== null;
      const diff = l.differenceQuantity;

      if (lineFilter === 'counted') return isCounted;
      if (lineFilter === 'uncounted') return !isCounted;
      if (lineFilter === 'difference') return Boolean(systemStockVisible && isCounted && diff !== undefined && diff !== null && Math.abs(diff) > 0.0001);
      if (lineFilter === 'activity') return Boolean(l.hasActivitySinceSnapshot ?? l.hasTransactionDuringCount);

      return true;
    });
  }, [lines, searchQuery, lineFilter, editingValues]);

  // Line Actual Quantity Change
  const handleQuantityChange = (ingredientId: string, value: string) => {
    const parsed = value === '' ? '' : parseFloat(value);
    setEditingValues((prev) => ({
      ...prev,
      [ingredientId]: parsed,
    }));
  };

  // Line Save Handler
  const handleSaveLine = async (line: StockCountLineDto) => {
    if (!count || !isCounting || !canUpdate) return;
    const currentVal = editingValues[line.ingredientId];
    setSavingLineId(line.ingredientId);
    setError(null);

    try {
      const updated = await stockCountService.updateLine(count.id, line.ingredientId, {
        actualQuantity: currentVal === '' ? null : Number(currentVal),
        unitCode: line.unitCode || line.baseUnitCode,
      });
      setCount(updated);
      setSuccessMsg(`${line.ingredientName || 'Kalem'} fiili miktarı güncellendi.`);
      setTimeout(() => setSuccessMsg(null), 2500);
      onCountUpdated();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Satır kaydedilemedi.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setSavingLineId(null);
    }
  };

  // Cancel Handler
  const handleCancelSubmit = async () => {
    if (!count) return;
    setCancelling(true);
    try {
      await stockCountService.cancel(count.id);
      setIsCancelConfirmOpen(false);
      onCountUpdated();
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sayım iptal edilirken hata oluştu.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={count ? `Stok Sayımı: ${count.countNumber}` : 'Sayım Detayları'}
        subtitle={
          count
            ? `${count.countType === StockCountType.Full || count.countType === 'Full' || String(count.countType) === '1' ? 'Tam Sayım' : 'Kısmi Sayım'} • ${new Date(count.creationTime || count.countDate || Date.now()).toLocaleDateString('tr-TR')}`
            : 'Sayım satırlarını inceleyin.'
        }
        icon={ClipboardList}
        widthClass="max-w-4xl"
        footer={
          <div className="flex items-center justify-between gap-4 w-full">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">
                {isDraft ? 'Taslak (Başlatılmayı Bekliyor)' : isCounting ? 'Sayımda (Düzenlenebilir)' : isApproved ? 'Onaylanmış Sayım' : 'İptal Edilmiş Sayım'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 transition-all cursor-pointer"
                onClick={onClose}
              >
                {isDraft || isCounting ? 'Kapat' : 'Kapat'}
              </button>

              {(isDraft || isCounting) && canCancel && (
                <button
                    type="button"
                    className="px-4 py-2.5 rounded-xl border border-rose-300 text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 transition-all cursor-pointer"
                    onClick={() => setIsCancelConfirmOpen(true)}
                  >
                    Sayımı İptal Et
                  </button>
              )}

              {isCounting && canApprove && (
                  <button
                    type="button"
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                    onClick={() => setIsApprovalModalOpen(true)}
                  >
                    <CheckCircle2 size={16} />
                    <span>Fark Özeti & Onayla</span>
                  </button>
              )}
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-xs text-slate-500">Sayım satırları yükleniyor...</p>
          </div>
        ) : !count ? (
          <div className="p-8 text-center text-sm text-slate-500">Sayım bilgisi bulunamadı.</div>
        ) : (
          <div className="space-y-6">
            {/* Status & General Feedback Alerts */}
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 shadow-2xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Read-Only Banner if not draft */}
            {isDraft && (
              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-xs flex items-start gap-3">
                <Clock size={18} className="mt-0.5 shrink-0 text-indigo-700" />
                <div>
                  <strong className="block">Bu sayım henüz başlatılmadı.</strong>
                  Taslakta satır ve fiili miktar girişi yoktur. Liste ekranındaki <strong>Başlat</strong> eylemiyle teorik stokları sabitleyin.
                </div>
              </div>
            )}

            {isCounting && startWarnings && (startWarnings.inTransitTransferCount > 0 || startWarnings.pendingGoodsReceiptCount > 0) && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-3">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <strong className="block">Sayım kapsamı dışında bırakılacak bekleyen hareketler var.</strong>
                  {startWarnings.inTransitTransferCount > 0 && <span>{startWarnings.inTransitTransferCount} yoldaki transfer. </span>}
                  {startWarnings.pendingGoodsReceiptCount > 0 && <span>{startWarnings.pendingGoodsReceiptCount} bekleyen mal kabul.</span>}
                </div>
              </div>
            )}

            {!isDraft && !isCounting && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center shrink-0">
                    <Lock size={18} />
                  </div>
                  <div>
                    <span className="text-xs font-bold block">
                      {isApproved ? 'Sayım Onaylandı ve Stoklar Eşitlendi' : 'Sayım İptal Edildi'}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Bu sayım kaydı sonuçlandırılmıştır ve değişiklik yapılamaz.
                    </p>
                  </div>
                </div>
                <StatusBadge
                  status={isApproved ? 'active' : 'passive'}
                  label={isApproved ? 'Onaylandı' : 'İptal'}
                />
              </div>
            )}

            {/* Sayım İlerleme ve Sapma Özet Kartları */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">Sayılan Kalem</span>
                <span className="text-lg font-black text-slate-900 block mt-0.5">
                  {metrics.countedCount} / {metrics.total}
                </span>
              </div>

              {systemStockVisible ? <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60">
                <span className="text-[11px] text-amber-700 font-semibold uppercase tracking-wider block flex items-center gap-1">
                  <AlertTriangle size={12} />
                  <span>Farklı Kalemler</span>
                </span>
                <span className="text-lg font-black text-amber-800 block mt-0.5">
                  {metrics.differenceCount} Kalem
                </span>
              </div> : <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60"><span className="text-[11px] text-indigo-700 font-semibold uppercase tracking-wider block">Kör Sayım</span><span className="text-sm font-bold text-indigo-900 block mt-1">Sistem stoğu gizli</span></div>}

              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60">
                <span className="text-[11px] text-indigo-700 font-semibold uppercase tracking-wider block flex items-center gap-1">
                  <RotateCcw size={12} />
                  <span>Hareket Gören</span>
                </span>
                <span className="text-lg font-black text-indigo-800 block mt-0.5">
                  {metrics.activityCount} Kalem
                </span>
              </div>

              {systemStockVisible && <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-900 text-white">
                <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">Net Sapma Tutarı</span>
                <span className={`text-base font-extrabold block mt-0.5 ${metrics.totalDifferenceAmount < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {metrics.totalDifferenceAmount >= 0 ? '+' : ''}₺{metrics.totalDifferenceAmount.toFixed(2)}
                </span>
              </div>}
            </div>

            {/* Arama & Filtre Tabları */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Search */}
                <div className="relative flex-1 max-w-sm">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Hammadde adı veya kodu ile filtrele..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setLineFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      lineFilter === 'all'
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Tümü ({lines.length})
                  </button>
                  {systemStockVisible && <button
                    type="button"
                    onClick={() => setLineFilter('counted')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      lineFilter === 'counted'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    Sayılanlar ({metrics.countedCount})
                  </button>}
                  <button
                    type="button"
                    onClick={() => setLineFilter('uncounted')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      lineFilter === 'uncounted'
                        ? 'bg-slate-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Sayılmayanlar ({metrics.total - metrics.countedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineFilter('difference')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      lineFilter === 'difference'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    Fark Olanlar ({metrics.differenceCount})
                  </button>
                  {metrics.activityCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setLineFilter('activity')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        lineFilter === 'activity'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      }`}
                    >
                      Hareket Gören ({metrics.activityCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Satır Tablosu */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/90 sticky top-0 text-[11px] font-semibold text-slate-600 border-b border-slate-200 backdrop-blur-xs z-10">
                      <tr>
                        <th className="p-3">Hammadde Tanımı</th>
                        {systemStockVisible && <th className="p-3 text-right">Sistem Stoğu</th>}
                        <th className="p-3 text-center min-w-[140px]">Fiili Miktar</th>
                        <th className="p-3 text-center">Birim</th>
                        {systemStockVisible && <><th className="p-3 text-right">Fark Miktarı</th><th className="p-3 text-right">Fark Maliyeti</th></>}
                        {isCounting && canUpdate && <th className="p-3 text-center w-16">Kaydet</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLines.length === 0 ? (
                        <tr>
                          <td colSpan={(systemStockVisible ? 6 : 3) + (isCounting && canUpdate ? 1 : 0)} className="p-8 text-center text-slate-400">
                            Filtre kriterlerine uygun sayım kalemi bulunamadı.
                          </td>
                        </tr>
                      ) : (
                        filteredLines.map((line) => {
                          const currentVal = editingValues[line.ingredientId];
                          const isCounted = currentVal !== '' && currentVal !== undefined && currentVal !== null;
                          const theoreticalQuantity = getTheoreticalQuantity(line);
                          const diff = line.differenceQuantity;
                          const diffAmount = line.differenceAmount ?? line.differenceCost;
                          const isSaving = savingLineId === line.ingredientId;

                          return (
                            <tr key={line.id || line.ingredientId} className="hover:bg-slate-50/80 transition-colors">
                              {/* 1. Malzeme */}
                              <td className="p-3">
                                <div>
                                  <span className="font-bold text-slate-900 block">
                                    {line.ingredientName || line.ingredientCode || line.ingredientId}
                                  </span>
                                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                    {line.ingredientCode && (
                                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold">
                                        {line.ingredientCode}
                                      </span>
                                    )}
                                    {(line.hasActivitySinceSnapshot ?? line.hasTransactionDuringCount) && (
                                      <span
                                        className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 border border-indigo-200"
                                        title="Bu satır sayıldıktan sonra stok hareketi kaydedilmiştir."
                                      >
                                        <RotateCcw size={10} />
                                        Hareket Gördü
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* 2. Sistem Stoğu */}
                              {systemStockVisible && <td className="p-3 text-right font-medium text-slate-600">{theoreticalQuantity} {line.baseUnitCode || line.unitCode}</td>}

                              {/* 3. Fiili Miktar Girişi */}
                              <td className="p-3">
                                {isCounting && canUpdate ? (
                                  <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    placeholder="Sayılmadı"
                                    value={currentVal ?? ''}
                                    onChange={(e) => handleQuantityChange(line.ingredientId, e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveLine(line);
                                    }}
                                    onBlur={() => handleSaveLine(line)}
                                    className={`w-full text-center px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all focus:outline-none ${
                                      isCounted
                                        ? 'border-emerald-400 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500/20'
                                        : 'border-slate-200 bg-slate-50 text-slate-400 italic focus:bg-white focus:text-slate-900'
                                    }`}
                                  />
                                ) : (
                                  <span className="font-bold text-slate-900 block text-center">
                                    {isCounted ? `${currentVal}` : 'Sayılmadı'}
                                  </span>
                                )}
                              </td>

                              {/* 4. Birim */}
                              <td className="p-3 text-center text-slate-500 font-medium text-xs">
                                {line.baseUnitCode || line.unitCode}
                              </td>

                              {/* 5. Fark Miktarı */}
                              {systemStockVisible && <td className="p-3 text-right">
                                {isCounted ? (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md font-bold text-xs ${
                                      (diff ?? 0) > 0.0001
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : (diff ?? 0) < -0.0001
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {(diff ?? 0) > 0 ? `+${diff}` : diff}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>}

                              {/* 6. Fark Maliyeti */}
                              {systemStockVisible && <td className="p-3 text-right font-semibold text-slate-700">
                                {isCounted && diffAmount !== undefined && diffAmount !== null && Math.abs(diffAmount) > 0.01 ? (
                                  <span className={diffAmount < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                                    {diffAmount > 0 ? '+' : ''}₺{diffAmount.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>}

                              {/* 7. Hızlı Kaydet Butonu (Taslakta) */}
                              {isCounting && canUpdate && (
                                <td className="p-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveLine(line)}
                                    disabled={isSaving}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                                    title="Satırı Kaydet"
                                  >
                                    {isSaving ? <Loader2 size={13} className="animate-spin text-emerald-600" /> : <Save size={13} />}
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Onay Modalı */}
      {isApprovalModalOpen && count && (
        <StockCountApprovalModal
          isOpen={isApprovalModalOpen}
          onClose={() => setIsApprovalModalOpen(false)}
          count={count}
          onApproved={() => {
            setIsApprovalModalOpen(false);
            onCountUpdated();
            fetchCountDetails(count.id);
          }}
        />
      )}

      {/* İptal Onay Diyaloğu */}
      <ConfirmDialog
        isOpen={isCancelConfirmOpen}
        title="Stok Sayımını İptal Et"
        message="Bu stok sayımını iptal etmek istediğinize emin misiniz? Girilen sayım verileri geçersiz kılınacak ve stoklarda herhangi bir düzeltme yapılmayacaktır."
        confirmText="Sayımı İptal Et"
        cancelText="Vazgeç"
        variant="danger"
        loading={cancelling}
        onConfirm={handleCancelSubmit}
        onClose={() => setIsCancelConfirmOpen(false)}
      />
    </>
  );
};

export default StockCountDetailDrawer;
