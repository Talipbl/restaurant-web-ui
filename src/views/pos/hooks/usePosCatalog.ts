import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocalization } from '../../../context/AbpContext';
import { useBranchConnection } from '../../../context/BranchConnectionContext';
import useBarcodeScanner from '../../../hooks/useBarcodeScanner';
import {
  categoryService,
  productService,
  productBarcodeService,
  tableService,
  modifierGroupService,
  ModifierSelectionType,
  SalesChannel,
  type CategoryDto,
  type ProductLookupDto,
  type TableDto,
  type ModifierGroupDto,
  type ModifierOptionDto,
  type OrderLineModifierSelectionDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface UsePosCatalogProps {
  currentOuId?: string;
  isBranchSelected: boolean;
  selectedSalesChannel: SalesChannel;
  showNotification: (message: string, type?: 'success' | 'error' | 'info') => void;
  onAddToCart: (
    product: ProductLookupDto,
    selectedOptionIds?: string[],
    selectedModifiers?: OrderLineModifierSelectionDto[],
    quantity?: number
  ) => Promise<boolean>;
  hasCurrentOrder: boolean;
  onCatalogLoaded?: (products: ProductLookupDto[], tables: TableDto[]) => void;
}

export function usePosCatalog({
  currentOuId,
  isBranchSelected,
  selectedSalesChannel,
  showNotification,
  onAddToCart,
  hasCurrentOrder,
  onCatalogLoaded,
}: UsePosCatalogProps) {
  const { l } = useLocalization();
  const { isCatalogStale, catalogAgeSeconds } = useBranchConnection();

  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1280;
    }
    return true;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1280);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductLookupDto[]>([]);
  const [tables, setTables] = useState<TableDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1280;
    }
    return true;
  });

  // Barkod okuyucu telemetri ve kilit durumu
  const [scannerStats, setScannerStats] = useState({ success: 0, notFound: 0 });
  const isBarcodeScanningRef = useRef(false);

  // Modal State'leri
  const [variantModalData, setVariantModalData] = useState<{
    productName: string;
    variants: ProductLookupDto[];
  } | null>(null);

  const [modifierModalData, setModifierModalData] = useState<{
    product: ProductLookupDto;
    groups: ModifierGroupDto[];
    selectedOptionIds: string[];
    quantity: number;
  } | null>(null);
  const [modifierValidationError, setModifierValidationError] = useState<string | null>(null);

  const showNotificationRef = useRef(showNotification);
  showNotificationRef.current = showNotification;

  const onCatalogLoadedRef = useRef(onCatalogLoaded);
  onCatalogLoadedRef.current = onCatalogLoaded;

  // Veri yükleme
  const fetchCatalogData = useCallback(async () => {
    if (!currentOuId) return { categories: [] as CategoryDto[], products: [] as ProductLookupDto[], tables: [] as TableDto[] };
    setIsLoading(true);
    try {
      const [catsRes, prodsRes, tblsRes] = await Promise.all([
        categoryService.getList(),
        productService.getAvailableProducts(currentOuId, {
          maxResultCount: 500,
          isActive: true,
          categoryId: selectedCategoryId || undefined,
          salesChannel: selectedSalesChannel,
        }),
        tableService.getList(),
      ]);

      const loadedCats = Array.isArray(catsRes) ? catsRes : [];
      const loadedProds = prodsRes && Array.isArray(prodsRes.items) ? prodsRes.items : [];
      const loadedTbls = Array.isArray(tblsRes) ? tblsRes : [];

      setCategories(loadedCats);
      setProducts(loadedProds);
      setTables(loadedTbls);

      onCatalogLoadedRef.current?.(loadedProds, loadedTbls);

      return { categories: loadedCats, products: loadedProds, tables: loadedTbls };
    } catch (err) {
      const apiError = parseApiError(err);
      showNotificationRef.current(apiError.message || l('DataLoadFailed', 'POS verileri yüklenemedi.'), 'error');
      return { categories: [] as CategoryDto[], products: [] as ProductLookupDto[], tables: [] as TableDto[] };
    } finally {
      setIsLoading(false);
    }
  }, [currentOuId, selectedCategoryId, selectedSalesChannel, l]);

  useEffect(() => {
    if (isBranchSelected) {
      void fetchCatalogData();
    }
  }, [isBranchSelected, fetchCatalogData]);

  // Filtrelenmiş ürün listesi
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        !searchTerm.trim() ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.code && p.code.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesSearch;
    });
  }, [products, searchTerm]);

  // Modifier modal doğrulama & hesaplama
  const isModifierModalValid = useMemo(() => {
    if (!modifierModalData) return true;
    for (const group of modifierModalData.groups) {
      if (group.isRequired) {
        const groupOptionIds = group.options.map((o) => o.id);
        const hasSelection = modifierModalData.selectedOptionIds.some((id) => groupOptionIds.includes(id));
        if (!hasSelection) return false;
      }
    }
    return true;
  }, [modifierModalData]);

  const calculatedModifierCharge = useMemo(() => {
    if (!modifierModalData) return 0;
    let charge = 0;
    for (const group of modifierModalData.groups) {
      for (const opt of group.options) {
        if (modifierModalData.selectedOptionIds.includes(opt.id)) {
          charge += opt.extraCharge || 0;
        }
      }
    }
    return charge;
  }, [modifierModalData]);

  // Ürün ve Varyant Tıklama
  const handleProductVariantClick = async (product: ProductLookupDto) => {
    if (!hasCurrentOrder) return;
    if (currentOuId) {
      try {
        const groups = await modifierGroupService.getProductGroupsForBranch(product.productId, currentOuId);
        if (groups && groups.length > 0) {
          setModifierValidationError(null);
          setModifierModalData({
            product,
            groups,
            selectedOptionIds: [],
            quantity: 1,
          });
          return;
        }
      } catch {
        // Direct addition fallback
      }
    }
    await onAddToCart(product, [], []);
  };

  const handleProductCardClick = (productName: string, variants: ProductLookupDto[]) => {
    if (variants.length === 1) {
      void handleProductVariantClick(variants[0]);
      return;
    }
    setVariantModalData({ productName, variants });
  };

  const handleToggleModifierOption = (group: ModifierGroupDto, option: ModifierOptionDto) => {
    setModifierModalData((prev) => {
      if (!prev) return prev;

      const groupOptionIds = new Set(group.options.map((item) => item.id));
      const isSelected = prev.selectedOptionIds.includes(option.id);
      let selectedOptionIds: string[];

      if (group.selectionType === ModifierSelectionType.Single) {
        selectedOptionIds = isSelected
          ? prev.selectedOptionIds.filter((id) => id !== option.id)
          : [...prev.selectedOptionIds.filter((id) => !groupOptionIds.has(id)), option.id];
      } else {
        selectedOptionIds = isSelected
          ? prev.selectedOptionIds.filter((id) => id !== option.id)
          : [...prev.selectedOptionIds, option.id];
      }

      return { ...prev, selectedOptionIds };
    });
  };

  const handleConfirmModifierModal = async () => {
    if (!modifierModalData || !isModifierModalValid) return;
    const { product, selectedOptionIds, groups, quantity } = modifierModalData;
    const selectedModifiers: OrderLineModifierSelectionDto[] = [];
    for (const g of groups) {
      for (const opt of g.options) {
        if (selectedOptionIds.includes(opt.id)) {
          selectedModifiers.push({
            modifierGroupId: g.id,
            modifierOptionId: opt.id,
            name: opt.name,
            extraCharge: opt.extraCharge || 0,
          });
        }
      }
    }
    const didAdd = await onAddToCart(product, selectedOptionIds, selectedModifiers, quantity);
    if (didAdd) {
      setModifierModalData(null);
      setModifierValidationError(null);
    }
  };

  // Barkod Okuyucu Olayı (FED-178)
  const handleBarcodeScan = useCallback(
    async (scannedCode: string) => {
      if (isBarcodeScanningRef.current) return;
      isBarcodeScanningRef.current = true;

      try {
        if (!hasCurrentOrder) {
          showNotification(l('CartIsEmpty', 'Lütfen önce bir sipariş seçiniz veya açınız.'), 'info');
          return;
        }

        const result = await productBarcodeService.lookup(scannedCode);

        if (!result) {
          setScannerStats((prev) => ({ ...prev, notFound: prev.notFound + 1 }));
          showNotification(
            l('BarcodeNotFound', 'Barkod bulunamadı: {0}').replace('{0}', scannedCode),
            'info'
          );
          return;
        }

        setScannerStats((prev) => ({ ...prev, success: prev.success + 1 }));

        const productLookup: ProductLookupDto = {
          id: result.productVariantId,
          productId: result.productId,
          name: result.name,
          code: result.code,
          price: result.price,
          stockMode: result.stockMode,
        };

        let groups: ModifierGroupDto[] = [];
        if (currentOuId) {
          try {
            groups = await modifierGroupService.getProductGroupsForBranch(result.productId, currentOuId);
          } catch {
            // Fallback
          }
        }

        const hasRequiredModifiers = groups.some((g) => g.isRequired && g.isActive);

        if (hasRequiredModifiers) {
          setModifierValidationError(null);
          setModifierModalData({
            product: productLookup,
            groups,
            selectedOptionIds: [],
            quantity: result.quantity || 1,
          });
        } else {
          const qty = result.quantity || 1;
          const didAdd = await onAddToCart(productLookup, [], [], qty);
          if (didAdd) {
            showNotification(
              l('BarcodeAddedToCart', '{0} sepete eklendi (x{1}).')
                .replace('{0}', result.name)
                .replace('{1}', String(qty)),
              'success'
            );
          }
        }
      } catch (err: any) {
        const apiError = parseApiError(err);
        showNotification(apiError.message || l('OperationFailed', 'Barkod okuma işlemi başarısız.'), 'error');
      } finally {
        isBarcodeScanningRef.current = false;
      }
    },
    [hasCurrentOrder, currentOuId, onAddToCart, l, showNotification]
  );

  useBarcodeScanner({
    onScan: handleBarcodeScan,
    enabled: hasCurrentOrder,
  });

  return {
    categories,
    products,
    tables,
    isLoading,
    setIsLoading,
    fetchCatalogData,
    selectedCategoryId,
    setSelectedCategoryId,
    searchTerm,
    setSearchTerm,
    filteredProducts,
    isCategoryDrawerOpen,
    setIsCategoryDrawerOpen,
    isDesktop,
    scannerStats,
    isCatalogStale,
    catalogAgeSeconds,
    variantModalData,
    setVariantModalData,
    modifierModalData,
    setModifierModalData,
    modifierValidationError,
    setModifierValidationError,
    isModifierModalValid,
    calculatedModifierCharge,
    handleProductVariantClick,
    handleProductCardClick,
    handleToggleModifierOption,
    handleConfirmModifierModal,
  };
}

export default usePosCatalog;
