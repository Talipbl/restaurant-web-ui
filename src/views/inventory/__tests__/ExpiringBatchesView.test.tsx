import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ExpiringBatchesView from '../ExpiringBatchesView';
import { ingredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';
import RestaurantContext from '../../../context/RestaurantContext';

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getExpiringBatches: vi.fn(),
    get: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

describe('ExpiringBatchesView Component', () => {
  const mockBatches = [
    {
      id: 'batch-1',
      batchNumber: 'LOT-2026-001',
      ingredientId: 'ing-1',
      ingredientName: 'Taze Krema',
      ingredientCode: 'ING-KREMA',
      baseUnitCode: 'litre',
      expirationDate: '2026-08-10T00:00:00Z',
      daysRemaining: -4,
      quantity: 12,
      unitCost: 45,
      totalCost: 540,
      status: 'expired',
      suggestedAction: 'İmha / Zayi Kaydı Oluştur',
      supplierName: 'Sütaş A.Ş.',
    },
    {
      id: 'batch-2',
      batchNumber: 'LOT-2026-002',
      ingredientId: 'ing-2',
      ingredientName: 'Mozzarella Peyniri',
      ingredientCode: 'ING-MOZ',
      baseUnitCode: 'kg',
      expirationDate: '2026-08-16T00:00:00Z',
      daysRemaining: 2,
      quantity: 8,
      unitCost: 180,
      totalCost: 1440,
      status: 'critical',
      suggestedAction: 'Acil Tüketim / Menü Promosyonu',
    },
    {
      id: 'batch-3',
      batchNumber: 'LOT-2026-003',
      ingredientId: 'ing-3',
      ingredientName: 'Dana Kıyma',
      ingredientCode: 'ING-ET',
      baseUnitCode: 'kg',
      expirationDate: '2026-08-28T00:00:00Z',
      daysRemaining: 14,
      quantity: 25,
      unitCost: 320,
      totalCost: 8000,
      status: 'warning',
      suggestedAction: 'Öncelikli Kullanım',
    },
  ];

  const defaultRestaurantContext = {
    currentOuId: 'branch-1',
    currentOu: { id: 'branch-1', displayName: 'Beşiktaş Şube' },
    accessibleOus: [{ id: 'branch-1', displayName: 'Beşiktaş Şube' }],
    loading: false,
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.getExpiringBatches).mockResolvedValue({
      totalCount: 3,
      items: mockBatches as any,
    });
  });

  it('renders branch required notice when no branch is selected', () => {
    render(
      <AbpProvider>
        <RestaurantContext.Provider value={{ ...defaultRestaurantContext, isBranchSelected: false, currentOuId: null }}>
          <ExpiringBatchesView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    expect(screen.getByText('Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir')).toBeInTheDocument();
    expect(screen.getByText('SKT & Parti Takibi')).toBeInTheDocument();
  });

  it('renders expiring batches with batch number, SKT, days remaining, quantity, status badge and action suggestion', async () => {
    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <ExpiringBatchesView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Parti & SKT Takip Ekranı')).toBeInTheDocument();
      expect(screen.getByText('Taze Krema')).toBeInTheDocument();
      expect(screen.getByText('LOT-2026-001')).toBeInTheDocument();
      expect(screen.getByText('4 gün önce doldu')).toBeInTheDocument();
      expect(screen.getByText('12 litre')).toBeInTheDocument();
      expect(screen.getByText('Süresi Geçmiş')).toBeInTheDocument();
      expect(screen.getByText('İmha / Zayi Kaydı Oluştur')).toBeInTheDocument();

      expect(screen.getByText('Mozzarella Peyniri')).toBeInTheDocument();
      expect(screen.getByText('LOT-2026-002')).toBeInTheDocument();
      expect(screen.getByText('2 gün kaldı')).toBeInTheDocument();
      expect(screen.getByText('Acil Tüketim (≤3 Gün)')).toBeInTheDocument();
    });
  });

  it('refetches data with new withinDays parameter when day threshold is changed', async () => {
    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <ExpiringBatchesView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(ingredientService.getExpiringBatches).toHaveBeenCalledWith(
        expect.objectContaining({ withinDays: 30 })
      );
    });

    const day7Btn = screen.getByText('7 Gün');
    fireEvent.click(day7Btn);

    await waitFor(() => {
      expect(ingredientService.getExpiringBatches).toHaveBeenCalledWith(
        expect.objectContaining({ withinDays: 7 })
      );
    });
  });

  it('renders empty state when there are no expiring batches in threshold', async () => {
    vi.mocked(ingredientService.getExpiringBatches).mockResolvedValue({
      totalCount: 0,
      items: [],
    });

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <ExpiringBatchesView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('SKT uyarısı bulunmuyor.')).toBeInTheDocument();
    });
  });
});
