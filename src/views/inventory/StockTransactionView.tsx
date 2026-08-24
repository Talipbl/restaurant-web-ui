import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Package,
  Layers,
  Calendar,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Eye,
  AlertCircle,
  Tag,
  Lock,
  Plus,
} from 'lucide-react';
import { useSearch, useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { Button } from '../../components/ui/button';
import { TableActionButton } from '../../components/common/TableActionButton';
import {
  stockTransactionService,
  ingredientService,
  getStockTransactionInfo,
  type StockTransactionDto,
  type IngredientDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import FilterBar from '../../components/common/FilterBar';
import StockTransactionDetailDrawer from './components/StockTransactionDetailDrawer';
import StockTransactionFormDrawer from './components/StockTransactionFormDrawer';
import IngredientDetailDrawer from './components/IngredientDetailDrawer';
import { AsyncSelect, type Option } from '../../components/common/Select';

export const StockTransactionView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  // Get query params if navigated with ?ingredientId=xxx
  const rawSearch: any = useSearch({ strict: false });
  const initialIngredientId = rawSearch?.ingredientId || '';

  const [transactions, setTransactions] = useState<StockTransactionDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sorting, setSorting] = useState('creationTime desc');
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedIngredientId, setSelectedIngredientId] = useState<string>(initialIngredientId);
  const [selectedType, setSelectedType] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [dateError, setDateError] = useState<string | null>(null);

  // Drawers
  const [isFormDrawerOpen, setIsFormDrawerOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<StockTransactionDto | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  const [selectedIngredientForDetail, setSelectedIngredientForDetail] = useState<IngredientDto | null>(null);
  const [isIngredientDrawerOpen, setIsIngredientDrawerOpen] = useState(false);

  const fetchTransactions = useCallback(async () => {
    // Validate date range: if startDate > endDate, do not send query
    if (startDate && endDate && startDate > endDate) {
      setDateError('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
      setTransactions([]);
      return;
    }
    setDateError(null);

    setLoading(true);
    try {
      const res = await stockTransactionService.getList({
        ingredientId: selectedIngredientId || undefined,
        type: selectedType !== 'all' ? selectedType : undefined,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : undefined,
        filter: debouncedSearchQuery || undefined,
        sorting,
        skipCount: (currentPage - 1) * pageSize,
        maxResultCount: pageSize,
      });
      setTransactions(res.items || []);
      setTotalCount(res.totalCount ?? res.items?.length ?? 0);
    } catch {
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearchQuery, endDate, pageSize, selectedIngredientId, selectedType, sorting, startDate]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedIngredientId, selectedType, startDate, endDate, searchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearchQuery(searchQuery), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadIngredientOptions = useCallback(async (query: string): Promise<Option[]> => {
    const filter = query.trim();
    if (filter.length < 2) return [];

    const response = await ingredientService.getList({
      filter,
      isActive: true,
      maxResultCount: 50,
    });

    return (response.items || []).map((ingredient) => ({
      value: ingredient.id,
      label: `${ingredient.name} (${ingredient.code || 'ING'})`,
    }));
  }, []);

  // API tüm sonuç kümesinde arar; yeni yanıt gelene dek mevcut sayfada anlık geri bildirim verir.
  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!query) return transactions;
    return transactions.filter((transaction) => [
      transaction.ingredientName,
      transaction.referenceNumber,
      transaction.referenceId,
      transaction.referenceType,
      transaction.batchNumber,
      transaction.note,
      transaction.description,
    ].some((value) => value?.toLocaleLowerCase('tr-TR').includes(query)));
  }, [searchQuery, transactions]);

  const handleOpenTransactionDetail = (t: StockTransactionDto) => {
    setSelectedTransaction(t);
    setIsDetailDrawerOpen(true);
  };

  const handleOpenIngredientDetail = async (ingredientId: string) => {
    try {
      const full = await ingredientService.get(ingredientId);
      setSelectedIngredientForDetail(full);
      setIsIngredientDrawerOpen(true);
    } catch {
      // Fallback
      setSelectedIngredientForDetail({
        id: ingredientId,
        name: 'Hammadde',
        baseUnitCode: 'adet',
        unitCost: 0,
        currency: 'TRY',
        currentStock: 0,
        reorderPoint: 0,
        isActive: true,
      });
      setIsIngredientDrawerOpen(true);
    }
  };

  // Statistics
  const inTransactions = transactions.filter((t) => {
    const info = getStockTransactionInfo(t);
    return info.isIncoming;
  });
  const outTransactions = transactions.filter((t) => {
    const info = getStockTransactionInfo(t);
    return !info.isIncoming;
  });

  const totalInValue = inTransactions.reduce((acc, c) => acc + (c.totalCost || 0), 0);
  const totalOutValue = outTransactions.reduce((acc, c) => acc + (c.totalCost || 0), 0);

  const columns: Column<StockTransactionDto>[] = [
    {
      key: 'creationTime',
      title: 'Tarih & Zaman',
      sortable: true,
      render: (t) => (
        <div>
          <span className="font-semibold text-slate-800 block text-xs">
            {new Date(t.creationTime).toLocaleDateString('tr-TR')}
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            {new Date(t.creationTime).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      ),
    },
    {
      key: 'ingredientName',
      title: 'Hammadde / Malzeme',
      sortable: true,
      render: (t) => (
        <div className="cursor-pointer" onClick={() => handleOpenTransactionDetail(t)}>
          <span className="font-bold text-slate-900 hover:text-emerald-600 transition-colors block text-xs">
            {t.ingredientName || t.ingredientId}
          </span>
          {t.ingredientCode && (
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold inline-block mt-0.5">
              {t.ingredientCode}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'quantity',
      title: 'Yön & Miktar',
      sortable: true,
      render: (t) => {
        const info = getStockTransactionInfo(t);
        const isIn = info.isIncoming;
        const isWaste = String(t.transactionType ?? t.type) === '4' || t.transactionType === 'Waste';

        return (
          <div className="flex items-center gap-1.5">
            <span
              className={`font-black text-xs ${isIn ? 'text-emerald-600' : isWaste ? 'text-rose-600' : 'text-slate-800'
                }`}
            >
              {isIn ? '+' : ''}{t.quantity}
            </span>
            <span className="text-xs text-slate-500 font-medium">{t.unitCode}</span>
          </div>
        );
      },
    },
    {
      key: 'unitCode',
      title: 'Ana Birim',
      render: (t) => <span className="text-xs text-slate-600 font-medium">{t.unitCode}</span>,
    },
    {
      key: 'transactionType',
      title: 'Tip Rozeti',
      sortable: true,
      render: (t) => {
        const info = getStockTransactionInfo(t);
        return (
          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border shadow-2xs ${info.badgeClass}`}>
            {info.isIncoming ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
            {info.label}
          </span>
        );
      },
    },
    {
      key: 'unitCost',
      title: 'Birim Maliyet',
      render: (t) => (
        <span className="text-xs text-slate-600 font-medium">
          ₺{(t.unitCost ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'reference',
      title: 'Referans',
      render: (t) => (
        <div>
          <span className="text-xs font-semibold text-slate-800 block">
            {t.referenceType || 'Doğrudan'}
          </span>
          {(t.referenceNumber || t.referenceId) && (
            <span className="text-[10px] font-mono text-slate-400">
              #{t.referenceNumber || t.referenceId?.slice(0, 8)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'batchNumber',
      title: 'Parti / SKT',
      render: (t) => {
        if (t.batchNumber || t.expirationDate) {
          return (
            <div className="space-y-0.5">
              {t.batchNumber && (
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-900 border border-amber-200 block w-fit">
                  {t.batchNumber}
                </span>
              )}
              {t.expirationDate && (
                <span className="text-[10px] text-slate-500 font-medium block">
                  SKT: {new Date(t.expirationDate).toLocaleDateString('tr-TR')}
                </span>
              )}
            </div>
          );
        }
        return (
          <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block">
            İzlenmiyor
          </span>
        );
      },
    },
    {
      key: 'note',
      title: 'Not / Açıklama',
      render: (t) => (
        <span className="text-xs text-slate-500 truncate max-w-[140px] block" title={t.note || t.description || '-'}>
          {t.note || t.description || '-'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sayfa Üst Bilgisi */}
      <PageHeader
        title="Stok Defter Hareketleri (Audit Trail)"
        description={l('ImmutableAuditLogOfAllStockMovements', 'Giriş, çıkış, zayi, transfer, sayım ve satış kaynaklı tüm envanter hareketlerinin değiştirilemez denetim kütüğü.')}
        icon={History}
        actions={
          <button
            type="button"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
            onClick={() => setIsFormDrawerOpen(true)}
          >
            <Plus size={18} />
            <span>Manuel Hareket Ekle</span>
          </button>
        }
      />

      {/* Defter Bilgilendirme Notu */}
      <div className="p-3.5 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-100 flex items-center gap-2">
              <span>{l('ImmutableDoubleEntryStockLedger', 'Değiştirilemez Çift Taraflı Stok Defteri')}</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/30 text-emerald-300 font-semibold">
                Append-Only Ledger
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Stok hareket kayıtları geriye dönük düzenlenemez veya silinemez; her işlem muhasebe ve denetim standartlarına uygun kayıt izi oluşturur.
            </p>
          </div>
        </div>
      </div>

      {/* İstatistik Özet Kartları */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalMovementRecords', 'Toplam Hareket Kaydı')}
          value={totalCount}
          icon={Layers}
          iconColor="text-slate-700"
          iconBgClass="bg-slate-100"
        />
        <StatCard
          title={l('InboundMovementsAmount', 'Giriş Hareketleri Tutarı')}
          value={`₺${totalInValue.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={TrendingUp}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('OutputConsumptionAmount', 'Çıkış & Sarfiyat Tutarı')}
          value={`₺${totalOutValue.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={TrendingDown}
          iconColor="text-rose-600"
          iconBgClass="bg-rose-50"
        />
        <StatCard
          title="Net Defter Dengesi"
          value={`₺${(totalInValue - totalOutValue).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
      </StatsGrid>

      {/* Tarih Hatası Uyarısı */}
      {dateError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span>{dateError}</span>
        </div>
      )}

      {/* Gelişmiş Filtre Çubuğu */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
        <FilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Hammadde, parti no veya referans ara..."
          filters={[
            {
              key: 'type',
              label: 'İşlem Tipi',
              value: selectedType,
              options: [
                { label: 'Tüm İşlem Tipleri', value: 'all' },
                { label: 'Giriş / Alış (Purchase)', value: '1' },
                { label: 'Satış / Çıkış (Sale)', value: '2' },
                { label: 'Sayım Düzeltmesi (Adjustment)', value: '3' },
                { label: 'Zayi / Fire (Waste)', value: '4' },
                { label: 'Tedarikçi İadesi (Return)', value: '5' },
                { label: 'Şubeler Arası Transfer (Transfer)', value: '6' },
                { label: 'Üretim Sarfiyatı (Production)', value: '7' },
              ],
              onChange: setSelectedType,
            },
          ]}
          onResetFilters={() => {
            setSearchQuery('');
            setSelectedIngredientId('');
            setSelectedType('all');
            setStartDate('');
            setEndDate('');
            setDateError(null);
          }}
          extraActions={
            <AsyncSelect
              value={selectedIngredientId}
              onChange={setSelectedIngredientId}
              loadOptions={loadIngredientOptions}
              placeholder="Hammadde ara..."
              minQueryLength={2}
              minQueryMessage="Hammadde aramak için en az 2 karakter girin."
              isClearable
              className="w-72"
            />
          }
        />

        {/* Tarih Aralığı Seçicileri */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600 flex items-center gap-1">
              <Calendar size={13} className="text-slate-400" />
              <span>{l('StartDate', 'Başlangıç Tarihi:')}</span>
            </span>
            <input
              type="date"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600 flex items-center gap-1">
              <Calendar size={13} className="text-slate-400" />
              <span>{l('EndDate', 'Bitiş Tarihi:')}</span>
            </span>
            <input
              type="date"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          {(startDate || endDate) && (
            <button
              type="button"
              className="text-xs text-slate-500 hover:text-rose-600 font-semibold cursor-pointer underline"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setDateError(null);
              }}
            >
              Tarihleri Temizle
            </button>
          )}
        </div>
      </div>

      {/* Defter Tablosu */}
      <DataTable
        data={filteredTransactions}
        columns={columns}
        keyExtractor={(t) => t.id}
        loading={loading}
        serverSide={{
          totalCount,
          currentPage,
          pageSize,
          onPageChange: setCurrentPage,
          onPageSizeChange: (size) => { setPageSize(size); setCurrentPage(1); },
          sortColumn: sorting.split(' ')[0],
          sortDirection: sorting.endsWith('asc') ? 'asc' : 'desc',
          onSortChange: (column, direction) => {
            setSorting(column ? `${column} ${direction}` : 'creationTime desc');
            setCurrentPage(1);
          },
        }}
        emptyText="Henüz stok hareketi bulunmuyor."
        emptySubtext="Giriş, çıkış, sayım, transfer veya zayi işlemleri gerçekleştikçe defter kayıtları burada listelenir."
        actions={(t) => (
          <TableActionButton
            actionType="view"
            onClick={() => handleOpenTransactionDetail(t)}
            title={l('ReadOnlyMovementDetail', 'Salt-Okunur Hareket Detayı')}
          />
        )}
      />

      {/* Salt-Okunur Hareket Detay Çekmecesi */}
      <StockTransactionDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        transaction={selectedTransaction}
        onViewIngredient={(ingredientId) => {
          setIsDetailDrawerOpen(false);
          handleOpenIngredientDetail(ingredientId);
        }}
      />

      {/* Manuel Hareket Giriş Çekmecesi */}
      <StockTransactionFormDrawer
        isOpen={isFormDrawerOpen}
        onClose={() => setIsFormDrawerOpen(false)}
        onSuccess={fetchTransactions}
      />

      {/* Malzeme Detay Çekmecesi */}
      <IngredientDetailDrawer
        isOpen={isIngredientDrawerOpen}
        onClose={() => setIsIngredientDrawerOpen(false)}
        ingredient={selectedIngredientForDetail}
        ingredientId={selectedIngredientForDetail?.id}
        onEdit={() => {
          setIsIngredientDrawerOpen(false);
          navigate({ to: '/ingredients' as any });
        }}
        onToggleStatus={fetchTransactions}
        onRefreshList={fetchTransactions}
      />
    </div>
  );
};

export default StockTransactionView;
