import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import CampaignFormDrawer, { DAYS_OF_WEEK } from '../CampaignFormDrawer';
import { campaignService, type CampaignDto } from '../../../../api/services/product/campaignService';
import { productService, categoryService, organizationUnitService } from '../../../../api/services';
import { menuService } from '../../../../api/services/product/menuService';
import { productVariantService } from '../../../../api/services/product/productVariantService';
import { CampaignDiscountType, MenuDaysOfWeek, SalesChannel } from '../../../../api/models/commerce';

const { mockBranches, mockCategories, mockMenus, mockProducts, mockVariants, mockCampaign } = vi.hoisted(() => {
  const branches = [
    { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
    { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
  ];

  const categories = [
    { id: 'cat-1', name: 'Burgerler', displayOrder: 1, isActive: true },
    { id: 'cat-2', name: 'İçecekler', displayOrder: 2, isActive: true },
  ];

  const menus = [
    { id: 'menu-1', name: 'Öğle Menüsü', code: 'LUNCH', isActive: true },
  ];

  const products = [
    {
      id: 'prod-1',
      name: 'Klasik Burger',
      code: 'BURGER-01',
      categoryId: 'cat-1',
      price: 150,
      unit: 'adet',
      stockMode: 0,
      isActive: true,
    },
  ];

  const variants = [
    {
      id: 'var-1',
      productId: 'prod-1',
      name: 'Tek Köfte',
      code: 'BURGER-01-S',
      price: 150,
      unit: 'adet',
      stockMode: 0,
      isActive: true,
      isDefault: true,
      displayOrder: 1,
    },
  ];

  const campaign: CampaignDto = {
    id: 'cmp-1',
    name: 'Hafta Sonu Burger İndirimi',
    code: 'CMP-BURGER15',
    discountType: 1, // Percentage
    discountValue: 15,
    startTime: '12:00:00',
    endTime: '16:00:00',
    applicableDays: 96 as MenuDaysOfWeek, // Saturday | Sunday
    validFrom: '2026-08-01T00:00:00Z',
    validTo: '2026-08-31T23:59:59Z',
    isActive: true,
    displayOrder: 1,
    organizationUnitIds: ['ou-1'],
    salesChannels: [1], // InStore
    categoryIds: ['cat-1'],
    menuIds: ['menu-1'],
    productVariantIds: ['var-1'],
  };

  return {
    mockBranches: branches,
    mockCategories: categories,
    mockMenus: menus,
    mockProducts: products,
    mockVariants: variants,
    mockCampaign: campaign,
  };
});

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../../api/services/product/campaignService', () => ({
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

vi.mock('../../../../api/services', () => ({
  productService: {
    getList: vi.fn().mockImplementation(() => Promise.resolve({ items: mockProducts })),
  },
  categoryService: {
    getList: vi.fn().mockImplementation(() => Promise.resolve(mockCategories)),
  },
  organizationUnitService: {
    getContext: vi.fn().mockImplementation(() => Promise.resolve({
      accessibleOrganizationUnits: mockBranches,
    })),
  },
}));

vi.mock('../../../../api/services/product/menuService', () => ({
  menuService: {
    getList: vi.fn().mockImplementation(() => Promise.resolve(mockMenus)),
  },
}));

vi.mock('../../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn().mockImplementation(() => Promise.resolve(mockVariants)),
  },
}));

describe('CampaignFormDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders create mode with default percentage discount type and empty fields', async () => {
    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    expect(screen.getByText('Yeni Kampanya & İndirim Oluştur')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Örn: Hafta Sonu %15 Burger İndirimi')).toHaveValue('');
    expect(screen.getByPlaceholderText('Örn: CMP-BURGER15')).toHaveValue('');
    expect(screen.getByText('Yüzdelik İndirim (%)')).toBeInTheDocument();
  });

  it('validates discount percentage must be between 0 and 100', async () => {
    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const nameInput = screen.getByPlaceholderText('Örn: Hafta Sonu %15 Burger İndirimi');
    const codeInput = screen.getByPlaceholderText('Örn: CMP-BURGER15');
    const valueInput = screen.getByPlaceholderText('15');

    fireEvent.change(nameInput, { target: { value: 'Test Kampanya' } });
    fireEvent.change(codeInput, { target: { value: 'TEST-01' } });
    fireEvent.change(valueInput, { target: { value: '150' } }); // Invalid percentage > 100

    // Navigate to summary and try submitting
    fireEvent.click(screen.getByRole('button', { name: /5\. Özet & Önizleme/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kampanyayı Oluştur/i }));

    await waitFor(() => {
      expect(screen.getByText(/Yüzdelik indirim 0 ile 100 arasında olmalıdır/i)).toBeInTheDocument();
      expect(campaignService.create).not.toHaveBeenCalled();
    });
  });

  it('switches to FixedAmount discount type and validates positive value', async () => {
    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    // Switch to FixedAmount
    fireEvent.click(screen.getByText('Sabit Tutar İndirimi (₺)'));

    const nameInput = screen.getByPlaceholderText('Örn: Hafta Sonu %15 Burger İndirimi');
    const codeInput = screen.getByPlaceholderText('Örn: CMP-BURGER15');
    const valueInput = screen.getByPlaceholderText('25.00');

    fireEvent.change(nameInput, { target: { value: 'Sabit 20 TL İndirim' } });
    fireEvent.change(codeInput, { target: { value: 'CMP-FIXED20' } });
    fireEvent.change(valueInput, { target: { value: '0' } }); // Invalid fixed amount <= 0

    fireEvent.click(screen.getByRole('button', { name: /5\. Özet & Önizleme/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kampanyayı Oluştur/i }));

    await waitFor(() => {
      expect(screen.getByText(/Sabit indirim tutarı 0'dan büyük olmalıdır/i)).toBeInTheDocument();
      expect(campaignService.create).not.toHaveBeenCalled();
    });
  });

  it('detects and previews overnight time range (e.g. 22:00 - 04:00)', async () => {
    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    // Navigate to Timing tab
    fireEvent.click(screen.getByRole('button', { name: /2\. Zaman & Geçerlilik/i }));

    const inputs = document.querySelectorAll('input[type="time"]');
    expect(inputs.length).toBe(2);

    // Set 22:00 to 04:00
    fireEvent.change(inputs[0], { target: { value: '22:00' } });
    fireEvent.change(inputs[1], { target: { value: '04:00' } });

    await waitFor(() => {
      expect(screen.getByText('Geceye Taşan Saat Aralığı')).toBeInTheDocument();
    });
  });

  it('populates edit mode with campaign details and submits updated payload', async () => {
    vi.mocked(campaignService.update).mockResolvedValue({
      ...mockCampaign,
      name: 'Güncellenmiş Kampanya',
    });

    const onSuccess = vi.fn();

    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={mockCampaign}
        mode="edit"
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    expect(screen.getByDisplayValue('Hafta Sonu Burger İndirimi')).toBeInTheDocument();
    expect(screen.getByDisplayValue('CMP-BURGER15')).toBeInTheDocument();
    expect(screen.getByDisplayValue('15')).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue('Hafta Sonu Burger İndirimi');
    fireEvent.change(nameInput, { target: { value: 'Güncellenmiş Kampanya' } });

    // Navigate to summary and submit
    fireEvent.click(screen.getByRole('button', { name: /5\. Özet & Önizleme/i }));

    const saveBtn = screen.getByRole('button', { name: /Değişiklikleri Kaydet/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(campaignService.update).toHaveBeenCalledWith('cmp-1', expect.objectContaining({
        name: 'Güncellenmiş Kampanya',
        code: 'CMP-BURGER15',
        discountType: CampaignDiscountType.Percentage,
        discountValue: 15,
      }));
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('shows All Products notice when scope (products, categories, menus) is empty', async () => {
    render(
      <CampaignFormDrawer
        isOpen={true}
        campaign={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    // Navigate to Scope tab
    fireEvent.click(screen.getByRole('button', { name: /4\. Ürün Kapsamı/i }));

    expect(screen.getByText('Tüm Ürünler / Menü Geneli Kapsam')).toBeInTheDocument();
  });
});
