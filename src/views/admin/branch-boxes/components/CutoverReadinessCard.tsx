import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  Banknote,
  CalendarDays,
  RefreshCw,
  ShieldCheck,
  Router,
  Package,
  Boxes,
} from 'lucide-react';
import type { BootstrapCutoverReadinessDto } from '../../../../api/services/sync/cutoverAuthorizationService';
import { useLocalization } from '../../../../context/AbpContext';

interface CutoverReadinessCardProps {
  readiness: BootstrapCutoverReadinessDto | null;
  loading?: boolean;
  onRefresh?: () => void;
  onApproveClick?: () => void;
  canApprove?: boolean;
  hasOpenApproval?: boolean;
}

export const CutoverReadinessCard: React.FC<CutoverReadinessCardProps> = ({
  readiness,
  loading = false,
  onRefresh,
  onApproveClick,
  canApprove = false,
  hasOpenApproval = false,
}) => {
  const { l } = useLocalization();

  if (loading && !readiness) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs animate-pulse">
        <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-20 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
          <div className="h-20 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
          <div className="h-20 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!readiness) {
    return null;
  }

  const isOrderSatisfied = readiness.openOrderCount === 0;
  const isCashSatisfied = readiness.openCashSessionCount === 0;
  const isDaySatisfied = !readiness.isBusinessDayOpen;
  const isBoxSatisfied = !readiness.blockers?.includes('BoxNotEnrolled');
  const isProductSatisfied = !readiness.blockers?.includes('NoSaleEnabledProducts');
  const insufficientStock = readiness.insufficientStockProductCount ?? null;
  const isReady = readiness.isSatisfied;

  return (
    <div
      data-testid="cutover-readiness-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>{l('CutoverReadiness', 'Geçiş Önkoşul Hazırlığı')}</span>
            {isReady ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                <CheckCircle2 size={11} />
                {l('Ready', 'Hazır')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full">
                <AlertTriangle size={11} />
                {l('EngelVar', 'Engel Var')}
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {l(
              'CutoverReadinessDesc',
              'BranchBox\'a geçiş için açık sipariş, kasa oturumu ve iş günü bulunmamalı; kutu buluta kaydolmuş ve şubede satışa açık ürün olmalıdır.'
            )}
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
            title={l('Yenile', 'Yenile')}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {/* 3 Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Open Orders */}
        <div
          className={`p-3.5 rounded-xl border transition-colors ${
            isOrderSatisfied
              ? 'bg-emerald-50/50 border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/50'
              : 'bg-rose-50/50 border-rose-200/80 dark:bg-rose-950/20 dark:border-rose-900/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <ShoppingBag size={14} className={isOrderSatisfied ? 'text-emerald-600' : 'text-rose-600'} />
              <span>{l('OpenOrders', 'Açık Siparişler')}</span>
            </div>
            {isOrderSatisfied ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-lg font-bold ${
                isOrderSatisfied ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {readiness.openOrderCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isOrderSatisfied ? l('KapaliUygun', 'Yok (Uygun)') : l('Kapatilmali', 'Kapatılmalı')}
            </span>
          </div>
        </div>

        {/* Open Cash Sessions */}
        <div
          className={`p-3.5 rounded-xl border transition-colors ${
            isCashSatisfied
              ? 'bg-emerald-50/50 border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/50'
              : 'bg-rose-50/50 border-rose-200/80 dark:bg-rose-950/20 dark:border-rose-900/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Banknote size={14} className={isCashSatisfied ? 'text-emerald-600' : 'text-rose-600'} />
              <span>{l('OpenCashSessions', 'Açık Kasa Oturumları')}</span>
            </div>
            {isCashSatisfied ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-lg font-bold ${
                isCashSatisfied ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {readiness.openCashSessionCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isCashSatisfied ? l('KapaliUygun', 'Yok (Uygun)') : l('Kapatilmali', 'Kapatılmalı')}
            </span>
          </div>
        </div>

        {/* Business Day */}
        <div
          className={`p-3.5 rounded-xl border transition-colors ${
            isDaySatisfied
              ? 'bg-emerald-50/50 border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/50'
              : 'bg-rose-50/50 border-rose-200/80 dark:bg-rose-950/20 dark:border-rose-900/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <CalendarDays size={14} className={isDaySatisfied ? 'text-emerald-600' : 'text-rose-600'} />
              <span>{l('OpenBusinessDay', 'İş Günü Durumu')}</span>
            </div>
            {isDaySatisfied ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-sm font-bold ${
                isDaySatisfied ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {readiness.isBusinessDayOpen
                ? l('BusinessDayIsOpen', 'İş Günü Açık')
                : l('BusinessDayIsClosed', 'İş Günü Kapalı')}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isDaySatisfied ? l('Uygun', '(Uygun)') : l('Kapatilmali', '(Kapatılmalı)')}
            </span>
          </div>
        </div>
      </div>

      {/* Box and catalog */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <ReadinessItem
          testId="readiness-box"
          icon={<Router size={14} />}
          label={l('ReadinessBoxRegistered', 'Kutu Kaydı')}
          satisfied={isBoxSatisfied}
          value={
            isBoxSatisfied
              ? l('ReadinessBoxRegisteredYes', 'Buluta kayıtlı')
              : l('ReadinessBoxRegisteredNo', 'Buluta kaydolmadı')
          }
        />
        <ReadinessItem
          testId="readiness-products"
          icon={<Package size={14} />}
          label={l('ReadinessSaleEnabledProducts', 'Satışa Açık Ürün')}
          satisfied={isProductSatisfied}
          value={String(readiness.saleEnabledProductCount ?? 0)}
          hint={isProductSatisfied ? l('Uygun', '(Uygun)') : l('ReadinessOpenProductsForSale', 'Ürünleri şubede satışa açın')}
        />
        {insufficientStock !== null && (
          <ReadinessItem
            testId="readiness-stock"
            icon={<Boxes size={14} />}
            label={l('ReadinessInsufficientStock', 'Yetersiz Stoklu Ürün')}
            satisfied={insufficientStock === 0}
            warning
            value={String(insufficientStock)}
            hint={
              insufficientStock === 0
                ? l('Uygun', '(Uygun)')
                : l('ReadinessInsufficientStockHint', 'Uyarı: açılış sayımı yapın ya da eksi stoğa izin verin')
            }
          />
        )}
      </div>

      {/* Action Banner */}
      <div
        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isReady
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900/50 dark:text-emerald-200'
            : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900/50 dark:text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs font-medium">
          {isReady ? (
            <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
          )}
          <span>
            {isReady
              ? l('ReadinessReadyToApprove', 'Tüm önkoşullar sağlandı. Geçiş onaylanabilir.')
              : l(
                  'ReadinessBlockingIssues',
                  'Geçişe engel açık işlemler bulunmaktadır. Lütfen şubenizdeki açık siparişleri tamamlayıp kasa ve iş gününü kapatın.'
                )}
          </span>
        </div>

        {isReady && canApprove && !hasOpenApproval && onApproveClick && (
          <button
            type="button"
            onClick={onApproveClick}
            className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors shrink-0 flex items-center justify-center gap-1.5"
          >
            <ShieldCheck size={14} />
            <span>{l('ApproveCutover', 'Geçişi Onayla')}</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface ReadinessItemProps {
  testId: string;
  icon: React.ReactNode;
  label: string;
  satisfied: boolean;
  /** Karşılanmadığında geçişi engellemez; kırmızı yerine sarı gösterilir. */
  warning?: boolean;
  value: string;
  hint?: string;
}

const TONE_CLASSES = {
  emerald: {
    box: 'bg-emerald-50/50 border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/50',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  amber: {
    box: 'bg-amber-50/50 border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-900/50',
    text: 'text-amber-700 dark:text-amber-300',
  },
  rose: {
    box: 'bg-rose-50/50 border-rose-200/80 dark:bg-rose-950/20 dark:border-rose-900/50',
    text: 'text-rose-700 dark:text-rose-300',
  },
} as const;

const ReadinessItem: React.FC<ReadinessItemProps> = ({ testId, icon, label, satisfied, warning = false, value, hint }) => {
  const tone = satisfied ? 'emerald' : warning ? 'amber' : 'rose';
  const classes = TONE_CLASSES[tone];

  return (
    <div data-testid={testId} data-state={tone} className={`p-3.5 rounded-xl border transition-colors ${classes.box}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span className={classes.text}>{icon}</span>
          <span>{label}</span>
        </div>
        {satisfied ? (
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
        ) : (
          <AlertTriangle size={16} className={classes.text} />
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={`text-sm font-bold ${classes.text}`}>{value}</span>
        {hint && <span className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>}
      </div>
    </div>
  );
};

export default CutoverReadinessCard;
