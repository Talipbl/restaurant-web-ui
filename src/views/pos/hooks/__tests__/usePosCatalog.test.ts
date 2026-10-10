import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePosCatalog } from '../usePosCatalog';
import {
  categoryService,
  productService,
  tableService,
  productBarcodeService,
  modifierGroupService,
  SalesChannel,
  ModifierSelectionType,
} from '../../../../api/services';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    isCatalogStale: false,
    catalogAgeSeconds: 0,
  }),
}));

vi.mock('../../../../hooks/useBarcodeScanner', () => ({
  default: vi.fn(),
}));

vi.mock('../../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    categoryService: {
      getList: vi.fn(),
    },
    productService: {
      getAvailableProducts: vi.fn(),
    },
    tableService: {
      getList: vi.fn(),
    },
    productBarcodeService: {
      lookup: vi.fn(),
    },
    modifierGroupService: {
      getProductGroupsForBranch: vi.fn(),
    },
  };
});

describe('usePosCatalog Hook', () => {
  const mockShowNotification = vi.fn();
  const mockOnAddToCart = vi.fn().mockResolvedValue(true);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryService.getList).mockResolvedValue([
      { id: 'cat-1', name: 'Yemek' },
    ] as any);
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({
      totalCount: 1,
      items: [
        { id: 'var-1', productId: 'p-1', name: 'Burger', price: 100 },
      ],
    } as any);
    vi.mocked(tableService.getList).mockResolvedValue([
      { id: 'tbl-1', number: '1' },
    ] as any);
    vi.mocked(modifierGroupService.getProductGroupsForBranch).mockResolvedValue([]);
  });

  it('loads catalog data on mount when branch is selected', async () => {
    const { result } = renderHook(() =>
      usePosCatalog({
        currentOuId: 'ou-1',
        isBranchSelected: true,
        selectedSalesChannel: SalesChannel.InStore,
        showNotification: mockShowNotification,
        onAddToCart: mockOnAddToCart,
        hasCurrentOrder: true,
      })
    );

    await waitFor(() => {
      expect(result.current.categories).toHaveLength(1);
      expect(result.current.products).toHaveLength(1);
      expect(result.current.tables).toHaveLength(1);
    });
  });

  it('filters products correctly by search term', async () => {
    const { result } = renderHook(() =>
      usePosCatalog({
        currentOuId: 'ou-1',
        isBranchSelected: true,
        selectedSalesChannel: SalesChannel.InStore,
        showNotification: mockShowNotification,
        onAddToCart: mockOnAddToCart,
        hasCurrentOrder: true,
      })
    );

    await waitFor(() => {
      expect(result.current.products).toHaveLength(1);
    });

    act(() => {
      result.current.setSearchTerm('xyz');
    });

    expect(result.current.filteredProducts).toHaveLength(0);

    act(() => {
      result.current.setSearchTerm('burg');
    });

    expect(result.current.filteredProducts).toHaveLength(1);
  });

  it('manages modifier selection state and validates required groups', async () => {
    const { result } = renderHook(() =>
      usePosCatalog({
        currentOuId: 'ou-1',
        isBranchSelected: false,
        selectedSalesChannel: SalesChannel.InStore,
        showNotification: mockShowNotification,
        onAddToCart: mockOnAddToCart,
        hasCurrentOrder: true,
      })
    );

    const mockGroup = {
      id: 'grp-1',
      name: 'Sos',
      isRequired: true,
      selectionType: ModifierSelectionType.Single,
      options: [
        { id: 'opt-1', name: 'Ketçap', extraCharge: 5 },
        { id: 'opt-2', name: 'Mayonez', extraCharge: 5 },
      ],
    };

    act(() => {
      result.current.setModifierModalData({
        product: { id: 'var-1', productId: 'p-1', name: 'Burger', code: 'BGR', price: 100, stockMode: 0 as any },
        groups: [mockGroup as any],
        selectedOptionIds: [],
        quantity: 1,
      });
    });

    expect(result.current.isModifierModalValid).toBe(false);

    act(() => {
      result.current.handleToggleModifierOption(mockGroup as any, mockGroup.options[0] as any);
    });

    expect(result.current.isModifierModalValid).toBe(true);
    expect(result.current.calculatedModifierCharge).toBe(5);

    await act(async () => {
      await result.current.handleConfirmModifierModal();
    });

    expect(mockOnAddToCart).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'var-1' }),
      ['opt-1'],
      expect.arrayContaining([expect.objectContaining({ modifierOptionId: 'opt-1' })]),
      1
    );
  });
});
