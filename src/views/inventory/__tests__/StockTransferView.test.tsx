import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import StockTransferView from '../StockTransferView';
import {
  stockTransferService,
  ingredientService,
  organizationUnitService,
  STOCK_TRANSFER_STATUS,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => ({}),
  useNavigate: () => vi.fn(),
}));

let mockRestaurantContextValue = {
  currentOuId: 'ou-kadikoy',
  currentOu: { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
  currentBranch: { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi', name: 'Kadıköy Şubesi' },
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockTransfers = [
  {
    id: 'tr-1',
    transferNumber: 'TR-2026-001',
    sourceOrganizationUnitId: 'ou-kadikoy',
    sourceOrganizationUnitName: 'Kadıköy Şubesi',
    destinationOrganizationUnitId: 'ou-besiktas',
    destinationOrganizationUnitName: 'Beşiktaş Şubesi',
    status: STOCK_TRANSFER_STATUS.Draft,
    creationTime: '2026-08-12T10:00:00Z',
    lines: [
      {
        id: 'line-1',
        ingredientId: 'ing-1',
        ingredientName: 'Un (Tip 1)',
        sentQuantity: 20,
        unitCode: 'kg',
      },
    ],
  },
  {
    id: 'tr-2',
    transferNumber: 'TR-2026-002',
    sourceOrganizationUnitId: 'ou-merkez',
    sourceOrganizationUnitName: 'Merkez Depo',
    destinationOrganizationUnitId: 'ou-kadikoy',
    destinationOrganizationUnitName: 'Kadıköy Şubesi',
    status: STOCK_TRANSFER_STATUS.Sent,
    creationTime: '2026-08-13T11:00:00Z',
    sentTime: '2026-08-13T12:00:00Z',
    lines: [
      {
        id: 'line-2',
        ingredientId: 'ing-2',
        ingredientName: 'Zeytinyağı',
        sentQuantity: 10,
        unitCode: 'litre',
      },
    ],
  },
];

const renderView = () => {
  return render(
    <AbpProvider>
      <StockTransferView />
    </AbpProvider>
  );
};

describe('StockTransferView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockRestaurantContextValue = {
      currentOuId: 'ou-kadikoy',
      currentOu: { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
      currentBranch: { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi', name: 'Kadıköy Şubesi' },
      isBranchSelected: true,
      selectBranch: vi.fn(),
      clearBranch: vi.fn(),
      refreshBranchContext: vi.fn(),
    };

    vi.spyOn(stockTransferService, 'getList').mockResolvedValue({
      totalCount: 2,
      items: mockTransfers as any,
    });

    vi.spyOn(ingredientService, 'getList').mockResolvedValue({
      totalCount: 2,
      items: [
        { id: 'ing-1', name: 'Un (Tip 1)', baseUnitCode: 'kg' } as any,
        { id: 'ing-2', name: 'Zeytinyağı', baseUnitCode: 'litre' } as any,
      ],
    });

    vi.spyOn(organizationUnitService, 'getAll').mockResolvedValue([
      { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi', name: 'Kadıköy Şubesi' },
      { id: 'ou-besiktas', displayName: 'Beşiktaş Şubesi', name: 'Beşiktaş Şubesi' },
      { id: 'ou-merkez', displayName: 'Merkez Depo', name: 'Merkez Depo' },
    ] as any);
  });

  it('renders transfer summary cards, table, and direction badges', async () => {
    renderView();

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();
    expect(screen.getByText('TR-2026-002')).toBeInTheDocument();

    // Check direction badges (Giden and Gelen)
    expect(screen.getByText('Giden')).toBeInTheDocument();
    expect(screen.getByText('Gelen')).toBeInTheDocument();

    // Check status badges
    expect(screen.getAllByText('Taslak').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Yolda (Gönderildi)').length).toBeGreaterThanOrEqual(1);
  });

  it('filters transfers by direction tab (Gelen / Giden)', async () => {
    renderView();

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();

    // Switch to Gelen Transferler
    const incomingTab = screen.getByRole('button', { name: /Gelen Transferler/i });
    fireEvent.click(incomingTab);

    expect(screen.getByText('TR-2026-002')).toBeInTheDocument();
    expect(screen.queryByText('TR-2026-001')).not.toBeInTheDocument();
  });

  it('opens Create Transfer Drawer when clicking "Yeni Transfer Oluştur"', async () => {
    renderView();

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();

    const newBtn = screen.getByRole('button', { name: /Yeni Transfer Oluştur/i });
    fireEvent.click(newBtn);

    expect(await screen.findByText('Yeni Stok Transferi')).toBeInTheDocument();
  });
});
