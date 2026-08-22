import React, { useState, useEffect, useCallback } from 'react';
import { Utensils, Plus, Edit, Trash2, PackageCheck, Layers, Power } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  productService,
  categoryService,
  type ProductDto,
  type CategoryDto,
} from '../../api/services';
import { ProductStockMode } from '../../api/services/product/productService';
import type { ProductVariantDto } from '../../api/services/product/productVariantService';
import ProductFormDrawer from './components/ProductFormDrawer';
import ProductVariantManagementDrawer from './components/ProductVariantManagementDrawer';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import FilterBar from '../../components/common/FilterBar';
import Toast from '../../components/common/Toast';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export const ProductManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sorting, setSorting] = useState('name asc');
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [menuFilter, setMenuFilter] = useState('');
  const [variantSummaries, setVariantSummaries] = useState<Record<string, ProductVariantDto[]>>({});

  // Product Form Modal State (Create & Edit)
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formModalMode, setFormModalMode] = useState<'create' | 'edit'>('create');
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);

  // Toast Notification State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [variantProduct, setVariantProduct] = useState<ProductDto | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        productService.getList({
          filter: searchQuery.trim() || undefined,
          categoryId: selectedCategoryId || undefined,
          isActive: activeFilter === 'active' ? true : activeFilter === 'passive' ? false : undefined,
          isAvailableInMenu: menuFilter === 'visible' ? true : menuFilter === 'hidden' ? false : undefined,
          sorting,
          skipCount: (currentPage - 1) * pageSize,
          maxResultCount: pageSize,
        }),
        categoryService.getList(),
      ]);
      setProducts(prodRes.items || []);
      setTotalCount(prodRes.totalCount ?? prodRes.items?.length ?? 0);
      setCategories(catRes || []);
      // Ürün listesi backend'den varyantlarıyla birlikte gelir; N adet ek varyant isteği yapma.
      const entries = (prodRes.items || []).map((item) => [item.id, item.variants || []] as const);
      setVariantSummaries(Object.fromEntries(entries));
    } catch (err: any) {
      setProducts([]);
      setTotalCount(0);
      setCategories([]);
      setVariantSummaries({});
      const parsed = parseApiError(err, 'Ürün listesi sunucudan alınamadı.');
      setError(parsed);
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [activeFilter, currentPage, menuFilter, pageSize, searchQuery, selectedCategoryId, sorting]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategoryId, activeFilter, menuFilter]);

  const handleOpenAddModal = () => {
    setFormModalMode('create');
    setEditingProduct(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (p: ProductDto) => {
    setFormModalMode('edit');
    setEditingProduct(p);
    setIsFormModalOpen(true);
  };

  const handleFormSuccess = (product: ProductDto, branchCount: number, mode: 'create' | 'edit', stockMode?: ProductStockMode) => {
    const actionText = mode === 'edit' ? 'güncellendi' : 'oluşturuldu';
    setToast({
      message: stockMode === ProductStockMode.Composite
        ? `"${product.name}" ${actionText}. Varsayılan varyant için bileşen yönetimine yönlendirildiniz.`
        : `"${product.name}" (${product.code || 'PRD'}) ürünü ${branchCount} şubede satış bilgileriyle başarıyla ${actionText}.`,
      type: 'success',
    });
    fetchData();
    if (stockMode === ProductStockMode.Composite) setVariantProduct(product);
  };

  const handleDelete = async (p: ProductDto) => {
    if (window.confirm(`"${p.name}" (${p.code || 'PRD'}) ürününü silmek istediğinize emin misiniz?`)) {
      try {
        await productService.deleteProduct(p.id);
        setToast({
          message: `"${p.name}" ürünü başarıyla silindi.`,
          type: 'success',
        });
        await fetchData();
      } catch (err: any) {
        const parsed = parseApiError(err, 'Ürün silinirken bir hata oluştu.');
        setToast({
          message: `${parsed.title}: ${parsed.message}`,
          type: 'error',
        });
      }
    }
  };

  const handleToggleActive = async (product: ProductDto) => {
    try {
      const nextIsActive = !product.isActive;
      await (nextIsActive ? productService.activate(product.id) : productService.deactivate(product.id));
      setToast({ message: `"${product.name}" ürünü ${nextIsActive ? 'aktif' : 'pasif'} yapıldı.`, type: 'success' });
      await fetchData();
    } catch (err) {
      const parsed = parseApiError(err, 'Ürün durumu güncellenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    }
  };

  const totalProducts = totalCount;
  const activeProducts = products.filter((p) => p.isActive).length;

  const columns: Column<ProductDto>[] = [
    {
      key: 'name',
      title: l('Name', 'Ürün Adı', 'Shared'),
      sortable: true,
      render: (p) => (
        <div>
          <strong className="text-slate-900 font-semibold">{p.name}</strong>
          {p.code && <div className="text-xs font-mono text-slate-500">{p.code}</div>}
        </div>
      ),
    },
    {
      key: 'categoryId',
      title: l('Category', 'Kategori', 'Product'),
      sortable: true,
      render: (p) => (
        <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
          {p.categoryName || categories.find((c) => c.id === p.categoryId)?.name || '-'}
        </span>
      ),
    },
    {
      key: 'price',
      title: l('Price', 'Satış Fiyatı', 'Product'),
      sortable: true,
      render: (p) => (
        <span className="font-bold text-slate-900">{(p.price ?? 0).toFixed(2)} TL</span>
      ),
    },
    {
      key: 'stockMode',
      title: l('StockAndTax', 'Stok / KDV'),
      render: (p) => (
        <div className="text-xs text-slate-600">
          <div>{[l('RecipeMode', 'Reçete'), l('DirectStockMode', 'Doğrudan'), l('NoStockMode', 'Stok Yok'), l('CompositeMode', 'Bileşen')][variantSummaries[p.id]?.find((variant) => variant.isDefault)?.stockMode ?? p.stockMode ?? -1] ?? '—'}</div>
          <div className="text-sky-700 font-medium">{l('EffectiveTax', 'Efektif KDV')} %{p.effectiveTaxRate ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'variants',
      title: l('VariantAndPricingScope', 'Varyant / Fiyat Kapsamı'),
      render: (p) => {
        const variants = variantSummaries[p.id] ?? [];
        const defaultVariant = variants.find((variant) => variant.isDefault) ?? variants[0];
        const count = variants.length || p.variantCount || 0;
        return <button type="button" onClick={() => setVariantProduct(p)} className="text-left text-xs hover:text-emerald-700"><strong>{count === 1 ? (defaultVariant?.name || p.defaultVariantName || p.name) : `${count} ${l('VariantCountSuffix', 'varyant')}`}</strong><span className="block text-slate-500">{defaultVariant ? `${p.price.toFixed(2)} ${p.currency} · ${l('BranchChannelPrices', 'şube/kanal fiyatları')}` : l('VariantsLoading', 'Varyantlar yükleniyor…')}</span></button>;
      },
    },
    {
      key: 'cost',
      title: l('IngredientCost', 'Maliyet & Kâr', 'Recipe'),
      render: (p) => {
        if (p.cost == null) return <span className="text-xs text-slate-400 font-medium">{l('CostLabel', 'Maliyet')}: —</span>;
        const cost = p.cost;
        const profit = (p.price ?? 0) - cost;
        return (
          <span className="text-xs text-slate-600">
            {l('CostLabel', 'Maliyet')}: {cost.toFixed(2)} TL ({l('MarginLabel', 'Marj')}: {p.profitMargin == null ? '—' : `%${p.profitMargin.toFixed(1)}`} · {l('ProfitLabel', 'Kâr')}:{' '}
            <strong className={profit > 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
              {profit.toFixed(2)} TL
            </strong>
            ){p.profitMargin != null && p.profitMargin < 30 && <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">{l('LowMargin', 'Düşük marj')}</span>}
          </span>
        );
      },
    },
    {
      key: 'isActive',
      title: l('Status', 'Durum', 'Shared'),
      sortable: true,
      render: (p) => (
        <StatusBadge
          status={p.isActive ? 'active' : 'passive'}
          label={p.isActive ? 'Satışta' : 'Pasif'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Sayfa Üst Bilgisi - PageHeader */}
      <PageHeader
        title={l('Products', 'Ürün Yönetimi', 'Product')}
        description={l('ProductCatalogSubtitle', 'Satış kataloğu ürünleri, fiyatlar ve şube bulunabilirlikleri.')}
        icon={Utensils}
        actions={
          isGranted('Product.Products.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>{l('AddProduct', 'Yeni Ürün Ekle', 'Product')}</span>
            </button>
          )
        }
      />

      {/* İstatistik Özet Kartları */}
      <StatsGrid columns={3}>
        <StatCard
          title={l('TotalProducts', 'Toplam Ürün')}
          value={totalProducts}
          icon={Utensils}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('ProductsOnSale', 'Satışta Olan Ürünler')}
          value={activeProducts}
          icon={PackageCheck}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title={l('CategoryCount', 'Kategori Sayısı')}
          value={categories.length}
          icon={Layers}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
      </StatsGrid>

      {/* Filtre Barı */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Ürün adı veya kodu ara..."
        filters={[
          {
            key: 'categoryId',
            label: 'Tüm Kategoriler',
            value: selectedCategoryId,
            options: categories.map((c) => ({ label: c.name, value: c.id })),
            onChange: setSelectedCategoryId,
          },
          { key: 'active', label: 'Durum', value: activeFilter, onChange: setActiveFilter, options: [{ value: 'active', label: 'Aktif' }, { value: 'passive', label: 'Pasif' }] },
          { key: 'menu', label: 'Menü', value: menuFilter, onChange: setMenuFilter, options: [{ value: 'visible', label: 'Menüde' }, { value: 'hidden', label: 'Menü dışı' }] },
        ]}
        onResetFilters={() => {
          setSearchQuery('');
          setSelectedCategoryId('');
          setActiveFilter('');
          setMenuFilter('');
        }}
      />

      {/* Veri Tablosu */}
      <DataTable
        data={products}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        error={error}
        onRetry={fetchData}
        serverSide={{
          totalCount,
          currentPage,
          pageSize,
          onPageChange: setCurrentPage,
          onPageSizeChange: (size) => { setPageSize(size); setCurrentPage(1); },
          sortColumn: sorting.split(' ')[0],
          sortDirection: sorting.endsWith('desc') ? 'desc' : 'asc',
          onSortChange: (column, direction) => {
            setSorting(column ? `${column} ${direction}` : 'name asc');
            setCurrentPage(1);
          },
        }}
        emptyText="Henüz Ürün Eklenmedi"
        emptySubtext="Menünüze yeni bir ürün ekleyerek satışa başlayabilirsiniz."
        emptyAction={
          isGranted('Product.Products.Create') && (
            <button
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 text-xs shadow-xs cursor-pointer transition-colors"
              onClick={handleOpenAddModal}
            >
              <Plus className="w-4 h-4" />
              <span>{l('AddFirstProduct', 'İlk Ürünü Ekle')}</span>
            </button>
          )
        }
        actions={(p) => (
          <div className="flex items-center gap-1">
            {isGranted('Product.Products.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setVariantProduct(p)}
                title={l('VariantsBranchesPricesAndCost', 'Varyantlar, şubeler, fiyatlar ve maliyet')}
              >
                <Layers size={16} />
              </button>
            )}
            {isGranted('Product.Products.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleToggleActive(p)}
                title={p.isActive ? 'Pasif yap' : 'Aktif yap'}
                aria-label={p.isActive ? `${p.name} ürününü pasif yap` : `${p.name} ürününü aktif yap`}
              >
                <Power size={16} className={p.isActive ? 'text-amber-600' : 'text-emerald-600'} />
              </button>
            )}
            {isGranted('Product.Products.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(p)}
                title={l('Edit', 'Düzenle')}
              >
                <Edit size={16} />
              </button>
            )}
            {isGranted('Product.Products.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(p)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      />

      {/* Ortak Ürün Form Drawer'ı */}
      <ProductFormDrawer
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        mode={formModalMode}
        product={editingProduct}
        productId={editingProduct?.id}
        onSuccess={handleFormSuccess}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      <ProductVariantManagementDrawer
        isOpen={Boolean(variantProduct)}
        product={variantProduct}
        onClose={() => setVariantProduct(null)}
        onSuccess={fetchData}
        onError={(message) => setToast({ message, type: 'error' })}
      />
    </div>
  );
};

export default ProductManagementView;
