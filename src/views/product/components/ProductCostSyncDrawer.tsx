import React, { useState, useMemo, useEffect } from 'react';
import {
  DollarSign,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Package,
  ShieldAlert,
  Save,
  X,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import { recipeService } from '../../../api/services/product/recipeService';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface ProductCostSyncDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  recipeId: string;
  recipeName: string;
  productName: string;
  currentProductCost?: number;
  newCalculatedCost: number;
  salePrice?: number | null;
  currency?: string;
  onSuccess: () => void;
}

type SyncStatus = 'idle' | 'processing' | 'success' | 'error';

export const ProductCostSyncDrawer: React.FC<ProductCostSyncDrawerProps> = ({
  isOpen,
  onClose,
  recipeId,
  recipeName,
  productName,
  currentProductCost = 0,
  newCalculatedCost = 0,
  salePrice = 0,
  currency = 'TL',
  onSuccess,
}) => {
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConfirmed(false);
      setStatus('idle');
      setErrorMessage(null);
    }
  }, [isOpen]);

  // Diff Calculations
  const diffAmount = useMemo(() => {
    return newCalculatedCost - currentProductCost;
  }, [newCalculatedCost, currentProductCost]);

  const diffPercentage = useMemo(() => {
    if (currentProductCost <= 0) return 100;
    return (diffAmount / currentProductCost) * 100;
  }, [diffAmount, currentProductCost]);

  const currentMargin = useMemo(() => {
    if (!salePrice || salePrice <= 0) return 0;
    return ((salePrice - currentProductCost) / salePrice) * 100;
  }, [salePrice, currentProductCost]);

  const newMargin = useMemo(() => {
    if (!salePrice || salePrice <= 0) return 0;
    return ((salePrice - newCalculatedCost) / salePrice) * 100;
  }, [salePrice, newCalculatedCost]);

  const isCostIncrease = diffAmount > 0;
  const isCostEqual = Math.abs(diffAmount) < 0.01;

  const handleSyncProductCost = async () => {
    if (!confirmed || status === 'processing') return;

    setStatus('processing');
    setErrorMessage(null);

    try {
      await recipeService.updateProductCost(recipeId);
      setStatus('success');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1000);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Ürün maliyeti güncellenirken bir hata oluştu.');
      setStatus('error');
      setErrorMessage(`${parsed.title}: ${parsed.message}`);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={status === 'processing' ? () => {} : onClose}
      title="Ürün Maliyetini Güncelle"
      subtitle="Reçete maliyetini ana menü ürününe resmi baz maliyet olarak aktarın"
      icon={DollarSign}
      widthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            disabled={status === 'processing'}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={!confirmed || status === 'processing' || status === 'success'}
            onClick={handleSyncProductCost}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {status === 'processing' ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>İşleme Alınıyor...</span>
              </>
            ) : status === 'success' ? (
              <>
                <CheckCircle2 className="size-4 text-emerald-300" />
                <span>Güncellendi!</span>
              </>
            ) : (
              <>
                <Save className="size-4" />
                <span>Maliyeti Ürüne Yaz</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="p-6 space-y-5">
        {/* 1. ÜRÜN BİLGİ KARTI */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-100/80 text-blue-700 shrink-0 mt-0.5">
            <Package className="size-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
              Hedef Menü Ürünü
            </span>
            <h3 className="text-sm font-bold text-slate-900 mt-0.5">{productName}</h3>
            <p className="text-xs text-slate-500 mt-0.5">Kaynak Reçete: {recipeName}</p>
          </div>
        </div>

        {/* 2. MALİYET KARŞILAŞTIRMA KARTI */}
        <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Maliyet Değişim Özeti
          </h4>

          <div className="grid grid-cols-2 gap-3 items-center">
            {/* Eski Maliyet */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-[11px] text-slate-500 font-medium block">
                Mevcut Ürün Maliyeti
              </span>
              <strong className="text-base font-extrabold font-mono text-slate-700 block mt-1">
                ₺{currentProductCost.toFixed(2)}
              </strong>
            </div>

            {/* Yeni Maliyet */}
            <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 text-center ring-1 ring-blue-400">
              <span className="text-[11px] text-blue-700 font-bold block">
                Yeni Reçete Maliyeti
              </span>
              <strong className="text-base font-extrabold font-mono text-blue-900 block mt-1">
                ₺{newCalculatedCost.toFixed(2)}
              </strong>
            </div>
          </div>

          {/* Fark Göstergesi */}
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
              isCostEqual
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : isCostIncrease
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {isCostEqual ? (
                <span>Maliyet Değişimi Yok</span>
              ) : isCostIncrease ? (
                <>
                  <TrendingUp className="size-4 text-rose-600" />
                  <span>Maliyet Artışı (+%{diffPercentage.toFixed(1)})</span>
                </>
              ) : (
                <>
                  <TrendingDown className="size-4 text-emerald-600" />
                  <span>Maliyet Tasarrufu (%{Math.abs(diffPercentage).toFixed(1)})</span>
                </>
              )}
            </div>
            <span className="font-bold font-mono text-sm">
              {diffAmount >= 0 ? `+₺${diffAmount.toFixed(2)}` : `-₺${Math.abs(diffAmount).toFixed(2)}`}
            </span>
          </div>

          {/* Kâr Marjı Etkisi */}
          {salePrice && salePrice > 0 && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>Kâr Marjı Etkisi:</span>
              <div className="flex items-center gap-1.5 font-bold font-mono">
                <span className="text-slate-500">%{currentMargin.toFixed(1)}</span>
                <ArrowRight className="size-3 text-slate-400" />
                <span className={newMargin >= currentMargin ? 'text-emerald-700' : 'text-amber-700'}>
                  %{newMargin.toFixed(1)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 3. KRİTİK GÜVENLİK UYARISI */}
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/80 space-y-2 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold text-amber-950">
            <ShieldAlert className="size-4 text-amber-600" />
            <span>Güvenli Senkronizasyon Uyarısı</span>
          </div>
          <p className="leading-relaxed text-amber-800">
            Bu işlem menü ürününün resmi maliyet tabanını güncelleyecektir. POS kârlılık raporları ve menü analitiği doğrudan etkilenecektir.
          </p>
        </div>

        {/* 4. ASENKRON DURUM BİLDİRİMLERİ */}
        {status === 'error' && (
          <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="size-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Maliyet Güncelleme Başarısız</p>
              <p className="mt-0.5 text-red-700">{errorMessage}</p>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2.5">
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
            <p className="font-bold">Ürün maliyeti başarıyla güncellendi!</p>
          </div>
        )}

        {/* 5. AÇIK GÜVENLİK ONAYI */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-100/60 transition-colors cursor-pointer text-xs font-semibold text-slate-800 select-none">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={status === 'processing' || status === 'success'}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 size-4 mt-0.5 shrink-0"
          />
          <span>
            Yukarıdaki maliyet farkını ve kâr marjı etkisini inceledim. <strong>{productName}</strong> ürününün resmi maliyetinin <strong>₺{newCalculatedCost.toFixed(2)}</strong> olarak güncellenmesini onaylıyorum.
          </span>
        </label>
      </div>
    </Drawer>
  );
};

export default ProductCostSyncDrawer;
