import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CategoryFormModal from '../CategoryFormModal';
import { categoryService } from '../../../../api/services/product/categoryService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../api/services/product/categoryService', () => ({
  categoryService: {
    get: vi.fn(),
    getLookup: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
  },
}));

describe('CategoryFormModal (Drawer Alias) Component', () => {
  const handleClose = vi.fn();
  const handleSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (categoryService.getLookup as any).mockResolvedValue([
      { id: 'parent-1', name: 'İçecekler', code: 'DRINKS' },
    ]);
  });

  it('renders and works through CategoryFormModal re-export', async () => {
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
  });
});
