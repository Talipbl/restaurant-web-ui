import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProductBranchAvailabilityDrawer from '../ProductBranchAvailabilityDrawer';
import {
  organizationUnitService,
  productAvailabilityService,
} from '../../../../api/services';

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
    (organizationUnitService.getContext as any).mockResolvedValue({
      accessibleOrganizationUnits: mockOrgUnits,
      currentOrganizationUnitId: 'ou-1',
    });
    (productAvailabilityService.getByProduct as any).mockResolvedValue(mockAvailabilities);
    (productAvailabilityService.updateOrganizationUnits as any).mockResolvedValue(undefined);
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <ProductBranchAvailabilityDrawer
        isOpen={false}
        onClose={handleClose}
        product={mockProduct as any}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders product information, accessible branches and informational notice', async () => {
    render(
      <ProductBranchAvailabilityDrawer
        isOpen={true}
        onClose={handleClose}
        product={mockProduct as any}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Gourmet Burger — Şube Satışa Açıklık/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
      expect(screen.getByText('Kadıköy Şube')).toBeInTheDocument();
      expect(screen.getByText('Beşiktaş Şube')).toBeInTheDocument();
    });

    // Verify information banner
    expect(
      screen.getByText(/Seçili olmayan şubelerde bu ürün satışa kapatılacaktır/i)
    ).toBeInTheDocument();

    // Verify initial active count (1 active out of 3 accessible)
    expect(screen.getByText('1 / 3 Şube Aktif')).toBeInTheDocument();
  });

  it('calculates real-time diff summary when toggling branches', async () => {
    render(
      <ProductBranchAvailabilityDrawer
        isOpen={true}
        onClose={handleClose}
        product={mockProduct as any}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

    // Initial state: ou-1 is active
    expect(screen.getByText('Açılacak: 0')).toBeInTheDocument();
    expect(screen.getByText('Kapatılacak: 0')).toBeInTheDocument();
    expect(screen.getByText('Değişmeyen: 3')).toBeInTheDocument();

    // Toggle Kadıköy Şube (ou-2) ON -> Açılacak: 1
    const kadikoyCard = screen.getByText('Kadıköy Şube').closest('div[class*="rounded-xl"]')!;
    fireEvent.click(kadikoyCard);

    expect(screen.getByText('Açılacak: 1')).toBeInTheDocument();
    expect(screen.getByText('Kapatılacak: 0')).toBeInTheDocument();
    expect(screen.getByText('Değişmeyen: 2')).toBeInTheDocument();

    // Toggle Merkez Şube (ou-1) OFF -> Kapatılacak: 1
    const merkezCard = screen.getByText('Merkez Şube').closest('div[class*="rounded-xl"]')!;
    fireEvent.click(merkezCard);

    expect(screen.getByText('Açılacak: 1')).toBeInTheDocument();
    expect(screen.getByText('Kapatılacak: 1')).toBeInTheDocument();
    expect(screen.getByText('Değişmeyen: 1')).toBeInTheDocument();
  });

  it('handles "Tümünü Aç" and "Tümünü Kapat" bulk actions', async () => {
    render(
      <ProductBranchAvailabilityDrawer
        isOpen={true}
        onClose={handleClose}
        product={mockProduct as any}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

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
    render(
      <ProductBranchAvailabilityDrawer
        isOpen={true}
        onClose={handleClose}
        product={mockProduct as any}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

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
    expect(screen.queryByText('Beşiktaş Şube')).not.toBeInTheDocument();
  });

  it('saves branch changes with updateOrganizationUnits endpoint', async () => {
    render(
      <ProductBranchAvailabilityDrawer
        isOpen={true}
        onClose={handleClose}
        product={mockProduct as any}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

    // Toggle Beşiktaş Şube ON
    const besiktasCard = screen.getByText('Beşiktaş Şube').closest('div[class*="rounded-xl"]')!;
    fireEvent.click(besiktasCard);

    const saveBtn = screen.getByRole('button', { name: 'Değişiklikleri Kaydet' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(productAvailabilityService.updateOrganizationUnits).toHaveBeenCalledWith(
        'prod-123',
        ['ou-1', 'ou-3']
      );
      expect(handleSuccess).toHaveBeenCalledWith(2);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });
});
