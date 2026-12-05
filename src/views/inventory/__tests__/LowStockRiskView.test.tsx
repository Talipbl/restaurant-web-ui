import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LowStockRiskView from '../LowStockRiskView';
import { ingredientService, supplierService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';
import RestaurantContext from '../../../context/RestaurantContext';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getLowStock: vi.fn(),
    get: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
  },
}));

describe('LowStockRiskView Component', () => {
  const defaultRestaurantContext = {
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şube' },
    accessibleOus: [{ id: 'ou-1', displayName: 'Kadıköy Şube' }],
    loading: false,
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  };

  const mockLowStockItems = [
    {
      id: 'ing-1',
      name: 'Un (Tip 1)',
      code: 'ING-UN',
      baseUnitCode: 'kg',
      currentStock: 0,
      reorderPoint: 20,
      targetStockLevel: 50,
      suggestedOrderQuantity: 45,
      unitCost: 25,
      riskLevel: 'critical',
      leadTimeDays: 2,
    },
    {
      id: 'ing-2',
      name: 'Tam Yağlı Süt',
      code: 'ING-SUT',
      baseUnitCode: 'litre',
      currentStock: 12,
      reorderPoint: 15,
      targetStockLevel: 30,
      suggestedOrderQuantity: 18,
      unitCost: 30,
      riskLevel: 'medium',
      leadTimeDays: 1,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders branch required notice if no active branch is selected', async () => {
    render(
      <AbpProvider>
        <RestaurantContext.Provider value={{ ...defaultRestaurantContext, isBranchSelected: false, currentOuId: null }}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    expect(screen.getByText('Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir')).toBeInTheDocument();
  });

  it('renders summary cards and low stock items table when branch is selected', async () => {
    vi.mocked(ingredientService.getLowStock).mockResolvedValue(mockLowStockItems as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Düşük Stok & Risk Yönetimi')).toBeInTheDocument();
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
      expect(screen.getByText('Tam Yağlı Süt')).toBeInTheDocument();
      expect(screen.getByText('Kritik / Tükenmiş')).toBeInTheDocument();
      expect(screen.getByText('Orta Risk')).toBeInTheDocument();
    });
  });

  it('filters items by search query and risk level filter', async () => {
    vi.mocked(ingredientService.getLowStock).mockResolvedValue(mockLowStockItems as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    });

    // Search filter
    const searchInput = screen.getByPlaceholderText('Malzeme adı veya stok kodu ara...');
    fireEvent.change(searchInput, { target: { value: 'Süt' } });

    await waitFor(() => {
      expect(screen.queryByText('Un (Tip 1)')).not.toBeInTheDocument();
      expect(screen.getByText('Tam Yağlı Süt')).toBeInTheDocument();
    });
  });

  it('loads suppliers only when searching in the supplier filter', async () => {
    vi.mocked(ingredientService.getLowStock).mockResolvedValue(mockLowStockItems as any);
    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{ id: 'supplier-1', title: 'Sütçü Tedarik', isActive: true }],
    } as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    expect(supplierService.getList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tüm Tedarikçiler' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Süt' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Süt',
        isActive: true,
        maxResultCount: 50,
      });
    });

    expect(await screen.findByText('Sütçü Tedarik')).toBeInTheDocument();
  });

  it('renders empty state when there are no low stock items in the branch', async () => {
    vi.mocked(ingredientService.getLowStock).mockResolvedValue({ items: [], totalCount: 0 });

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Bu şubede düşük stok yok.')).toBeInTheDocument();
    });
  });

  it('navigates to purchase suggestions when CTA button is clicked', async () => {
    vi.mocked(ingredientService.getLowStock).mockResolvedValue(mockLowStockItems as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <LowStockRiskView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Satın Alma Önerilerine Geç')).toBeInTheDocument();
    });

    const ctaBtn = screen.getByText('Satın Alma Önerilerine Geç');
    fireEvent.click(ctaBtn);

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/order-suggestions' });
  });
});
