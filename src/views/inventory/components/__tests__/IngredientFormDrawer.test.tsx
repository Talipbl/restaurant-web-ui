import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientFormDrawer from '../IngredientFormDrawer';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));
import {
  ingredientService,
  supplierService,
  organizationUnitService,
} from '../../../../api/services';

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    get: vi.fn(),
    create: vi.fn(),
    updateIngredient: vi.fn(),
    addUnitConversion: vi.fn(),
  },
}));

vi.mock('../../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
  },
}));

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

describe('IngredientFormDrawer Component', () => {
  const mockSuppliers = [
    { id: 'supp-1', title: 'Metro Toptancı', code: 'SUP01', isActive: true },
  ];

  const mockOrgUnits = [
    { id: 'ou-1', displayName: 'Merkez Şube', code: 'MRK' },
    { id: 'ou-2', displayName: 'Kadıköy Şube', code: 'KDK' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 1,
      items: mockSuppliers as any,
    });
    vi.mocked(organizationUnitService.getContext).mockResolvedValue({
      accessibleOrganizationUnits: mockOrgUnits as any,
      currentOrganizationUnitId: 'ou-1',
    } as any);
  });

  it('renders create mode with tabs and loads initial data', async () => {
    render(
      <IngredientFormDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        onSuccess={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Yeni Malzeme / Hammadde Ekle')).toBeInTheDocument();
      expect(screen.getByText('Genel Bilgiler')).toBeInTheDocument();
      expect(screen.getByText('Stok & Maliyet')).toBeInTheDocument();
      expect(screen.getByText('Sipariş Ayarları')).toBeInTheDocument();
      expect(screen.getByText('Birimler & Dönüşüm')).toBeInTheDocument();
      expect(screen.getByText('Alerjen & Besin')).toBeInTheDocument();
      expect(screen.getByText('Şube Kapsamı')).toBeInTheDocument();
    });
  });

  it('validates required fields and shows field errors', async () => {
    render(
      <IngredientFormDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        onSuccess={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Hammaddeyi Kaydet')).toBeInTheDocument();
    });

    const submitBtn = screen.getByText('Hammaddeyi Kaydet');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText('Hammadde adı en az 2 karakter olmalıdır.')
      ).toBeInTheDocument();
    });
  });

  it('submits successfully with valid data', async () => {
    const mockCreated = {
      id: 'ing-new',
      name: 'Un (Baklavalık)',
      code: 'ING-101',
      baseUnitCode: 'kg',
      unitCost: 25.5,
      currency: 'TRY',
      reorderPoint: 10,
      currentStock: 0,
      isActive: true,
    };
    vi.mocked(ingredientService.create).mockResolvedValue(mockCreated as any);
    const onSuccess = vi.fn();

    render(
      <IngredientFormDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Örn: Un (Baklavalık Tip 1)')).toBeInTheDocument();
    });

    // Fill name
    const nameInput = screen.getByPlaceholderText('Örn: Un (Baklavalık Tip 1)');
    fireEvent.change(nameInput, { target: { value: 'Un (Baklavalık)' } });

    // Fill stock tab
    const stockTabBtn = screen.getByText('Stok & Maliyet');
    fireEvent.click(stockTabBtn);

    const costInput = screen.getByPlaceholderText('0.00');
    fireEvent.change(costInput, { target: { value: '25.5' } });

    // Fill order tab
    const orderTabBtn = screen.getByText('Sipariş Ayarları');
    fireEvent.click(orderTabBtn);

    const reorderInput = screen.getByPlaceholderText('0.00');
    fireEvent.change(reorderInput, { target: { value: '10' } });

    const submitBtn = screen.getByText('Hammaddeyi Kaydet');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(ingredientService.create).toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalledWith(mockCreated, 'create');
    });
  });
});
