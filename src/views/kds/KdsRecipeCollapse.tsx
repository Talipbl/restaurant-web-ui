import { AlertTriangle, CheckCircle2, Layers, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ProductComponentDto } from '../../api/services/product/productVariantService';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';

interface KdsRecipeCollapseProps {
  components: ProductComponentDto[];
  productNames: Map<string, string>;
  lineQuantity: number;
  isOpen: boolean;
  onToggle: () => void;
  allergenNote?: string;
}

export function KdsRecipeCollapse({
  components,
  productNames,
  lineQuantity,
  isOpen,
  onToggle,
  allergenNote,
}: KdsRecipeCollapseProps) {
  const { t } = useTranslation();

  if (!components || components.length === 0) {
    return null;
  }

  return (
    <div className="mt-2 text-slate-200">
      {/* Toggle Button - Min 48px touch target */}
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          'flex min-h-12 w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition-colors touch-manipulation',
          isOpen
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
        )}
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2">
          <Layers className="size-4 text-amber-400" />
          <span>{t('KdsRecipeDetails')} ({components.length} {t('KdsComponentItem', 'Bileşen')})</span>
        </span>
        <span className="font-mono text-amber-400">
          {isOpen ? `▲ ${t('KdsHideRecipe')}` : `▼ ${t('KdsShowRecipe')}`}
        </span>
      </button>

      {/* Accordion Content */}
      {isOpen && (
        <div className="mt-2 rounded-xl border border-amber-500/30 bg-slate-950/90 p-3 shadow-inner space-y-2.5 text-xs">
          {allergenNote && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 p-2 text-rose-200 font-bold">
              <AlertTriangle className="size-4 text-rose-400 shrink-0" />
              <span>{t('KdsAllergenNotice')}: {allergenNote}</span>
            </div>
          )}

          <div className="space-y-1.5">
            {components.map((comp) => {
              const compName =
                comp.componentProductVariantName ||
                productNames.get(comp.componentProductVariantId) ||
                t('KdsComponentItem', 'Bileşen');
              const totalQuantity = comp.quantity * lineQuantity;
              // Mock stock status for demonstration (all available unless marked otherwise)
              const isAvailable = true;

              return (
                <div
                  key={comp.id || comp.componentProductVariantId}
                  className="flex items-center justify-between rounded-lg bg-slate-900/90 p-2 border border-slate-800"
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-100">
                    {isAvailable ? (
                      <CheckCircle2 className="size-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="size-3.5 text-rose-400 shrink-0" />
                    )}
                    <span>{compName}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] px-1.5 py-0 border-0 font-bold',
                        isAvailable ? 'bg-emerald-950/80 text-emerald-300' : 'bg-rose-950/80 text-rose-300'
                      )}
                    >
                      {isAvailable ? t('KdsIngredientReady') : t('KdsIngredientMissing')}
                    </Badge>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                      {totalQuantity}x
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
