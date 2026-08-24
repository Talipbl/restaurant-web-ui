import { useQuery } from '@tanstack/react-query';
import { BookOpen, LoaderCircle, PackageOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { recipeService, type RecipeDto } from '../../api/services/product/recipeService';
import { productVariantService } from '../../api/services/product/productVariantService';
import { ProductStockMode } from '../../api/models/commerce';
import { Badge } from '../../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';

interface RecipeDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productVariantId: string;
  productName: string;
  lineQuantity: number;
  organizationUnitId?: string;
  stockMode?: ProductStockMode;
}

function formatQuantity(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(value);
}

function RecipeContent({ recipe, lineQuantity }: { recipe: RecipeDto; lineQuantity: number }) {
  const { t } = useTranslation();
  const portionSize = recipe.portionSize > 0 ? recipe.portionSize : 1;
  const multiplier = lineQuantity / portionSize;

  return (
    <>
      <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-950">
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <Badge className="bg-amber-500 text-slate-950">{formatQuantity(lineQuantity)}×</Badge>
          <span>{recipe.name}</span>
        </div>
        {recipe.description && <p className="mt-1 text-xs text-amber-900/80">{recipe.description}</p>}
      </div>

      <section>
        <h3 className="mb-2 text-sm font-extrabold text-slate-900">{t('KdsIngredients', 'Malzemeler')}</h3>
        {recipe.items.length === 0 ? (
          <p className="text-sm text-slate-500">{t('KdsNoRecipeIngredients', 'Bu reçetede malzeme bulunmuyor.')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {recipe.items.map((item) => (
              <li key={item.id ?? item.ingredientDefinitionId ?? item.ingredientName} className="flex items-center justify-between gap-4 px-3 py-2.5 text-sm">
                <span className="font-semibold text-slate-800">{item.ingredientName ?? t('KdsIngredient', 'Malzeme')}</span>
                <span className="shrink-0 font-mono font-bold text-slate-600">
                  {formatQuantity(item.quantity * multiplier)} {item.unitCode}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recipe.subRecipes.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-extrabold text-slate-900">{t('KdsSubRecipes', 'Alt reçeteler')}</h3>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {recipe.subRecipes.map((subRecipe) => (
              <li key={subRecipe.id ?? subRecipe.subRecipeId} className="flex items-center justify-between gap-4 px-3 py-2.5 text-sm">
                <span className="font-semibold text-slate-800">{subRecipe.subRecipeName ?? t('KdsSubRecipe', 'Alt reçete')}</span>
                <span className="shrink-0 font-mono font-bold text-slate-600">
                  {formatQuantity(subRecipe.quantity * multiplier)} {subRecipe.unitCode ?? ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function RecipeDetailsModal({
  open,
  onOpenChange,
  productVariantId,
  productName,
  lineQuantity,
  organizationUnitId,
  stockMode,
}: RecipeDetailsModalProps) {
  const { t } = useTranslation();
  const recipeQuery = useQuery({
    queryKey: ['recipe-details', productVariantId, organizationUnitId],
    queryFn: async () => {
      const result = await recipeService.getList({
        productVariantId,
        organizationUnitId,
        isActive: true,
        maxResultCount: 1,
      });
      return result.items[0] ?? null;
    },
    enabled: open && stockMode === ProductStockMode.Recipe,
    staleTime: 60_000,
  });

  const componentsQuery = useQuery({
    queryKey: ['product-components', productVariantId, organizationUnitId],
    queryFn: () => productVariantService.getComponents(productVariantId, organizationUnitId),
    enabled: open && stockMode === ProductStockMode.Composite,
    staleTime: 60_000,
  });

  const components = componentsQuery.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto border-slate-700 bg-white p-5 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <BookOpen className="size-5 text-amber-600" />
            {t('KdsRecipeDetails')} · {productName}
          </DialogTitle>
          <DialogDescription>
            {t('KdsRecipeQuantityDescription', 'Sipariş miktarına göre hesaplanmış reçete miktarları gösterilir.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {recipeQuery.isLoading && (
            <div className="flex items-center justify-center gap-2 py-8 text-sm font-semibold text-slate-500">
              <LoaderCircle className="size-5 animate-spin" /> {t('Loading')}
            </div>
          )}

          {recipeQuery.isError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">
              {t('KdsRecipeLoadError', 'Reçete detayları şu anda yüklenemedi.')}
            </p>
          )}

          {recipeQuery.data && <RecipeContent recipe={recipeQuery.data} lineQuantity={lineQuantity} />}

          {stockMode === ProductStockMode.Recipe && !recipeQuery.isLoading && !recipeQuery.isError && !recipeQuery.data && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
              <PackageOpen className="mx-auto mb-2 size-6 text-slate-400" />
              {t('KdsRecipeUnavailable', 'Bu ürün için aktif bir reçete bulunmuyor.')}
            </div>
          )}

          {components.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-extrabold text-slate-900">{t('KdsMenuComponents', 'Menü bileşenleri')}</h3>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {components.map((component) => (
                  <li key={component.id ?? component.componentProductVariantId} className="flex items-center justify-between gap-4 px-3 py-2.5 text-sm">
                    <span className="font-semibold text-slate-800">{component.componentProductVariantName}</span>
                    <span className="shrink-0 font-mono font-bold text-slate-600">{formatQuantity(component.quantity * lineQuantity)}×</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Geçiş sürecinde KDS import'larını kırmamak için geriye dönük ad.
export { RecipeDetailsModal as KdsRecipeDetailsModal };
