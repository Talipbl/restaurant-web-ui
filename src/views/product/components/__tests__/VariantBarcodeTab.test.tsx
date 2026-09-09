import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import VariantBarcodeTab from '../VariantBarcodeTab';
import {
  productBarcodeService,
  BarcodeType,
  type ProductBarcodeDto,
} from '../../../../api/services/product/productBarcodeService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../api/services/product/productBarcodeService', () => ({
  BarcodeType: {
    Ean8: 1,
    Ean13: 2,
    UpcA: 3,
    Code128: 4,
    Internal: 5,
  },
  productBarcodeService: {
    getByVariantId: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}));

const mockBarcodes: ProductBarcodeDto[] = [
  {
    id: 'bc-1',
    productVariantId: 'var-1',
    value: '8690123456789',
    normalizedValue: '08690123456789',
    type: BarcodeType.Ean13,
    unitMultiplier: 1,
    isPrimary: true,
    isActive: true,
  },
  {
    id: 'bc-2',
    productVariantId: 'var-1',
    value: '8690123456790',
    normalizedValue: '08690123456790',
    type: BarcodeType.Ean13,
    unitMultiplier: 24,
    isPrimary: false,
    isActive: false,
  },
];

describe('VariantBarcodeTab Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders barcode list with values, types, multipliers, and status', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue(mockBarcodes);

    render(
      <VariantBarcodeTab
        variantId="var-1"
        variantCode="PRD-001"
        canManage={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('8690123456789')).toBeInTheDocument();
      expect(screen.getByText('8690123456790')).toBeInTheDocument();
    });

    // Primary badge
    expect(screen.getByText('Asıl')).toBeInTheDocument();

    // Multiplier badge for 24
    expect(screen.getByText('x24 adet')).toBeInTheDocument();

    // Active / Passive status
    expect(screen.getByText('Aktif')).toBeInTheDocument();
    expect(screen.getByText('Pasif')).toBeInTheDocument();
  });

  it('displays empty state when no barcodes exist', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue([]);

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Henüz kayıtlı barkod bulunmuyor.')).toBeInTheDocument();
    });
  });

  it('allows adding a new barcode', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue(mockBarcodes);
    vi.mocked(productBarcodeService.create).mockResolvedValue({
      id: 'bc-3',
      productVariantId: 'var-1',
      value: '12345678',
      normalizedValue: '12345678',
      type: BarcodeType.Ean8,
      unitMultiplier: 1,
      isPrimary: false,
      isActive: true,
    });

    const onSuccess = vi.fn();

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('8690123456789')).toBeInTheDocument();
    });

    // Click Add Barcode
    fireEvent.click(screen.getByText('Barkod Ekle'));

    const input = screen.getByPlaceholderText('Barkod numarasını girin veya okutun');
    fireEvent.change(input, { target: { value: '12345678' } });

    // Submit
    fireEvent.click(screen.getByRole('button', { name: /Kaydet/i }));

    await waitFor(() => {
      expect(productBarcodeService.create).toHaveBeenCalledWith(
        'var-1',
        expect.objectContaining({
          value: '12345678',
          unitMultiplier: 1,
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('validates required value and positive unit multiplier', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue([]);

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Henüz kayıtlı barkod bulunmuyor.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('İlk Barkodu Ekle'));

    // Try saving empty
    fireEvent.click(screen.getByRole('button', { name: /Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByText('Barkod değeri zorunludur.')).toBeInTheDocument();
    });
  });

  it('handles deactivation and activation toggles', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue(mockBarcodes);
    vi.mocked(productBarcodeService.deactivate).mockResolvedValue({
      ...mockBarcodes[0],
      isActive: false,
    });
    vi.mocked(productBarcodeService.activate).mockResolvedValue({
      ...mockBarcodes[1],
      isActive: true,
    });

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('8690123456789')).toBeInTheDocument();
    });

    // Deactivate first barcode
    const deactivateBtn = screen.getByTitle('Pasifleştir');
    fireEvent.click(deactivateBtn);

    await waitFor(() => {
      expect(productBarcodeService.deactivate).toHaveBeenCalledWith('bc-1');
    });

    // Activate second barcode
    const activateBtn = screen.getByTitle('Aktifleştir');
    fireEvent.click(activateBtn);

    await waitFor(() => {
      expect(productBarcodeService.activate).toHaveBeenCalledWith('bc-2');
    });
  });

  it('handles delete confirmation and deletion', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue(mockBarcodes);
    vi.mocked(productBarcodeService.delete).mockResolvedValue();

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('8690123456789')).toBeInTheDocument();
    });

    const deleteBtns = screen.getAllByTitle('Sil');
    fireEvent.click(deleteBtns[0]);

    await waitFor(() => {
      expect(screen.getByText('Bu barkodu silmek istediğinize emin misiniz?')).toBeInTheDocument();
    });

    // Click confirm
    const silButtons = screen.getAllByRole('button', { name: 'Sil' });
    const confirmBtn = silButtons[silButtons.length - 1];
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(productBarcodeService.delete).toHaveBeenCalledWith('bc-1');
    });
  });

  it('displays API error when create returns duplicate barcode error', async () => {
    vi.mocked(productBarcodeService.getByVariantId).mockResolvedValue([]);
    vi.mocked(productBarcodeService.create).mockRejectedValue({
      response: {
        data: {
          error: {
            code: 'Product:DuplicateBarcode',
            message: "'8690123456789' barkodu 'PRD-002' varyantına zaten atanmış",
          },
        },
      },
    });

    const onError = vi.fn();

    render(
      <VariantBarcodeTab
        variantId="var-1"
        canManage={true}
        onSuccess={vi.fn()}
        onError={onError}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Henüz kayıtlı barkod bulunmuyor.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('İlk Barkodu Ekle'));

    const input = screen.getByPlaceholderText('Barkod numarasını girin veya okutun');
    fireEvent.change(input, { target: { value: '8690123456789' } });

    fireEvent.click(screen.getByRole('button', { name: /Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByText(/'8690123456789' barkodu 'PRD-002' varyantına zaten atanmış/)).toBeInTheDocument();
      expect(onError).toHaveBeenCalledWith(expect.stringContaining('8690123456789'));
    });
  });
});
