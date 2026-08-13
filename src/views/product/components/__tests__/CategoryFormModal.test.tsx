import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CategoryFormModal from '../CategoryFormModal';
import { categoryService } from '../../../../api/services/product/categoryService';

vi.mock('../../../../api/services/product/categoryService', () => ({
  categoryService: {
    getLookup: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
  },
}));

describe('CategoryFormModal Component', () => {
  const handleClose = vi.fn();
  const handleSuccess = vi.fn();
  const handleErrorToast = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (categoryService.getLookup as any).mockResolvedValue([
      { id: 'parent-1', name: 'İçecekler', code: 'DRINKS' },
    ]);
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <CategoryFormModal
        isOpen={false}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders create mode title and options correctly', async () => {
    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Yeni Kategori Ekle')).toBeInTheDocument();

    await waitFor(() => {
      expect(categoryService.getLookup).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('İçecekler (DRINKS)')).toBeInTheDocument();
  });

  it('renders edit mode title and pre-populates category values', async () => {
    const mockCat = {
      id: 'cat-1',
      name: 'Soğuk İçecekler',
      code: 'COLD_DRINKS',
      description: 'Serinletici içecekler',
      parentCategoryId: 'parent-1',
      parentCategoryName: 'İçecekler',
      iconUrl: 'https://example.com/icon.png',
      colorCode: '#0EA5E9',
      isActive: true,
      displayOrder: 5,
      creationTime: '2026-08-13T10:00:00Z',
    };

    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="edit"
        category={mockCat}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText('Kategori Düzenle')).toBeInTheDocument();
    expect(screen.getByLabelText(/Kategori Adı/i)).toHaveValue('Soğuk İçecekler');
    
    // Code input should be disabled in edit mode
    const codeInput = screen.getByLabelText(/Kategori Kodu/i);
    expect(codeInput).toHaveValue('COLD_DRINKS');
    expect(codeInput).toBeDisabled();
  });

  it('displays client-side validation errors when required fields are empty on create', async () => {
    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    const submitBtn = screen.getByRole('button', { name: 'Kategoriyi Kaydet' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Kategori adı zorunludur.')).toBeInTheDocument();
      expect(screen.getByText('Kategori kodu zorunludur.')).toBeInTheDocument();
    });

    expect(categoryService.createCategory).not.toHaveBeenCalled();
  });

  it('handles duplicate code error response from server', async () => {
    const duplicateErr = new Error('Duplicate code') as any;
    duplicateErr.code = 'Product:DuplicateCategoryCode';
    (categoryService.createCategory as any).mockRejectedValueOnce(duplicateErr);

    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    const nameInput = screen.getByLabelText(/Kategori Adı/i);
    const codeInput = screen.getByLabelText(/Kategori Kodu/i);
    const submitBtn = screen.getByRole('button', { name: 'Kategoriyi Kaydet' });

    fireEvent.change(nameInput, { target: { value: 'Soğuk İçecekler' } });
    fireEvent.change(codeInput, { target: { value: 'DRINKS' } });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Bu kategori kodu zaten kullanılıyor.')).toBeInTheDocument();
    });
  });

  it('submits create form successfully and triggers onSuccess callback', async () => {
    const mockCreated = {
      id: 'cat-100',
      name: 'Soğuk İçecekler',
      code: 'COLD_DRINKS',
      isActive: true,
      displayOrder: 0,
      creationTime: '2026-08-13T10:00:00Z',
    };
    (categoryService.createCategory as any).mockResolvedValueOnce(mockCreated);

    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    const nameInput = screen.getByLabelText(/Kategori Adı/i);
    const codeInput = screen.getByLabelText(/Kategori Kodu/i);
    const submitBtn = screen.getByRole('button', { name: 'Kategoriyi Kaydet' });

    fireEvent.change(nameInput, { target: { value: 'Soğuk İçecekler' } });
    fireEvent.change(codeInput, { target: { value: 'COLD_DRINKS' } });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(categoryService.createCategory).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Soğuk İçecekler',
          code: 'COLD_DRINKS',
        })
      );
      expect(handleSuccess).toHaveBeenCalledWith(mockCreated, 'create');
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it('submits edit form successfully and triggers updateCategory API', async () => {
    const mockCat = {
      id: 'cat-1',
      name: 'Soğuk İçecekler',
      code: 'COLD_DRINKS',
      isActive: true,
      displayOrder: 0,
      creationTime: '2026-08-13T10:00:00Z',
    };
    const mockUpdated = { ...mockCat, name: 'Sıcak ve Soğuk İçecekler' };
    (categoryService.updateCategory as any).mockResolvedValueOnce(mockUpdated);

    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="edit"
        category={mockCat}
        onSuccess={handleSuccess}
      />
    );

    const nameInput = screen.getByLabelText(/Kategori Adı/i);
    const submitBtn = screen.getByRole('button', { name: 'Değişiklikleri Kaydet' });

    fireEvent.change(nameInput, { target: { value: 'Sıcak ve Soğuk İçecekler' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(categoryService.updateCategory).toHaveBeenCalledWith(
        'cat-1',
        expect.objectContaining({
          name: 'Sıcak ve Soğuk İçecekler',
          code: 'COLD_DRINKS',
        })
      );
      expect(handleSuccess).toHaveBeenCalledWith(mockUpdated, 'edit');
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it('closes modal when Cancel button is clicked', () => {
    render(
      <CategoryFormModal
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    const cancelBtn = screen.getByRole('button', { name: 'Vazgeç' });
    fireEvent.click(cancelBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
