import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TableManagementView from '../TableManagementView';
import { tableService, orderService, OrderStatus, ServiceType, SalesChannel } from '../../../api/services';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

let mockRestaurantContextValue = {
  currentOuId: 'ou-1',
  currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
    hasPermission: () => true,
  }),
  useAbp: () => ({
    config: { currentUser: { id: 'user-1', userName: 'admin' } },
  }),
  AbpProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    tableService: {
      getList: vi.fn(),
      getPagedList: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    orderService: {
      getList: vi.fn(),
      create: vi.fn(),
    },
  };
});

const mockTables = [
  {
    id: 'tbl-1',
    number: 'Masa 1',
    tableNumber: 'Masa 1',
    zone: 'Salon',
    isOccupied: false,
    organizationUnitId: 'ou-1',
    creationTime: '2026-08-15T10:00:00Z',
  },
  {
    id: 'tbl-2',
    number: 'Masa 2',
    tableNumber: 'Masa 2',
    zone: 'VIP',
    isOccupied: true,
    organizationUnitId: 'ou-1',
    creationTime: '2026-08-15T10:05:00Z',
    activeOrderId: 'ord-200',
    activeOrderTotalAmount: 345.5,
  },
  {
    id: 'tbl-3',
    number: 'Bahçe 1',
    tableNumber: 'Bahçe 1',
    zone: 'Bahçe',
    isOccupied: false,
    organizationUnitId: 'ou-1',
    creationTime: '2026-08-15T10:10:00Z',
  },
];

const mockOpenOrders = [
  {
    id: 'ord-200',
    orderNumber: '#ORD-200',
    organizationUnitId: 'ou-1',
    tableId: 'tbl-2',
    tableNumber: 'Masa 2',
    serviceType: ServiceType.Table,
    status: OrderStatus.Open,
    totalAmount: 345.5,
    lines: [],
    payments: [],
    creationTime: '2026-08-15T11:00:00Z',
  },
];

describe('TableManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRestaurantContextValue.isBranchSelected = true;
    vi.mocked(tableService.getList).mockResolvedValue([...mockTables]);
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: mockOpenOrders.length,
      items: [...mockOpenOrders],
    });
  });

  it('renders operational table grid with cards, badges, zones, and branch name', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Masa 2').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Bahçe 1').length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    expect(screen.getByText(/Operasyonel Grid Modu:/i)).toBeInTheDocument();
    // Check zone badges on cards
    expect(screen.getAllByText('Salon').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('VIP').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bahçe').length).toBeGreaterThanOrEqual(1);
  });

  it('displays branch required notice if no branch is selected', async () => {
    mockRestaurantContextValue.isBranchSelected = false;

    render(<TableManagementView />);

    expect(screen.getByText(/Aktif Şube Seçilmelidir/i)).toBeInTheDocument();
  });

  it('filters tables by Empty and Occupied tabs', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Masa 2').length).toBeGreaterThanOrEqual(1);
    });

    // Click "Boş Masalar" tab
    const emptyTabBtn = screen.getByRole('button', { name: /Boş Masalar/i });
    fireEvent.click(emptyTabBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Bahçe 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('Masa 2')).not.toBeInTheDocument();
    });

    // Click "Dolu Masalar" tab
    const occupiedTabBtn = screen.getByRole('button', { name: /Dolu Masalar/i });
    fireEvent.click(occupiedTabBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 2').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('Masa 1')).not.toBeInTheDocument();
    });
  });

  it('filters tables by zone filter dropdown', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const zoneSelect = screen.getByLabelText('Bölgeye Göre Filtrele');
    fireEvent.change(zoneSelect, { target: { value: 'Bahçe' } });

    await waitFor(() => {
      expect(screen.getAllByText('Bahçe 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('Masa 1')).not.toBeInTheDocument();
      expect(screen.queryByText('Masa 2')).not.toBeInTheDocument();
    });
  });

  it('filters tables by search query', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const searchInput = screen.getByPlaceholderText('Masa no ara...');
    fireEvent.change(searchInput, { target: { value: 'Bahçe' } });

    await waitFor(() => {
      expect(screen.getAllByText('Bahçe 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('Masa 1')).not.toBeInTheDocument();
      expect(screen.queryByText('Masa 2')).not.toBeInTheDocument();
    });
  });

  it('creates DineIn order and navigates to POS when clicking "Sipariş Aç" on empty table', async () => {
    vi.mocked(orderService.create).mockResolvedValue({
      id: 'ord-new-1',
      orderNumber: '#ORD-999',
      organizationUnitId: 'ou-1',
      tableId: 'tbl-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 0,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T11:15:00Z',
    });

    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    // Find "Sipariş Aç" buttons
    const openOrderButtons = screen.getAllByRole('button', { name: /Sipariş Aç/i });
    fireEvent.click(openOrderButtons[0]);

    await waitFor(() => {
      expect(orderService.create).toHaveBeenCalledWith({
        serviceType: ServiceType.Table,
        tableId: 'tbl-1',
        salesChannel: SalesChannel.InStore,
      });
      expect(mockNavigate).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '/pos',
          search: { orderId: 'ord-new-1', tableId: 'tbl-1' },
        })
      );
    });
  });

  it('navigates to POS with existing order when clicking "Siparişi Sürdür" on occupied table', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 2').length).toBeGreaterThanOrEqual(1);
    });

    const resumeBtn = screen.getByRole('button', { name: /Siparişi Sürdür/i });
    fireEvent.click(resumeBtn);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '/pos',
          search: { orderId: 'ord-200', tableId: 'tbl-2' },
        })
      );
    });
  });

  it('opens Right Drawer and creates new table with zone', async () => {
    vi.mocked(tableService.create).mockResolvedValue({
      id: 'tbl-4',
      number: 'Teras 1',
      tableNumber: 'Teras 1',
      zone: 'Teras',
      isOccupied: false,
      organizationUnitId: 'ou-1',
      creationTime: '2026-08-15T12:00:00Z',
    });

    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const addTableBtn = screen.getByRole('button', { name: /Masa Ekle/i });
    fireEvent.click(addTableBtn);

    expect(screen.getByText('Yeni Masa Ekle')).toBeInTheDocument();

    const numberInput = screen.getByPlaceholderText('Örn: Masa 1, T-04, Bahçe 2');
    fireEvent.change(numberInput, { target: { value: 'Teras 1' } });

    const zoneInput = screen.getByPlaceholderText('Örn: Teras, Bahçe, Salon, VIP');
    fireEvent.change(zoneInput, { target: { value: 'Teras' } });

    const saveBtn = screen.getByRole('button', { name: 'Kaydet' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(tableService.create).toHaveBeenCalledWith({
        number: 'Teras 1',
        zone: 'Teras',
      });
    });
  });

  it('opens Right Drawer and updates table number and zone', async () => {
    vi.mocked(tableService.update).mockResolvedValue({
      id: 'tbl-1',
      number: 'Masa 100',
      tableNumber: 'Masa 100',
      zone: 'VIP Lounge',
      isOccupied: false,
      organizationUnitId: 'ou-1',
      creationTime: '2026-08-15T10:00:00Z',
    });

    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const editBtns = screen.getAllByTitle('Düzenle');
    fireEvent.click(editBtns[0]);

    expect(screen.getByText('Masa Düzenle')).toBeInTheDocument();

    const numberInput = screen.getByPlaceholderText('Örn: Masa 1, T-04, Bahçe 2');
    fireEvent.change(numberInput, { target: { value: 'Masa 100' } });

    const zoneInput = screen.getByPlaceholderText('Örn: Teras, Bahçe, Salon, VIP');
    fireEvent.change(zoneInput, { target: { value: 'VIP Lounge' } });

    const saveBtn = screen.getByRole('button', { name: 'Kaydet' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(tableService.update).toHaveBeenCalledWith('tbl-1', {
        number: 'Masa 100',
        zone: 'VIP Lounge',
      });
    });
  });

  it('deletes empty table after confirmation in dialog', async () => {
    vi.mocked(tableService.delete).mockResolvedValue(undefined);

    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const deleteBtns = screen.getAllByTitle('Sil');
    fireEvent.click(deleteBtns[0]); // Delete Masa 1 (empty)

    expect(screen.getByText('Masa Silme Onayı')).toBeInTheDocument();

    const confirmDeleteBtn = screen.getByRole('button', { name: 'Evet, Sil' });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(tableService.delete).toHaveBeenCalledWith('tbl-1');
    });
  });

  it('blocks deleting occupied tables and displays error notification', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 2').length).toBeGreaterThanOrEqual(1);
    });

    const deleteBtns = screen.getAllByTitle('Sil');
    fireEvent.click(deleteBtns[1]); // Delete Masa 2 (occupied)

    expect(
      screen.getByText('Dolu olan veya açık adisyonu bulunan masalar silinemez.')
    ).toBeInTheDocument();
    expect(tableService.delete).not.toHaveBeenCalled();
  });

  it('switches between Grid and List view with Zone column', async () => {
    render(<TableManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Masa 1').length).toBeGreaterThanOrEqual(1);
    });

    const listModeBtn = screen.getByTitle('Yönetim Listesi');
    fireEvent.click(listModeBtn);

    // In List mode, DataTable headers including Zone are rendered
    await waitFor(() => {
      expect(screen.getByText('Masa No / Adı')).toBeInTheDocument();
      expect(screen.getByText('Bölge / Alan')).toBeInTheDocument();
      expect(screen.getByText('Açık Sipariş / Tutar')).toBeInTheDocument();
    });
  });
});
