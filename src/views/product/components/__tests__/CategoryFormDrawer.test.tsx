import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CategoryFormDrawer, { buildHierarchicalCategoryOptions } from '../CategoryFormDrawer';
import { categoryService, type ProductCategoryDto } from '../../../../api/services/product/categoryService';
import UnsavedChangesProvider from '../../../../context/UnsavedChangesContext';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


vi.mock('../../../../api/services/product/categoryService', () => ({
  categoryService: {
    get: vi.fn(),
    getList: vi.fn(),
    getLookup: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
  },
}));

describe('buildHierarchicalCategoryOptions Helper', () => {
  const mockCategories: ProductCategoryDto[] = [
    {
      id: 'root-1',
      name: 'İçecekler',
      code: 'DRINKS',
      isActive: true,
      displayOrder: 1,
    },
    {
      id: 'child-1-1',
      name: 'Sıcak İçecekler',
      code: 'HOT',
      parentCategoryId: 'root-1',
      isActive: true,
      displayOrder: 1,
    },
    {
      id: 'subchild-1-1-1',
      name: 'Kahveler',
      code: 'COFFEE',
      parentCategoryId: 'child-1-1',
      isActive: true,
      displayOrder: 1,
    },
    {
      id: 'child-1-2',
      name: 'Soğuk İçecekler',
      code: 'COLD',
      parentCategoryId: 'root-1',
      isActive: true,
      displayOrder: 2,
    },
    {
      id: 'root-2',
      name: 'Yiyecekler',
      code: 'FOOD',
      isActive: true,
      displayOrder: 2,
    },
    {
      id: 'inactive-root',
      name: 'Eski Kategori',
      code: 'OLD',
      isActive: false,
      displayOrder: 3,
    },
  ];

  it('excludes self and all descendants when editing a category', () => {
    // When editing 'child-1-1' (Sıcak İçecekler):
    // 'child-1-1' and its descendant 'subchild-1-1-1' (Kahveler) MUST be excluded.
    const options = buildHierarchicalCategoryOptions(mockCategories, 'child-1-1');
    const optionIds = options.map((o) => o.id);

    expect(optionIds).not.toContain('child-1-1');
    expect(optionIds).not.toContain('subchild-1-1-1');
    expect(optionIds).toContain('root-1');
    expect(optionIds).toContain('child-1-2');
    expect(optionIds).toContain('root-2');
  });

  it('filters out inactive categories from options', () => {
    const options = buildHierarchicalCategoryOptions(mockCategories);
    const optionIds = options.map((o) => o.id);

    expect(optionIds).not.toContain('inactive-root');
  });

  it('indents hierarchical children with depth prefix', () => {
    const options = buildHierarchicalCategoryOptions(mockCategories);

    const rootDrinks = options.find((o) => o.id === 'root-1');
    const hotDrinks = options.find((o) => o.id === 'child-1-1');
    const coffees = options.find((o) => o.id === 'subchild-1-1-1');

    expect(rootDrinks?.displayName).toBe('İçecekler (DRINKS)');
    expect(hotDrinks?.displayName).toContain('— ↳ Sıcak İçecekler (HOT)');
    expect(coffees?.displayName).toContain('— — ↳ Kahveler (COFFEE)');
  });
});

describe('CategoryFormDrawer Component', () => {
  const handleClose = vi.fn();
  const handleSuccess = vi.fn();
  const handleErrorToast = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (categoryService.getList as any).mockResolvedValue([
      { id: 'parent-1', name: 'İçecekler', code: 'DRINKS', isActive: true },
      { id: 'parent-2', name: 'Sıcak İçecekler', code: 'HOT', parentCategoryId: 'parent-1', isActive: true },
      { id: 'inactive-cat', name: 'Pasif Kategori', code: 'PASSIVE', isActive: false },
    ]);
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <CategoryFormDrawer
        isOpen={false}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders create mode title, helper note and character counters', async () => {
    render(
      <CategoryFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Yeni Kategori Ekle')).toBeInTheDocument();
    expect(screen.getByText('Kaydedildikten sonra değiştirilemez.')).toBeInTheDocument();
    expect(screen.getByText('0 / 100')).toBeInTheDocument();
    expect(screen.getByText('0 / 500')).toBeInTheDocument();

    await waitFor(() => {
      expect(categoryService.getList).toHaveBeenCalledTimes(1);
    });

    const selectTrigger = screen.getByRole('combobox');
    fireEvent.click(selectTrigger);
    expect(screen.getByText('İçecekler (DRINKS)')).toBeInTheDocument();
    expect(screen.queryByText(/Pasif Kategori/i)).not.toBeInTheDocument();
  });

  it('fetches fresh category details from API when edit mode is opened', async () => {
    const mockCat = {
      id: 'cat-1',
      name: 'Soğuk İçecekler',
      code: 'COLD_DRINKS',
      description: 'Serinletici içecekler',
      parentCategoryId: 'parent-1',
      parentCategoryName: 'İçecekler',
      iconUrl: 'https://example.com/icon.png',
      colorCode: '#10B981',
      isActive: true,
      displayOrder: 5,
      creationTime: '2026-08-13T10:00:00Z',
    };

    (categoryService.get as any).mockResolvedValueOnce(mockCat);

    render(
      <CategoryFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="edit"
        category={mockCat}
        categoryId="cat-1"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(categoryService.get).toHaveBeenCalledWith('cat-1');
    });

    expect(screen.getByText('Kategori Düzenle')).toBeInTheDocument();
    expect(screen.getByLabelText(/Kategori Adı/i)).toHaveValue('Soğuk İçecekler');
    
    // Code input should be disabled in edit mode
    const codeInput = screen.getByLabelText(/Kategori Kodu/i);
    expect(codeInput).toHaveValue('COLD_DRINKS');
    expect(codeInput).toBeDisabled();
    expect(screen.getByText('15 / 100')).toBeInTheDocument();
  });

  it('displays client-side validation errors when required fields are empty on create', async () => {
    render(
      <CategoryFormDrawer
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

  it('handles DuplicateCategoryCode error response from server directly on code field', async () => {
    const duplicateErr = new Error('Bu kategori kodu zaten kullanılıyor.') as any;
    duplicateErr.code = 'Product:DuplicateCategoryCode';
    (categoryService.createCategory as any).mockRejectedValueOnce(duplicateErr);

    render(
      <CategoryFormDrawer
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

  it('handles ParentCategoryNotFound error response from server directly on parent category field', async () => {
    const parentErr = new Error('Seçilen üst kategori artık mevcut değil.') as any;
    parentErr.code = 'Product:ParentCategoryNotFound';
    (categoryService.createCategory as any).mockRejectedValueOnce(parentErr);

    render(
      <CategoryFormDrawer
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
      expect(screen.getByText('Seçilen üst kategori artık mevcut değil.')).toBeInTheDocument();
    });
  });

  it('submits create form successfully and triggers onSuccess callback and closes', async () => {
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
      <CategoryFormDrawer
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

  it.each([0, 100])('accepts the KDV boundary value %s and sends it in the create DTO', async (taxRate) => {
    const mockCreated = { id: `cat-${taxRate}`, name: 'Kategori', code: `CAT-${taxRate}`, isActive: true, displayOrder: 0, taxRate };
    (categoryService.createCategory as any).mockResolvedValueOnce(mockCreated);

    render(<CategoryFormDrawer isOpen onClose={handleClose} mode="create" onSuccess={handleSuccess} />);
    fireEvent.change(screen.getByLabelText(/Kategori Adı/i), { target: { value: 'Kategori' } });
    fireEvent.change(screen.getByLabelText(/Kategori Kodu/i), { target: { value: `CAT-${taxRate}` } });
    fireEvent.change(screen.getByLabelText('KDV Oranı (%)'), { target: { value: String(taxRate) } });
    fireEvent.click(screen.getByRole('button', { name: 'Kategoriyi Kaydet' }));

    await waitFor(() => expect(categoryService.createCategory).toHaveBeenCalledWith(expect.objectContaining({ taxRate })));
  });

  it('does not submit a KDV value outside the allowed range', async () => {
    render(<CategoryFormDrawer isOpen onClose={handleClose} mode="create" onSuccess={handleSuccess} />);
    fireEvent.change(screen.getByLabelText(/Kategori Adı/i), { target: { value: 'Kategori' } });
    fireEvent.change(screen.getByLabelText(/Kategori Kodu/i), { target: { value: 'CAT-INVALID' } });
    fireEvent.change(screen.getByLabelText('KDV Oranı (%)'), { target: { value: '101' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kategoriyi Kaydet' }));

    expect(await screen.findByText('KDV oranı 0 ile 100 arasında olmalıdır.')).toBeInTheDocument();
    expect(categoryService.createCategory).not.toHaveBeenCalled();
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
    (categoryService.get as any).mockResolvedValueOnce(mockCat);

    const mockUpdated = { ...mockCat, name: 'Sıcak ve Soğuk İçecekler' };
    (categoryService.updateCategory as any).mockResolvedValueOnce(mockUpdated);

    render(
      <CategoryFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="edit"
        category={mockCat}
        categoryId="cat-1"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(categoryService.get).toHaveBeenCalledWith('cat-1');
    });

    const nameInput = screen.getByLabelText(/Kategori Adı/i);
    const submitBtn = screen.getByRole('button', { name: 'Değişiklikleri Kaydet' });

    fireEvent.change(nameInput, { target: { value: 'Sıcak ve Soğuk İçecekler' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(categoryService.updateCategory).toHaveBeenCalledWith(
        'cat-1',
        expect.objectContaining({
          name: 'Sıcak ve Soğuk İçecekler',
        })
      );
      expect(handleSuccess).toHaveBeenCalledWith(mockUpdated, 'edit');
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it('closes immediately without confirm when form has no changes', () => {
    const confirmSpy = vi.spyOn(window, 'confirm');

    render(
      <CategoryFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    const cancelBtn = screen.getByRole('button', { name: 'Vazgeç' });
    fireEvent.click(cancelBtn);

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(handleClose).toHaveBeenCalledTimes(1);

    confirmSpy.mockRestore();
  });

  it('shows UnsavedChangesModal when closing with unsaved changes', async () => {
    render(
      <UnsavedChangesProvider>
        <CategoryFormDrawer
          isOpen={true}
          onClose={handleClose}
          mode="create"
          onSuccess={handleSuccess}
        />
      </UnsavedChangesProvider>
    );

    const nameInput = screen.getByLabelText(/Kategori Adı/i);
    fireEvent.change(nameInput, { target: { value: 'Değişiklik Yapıldı' } });

    const cancelBtn = screen.getByRole('button', { name: 'Vazgeç' });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.getByText('Kaydedilmemiş Değişiklikler')).toBeInTheDocument();
    });
    expect(handleClose).not.toHaveBeenCalled();

    // Clicking "Değişiklikleri Yoksay" closes the drawer
    fireEvent.click(screen.getByText('Değişiklikleri Yoksay'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
