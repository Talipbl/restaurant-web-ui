import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import CampaignManagementView from '../CampaignManagementView';
import { campaignService, type CampaignDto } from '../../../api/services/product/campaignService';
import { organizationUnitService } from '../../../api/services';
import { CampaignDiscountType, MenuDaysOfWeek, SalesChannel } from '../../../api/models/commerce';

const mockCampaigns: CampaignDto[] = [
  {
    id: 'cmp-1',
    name: 'Burger Menü %15 İndirim',
    code: 'CMP-BURGER15',
    discountType: CampaignDiscountType.Percentage,
    discountValue: 15,
    startTime: '12:00:00',
    endTime: '16:00:00',
    applicableDays: MenuDaysOfWeek.Saturday | MenuDaysOfWeek.Sunday,
    validFrom: '2026-08-01T00:00:00Z',
    validTo: '2026-08-31T23:59:59Z',
    isActive: true,
    displayOrder: 1,
    organizationUnitIds: ['ou-1'],
    salesChannels: [SalesChannel.InStore],
    categoryIds: ['cat-1'],
    menuIds: [],
    productVariantIds: ['var-1'],
  },
  {
    id: 'cmp-2',
    name: 'Tüm Siparişlerde 25 TL İndirim',
    code: 'CMP-FIXED25',
    discountType: CampaignDiscountType.FixedAmount,
    discountValue: 25,
    startTime: null,
    endTime: null,
    applicableDays: MenuDaysOfWeek.All,
    validFrom: null,
    validTo: null,
    isActive: false,
    displayOrder: 2,
    organizationUnitIds: [],
    salesChannels: [],
    categoryIds: [],
    menuIds: [],
    productVariantIds: [],
  },
];

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../api/services/product/campaignService', () => ({
  campaignService: {
    getList: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}));

vi.mock('../../../api/services', () => ({
  organizationUnitService: {
    getContext: vi.fn().mockResolvedValue({
      accessibleOrganizationUnits: [
        { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
        { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
      ],
    }),
  },
  categoryService: {
    getList: vi.fn().mockResolvedValue([]),
  },
  productService: {
    getList: vi.fn().mockResolvedValue({ items: [] }),
  },
}));

vi.mock('../../../api/services/product/menuService', () => ({
  menuService: {
    getList: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn().mockResolvedValue([]),
  },
}));

describe('CampaignManagementView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(campaignService.getList).mockResolvedValue(mockCampaigns);
  });

  it('renders header, stat cards, and campaign table rows correctly', async () => {
    render(<CampaignManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Kampanya & Otomatik İndirim Yönetimi')).toBeInTheDocument();
    });

    // Check stats cards
    expect(screen.getByText('Toplam Kampanya')).toBeInTheDocument();
    expect(screen.getByText('Aktif Kampanyalar')).toBeInTheDocument();
    expect(screen.getByText('Yüzdelik İndirimler')).toBeInTheDocument();
    expect(screen.getByText('Sabit Tutar İndirimleri')).toBeInTheDocument();

    // Check table rows
    expect(screen.getByText('Burger Menü %15 İndirim')).toBeInTheDocument();
    expect(screen.getByText('CMP-BURGER15')).toBeInTheDocument();
    expect(screen.getByText('%15 İndirim')).toBeInTheDocument();

    expect(screen.getByText('Tüm Siparişlerde 25 TL İndirim')).toBeInTheDocument();
    expect(screen.getByText('CMP-FIXED25')).toBeInTheDocument();
    expect(screen.getByText('₺25.00 İndirim')).toBeInTheDocument();
  });

  it('filters campaigns by search input and status dropdown', async () => {
    render(<CampaignManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü %15 İndirim')).toBeInTheDocument();
    });

    // Search query filter
    const searchInput = screen.getByPlaceholderText('Ad veya kod ile ara...');
    fireEvent.change(searchInput, { target: { value: 'FIXED' } });

    expect(screen.queryByText('Burger Menü %15 İndirim')).not.toBeInTheDocument();
    expect(screen.getByText('Tüm Siparişlerde 25 TL İndirim')).toBeInTheDocument();

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } });

    // Status filter: active only
    const statusSelect = screen.getByDisplayValue('Tüm Durumlar');
    fireEvent.change(statusSelect, { target: { value: 'active' } });

    expect(screen.getByText('Burger Menü %15 İndirim')).toBeInTheDocument();
    expect(screen.queryByText('Tüm Siparişlerde 25 TL İndirim')).not.toBeInTheDocument();
  });

  it('toggles campaign active/passive state via power button', async () => {
    vi.mocked(campaignService.deactivate).mockResolvedValue({
      ...mockCampaigns[0],
      isActive: false,
    });

    render(<CampaignManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü %15 İndirim')).toBeInTheDocument();
    });

    // Click power button for active campaign
    const powerBtns = screen.getAllByTitle('Pasifleştir');
    fireEvent.click(powerBtns[0]);

    await waitFor(() => {
      expect(campaignService.deactivate).toHaveBeenCalledWith('cmp-1');
    });
  });

  it('opens delete confirm dialog and deletes campaign on confirm', async () => {
    vi.mocked(campaignService.delete).mockResolvedValue(undefined as any);

    render(<CampaignManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü %15 İndirim')).toBeInTheDocument();
    });

    const deleteBtns = screen.getAllByTitle('Kampanyayı Sil');
    fireEvent.click(deleteBtns[0]);

    await waitFor(() => {
      expect(screen.getByText(/kampanyasını silmek istediğinizden emin misiniz/i)).toBeInTheDocument();
    });

    const confirmBtn = screen.getByRole('button', { name: /Evet, Sil/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(campaignService.delete).toHaveBeenCalledWith('cmp-1');
    });
  });
});
