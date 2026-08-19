import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierManagementView from '../SupplierManagementView';
import { supplierService, supplierIngredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

// ── Mock router ──
const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

// ── Mock queryClient ──
vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

// ── Mock services ──
vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
    get: vi.fn(),
    getDetail: vi.fn(),
    getLookup: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierIngredientService', () => ({
  supplierIngredientService: {
    getList: vi.fn(),
  },
}));

// ── Mock data ──
const mockSuppliers = [
  {
    id: 'sup-1',
    code: 'TDR-001',
    title: 'Özgür Gıda A.Ş.',
    taxNumber: '1234567890',
    identityNumber: undefined,
    taxOffice: 'Kadıköy VD',
    contactName: 'Ali Veli',
    phone: '05321234567',
    email: 'ali@ozgur.com',
    address: 'İstanbul',
    description: 'Ana gıda tedarikçisi',
    isActive: true,
    pricedIngredientCount: 5,
    creationTime: '2025-01-15T10:00:00Z',
  },
  {
    id: 'sup-2',
    code: 'TDR-002',
    title: 'Beta Tarım Ltd.',
    taxNumber: undefined,
    identityNumber: '12345678901',
    taxOffice: undefined,
    contactName: undefined,
    phone: undefined,
    email: undefined,
    address: undefined,
    description: undefined,
    isActive: false,
    pricedIngredientCount: 0,
    creationTime: '2025-03-10T08:00:00Z',
  },
];

const renderView = () =>
  render(
    <AbpProvider>
      <SupplierManagementView />
    </AbpProvider>
  );

describe('SupplierManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 2,
      items: mockSuppliers as any,
    });
    vi.mocked(supplierIngredientService.getList).mockResolvedValue({
      totalCount: 0,
      items: [],
    });
    vi.mocked(supplierService.getDetail).mockResolvedValue(mockSuppliers[0] as any);
    vi.mocked(supplierService.get).mockResolvedValue(mockSuppliers[0] as any);
  });

  // ── 1. List rendering ─────────────────────────────────────────────
  it('renders supplier list with correct data', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
      expect(screen.getByText('Beta Tarım Ltd.')).toBeInTheDocument();
      expect(screen.getByText('TDR-001')).toBeInTheDocument();
      expect(screen.getByText('TDR-002')).toBeInTheDocument();
      expect(screen.getByText('Tedarikçi Yönetimi')).toBeInTheDocument();
    });
  });

  // ── 2. Stat cards ─────────────────────────────────────────────────
  it('renders summary stat cards', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Toplam Tedarikçi')).toBeInTheDocument();
      expect(screen.getByText('Aktif Tedarikçiler')).toBeInTheDocument();
      expect(screen.getByText('Pasif Tedarikçiler')).toBeInTheDocument();
      expect(screen.getByText('Fiyat Listeli Firmalar')).toBeInTheDocument();
    });
  });

  // ── 3. Status badges ──────────────────────────────────────────────
  it('shows correct status badges for active and passive suppliers', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    const aktifBadges = screen.getAllByText('Aktif');
    const pasifBadges = screen.getAllByText('Pasif');
    expect(aktifBadges.length).toBeGreaterThanOrEqual(1);
    expect(pasifBadges.length).toBeGreaterThanOrEqual(1);
  });

  // ── 4. Search triggers API call with filter param ─────────────────
  it('calls getList with filter param when search is typed', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(
      'Firma ünvanı, kod veya VKN/TCKN ile ara...'
    );
    fireEvent.change(searchInput, { target: { value: 'Özgür' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ filter: 'Özgür' })
      );
    });
  });

  // ── 5. Status filter ──────────────────────────────────────────────
  it('calls getList with isActive=true when active filter selected', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    const statusSelect = screen.getByDisplayValue('Tüm Durumlar');
    fireEvent.change(statusSelect, { target: { value: 'active' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: true })
      );
    });
  });

  // ── 6. Detail drawer opens on row/eye click ───────────────────────
  it('opens detail drawer when supplier title is clicked', async () => {
    vi.mocked(supplierIngredientService.getList).mockResolvedValue({
      totalCount: 0,
      items: [],
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    // Click on supplier title to open detail
    fireEvent.click(screen.getByText('Özgür Gıda A.Ş.'));

    await waitFor(() => {
      expect(supplierService.getDetail).toHaveBeenCalledWith('sup-1');
    });
  });

  // ── 7. VKN shown in list ──────────────────────────────────────────
  it('shows VKN for suppliers that have taxNumber', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('1234567890')).toBeInTheDocument();
    });
  });

  // ── 8. TCKN shown in list ──────────────────────────────────────────
  it('shows TCKN for suppliers that have identityNumber', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('12345678901')).toBeInTheDocument();
    });
  });

  // ── 9. Pricing badge displayed ────────────────────────────────────
  it('shows pricing badge for suppliers with pricedIngredientCount', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('5 malzeme')).toBeInTheDocument();
    });
  });

  // ── 10. Filter bar and search elements present ────────────────────
  it('renders search input and status filter select', async () => {
    renderView();

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText('Firma ünvanı, kod veya VKN/TCKN ile ara...')
      ).toBeInTheDocument();
      expect(screen.getByDisplayValue('Tüm Durumlar')).toBeInTheDocument();
    });
  });

  // ── 11. Detail drawer shows pricing summary ───────────────────────
  it('calls supplierIngredientService.getList when detail drawer opens', async () => {
    vi.mocked(supplierIngredientService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'si-1',
          supplierId: 'sup-1',
          ingredientId: 'ing-1',
          ingredientName: 'Un (Baklavalık)',
          supplierProductCode: 'UNB-001',
          unitPrice: 45.5,
          currency: 'TL',
          unitCode: 'kg',
          minimumOrderQuantity: 10,
          isPreferred: true,
        },
      ] as any,
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    // Click the supplier title to open detail drawer
    fireEvent.click(screen.getByText('Özgür Gıda A.Ş.'));

    await waitFor(() => {
      expect(supplierIngredientService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ supplierId: 'sup-1' })
      );
    });
  });

  // ── 12. Passive filter ────────────────────────────────────────────
  it('calls getList with isActive=false when passive filter selected', async () => {
    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    const statusSelect = screen.getByDisplayValue('Tüm Durumlar');
    fireEvent.change(statusSelect, { target: { value: 'passive' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false })
      );
    });
  });

  // ── 14. Edit supplier sends code in update payload ────────────────
  it('opens edit drawer and sends code in update payload', async () => {
    vi.mocked(supplierService.update).mockResolvedValue({
      ...mockSuppliers[0],
      title: 'Özgür Gıda A.Ş. Güncel',
    } as any);

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    });

    // Click on supplier title to open detail drawer
    fireEvent.click(screen.getByText('Özgür Gıda A.Ş.'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Düzenle/i })).toBeInTheDocument();
    });

    // Click Düzenle button inside detail drawer
    fireEvent.click(screen.getByRole('button', { name: /Düzenle/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Özgür Gıda A.Ş.')).toBeInTheDocument();
      expect(screen.getByDisplayValue('TDR-001')).toBeInTheDocument();
    });

    // Change title
    const titleInput = screen.getByDisplayValue('Özgür Gıda A.Ş.');
    fireEvent.change(titleInput, { target: { value: 'Özgür Gıda A.Ş. Güncel' } });

    // Submit changes
    const saveBtn = screen.getByRole('button', { name: /Değişiklikleri Kaydet/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(supplierService.update).toHaveBeenCalledWith(
        'sup-1',
        expect.objectContaining({
          code: 'TDR-001',
          title: 'Özgür Gıda A.Ş. Güncel',
        })
      );
    });
  });
});
