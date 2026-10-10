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
} from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import type { CategoryDto, ProductLookupDto } from '../../../api/services';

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
  onSearchChange,
  onSelectCategory,
  onToggleCategoryDrawer,
  onRefresh,
  onProductCardClick,
}) => {
  const { l } = useLocalization();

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

  return (
    <>
      {/* ── ORTA PANEL: ÜRÜN GRİDİ & ARAMA ── */}
      <div
        data-testid="product-grid-panel"
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        {/* Arama ve Kategori Toggle Barı */}
        <div
          style={{
            padding: '0.75rem 1rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            backgroundColor: '#f8fafc',
          }}
        >
          {/* Arama Inputu */}
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              placeholder={l('SearchProductOrCode', 'Ürün adı veya kodu ile hızlı ara...')}
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              data-testid="pos-product-search-input"
              style={{
                minHeight: '38px',
                width: '100%',
                borderRadius: '8px',
                paddingLeft: '36px',
                border: '1px solid #cbd5e1',
                fontSize: '0.82rem',
              }}
            />
          </div>

          {/* Barkod Okuyucu Durum Göstergesi (FED-178) */}
          <div
            title={l('BarcodeScannerReady', 'Barkod okuyucu aktif')}
            data-testid="pos-barcode-scanner-indicator"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0 0.6rem',
              minHeight: '38px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#64748b',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'default',
            }}
          >
            <Barcode size={16} style={{ color: '#059669' }} />
            <span className="hidden md:inline">{l('BarcodeScannerReady', 'Barkod Okuyucu Aktif')}</span>
            {scannerStats.success + scannerStats.notFound > 0 && (
              <span
                style={{
                  marginLeft: '0.2rem',
                  fontSize: '0.68rem',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '9999px',
                  backgroundColor: '#f1f5f9',
                  color: '#334155',
                }}
                title={`Başarılı: ${scannerStats.success}, Bulunamadı: ${scannerStats.notFound}`}
              >
                {scannerStats.success}
              </span>
            )}
          </div>

          {/* Kategoriler Butonu (Dar ekranda aç/kapat, geniş ekranda durum gösterir) */}
          <button
            type="button"
            onClick={onToggleCategoryDrawer}
            data-testid="toggle-category-drawer-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.85rem',
              borderRadius: '8px',
              border: isCategoryDrawerOpen ? '2px solid #059669' : '1px solid #cbd5e1',
              backgroundColor: isCategoryDrawerOpen ? '#ecfdf5' : '#ffffff',
              color: isCategoryDrawerOpen ? '#047857' : '#475569',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Tag size={15} />
            <span>{l('Categories', 'CategoriesNavHeader')}</span>
            {selectedCategoryId && (
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#059669' }} />
            )}
          </button>

          {/* Yenile Butonu */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title={l('Refresh', 'Yenile')}
            style={{
              minHeight: '38px',
              padding: '0 0.65rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#64748b',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Ürün Kartları Grid */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '1rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: '0.75rem',
            alignContent: 'start',
          }}
        >
          {productCards.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#94a3b8', padding: '3rem 0', fontSize: '0.9rem' }}>
              {l('NoProductsFound', 'Aramaya uygun ürün bulunamadı.')}
            </div>
          ) : (
            productCards.map((card) => {
              const hasMultipleVariants = card.variants.length > 1;
              const isAdding = card.variants.some((variant) => addingProductIds.has(variant.id));
              const lowestPrice = Math.min(...card.variants.map((variant) => variant.price));
              return (
                <button
                  key={card.productId}
                  type="button"
                  onClick={() => onProductCardClick(card.productName, card.variants)}
                  disabled={isAdding}
                  data-testid={`product-card-${hasMultipleVariants ? card.productId : card.variants[0].id}`}
                  style={{
                    height: '110px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    padding: '0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    cursor: isAdding ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: '#0f172a',
                        lineHeight: '1.2',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {card.productName}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#059669' }}>
                      {hasMultipleVariants
                        ? `${l('From', 'Liste fiyatı başlangıç')} ${lowestPrice.toFixed(2)} ₺`
                        : `${l('ListedPrice', 'Liste fiyatı')} ${lowestPrice.toFixed(2)} ₺`}
                    </span>
                    {isAdding ? (
                      <Loader2 size={16} className="animate-spin" color="#059669" />
                    ) : (
                      <div
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '6px',
                          backgroundColor: '#ecfdf5',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#059669',
                        }}
                      >
                        {hasMultipleVariants ? <ChevronRight size={14} /> : <Plus size={14} />}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ── SAĞ PANEL: KATEGORİ ÇEKMECESİ (>=1280px açık, <1280px toggle) ── */}
      {isCategoryDrawerOpen && (
        <div
          data-testid="category-drawer-panel"
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div
            style={{
              padding: '0.75rem 1rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#f8fafc',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
              {l('Categories', 'CategoriesNavHeader')}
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

          <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              data-testid="category-btn-all"
              style={{
                minHeight: '38px',
                padding: '0 0.75rem',
                borderRadius: '8px',
                border: selectedCategoryId === null ? '2px solid #059669' : '1px solid #e2e8f0',
                backgroundColor: selectedCategoryId === null ? '#ecfdf5' : '#ffffff',
                color: selectedCategoryId === null ? '#047857' : '#334155',
                fontWeight: selectedCategoryId === null ? 800 : 600,
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span>{l('AllCategories', 'Tüm Kategoriler')}</span>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{products.length}</span>
            </button>

            {categories.map((c) => {
              const isSelected = selectedCategoryId === c.id;
              const count = isSelected ? products.length : 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCategory(c.id)}
                  data-testid={`category-btn-${c.id}`}
                  style={{
                    minHeight: '38px',
                    padding: '0 0.75rem',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #059669' : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? '#ecfdf5' : '#ffffff',
                    color: isSelected ? '#047857' : '#334155',
                    fontWeight: isSelected ? 800 : 600,
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span>{c.name}</span>
                  <span style={{ fontSize: '0.7rem', color: isSelected ? '#047857' : '#94a3b8' }}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};

export default PosProductGrid;
