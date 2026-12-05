import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProductBranchAvailabilityDrawer from '../ProductBranchAvailabilityDrawer';
import {
  organizationUnitService,
  productAvailabilityService,
} from '../../../../api/services';
import { AbpProvider } from '../../../../context/AbpContext';

vi.mock('../../../../api/services/product/productService', () => ({
  productService: {
    get: vi.fn().mockResolvedValue(null),
    getList: vi.fn().mockResolvedValue({ items: [], totalCount: 0 }),
  },
}));

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/productAvailabilityService', () => ({
  extractOrganizationUnitIds: (availData: any) => {
    if (!availData) return [];
    const rawList = Array.isArray(availData) ? availData : availData.organizationUnitIds || [];
    return rawList
      .filter((item: any) => (typeof item === 'string' ? true : item.isAvailable !== false))
      .map((item: any) => (typeof item === 'string' ? item : item.organizationUnitId || item.id))
      .filter(Boolean);
  },
  productAvailabilityService: {
    getByProduct: vi.fn(),
    updateOrganizationUnits: vi.fn(),
  },
}));

describe('ProductBranchAvailabilityDrawer Component', () => {
  const handleClose = vi.fn();
  const handleSuccess = vi.fn();
  const handleErrorToast = vi.fn();

  const mockProduct = {
    id: 'prod-123',
    name: 'Gourmet Burger',
    code: 'PRD_BGR',
    price: 150,
    unit: 'adet',
    categoryId: 'cat-1',
    currency: 'TRY',
    isActive: true,
  };

  const mockOrgUnits = [
    { id: 'ou-1', displayName: 'Merkez Şube', code: 'HQ' },
    { id: 'ou-2', displayName: 'Kadıköy Şube', code: 'KDK' },
    { id: 'ou-3', displayName: 'Beşiktaş Şube', code: 'BJK' },
  ];

  const mockAvailabilities = [
    { id: 'av-1', productId: 'prod-123', organizationUnitId: 'ou-1', isAvailable: true },
    { id: 'av-2', productId: 'prod-123', organizationUnitId: 'ou-2', isAvailable: false },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(organizationUnitService.getContext).mockImplementation(async () => ({
      accessibleOrganizationUnits: mockOrgUnits,
      currentOrganizationUnitId: 'ou-1',
    } as any));
    vi.mocked(productAvailabilityService.getByProduct).mockImplementation(async () => mockAvailabilities as any);
    vi.mocked(productAvailabilityService.updateOrganizationUnits).mockImplementation(async () => undefined as any);
  });

  const renderComponent = (props: any) =>
    render(
      <AbpProvider>
        <ProductBranchAvailabilityDrawer {...props} />
      </AbpProvider>
    );

  it('does not render when isOpen is false', () => {
    const { container } = renderComponent({
      isOpen: false,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
    });

    expect(container.firstChild).toBeNull();
  });

  it('renders product information, accessible branches and informational notice', async () => {
    renderComponent({
      isOpen: true,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
    });

    expect(await screen.findByText(/Gourmet Burger — Şube Satışa Açıklık/i)).toBeInTheDocument();
    expect(await screen.findByText('Merkez Şube')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şube')).toBeInTheDocument();
    expect(screen.getByText('Beşiktaş Şube')).toBeInTheDocument();
    expect(screen.getByText('HQ')).toBeInTheDocument();

    // Verify initial badge states: Merkez is available, others are closed
    expect(screen.getByText('1 / 3 Şube Aktif')).toBeInTheDocument();
  });

  it('calculates real-time diff summary when toggling branches', async () => {
    renderComponent({
      isOpen: true,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
    });

    expect(await screen.findByText('Kadıköy Şube')).toBeInTheDocument();

    // Toggle Kadıköy Şube to active (was inactive)
    fireEvent.click(screen.getByText('Kadıköy Şube'));

    expect(screen.getByText('Açılacak: 1')).toBeInTheDocument();
    expect(screen.getByText('2 / 3 Şube Aktif')).toBeInTheDocument();

    // Toggle Merkez Şube to inactive (was active)
    fireEvent.click(screen.getByText('Merkez Şube'));

    expect(screen.getByText('Kapatılacak: 1')).toBeInTheDocument();
    expect(screen.getByText('1 / 3 Şube Aktif')).toBeInTheDocument();
  });

  it('handles "Tümünü Aç" and "Tümünü Kapat" bulk actions', async () => {
    renderComponent({
      isOpen: true,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
    });

    expect(await screen.findByText('Merkez Şube')).toBeInTheDocument();

    const openAllBtn = screen.getByRole('button', { name: 'Tümünü Aç' });
    fireEvent.click(openAllBtn);

    expect(screen.getByText('3 / 3 Şube Aktif')).toBeInTheDocument();
    expect(screen.getByText('Açılacak: 2')).toBeInTheDocument();

    const closeAllBtn = screen.getByRole('button', { name: 'Tümünü Kapat' });
    fireEvent.click(closeAllBtn);

    expect(screen.getByText('0 / 3 Şube Aktif')).toBeInTheDocument();
    expect(screen.getByText('Kapatılacak: 1')).toBeInTheDocument();
  });

  it('filters branches by search query and filter tabs', async () => {
    renderComponent({
      isOpen: true,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
    });

    expect(await screen.findByText('Merkez Şube')).toBeInTheDocument();

    // Search for 'Kadıköy'
    const searchInput = screen.getByPlaceholderText(/Şube adı veya kodu ile ara/i);
    fireEvent.change(searchInput, { target: { value: 'Kadıköy' } });

    expect(screen.getByText('Kadıköy Şube')).toBeInTheDocument();
    expect(screen.queryByText('Merkez Şube')).not.toBeInTheDocument();
    expect(screen.queryByText('Beşiktaş Şube')).not.toBeInTheDocument();

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } });

    // Switch to 'Satışa Açık' tab (only ou-1 should be visible)
    const activeTabBtn = screen.getByRole('button', { name: /Satışa Açık/i });
    fireEvent.click(activeTabBtn);

    expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    expect(screen.queryByText('Kadıköy Şube')).not.toBeInTheDocument();
  });

  it('saves branch changes with updateOrganizationUnits endpoint', async () => {
    renderComponent({
      isOpen: true,
      onClose: handleClose,
      product: mockProduct as any,
      onSuccess: handleSuccess,
      onError: handleErrorToast,
    });

    expect(await screen.findByText('Kadıköy Şube')).toBeInTheDocument();

    // Activate Kadıköy
    fireEvent.click(screen.getByText('Kadıköy Şube'));

    const saveButton = screen.getByRole('button', { name: /Değişiklikleri Kaydet/i });
    expect(saveButton).not.toBeDisabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(productAvailabilityService.updateOrganizationUnits).toHaveBeenCalledWith(
        'prod-123',
        expect.arrayContaining(['ou-1', 'ou-2'])
      );
      expect(handleSuccess).toHaveBeenCalledWith(2);
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
