import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import MenuManagementView from '../MenuManagementView';
import { menuService } from '../../../api/services/product/menuService';
import { organizationUnitService } from '../../../api/services';
import { MenuDaysOfWeek, SalesChannel } from '../../../api/models/commerce';

const mockMenus = [
  {
    id: 'menu-1',
    name: 'Sabah Kahvaltısı',
    code: 'MENU-BRK',
    startTime: '08:00:00',
    endTime: '12:00:00',
    applicableDays: MenuDaysOfWeek.All,
    displayOrder: 1,
    isActive: true,
    organizationUnitIds: ['ou-1'],
    salesChannels: [SalesChannel.InStore],
    items: [{ productVariantId: 'var-1', productVariantName: 'Kahvaltı Tabağı', displayOrder: 1 }],
  },
  {
    id: 'menu-2',
    name: 'Gece Burger Menüsü',
    code: 'MENU-NIGHT',
    startTime: '22:00:00',
    endTime: '04:00:00',
    applicableDays: 96, // Weekends
    displayOrder: 2,
    isActive: true,
    organizationUnitIds: [],
    salesChannels: [],
    items: [],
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

vi.mock('../../../api/services/product/menuService', () => ({
  menuService: {
    getList: vi.fn(),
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
      accessibleOrganizationUnits: [{ id: 'ou-1', displayName: 'Merkez Şube' }],
    }),
  },
  productService: {
    getList: vi.fn().mockResolvedValue({ items: [] }),
  },
  categoryService: {
    getList: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn().mockResolvedValue([]),
  },
}));

describe('MenuManagementView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(menuService.getList).mockResolvedValue(mockMenus as any);
  });

  it('renders menu list, stats cards and overnight badge', async () => {
    render(<MenuManagementView />);

    await waitFor(() => {
      expect(menuService.getList).toHaveBeenCalled();
    });

    expect(screen.getByText('Menü Yönetimi')).toBeInTheDocument();
    expect(screen.getByText('Sabah Kahvaltısı')).toBeInTheDocument();
    expect(screen.getByText('MENU-BRK')).toBeInTheDocument();
    expect(screen.getByText('Gece Burger Menüsü')).toBeInTheDocument();
    expect(screen.getByText('MENU-NIGHT')).toBeInTheDocument();

    // Check overnight badge
    expect(screen.getByText(/22:00 - 04:00 \(Gece Menüsü\)/i)).toBeInTheDocument();
    // Check stats
    expect(screen.getByText('Gece Menüleri')).toBeInTheDocument();
  });

  it('filters menus by search input', async () => {
    render(<MenuManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Sabah Kahvaltısı')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Menü adı veya kodu ara.../i);
    fireEvent.change(searchInput, { target: { value: 'MENU-NIGHT' } });

    expect(screen.queryByText('Sabah Kahvaltısı')).not.toBeInTheDocument();
    expect(screen.getByText('Gece Burger Menüsü')).toBeInTheDocument();
  });

  it('toggles active/passive status of a menu', async () => {
    vi.mocked(menuService.deactivate).mockResolvedValue({
      ...mockMenus[0],
      isActive: false,
    } as any);

    render(<MenuManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Sabah Kahvaltısı')).toBeInTheDocument();
    });

    const powerBtns = screen.getAllByTitle(/Pasifleştir|Aktifleştir/i);
    fireEvent.click(powerBtns[0]);

    await waitFor(() => {
      expect(menuService.deactivate).toHaveBeenCalledWith('menu-1');
    });
  });

  it('opens delete confirm dialog and deletes menu on confirm', async () => {
    vi.mocked(menuService.delete).mockResolvedValue(undefined as any);

    render(<MenuManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Sabah Kahvaltısı')).toBeInTheDocument();
    });

    const deleteBtns = screen.getAllByTitle('Sil');
    fireEvent.click(deleteBtns[0]);

    expect(screen.getByText('Menüyü Sil')).toBeInTheDocument();
    expect(screen.getByText(/"Sabah Kahvaltısı" menüsünü silmek istediğinize emin misiniz\?/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'Evet, Sil' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(menuService.delete).toHaveBeenCalledWith('menu-1');
    });
  });
});
