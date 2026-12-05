import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockCountView from '../StockCountView';
import { stockCountService, StockCountStatus, StockCountType } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';
import RestaurantContext from '../../../context/RestaurantContext';
import { fetchApplicationConfiguration } from '../../../api/abpConfigService';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../api/services/inventory/stockCountService', () => ({
  StockCountType: {
    Full: 1,
    Partial: 2,
  },
  StockCountStatus: {
    Draft: 1,
    Counting: 2,
    Approved: 3,
    Cancelled: 4,
  },
  stockCountService: {
    getList: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    start: vi.fn(),
    updateLine: vi.fn(),
    approve: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getLookup: vi.fn().mockResolvedValue([
      { id: 'ing-1', name: 'Un (Tip 1)', code: 'ING-UN', baseUnitCode: 'kg' },
      { id: 'ing-2', name: 'Süt', code: 'ING-SUT', baseUnitCode: 'litre' },
    ]),
  },
}));

describe('StockCountView Component', () => {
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

  const mockCounts = [
    {
      id: 'count-1',
      countNumber: 'CNT-2026-001',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Kadıköy Şube',
      countType: StockCountType.Full,
      status: StockCountStatus.Counting,
      creationTime: '2026-08-14T10:00:00Z',
      lines: [
        {
          id: 'l-1',
          ingredientId: 'ing-1',
          ingredientName: 'Un (Tip 1)',
          ingredientCode: 'ING-UN',
          baseUnitCode: 'kg',
          theoreticalQuantity: 100,
          actualQuantity: 95,
          differenceQuantity: -5,
          differenceAmount: -100,
          unitCostAtSnapshot: 20,
          hasActivitySinceSnapshot: true,
        },
        {
          id: 'l-2',
          ingredientId: 'ing-2',
          ingredientName: 'Süt',
          ingredientCode: 'ING-SUT',
          baseUnitCode: 'litre',
          theoreticalQuantity: 50,
          actualQuantity: 50,
          differenceQuantity: 0,
          differenceAmount: 0,
          unitCostAtSnapshot: 30,
          hasActivitySinceSnapshot: false,
        },
      ],
    },
    {
      id: 'count-2',
      countNumber: 'CNT-2026-002',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Kadıköy Şube',
      countType: StockCountType.Partial,
      status: StockCountStatus.Approved,
      creationTime: '2026-08-10T15:00:00Z',
      completionDate: '2026-08-10T16:30:00Z',
      lines: [
        {
          id: 'l-3',
          ingredientId: 'ing-1',
          ingredientName: 'Un (Tip 1)',
          ingredientCode: 'ING-UN',
          baseUnitCode: 'kg',
          theoreticalQuantity: 80,
          actualQuantity: 80,
          differenceQuantity: 0,
          differenceAmount: 0,
          unitCostAtSnapshot: 20,
        },
      ],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchApplicationConfiguration).mockResolvedValue({
      auth: { grantedPolicies: {
        'Inventory.StockCounts.Create': true,
        'Inventory.StockCounts.Start': true,
        'Inventory.StockCounts.Approve': true,
      } },
    } as any);
  });

  it('renders branch required notice when no branch is selected', () => {
    render(
      <AbpProvider>
        <RestaurantContext.Provider value={{ ...defaultRestaurantContext, isBranchSelected: false, currentOuId: null }}>
          <StockCountView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    expect(screen.getByText('Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir')).toBeInTheDocument();
  });

  it('renders count list with count types, status badges, and active draft alert', async () => {
    vi.mocked(stockCountService.getList).mockResolvedValue({ totalCount: 2, items: mockCounts as any });

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <StockCountView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Fiziki Stok Sayım Yönetimi')).toBeInTheDocument();
      expect(screen.getAllByText('CNT-2026-001').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('CNT-2026-002')).toBeInTheDocument();
      expect(screen.getByText('Tam Sayım')).toBeInTheDocument();
      expect(screen.getByText('Kısmi Sayım')).toBeInTheDocument();
      expect(screen.getByText('Sayımda')).toBeInTheDocument();
      expect(screen.getByText('Onaylandı (Eşitlendi)')).toBeInTheDocument();
      expect(screen.getByText('1 Kalemde Fark Var')).toBeInTheDocument();
      expect(screen.getByText(/Devam Eden Açık Sayım/)).toBeInTheDocument();
    });
  });

  it('opens detail drawer when row is clicked', async () => {
    vi.mocked(stockCountService.getList).mockResolvedValue({ totalCount: 2, items: mockCounts as any });
    vi.mocked(stockCountService.get).mockResolvedValue(mockCounts[0] as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <StockCountView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Sayıma Devam Et')).toBeInTheDocument();
    });

    const resumeBtn = screen.getByText('Sayıma Devam Et');
    fireEvent.click(resumeBtn);

    await waitFor(() => {
      expect(screen.getByText('Stok Sayımı: CNT-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Hareket Gördü')).toBeInTheDocument();
    });
  });

  it('starts a draft only after the explicit confirmation step', async () => {
    const draft = { ...mockCounts[0], status: StockCountStatus.Draft, lines: [] };
    vi.mocked(stockCountService.getList).mockResolvedValue({ totalCount: 1, items: [draft] as any });
    vi.mocked(stockCountService.start).mockResolvedValue({ ...mockCounts[0], inTransitTransferCount: 1 } as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <StockCountView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => expect(screen.getByText('Başlat')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Başlat'));
    fireEvent.click(screen.getByRole('button', { name: 'Sayımı Başlat' }));

    await waitFor(() => expect(stockCountService.start).toHaveBeenCalledWith('count-1'));
  });
});
