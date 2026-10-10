import React, { useMemo } from 'react';
import {
  Search,
  Barcode,
  Tag,
  RefreshCw,
  Plus,
  ChevronRight,
  Loader2,
  X,
  LayoutGrid,
} from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { CategoryRail, type CategoryRailItem } from '../../../components/touch';
import type { CategoryDto, ProductLookupDto } from '../../../api/services';
import type { OrderItem } from '../types';

export interface PosProductGridProps {
  products: ProductLookupDto[];
  categories: CategoryDto[];
  selectedCategoryId: string | null;
  searchTerm: string;
  isCategoryDrawerOpen: boolean;
  isDesktop: boolean;
  isLoading: boolean;
  scannerStats: { success: number; notFound: number };
  addingProductIds: Set<string>;
  cartItems?: OrderItem[];
  layoutBreakpoint?: 'terminal' | 'tablet' | 'phone';
  onSearchChange: (term: string) => void;
  onSelectCategory: (categoryId: string | null) => void;
  onToggleCategoryDrawer: () => void;
  onRefresh: () => void;
  onProductCardClick: (productName: string, variants: ProductLookupDto[]) => void;
}

export const PosProductGrid: React.FC<PosProductGridProps> = ({
  products,
  categories,
  selectedCategoryId,
  searchTerm,
  isCategoryDrawerOpen,
  isDesktop,
  isLoading,
  scannerStats,
  addingProductIds,
  cartItems = [],
  layoutBreakpoint = 'terminal',
  onSearchChange,
  onSelectCategory,
  onToggleCategoryDrawer,
  onRefresh,
  onProductCardClick,
}) => {
  const { l } = useLocalization();

  // Kategori renk haritası (--cat-1 .. --cat-6)
  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((cat, idx) => {
      const colorNum = (idx % 6) + 1;
      map.set(cat.id, `var(--cat-${colorNum}, #0284c7)`);
    });
    return map;
  }, [categories]);

  // CategoryRail için CategoryRailItem listesi
  const categoryRailItems: CategoryRailItem[] = useMemo(() => {
    return categories.map((cat, idx) => {
      const colorIndex = (idx % 6) + 1;
      const count = products.filter((p) => p.categoryId === cat.id).length;
      return {
        id: cat.id,
        name: cat.name,
        count: count > 0 ? count : undefined,
        colorIndex,
      };
    });
  }, [categories, products]);

  // Sepetteki ürün adetleri haritası
  const cartQuantities = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) {
      const current = map.get(item.productVariantId) || 0;
      map.set(item.productVariantId, current + item.quantity);
    }
    return map;
  }, [cartItems]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !searchTerm.trim() ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.code && p.code.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchSearch;
    });
  }, [products, searchTerm]);

  const productCards = useMemo(() => {
    const groups = new Map<string, ProductLookupDto[]>();
    for (const product of filteredProducts) {
      const variants = groups.get(product.productId) || [];
      variants.push(product);
      groups.set(product.productId, variants);
    }
    return Array.from(groups.values()).map((variants) => {
      const first = variants[0];
      const productName = variants.length > 1 ? first.name.split(' - ')[0] : first.name;
      return { productId: first.productId, productName, variants };
    });
  }, [filteredProducts]);

  // Seçili kategori adı
  const selectedCategoryObj = categories.find((c) => c.id === selectedCategoryId);
  const categoryTitleDisplay = selectedCategoryObj
    ? `${l('MenuCategoryPrefix', 'Menü ›')} ${selectedCategoryObj.name}`
    : `${l('MenuCategoryPrefix', 'Menü ›')} ${l('AllProducts', 'Tüm Ürünler')}`;

  const isTerminal = layoutBreakpoint === 'terminal';
  const isTablet = layoutBreakpoint === 'tablet';

  const gridColumnsClass = isTerminal
    ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
    : isTablet
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2';

  // Kategori çekmecesi/rayı görünürlüğü: Terminal modunda (>=1024px) daima 184px dikey ray olarak açık, narrow'da isCategoryDrawerOpen'a bağlı
  const showCategoryPanel = isTerminal || isCategoryDrawerOpen;

  return (
    <div
      data-testid="product-grid-panel"
      className="pos-product-grid-panel flex flex-1 h-full gap-3 overflow-hidden"
    >
      {/* ── ORTA PANEL: ÜRÜN GRİDİ & ARAMA ── */}
      <div className="flex-1 flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {/* 1. ÜRÜN LİSTESİ BAŞLIĞI: "Menü › {kategori}" ve Arama + Kategori Butonu */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {categoryTitleDisplay}
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
              {productCards.length}
            </span>
          </div>

          {/* Sağ Aksiyonlar: Arama Alanı + Kategori Toggle (dar ekranda) + Barkod + Yenile */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Arama Alanı (Testler ve kullanıcı için daima DOM'da) */}
            <div className="relative flex items-center">
              <Search size={16} className="absolute left-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={l('SearchProduct', 'Ürün ara...')}
                data-testid="pos-product-search-input"
                style={{ height: '38px' }}
                className="pl-8 pr-7 py-1 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-32 sm:w-44 md:w-52 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Dar Ekranlarda (<1280px) Kategoriler Drawer Toggle Butonu */}
            {!isDesktop && (
              <button
                type="button"
                onClick={onToggleCategoryDrawer}
                data-testid="toggle-category-drawer-btn"
                style={{ height: '38px', minHeight: '38px' }}
                className="px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
              >
                <LayoutGrid size={16} />
                <span>{l('Categories', 'Kategoriler')}</span>
              </button>
            )}

            {/* USB Barkod Göstergesi */}
            <div
              title={l(
                'BarcodeStatsTooltip',
                `Barkod Okuyucu Hazır (Başarılı: ${scannerStats.success}, Tanınmayan: ${scannerStats.notFound})`
              )}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold"
            >
              <Barcode size={15} />
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            {/* Yenile Butonu */}
            <button
              type="button"
              onClick={onRefresh}
              title={l('Refresh', 'Yenile')}
              data-testid="pos-refresh-products-btn"
              style={{ width: '38px', height: '38px' }}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* 2. TABLET VE TELEFON MODU İÇİN ÜST YATAY KATEGORİ CHIP ŞERİDİ */}
        {!isTerminal && (
          <div className="border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
            <CategoryRail
              categories={categoryRailItems}
              selectedId={selectedCategoryId}
              onSelect={(id) => onSelectCategory(id === 'ALL' ? null : id)}
              orientation="horizontal"
              showAllOption
              allOptionLabel={l('AllProducts', 'Tümü')}
            />
          </div>
        )}

        {/* 3. ÜRÜN KARTLARI IZGARASI */}
        <div className="flex-1 overflow-y-auto p-3 min-h-0">
          {productCards.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-sm gap-2 p-6 text-center">
              <Tag size={36} strokeWidth={1.5} />
              <span>{l('NoProductsFound', 'Kriterlere uygun ürün bulunamadı.')}</span>
            </div>
          ) : (
            <div className={`grid ${gridColumnsClass} gap-2.5`}>
              {productCards.map((card) => {
                const firstVar = card.variants[0];
                const lowestPrice = Math.min(...card.variants.map((v) => v.price));
                const hasMultipleVariants = card.variants.length > 1;
                const isAdding = card.variants.some((v) => addingProductIds.has(v.id));

                // Satışa kapalı kontrolü
                const isAvailableForSale = card.variants.some(
                  (v) => v.isActive && v.isAvailableInMenu !== false
                );

                // Kategori rengi
                const catColor =
                  (firstVar.categoryId && categoryColorMap.get(firstVar.categoryId)) ||
                  'var(--cat-1, #0284c7)';

                // Sepetteki adet rozeti
                const totalInCart = card.variants.reduce(
                  (sum, v) => sum + (cartQuantities.get(v.id) || 0),
                  0
                );

                return (
                  <button
                    key={card.productId}
                    type="button"
                    disabled={isAdding || !isAvailableForSale}
                    onClick={() => onProductCardClick(card.productName, card.variants)}
                    data-testid={`product-card-${hasMultipleVariants ? card.productId : card.variants[0].id}`}
                    style={{
                      minHeight: '105px',
                    }}
                    className={`relative rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-3 flex flex-col justify-between text-left transition-all overflow-hidden shadow-2xs ${
                      !isAvailableForSale
                        ? 'opacity-40 cursor-not-allowed pointer-events-none'
                        : isAdding
                          ? 'cursor-not-allowed'
                          : 'cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 hover:shadow-sm active:scale-97'
                    }`}
                  >
                    {/* Üstte 4px Kategori Rengi Şerit */}
                    <div
                      data-testid="product-category-strip"
                      style={{ backgroundColor: catColor }}
                      className="absolute top-0 left-0 right-0 h-1"
                    />

                    {/* Sepetteki Adet Sağ Üst Rozet */}
                    {totalInCart > 0 && (
                      <span
                        data-testid={`product-cart-badge-${card.productId}`}
                        className="absolute top-2 right-2 px-2 py-0.5 min-w-[20px] text-center text-[11px] font-black text-white bg-emerald-600 rounded-full shadow-xs"
                      >
                        {totalInCart}
                      </span>
                    )}

                    {/* Ürün Adı (En fazla 2 satır) */}
                    <div className="pt-1 pr-6">
                      <span
                        style={{
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                        className="font-extrabold text-sm text-slate-900 dark:text-slate-100 leading-tight"
                      >
                        {card.productName}
                      </span>
                      {!isAvailableForSale && (
                        <span className="block mt-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          {l('UnavailableForSale', 'Satışa kapalı')}
                        </span>
                      )}
                    </div>

                    {/* Alt Bölüm: Kategori Renginde Fiyat ve İkon */}
                    <div className="flex items-center justify-between mt-2 pt-1">
                      <span
                        style={{ color: catColor }}
                        className="font-black text-sm sm:text-base font-mono"
                      >
                        {hasMultipleVariants
                          ? `${l('From', 'Liste fiyatı başlangıç')} ${lowestPrice.toFixed(2)} ₺`
                          : `${l('ListedPrice', 'Liste fiyatı')} ${lowestPrice.toFixed(2)} ₺`}
                      </span>

                      {isAdding ? (
                        <Loader2 size={16} className="animate-spin text-emerald-600" />
                      ) : (
                        <div
                          style={{ backgroundColor: `${catColor}20`, color: catColor }}
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        >
                          {hasMultipleVariants ? <ChevronRight size={14} /> : <Plus size={14} />}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── 4. SAĞ KATEGORİ PANELİ (ÇEKMECESİ / 184px DİKEY RAY) ── */}
      {showCategoryPanel && (
        <aside
          data-testid="category-drawer-panel"
          style={{ width: '184px', minWidth: '184px' }}
          className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs shrink-0"
        >
          <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0 flex items-center justify-between">
            <h3 className="text-xs font-black tracking-wider text-slate-500 dark:text-slate-400 uppercase">
              {l('MenusNavHeader', 'MENÜLER')}
            </h3>
            {!isDesktop && (
              <button
                type="button"
                onClick={onToggleCategoryDrawer}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            <CategoryRail
              categories={categoryRailItems}
              selectedId={selectedCategoryId}
              onSelect={(id) => {
                onSelectCategory(id === 'ALL' ? null : id);
              }}
              orientation="vertical"
              showAllOption
              allOptionLabel={l('AllProducts', 'Tümü')}
              itemTestIdPrefix="category-btn-"
            />
          </div>
        </aside>
      )}
    </div>
  );
};

export default PosProductGrid;
