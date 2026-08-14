import React, { useState, useEffect, useMemo } from 'react';
import { ChefHat, Plus, Trash2, Power, Layers, PackageCheck, Building2, SquarePen } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { recipeService, type RecipeDto } from '../../api/services/product/recipeService';
import { productService, type ProductDto } from '../../api/services/product/productService';
import {
  organizationUnitService,
  type OrganizationUnitLookupDto,
} from '../../api/services/shared/organizationUnitService';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import FilterBar from '../../components/common/FilterBar';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Toast from '../../components/common/Toast';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export const RecipeManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();

  const [recipes, setRecipes] = useState<RecipeDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [branches, setBranches] = useState<OrganizationUnitLookupDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState('');

  // Toast Notification State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Delete Confirm Dialog State
  const [recipeToDelete, setRecipeToDelete] = useState<RecipeDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, prodRes, ouCtx] = await Promise.all([
        recipeService.getList({ maxResultCount: 500 }),
        productService.getList({ maxResultCount: 500 }),
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
      ]);
      setRecipes(recRes?.items || (Array.isArray(recRes) ? recRes : []));
      setProducts(prodRes?.items || (Array.isArray(prodRes) ? prodRes : []));

      let branchList = ouCtx?.accessibleOrganizationUnits || [];
      if (!branchList.length) {
        branchList = await organizationUnitService.getAll().catch(() => []);
      }
      setBranches(branchList);
    } catch (err: any) {
      setRecipes([]);
      const parsed = parseApiError(err, 'Reçete listesi sunucudan alınamadı.');
      setError(parsed);
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggleStatus = async (recipe: RecipeDto) => {
    try {
      if (recipe.isActive) {
        await recipeService.deactivate(recipe.id);
        setToast({
          message: `"${recipe.outputProductName || recipe.name}" reçetesi pasife alındı.`,
          type: 'success',
        });
      } else {
        await recipeService.activate(recipe.id);
        setToast({
          message: `"${recipe.outputProductName || recipe.name}" reçetesi aktifleştirildi.`,
          type: 'success',
        });
      }
      await fetchData();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Reçete durumu değiştirilemedi.');
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!recipeToDelete) return;
    setIsDeleting(true);
    try {
      await recipeService.delete(recipeToDelete.id);
      setToast({
        message: `"${recipeToDelete.outputProductName || recipeToDelete.name}" reçetesi başarıyla silindi.`,
        type: 'success',
      });
      setRecipeToDelete(null);
      await fetchData();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Reçete silinirken bir hata oluştu.');
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered recipes
  const filteredRecipes = recipes.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.outputProductName && r.outputProductName.toLowerCase().includes(q)) ||
      (r.description && r.description.toLowerCase().includes(q));

    const matchesProduct = !selectedProductId || r.outputProductId === selectedProductId;

    const matchesStatus =
      !selectedStatus ||
      (selectedStatus === 'active' && r.isActive) ||
      (selectedStatus === 'passive' && !r.isActive);

    const ouIds = r.organizationUnitIds || [];
    const matchesBranch =
      !selectedBranchId ||
      (selectedBranchId === 'tenant-wide'
        ? ouIds.length === 0
        : ouIds.includes(selectedBranchId));

    return matchesSearch && matchesProduct && matchesStatus && matchesBranch;
  });

  const totalRecipes = recipes.length;
  const activeRecipes = recipes.filter((r) => r.isActive).length;
  const branchScopedRecipes = recipes.filter((r) => (r.organizationUnitIds || []).length > 0).length;

  const columns: Column<RecipeDto>[] = [
    {
      key: 'name',
      title: l('RecipeOrProduct', 'Reçete / Çıktı Ürün', 'Recipe'),
      sortable: true,
      render: (r) => (
        <div
          className="cursor-pointer group"
          onClick={() => navigate({ to: `/recipes/${r.id}/edit` })}
        >
          <div className="flex items-center gap-2">
            <strong className="text-slate-900 font-semibold group-hover:text-emerald-600 transition-colors">
              {r.outputProductName || r.name}
            </strong>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              v{r.currentVersionNumber || 1}
            </span>
          </div>
          {r.description && (
            <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{r.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'currentVersionNumber',
      title: l('Version', 'Son Sürüm', 'Recipe'),
      sortable: true,
      render: (r) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
          v{r.currentVersionNumber || 1}
        </span>
      ),
    },
    {
      key: 'organizationUnitNames',
      title: l('BranchScope', 'Şube Kapsamı', 'Recipe'),
      render: (r) => {
        if (!r.organizationUnitNames || r.organizationUnitNames.length === 0) {
          return (
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
              Tüm Şubeler
            </span>
          );
        }
        return (
          <div className="flex flex-wrap gap-1">
            {r.organizationUnitNames.map((name, idx) => (
              <span
                key={idx}
                className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
              >
                {name}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'portionSize',
      title: l('Portion', 'Porsiyon', 'Recipe'),
      sortable: true,
      render: (r) => (
        <span className="text-xs font-medium text-slate-700">
          {r.portionSize} {r.portionUnit || 'Porsiyon'}
        </span>
      ),
    },
    {
      key: 'costPerPortion',
      title: l('CostPerPortion', 'Porsiyon Maliyeti', 'Recipe'),
      sortable: true,
      render: (r) => {
        const cost = r.costPerPortion ?? 0;
        return typeof cost === 'number' && cost > 0 ? (
          <strong className="font-bold text-slate-900 font-mono text-sm">
            {cost.toFixed(2)} {r.currency || 'TL'}
          </strong>
        ) : (
          <span className="text-xs text-slate-400 font-medium">Hesaplanmadı</span>
        );
      },
    },
    {
      key: 'isActive',
      title: l('Status', 'Durum', 'Shared'),
      sortable: true,
      render: (r) => (
        <button
          type="button"
          disabled={!isGranted('Recipe.Recipes.Update')}
          onClick={() => handleToggleStatus(r)}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
            r.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 active:bg-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200 active:bg-slate-300'
          }`}
          title={r.isActive ? 'Pasife almak için tıklayın' : 'Aktifleştirmek için tıklayın'}
        >
          <span className={`w-2 h-2 rounded-full ${r.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
          <span>{r.isActive ? 'Aktif' : 'Pasif'}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Bildirimi */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Sayfa Üst Bilgisi - PageHeader */}
      <PageHeader
        title={l('Recipes', 'Reçete Yönetimi', 'Recipe')}
        description="Ürün içerikleri, porsiyonlar, hammadde reçeteleri ve otomatik maliyetlendirme."
        icon={ChefHat}
        actions={
          isGranted('Recipe.Recipes.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={() => navigate({ to: '/recipes/new' })}
            >
              <Plus size={18} />
              <span>{l('AddRecipe', 'Yeni Reçete Ekle', 'Recipe')}</span>
            </button>
          )
        }
      />

      {/* İstatistik Özet Kartları - StatsGrid */}
      <StatsGrid columns={3}>
        <StatCard
          title="Toplam Reçete"
          value={totalRecipes}
          icon={ChefHat}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Aktif Reçeteler"
          value={activeRecipes}
          icon={PackageCheck}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Şubeye Özel Reçete"
          value={branchScopedRecipes}
          icon={Building2}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
      </StatsGrid>

      {/* Standart Filtre Barı - FilterBar */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Ürün veya reçete adı ara..."
        filters={[
          {
            key: 'productId',
            label: 'Tüm Ürünler',
            value: selectedProductId,
            options: products.map((p) => ({ label: p.name, value: p.id })),
            onChange: setSelectedProductId,
          },
          {
            key: 'branchId',
            label: 'Tüm Şubeler',
            value: selectedBranchId,
            options: [
              { label: 'Tüm Şubeler (Genel)', value: 'tenant-wide' },
              ...branches.map((b) => ({ label: b.displayName, value: b.id })),
            ],
            onChange: setSelectedBranchId,
          },
          {
            key: 'status',
            label: 'Tüm Durumlar',
            value: selectedStatus,
            options: [
              { label: 'Aktif / Satışta', value: 'active' },
              { label: 'Pasif', value: 'passive' },
            ],
            onChange: setSelectedStatus,
          },
        ]}
        onResetFilters={() => {
          setSearchQuery('');
          setSelectedProductId('');
          setSelectedBranchId('');
          setSelectedStatus('');
        }}
      />

      {/* Veri Tablosu - DataTable */}
      <DataTable
        data={filteredRecipes}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={fetchData}
        emptyText="Henüz Reçete Eklenmedi"
        emptySubtext="Menünüzdeki ürünler için hammadde reçeteleri tanımlayarak maliyet takibi yapabilirsiniz."
        emptyAction={
          isGranted('Recipe.Recipes.Create') && (
            <button
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 text-xs shadow-xs cursor-pointer transition-colors"
              onClick={() => navigate({ to: '/recipes/new' })}
            >
              <Plus className="w-4 h-4" />
              <span>İlk Reçeteyi Ekle</span>
            </button>
          )
        }
        actions={(r) => (
          <div className="flex items-center gap-1">
            {isGranted('Recipe.Recipes.Update') && (
              <button
                type="button"
                className="btn btn-icon btn-secondary text-blue-600 hover:bg-blue-50"
                onClick={() => navigate({ to: `/recipes/${r.id}/edit` })}
                title="Düzenle"
              >
                <SquarePen size={16} />
              </button>
            )}
            {isGranted('Recipe.Recipes.Update') && (
              <button
                type="button"
                className={`btn btn-icon ${
                  r.isActive
                    ? 'btn-secondary text-amber-600 hover:bg-amber-50'
                    : 'btn-secondary text-emerald-600 hover:bg-emerald-50'
                }`}
                onClick={() => handleToggleStatus(r)}
                title={r.isActive ? 'Pasife Al' : 'Aktifleştir'}
              >
                <Power size={16} />
              </button>
            )}
            {isGranted('Recipe.Recipes.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => setRecipeToDelete(r)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      />

      {/* Silme Onay Modalı - ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(recipeToDelete)}
        onClose={() => setRecipeToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Reçeteyi Sil"
        message={
          recipeToDelete ? (
            <span>
              <strong>"{recipeToDelete.outputProductName || recipeToDelete.name}"</strong> reçetesini
              silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
            </span>
          ) : undefined
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  );
};

export default RecipeManagementView;
