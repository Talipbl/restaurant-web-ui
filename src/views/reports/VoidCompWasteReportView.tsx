import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, FileWarning, RefreshCw, XCircle, Gift, Trash2, Users } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { voidCompWasteReportService, type VoidCompWasteReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

const TYPE_ICONS: Record<string, any> = {
  İptal: XCircle,
  İkram: Gift,
  Zayi: Trash2,
};

const TYPE_COLORS: Record<string, { iconColor: string; iconBgClass: string }> = {
  İptal: { iconColor: 'text-rose-600', iconBgClass: 'bg-rose-50' },
  İkram: { iconColor: 'text-amber-600', iconBgClass: 'bg-amber-50' },
  Zayi: { iconColor: 'text-orange-600', iconBgClass: 'bg-orange-50' },
};

export const VoidCompWasteReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [report, setReport] = useState<VoidCompWasteReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
    }),
    [currentOuId, from, to]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await voidCompWasteReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Denetim raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const staffRows = report?.byStaff ?? [];

  const download = async () => {
    setExporting(true);
    try {
      const blob = await voidCompWasteReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `iptal-ikram-zayi-${from}-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToast({ message: 'CSV raporu başarıyla indirildi.', type: 'success' });
    } catch (e) {
      setToast({
        message: parseApiError(e, 'CSV dosyası indirilemedi.').message,
        type: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const columns: Column<VoidCompWasteReportDto['byStaff'][number]>[] = [
    {
      key: 'staff',
      title: 'Adisyonu Açan Personel',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
            <Users size={16} />
          </div>
          <div>
            <span className="font-semibold text-slate-900">
              Personel ({r.staffUserId.slice(0, 8)})
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'void',
      title: 'İptal Oranı',
      sortable: true,
      render: (r) => (
        <span
          className={`font-semibold ${
            r.isVoidedOutlier ? 'text-rose-700 font-bold' : 'text-slate-800'
          }`}
        >
          %{r.voidedRatio}
        </span>
      ),
    },
    {
      key: 'comp',
      title: 'İkram Oranı',
      sortable: true,
      render: (r) => (
        <span
          className={`font-semibold ${
            r.isCompOutlier ? 'text-amber-700 font-bold' : 'text-slate-800'
          }`}
        >
          %{r.compRatio}
        </span>
      ),
    },
    {
      key: 'waste',
      title: 'Zayi Oranı',
      sortable: true,
      render: (r) => (
        <span
          className={`font-semibold ${
            r.isWasteOutlier ? 'text-orange-700 font-bold' : 'text-slate-800'
          }`}
        >
          %{r.wasteRatio}
        </span>
      ),
    },
    {
      key: 'alert',
      title: 'Aykırılık Durumu',
      render: (r) => {
        const isOutlier = r.isVoidedOutlier || r.isCompOutlier || r.isWasteOutlier;
        return isOutlier ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs">
            <AlertTriangle size={13} />
            Eşik Üstü Aykırılık
          </span>
        ) : (
          <span className="text-slate-400 text-xs font-medium">Normal</span>
        );
      },
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="İptal, İkram ve Zayi Denetimi" />;
  }

  return (
    <div className="space-y-6 pb-12">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        icon={FileWarning}
        iconColor="text-rose-600"
        badgeBgClass="bg-rose-50"
        badgeBorderClass="border-rose-200"
        title="İptal, İkram ve Zayi Denetimi"
        description="Adisyonu açan personel bazında gerçekleşen iptal, ikram ve zayi oranlarının istatistiksel denetimi."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || staffRows.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs disabled:opacity-50"
            >
              <Download size={15} />
              <span>{exporting ? 'İndiriliyor...' : 'CSV İndir'}</span>
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
          </div>
        }
      />

      {/* KPI Cards by Type */}
      <StatsGrid columns={3}>
        {(report?.byType ?? []).map((x) => {
          const Icon = TYPE_ICONS[x.type] || FileWarning;
          const colors = TYPE_COLORS[x.type] || {
            iconColor: 'text-slate-600',
            iconBgClass: 'bg-slate-50',
          };
          return (
            <StatCard
              key={x.type}
              title={`Toplam ${x.type}`}
              value={formatMoney(x.amount)}
              subtitle={`${x.lineCount} satır işlem`}
              icon={Icon}
              iconColor={colors.iconColor}
              iconBgClass={colors.iconBgClass}
            />
          );
        })}
      </StatsGrid>

      {/* Filter Bar */}
      <div className="p-4.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto flex-1">
          <div className="w-40 sm:w-44">
            <TouchDatePicker
              placeholder="Başlangıç Tarihi"
              aria-label="Başlangıç Tarihi"
              value={from}
              onChange={setFrom}
            />
          </div>
          <div className="w-40 sm:w-44">
            <TouchDatePicker
              placeholder="Bitiş Tarihi"
              aria-label="Bitiş Tarihi"
              value={to}
              onChange={setTo}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 active:bg-rose-700 transition-all shadow-md shadow-rose-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {/* Audit Table */}
      <DataTable
        data={staffRows}
        columns={columns}
        keyExtractor={(r) => r.staffUserId}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Personel tablosunda ara..."
        emptyText="Seçilen tarih aralığında denetim kaydı bulunamadı."
      />

      <p className="text-xs text-slate-500 font-medium">
        * Aykırılık uyarıları, sunucunun personel oranları için hesapladığı (ortalama + 1 standart sapma) eşiğine göre otomatik belirlenir.
      </p>
    </div>
  );
};

export default VoidCompWasteReportView;
