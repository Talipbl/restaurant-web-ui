import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import StockTransferView from '../StockTransferView';
import {
  stockTransferService,
  ingredientService,
  organizationUnitService,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

// Mock Query Client
vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

const mockRestaurantContextValue = {
  currentOuId: 'ou-kadikoy',
  currentOu: { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
  accessibleOus: [
    { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
    { id: 'ou-besiktas', displayName: 'Beşiktaş Şubesi' },
  ],
  loading: false,
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const testTransfers = [
  {
    id: 'tr-1',
    transferNumber: 'TR-2026-001',
    sourceOrganizationUnitId: 'ou-kadikoy',
    sourceOrganizationUnitName: 'Kadıköy Şubesi',
    targetOrganizationUnitId: 'ou-besiktas',
    targetOrganizationUnitName: 'Beşiktaş Şubesi',
    status: 1, // Draft
    creationTime: '2026-08-15T00:00:00Z',
    lines: [
      {
        ingredientId: 'ing-1',
        ingredientName: 'Un (Baklavalık)',
        unitCode: 'kg',
        sentQuantity: 100,
      },
    ],
  },
  {
    id: 'tr-2',
    transferNumber: 'TR-2026-002',
    sourceOrganizationUnitId: 'ou-besiktas',
    sourceOrganizationUnitName: 'Beşiktaş Şubesi',
    targetOrganizationUnitId: 'ou-kadikoy',
    targetOrganizationUnitName: 'Kadıköy Şubesi',
    status: 2, // Sent
    creationTime: '2026-08-14T00:00:00Z',
    sentTime: '2026-08-14T10:00:00Z',
    lines: [
      {
        ingredientId: 'ing-2',
        ingredientName: 'Zeytinyağı',
        unitCode: 'lt',
        sentQuantity: 20,
      },
    ],
  },
];

describe('StockTransferView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    stockTransferService.getList = vi.fn().mockImplementation(async () => ({
      totalCount: 2,
      items: JSON.parse(JSON.stringify(testTransfers)),
    }));

    ingredientService.getList = vi.fn().mockImplementation(async () => ({
      totalCount: 0,
      items: [],
    }));

    organizationUnitService.getAll = vi.fn().mockImplementation(async () => [
      { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
      { id: 'ou-besiktas', displayName: 'Beşiktaş Şubesi' },
    ]);
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <StockTransferView />
      </AbpProvider>
    );

  it('renders branch transfers list, stats, and direction badges', async () => {
    renderComponent();

    expect(await screen.findByText('Şubeler Arası Stok Transferi')).toBeInTheDocument();
    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();
    expect(await screen.findByText('TR-2026-002')).toBeInTheDocument();
    expect(screen.getByText('Giden')).toBeInTheDocument();
    expect(screen.getByText('Gelen')).toBeInTheDocument();
    expect(screen.getAllByText('Taslak').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Yolda (Gönderildi)')).toBeInTheDocument();
  });

  it('filters transfers by direction (Gelen / Giden)', async () => {
    renderComponent();

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();
    expect(await screen.findByText('TR-2026-002')).toBeInTheDocument();

    // Click 'Gelen Transferler' tab
    const incomingTab = screen.getByRole('button', { name: /Gelen Transferler/i });
    fireEvent.click(incomingTab);

    // TR-2026-002 is incoming to Kadıköy, TR-2026-001 is outgoing from Kadıköy
    expect(await screen.findByText('TR-2026-002')).toBeInTheDocument();
    expect(screen.queryByText('TR-2026-001')).not.toBeInTheDocument();
  });

  it('opens CreateStockTransferDrawer when clicking Yeni Transfer Oluştur', async () => {
    renderComponent();

    const createBtn = await screen.findByRole('button', { name: /Yeni Transfer Oluştur/i });
    fireEvent.click(createBtn);

    expect(await screen.findByRole('heading', { name: /Yeni Stok Transferi/i })).toBeInTheDocument();
  });
});
