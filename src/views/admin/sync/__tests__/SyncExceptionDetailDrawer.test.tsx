import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SyncExceptionDetailDrawer from '../components/SyncExceptionDetailDrawer';
import type { SyncExceptionDto } from '../../../../api/services/sync/syncExceptionService';
import { MOCK_SYNC_EXCEPTIONS } from './mockSyncExceptions';

const mockLocalization = {
  l: (key: string, fallback?: string) => fallback || key,
};

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => mockLocalization,
}));

describe('SyncExceptionDetailDrawer', () => {
  const onResolveMock = vi.fn();
  const onCloseMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Katalog sapması hatasında ilgili aksiyon seçeneklerini göstermelidir', () => {
    const catalogMismatchException = MOCK_SYNC_EXCEPTIONS[0]; // CatalogMismatch

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={catalogMismatchException}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByText('Şube Fiyatını Kabul Et')).toBeInTheDocument();
    expect(screen.getByText('Merkez Fiyatına Düzelt')).toBeInTheDocument();
  });

  it('Ürün silinmiş/pasif hatasında doğru aksiyonları ve manuel eşleme seçeneğini göstermelidir', () => {
    const productDeletedException = MOCK_SYNC_EXCEPTIONS[1]; // ProductDeletedOrInactive

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={productDeletedException}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByText('Satırı Olduğu Gibi Kabul Et')).toBeInTheDocument();
    expect(screen.getByText(/Farklı Bir Ürünle Eşle/i)).toBeInTheDocument();
  });

  it('Sahiplik kirası kaybı hatasında Branch Wins ve Cloud Wins seçeneklerini göstermelidir', () => {
    const leaseLostException = MOCK_SYNC_EXCEPTIONS[2]; // LeaseLost

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={leaseLostException}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByText(/Şube Kazansın \(Branch Wins\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Merkez Kazansın \(Cloud Wins\)/i)).toBeInTheDocument();
  });

  it('Invariant/Doğrulama reddi hatasında Düzeltme Komutu ve İptal seçeneklerini göstermelidir', () => {
    const rejectedException = MOCK_SYNC_EXCEPTIONS[3]; // Rejected

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={rejectedException}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByText('Düzeltme Komutu Üret')).toBeInTheDocument();
    expect(screen.getByText('Komutu İptal Et')).toBeInTheDocument();
  });

  it('Bilinmeyen bir hata kodu geldiğinde ekran çökmemeli ve fallback aksiyon sunmalıdır', () => {
    const unknownException: SyncExceptionDto = {
      ...MOCK_SYNC_EXCEPTIONS[0],
      id: 'exc-unknown',
      errorCode: 'Custom:Unmapped:ErrorCode',
      errorMessage: 'Beklenmeyen özel hata',
    };

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={unknownException}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByText(/Bu hata kodu için önceden tanımlanmış bir aksiyon şablonu bulunmuyor/i)).toBeInTheDocument();
    expect(screen.getByText('Manuel İnceleme ve Kapatma')).toBeInTheDocument();
  });

  it('Gerekçe alanı boş veya 10 karakterden kısa olduğunda onay butonu disabled olmalıdır', () => {
    const exception = MOCK_SYNC_EXCEPTIONS[0];

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={exception}
        onResolve={onResolveMock}
      />
    );

    const submitBtn = screen.getByRole('button', { name: /Çözümle ve Uygula/i });
    expect(submitBtn).toBeDisabled();

    // 5 karakter gerekçe girildiğinde hâlâ disabled kalmalı
    const textarea = screen.getByPlaceholderText(/Bu kararı neden verdiğinizi/i);
    fireEvent.change(textarea, { target: { value: 'Kısa' } });
    expect(submitBtn).toBeDisabled();

    // 10+ karakter gerekçe girildiğinde aktif olmalı
    fireEvent.change(textarea, { target: { value: 'Müşteriye verilen fiyat onaylandı' } });
    expect(submitBtn).not.toBeDisabled();
  });

  it('Gerekçe doldurulup onaylandığında onResolve fonksiyonunu doğru parametrelerle çağırmalıdır', async () => {
    const exception = MOCK_SYNC_EXCEPTIONS[0];

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={exception}
        onResolve={onResolveMock}
      />
    );

    const textarea = screen.getByPlaceholderText(/Bu kararı neden verdiğinizi/i);
    fireEvent.change(textarea, { target: { value: 'Kasiyer ile görüşüldü ve onaylandı.' } });

    const submitBtn = screen.getByRole('button', { name: /Çözümle ve Uygula/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onResolveMock).toHaveBeenCalledWith('exc-101', {
        action: 'AcceptBranchPrice',
        reason: 'Kasiyer ile görüşüldü ve onaylandı.',
        remapProductId: undefined,
      });
      expect(onCloseMock).toHaveBeenCalled();
    });
  });

  it('Ham JSON payload okunabilmeli ve panoya kopyalama butonu çalışmalıdır', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const exception = MOCK_SYNC_EXCEPTIONS[0];

    render(
      <SyncExceptionDetailDrawer
        isOpen={true}
        onClose={onCloseMock}
        exception={exception}
        onResolve={onResolveMock}
      />
    );

    expect(screen.getByTestId('raw-payload-json')).toHaveTextContent('ord-5541');

    const copyBtn = screen.getByRole('button', { name: /JSON Kopyala/i });
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalledWith(exception.payloadJson);
    expect(await screen.findByText('Kopyalandı')).toBeInTheDocument();
  });
});
