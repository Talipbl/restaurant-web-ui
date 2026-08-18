import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import MenuFormDrawer from '../MenuFormDrawer';
import { menuService } from '../../../../api/services/product/menuService';
import {
  productService,
  categoryService,
  organizationUnitService,
} from '../../../../api/services';
import { productVariantService } from '../../../../api/services/product/productVariantService';
import { MenuDaysOfWeek, SalesChannel } from '../../../../api/models/commerce';

const mockBranches = [
  { id: 'ou-1', displayName: 'Merkez Şube', code: 'HQ' },
  { id: 'ou-2', displayName: 'Kadıköy Şube', code: 'KDK' },
];

const mockCategories = [
  { id: 'cat-1', name: 'Burgerler', code: 'CAT-BRG' },
  { id: 'cat-2', name: 'İçecekler', code: 'CAT-DRK' },
];

const mockProducts = {
  items: [
    {
      id: 'prod-1',
      name: 'Klasik Burger',
      code: 'PRD-KB',
      price: 200,
      categoryId: 'cat-1',
      isActive: true,
    },
  ],
};

const mockVariants = [
  {
    id: 'var-1',
    productId: 'prod-1',
    name: 'Tek Köfte',
    code: 'PRD-KB-1',
    price: 200,
    isActive: true,
  },
  {
    id: 'var-2',
    productId: 'prod-1',
    name: 'Duble Köfte',
    code: 'PRD-KB-2',
    price: 280,
    isActive: true,
  },
];

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../../api/services/product/menuService', () => ({
  menuService: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../../../api/services', () => ({
  productService: {
    getList: vi.fn(),
  },
  categoryService: {
    getList: vi.fn(),
  },
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn(),
  },
}));

describe('MenuFormDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(organizationUnitService.getContext).mockResolvedValue({
      accessibleOrganizationUnits: mockBranches,
      currentOrganizationUnitId: 'ou-1',
    } as any);
    vi.mocked(categoryService.getList).mockResolvedValue(mockCategories as any);
    vi.mocked(productService.getList).mockResolvedValue(mockProducts as any);
    vi.mocked(productVariantService.getList).mockResolvedValue(mockVariants as any);
  });

  it('renders create mode with all days active by default', async () => {
    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    expect(screen.getByText('Yeni Menü Tanımla')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Sabah Kahvaltısı/i)).toHaveValue('');
    expect(screen.getByPlaceholderText(/MENU-BRK/i)).toHaveValue('');

    await waitFor(() => {
      expect(screen.getByText('Tüm Gün (24 saat boyunca siparişe açıktır).')).toBeInTheDocument();
    });
  });

  it('detects and previews overnight time range (e.g. 22:00 - 04:00)', async () => {
    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const startEl = document.querySelector('input[type="time"]') as HTMLInputElement;
    const endEl = document.querySelectorAll('input[type="time"]')[1] as HTMLInputElement;

    fireEvent.change(startEl, { target: { value: '22:00' } });
    fireEvent.change(endEl, { target: { value: '04:00' } });

    expect(screen.getByText(/Ertesi Güne Sarkan Gece Menüsü/i)).toBeInTheDocument();
    expect(screen.getByText(/Gece Modu/i)).toBeInTheDocument();
  });

  it('handles day preset buttons and bitmask toggles', async () => {
    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const weekdaysBtn = screen.getByRole('button', { name: 'Hafta İçi' });
    fireEvent.click(weekdaysBtn);

    const clearBtn = screen.getByRole('button', { name: 'Temizle' });
    fireEvent.click(clearBtn);

    // Click on Pzt (Monday = 1)
    const pztBtn = screen.getByRole('button', { name: /Pzt/i });
    fireEvent.click(pztBtn);
  });

  it('validates time pair rule before submission', async () => {
    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Sabah Kahvaltısı/i);
    const codeInput = screen.getByPlaceholderText(/MENU-BRK/i);

    fireEvent.change(nameInput, { target: { value: 'Öğle Menüsü' } });
    fireEvent.change(codeInput, { target: { value: 'MENU-LUNCH' } });

    // Set only start time without end time
    const startEl = document.querySelector('input[type="time"]') as HTMLInputElement;
    fireEvent.change(startEl, { target: { value: '12:00' } });

    const submitBtn = screen.getByRole('button', { name: /Menüyü Oluştur/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/Başlangıç ve bitiş saatleri birlikte girilmelidir/i)
    ).toBeInTheDocument();
    expect(menuService.create).not.toHaveBeenCalled();
  });

  it('submits create menu payload successfully', async () => {
    vi.mocked(menuService.create).mockResolvedValue({
      id: 'menu-created',
      name: 'Öğle Menüsü',
      code: 'MENU-LUNCH',
      startTime: '12:00:00',
      endTime: '15:00:00',
      applicableDays: MenuDaysOfWeek.All,
      displayOrder: 1,
      isActive: true,
      organizationUnitIds: [],
      salesChannels: [],
      items: [],
    } as any);

    const onSuccess = vi.fn();

    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Sabah Kahvaltısı/i);
    const codeInput = screen.getByPlaceholderText(/MENU-BRK/i);

    fireEvent.change(nameInput, { target: { value: 'Öğle Menüsü' } });
    fireEvent.change(codeInput, { target: { value: 'MENU-LUNCH' } });

    const startEl = document.querySelector('input[type="time"]') as HTMLInputElement;
    const endEl = document.querySelectorAll('input[type="time"]')[1] as HTMLInputElement;
    fireEvent.change(startEl, { target: { value: '12:00' } });
    fireEvent.change(endEl, { target: { value: '15:00' } });

    const submitBtn = screen.getByRole('button', { name: /Menüyü Oluştur/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(menuService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Öğle Menüsü',
          code: 'MENU-LUNCH',
          startTime: '12:00:00',
          endTime: '15:00:00',
          applicableDays: MenuDaysOfWeek.All,
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('preserves form values when API throws an error on save', async () => {
    vi.mocked(menuService.create).mockRejectedValue({
      response: {
        data: {
          error: {
            message: 'Bu menü kodu zaten kullanılmaktadır.',
          },
        },
      },
    });

    const onError = vi.fn();

    render(
      <MenuFormDrawer
        isOpen={true}
        menu={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={onError}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Sabah Kahvaltısı/i);
    const codeInput = screen.getByPlaceholderText(/MENU-BRK/i);

    fireEvent.change(nameInput, { target: { value: 'Gece Menüsü' } });
    fireEvent.change(codeInput, { target: { value: 'MENU-DUP' } });

    const submitBtn = screen.getByRole('button', { name: /Menüyü Oluştur/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Bu menü kodu zaten kullanılmaktadır.');
      expect(screen.getByText('Bu menü kodu zaten kullanılmaktadır.')).toBeInTheDocument();
    });

    expect(nameInput).toHaveValue('Gece Menüsü');
    expect(codeInput).toHaveValue('MENU-DUP');
  });
});
