import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierFormDrawer from '../components/SupplierFormDrawer';
import { supplierService } from '../../../api/services';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe('SupplierFormDrawer Error Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays backend localized error message when DuplicateSupplierVknTckn is returned', async () => {
    const onErrorToast = vi.fn();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    const serverError = {
      response: {
        status: 403,
        data: {
          error: {
            code: 'Inventory:DuplicateSupplierVknTckn',
            message: "'11111111111' VKN/TCKN'li tedarikçi zaten mevcut",
            data: {
              IdentityNumber: '11111111111',
            },
          },
        },
      },
    };

    vi.mocked(supplierService.create).mockRejectedValueOnce(serverError);

    render(
      <SupplierFormDrawer
        isOpen={true}
        onClose={onClose}
        mode="create"
        onSuccess={onSuccess}
        onErrorToast={onErrorToast}
      />
    );

    // Fill form fields
    fireEvent.change(screen.getByPlaceholderText('Örn: Özgür Gıda A.Ş.'), {
      target: { value: 'Kraft Heinz' },
    });
    fireEvent.change(screen.getByPlaceholderText('Örn: TDR-001'), {
      target: { value: 'HEINZ' },
    });
    fireEvent.change(screen.getByPlaceholderText('10 haneli VKN veya 11 haneli TCKN'), {
      target: { value: '11111111111' },
    });

    // Submit form
    const submitButton = screen.getByRole('button', { name: /Tedarikçiyi Kaydet/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(supplierService.create).toHaveBeenCalled();
    });

    await waitFor(() => {
      // Must NOT display "Tedarikçi oluşturma yetkiniz yok."
      expect(screen.queryByText('Tedarikçi oluşturma yetkiniz yok.')).not.toBeInTheDocument();
      // Must display the backend message
      expect(screen.getAllByText("'11111111111' VKN/TCKN'li tedarikçi zaten mevcut").length).toBeGreaterThanOrEqual(1);
      expect(onErrorToast).toHaveBeenCalledWith("'11111111111' VKN/TCKN'li tedarikçi zaten mevcut");
    });
  });

  it('displays duplicate code error message when DuplicateSupplierCode is returned', async () => {
    const onErrorToast = vi.fn();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    const serverError = {
      response: {
        status: 400,
        data: {
          error: {
            code: 'Inventory:DuplicateSupplierCode',
            message: 'Bu tedarikçi kodu zaten kullanılıyor.',
          },
        },
      },
    };

    vi.mocked(supplierService.create).mockRejectedValueOnce(serverError);

    render(
      <SupplierFormDrawer
        isOpen={true}
        onClose={onClose}
        mode="create"
        onSuccess={onSuccess}
        onErrorToast={onErrorToast}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Örn: Özgür Gıda A.Ş.'), {
      target: { value: 'Kraft Heinz' },
    });
    fireEvent.change(screen.getByPlaceholderText('Örn: TDR-001'), {
      target: { value: 'HEINZ' },
    });
    fireEvent.change(screen.getByPlaceholderText('10 haneli VKN veya 11 haneli TCKN'), {
      target: { value: '1234567890' },
    });

    const submitButton = screen.getByRole('button', { name: /Tedarikçiyi Kaydet/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(supplierService.create).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getAllByText('Bu tedarikçi kodu zaten kullanılıyor.').length).toBeGreaterThanOrEqual(1);
      expect(onErrorToast).toHaveBeenCalledWith('Bu tedarikçi kodu zaten kullanılıyor.');
    });
  });

  it('sends a VKN through the API required identityNumber field', async () => {
    vi.mocked(supplierService.create).mockResolvedValueOnce({
      id: 'sup-1',
      title: 'Kraft Heinz',
      code: 'HEINZ',
      identityNumber: '1234567890',
      isActive: true,
    });

    render(
      <SupplierFormDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        onSuccess={vi.fn()}
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Örn: Özgür Gıda A.Ş.'), {
      target: { value: 'Kraft Heinz' },
    });
    fireEvent.change(screen.getByPlaceholderText('Örn: TDR-001'), {
      target: { value: 'heinz' },
    });
    fireEvent.change(screen.getByPlaceholderText('10 haneli VKN veya 11 haneli TCKN'), {
      target: { value: '1234567890' },
    });
    fireEvent.change(screen.getByPlaceholderText('Ad Soyad'), {
      target: { value: 'Ayşe Yılmaz' },
    });
    fireEvent.change(screen.getByPlaceholderText('0532 123 45 67'), {
      target: { value: '05321234567' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Tedarikçiyi Kaydet/i }));

    await waitFor(() => {
      expect(supplierService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'HEINZ',
          identityNumber: '1234567890',
          contactPerson: 'Ayşe Yılmaz',
          phoneNumber: '05321234567',
        })
      );
    });
  });
});
