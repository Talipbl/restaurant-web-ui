import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, FileText, PackageX, Plus, RotateCcw, Truck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import DataTable, { type Column } from '../../components/common/DataTable';
import { Drawer } from '../../components/common/Drawer';
import FormField from '../../components/common/FormField';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { useAbp , useLocalization} from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  goodsReceiptService,
  supplierReturnService,
  SupplierReturnReasonType,
  type GoodsReceiptDto,
  type SupplierReturnDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';

type ReturnLineState = {
  goodsReceiptLineId: number;
  selected: boolean;
  quantity: number | '';
  reasonType: SupplierReturnReasonType;
  reasonNote: string;
};

const reasonLabels: Record<SupplierReturnReasonType, string> = {
  [SupplierReturnReasonType.Damaged]: 'Bozuk / Hasarlı',
  [SupplierReturnReasonType.ShortWeight]: 'Eksik Gramaj',
  [SupplierReturnReasonType.WrongItem]: 'Yanlış Ürün',
  [SupplierReturnReasonType.Expired]: 'Son Kullanma Tarihi Geçmiş',
  [SupplierReturnReasonType.Other]: 'Diğer',
};

const today = () => new Date().toISOString().slice(0, 10);
const getReceiptLineId = (line: GoodsReceiptDto['lines'][number]) => line.id ?? 0;

const SupplierReturnView: React.FC = () => {
  const { isBranchSelected } = useRestaurant();
  const { config, isGranted } = useAbp();
  const { l } = useLocalization();
  const canCreate = !config || isGranted('Procurement.SupplierReturns.Create');

  const [returns, setReturns] = useState<SupplierReturnDto[]>([]);
  const [summary, setSummary] = useState<{ supplierTitle: string; returnCount: number; totalAmount: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const [list, supplierSummary] = await Promise.all([
        supplierReturnService.getList({ sorting: 'returnDate desc', maxResultCount: 200 }),
        supplierReturnService.getSummaryBySupplier(),
      ]);
      setReturns(list.items || []);
      setSummary(supplierSummary || []);
    } catch (error) {
      const parsed = parseApiError(error, 'Tedarikçi iadeleri yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [isBranchSelected]);

  useEffect(() => { void load(); }, [load]);

  if (!isBranchSelected) return <BranchRequiredNotice moduleName="Tedarikçiye İade" />;

  const totalAmount = returns.reduce((sum, item) => sum + (item.totalAmount || 0), 0);
  const totalLines = returns.reduce((sum, item) => sum + (item.lines?.length || 0), 0);
  const columns: Column<SupplierReturnDto>[] = [
    {
      key: 'documentNumber', title: 'İade Belgesi', sortable: true,
      render: (item) => <div><span className="block font-mono text-xs font-bold text-slate-900">{item.documentNumber}</span><span className="text-[10px] text-slate-400">{new Date(item.returnDate).toLocaleDateString('tr-TR')}</span></div>,
    },
    {
      key: 'supplierTitle', title: 'Tedarikçi', sortable: true,
      render: (item) => <span className="text-xs font-semibold text-slate-800">{item.supplierTitle}</span>,
    },
    {
      key: 'goodsReceiptDocumentNumber', title: 'Kaynak Mal Kabul',
      render: (item) => <span className="font-mono text-xs text-emerald-700">{item.goodsReceiptDocumentNumber}</span>,
    },
    {
      key: 'lines', title: 'Kalemler',
      render: (item) => <div className="text-xs"><strong className="block text-slate-900">{item.lines?.length || 0} kalem</strong><span className="text-slate-500">{item.lines?.reduce((sum, line) => sum + line.quantity, 0) || 0} birim</span></div>,
    },
    {
      key: 'totalAmount', title: 'İade Tutarı', sortable: true,
      render: (item) => <span className="text-xs font-bold text-rose-700">₺{(item.totalAmount || 0).toFixed(2)}</span>,
    },
    {
      key: 'notes', title: 'Not',
      render: (item) => <span className="block max-w-48 truncate text-xs text-slate-500" title={item.notes || '-'}>{item.notes || '—'}</span>,
    },
  ];

  return <div className="space-y-6">
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    <PageHeader
      title={l('SupplierReturns', 'Tedarikçiye İadeler')}
      description={l('ReturnsTiedToReceiptValuedAtReceiptPrice', 'Mal kabul belgelerine bağlı, kabul fiyatından değerlenen ve stoktan düşülen iade kayıtları.')}
      icon={PackageX}
      actions={<button type="button" disabled={!canCreate} onClick={() => setIsCreateOpen(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 transition-all shadow-md shadow-rose-600/20 cursor-pointer"><Plus size={18} />{l('CreateReturn', 'İade Oluştur')}</button>}
    />

    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3">
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" />
      <div><strong className="block">{l('ReturnsTiedToReceiptLineIrreversible', 'İadeler mal kabul satırına bağlıdır ve geri alınamaz.')}</strong>{l('PerLineAcceptedQuantityLimitApplies', 'Her satır için kabul edilen toplam miktar sınırı uygulanır; stok, mal kabul fiyatı üzerinden düşülür.')}</div>
    </div>

    <StatsGrid columns={3}>
      <StatCard title={l('ReturnDocument', 'İade Belgesi')} value={returns.length} icon={FileText} iconColor="text-rose-600" iconBgClass="bg-rose-50" />
      <StatCard title={l('ReturnedLine', 'İade Edilen Kalem')} value={totalLines} icon={ArrowUpRight} iconColor="text-amber-600" iconBgClass="bg-amber-50" />
      <StatCard title={l('TotalReturnAmount', 'Toplam İade Tutarı')} value={`₺${totalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`} icon={RotateCcw} iconColor="text-slate-700" iconBgClass="bg-slate-100" />
    </StatsGrid>

    {summary.length > 0 && <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"><h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-700">{l('ReturnSummaryBySupplier', 'Tedarikçi Bazında İade Özeti')}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{summary.slice(0, 6).map((item) => <div key={item.supplierTitle} className="rounded-xl bg-slate-50 p-3"><strong className="block text-xs text-slate-900">{item.supplierTitle}</strong><span className="text-[11px] text-slate-500">{item.returnCount} belge</span><span className="mt-1 block text-sm font-bold text-rose-700">₺{item.totalAmount.toFixed(2)}</span></div>)}</div></div>}

    <DataTable data={returns} columns={columns} keyExtractor={(item) => item.id} loading={loading} emptyText="Henüz tedarikçiye iade belgesi bulunmuyor." emptySubtext="Mal kabul belgesini seçerek stoğa bağlı bir iade oluşturabilirsiniz." />
    <SupplierReturnDrawer isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={(created) => { setIsCreateOpen(false); setToast({ message: `${created.documentNumber} iade belgesi oluşturuldu; stoktan düşüldü.`, type: 'success' }); void load(); }} />
  </div>;
};

const SupplierReturnDrawer: React.FC<{ isOpen: boolean; onClose: () => void; onCreated: (created: SupplierReturnDto) => void }> = ({ isOpen, onClose, onCreated }) => {
  const { l } = useLocalization();
  const [receipts, setReceipts] = useState<GoodsReceiptDto[]>([]);
  const [receipt, setReceipt] = useState<GoodsReceiptDto | null>(null);
  const [previousReturns, setPreviousReturns] = useState<SupplierReturnDto[]>([]);
  const [lineStates, setLineStates] = useState<Record<number, ReturnLineState>>({});
  const [documentNumber, setDocumentNumber] = useState('');
  const [returnDate, setReturnDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setReceipt(null); setPreviousReturns([]); setLineStates({}); setDocumentNumber(`IAD-${Date.now().toString().slice(-6)}`); setReturnDate(today()); setNotes(''); setError(null);
    goodsReceiptService.getList({ maxResultCount: 200, sorting: 'receiptDate desc' }).then((result) => setReceipts(result.items || [])).catch((err) => setError(parseApiError(err, 'Mal kabul belgeleri yüklenemedi.').message));
  }, [isOpen]);

  const returnedByLine = useMemo(() => previousReturns.flatMap((item) => item.lines || []).reduce<Record<number, number>>((totals, line) => ({ ...totals, [line.goodsReceiptLineId]: (totals[line.goodsReceiptLineId] || 0) + line.quantity }), {}), [previousReturns]);
  const selectedLines = receipt?.lines.filter((line) => lineStates[getReceiptLineId(line)]?.selected) || [];
  const totalAmount = selectedLines.reduce((sum, line) => sum + (Number(lineStates[getReceiptLineId(line)]?.quantity) || 0) * line.unitPrice, 0);

  const selectReceipt = async (id: string) => {
    setLoadingReceipt(true); setError(null);
    try {
      const [selected, prior] = await Promise.all([goodsReceiptService.get(id), supplierReturnService.getList({ goodsReceiptId: id, maxResultCount: 200 })]);
      setReceipt(selected); setPreviousReturns(prior.items || []);
      if (selected.lines.some((line) => !line.id)) throw new Error('Bu mal kabul belgesi iade için gerekli satır kimliklerini içermiyor.');
      setLineStates(Object.fromEntries(selected.lines.map((line) => { const lineId = getReceiptLineId(line); return [lineId, { goodsReceiptLineId: lineId, selected: false, quantity: '', reasonType: SupplierReturnReasonType.Damaged, reasonNote: '' }]; })));
    } catch (err) { setError(parseApiError(err, 'Mal kabul belgesi yüklenemedi.').message); } finally { setLoadingReceipt(false); }
  };

  const updateLine = (id: number, patch: Partial<ReturnLineState>) => setLineStates((previous) => ({ ...previous, [id]: { ...previous[id], ...patch } }));
  const validate = () => {
    if (!receipt) { setError('İade için kaynak mal kabul belgesi seçmelisiniz.'); return false; }
    if (!documentNumber.trim()) { setError('İade belge numarası zorunludur.'); return false; }
    if (!returnDate) { setError('İade tarihi zorunludur.'); return false; }
    if (!selectedLines.length) { setError('En az bir iade kalemi seçmelisiniz.'); return false; }
    for (const line of selectedLines) {
      const lineId = getReceiptLineId(line); const state = lineStates[lineId]; const quantity = Number(state.quantity); const available = Math.max(0, line.quantity - (returnedByLine[lineId] || 0));
      if (!quantity || quantity <= 0 || quantity > available) { setError(`${line.ingredientName} için iade miktarı kullanılabilir miktarı aşamaz (${available} ${line.purchaseUnitCode}).`); return false; }
      if (state.reasonType === SupplierReturnReasonType.Other && !state.reasonNote.trim()) { setError(`${line.ingredientName} için “Diğer” nedeninde açıklama zorunludur.`); return false; }
    }
    return true;
  };
  const submit = async () => {
    if (!receipt || !validate()) return;
    setSubmitting(true); setError(null);
    try {
      const created = await supplierReturnService.create({ goodsReceiptId: receipt.id, returnDate, documentNumber: documentNumber.trim(), notes: notes.trim() || undefined, lines: selectedLines.map((line) => { const lineId = getReceiptLineId(line); const state = lineStates[lineId]; return { goodsReceiptLineId: lineId, quantity: Number(state.quantity), reasonType: state.reasonType, reasonNote: state.reasonType === SupplierReturnReasonType.Other ? state.reasonNote.trim() : undefined }; }) });
      queryClient.invalidateQueries({ queryKey: ['stock-transactions'] }); queryClient.invalidateQueries({ queryKey: ['supplier-returns'] }); onCreated(created);
    } catch (err) { setError(parseApiError(err, 'Tedarikçiye iade oluşturulamadı.').message); } finally { setSubmitting(false); setConfirmOpen(false); }
  };

  return <><Drawer isOpen={isOpen} onClose={onClose} title={l('CreateSupplierReturn', 'Tedarikçiye İade Oluştur')} subtitle={l('SelectSourceReceiptLinesForReturn', 'Kaynak mal kabul satırlarını seçin; iade kaydı stoktan düşülür.')} icon={Truck} widthClass="max-w-4xl" footer={<div className="flex w-full items-center justify-between gap-3"><span className="text-xs font-semibold text-rose-700">Stok çıkışı: ₺{totalAmount.toFixed(2)}</span><div className="flex gap-3"><button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>{l('CancelLabel', 'İptal')}</button><button type="button" className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={() => validate() && setConfirmOpen(true)} disabled={submitting || loadingReceipt}>{l('ConfirmReturn', 'İadeyi Onayla')}</button></div></div>}>
    <div className="space-y-5">
      {error && <div className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertTriangle size={16} className="shrink-0" />{error}</div>}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <FormField label="Kaynak Mal Kabul Belgesi" htmlFor="supplierReturnReceipt" required><select id="supplierReturnReceipt" value={receipt?.id || ''} onChange={(event) => void selectReceipt(event.target.value)} className="form-input w-full" disabled={loadingReceipt}><option value="">{l('SelectDocument', 'Belge seçiniz')}</option>{receipts.map((item) => <option key={item.id} value={item.id}>{item.documentNumber} — {item.supplierTitle}</option>)}</select></FormField>
        <FormField label={l('ReturnDocNo', 'İade Belge No')} htmlFor="supplierReturnDocument" required><input id="supplierReturnDocument" value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} className="form-input w-full" /></FormField>
        <FormField label={l('ReturnDate', 'İade Tarihi')} htmlFor="supplierReturnDate" required><input id="supplierReturnDate" type="date" value={returnDate} onChange={(event) => setReturnDate(event.target.value)} className="form-input w-full" /></FormField>
        <FormField label="Not" htmlFor="supplierReturnNotes"><input id="supplierReturnNotes" value={notes} onChange={(event) => setNotes(event.target.value)} className="form-input w-full" placeholder={l('WaybillTransportOrNote', 'İrsaliye, taşıma veya açıklama notu')} /></FormField>
      </div>
      {loadingReceipt && <p className="py-8 text-center text-xs text-slate-500">{l('LoadingGoodsReceiptLines', 'Mal kabul satırları yükleniyor…')}</p>}
      {receipt && !loadingReceipt && <div className="space-y-3"><div className="rounded-xl bg-slate-900 px-4 py-3 text-xs text-white"><strong>{receipt.supplierTitle}</strong> · Kaynak belge: <span className="font-mono">{receipt.documentNumber}</span> · Her satır, önceki iadeler dahil kabul miktarıyla sınırlıdır.</div><div className="overflow-x-auto rounded-2xl border border-slate-200"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">{l('Return', 'İade')}</th><th className="p-3">Malzeme</th><th className="p-3 text-right">{l('AcceptedAvailable', 'Kabul / Kullanılabilir')}</th><th className="p-3">{l('ReturnQuantity', 'İade Miktarı')}</th><th className="p-3">Neden</th><th className="p-3">{l('Description', 'Açıklama')}</th></tr></thead><tbody className="divide-y divide-slate-100">{receipt.lines.map((line) => { const lineId = getReceiptLineId(line); const state = lineStates[lineId]; const available = Math.max(0, line.quantity - (returnedByLine[lineId] || 0)); return <tr key={lineId}><td className="p-3"><input type="checkbox" checked={state?.selected || false} disabled={available <= 0} onChange={(event) => updateLine(lineId, { selected: event.target.checked })} /></td><td className="p-3"><strong className="block text-slate-900">{line.ingredientName}</strong><span className="font-mono text-[10px] text-slate-400">{line.ingredientCode}</span></td><td className="p-3 text-right"><div>{line.quantity} {line.purchaseUnitCode}</div><strong className={available > 0 ? 'text-emerald-700' : 'text-slate-400'}>{available} kullanılabilir</strong></td><td className="p-3"><input type="number" min="0" max={available} step="any" disabled={!state?.selected} value={state?.quantity ?? ''} onChange={(event) => updateLine(lineId, { quantity: event.target.value === '' ? '' : Number(event.target.value) })} className="form-input w-28" /></td><td className="p-3"><select disabled={!state?.selected} value={state?.reasonType || SupplierReturnReasonType.Damaged} onChange={(event) => updateLine(lineId, { reasonType: Number(event.target.value) as SupplierReturnReasonType })} className="form-input min-w-36">{Object.entries(reasonLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td><td className="p-3">{state?.reasonType === SupplierReturnReasonType.Other && <input value={state.reasonNote} disabled={!state.selected} onChange={(event) => updateLine(lineId, { reasonNote: event.target.value })} className="form-input min-w-44" placeholder={l('RequiredDescription', 'Zorunlu açıklama')} />}</td></tr>; })}</tbody></table></div></div>}
    </div>
  </Drawer><ConfirmDialog isOpen={confirmOpen} title={l('FinalizeSupplierReturn', 'Tedarikçiye İadeyi Kesinleştir')} message="Onaylanan iade belgesi değiştirilemez. Seçilen miktarlar stoktan düşülür ve mal kabul fiyatıyla değerlenir." confirmText="İadeyi Oluştur ve Stoktan Düş" cancelText="Vazgeç" variant="danger" loading={submitting} onConfirm={submit} onClose={() => !submitting && setConfirmOpen(false)} /></>;
};

export default SupplierReturnView;
