import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import DataTable from '../../../components/common/DataTable';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';
import { AbpProvider } from '../../../context/AbpContext';

const renderWithAbp = (ui: React.ReactElement) => {
  return render(<AbpProvider>{ui}</AbpProvider>);
};

describe('Catalog State Management & Error Handling', () => {
  describe('parseApiError HTTP and Business Mapping', () => {
    it('maps network errors correctly', () => {
      const netError = { code: 'ERR_NETWORK', message: 'Network Error' };
      const parsed = parseApiError(netError);
      expect(parsed.title).toBe('Ağ Bağlantı Hatası');
      expect(parsed.message).toContain('internet bağlantınızı');
    });

    it('maps 401 Unauthorized', () => {
      const error401 = { response: { status: 401 } };
      const parsed = parseApiError(error401);
      expect(parsed.title).toBe('Oturum Süresi Doldu');
      expect(parsed.statusCode).toBe(401);
    });

    it('maps 403 Forbidden', () => {
      const error403 = { response: { status: 403 } };
      const parsed = parseApiError(error403);
      expect(parsed.title).toBe('Yetkisiz Erişim');
      expect(parsed.statusCode).toBe(403);
    });

    it('maps 404 Not Found', () => {
      const error404 = { response: { status: 404, data: { error: { message: 'Kayıt bulunamadı' } } } };
      const parsed = parseApiError(error404);
      expect(parsed.title).toBe('Kayıt Bulunamadı');
      expect(parsed.message).toBe('Kayıt bulunamadı');
      expect(parsed.statusCode).toBe(404);
    });

    it('maps 500+ Internal Server Error', () => {
      const error500 = { response: { status: 500 } };
      const parsed = parseApiError(error500);
      expect(parsed.title).toBe('Sunucu Hatası (5xx)');
      expect(parsed.statusCode).toBe(500);
    });

    it('maps DuplicateProductCode business code', () => {
      const errorDup = { response: { data: { error: { code: 'DuplicateProductCode' } } } };
      const parsed = parseApiError(errorDup);
      expect(parsed.title).toBe('Mükerrer Ürün Kodu');
    });

    it('maps DuplicateCategoryCode business code', () => {
      const errorDup = { response: { data: { error: { code: 'DuplicateCategoryCode' } } } };
      const parsed = parseApiError(errorDup);
      expect(parsed.title).toBe('Mükerrer Kategori Kodu');
    });
  });

  describe('DataTable Standardized State Rendering', () => {
    const mockColumns = [{ key: 'name', title: 'Ad' }];

    it('renders skeleton loaders when loading is true', () => {
      renderWithAbp(
        <DataTable
          data={[]}
          columns={mockColumns}
          keyExtractor={(item: any) => item.id}
          loading={true}
        />
      );

      // Skeleton pulse element should exist
      expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
    });

    it('renders ErrorState with retry button when error is present', () => {
      const handleRetry = vi.fn();
      renderWithAbp(
        <DataTable
          data={[]}
          columns={mockColumns}
          keyExtractor={(item: any) => item.id}
          loading={false}
          error={{ title: 'Sunucu Hatası (5xx)', message: 'Katalog yüklenemedi.' }}
          onRetry={handleRetry}
        />
      );

      expect(screen.getByText('Sunucu Hatası (5xx)')).toBeInTheDocument();
      expect(screen.getByText('Katalog yüklenemedi.')).toBeInTheDocument();

      const retryBtn = screen.getByRole('button', { name: /Yeniden Dene/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });

    it('renders empty list state with custom action when data is empty', () => {
      renderWithAbp(
        <DataTable
          data={[]}
          columns={mockColumns}
          keyExtractor={(item: any) => item.id}
          loading={false}
          emptyText="Henüz Ürün Eklenmedi"
          emptySubtext="Menünüze yeni bir ürün ekleyin."
          emptyAction={<button>Yeni Ürün Ekle</button>}
        />
      );

      expect(screen.getByText('Henüz Ürün Eklenmedi')).toBeInTheDocument();
      expect(screen.getByText('Menünüze yeni bir ürün ekleyin.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Yeni Ürün Ekle' })).toBeInTheDocument();
    });

    it('renders filtered empty state with search reset action when search query has no match', () => {
      renderWithAbp(
        <DataTable
          data={[{ id: '1', name: 'Pizza' }]}
          columns={mockColumns}
          keyExtractor={(item: any) => item.id}
          loading={false}
          showSearchHeader={true}
        />
      );

      // Type non-matching search term
      const searchInput = screen.getByPlaceholderText('Ara...');
      fireEvent.change(searchInput, { target: { value: 'Döner' } });

      expect(screen.getByText('Arama Sonucu Bulunamadı')).toBeInTheDocument();
      expect(screen.getByText(/"Döner" aramasıyla eşleşen herhangi bir kayıt bulunamadı\./)).toBeInTheDocument();

      // Click clear search button
      const clearBtn = screen.getByRole('button', { name: 'Aramayı Temizle' });
      fireEvent.click(clearBtn);

      expect(screen.getByText('Pizza')).toBeInTheDocument();
    });
  });

  describe('useUnsavedChangesWarning Hook', () => {
    it('adds beforeunload listener when isDirty is true', () => {
      const addSpy = vi.spyOn(window, 'addEventListener');
      const removeSpy = vi.spyOn(window, 'removeEventListener');

      const { unmount, rerender } = renderHook(({ dirty }) => useUnsavedChangesWarning(dirty), {
        initialProps: { dirty: false },
      });

      expect(addSpy).not.toHaveBeenCalledWith('beforeunload', expect.any(Function));

      rerender({ dirty: true });
      expect(addSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));

      unmount();
      expect(removeSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
    });
  });
});
